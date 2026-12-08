import { Injectable, Injector, inject, runInInjectionContext } from '@angular/core';
import {
  Auth,
  User,
  confirmPasswordReset as firebaseConfirmPasswordReset,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  verifyPasswordResetCode as firebaseVerifyPasswordResetCode
} from '@angular/fire/auth';
import {
  Firestore,
  collection,
  collectionData,
  doc,
  getDoc,
  updateDoc
} from '@angular/fire/firestore';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { BehaviorSubject, Observable, Subscription } from 'rxjs';
import { BillCategory } from './billing-category';
import { UtilityBillDetails } from './utility-bill.model';

export type AccountRole = 'admin' | 'tenant';
export type AccountStatus =
  | 'active'
  | 'inactive'
  | 'pending'
  | 'pending_activation'
  | 'under_review'
  | 'rejected'
  | 'unverified';

export type ApplicationStatus = 'Pending' | 'Under Review' | 'Approved' | 'Rejected';

export interface MbHmsUser {
  id: string;
  email: string;
  role: AccountRole;
  accountStatus: AccountStatus;
  fullname?: string;
  createdAt: string;
  updatedAt: string;
  approvedApplicationId?: string;
  photoURL?: string;
  phone?: string;
}

export const EMERGENCY_CONTACT_RELATIONSHIPS = [
  'Mother',
  'Father',
  'Guardian',
  'Sibling',
  'Spouse',
  'Relative',
  'Other'
] as const;

export interface TenantApplication {
  id: string;
  fullname: string;
  email: string;
  phone: string;
  preferredRoom?: string;
  numberOfOccupants?: number;
  desiredMoveInDate: string;
  homeAddress?: string;
  emergencyContactName?: string;
  emergencyContactRelationship?: string;
  emergencyContactPhone?: string;
  emergencyContact?: string;
  notes?: string;
  smsConsent?: boolean;
  smsConsentVersion?: string;
  status: ApplicationStatus;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  reviewNote?: string;
  rejectionReason?: string;
  relatedUserId?: string;
}

export type RoomVisitationStatus = 'Pending' | 'Confirmed' | 'Completed' | 'Declined';

export const ROOM_VISIT_TIME_SLOTS = [
  'Morning (9:00 AM - 12:00 PM)',
  'Afternoon (1:00 PM - 5:00 PM)',
  'Late Afternoon (5:00 PM - 6:30 PM)'
] as const;

export interface RoomVisitation {
  id: string;
  fullname: string;
  email: string;
  phone: string;
  preferredRoom: string;
  preferredVisitDate: string;
  preferredVisitTime: string;
  notes?: string;
  smsConsent?: boolean;
  smsConsentVersion?: string;
  status: RoomVisitationStatus;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  adminNote?: string;
}

export interface RoomVisitationStatusSummary {
  status: RoomVisitationStatus;
  preferredRoom: string;
  preferredVisitDate: string;
  preferredVisitTime: string;
  submittedAt: string;
  adminNote?: string;
}

export interface TenantApplicationStatus {
  status: ApplicationStatus | null;
  submittedAt: string | null;
  latestVisitation?: RoomVisitationStatusSummary;
}

export interface LoginResult {
  success: boolean;
  redirect: string | null;
  message: string;
  user?: MbHmsUser;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly auth = inject(Auth, { optional: true });
  private readonly firestore = inject(Firestore, { optional: true });
  private readonly functions = inject(Functions, { optional: true });
  private readonly injector = inject(Injector);
  private readonly currentUserSubject = new BehaviorSubject<MbHmsUser | null>(null);
  private readonly applicationsSubject = new BehaviorSubject<TenantApplication[]>([]);
  private readonly visitationsSubject = new BehaviorSubject<RoomVisitation[]>([]);
  private applicationSubscription?: Subscription;
  private visitationSubscription?: Subscription;
  private resolveAuthReady!: () => void;
  private readonly authReady = new Promise<void>((resolve) => {
    this.resolveAuthReady = resolve;
  });

  readonly currentUser$: Observable<MbHmsUser | null> = this.currentUserSubject.asObservable();
  readonly applications$: Observable<TenantApplication[]> = this.applicationsSubject.asObservable();
  readonly visitations$: Observable<RoomVisitation[]> = this.visitationsSubject.asObservable();

  constructor() {
    if (!this.auth || !this.firestore) {
      this.resolveAuthReady();
      return;
    }

    onAuthStateChanged(
      this.auth,
      (user) => void this.handleAuthState(user),
      (error) => {
        console.error('Firebase authentication state could not be loaded:', error);
        this.currentUserSubject.next(null);
        this.resolveAuthReady();
      }
    );
  }

  getCurrentUser(): MbHmsUser | null {
    return this.currentUserSubject.value;
  }

  async getCurrentUserWhenReady(): Promise<MbHmsUser | null> {
    await this.authReady;
    return this.currentUserSubject.value;
  }

  async updateAdminSmsPhone(phone: string): Promise<string> {
    if (!this.functions) {
      throw new Error('SMS alert settings are unavailable right now.');
    }
    const updatePhone = httpsCallable<{ phone: string }, { phone: string }>(
      this.functions,
      'updateAdminSmsPhone'
    );
    const result = await updatePhone({ phone });
    const saved = result.data?.phone;
    if (typeof saved === 'string') {
      const current = this.currentUserSubject.value;
      if (current?.role === 'admin') {
        this.currentUserSubject.next({ ...current, phone: saved });
      }
      return saved;
    }
    return phone.trim();
  }

  getApplications(): TenantApplication[] {
    return this.applicationsSubject.value;
  }

  async login(email: string, password: string): Promise<LoginResult> {
    if (!this.auth || !this.firestore) {
      return {
        success: false,
        redirect: null,
        message: 'Firebase Authentication is not configured for this application.'
      };
    }

    try {
      const credential = await signInWithEmailAndPassword(this.auth, email.trim().toLowerCase(), password);
      const profile = await this.getUserProfile(credential.user);
      if (!profile) {
        await signOut(this.auth);
        return {
          success: false,
          redirect: null,
          message: [
            'Firebase sign-in succeeded, but this account has no valid Firestore profile.',
            `Signed-in email: ${credential.user.email ?? email.trim().toLowerCase()}.`,
            `Auth UID: ${credential.user.uid}.`,
            `Check Firestore document users/${credential.user.uid}; its role must be exactly "admin" or "tenant".`
          ].join('\n')
        };
      }

      if (profile.accountStatus !== 'active') {
        await signOut(this.auth);
        return {
          success: false,
          redirect: null,
          message: this.accountStatusMessage(profile.accountStatus)
        };
      }

      this.currentUserSubject.next(profile);
      if (profile.role === 'admin') {
        this.subscribeToApplications();
      }
      return {
        success: true,
        redirect: profile.role === 'admin' ? '/admin' : '/tenant',
        message: '',
        user: profile
      };
    } catch (error) {
      console.error('Firebase sign-in failed:', error);
      const code = (error as { code?: string }).code;
      return {
        success: false,
        redirect: null,
        message: code === 'auth/invalid-credential' || code === 'auth/user-not-found'
          ? 'Incorrect email or password.'
          : 'Unable to sign in. Check your connection and try again.'
      };
    }
  }

  async logout(): Promise<void> {
    if (!this.auth) {
      return;
    }
    await signOut(this.auth);
    this.currentUserSubject.next(null);
    this.clearApplicationSubscription();
  }

  async sendPasswordReset(email: string): Promise<void> {
    if (!this.auth) {
      throw new Error('Firebase Authentication is not configured.');
    }
    await sendPasswordResetEmail(this.auth, email.trim().toLowerCase());
  }

  async requestPasswordResetOtp(email: string): Promise<{
    requiresOtp: boolean;
    fallbackEmailOnly: boolean;
    maskedPhone: string;
    expiresInMinutes: number;
    message: string;
  }> {
    if (!this.functions) {
      throw new Error('Firebase Functions is not configured.');
    }
    const requestOtp = httpsCallable<
      { email: string },
      {
        requiresOtp: boolean;
        fallbackEmailOnly: boolean;
        maskedPhone: string;
        expiresInMinutes: number;
        message: string;
      }
    >(this.functions, 'requestPasswordResetOtp');
    try {
      const response = await requestOtp({ email: email.trim().toLowerCase() });
      return response.data;
    } catch (error) {
      throw new Error(this.callableErrorMessage(error));
    }
  }

  async verifyPasswordResetOtp(email: string, code: string): Promise<{ verified: boolean }> {
    if (!this.functions) {
      throw new Error('Firebase Functions is not configured.');
    }
    const verifyOtp = httpsCallable<{ email: string; code: string }, { verified: boolean }>(
      this.functions,
      'verifyPasswordResetOtp'
    );
    try {
      const response = await verifyOtp({
        email: email.trim().toLowerCase(),
        code: code.replace(/\D/g, '').trim()
      });
      return response.data;
    } catch (error) {
      throw new Error(this.callableErrorMessage(error));
    }
  }

  async verifyPasswordResetCode(oobCode: string): Promise<string> {
    if (!this.auth) {
      throw new Error('Firebase Authentication is not configured.');
    }
    return firebaseVerifyPasswordResetCode(this.auth, oobCode.trim());
  }

  async confirmPasswordReset(oobCode: string, newPassword: string): Promise<void> {
    if (!this.auth) {
      throw new Error('Firebase Authentication is not configured.');
    }
    await firebaseConfirmPasswordReset(this.auth, oobCode.trim(), newPassword);
  }

  async updateProfilePhoto(photoURL: string): Promise<void> {
    const user = this.currentUserSubject.value;
    if (!this.firestore || !user || user.role !== 'tenant') {
      throw new Error('A signed-in tenant profile is required to update the profile photo.');
    }
    await updateDoc(doc(this.firestore, 'users', user.id), {
      photoURL,
      updatedAt: new Date().toISOString()
    });
    this.currentUserSubject.next({ ...user, photoURL });
  }

  async submitTenantApplication(input: {
    fullname: string;
    email: string;
    phone: string;
    preferredRoom?: string;
    numberOfOccupants?: number;
    desiredMoveInDate: string;
    homeAddress?: string;
    emergencyContactName?: string;
    emergencyContactRelationship?: string;
    emergencyContactPhone?: string;
    notes?: string;
    smsConsent: boolean;
    smsConsentVersion?: 'tenant-alerts-v1';
  }): Promise<{ success: boolean; message: string; application?: TenantApplication }> {
    const fullname = input.fullname.trim();
    const email = input.email.trim().toLowerCase();
    const phone = input.phone.trim();
    const desiredMoveInDate = input.desiredMoveInDate.trim();
    const homeAddress = input.homeAddress?.trim() ?? '';
    const emergencyContactName = input.emergencyContactName?.trim() ?? '';
    const emergencyContactRelationship = input.emergencyContactRelationship?.trim() ?? '';
    const emergencyContactPhone = input.emergencyContactPhone?.trim() ?? '';
    if (!fullname || !email || !phone || !desiredMoveInDate || !this.isValidEmail(email) ||
        !emergencyContactName || !emergencyContactRelationship || !/^\d{11}$/.test(emergencyContactPhone)) {
      return {
        success: false,
        message: 'Please complete all required fields, including emergency contact name, relationship, and 11-digit contact number.'
      };
    }
    if (!this.functions) {
      return { success: false, message: 'Firebase Functions is not configured.' };
    }

    try {
      const submit = httpsCallable<typeof input, TenantApplication>(
        this.functions,
        'submitTenantApplication'
      );
      const response = await submit({
        ...input,
        ...(input.smsConsent ? { smsConsentVersion: 'tenant-alerts-v1' } : {}),
        fullname,
        email,
        phone,
        desiredMoveInDate,
        ...(homeAddress ? { homeAddress } : {}),
        emergencyContactName,
        emergencyContactRelationship,
        emergencyContactPhone
      });
      return {
        success: true,
        message: 'Your tenant application has been submitted successfully and is waiting for review.',
        application: response.data
      };
    } catch (error) {
      console.error('Tenant application submission failed:', error);
      return { success: false, message: this.callableErrorMessage(error) };
    }
  }

  async submitRoomVisitation(input: {
    fullname: string;
    email: string;
    phone: string;
    preferredRoom: string;
    preferredVisitDate: string;
    preferredVisitTime: string;
    notes?: string;
    smsConsent: boolean;
    smsConsentVersion?: 'tenant-alerts-v1';
  }): Promise<{ success: boolean; message: string; visitation?: RoomVisitation }> {
    const fullname = input.fullname.trim();
    const email = input.email.trim().toLowerCase();
    const phone = input.phone.trim();
    const preferredRoom = input.preferredRoom.trim();
    const preferredVisitDate = input.preferredVisitDate.trim();
    const preferredVisitTime = input.preferredVisitTime.trim();
    if (!fullname || !email || !phone || !preferredRoom || !preferredVisitDate || !preferredVisitTime ||
        !this.isValidEmail(email)) {
      return { success: false, message: 'Please complete all required room visitation fields.' };
    }
    if (!this.functions) {
      return { success: false, message: 'Firebase Functions is not configured.' };
    }

    try {
      const submit = httpsCallable<typeof input, RoomVisitation>(
        this.functions,
        'submitRoomVisitation'
      );
      const response = await submit({
        ...input,
        ...(input.smsConsent ? { smsConsentVersion: 'tenant-alerts-v1' } : {}),
        fullname,
        email,
        phone,
        preferredRoom,
        preferredVisitDate,
        preferredVisitTime
      });
      return {
        success: true,
        message: 'Your room visitation request has been submitted! We will confirm your visit shortly.',
        visitation: response.data
      };
    } catch (error) {
      console.error('Room visitation submission failed:', error);
      return { success: false, message: this.callableErrorMessage(error) };
    }
  }

  async decideRoomVisitation(
    visitationId: string,
    status: Exclude<RoomVisitationStatus, 'Pending'>,
    adminNote?: string
  ): Promise<{ success: boolean; message: string; smsStatus: string }> {
    if (!this.functions) {
      return { success: false, message: 'Firebase Functions is not configured.', smsStatus: 'provider-error' };
    }
    try {
      const decide = httpsCallable<
        { visitationId: string; status: Exclude<RoomVisitationStatus, 'Pending'>; adminNote?: string },
        { message: string; smsQueued: boolean; smsStatus: string }
      >(this.functions, 'decideRoomVisitation');
      const trimmedNote = adminNote?.trim() ?? '';
      const response = await decide({
        visitationId,
        status,
        ...(trimmedNote ? { adminNote: trimmedNote } : {})
      });
      return {
        success: true,
        message: response.data.message,
        smsStatus: response.data.smsStatus
      };
    } catch (error) {
      console.error('Room visitation decision failed:', error);
      return {
        success: false,
        message: this.callableErrorMessage(error),
        smsStatus: 'provider-error'
      };
    }
  }

  async deleteRoomVisitation(visitationId: string): Promise<{ success: boolean; message: string }> {
    if (!this.functions) {
      return { success: false, message: 'Firebase Functions is not configured.' };
    }
    try {
      const remove = httpsCallable<{ visitationId: string }, { message: string }>(
        this.functions,
        'deleteRoomVisitation'
      );
      const response = await remove({ visitationId });
      return { success: true, message: response.data.message };
    } catch (error) {
      console.error('Room visitation deletion failed:', error);
      return { success: false, message: this.callableErrorMessage(error) };
    }
  }

  async approveApplication(
    applicationId: string,
    applicantEmail: string,
    adminNote?: string
  ): Promise<{
    success: boolean;
    message: string;
    passwordSetupEmailSent: boolean;
    smsFailureCount: number;
  }> {
    if (!this.functions) {
      return {
        success: false,
        message: 'Firebase Functions is not configured.',
        passwordSetupEmailSent: false,
        smsFailureCount: 0
      };
    }
    if (!this.auth) {
      return {
        success: false,
        message: 'Firebase Authentication is not configured.',
        passwordSetupEmailSent: false,
        smsFailureCount: 0
      };
    }
    try {
      const approve = httpsCallable<
        { applicationId: string; adminNote?: string },
        { message: string; automaticallyRejectedCount: number; smsFailureCount: number }
      >(this.functions, 'approveTenantApplication');
      const result = await approve({ applicationId, adminNote });

      try {
        await sendPasswordResetEmail(this.auth, applicantEmail.trim().toLowerCase());
        return {
          success: true,
          message: `${result.data.message} Firebase sent the applicant a password setup email.`,
          passwordSetupEmailSent: true,
          smsFailureCount: result.data.smsFailureCount
        };
      } catch (emailError) {
        console.error('Application was approved, but the password setup email could not be sent:', emailError);
        return {
          success: true,
          message: `${result.data.message} However, the password setup email could not be sent. Ask the applicant to use Forgot password on the login page.`,
          passwordSetupEmailSent: false,
          smsFailureCount: result.data.smsFailureCount
        };
      }
    } catch (error) {
      console.error('Application approval failed:', error);
      return {
        success: false,
        message: this.callableErrorMessage(error),
        passwordSetupEmailSent: false,
        smsFailureCount: 0
      };
    }
  }

  async rejectApplication(applicationId: string, reason?: string): Promise<{
    success: boolean;
    message: string;
    smsQueued: boolean;
    smsStatus: 'queued' | 'pending' | 'sent' | 'failed' | 'refunded' |
      'not-consented' | 'invalid-phone' | 'provider-rejected' | 'provider-error';
  }> {
    if (!this.functions) {
      return {
        success: false,
        message: 'Firebase Functions is not configured.',
        smsQueued: false,
        smsStatus: 'provider-error'
      };
    }
    try {
      const reject = httpsCallable<
        { applicationId: string; reason?: string },
        {
          message: string;
          smsQueued: boolean;
          smsStatus: 'queued' | 'pending' | 'sent' | 'failed' | 'refunded' |
            'not-consented' | 'invalid-phone' | 'provider-rejected' | 'provider-error';
        }
      >(this.functions, 'rejectTenantApplication');
      const result = await reject({ applicationId, reason });
      return { success: true, ...result.data };
    } catch (error) {
      console.error('Application rejection failed:', error);
      return {
        success: false,
        message: this.callableErrorMessage(error),
        smsQueued: false,
        smsStatus: 'provider-error'
      };
    }
  }

  async deleteApplication(applicationId: string): Promise<{ success: boolean; message: string }> {
    if (!this.functions) {
      return {
        success: false,
        message: 'Firebase Functions is not configured.'
      };
    }
    try {
      const deleteApplication = httpsCallable<
        { applicationId: string },
        { message: string }
      >(this.functions, 'deleteTenantApplication');
      const result = await deleteApplication({ applicationId });
      return { success: true, message: result.data.message };
    } catch (error) {
      console.error('Application deletion failed:', error);
      return {
        success: false,
        message: this.callableErrorMessage(error)
      };
    }
  }

  async payTenantBalance(input: {
    amount: number;
    method: string;
    paymentDate: string;
    proofImagePath?: string;
    proofImageUrl?: string;
    target?: 'bills' | 'credit';
    billIds?: string[];
  }): Promise<{
    balance: number;
    appliedToRent: number;
    appliedToSecurityDeposit: number;
    accountCredit: number;
  }> {
    if (!this.functions) {
      throw new Error('Firebase Functions is not configured.');
    }
    const pay = httpsCallable<typeof input, {
      balance: number;
      appliedToRent: number;
      appliedToSecurityDeposit: number;
      accountCredit: number;
    }>(this.functions, 'applyTenantPayment');
    const response = await pay(input);
    return response.data;
  }

  async submitTenantPayment(input: {
    amount: number;
    method: 'GCash' | 'Bank';
    paymentDate: string;
    transactionReference: string;
    proofImagePath: string;
    proofImageUrl: string;
    target: 'bills' | 'credit';
    billIds: string[];
  }): Promise<{ submissionId: string; status: 'PENDING_VERIFICATION' }> {
    if (!this.functions) {
      throw new Error('Firebase Functions is not configured.');
    }
    const submit = httpsCallable<typeof input, {
      submissionId: string;
      status: 'PENDING_VERIFICATION';
    }>(this.functions, 'submitTenantPayment');
    const response = await submit(input);
    return response.data;
  }

  async verifyTenantPaymentSubmission(input: {
    submissionId: string;
    decision: 'approve' | 'reject';
    rejectionReason?: string;
  }): Promise<{ status: 'VERIFIED' | 'REJECTED'; balance?: number }> {
    if (!this.functions) {
      throw new Error('Firebase Functions is not configured.');
    }
    const verify = httpsCallable<typeof input, {
      status: 'VERIFIED' | 'REJECTED';
      balance?: number;
    }>(this.functions, 'verifyTenantPaymentSubmission');
    const response = await verify(input);
    return response.data;
  }

  async createTenantBill(input: {
    tenantId: string;
    amount: number;
    dueDate: string;
    category: Exclude<BillCategory, 'Rent'>;
    description?: string;
    overdueSurcharge?: number;
  }): Promise<{ billId: string; balance: number }> {
    if (!this.functions) {
      throw new Error('Firebase Functions is not configured.');
    }
    const createBill = httpsCallable<typeof input, { billId: string; balance: number }>(
      this.functions,
      'createTenantBill'
    );
    const response = await createBill(input);
    return response.data;
  }

  async updateTenantBill(input: {
    billId: string;
    amount: number;
    dueDate: string;
    description?: string;
    overdueSurcharge?: number;
    editReason?: string;
  }): Promise<{
    billId: string;
    tenantId: string;
    balance: number;
    amount: number;
    balanceDue: number;
    status: string;
  }> {
    if (!this.functions) {
      throw new Error('Firebase Functions is not configured.');
    }
    const updateBill = httpsCallable<
      typeof input,
      {
        billId: string;
        tenantId: string;
        balance: number;
        amount: number;
        balanceDue: number;
        status: string;
      }
    >(this.functions, 'updateTenantBill');
    const response = await updateBill(input);
    return response.data;
  }

  async createRoomBill(input: ({
    tenantId: string;
    roomNumber?: never;
  } | {
    roomNumber: string;
    tenantId?: never;
  }) & {
    totalAmount: number;
    dueDate: string;
    category?: Exclude<BillCategory, 'Rent'>;
    description?: string;
    utilityDetails?: UtilityBillDetails;
    overdueSurcharge?: number;
  }): Promise<{
    roomNumber: string;
    totalAmount: number;
    billCount: number;
    billIds: string[];
    tenantBalances: Array<{ tenantId: string; balance: number }>;
  }> {
    if (!this.functions) {
      throw new Error('Firebase Functions is not configured.');
    }
    const createBills = httpsCallable<
      typeof input,
      {
        roomNumber: string;
        totalAmount: number;
        billCount: number;
        billIds: string[];
        tenantBalances: Array<{ tenantId: string; balance: number }>;
      }
    >(this.functions, 'createRoomUtilityBills');
    const response = await createBills(input);
    return response.data;
  }

  async recordTenantPayment(input: {
    tenantId: string;
    amount: number;
    method: string;
    paymentDate: string;
    target?: 'bills' | 'credit';
    billIds?: string[];
  }): Promise<number> {
    if (!this.functions) {
      throw new Error('Firebase Functions is not configured.');
    }
    const recordPayment = httpsCallable<typeof input, { balance: number }>(
      this.functions,
      'recordTenantPayment'
    );
    const response = await recordPayment(input);
    return response.data.balance;
  }

  async submitLeaseRenewalRequest(input: {
    requestedLeaseEndDate: string;
  }): Promise<{ reportId: string }> {
    if (!this.functions) {
      throw new Error('Firebase Functions is not configured.');
    }
    const submit = httpsCallable<typeof input, { reportId: string }>(
      this.functions,
      'submitLeaseRenewalRequest'
    );
    const response = await submit(input);
    return response.data;
  }

  async decideLeaseRenewalRequest(input: {
    reportId: string;
    status: 'Approved' | 'Rejected';
    approvedLeaseEndDate?: string;
    reply?: string;
  }): Promise<{ leaseEndDate: string | null }> {
    if (!this.functions) {
      throw new Error('Firebase Functions is not configured.');
    }
    const decide = httpsCallable<typeof input, { leaseEndDate: string | null }>(
      this.functions,
      'decideLeaseRenewalRequest'
    );
    const response = await decide(input);
    return response.data;
  }

  async decideBillingExtension(input: {
    reportId: string;
    status: 'Approved' | 'Rejected';
    reply: string;
  }): Promise<{ billId: string | null; dueDate: string | null }> {
    if (!this.functions) {
      throw new Error('Firebase Functions is not configured.');
    }
    const decide = httpsCallable<typeof input, {
      billId: string | null;
      dueDate: string | null;
    }>(this.functions, 'decideBillingExtension');
    const response = await decide(input);
    return response.data;
  }

  async reconcileBillingExtensions(): Promise<{ updatedCount: number }> {
    if (!this.functions) {
      throw new Error('Firebase Functions is not configured.');
    }
    const reconcile = httpsCallable<undefined, { updatedCount: number }>(
      this.functions,
      'reconcileBillingExtensions'
    );
    const response = await reconcile();
    return response.data;
  }

  async checkApplicationStatus(email: string): Promise<TenantApplicationStatus | null> {
    if (!this.functions) {
      throw new Error('Firebase Functions is not configured.');
    }
    const check = httpsCallable<{ email: string }, TenantApplicationStatus | null>(
      this.functions,
      'checkTenantApplicationStatus'
    );
    const response = await check({ email: email.trim().toLowerCase() });
    return response.data;
  }

  async validateApplicationAccess(_token: string): Promise<boolean> {
    return false;
  }

  async activateAccount(_token: string, _password: string): Promise<{ success: boolean; message: string }> {
    return {
      success: false,
      message: 'Account activation links are no longer supported. Use the Firebase password reset email instead.'
    };
  }

  private async handleAuthState(user: User | null): Promise<void> {
    try {
      this.currentUserSubject.next(user ? await this.getUserProfile(user) : null);
      if (user && this.currentUserSubject.value?.role === 'admin') {
        this.subscribeToApplications();
      } else {
        this.clearApplicationSubscription();
      }
    } catch (error) {
      console.error('Firebase user profile could not be loaded:', error);
      this.currentUserSubject.next(null);
      this.clearApplicationSubscription();
    } finally {
      this.resolveAuthReady();
    }
  }

  private async getUserProfile(user: User): Promise<MbHmsUser | null> {
    const firestore = this.firestore;
    if (!firestore) {
      return null;
    }
    const profileSnapshot = await runInInjectionContext(this.injector, () =>
      getDoc(doc(firestore, 'users', user.uid))
    );
    if (!profileSnapshot.exists()) {
      return null;
    }
    const profile = profileSnapshot.data() as Partial<MbHmsUser>;
    if (profile.role !== 'admin' && profile.role !== 'tenant') {
      return null;
    }
    return {
      id: user.uid,
      email: user.email?.trim().toLowerCase() ?? '',
      role: profile.role,
      accountStatus: profile.accountStatus ?? 'inactive',
      fullname: profile.fullname,
      createdAt: profile.createdAt ?? '',
      updatedAt: profile.updatedAt ?? '',
      approvedApplicationId: profile.approvedApplicationId,
      photoURL: profile.photoURL,
      phone: profile.phone
    };
  }

  private subscribeToApplications(): void {
    const firestore = this.firestore;
    if (!firestore) {
      return;
    }
    this.applicationSubscription?.unsubscribe();
    this.visitationSubscription?.unsubscribe();
    const applications$ = runInInjectionContext(this.injector, () =>
      collectionData(collection(firestore, 'applications'), { idField: 'id' })
    );
    this.applicationSubscription = applications$.subscribe({
      next: (applications) => this.applicationsSubject.next(applications as TenantApplication[]),
      error: (error) => console.error('Tenant applications could not be loaded:', error)
    });
    const visitations$ = runInInjectionContext(this.injector, () =>
      collectionData(collection(firestore, 'roomVisitations'), { idField: 'id' })
    );
    this.visitationSubscription = visitations$.subscribe({
      next: (visitations) => this.visitationsSubject.next(visitations as RoomVisitation[]),
      error: (error) => console.error('Room visitations could not be loaded:', error)
    });
  }

  private clearApplicationSubscription(): void {
    this.applicationSubscription?.unsubscribe();
    this.applicationSubscription = undefined;
    this.applicationsSubject.next([]);
    this.visitationSubscription?.unsubscribe();
    this.visitationSubscription = undefined;
    this.visitationsSubject.next([]);
  }

  private accountStatusMessage(status: AccountStatus): string {
    if (status === 'pending' || status === 'under_review') {
      return 'Your application is still pending approval. Please wait for an administrator to review it.';
    }
    if (status === 'rejected') {
      return 'Your tenant application was rejected. Please contact the administrator.';
    }
    return 'This account is inactive. Please contact the administrator.';
  }

  private callableErrorMessage(error: unknown): string {
    const message = (error as { message?: string }).message;
    return message?.replace(/^FirebaseError:\s*/, '') ?? 'The request could not be completed. Please try again.';
  }

  private isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }
}

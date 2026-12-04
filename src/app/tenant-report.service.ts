import { Injectable, Injector, inject, runInInjectionContext } from '@angular/core';
import {
  Firestore,
  addDoc,
  arrayUnion,
  collection,
  collectionData,
  doc,
  deleteDoc,
  query,
  setDoc,
  updateDoc,
  where
} from '@angular/fire/firestore';
import { Observable, catchError, distinctUntilChanged, of, shareReplay, switchMap } from 'rxjs';
import { AuthService } from './auth.service';
import { TenantPhotoUploadService } from './tenant-photo-upload.service';
import { NotificationService } from './notification.service';
import { RequestActivity } from './request-activity';

export type TenantReportStatus =
  | 'Pending'
  | 'Under Review'
  | 'In Progress'
  | 'Needs Information'
  | 'Approved'
  | 'Rejected'
  | 'Resolved';

export interface TenantReport {
  id: string;
  type: 'Complaint' | 'Billing Extension' | 'Lease Renewal' | 'Property Damage Incident';
  tenant: string;
  tenantEmail: string;
  room: string;
  subject: string;
  description: string;
  date: string;
  status: TenantReportStatus;
  priority: 'Normal';
  tenantId?: string;
  billId?: string;
  billCategory?: string;
  requestedDueDate?: string;
  currentLeaseEndDate?: string;
  requestedLeaseEndDate?: string;
  approvedLeaseEndDate?: string;
  incidentDate?: string;
  imageUrls?: string[];
  reply?: string;
  tenantResponse?: string;
  tenantResponseAt?: string;
  decidedAt?: string;
  updatedAt?: string;
  statusHistory?: RequestActivity[];
}

@Injectable({ providedIn: 'root' })
export class TenantReportService {
  private readonly firestore = inject(Firestore, { optional: true });
  private readonly injector = inject(Injector);
  private readonly authService = inject(AuthService);
  private readonly photoUpload = inject(TenantPhotoUploadService);
  private readonly notifications = inject(NotificationService);
  readonly reports$: Observable<TenantReport[]>;

  constructor() {
    const firestore = this.firestore;
    if (!firestore) {
      this.reports$ = of([]);
      return;
    }

    const user$ = this.authService.currentUser$ ?? of(this.authService.getCurrentUser());
    this.reports$ = user$.pipe(
      distinctUntilChanged(
        (prev, curr) => prev?.id === curr?.id && prev?.role === curr?.role && prev?.email === curr?.email
      ),
      switchMap((user) => {
        if (!user) {
          return of([] as TenantReport[]);
        }
        return runInInjectionContext(this.injector, () => {
          const reports = collection(firestore, 'tenantReports');
          const reportsQuery = user.role === 'admin'
            ? reports
            : query(reports, where('tenantEmail', '==', user.email.trim().toLowerCase()));
          return (collectionData(reportsQuery, { idField: 'id' }) as Observable<TenantReport[]>).pipe(
            catchError((error) => {
              console.error('Tenant reports could not be loaded:', error);
              return of([] as TenantReport[]);
            })
          );
        });
      }),
      shareReplay({ bufferSize: 1, refCount: true })
    );
  }

  async submit(
    input: Omit<TenantReport, 'id' | 'type' | 'date' | 'status' | 'priority'> &
      Partial<Pick<TenantReport, 'billId' | 'billCategory' | 'requestedDueDate'>>,
    type: TenantReport['type'] = 'Complaint'
  ): Promise<void> {
    if (!this.firestore) {
      throw new Error('Firestore is not configured.');
    }
    const user = await this.authService.getCurrentUserWhenReady();
    if (!user || user.role !== 'tenant') {
      throw new Error('Sign in with your tenant account to submit this report.');
    }
    const now = new Date().toISOString();
    await addDoc(collection(this.firestore, 'tenantReports'), {
      ...input,
      tenantEmail: user.email.trim().toLowerCase(),
      tenantId: user.id,
      type,
      date: now,
      updatedAt: now,
      status: 'Pending',
      priority: 'Normal',
      statusHistory: [{
        status: 'Pending',
        updatedAt: now,
        actor: 'Tenant',
        message: 'Request submitted'
      }]
    });
  }

  async submitPropertyDamage(input: {
    tenant: string;
    tenantEmail: string;
    tenantId: string;
    room: string;
    incidentDate: string;
    description: string;
    photos: File[];
  }): Promise<void> {
    await this.submitWithPhotos({
      tenant: input.tenant,
      tenantEmail: input.tenantEmail,
      tenantId: input.tenantId,
      room: input.room,
      subject: 'Property damage incident',
      description: input.description,
      incidentDate: input.incidentDate,
      photos: input.photos
    }, 'Property Damage Incident');
  }

  async submitWithPhotos(input: {
    tenant: string;
    tenantEmail: string;
    tenantId: string;
    room: string;
    subject: string;
    description: string;
    incidentDate?: string;
    photos: File[];
  }, type: 'Complaint' | 'Property Damage Incident' = 'Complaint'): Promise<void> {
    const firestore = this.firestore;
    if (!firestore) {
      throw new Error('Firestore is not configured.');
    }
    const user = await this.authService.getCurrentUserWhenReady();
    if (!user || user.role !== 'tenant') {
      throw new Error('Sign in with your tenant account to submit this report.');
    }
    const tenantEmail = user.email.trim().toLowerCase();
    if (!tenantEmail) {
      throw new Error('The signed-in tenant account has no email address.');
    }

    const reportRef = doc(collection(firestore, 'tenantReports'));
    const now = new Date().toISOString();
    const uploaded = await this.photoUpload.upload(user.id, reportRef.id, input.photos);
    try {
      await setDoc(reportRef, {
        type,
        tenant: input.tenant,
        tenantEmail,
        tenantId: user.id,
        room: input.room,
        subject: input.subject.trim(),
        description: input.description.trim(),
        ...(input.incidentDate ? { incidentDate: input.incidentDate } : {}),
        imageUrls: uploaded.imageUrls,
        date: now,
        updatedAt: now,
        status: 'Pending',
        priority: 'Normal',
        statusHistory: [{
          status: 'Pending',
          updatedAt: now,
          actor: 'Tenant',
          message: 'Report submitted'
        }]
      });
    } catch (error) {
      await this.photoUpload.deleteUploaded(uploaded.refs);
      throw error;
    }
  }

  async updateStatus(
    report: TenantReport,
    status: TenantReportStatus,
    reply: string
  ): Promise<void> {
    const firestore = this.firestore;
    if (!firestore) {
      throw new Error('Firestore is not configured.');
    }
    const normalizedReply = reply.trim();
    if (status === 'Needs Information' && !normalizedReply) {
      throw new Error('Add a message explaining what information is needed.');
    }
    if (normalizedReply.length > 2000) {
      throw new Error('The reply must be 2000 characters or fewer.');
    }
    if (report.status === status && (normalizedReply === '' || normalizedReply === report.reply)) {
      return;
    }

    const updatedAt = new Date().toISOString();
    const activity: RequestActivity = {
      status,
      updatedAt,
      actor: 'Admin',
      message: normalizedReply || (report.status !== status ? `Status changed to ${status}` : undefined)
    };
    await updateDoc(doc(firestore, 'tenantReports', report.id), {
      status,
      updatedAt,
      ...(normalizedReply ? { reply: normalizedReply } : {}),
      statusHistory: arrayUnion(activity)
    });
    this.notifications.notifyTenant(report.tenantEmail, {
      title: `${report.type} update`,
      message: normalizedReply
        ? normalizedReply
        : `${report.subject} status changed to ${status}.`,
      type: report.type === 'Billing Extension' ? 'bills' : 'requests',
      link: report.type === 'Billing Extension' ? '/tenant/billing' : '/tenant/requests'
    });
  }

  async respondToInformation(
    report: TenantReport,
    response: string,
    photos: File[] = []
  ): Promise<void> {
    const firestore = this.firestore;
    if (!firestore) {
      throw new Error('Firestore is not configured.');
    }
    const user = this.authService.getCurrentUser();
    const normalizedResponse = response.trim();
    if (!user || user.role !== 'tenant' ||
        user.email.trim().toLowerCase() !== report.tenantEmail.trim().toLowerCase() ||
        (report.tenantId && user.id !== report.tenantId)) {
      throw new Error('Sign in with the tenant account that submitted this report.');
    }
    if (report.status !== 'Needs Information') {
      throw new Error('This report is not waiting for more information.');
    }
    if (!normalizedResponse && photos.length === 0) {
      throw new Error('Enter a response or attach at least one photo.');
    }
    if (normalizedResponse.length > 2000) {
      throw new Error('Your response must be 2000 characters or fewer.');
    }

    const updatedAt = new Date().toISOString();
    const uploaded = await this.photoUpload.upload(user.id, report.id, photos);
    const responseMessage = normalizedResponse || 'Photos attached';
    try {
      await updateDoc(doc(firestore, 'tenantReports', report.id), {
        status: 'In Progress',
        updatedAt,
        tenantResponse: responseMessage,
        tenantResponseAt: updatedAt,
        statusHistory: arrayUnion({
          status: 'In Progress',
          updatedAt,
          actor: 'Tenant',
          message: responseMessage,
          ...(uploaded.imageUrls.length ? { imageUrls: uploaded.imageUrls } : {})
        } satisfies RequestActivity)
      });
    } catch (error) {
      await this.photoUpload.deleteUploaded(uploaded.refs);
      throw error;
    }
    this.notifications.notifyAdmins({
      title: `Tenant responded to a ${report.type.toLowerCase()} request`,
      message: `${report.tenant} provided more information for "${report.subject}".`,
      type: report.type === 'Billing Extension' ? 'bills' : 'requests',
      link: '/admin/reports'
    });
  }

  async deleteReport(id: string): Promise<void> {
    if (!this.firestore) {
      throw new Error('Firestore is not configured.');
    }
    await deleteDoc(doc(this.firestore, 'tenantReports', id));
  }

  async decideBillingExtension(
    report: TenantReport,
    status: 'Approved' | 'Rejected',
    reply: string
  ): Promise<void> {
    const normalizedReply = reply.trim();
    if (!normalizedReply) {
      throw new Error('Add a reply for the tenant.');
    }
    await this.authService.decideBillingExtension({
      reportId: report.id,
      status,
      reply: normalizedReply
    });
  }

  async submitLeaseRenewal(requestedLeaseEndDate: string): Promise<{ reportId: string }> {
    return this.authService.submitLeaseRenewalRequest({ requestedLeaseEndDate });
  }

  async decideLeaseRenewal(
    report: TenantReport,
    status: 'Approved' | 'Rejected',
    approvedLeaseEndDate: string,
    reply: string
  ): Promise<{ leaseEndDate: string | null }> {
    const normalizedDate = approvedLeaseEndDate.trim();
    if (status === 'Approved' && !normalizedDate) {
      throw new Error('Choose the approved lease end date.');
    }
    return this.authService.decideLeaseRenewalRequest({
      reportId: report.id,
      status,
      ...(status === 'Approved' ? { approvedLeaseEndDate: normalizedDate } : {}),
      ...(reply.trim() ? { reply: reply.trim() } : {})
    });
  }
}

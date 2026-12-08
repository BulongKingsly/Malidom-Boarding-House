import { createHash, randomBytes } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { defineSecret } from 'firebase-functions/params';
import { logger } from 'firebase-functions';
import { onDocumentCreated, onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { CallableRequest, HttpsError, onCall } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import {
  ApprovedExtension,
  ExtensionBillCandidate,
  ExtensionBillIdentity,
  getEffectiveBillAmounts,
  isDateAfterDueDate,
  isOverdueSurchargeEligibleCategory,
  latestApprovedExtension,
  normalizeOverdueSurchargeAmount,
  resolveExtensionBill
} from './billing-extension.js';
import {
  canReadCommunityNotification,
  createCommentReactionAdminAlert,
  createCommentReactionTenantAlert,
  createCommentReplyTenantAlert,
  createTenantAnnouncementActivityAlert,
  createTenantAnnouncementReactionAdminAlert,
  createTenantReplyAdminAlert,
  communityImageObjectPath,
  isCommunityNotificationReaction,
  normalizeNotificationTarget,
  updateCommunityReactionCounts
} from './community-notifications.js';
import type { CommunityNotificationReactionCounts } from './community-notifications.js';
import {
  calculateFixedSharedRoomCharge,
  computeSharedRoomBillShares,
  isWithinUpcomingAvailabilityWindow,
  splitAmountByOccupants
} from './room-billing.js';
import {
  buildApprovalSms,
  buildManualRejectionSms,
  buildStandbySms,
  selectCompetingApplicationsToReject
} from './application-approval.js';
import {
  buildPasswordResetOtpSms,
  generateNumericOtp,
  generateOtpSalt,
  hashOtpCode,
  maskPhoneNumber,
  PASSWORD_RESET_OTP_MAX_ATTEMPTS,
  PASSWORD_RESET_OTP_RESEND_COOLDOWN_MS,
  PASSWORD_RESET_OTP_TTL_MS,
  verifyOtpHash
} from './password-reset-mfa.js';
import { computeBillEdit } from './bill-edit.js';
import {
  balanceAfterExternalBillPayment,
  calculateBillPaymentAllocation
} from './payment-allocation.js';
import {
  billDetailsChanged,
  isEligibleTenantSmsRecipient,
  isEmergencyAnnouncement,
  shouldSendBillingReminder,
  shouldNotifyHighPriorityMaintenance
} from './notification-policy.js';

initializeApp();

const db = getFirestore();
const semaphoreApiKey = defineSecret('SEMAPHORE_API_KEY');
const semaphoreSenderName = 'ReportGreen';

type SmsResult =
  | { status: 'queued' }
  | { status: 'pending' }
  | { status: 'sent' }
  | { status: 'failed' }
  | { status: 'refunded' }
  | { status: 'not-consented' }
  | { status: 'invalid-phone' }
  | { status: 'provider-rejected' }
  | { status: 'provider-error' };

interface ApplicationInput {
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
  smsConsentVersion?: string;
}

function isValidDateString(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function createBillingNotification(
  email: unknown,
  title: string,
  message: string
): {
  recipient: string;
  title: string;
  message: string;
  type: 'bills';
  read: false;
  createdAt: string;
  link: string;
} | null {
  if (typeof email !== 'string' || !email.trim()) {
    return null;
  }
  return {
    recipient: `tenant:${email.trim().toLowerCase()}`,
    title,
    message,
    type: 'bills',
    read: false,
    createdAt: new Date().toISOString(),
    link: '/tenant/payments'
  };
}

function getManilaDateString(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);
  const part = (type: 'year' | 'month' | 'day') =>
    parts.find((entry) => entry.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function recordAccountCreditPayment(
  transaction: FirebaseFirestore.Transaction,
  payment: {
    tenantId: string;
    tenantEmail?: string;
    amount: number;
    billId?: string;
    category?: string;
    securityDepositId?: string;
    securityDeposit?: boolean;
  }
): void {
  const amount = payment.amount;
  if (amount <= 0) {
    return;
  }

  transaction.set(db.collection('payments').doc(), {
    tenantId: payment.tenantId,
    ...(payment.tenantEmail ? { tenantEmail: payment.tenantEmail } : {}),
    amount,
    method: 'Account Credit',
    paymentDate: getManilaDateString(new Date()),
    createdAt: FieldValue.serverTimestamp(),
    ...(payment.securityDeposit
      ? {
          appliedToSecurityDeposit: amount,
          ...(payment.securityDepositId ? { securityDepositId: payment.securityDepositId } : {})
        }
      : {
          appliedToBill: amount,
          ...(payment.billId ? { appliedToBillId: payment.billId } : {}),
          ...(payment.category ? { appliedToBillCategory: payment.category } : {})
        })
  });
}

function addDaysToDateString(dateString: string, days: number): string {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function getMonthlyRentDueDate(year: number, month: number, anchorDay: number): string {
  const finalDayOfMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const dueDate = new Date(Date.UTC(year, month - 1, Math.min(anchorDay, finalDayOfMonth)));
  return dueDate.toISOString().slice(0, 10);
}

function getRoomNumber(value: unknown): string {
  return typeof value === 'string' ? value.match(/\d+/)?.[0] ?? '' : '';
}

function formatSemaphoreNumber(phone: unknown): string {
  if (typeof phone !== 'string') {
    return '';
  }
  const number = phone.replace(/\D/g, '');
  return /^(09\d{9}|639\d{9})$/.test(number) ? number : '';
}

function getSemaphoreErrorDetail(
  result: unknown,
  apiKey: string,
  number: string,
  message: string
): string | undefined {
  if (typeof result !== 'object' || result === null || Array.isArray(result)) {
    return undefined;
  }

  const response = result as Record<string, unknown>;
  const details: string[] = [];
  const collectStrings = (value: unknown, depth = 0): void => {
    if (depth > 3 || details.length >= 5) {
      return;
    }
    if (typeof value === 'string' && value.trim()) {
      details.push(value);
    } else if (Array.isArray(value)) {
      value.forEach((item) => collectStrings(item, depth + 1));
    } else if (typeof value === 'object' && value !== null) {
      Object.values(value).forEach((item) => collectStrings(item, depth + 1));
    }
  };

  for (const field of ['error', 'message', 'detail', 'description', 'status', 'code', 'apikey']) {
    collectStrings(response[field]);
    if (details.length >= 5) {
      break;
    }
  }

  const safeDetails = details
    .map((detail) => detail
      .replaceAll(apiKey, '[redacted]')
      .replaceAll(number, '[redacted]')
      .replaceAll(message, '[redacted]')
      .slice(0, 300));
  return safeDetails.length > 0 ? safeDetails.join('; ') : undefined;
}

async function sendSemaphoreSms(phone: unknown, message: string): Promise<SmsResult> {
  const number = formatSemaphoreNumber(phone);
  if (!number) {
    return { status: 'invalid-phone' };
  }

  const apiKey = semaphoreApiKey.value();
  const body = new URLSearchParams({
    apikey: apiKey,
    number,
    message,
    sendername: semaphoreSenderName
  });
  try {
    const response = await fetch('https://api.semaphore.co/api/v4/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body
    });
    const responseText = await response.text();
    let result: unknown;
    try {
      result = JSON.parse(responseText);
    } catch {
      result = undefined;
    }

    if (!response.ok) {
      console.error('Semaphore rejected an SMS request.', {
        httpStatus: response.status,
        error: getSemaphoreErrorDetail(result, apiKey, number, message) ?? 'No safe error detail returned.'
      });
      return { status: 'provider-error' };
    }

    if (!Array.isArray(result) || result.length === 0) {
      console.error('Semaphore returned no message record for an SMS request.', {
        httpStatus: response.status,
        contentType: response.headers.get('content-type'),
        responseType: Array.isArray(result) ? 'empty array' : typeof result,
        responseFields: typeof result === 'object' && result !== null
          ? Object.keys(result).slice(0, 20)
          : [],
        error: getSemaphoreErrorDetail(result, apiKey, number, message) ?? 'No safe error detail returned.'
      });
      return { status: 'provider-rejected' };
    }

    const entry = result[0];
    if (typeof entry !== 'object' || entry === null || !('status' in entry)) {
      console.error('Semaphore returned an SMS response without a message status.');
      return { status: 'provider-rejected' };
    }
    switch (String(entry.status).toLowerCase()) {
      case 'queued':
        return { status: 'queued' };
      case 'pending':
        return { status: 'pending' };
      case 'sent':
        return { status: 'sent' };
      case 'failed':
        return { status: 'failed' };
      case 'refunded':
        return { status: 'refunded' };
      default:
        console.error(`Semaphore returned an unrecognized SMS status: ${String(entry.status)}.`);
        return { status: 'provider-rejected' };
    }
  } catch (error) {
    console.error('Semaphore SMS request failed before a response was received:', error);
    return { status: 'provider-error' };
  }
}

function smsDeliveryRef(key: string) {
  const deliveryId = createHash('sha256').update(key).digest('hex');
  return db.collection('smsDeliveryAttempts').doc(deliveryId);
}

async function sendSmsOnce(key: string, phone: unknown, message: string): Promise<SmsResult> {
  const deliveryRef = smsDeliveryRef(key);
  const shouldSend = await db.runTransaction(async (transaction) => {
    const delivery = await transaction.get(deliveryRef);
    if (delivery.exists) {
      return false;
    }
    transaction.create(deliveryRef, {
      status: 'sending',
      startedAt: FieldValue.serverTimestamp()
    });
    return true;
  });
  if (!shouldSend) {
    return { status: 'queued' };
  }

  const result = await sendSemaphoreSms(phone, message);
  await deliveryRef.update({
    status: result.status,
    completedAt: FieldValue.serverTimestamp()
  });
  return result;
}

async function sendAdminSmsAlert(key: string, message: string): Promise<void> {
  const admins = await db.collection('users')
    .where('role', '==', 'admin')
    .where('accountStatus', '==', 'active')
    .get();
  const recipients = admins.docs
    .map((admin) => ({ id: admin.id, phone: admin.get('phone') }))
    .filter((admin) => formatSemaphoreNumber(admin.phone));
  const results = await Promise.all(recipients.map(({ id, phone }) =>
    sendSmsOnce(`admin:${key}:${id}`, phone, message)
  ));
  const acceptedCount = results.filter((result) =>
    ['queued', 'pending', 'sent'].includes(result.status)
  ).length;
  logger.info('Admin SMS notification attempt completed', {
    event: key,
    recipientCount: recipients.length,
    acceptedCount,
    failedCount: results.length - acceptedCount
  });
}

async function sendTenantSmsIfConsented(
  key: string,
  tenant: FirebaseFirestore.DocumentData | undefined,
  message: string
): Promise<SmsResult> {
  if (!tenant || !isEligibleTenantSmsRecipient(tenant)) {
    return { status: 'not-consented' };
  }
  return sendSmsOnce(`tenant:${key}`, tenant.phone, message);
}

async function createNotificationOnce(
  key: string,
  notification: Record<string, unknown>
): Promise<void> {
  const eventRef = db.collection('notificationDeliveryEvents')
    .doc(createHash('sha256').update(key).digest('hex'));
  const notificationRef = db.collection('notifications')
    .doc(createHash('sha256').update(`notification:${key}`).digest('hex'));
  await db.runTransaction(async (transaction) => {
    const event = await transaction.get(eventRef);
    if (event.exists) {
      return;
    }
    transaction.create(eventRef, { createdAt: FieldValue.serverTimestamp() });
    transaction.create(notificationRef, notification);
  });
}

function getSmsStatusMessage(status: SmsResult['status']): string {
  switch (status) {
    case 'queued':
      return 'Semaphore queued the SMS request.';
    case 'pending':
      return 'Semaphore accepted the SMS. Its delivery status may take time to update.';
    case 'sent':
      return 'Semaphore reports the SMS was sent to the mobile network.';
    case 'failed':
      return 'Semaphore reports the mobile network rejected the SMS. Its documentation says failed messages are awaiting credit refund; check Recent Messages for its status.';
    case 'refunded':
      return 'Semaphore reports the SMS failed and the credit was refunded. Check Recent Messages for details.';
    case 'not-consented':
      return 'No SMS was sent because the applicant did not consent to SMS updates.';
    case 'invalid-phone':
      return 'No SMS was sent because the saved phone number is not a valid Philippine mobile number.';
    case 'provider-rejected':
      return 'Semaphore did not return a message record, so no message appears in Recent Messages. Check the Cloud Function logs for the provider response details.';
    case 'provider-error':
      return 'The SMS provider could not be reached. Check the Cloud Function logs and try again.';
  }
}

async function requireAdministrator(uid: string | undefined): Promise<void> {
  if (!uid) {
    throw new HttpsError('unauthenticated', 'Sign in to perform this action.');
  }
  const profile = await db.collection('users').doc(uid).get();
  if (profile.data()?.role !== 'admin' || profile.data()?.accountStatus !== 'active') {
    throw new HttpsError('permission-denied', 'Administrator access is required.');
  }
}

const maxCommunityImages = 8;
const maxCommunityImageSize = 1024 * 1024;
const communityImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

async function validateCommunityImageUrls(
  value: unknown,
  expectedObjectPrefix: string
): Promise<string[]> {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value) || value.length > maxCommunityImages) {
    throw new HttpsError('invalid-argument', `Attach no more than ${maxCommunityImages} photos.`);
  }

  const bucket = getStorage().bucket();
  const imageUrls: string[] = [];
  for (const valueUrl of value) {
    const objectPath = communityImageObjectPath(
      valueUrl,
      bucket.name,
      expectedObjectPrefix
    );
    if (!objectPath) {
      throw new HttpsError('invalid-argument', 'One of the attached photos is invalid.');
    }

    const [metadata] = await bucket.file(objectPath).getMetadata();
    const size = Number(metadata.size);
    if (!communityImageTypes.has(metadata.contentType ?? '') ||
        !Number.isFinite(size) || size <= 0 || size >= maxCommunityImageSize) {
      throw new HttpsError(
        'invalid-argument',
        'Photos must be JPG, PNG, or WebP images smaller than 1 MB.'
      );
    }
    imageUrls.push(valueUrl);
  }
  return imageUrls;
}

async function deleteCommunityMediaPrefix(prefix: string): Promise<void> {
  const bucket = getStorage().bucket();
  const [files] = await bucket.getFiles({ prefix });
  let failedCount = 0;
  for (let offset = 0; offset < files.length; offset += 200) {
    const results = await Promise.allSettled(
      files.slice(offset, offset + 200).map((file) => file.delete({ ignoreNotFound: true }))
    );
    failedCount += results.filter((result) => result.status === 'rejected').length;
  }
  if (failedCount) {
    logger.error('Announcement photo cleanup was incomplete', { prefix, failedCount });
    throw new HttpsError(
      'internal',
      'Some announcement photos could not be deleted. Please try again.'
    );
  }
}

export const notifyTenantOfBillUpdate = onDocumentUpdated(
  'bills/{billId}',
  async (event) => {
    const change = event.data;
    if (!change) {
      return;
    }
    const before = change.before.data();
    const after = change.after.data();
    if (!billDetailsChanged(before, after) ||
        typeof after.tenantEmail !== 'string' ||
        !after.tenantEmail.trim()) {
      return;
    }

    const notification = createBillingNotification(
      after.tenantEmail,
      'Bill details updated',
      `The ${String(after.category ?? 'bill').toLowerCase()} bill details were updated. Sign in to review the latest amount and due date.`
    );
    if (notification) {
      notification.createdAt = event.time;
      await createNotificationOnce(`bill-update:${event.id}`, notification);
    }
  }
);

async function alertAdminsOfHighPriorityMaintenance(
  eventId: string,
  requestId: string,
  request: FirebaseFirestore.DocumentData
): Promise<void> {
  if (!shouldNotifyHighPriorityMaintenance(request.priority)) {
    return;
  }
  await createNotificationOnce(`maintenance-high:${eventId}`, {
    recipient: 'admin',
    title: 'High-priority maintenance request',
    message: `A high-priority maintenance request was submitted for Room ${String(request.room ?? '—')}. Sign in to review it.`,
    type: 'requests',
    read: false,
    createdAt: new Date().toISOString(),
    link: '/admin/maintenance'
  });
  await sendAdminSmsAlert(
    `maintenance-high:${eventId}`,
    'A high-priority maintenance request needs attention. Sign in to the admin portal to review it.'
  );
  logger.info('High-priority maintenance alert processed', { requestId, eventId });
}

export const notifyAdminsOfHighPriorityMaintenanceCreated = onDocumentCreated(
  {
    document: 'maintenanceRequests/{requestId}',
    secrets: [semaphoreApiKey]
  },
  async (event) => {
    const request = event.data?.data();
    if (request) {
      await alertAdminsOfHighPriorityMaintenance(
        event.id,
        event.params.requestId,
        request
      );
    }
  }
);

export const notifyAdminsOfHighPriorityMaintenanceUpdated = onDocumentUpdated(
  {
    document: 'maintenanceRequests/{requestId}',
    secrets: [semaphoreApiKey]
  },
  async (event) => {
    const change = event.data;
    if (!change || !shouldNotifyHighPriorityMaintenance(
      change.after.get('priority'),
      change.before.get('priority')
    )) {
      return;
    }
    await alertAdminsOfHighPriorityMaintenance(
      event.id,
      event.params.requestId,
      change.after.data()
    );
  }
);

export const sendEmergencyAnnouncementSms = onDocumentCreated(
  {
    document: 'communityNotifications/{notificationId}',
    secrets: [semaphoreApiKey]
  },
  async (event) => {
    const post = event.data?.data();
    if (!post ||
        !isEmergencyAnnouncement(post.emergency) ||
        !Array.isArray(post.recipientEmails)) {
      return;
    }
    const recipientEmails = [...new Set(post.recipientEmails
      .filter((email): email is string => typeof email === 'string')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean))];
    let eligibleCount = 0;
    for (let offset = 0; offset < recipientEmails.length; offset += 30) {
      const emailBatch = recipientEmails.slice(offset, offset + 30);
      const tenants = await db.collection('tenants')
        .where('email', 'in', emailBatch)
        .get();
      const eligibleTenants = tenants.docs.filter((tenant) =>
        isEligibleTenantSmsRecipient(tenant.data())
      );
      eligibleCount += eligibleTenants.length;
      for (let batchOffset = 0; batchOffset < eligibleTenants.length; batchOffset += 10) {
        const deliveryBatch = eligibleTenants.slice(batchOffset, batchOffset + 10);
        await Promise.all(deliveryBatch.map((tenant) =>
          sendTenantSmsIfConsented(
            `emergency-announcement:${event.id}:${tenant.id}`,
            tenant.data(),
            'Emergency announcement from Malidom Boarding House. Sign in to the tenant portal now to read the notice.'
          )
        ));
      }
    }
    logger.info('Emergency announcement SMS processing completed', {
      notificationId: event.params.notificationId,
      recipientCount: recipientEmails.length,
      eligibleCount
    });
  }
);

export const createCommunityNotification = onCall(async (request) => {
  await requireAdministrator(request.auth?.uid);
  const title = typeof request.data?.title === 'string' ? request.data.title.trim() : '';
  const message = typeof request.data?.message === 'string' ? request.data.message.trim() : '';
  const emergency = request.data?.emergency === true;
  if (request.data?.emergency !== undefined && typeof request.data.emergency !== 'boolean') {
    throw new HttpsError('invalid-argument', 'Choose whether this announcement is an emergency.');
  }
  if (!title || title.length > 120 || !message || message.length > 5000) {
    throw new HttpsError(
      'invalid-argument',
      'Enter a title of 1–120 characters and a message of 1–5000 characters.'
    );
  }
  const requestedId = typeof request.data?.notificationId === 'string'
    ? request.data.notificationId.trim()
    : '';
  if (requestedId && !/^[A-Za-z0-9_-]{1,128}$/.test(requestedId)) {
    throw new HttpsError('invalid-argument', 'Enter a valid announcement ID.');
  }

  let target: ReturnType<typeof normalizeNotificationTarget>;
  try {
    target = normalizeNotificationTarget(
      request.data?.audience,
      request.data?.roomNumbers
    );
  } catch (error) {
    throw new HttpsError(
      'invalid-argument',
      error instanceof Error ? error.message : 'Choose a valid notification audience.'
    );
  }

  const tenantQuery = target.audience === 'rooms'
    ? db.collection('tenants').where('roomNumber', 'in', target.roomNumbers)
    : db.collection('tenants').where('status', '==', 'active');
  const tenants = await tenantQuery.get();
  const activeTenants = tenants.docs.filter((tenant) => tenant.get('status') === 'active');
  const recipientEmails = [...new Set(activeTenants
    .map((tenant) => tenant.get('email'))
    .filter((email): email is string => typeof email === 'string' && Boolean(email.trim()))
    .map((email) => email.trim().toLowerCase()))];
  if (target.audience === 'rooms' && recipientEmails.length === 0) {
    throw new HttpsError(
      'failed-precondition',
      'The selected room or rooms have no active tenants to receive this notification.'
    );
  }

  const notificationId = requestedId || db.collection('communityNotifications').doc().id;
  const postRef = db.collection('communityNotifications').doc(notificationId);
  if ((await postRef.get()).exists) {
    throw new HttpsError('already-exists', 'This announcement ID is already in use.');
  }
  const imageUrls = await validateCommunityImageUrls(
    request.data?.imageUrls,
    `community-notifications/${notificationId}/announcements/${request.auth!.uid}/`
  );
  const createdAt = new Date().toISOString();
  const post = {
    title,
    message,
    audience: target.audience,
    emergency,
    roomNumbers: target.roomNumbers,
    recipientEmails,
    imageUrls,
    authorId: request.auth!.uid,
    createdAt,
    lastActivityAt: createdAt,
    commentCount: 0
  };
  await postRef.set(post);

  for (let offset = 0; offset < recipientEmails.length; offset += 450) {
    const batch = db.batch();
    recipientEmails.slice(offset, offset + 450).forEach((normalizedEmail) => {
      const alertRef = db.collection('notifications').doc(
        `${postRef.id}_${Buffer.from(normalizedEmail).toString('base64url')}`
      );
      batch.set(alertRef, createTenantAnnouncementActivityAlert({
        tenantEmail: normalizedEmail,
        title: `${emergency ? 'Emergency announcement' : 'New announcement'}: ${title}`,
        message: emergency
          ? 'Management posted an emergency notice. Please review it as soon as possible.'
          : 'Management posted a new announcement.',
        createdAt
      }));
    });
    await batch.commit();
  }
  logger.info('Announcement posted and tenant bell alerts created', {
    notificationId: postRef.id,
    audience: target.audience,
    roomNumbers: target.roomNumbers,
    recipientCount: recipientEmails.length
  });
  return { notificationId: postRef.id, lastActivityAt: createdAt };
});

export const addCommunityNotificationComment = onCall(async (request) => {
  const uid = request.auth?.uid;
  const email = request.auth?.token.email;
  const notificationId = typeof request.data?.notificationId === 'string'
    ? request.data.notificationId.trim()
    : '';
  const body = typeof request.data?.body === 'string' ? request.data.body.trim() : '';
  const parentCommentId = typeof request.data?.parentCommentId === 'string'
    ? request.data.parentCommentId.trim()
    : '';
  const requestedCommentId = typeof request.data?.commentId === 'string'
    ? request.data.commentId.trim()
    : '';
  if (!uid || typeof email !== 'string' || !email.trim()) {
    throw new HttpsError('unauthenticated', 'Sign in before replying to a notification.');
  }
  if (!notificationId || body.length > 2000 || parentCommentId.length > 128 ||
      (requestedCommentId && !/^[A-Za-z0-9_-]{1,128}$/.test(requestedCommentId))) {
    throw new HttpsError(
      'invalid-argument',
      'Enter a notification ID and a comment no longer than 2000 characters.'
    );
  }

  const commentId = requestedCommentId ||
    db.collection('communityNotifications').doc(notificationId).collection('comments').doc().id;
  const imageUrls = await validateCommunityImageUrls(
    request.data?.imageUrls,
    `community-notifications/${notificationId}/comments/${commentId}/${uid}/`
  );
  if (!body && imageUrls.length === 0) {
    throw new HttpsError('invalid-argument', 'Enter a reply or attach at least one photo.');
  }

  const postRef = db.collection('communityNotifications').doc(notificationId);
  const profileRef = db.collection('users').doc(uid);
  const commentRef = postRef.collection('comments').doc(commentId);
  const parentCommentRef = parentCommentId
    ? postRef.collection('comments').doc(parentCommentId)
    : null;
  const adminAlertRef = db.collection('notifications').doc(`${commentRef.id}_admin`);
  const result = await db.runTransaction(async (transaction) => {
    const [postSnapshot, profileSnapshot] = await Promise.all([
      transaction.get(postRef),
      transaction.get(profileRef)
    ]);
    if (!postSnapshot.exists) {
      throw new HttpsError('not-found', 'This notification could not be found.');
    }
    const parentCommentSnapshot = parentCommentRef
      ? await transaction.get(parentCommentRef)
      : null;
    if (parentCommentRef && !parentCommentSnapshot?.exists) {
      throw new HttpsError('not-found', 'The reply you are responding to no longer exists.');
    }
    if (!profileSnapshot.exists || profileSnapshot.get('accountStatus') !== 'active') {
      throw new HttpsError('permission-denied', 'An active account is required to comment.');
    }
    const role = profileSnapshot.get('role');
    if (role !== 'admin' && role !== 'tenant') {
      throw new HttpsError('permission-denied', 'Only administrators and tenants can comment.');
    }
    const post = postSnapshot.data() as {
      audience: 'general' | 'rooms';
      recipientEmails?: string[];
      roomNumbers?: string[];
      title?: string;
    };
    if (role === 'tenant' &&
        !canReadCommunityNotification({
          audience: post.audience,
          recipientEmails: post.recipientEmails ?? []
        }, email)) {
      throw new HttpsError(
        'permission-denied',
        'This room-specific notification is private to its selected tenants.'
      );
    }

    const previousActivity = Date.parse(
      typeof postSnapshot.get('lastActivityAt') === 'string'
        ? postSnapshot.get('lastActivityAt')
        : ''
    );
    const activityTime = Math.max(
      Date.now(),
      Number.isFinite(previousActivity) ? previousActivity + 1 : 0
    );
    const createdAt = new Date(activityTime).toISOString();
    const authorName = profileSnapshot.get('fullname') ?? email.trim();
    const newComment: Record<string, unknown> = {
      authorId: uid,
      authorEmail: email.trim().toLowerCase(),
      authorName,
      authorRole: role,
      body,
      createdAt
    };
    if (imageUrls.length) {
      newComment.imageUrls = imageUrls;
    }
    if (parentCommentId) {
      newComment.parentCommentId = parentCommentId;
    }
    transaction.set(commentRef, newComment);
    transaction.update(postRef, {
      lastActivityAt: createdAt,
      commentCount: FieldValue.increment(1)
    });
    if (role === 'tenant') {
      transaction.set(
        adminAlertRef,
        createTenantReplyAdminAlert({
          authorName,
          announcementTitle: String(postSnapshot.get('title') ?? 'an announcement'),
          createdAt
        })
      );
    }
    const parentAuthorId = parentCommentSnapshot?.get('authorId');
    const parentAuthorEmail = parentCommentSnapshot?.get('authorEmail');
    const parentAuthorRole = parentCommentSnapshot?.get('authorRole');
    if (parentAuthorRole === 'tenant' &&
        parentAuthorId !== uid &&
        typeof parentAuthorEmail === 'string' &&
        parentAuthorEmail.trim()) {
      const parentAuthorAlertRef = db.collection('notifications').doc(
        `${commentRef.id}_${Buffer.from(parentAuthorEmail.trim().toLowerCase()).toString('base64url')}`
      );
      transaction.set(parentAuthorAlertRef, createCommentReplyTenantAlert({
        tenantEmail: parentAuthorEmail,
        replierName: role === 'admin' ? 'Management' : authorName,
        announcementTitle: String(post.title ?? 'an announcement'),
        replyBody: body || (imageUrls.length ? 'Sent a photo.' : ''),
        createdAt
      }));
    }
    return {
      commentId: commentRef.id,
      lastActivityAt: createdAt
    };
  });

  return {
    commentId: result.commentId,
    lastActivityAt: result.lastActivityAt
  };
});

export const toggleCommunityNotificationReaction = onCall(async (request) => {
  const uid = request.auth?.uid;
  const notificationId = typeof request.data?.notificationId === 'string'
    ? request.data.notificationId.trim()
    : '';
  const reaction = request.data?.reaction;
  if (!uid) {
    throw new HttpsError('unauthenticated', 'Sign in before reacting to an announcement.');
  }
  if (!notificationId || notificationId.length > 128 ||
      !isCommunityNotificationReaction(reaction)) {
    throw new HttpsError(
      'invalid-argument',
      'Enter a valid announcement ID and reaction.'
    );
  }

  const postRef = db.collection('communityNotifications').doc(notificationId);
  const profileRef = db.collection('users').doc(uid);
  const reactionRef = postRef.collection('reactions').doc(uid);
  const adminAlertRef = db.collection('notifications').doc();
  const reactedAt = new Date().toISOString();
  return db.runTransaction(async (transaction) => {
    const [postSnapshot, profileSnapshot, reactionSnapshot] = await Promise.all([
      transaction.get(postRef),
      transaction.get(profileRef),
      transaction.get(reactionRef)
    ]);
    if (!postSnapshot.exists) {
      throw new HttpsError('not-found', 'This announcement could not be found.');
    }
    if (!profileSnapshot.exists || profileSnapshot.get('accountStatus') !== 'active') {
      throw new HttpsError('permission-denied', 'An active account is required to react.');
    }
    const role = profileSnapshot.get('role');
    if (role !== 'admin' && role !== 'tenant') {
      throw new HttpsError('permission-denied', 'Only administrators and tenants can react.');
    }
    const post = postSnapshot.data() as {
      audience: 'general' | 'rooms';
      recipientEmails?: string[];
      reactionCounts?: CommunityNotificationReactionCounts;
    };
    const email = request.auth?.token.email;
    if (role === 'tenant' &&
        (typeof email !== 'string' || !email.trim() ||
          !canReadCommunityNotification({
            audience: post.audience,
            recipientEmails: post.recipientEmails ?? []
          }, email))) {
      throw new HttpsError(
        'permission-denied',
        'This room-specific announcement is private to its selected tenants.'
      );
    }

    const previousValue = reactionSnapshot.get('reaction');
    const previous = isCommunityNotificationReaction(previousValue)
      ? previousValue
      : null;
    const next = previous === reaction ? null : reaction;
    const reactionCounts = updateCommunityReactionCounts(
      post.reactionCounts,
      previous,
      next
    );
    transaction.update(postRef, { reactionCounts });
    if (next) {
      transaction.set(reactionRef, { reaction: next, updatedAt: reactedAt });
      if (role === 'tenant') {
        const authorName = profileSnapshot.get('fullname') ??
          (typeof email === 'string' ? email.trim() : 'A tenant');
        transaction.set(adminAlertRef, createTenantAnnouncementReactionAdminAlert({
          authorName: String(authorName),
          announcementTitle: String(postSnapshot.get('title') ?? 'an announcement'),
          reaction: next,
          createdAt: reactedAt
        }));
      }
    } else if (reactionSnapshot.exists) {
      transaction.delete(reactionRef);
    }
    return { reaction: next };
  });
});

export const toggleCommunityNotificationCommentReaction = onCall(async (request) => {
  const uid = request.auth?.uid;
  const notificationId = typeof request.data?.notificationId === 'string'
    ? request.data.notificationId.trim()
    : '';
  const commentId = typeof request.data?.commentId === 'string'
    ? request.data.commentId.trim()
    : '';
  const reaction = request.data?.reaction;
  if (!uid) {
    throw new HttpsError('unauthenticated', 'Sign in before reacting to a reply.');
  }
  if (!notificationId || notificationId.length > 128 ||
      !commentId || commentId.length > 128 ||
      !isCommunityNotificationReaction(reaction)) {
    throw new HttpsError('invalid-argument', 'Enter a valid reply and reaction.');
  }

  const postRef = db.collection('communityNotifications').doc(notificationId);
  const commentRef = postRef.collection('comments').doc(commentId);
  const profileRef = db.collection('users').doc(uid);
  const reactionRef = commentRef.collection('reactions').doc(uid);
  const adminAlertRef = db.collection('notifications').doc();
  const commentAuthorAlertRef = db.collection('notifications').doc();
  const reactedAt = new Date().toISOString();
  return db.runTransaction(async (transaction) => {
    const [postSnapshot, commentSnapshot, profileSnapshot, reactionSnapshot] =
      await Promise.all([
        transaction.get(postRef),
        transaction.get(commentRef),
        transaction.get(profileRef),
        transaction.get(reactionRef)
      ]);
    if (!postSnapshot.exists || !commentSnapshot.exists) {
      throw new HttpsError('not-found', 'This reply could not be found.');
    }
    if (!profileSnapshot.exists || profileSnapshot.get('accountStatus') !== 'active') {
      throw new HttpsError('permission-denied', 'An active account is required to react.');
    }
    const role = profileSnapshot.get('role');
    if (role !== 'admin' && role !== 'tenant') {
      throw new HttpsError('permission-denied', 'Only administrators and tenants can react.');
    }
    const email = request.auth?.token.email;
    const post = postSnapshot.data() as {
      audience: 'general' | 'rooms';
      recipientEmails?: string[];
    };
    if (role === 'tenant' &&
        (typeof email !== 'string' || !email.trim() ||
          !canReadCommunityNotification({
            audience: post.audience,
            recipientEmails: post.recipientEmails ?? []
          }, email))) {
      throw new HttpsError(
        'permission-denied',
        'This room-specific announcement is private to its selected tenants.'
      );
    }

    const previousValue = reactionSnapshot.get('reaction');
    const previous = isCommunityNotificationReaction(previousValue)
      ? previousValue
      : null;
    const next = previous === reaction ? null : reaction;
    const comment = commentSnapshot.data() as {
      authorId?: string;
      authorEmail?: string;
      authorName?: string;
      authorRole?: string;
      reactionCounts?: CommunityNotificationReactionCounts;
    };
    const reactionCounts = updateCommunityReactionCounts(
      comment.reactionCounts,
      previous,
      next
    );
    transaction.update(commentRef, { reactionCounts });
    if (next) {
      transaction.set(reactionRef, { reaction: next, updatedAt: reactedAt });
      const authorName = String(
        profileSnapshot.get('fullname') ??
          (typeof email === 'string' ? email.trim() : 'A tenant')
      );
      if (role === 'tenant') {
        transaction.set(adminAlertRef, createCommentReactionAdminAlert({
          authorName,
          commentAuthorName: comment.authorName ?? comment.authorEmail ?? 'a tenant',
          announcementTitle: String(postSnapshot.get('title') ?? 'an announcement'),
          reaction: next,
          createdAt: reactedAt
        }));
      }
      if (comment.authorRole === 'tenant' &&
          comment.authorId !== uid &&
          typeof comment.authorEmail === 'string' &&
          comment.authorEmail.trim()) {
        transaction.set(commentAuthorAlertRef, createCommentReactionTenantAlert({
          tenantEmail: comment.authorEmail,
          authorName: role === 'admin' ? 'Management' : authorName,
          announcementTitle: String(postSnapshot.get('title') ?? 'an announcement'),
          reaction: next,
          createdAt: reactedAt
        }));
      }
    } else if (reactionSnapshot.exists) {
      transaction.delete(reactionRef);
    }
    return { reaction: next };
  });
});

export const deleteCommunityNotification = onCall(async (request) => {
  await requireAdministrator(request.auth?.uid);
  const notificationId = typeof request.data?.notificationId === 'string'
    ? request.data.notificationId.trim()
    : '';
  if (!notificationId) {
    throw new HttpsError('invalid-argument', 'Enter an announcement ID.');
  }

  const postRef = db.collection('communityNotifications').doc(notificationId);
  const postSnapshot = await postRef.get();
  if (!postSnapshot.exists) {
    return { notificationId };
  }

  await deleteCommunityMediaPrefix(`community-notifications/${notificationId}/`);
  await db.recursiveDelete(postRef);
  return { notificationId };
});

export const deleteCommunityNotificationComment = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) {
    throw new HttpsError('unauthenticated', 'Sign in before deleting a reply.');
  }
  const notificationId = typeof request.data?.notificationId === 'string'
    ? request.data.notificationId.trim()
    : '';
  const commentId = typeof request.data?.commentId === 'string'
    ? request.data.commentId.trim()
    : '';
  if (!notificationId || !commentId) {
    throw new HttpsError('invalid-argument', 'Enter a valid announcement and reply.');
  }

  const profile = await db.collection('users').doc(uid).get();
  if (!profile.exists || profile.get('accountStatus') !== 'active') {
    throw new HttpsError('permission-denied', 'An active account is required.');
  }
  const role = profile.get('role');
  if (role !== 'admin' && role !== 'tenant') {
    throw new HttpsError('permission-denied', 'Only administrators and tenants can delete replies.');
  }

  const postRef = db.collection('communityNotifications').doc(notificationId);
  const commentRef = postRef.collection('comments').doc(commentId);
  const [postSnapshot, commentSnapshot] = await Promise.all([
    postRef.get(),
    commentRef.get()
  ]);
  if (!postSnapshot.exists || !commentSnapshot.exists) {
    return { commentId };
  }
  if (role === 'tenant') {
    const email = request.auth?.token.email;
    const post = postSnapshot.data() as {
      audience: 'general' | 'rooms';
      recipientEmails?: string[];
    };
    if (!email || !canReadCommunityNotification({
      audience: post.audience,
      recipientEmails: post.recipientEmails ?? []
    }, email)) {
      throw new HttpsError('permission-denied', 'This announcement is private to its selected tenants.');
    }
  }
  if (role !== 'admin' && commentSnapshot.get('authorId') !== uid) {
    throw new HttpsError('permission-denied', 'You can only delete your own reply.');
  }

  await deleteCommunityMediaPrefix(
    `community-notifications/${notificationId}/comments/${commentId}/`
  );
  const updatedAt = new Date().toISOString();
  await db.runTransaction(async (transaction) => {
    transaction.delete(commentRef);
    const currentCount = Number(postSnapshot.get('commentCount') ?? 0);
    transaction.update(postRef, {
      lastActivityAt: updatedAt,
      commentCount: Math.max(0, currentCount - 1)
    });
  });
  await db.recursiveDelete(commentRef);
  return { commentId, lastActivityAt: updatedAt };
});

export const submitTenantApplication = onCall({ secrets: [semaphoreApiKey] }, async (request) => {
  const input = request.data as Partial<ApplicationInput>;
  const fullname = input.fullname?.trim() ?? '';
  const email = input.email?.trim().toLowerCase() ?? '';
  const phone = input.phone?.trim() ?? '';
  const desiredMoveInDate = input.desiredMoveInDate?.trim() ?? '';
  const numberOfOccupants = Number(input.numberOfOccupants ?? 1);
  const homeAddress = typeof input.homeAddress === 'string' ? input.homeAddress.trim() : '';
  const emergencyContactName = typeof input.emergencyContactName === 'string'
    ? input.emergencyContactName.trim()
    : '';
  const emergencyContactRelationship = typeof input.emergencyContactRelationship === 'string'
    ? input.emergencyContactRelationship.trim()
    : '';
  const emergencyContactPhone = typeof input.emergencyContactPhone === 'string'
    ? input.emergencyContactPhone.trim()
    : '';

  if (!fullname || fullname.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !phone || phone.length > 40 || !isValidDateString(desiredMoveInDate) ||
      !Number.isInteger(numberOfOccupants) || numberOfOccupants < 1 || numberOfOccupants > 20 ||
      homeAddress.length > 250 ||
      emergencyContactName.length < 2 || emergencyContactName.length > 120 ||
      emergencyContactRelationship.length < 2 || emergencyContactRelationship.length > 60 ||
      !/^\d{11}$/.test(emergencyContactPhone)) {
    throw new HttpsError(
      'invalid-argument',
      'Enter valid information in all required fields, including emergency contact name, relationship, and 11-digit contact number.'
    );
  }
  const requestedRoomNumber = getRoomNumber(input.preferredRoom);
  if (!requestedRoomNumber) {
    throw new HttpsError('invalid-argument', 'Choose a valid available room.');
  }
  const [requestedRoom, currentRoomTenants] = await Promise.all([
    db.collection('rooms').doc(requestedRoomNumber).get(),
    db.collection('tenants').where('roomNumber', '==', requestedRoomNumber).get()
  ]);
  if (!requestedRoom.exists || requestedRoom.get('status') === 'maintenance') {
    throw new HttpsError('failed-precondition', 'The selected room is not available.');
  }
  const requestedRoomData = requestedRoom.data()!;
  const requestedRoomType = requestedRoomData.roomType === 'Double'
    ? 'Shared'
    : requestedRoomData.roomType ?? (Number(requestedRoomNumber) >= 201 ? 'Shared' : 'Single');
  const currentlyAssigned = currentRoomTenants.docs.reduce((total, tenant) =>
    tenant.get('status') === 'inactive'
      ? total
      : total + Number(tenant.get('numberOfOccupants') ?? 1), 0);
  const defaultCapacity = requestedRoomType === 'Shared' || requestedRoomType === 'Suite' ? 4 : 1;
  const maxOccupancy = Number(requestedRoomData.maxOccupancyCapacity ?? defaultCapacity);
  const capacity = requestedRoomType === 'Single' ? 1 : maxOccupancy;
  const immediateFit =
    Number.isInteger(capacity) &&
    capacity >= 1 &&
    currentlyAssigned + numberOfOccupants <= capacity &&
    (requestedRoomType !== 'Single' || numberOfOccupants === 1) &&
    (requestedRoomType === 'Shared' ||
      (currentlyAssigned === 0 && requestedRoomData.status === 'vacant'));
  if (!immediateFit) {
    const upcomingDate = typeof requestedRoomData.upcomingAvailableDate === 'string'
      ? requestedRoomData.upcomingAvailableDate.trim()
      : '';
    const upcomingSlots = Number(requestedRoomData.upcomingAvailableSlots ?? 0);
    const todayIso = new Date().toISOString().slice(0, 10);
    const hasActiveUpcomingWindow =
      isWithinUpcomingAvailabilityWindow(upcomingDate, todayIso) &&
      Number.isInteger(upcomingSlots) &&
      upcomingSlots >= 1;
    const upcomingCapacity = requestedRoomType === 'Shared'
      ? Math.min(capacity, Math.max(capacity - currentlyAssigned, 0) + upcomingSlots)
      : capacity;
    const upcomingFit =
      hasActiveUpcomingWindow &&
      Number.isInteger(capacity) &&
      capacity >= 1 &&
      numberOfOccupants <= upcomingCapacity &&
      (requestedRoomType !== 'Single' || numberOfOccupants === 1);
    if (!upcomingFit) {
      throw new HttpsError('failed-precondition', 'The selected room does not have enough available capacity.');
    }
    if (desiredMoveInDate < upcomingDate) {
      throw new HttpsError(
        'failed-precondition',
        `This room will only be available starting ${upcomingDate}. Choose a move-in date on or after ${upcomingDate}.`
      );
    }
  }

  const existingUser = await getAuth().getUserByEmail(email).catch((error: { code?: string }) => {
    if (error.code === 'auth/user-not-found') {
      return null;
    }
    throw error;
  });
  if (existingUser) {
    throw new HttpsError('already-exists', 'An account already exists for this email address.');
  }

  const duplicate = await db.collection('applications')
    .where('email', '==', email)
    .where('status', 'in', ['Pending', 'Under Review', 'Approved'])
    .limit(1)
    .get();
  if (!duplicate.empty) {
    throw new HttpsError('already-exists', 'An application for this email is already active or pending review.');
  }

  const formattedEmergencyContact =
    `${emergencyContactName} (${emergencyContactRelationship}) - ${emergencyContactPhone}`;
  const application = {
    fullname,
    email,
    phone,
    preferredRoom: input.preferredRoom?.trim() ?? '',
    numberOfOccupants,
    desiredMoveInDate,
    ...(homeAddress ? { homeAddress } : {}),
    emergencyContactName,
    emergencyContactRelationship,
    emergencyContactPhone,
    emergencyContact: formattedEmergencyContact,
    notes: input.notes?.trim() ?? '',
    smsConsent: input.smsConsent === true,
    ...(input.smsConsent === true && input.smsConsentVersion === 'tenant-alerts-v1'
      ? { smsConsentVersion: 'tenant-alerts-v1' }
      : {}),
    status: 'Pending',
    submittedAt: new Date().toISOString()
  };
  const applicationRef = db.collection('applications').doc();
  const notificationRef = db.collection('notifications').doc();
  const batch = db.batch();
  batch.set(applicationRef, application);
  batch.set(notificationRef, {
    recipient: 'admin',
    title: 'New tenant application',
    message: `${fullname} submitted a tenant application.`,
    type: 'applications',
    read: false,
    createdAt: application.submittedAt,
    link: '/admin/applications'
  });
  await batch.commit();
  try {
    await sendAdminSmsAlert(
      `application-submitted:${applicationRef.id}`,
      `New tenant application received from ${fullname}. Please review it in the Malidom admin portal.`
    );
  } catch (error) {
    logger.error('Admin SMS alert could not be sent for a new tenant application.', {
      applicationId: applicationRef.id,
      error
    });
  }
  return { id: applicationRef.id, ...application };
});

const ALLOWED_VISIT_TIME_SLOTS = new Set([
  'Morning (9:00 AM - 12:00 PM)',
  'Afternoon (1:00 PM - 5:00 PM)',
  'Late Afternoon (5:00 PM - 6:30 PM)'
]);

export const submitRoomVisitation = onCall({ invoker: 'public', secrets: [semaphoreApiKey] }, async (request) => {
  const input = (request.data ?? {}) as Record<string, unknown>;
  const fullname = typeof input.fullname === 'string' ? input.fullname.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const phone = typeof input.phone === 'string' ? input.phone.trim() : '';
  const preferredVisitDate = typeof input.preferredVisitDate === 'string'
    ? input.preferredVisitDate.trim()
    : '';
  const preferredVisitTime = typeof input.preferredVisitTime === 'string'
    ? input.preferredVisitTime.trim()
    : '';
  const notes = typeof input.notes === 'string' ? input.notes.trim() : '';

  if (!fullname || fullname.length > 120 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !phone || phone.length > 40 ||
      !isValidDateString(preferredVisitDate) ||
      !ALLOWED_VISIT_TIME_SLOTS.has(preferredVisitTime) ||
      notes.length > 1000) {
    throw new HttpsError('invalid-argument', 'Enter valid information in all required visitation fields.');
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  if (preferredVisitDate < todayIso) {
    throw new HttpsError('invalid-argument', 'Choose a preferred visit date that is today or later.');
  }

  const requestedRoomNumber = getRoomNumber(
    typeof input.preferredRoom === 'string' ? input.preferredRoom : undefined
  );
  if (!requestedRoomNumber) {
    throw new HttpsError('invalid-argument', 'Choose a valid room to visit.');
  }
  const requestedRoom = await db.collection('rooms').doc(requestedRoomNumber).get();
  if (!requestedRoom.exists || requestedRoom.get('status') === 'maintenance') {
    throw new HttpsError('failed-precondition', 'The selected room is not available for visitation.');
  }

  const normalizedRoom = `Room ${requestedRoomNumber}`;
  const existingVisits = await db.collection('roomVisitations')
    .where('email', '==', email)
    .get();
  const duplicateVisit = existingVisits.docs.some((docSnapshot) => {
    const data = docSnapshot.data();
    return (data.status === 'Pending' || data.status === 'Confirmed') &&
      data.preferredRoom === normalizedRoom &&
      data.preferredVisitDate === preferredVisitDate;
  });
  if (duplicateVisit) {
    throw new HttpsError(
      'already-exists',
      'You already have a pending or confirmed room visit for this room on that date.'
    );
  }

  const visitation = {
    fullname,
    email,
    phone,
    preferredRoom: normalizedRoom,
    preferredVisitDate,
    preferredVisitTime,
    notes,
    smsConsent: input.smsConsent === true,
    ...(input.smsConsent === true && input.smsConsentVersion === 'tenant-alerts-v1'
      ? { smsConsentVersion: 'tenant-alerts-v1' }
      : {}),
    status: 'Pending',
    submittedAt: new Date().toISOString()
  };

  const visitationRef = db.collection('roomVisitations').doc();
  const notificationRef = db.collection('notifications').doc();
  const batch = db.batch();
  batch.set(visitationRef, visitation);
  batch.set(notificationRef, {
    recipient: 'admin',
    title: 'New room visitation request',
    message: `${fullname} requested to visit ${normalizedRoom} on ${preferredVisitDate} (${preferredVisitTime}).`,
    type: 'applications',
    read: false,
    createdAt: visitation.submittedAt,
    link: '/admin/applications'
  });
  await batch.commit();

  try {
    await sendAdminSmsAlert(
      `room-visitation-submitted:${visitationRef.id}`,
      `New room visit request from ${fullname} for ${normalizedRoom} on ${preferredVisitDate} (${preferredVisitTime}). Review it in the Malidom admin portal.`
    );
  } catch (error) {
    logger.error('Admin SMS alert could not be sent for a new room visitation.', {
      visitationId: visitationRef.id,
      error
    });
  }

  return { id: visitationRef.id, ...visitation };
});

export const decideRoomVisitation = onCall({ invoker: 'public', secrets: [semaphoreApiKey] }, async (request) => {
  await requireAdministrator(request.auth?.uid);
  const visitationId = typeof request.data?.visitationId === 'string'
    ? request.data.visitationId.trim()
    : '';
  const status = request.data?.status;
  const adminNote = typeof request.data?.adminNote === 'string'
    ? request.data.adminNote.trim()
    : '';

  if (!visitationId) {
    throw new HttpsError('invalid-argument', 'A room visitation ID is required.');
  }
  if (status !== 'Confirmed' && status !== 'Completed' && status !== 'Declined') {
    throw new HttpsError('invalid-argument', 'Choose Confirmed, Completed, or Declined.');
  }
  if (adminNote.length > 1000) {
    throw new HttpsError('invalid-argument', 'The note must be 1000 characters or fewer.');
  }

  const visitationRef = db.collection('roomVisitations').doc(visitationId);
  const visitData = await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(visitationRef);
    if (!snapshot.exists) {
      throw new HttpsError('not-found', 'Room visitation request not found.');
    }
    const current = snapshot.data()!;
    transaction.update(visitationRef, {
      status,
      ...(adminNote ? { adminNote } : {}),
      reviewedAt: new Date().toISOString(),
      reviewedBy: request.auth?.uid
    });
    return {
      smsConsent: current.smsConsent === true,
      phone: current.phone,
      preferredRoom: String(current.preferredRoom ?? 'the room'),
      preferredVisitDate: String(current.preferredVisitDate ?? ''),
      preferredVisitTime: String(current.preferredVisitTime ?? '')
    };
  });

  let smsResult: SmsResult = { status: 'not-consented' };
  if (visitData.smsConsent && (status === 'Confirmed' || status === 'Declined')) {
    const noteSuffix = adminNote ? ` Note: ${adminNote}` : '';
    const smsText = status === 'Confirmed'
      ? `Malidom Boarding House: Your room visit for ${visitData.preferredRoom} on ${visitData.preferredVisitDate} (${visitData.preferredVisitTime}) is CONFIRMED.${noteSuffix}`
      : `Malidom Boarding House: Your room visit request for ${visitData.preferredRoom} on ${visitData.preferredVisitDate} could not be accommodated.${noteSuffix}`;
    smsResult = await sendSemaphoreSms(visitData.phone, smsText);
  }

  const actionLabel = status === 'Confirmed'
    ? 'Room visitation confirmed.'
    : status === 'Completed'
      ? 'Room visitation marked as completed.'
      : 'Room visitation declined.';
  return {
    message: status === 'Completed'
      ? actionLabel
      : `${actionLabel} ${getSmsStatusMessage(smsResult.status)}`,
    smsQueued: smsResult.status === 'queued',
    smsStatus: smsResult.status
  };
});

export const deleteRoomVisitation = onCall({ invoker: 'public' }, async (request) => {
  await requireAdministrator(request.auth?.uid);
  const visitationId = typeof request.data?.visitationId === 'string'
    ? request.data.visitationId.trim()
    : '';
  if (!visitationId) {
    throw new HttpsError('invalid-argument', 'A room visitation ID is required.');
  }
  const visitationRef = db.collection('roomVisitations').doc(visitationId);
  const snapshot = await visitationRef.get();
  if (!snapshot.exists) {
    throw new HttpsError('not-found', 'Room visitation request not found.');
  }
  await visitationRef.delete();
  return { message: 'Room visitation request deleted.' };
});

export const checkTenantApplicationStatus = onCall(async (request) => {
  const email = typeof request.data?.email === 'string' ? request.data.email.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpsError('invalid-argument', 'Enter a valid email address.');
  }
  const [applications, visitations] = await Promise.all([
    db.collection('applications').where('email', '==', email).get(),
    db.collection('roomVisitations').where('email', '==', email).get()
  ]);
  const latest = applications.docs
    .sort((first, second) =>
      String(second.get('submittedAt') ?? '').localeCompare(String(first.get('submittedAt') ?? ''))
    )[0];
  const latestVisit = visitations.docs
    .sort((first, second) =>
      String(second.get('submittedAt') ?? '').localeCompare(String(first.get('submittedAt') ?? ''))
    )[0];
  if (!latest && !latestVisit) {
    return null;
  }
  const appData = latest?.data();
  const visitData = latestVisit?.data();
  return {
    status: appData?.status ?? null,
    submittedAt: appData?.submittedAt ?? null,
    ...(visitData
      ? {
          latestVisitation: {
            status: visitData.status,
            preferredRoom: visitData.preferredRoom ?? '',
            preferredVisitDate: visitData.preferredVisitDate ?? '',
            preferredVisitTime: visitData.preferredVisitTime ?? '',
            submittedAt: visitData.submittedAt ?? '',
            ...(visitData.adminNote ? { adminNote: visitData.adminNote } : {})
          }
        }
      : {})
  };
});

export const approveTenantApplication = onCall({ secrets: [semaphoreApiKey] }, async (request) => {
  await requireAdministrator(request.auth?.uid);
  const applicationId = typeof request.data?.applicationId === 'string' ? request.data.applicationId : '';
  if (!applicationId) {
    throw new HttpsError('invalid-argument', 'An application ID is required.');
  }

  const applicationRef = db.collection('applications').doc(applicationId);
  const applicationSnapshot = await applicationRef.get();
  if (!applicationSnapshot.exists) {
    throw new HttpsError('not-found', 'Application not found.');
  }
  const application = applicationSnapshot.data()!;
  if (application.status !== 'Pending' && application.status !== 'Under Review') {
    throw new HttpsError('failed-precondition', 'This application is no longer awaiting review.');
  }

  const roomNumber = getRoomNumber(application.preferredRoom);
  if (!roomNumber || !application.email) {
    throw new HttpsError('failed-precondition', 'The application needs a valid room and email before approval.');
  }
  const roomRef = db.collection('rooms').doc(roomNumber);
  const initialRoomSnapshot = await roomRef.get();
  if (!initialRoomSnapshot.exists || initialRoomSnapshot.data()?.status === 'maintenance') {
    throw new HttpsError('failed-precondition', `Room ${roomNumber} is no longer available.`);
  }

  const now = new Date().toISOString();
  const profile = {
    email: application.email,
    fullname: application.fullname,
    phone: application.phone,
    role: 'tenant',
    accountStatus: 'active',
    approvedApplicationId: applicationId,
    createdAt: now,
    updatedAt: now
  };
  const defaultRent: Record<string, number> = {
    Single: 1200,
    Shared: 2100,
    Suite: 3200
  };
  const moveInDate = application.desiredMoveInDate ?? '';

  const temporaryPassword = `${randomBytes(18).toString('base64url')}A1!`;
  let authUser;
  try {
    authUser = await getAuth().createUser({
      email: application.email,
      emailVerified: false,
      disabled: false,
      password: temporaryPassword
    });
  } catch (error) {
    if ((error as { code?: string }).code === 'auth/email-already-exists') {
      throw new HttpsError('already-exists', 'An account already exists for this email address.');
    }
    throw error;
  }

  try {
    const transactionResult = await db.runTransaction(async (transaction) => {
      const currentApplication = await transaction.get(applicationRef);
      const currentRoom = await transaction.get(roomRef);
      const currentRoomTenants = await transaction.get(
        db.collection('tenants').where('roomNumber', '==', roomNumber)
      );
      const pendingApplications = await transaction.get(
        db.collection('applications').where('status', 'in', ['Pending', 'Under Review'])
      );

      if (!currentApplication.exists ||
          (currentApplication.data()?.status !== 'Pending' && currentApplication.data()?.status !== 'Under Review')) {
        throw new HttpsError('failed-precondition', 'This application is no longer awaiting review.');
      }
      if (currentApplication.get('email') !== application.email ||
          currentApplication.get('fullname') !== application.fullname ||
          getRoomNumber(currentApplication.get('preferredRoom')) !== roomNumber) {
        throw new HttpsError('failed-precondition', 'The application changed while it was being approved. Refresh and try again.');
      }
      if (!currentRoom.exists || currentRoom.data()?.status === 'maintenance') {
        throw new HttpsError('failed-precondition', `Room ${roomNumber} is no longer available.`);
      }

      const currentRoomData = currentRoom.data()!;
      const actualRoomType = currentRoomData.roomType === 'Double'
        ? 'Shared'
        : currentRoomData.roomType ?? (Number(roomNumber) >= 201 ? 'Shared' : 'Single');
      const securityDepositAmount = Number(currentRoomData.securityDepositAmount ?? 0);
      if (!Number.isFinite(securityDepositAmount) || securityDepositAmount < 0) {
        throw new HttpsError('failed-precondition', `Room ${roomNumber} has an invalid security deposit.`);
      }
      const occupants = Number(application.numberOfOccupants ?? 1);
      const defaultCapacity = actualRoomType === 'Shared' || actualRoomType === 'Suite' ? 4 : 1;
      const configuredCapacity = Number(currentRoomData.maxOccupancyCapacity ?? defaultCapacity);
      const capacity = actualRoomType === 'Single' ? 1 : configuredCapacity;
      const currentOccupants = currentRoomTenants.docs.reduce((total, tenant) =>
        tenant.get('status') === 'inactive'
          ? total
          : total + Number(tenant.get('numberOfOccupants') ?? 1), 0);
      const projectedOccupants = currentOccupants + occupants;
      const immediateCapacityOk =
        occupants <= capacity &&
        projectedOccupants <= capacity &&
        (actualRoomType !== 'Single' || occupants === 1) &&
        (actualRoomType === 'Shared' || (currentRoomData.status === 'vacant' && currentOccupants === 0));

      const todayIso = now.slice(0, 10);
      const upcomingDate = typeof currentRoomData.upcomingAvailableDate === 'string'
        ? currentRoomData.upcomingAvailableDate.trim()
        : '';
      const upcomingSlots = Number(currentRoomData.upcomingAvailableSlots ?? 0);
      const departingOccupants = currentRoomTenants.docs.reduce((total, tenant) => {
        if (tenant.get('status') === 'inactive' || tenant.get('leaseRenewalDeclined') !== true) {
          return total;
        }
        const endDate = typeof tenant.get('leaseEndDate') === 'string' ? tenant.get('leaseEndDate') : '';
        return isWithinUpcomingAvailabilityWindow(endDate, todayIso)
          ? total + Number(tenant.get('numberOfOccupants') ?? 1)
          : total;
      }, 0);
      const postTurnoverOccupants = Math.max(currentOccupants - departingOccupants, 0) + occupants;
      const upcomingCapacityOk =
        !immediateCapacityOk &&
        isWithinUpcomingAvailabilityWindow(upcomingDate, todayIso) &&
        Number.isInteger(upcomingSlots) &&
        upcomingSlots >= occupants &&
        occupants <= capacity &&
        postTurnoverOccupants <= capacity &&
        (actualRoomType !== 'Single' || occupants === 1);

      if (!immediateCapacityOk && !upcomingCapacityOk) {
        throw new HttpsError(
          'failed-precondition',
          `Room ${roomNumber} cannot accommodate ${occupants} additional occupant(s). ${Math.max(capacity - currentOccupants, 0)} slot(s) remain.`
        );
      }

      const remainingSlots = immediateCapacityOk
        ? Math.max(capacity - projectedOccupants, 0)
        : Math.max(capacity - postTurnoverOccupants, 0);
      const competingRejections = selectCompetingApplicationsToReject(
        pendingApplications.docs.map((docSnap) => ({
          id: docSnap.id,
          ref: docSnap.ref,
          preferredRoom: docSnap.get('preferredRoom'),
          status: docSnap.get('status'),
          numberOfOccupants: docSnap.get('numberOfOccupants'),
          smsConsent: docSnap.get('smsConsent'),
          phone: docSnap.get('phone')
        })),
        {
          approvedApplicationId: applicationId,
          roomNumber,
          roomType: actualRoomType,
          remainingSlots,
          extractRoomNumber: getRoomNumber
        }
      );
      const roomRent = Number(
        currentRoomData.monthlyRent ?? defaultRent[actualRoomType] ?? 1200
      );
      if (!Number.isFinite(roomRent) || roomRent < 0) {
        throw new HttpsError('failed-precondition', `Room ${roomNumber} has an invalid monthly rent.`);
      }
      const rentAmount = actualRoomType === 'Shared'
        ? calculateFixedSharedRoomCharge(roomRent, occupants)
        : roomRent;
      const tenantSecurityDeposit = actualRoomType === 'Shared'
        ? calculateFixedSharedRoomCharge(securityDepositAmount, occupants)
        : securityDepositAmount;
      transaction.set(db.collection('users').doc(authUser.uid), profile);
      transaction.set(db.collection('tenants').doc(authUser.uid), {
        id: authUser.uid,
        name: application.fullname,
        email: application.email,
        phone: application.phone,
        smsConsent: application.smsConsent === true &&
          application.smsConsentVersion === 'tenant-alerts-v1',
        ...(application.smsConsent === true &&
            application.smsConsentVersion === 'tenant-alerts-v1'
          ? {
            smsConsentVersion: 'tenant-alerts-v1',
            smsConsentUpdatedAt: application.submittedAt
          }
          : {}),
        address: typeof application.homeAddress === 'string' ? application.homeAddress.trim() : '',
        emergencyContact: typeof application.emergencyContact === 'string'
          ? application.emergencyContact
          : '',
        emergencyContactName: typeof application.emergencyContactName === 'string'
          ? application.emergencyContactName
          : '',
        emergencyContactRelationship: typeof application.emergencyContactRelationship === 'string'
          ? application.emergencyContactRelationship
          : '',
        emergencyContactPhone: typeof application.emergencyContactPhone === 'string'
          ? application.emergencyContactPhone
          : '',
        roomNumber,
        roomType: actualRoomType,
        numberOfOccupants: occupants,
        maxOccupancyCapacity: capacity,
        leaseStatus: 'pending',
        approvedAt: now,
        approvedApplicationId: applicationId,
        securityDepositAmount: tenantSecurityDeposit,
        desiredMoveInDate: moveInDate,
        leaseStartDate: '',
        leaseEndDate: '',
        rentAmount,
        status: 'active',
        balance: 0,
        registeredDate: now.slice(0, 10)
      });
      transaction.update(applicationRef, {
        status: 'Approved',
        reviewedAt: now,
        reviewedBy: request.auth?.uid,
        reviewNote: typeof request.data?.adminNote === 'string' ? request.data.adminNote.trim() : '',
        relatedUserId: authUser.uid
      });
      const roomUpdatePayload: Record<string, unknown> = {
        status: 'occupied',
        currentOccupants: immediateCapacityOk ? projectedOccupants : currentOccupants,
        roomType: actualRoomType
      };
      if (upcomingCapacityOk) {
        const remainingUpcomingSlots = upcomingSlots - occupants;
        if (remainingUpcomingSlots > 0) {
          roomUpdatePayload['upcomingAvailableSlots'] = remainingUpcomingSlots;
        } else {
          roomUpdatePayload['upcomingAvailableDate'] = FieldValue.delete();
          roomUpdatePayload['upcomingAvailableSlots'] = FieldValue.delete();
          roomUpdatePayload['upcomingAvailabilityTenantId'] = FieldValue.delete();
        }
      }
      transaction.update(roomRef, roomUpdatePayload);

      const smsRecipients: Array<{ phone: unknown; message: string }> = [];
      const smsSkippedCount = application.smsConsent === true ? 0 : 1;
      if (application.smsConsent === true) {
        smsRecipients.push({
          phone: application.phone,
          message: buildApprovalSms(roomNumber, typeof request.data?.adminNote === 'string' ? request.data.adminNote.trim() : '')
        });
      }

      for (const { candidate } of competingRejections) {
        transaction.update(candidate.ref, {
          status: 'Under Review',
          reviewNote: `Waitlisted: another approved applicant has 3 days to complete onboarding for Room ${roomNumber}.`,
          reviewedAt: now,
          reviewedBy: request.auth?.uid
        });
        if (candidate.smsConsent === true) {
          smsRecipients.push({
            phone: candidate.phone,
            message: buildStandbySms(roomNumber)
          });
        }
      }

      return {
        automaticallyRejectedCount: 0,
        waitlistedCount: competingRejections.length,
        smsRecipients,
        smsSkippedCount
      };
    });

    const smsResults = await Promise.all(
      transactionResult.smsRecipients.map(({ phone, message }) => sendSemaphoreSms(phone, message))
    );
    const smsSentCount = smsResults.filter((result) =>
      ['queued', 'pending', 'sent'].includes(result.status)
    ).length;
    const smsFailureCount = smsResults.length - smsSentCount;
    const smsStatusCounts = smsResults.reduce<Record<string, number>>((counts, result) => {
      counts[result.status] = (counts[result.status] ?? 0) + 1;
      return counts;
    }, {});
    const smsDiagnostics = Object.entries(smsStatusCounts)
      .filter(([status]) => status !== 'queued')
      .map(([status, count]) => `${count} ${getSmsStatusMessage(status as SmsResult['status'])}`)
      .join(' ');

    const waitlistedSummary = transactionResult.waitlistedCount > 0
      ? ` ${transactionResult.waitlistedCount} other application(s) for Room ${roomNumber} were placed Under Review (waitlisted) during the 3-day compliance window.`
      : '';
    return {
      message: `Application approved and the tenant account was created.${waitlistedSummary} ${smsSentCount} SMS message(s) were accepted by Semaphore. ${smsDiagnostics}${transactionResult.smsSkippedCount ? ' The approved applicant did not consent to SMS.' : ''}`.trim(),
      automaticallyRejectedCount: transactionResult.automaticallyRejectedCount,
      waitlistedCount: transactionResult.waitlistedCount,
      smsSentCount,
      smsFailureCount,
      smsStatusCounts
    };
  } catch (error) {
    try {
      await getAuth().deleteUser(authUser.uid);
    } catch (cleanupError) {
      console.error(`Temporary Auth account ${authUser.uid} could not be removed after approval failed:`, cleanupError);
    }
    throw error;
  }
});

export const rejectTenantApplication = onCall({ secrets: [semaphoreApiKey] }, async (request) => {
  await requireAdministrator(request.auth?.uid);
  const applicationId = typeof request.data?.applicationId === 'string' ? request.data.applicationId : '';
  if (!applicationId) {
    throw new HttpsError('invalid-argument', 'An application ID is required.');
  }
  const applicationRef = db.collection('applications').doc(applicationId);
  const application = await applicationRef.get();
  if (!application.exists) {
    throw new HttpsError('not-found', 'Application not found.');
  }
  if (application.data()?.status === 'Approved') {
    throw new HttpsError('failed-precondition', 'Approved applications cannot be rejected.');
  }
  const reason = typeof request.data?.reason === 'string' && request.data.reason.trim()
    ? request.data.reason.trim()
    : 'Application did not meet boarding house requirements.';
  const smsRecipient = await db.runTransaction(async (transaction) => {
    const currentApplication = await transaction.get(applicationRef);
    if (!currentApplication.exists ||
        (currentApplication.data()?.status !== 'Pending' && currentApplication.data()?.status !== 'Under Review')) {
      throw new HttpsError('failed-precondition', 'This application can no longer be rejected.');
    }
    transaction.update(applicationRef, {
      status: 'Rejected',
      rejectionReason: reason,
      reviewedAt: new Date().toISOString(),
      reviewedBy: request.auth?.uid
    });
    return currentApplication.get('smsConsent') === true
      ? { phone: currentApplication.get('phone') }
      : null;
  });
  let smsResult: SmsResult = { status: 'not-consented' };
  if (smsRecipient) {
    const admins = await db.collection('users')
      .where('role', '==', 'admin')
      .where('accountStatus', '==', 'active')
      .get();
    const adminContactPhone = admins.docs
      .map((admin) => (typeof admin.get('phone') === 'string' ? admin.get('phone').trim() : ''))
      .find((phone) => Boolean(formatSemaphoreNumber(phone)));
    const message = buildManualRejectionSms(reason, adminContactPhone);
    smsResult = await sendSemaphoreSms(smsRecipient.phone, message);
  }
  return {
    message: `Application rejected. ${getSmsStatusMessage(smsResult.status)}`,
    smsQueued: smsResult.status === 'queued',
    smsStatus: smsResult.status
  };
});

export const deleteTenantApplication = onCall(async (request) => {
  await requireAdministrator(request.auth?.uid);
  const applicationId = typeof request.data?.applicationId === 'string' ? request.data.applicationId : '';
  if (!applicationId) {
    throw new HttpsError('invalid-argument', 'An application ID is required.');
  }

  const applicationRef = db.collection('applications').doc(applicationId);
  const wasApproved = await db.runTransaction(async (transaction) => {
    const application = await transaction.get(applicationRef);
    if (!application.exists) {
      throw new HttpsError('not-found', 'Application not found.');
    }

    transaction.delete(applicationRef);
    return application.get('status') === 'Approved';
  });

  return {
    message: wasApproved
      ? 'Application record deleted. The approved tenant, account, and lease were not changed.'
      : 'Application deleted.'
  };
});

export const deleteTenantRecord = onCall({ invoker: 'public' }, async (request) => {
  await requireAdministrator(request.auth?.uid);
  const tenantId = typeof request.data?.tenantId === 'string' ? request.data.tenantId : '';
  if (!tenantId) {
    throw new HttpsError('invalid-argument', 'A tenant ID is required.');
  }

  const tenantRef = db.collection('tenants').doc(tenantId);
  const userRef = db.collection('users').doc(tenantId);
  const hasLinkedTenantAccount = await db.runTransaction(async (transaction) => {
    const tenantSnapshot = await transaction.get(tenantRef);
    if (!tenantSnapshot.exists) {
      throw new HttpsError('not-found', 'Tenant record not found.');
    }

    const roomNumber = String(tenantSnapshot.get('roomNumber') ?? '');
    const roomRef = roomNumber ? db.collection('rooms').doc(roomNumber) : null;
    const wasPendingLease = tenantSnapshot.get('leaseStatus') === 'pending' ||
      !tenantSnapshot.get('leaseStartDate') || !tenantSnapshot.get('leaseEndDate');
    const approvedAppId = typeof tenantSnapshot.get('approvedApplicationId') === 'string'
      ? String(tenantSnapshot.get('approvedApplicationId')).trim()
      : '';
    const approvedAppRef = wasPendingLease && approvedAppId
      ? db.collection('applications').doc(approvedAppId)
      : null;
    const [userSnapshot, roommates, roomSnapshot, approvedAppSnapshot, waitlistedApps] = await Promise.all([
      transaction.get(userRef),
      roomNumber
        ? transaction.get(db.collection('tenants').where('roomNumber', '==', roomNumber))
        : Promise.resolve(null),
      roomRef ? transaction.get(roomRef) : Promise.resolve(null),
      approvedAppRef ? transaction.get(approvedAppRef) : Promise.resolve(null),
      wasPendingLease && roomNumber
        ? transaction.get(db.collection('applications').where('status', '==', 'Under Review'))
        : Promise.resolve(null)
    ]);
    if (userSnapshot.exists && userSnapshot.get('role') !== 'tenant') {
      throw new HttpsError('failed-precondition', 'The linked Firestore profile is not a tenant account.');
    }

    const revokedAt = new Date().toISOString();
    transaction.delete(tenantRef);
    transaction.delete(userRef);
    if (approvedAppRef && approvedAppSnapshot?.exists && approvedAppSnapshot.get('status') === 'Approved') {
      transaction.update(approvedAppRef, {
        status: 'Rejected',
        rejectionReason: 'Failed to comply with onboarding within 3 days of approval.',
        reviewedAt: revokedAt,
        reviewedBy: request.auth?.uid
      });
    }
    if (waitlistedApps && roomNumber) {
      for (const appDoc of waitlistedApps.docs) {
        if (getRoomNumber(appDoc.get('preferredRoom')) === roomNumber) {
          transaction.update(appDoc.ref, {
            status: 'Pending',
            reviewNote: `Room ${roomNumber} reopened after the previous approved applicant did not complete onboarding.`,
            reviewedAt: revokedAt,
            reviewedBy: request.auth?.uid
          });
        }
      }
    }
    const remainingOccupants = roommates?.docs.reduce((total, document) =>
      document.id === tenantId || document.get('status') === 'inactive'
        ? total
        : total + Number(document.get('numberOfOccupants') ?? 1), 0) ?? 0;
    if (roomRef && roomSnapshot?.exists) {
      const roomUpdates: Record<string, unknown> = {
        status: roomSnapshot.get('status') === 'maintenance'
          ? 'maintenance'
          : remainingOccupants > 0 ? 'occupied' : 'vacant',
        currentOccupants: remainingOccupants
      };
      if (roomSnapshot.get('upcomingAvailabilityTenantId') === tenantId || remainingOccupants === 0) {
        roomUpdates['upcomingAvailableDate'] = FieldValue.delete();
        roomUpdates['upcomingAvailableSlots'] = FieldValue.delete();
        roomUpdates['upcomingAvailabilityTenantId'] = FieldValue.delete();
      }
      transaction.update(roomRef, roomUpdates);
    }
    return userSnapshot.exists;
  });

  if (!hasLinkedTenantAccount) {
    return {
        message: 'Tenant record deleted. No linked tenant sign-in profile was found.',
        authAccountDeleted: null
    };
  }

  try {
    await getAuth().deleteUser(tenantId);
    return {
        message: 'Tenant record, Firestore user profile, and Firebase Authentication account deleted.',
        authAccountDeleted: true
    };
  } catch (error) {
    console.error(`Firebase Authentication account for tenant ${tenantId} could not be deleted:`, error);
    return {
        message: 'Tenant record and Firestore user profile were deleted, but the Firebase Authentication account could not be removed. Remove it manually in Firebase Authentication.',
        authAccountDeleted: false
    };
  }
});

export const deleteRoomRecord = onCall({ invoker: 'public' }, async (request) => {
  await requireAdministrator(request.auth?.uid);
  const roomNumber = Number(request.data?.roomNumber);
  if (!Number.isSafeInteger(roomNumber) || roomNumber <= 0) {
    throw new HttpsError('invalid-argument', 'A valid room number is required.');
  }

  const roomRef = db.collection('rooms').doc(String(roomNumber));
  await db.runTransaction(async (transaction) => {
    const roomSnapshot = await transaction.get(roomRef);
    if (!roomSnapshot.exists) {
      throw new HttpsError('not-found', `Room ${roomNumber} was not found.`);
    }
    if (roomSnapshot.get('status') === 'occupied') {
      throw new HttpsError('failed-precondition', 'An occupied room cannot be deleted.');
    }

    const occupants = await transaction.get(
      db.collection('tenants').where('roomNumber', '==', String(roomNumber))
    );
    if (occupants.docs.some((tenant) => tenant.get('status') !== 'inactive')) {
      throw new HttpsError('failed-precondition', 'A room assigned to a tenant cannot be deleted.');
    }
    transaction.delete(roomRef);
  });

  const prefix = `room-photos/${roomNumber}/`;
  try {
    const [files] = await getStorage().bucket().getFiles({ prefix });
    const results = await Promise.allSettled(files.map((file) => file.delete()));
    const failedCount = results.filter((result) => result.status === 'rejected').length;
    if (failedCount) {
      console.error(`Room ${roomNumber} was deleted, but ${failedCount} Storage photo(s) could not be removed.`);
      return {
        message: `Room ${roomNumber} was deleted, but ${failedCount} photo(s) could not be deleted from Storage.`,
        photoCleanupComplete: false
      };
    }
    return {
      message: `Room ${roomNumber} and its Storage photos were deleted.`,
      photoCleanupComplete: true
    };
  } catch (error) {
    console.error(`Room ${roomNumber} was deleted, but its Storage photos could not be listed or removed:`, error);
    return {
      message: `Room ${roomNumber} was deleted, but its Storage photos could not be cleaned up.`,
      photoCleanupComplete: false
    };
  }
});

export const applyTenantPayment = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) {
    throw new HttpsError('unauthenticated', 'Sign in to pay a balance.');
  }
  if (request.data?.method !== 'Account Credit') {
    throw new HttpsError(
      'failed-precondition',
      'GCash and Bank payments must be submitted for administrator verification.'
    );
  }
  return recordPayment(uid, request, false);
});

export const submitTenantPayment = onCall({ secrets: [semaphoreApiKey] }, async (request) => {
  const tenantId = request.auth?.uid;
  const tenantEmail = request.auth?.token.email;
  if (!tenantId || typeof tenantEmail !== 'string' || !tenantEmail.trim()) {
    throw new HttpsError('unauthenticated', 'Sign in with an active tenant account to submit payment.');
  }
  const profile = await db.collection('users').doc(tenantId).get();
  if (profile.get('role') !== 'tenant' || profile.get('accountStatus') !== 'active') {
    throw new HttpsError('permission-denied', 'An active tenant account is required to submit payment.');
  }

  const amount = Number(request.data?.amount);
  const method = request.data?.method;
  const paymentDate = request.data?.paymentDate;
  const transactionReference = typeof request.data?.transactionReference === 'string'
    ? request.data.transactionReference.trim()
    : '';
  const target = request.data?.target;
  const rawBillIds = request.data?.billIds;
  const billIds = Array.isArray(rawBillIds) &&
      rawBillIds.every((billId): billId is string => typeof billId === 'string')
    ? [...new Set(rawBillIds)]
    : [];
  if (!Number.isFinite(amount) || amount <= 0 ||
      typeof method !== 'string' || !['GCash', 'Bank'].includes(method) ||
      !isValidDateString(paymentDate) ||
      !transactionReference || transactionReference.length > 100 ||
      (target !== 'bills' && target !== 'credit') ||
      !Array.isArray(rawBillIds) ||
      rawBillIds.length !== billIds.length ||
      (target === 'bills' && billIds.length === 0) ||
      (target === 'credit' && billIds.length !== 0)) {
    throw new HttpsError(
      'invalid-argument',
      'Provide a valid amount, payment method, date, transaction reference, and bill selection.'
    );
  }
  const paymentSettingsId = method === 'GCash' ? 'gcash' : 'bank';
  const paymentSettings = await db.collection('paymentSettings').doc(paymentSettingsId).get();
  if (!paymentSettings.exists || paymentSettings.get('enabled') !== true) {
    throw new HttpsError('failed-precondition', 'The selected payment method is not enabled.');
  }
  const proof = await validateTenantPaymentProof(
    tenantId,
    request.data?.proofImagePath,
    request.data?.proofImageUrl
  );
  const tenantRef = db.collection('tenants').doc(tenantId);
  const billRefs = billIds.map((billId) => db.collection('bills').doc(billId));
  const lockRefs = target === 'bills'
    ? billIds.map((billId) => paymentSubmissionLockRef(tenantId, target, billId))
    : [paymentSubmissionLockRef(tenantId, target)];
  const submissionRef = db.collection('paymentSubmissions').doc();
  const adminNotificationRef = db.collection('notifications').doc();

  const result = await db.runTransaction(async (transaction) => {
    const [tenantSnapshot, lockSnapshots, billSnapshots] = await Promise.all([
      transaction.get(tenantRef),
      Promise.all(lockRefs.map((lockRef) => transaction.get(lockRef))),
      Promise.all(billRefs.map((billRef) => transaction.get(billRef)))
    ]);
    if (!tenantSnapshot.exists || tenantSnapshot.get('email') !== tenantEmail) {
      throw new HttpsError('not-found', 'Tenant account not found.');
    }
    if (lockSnapshots.some((snapshot) => snapshot.exists)) {
      throw new HttpsError(
        'already-exists',
        'A payment for one or more selected bills is already awaiting verification.'
      );
    }
    if (billSnapshots.some((bill) =>
      !bill.exists || bill.get('tenantId') !== tenantId
    )) {
      throw new HttpsError('invalid-argument', 'One or more selected bills do not belong to this tenant.');
    }

    const referenceDate = getManilaDateString(new Date());
    const billDetails = billSnapshots.map((bill) => {
      const effective = getEffectiveBillAmounts({
        category: bill.get('category'),
        status: bill.get('status'),
        dueDate: bill.get('dueDate'),
        amount: bill.get('amount'),
        amountPaid: bill.get('amountPaid'),
        balanceDue: bill.get('balanceDue'),
        overdueSurcharge: bill.get('overdueSurcharge'),
        overdueSurchargeApplied: bill.get('overdueSurchargeApplied')
      }, referenceDate);
      const outstanding = Math.max(0, Number(effective.balanceDue ?? 0));
      return {
        id: bill.id,
        category: String(bill.get('category') ?? bill.get('description') ?? 'Bill'),
        dueDate: String(bill.get('dueDate') ?? ''),
        outstanding
      };
    });
    const totalOutstanding = billDetails.reduce((total, bill) => total + bill.outstanding, 0);
    if (target === 'bills' &&
        (billDetails.some((bill) => bill.outstanding <= 0) || amount > totalOutstanding + 0.001)) {
      throw new HttpsError(
        'failed-precondition',
        'The submitted amount must not exceed the outstanding balance of the selected bills.'
      );
    }

    const tenantData = tenantSnapshot.data()!;
    const roomNumber = String(tenantData.roomNumber ?? '');
    const billCategories = target === 'bills'
      ? [...new Set(billDetails.map((bill) => bill.category))]
      : ['Account Credit Top-up'];
    const submission = {
      tenantId,
      tenantEmail: tenantEmail.trim().toLowerCase(),
      tenantName: String(tenantData.name ?? tenantEmail),
      roomNumber,
      amount,
      method,
      paymentDate,
      transactionReference,
      proofImagePath: proof.proofImagePath,
      proofImageUrl: proof.proofImageUrl,
      target,
      billIds,
      billCategories,
      status: 'PENDING_VERIFICATION',
      submittedAt: FieldValue.serverTimestamp()
    };
    transaction.create(submissionRef, submission);
    lockRefs.forEach((lockRef) => transaction.create(lockRef, {
      tenantId,
      submissionId: submissionRef.id,
      createdAt: FieldValue.serverTimestamp()
    }));
    transaction.create(adminNotificationRef, {
      recipient: 'admin',
      title: 'Payment pending verification',
      message: `${submission.tenantName} submitted ₱${amount.toFixed(2)} for verification.`,
      type: 'bills',
      read: false,
      createdAt: new Date().toISOString(),
      link: '/admin/billing'
    });
    return { submissionId: submissionRef.id, status: 'PENDING_VERIFICATION' as const };
  });
  await sendAdminSmsAlert(
    `payment-submission:${result.submissionId}`,
    'A tenant payment is awaiting verification. Sign in to the admin portal to review the submission.'
  );
  return result;
});

export const verifyTenantPaymentSubmission = onCall({ secrets: [semaphoreApiKey] }, async (request) => {
  const adminId = request.auth?.uid;
  await requireAdministrator(adminId);
  const submissionId = typeof request.data?.submissionId === 'string'
    ? request.data.submissionId.trim()
    : '';
  const decision = request.data?.decision;
  const rejectionReason = typeof request.data?.rejectionReason === 'string'
    ? request.data.rejectionReason.trim()
    : '';
  if (!submissionId || (decision !== 'approve' && decision !== 'reject')) {
    throw new HttpsError('invalid-argument', 'Choose a valid payment submission and review action.');
  }
  if (decision === 'reject' && (!rejectionReason || rejectionReason.length > 500)) {
    throw new HttpsError('invalid-argument', 'Provide a rejection reason of 1 to 500 characters.');
  }
  if (!adminId) {
    throw new HttpsError('unauthenticated', 'Sign in as an administrator to review payments.');
  }
  return reviewTenantPaymentSubmission(submissionId, decision, rejectionReason, adminId);
});

export const recordTenantPayment = onCall(async (request) => {
  await requireAdministrator(request.auth?.uid);
  const tenantId = typeof request.data?.tenantId === 'string' ? request.data.tenantId : '';
  if (!tenantId) {
    throw new HttpsError('invalid-argument', 'A tenant ID is required.');
  }
  return recordPayment(tenantId, request, true);
});

export const submitLeaseRenewalRequest = onCall(async (request) => {
  const tenantId = request.auth?.uid;
  const authEmail = request.auth?.token.email;
  const requestedLeaseEndDate = typeof request.data?.requestedLeaseEndDate === 'string'
    ? request.data.requestedLeaseEndDate.trim()
    : '';
  if (!tenantId || typeof authEmail !== 'string' || !authEmail.trim()) {
    throw new HttpsError('unauthenticated', 'Sign in with a tenant account to request a lease renewal.');
  }
  if (!isValidDateString(requestedLeaseEndDate)) {
    throw new HttpsError('invalid-argument', 'Choose a valid requested lease end date.');
  }

  const tenantRef = db.collection('tenants').doc(tenantId);
  const reportsQuery = db.collection('tenantReports').where('tenantId', '==', tenantId);
  const today = getManilaDateString(new Date());
  const latestRequestDate = addDaysToDateString(today, 45);

  return db.runTransaction(async (transaction) => {
    const [tenantSnapshot, existingReports] = await Promise.all([
      transaction.get(tenantRef),
      transaction.get(reportsQuery)
    ]);
    if (!tenantSnapshot.exists ||
        tenantSnapshot.get('status') !== 'active' ||
        tenantSnapshot.get('leaseStatus') === 'pending') {
      throw new HttpsError('failed-precondition', 'Only active tenants can request a lease renewal.');
    }

    const tenantEmail = typeof tenantSnapshot.get('email') === 'string'
      ? tenantSnapshot.get('email').trim().toLowerCase()
      : '';
    if (!tenantEmail || tenantEmail !== authEmail.trim().toLowerCase()) {
      throw new HttpsError('permission-denied', 'The signed-in account does not own this tenant record.');
    }
    const currentLeaseEndDate = tenantSnapshot.get('leaseEndDate');
    if (!isValidDateString(currentLeaseEndDate)) {
      throw new HttpsError('failed-precondition', 'The tenant does not have a valid lease end date.');
    }
    if (currentLeaseEndDate > latestRequestDate) {
      throw new HttpsError(
        'failed-precondition',
        'Lease renewal requests can be submitted within 45 days of the lease end date.'
      );
    }
    if (requestedLeaseEndDate <= currentLeaseEndDate) {
      throw new HttpsError(
        'invalid-argument',
        'The requested renewal date must be after the current lease end date.'
      );
    }
    if (existingReports.docs.some((report) =>
      report.get('type') === 'Lease Renewal' &&
      (report.get('status') === 'Pending' || report.get('status') === 'Under Review')
    )) {
      throw new HttpsError(
        'already-exists',
        'A lease renewal request is already waiting for management review.'
      );
    }

    const reportRef = db.collection('tenantReports').doc();
    const submittedAt = new Date().toISOString();
    transaction.set(reportRef, {
      type: 'Lease Renewal',
      tenant: tenantSnapshot.get('name') ?? '',
      tenantEmail,
      tenantId,
      room: String(tenantSnapshot.get('roomNumber') ?? ''),
      subject: 'Lease renewal request',
      description: 'The tenant requested a lease renewal.',
      date: submittedAt,
      updatedAt: submittedAt,
      status: 'Pending',
      priority: 'Normal',
      statusHistory: [{
        status: 'Pending',
        updatedAt: submittedAt,
        actor: 'Tenant',
        message: 'Lease renewal request submitted'
      }],
      currentLeaseEndDate,
      requestedLeaseEndDate
    });
    return { reportId: reportRef.id };
  });
});

export const decideLeaseRenewalRequest = onCall(async (request) => {
  await requireAdministrator(request.auth?.uid);
  const reportId = typeof request.data?.reportId === 'string'
    ? request.data.reportId.trim()
    : '';
  const status = request.data?.status;
  const approvedLeaseEndDate = typeof request.data?.approvedLeaseEndDate === 'string'
    ? request.data.approvedLeaseEndDate.trim()
    : '';
  const reply = typeof request.data?.reply === 'string'
    ? request.data.reply.trim()
    : '';
  if (!reportId) {
    throw new HttpsError('invalid-argument', 'A renewal report ID is required.');
  }
  if (status !== 'Approved' && status !== 'Rejected') {
    throw new HttpsError('invalid-argument', 'Choose Approved or Rejected.');
  }
  if (reply.length > 2000) {
    throw new HttpsError('invalid-argument', 'The reply must be 2000 characters or fewer.');
  }
  if (status === 'Approved' && !isValidDateString(approvedLeaseEndDate)) {
    throw new HttpsError('invalid-argument', 'Choose a valid approved lease end date.');
  }

  const reportRef = db.collection('tenantReports').doc(reportId);
  const decidedAt = new Date().toISOString();
  return db.runTransaction(async (transaction) => {
    const reportSnapshot = await transaction.get(reportRef);
    if (!reportSnapshot.exists || reportSnapshot.get('type') !== 'Lease Renewal') {
      throw new HttpsError('not-found', 'Lease renewal request not found.');
    }

    const report = reportSnapshot.data()!;
    if (report.status === 'Approved' || report.status === 'Rejected') {
      if (report.status === status &&
          (status === 'Rejected' || report.approvedLeaseEndDate === approvedLeaseEndDate)) {
        return {
          leaseEndDate: typeof report.approvedLeaseEndDate === 'string'
            ? report.approvedLeaseEndDate
            : null
        };
      }
      throw new HttpsError('failed-precondition', 'This lease renewal request has already been decided.');
    }

    const tenantId = typeof report.tenantId === 'string' ? report.tenantId.trim() : '';
    const tenantEmail = typeof report.tenantEmail === 'string'
      ? report.tenantEmail.trim().toLowerCase()
      : '';
    if (!tenantId || !tenantEmail) {
      throw new HttpsError('failed-precondition', 'The renewal request is missing tenant identity details.');
    }

    const tenantRef = db.collection('tenants').doc(tenantId);
    const tenantSnapshot = await transaction.get(tenantRef);
    if (status === 'Approved') {
      if (!tenantSnapshot.exists ||
          tenantSnapshot.get('status') !== 'active' ||
          String(tenantSnapshot.get('email') ?? '').trim().toLowerCase() !== tenantEmail) {
        throw new HttpsError('failed-precondition', 'The tenant account for this request is no longer active.');
      }
      const currentLeaseEndDate = report.currentLeaseEndDate;
      if (!isValidDateString(currentLeaseEndDate) ||
          tenantSnapshot.get('leaseEndDate') !== currentLeaseEndDate) {
        throw new HttpsError(
          'failed-precondition',
          'The tenant lease changed after this request was submitted. Review the current lease before deciding.'
        );
      }
      if (approvedLeaseEndDate <= currentLeaseEndDate) {
        throw new HttpsError(
          'invalid-argument',
          'The approved lease end date must be after the tenant’s current lease end date.'
        );
      }
    }

    const tenantRoomNumber = tenantSnapshot.exists
      ? String(tenantSnapshot.get('roomNumber') ?? '').trim()
      : '';
    const roomRef = tenantRoomNumber ? db.collection('rooms').doc(tenantRoomNumber) : null;
    const roomSnapshot = roomRef ? await transaction.get(roomRef) : null;

    transaction.update(reportRef, {
      status,
      reply,
      decidedAt,
      updatedAt: decidedAt,
      statusHistory: FieldValue.arrayUnion({
        status,
        updatedAt: decidedAt,
        actor: 'Admin',
        message: reply || (status === 'Approved'
          ? `Lease renewal approved through ${approvedLeaseEndDate}.`
          : 'Lease renewal rejected.')
      }),
      ...(status === 'Approved' ? { approvedLeaseEndDate } : {})
    });
    if (status === 'Approved') {
      transaction.update(tenantRef, {
        leaseEndDate: approvedLeaseEndDate,
        leaseRenewalDeclined: false
      });
      if (roomRef && roomSnapshot?.exists && roomSnapshot.get('upcomingAvailabilityTenantId') === tenantId) {
        transaction.update(roomRef, {
          upcomingAvailableDate: FieldValue.delete(),
          upcomingAvailableSlots: FieldValue.delete(),
          upcomingAvailabilityTenantId: FieldValue.delete()
        });
      }
    } else if (tenantSnapshot.exists && tenantSnapshot.get('status') === 'active') {
      transaction.update(tenantRef, { leaseRenewalDeclined: true });
      const currentEndDate = String(tenantSnapshot.get('leaseEndDate') ?? '').trim();
      const todayIso = decidedAt.slice(0, 10);
      if (roomRef && roomSnapshot?.exists &&
          roomSnapshot.get('status') !== 'maintenance' &&
          isWithinUpcomingAvailabilityWindow(currentEndDate, todayIso)) {
        const tenantOccupants = Math.max(1, Number(tenantSnapshot.get('numberOfOccupants') ?? 1));
        const existingDate = typeof roomSnapshot.get('upcomingAvailableDate') === 'string'
          ? String(roomSnapshot.get('upcomingAvailableDate')).trim()
          : '';
        if (!existingDate ||
            roomSnapshot.get('upcomingAvailabilityTenantId') === tenantId ||
            currentEndDate <= existingDate) {
          transaction.update(roomRef, {
            upcomingAvailableDate: currentEndDate,
            upcomingAvailableSlots: tenantOccupants,
            upcomingAvailabilityTenantId: tenantId
          });
        }
      }
    }

    const renewalMessage = status === 'Approved'
      ? `Your lease renewal was approved. Your new lease end date is ${approvedLeaseEndDate}.`
      : 'Your lease renewal request was rejected.';
    transaction.set(db.collection('notifications').doc(), {
      recipient: `tenant:${tenantEmail}`,
      title: `Lease renewal ${status.toLowerCase()}`,
      message: `${renewalMessage}${reply ? ` Management reply: ${reply}` : ''}`,
      type: 'requests',
      read: false,
      createdAt: decidedAt,
      link: '/tenant/requests'
    });

    return { leaseEndDate: status === 'Approved' ? approvedLeaseEndDate : null };
  });
});

export const decideBillingExtension = onCall(async (request) => {
  await requireAdministrator(request.auth?.uid);
  const reportId = typeof request.data?.reportId === 'string'
    ? request.data.reportId.trim()
    : '';
  const status = request.data?.status;
  const reply = typeof request.data?.reply === 'string'
    ? request.data.reply.trim()
    : '';
  if (!reportId) {
    throw new HttpsError('invalid-argument', 'A report ID is required.');
  }
  if (status !== 'Approved' && status !== 'Rejected') {
    throw new HttpsError('invalid-argument', 'Choose Approved or Rejected.');
  }
  if (!reply) {
    throw new HttpsError('invalid-argument', 'A reply is required.');
  }

  const reportRef = db.collection('tenantReports').doc(reportId);
  const decidedAt = new Date().toISOString();
  const result = await db.runTransaction(async (transaction) => {
    const reportSnapshot = await transaction.get(reportRef);
    if (!reportSnapshot.exists) {
      throw new HttpsError('not-found', 'Billing extension report not found.');
    }
    const report = reportSnapshot.data()!;
    if (report.type !== 'Billing Extension') {
      throw new HttpsError('failed-precondition', 'This report is not a billing extension.');
    }
    if ((report.status === 'Approved' || report.status === 'Rejected') &&
        report.status !== status) {
      throw new HttpsError('failed-precondition', 'This billing extension has already been decided.');
    }

    const dueDate = typeof report.requestedDueDate === 'string'
      ? report.requestedDueDate.trim()
      : '';
    if (status === 'Approved' && !isValidDateString(dueDate)) {
      throw new HttpsError('failed-precondition', 'The approved report is missing a valid due date.');
    }

    const tenantEmail = typeof report.tenantEmail === 'string'
      ? report.tenantEmail.trim()
      : '';
    let billId: string | null = null;
    let effectiveDueDate: string | null = null;
    let matchedBy: 'billId' | 'tenant-category' | null = null;
    let billUpdated = false;
    let shouldNotify = report.status !== status;

    if (status === 'Approved') {
      const identity: ExtensionBillIdentity = {
        tenantId: typeof report.tenantId === 'string' ? report.tenantId.trim() : '',
        tenantEmail,
        billCategory: typeof report.billCategory === 'string'
          ? report.billCategory.trim()
          : ''
      };
      const requestedBillId = typeof report.billId === 'string' ? report.billId.trim() : '';
      const candidateSnapshots: FirebaseFirestore.DocumentSnapshot[] = [];
      if (requestedBillId) {
        const linkedBill = await transaction.get(db.collection('bills').doc(requestedBillId));
        if (linkedBill.exists) {
          candidateSnapshots.push(linkedBill as FirebaseFirestore.QueryDocumentSnapshot);
        }
      }

      const linkedResolution = resolveExtensionBill(
        candidateSnapshots.map((snapshot) => ({
          id: snapshot.id,
          ...snapshot.data()
        })),
        identity,
        requestedBillId
      );
      let resolution = linkedResolution;
      if (resolution.matchedBy !== 'billId') {
        const tenantId = identity.tenantId;
        const tenantQuery = tenantId
          ? db.collection('bills').where('tenantId', '==', tenantId)
          : db.collection('bills').where('tenantEmail', '==', tenantEmail);
        const matchingBills = await transaction.get(tenantQuery);
        const allCandidates = new Map(candidateSnapshots.map((snapshot) => [snapshot.id, snapshot]));
        matchingBills.docs.forEach((snapshot) => allCandidates.set(snapshot.id, snapshot));
        resolution = resolveExtensionBill(
          [...allCandidates.values()].map((snapshot) => ({
            id: snapshot.id,
            ...snapshot.data()
          })),
          identity,
          requestedBillId
        );
      }
      if (!resolution.bill) {
        console.error('Billing extension could not uniquely match an existing bill.', {
          reportId,
          requestedBillId: requestedBillId || null,
          tenantId: identity.tenantId || null,
          category: identity.billCategory || null,
          candidateCount: resolution.candidateCount
        });
        throw new HttpsError(
          'failed-precondition',
          'The bill could not be matched safely. Check the tenant, category, and bill ID.'
        );
      }

      const resolvedBillId = resolution.bill.id;
      billId = resolvedBillId;
      matchedBy = resolution.matchedBy;
      const billRef = db.collection('bills').doc(resolvedBillId);
      const billSnapshot = await transaction.get(billRef);
      if (!billSnapshot.exists) {
        throw new HttpsError('not-found', 'The selected bill could not be found.');
      }
      const approvedQuery = await transaction.get(
        db.collection('tenantReports').where('billId', '==', resolvedBillId)
      );
      const approvedExtensions: Array<ApprovedExtension & { billId: string }> = [];
      approvedQuery.docs.forEach((snapshot) => {
        const approved = snapshot.data();
        if (approved.type === 'Billing Extension' &&
            approved.status === 'Approved' &&
            typeof approved.requestedDueDate === 'string' &&
            isValidDateString(approved.requestedDueDate)) {
          approvedExtensions.push({
            id: snapshot.id,
            status: approved.status,
            requestedDueDate: approved.requestedDueDate,
            decidedAt: typeof approved.decidedAt === 'string' ? approved.decidedAt : undefined,
            date: typeof approved.date === 'string' ? approved.date : undefined,
            billId: resolvedBillId
          });
        }
      });
      if (report.status !== 'Approved') {
        approvedExtensions.push({
          id: reportId,
          status: 'Approved',
          requestedDueDate: dueDate,
          decidedAt,
          date: typeof report.date === 'string' ? report.date : undefined,
          billId: resolvedBillId
        });
      } else if (!approvedExtensions.some((extension) => extension.id === reportId)) {
        approvedExtensions.push({
          id: reportId,
          status: 'Approved',
          requestedDueDate: dueDate,
          decidedAt: typeof report.decidedAt === 'string' ? report.decidedAt : undefined,
          date: typeof report.date === 'string' ? report.date : undefined,
          billId: resolvedBillId
        });
      }

      const latestExtension = latestApprovedExtension(approvedExtensions);
      if (!latestExtension) {
        throw new HttpsError('failed-precondition', 'No valid approved extension date was found.');
      }
      effectiveDueDate = latestExtension.requestedDueDate;
      billUpdated = billSnapshot.get('dueDate') !== effectiveDueDate;

      if (report.status !== 'Approved') {
        transaction.update(reportRef, {
          status,
          reply,
          decidedAt,
          billId,
          updatedAt: decidedAt,
          statusHistory: FieldValue.arrayUnion({
            status,
            updatedAt: decidedAt,
            actor: 'Admin',
            message: reply || `Billing extension ${status.toLowerCase()}.`
          })
        });
      } else if (requestedBillId !== resolvedBillId) {
        transaction.update(reportRef, { billId: resolvedBillId });
      }
      if (billUpdated) {
        transaction.update(billRef, { dueDate: effectiveDueDate });
      }
      shouldNotify = report.status !== 'Approved';
    } else if (report.status !== 'Rejected') {
      transaction.update(reportRef, {
        status,
        reply,
        decidedAt,
        updatedAt: decidedAt,
        statusHistory: FieldValue.arrayUnion({
          status,
          updatedAt: decidedAt,
          actor: 'Admin',
          message: reply || `Billing extension ${status.toLowerCase()}.`
        })
      });
    }

    if (shouldNotify && tenantEmail) {
      transaction.set(db.collection('notifications').doc(), {
        recipient: `tenant:${tenantEmail.toLowerCase()}`,
        title: `Billing extension ${status.toLowerCase()}`,
        message: `${reply} ${
          status === 'Approved'
            ? `The new due date is ${effectiveDueDate}.`
            : 'Your billing extension was rejected.'
        }`,
        type: 'bills',
        read: false,
        createdAt: decidedAt,
        link: '/tenant/billing'
      });
    }
    return { billId, dueDate: effectiveDueDate, matchedBy, billUpdated };
  });
  if (result.billId) {
    console.info('Billing extension decision applied to bill.', {
      reportId,
      billId: result.billId,
      matchedBy: result.matchedBy,
      dueDate: result.dueDate,
      billUpdated: result.billUpdated
    });
  }
  return { billId: result.billId, dueDate: result.dueDate };
});

export const reconcileBillingExtensions = onCall(async (request) => {
  await requireAdministrator(request.auth?.uid);
  return reconcileAllApprovedBillingExtensions();
});

async function reconcileAllApprovedBillingExtensions(): Promise<{ updatedCount: number }> {
  const reports = await db.collection('tenantReports').get();
  const reportsByBill = new Map<string, Array<{
    id: string;
    ref: FirebaseFirestore.DocumentReference;
  }>>();

  for (const reportSnapshot of reports.docs) {
    const report = reportSnapshot.data();
    if (report.type !== 'Billing Extension' || report.status !== 'Approved') continue;
    const dueDate = typeof report.requestedDueDate === 'string'
      ? report.requestedDueDate.trim()
      : '';
    if (!isValidDateString(dueDate)) {
      console.error('Approved billing extension has an invalid requested due date.', {
        reportId: reportSnapshot.id,
        requestedDueDate: report.requestedDueDate ?? null
      });
      continue;
    }
    const tenantEmail = typeof report.tenantEmail === 'string'
      ? report.tenantEmail.trim()
      : '';
    const identity: ExtensionBillIdentity = {
      tenantId: typeof report.tenantId === 'string' ? report.tenantId.trim() : '',
      tenantEmail,
      billCategory: typeof report.billCategory === 'string'
        ? report.billCategory.trim()
        : ''
    };
    const requestedBillId = typeof report.billId === 'string'
      ? report.billId.trim()
      : '';
    const directBill = requestedBillId
      ? await db.collection('bills').doc(requestedBillId).get()
      : null;
    const directResolution = resolveExtensionBill(
      directBill?.exists
        ? [{ id: directBill.id, ...directBill.data() }]
        : [],
      identity,
      requestedBillId
    );
    let resolution = directResolution;
    if (resolution.matchedBy !== 'billId') {
      const tenantQuery = identity.tenantId
        ? db.collection('bills').where('tenantId', '==', identity.tenantId)
        : db.collection('bills').where('tenantEmail', '==', tenantEmail);
      const matchingBills = identity.tenantId || tenantEmail
        ? await tenantQuery.get()
        : null;
      const candidates = new Map<string, ExtensionBillCandidate>();
      if (directBill?.exists) {
        candidates.set(directBill.id, { id: directBill.id, ...directBill.data() });
      }
      matchingBills?.docs.forEach((billSnapshot) => {
        candidates.set(billSnapshot.id, { id: billSnapshot.id, ...billSnapshot.data() });
      });
      resolution = resolveExtensionBill([...candidates.values()], identity, requestedBillId);
    }
    if (!resolution.bill) {
      console.error('Approved billing extension could not uniquely match a bill.', {
        reportId: reportSnapshot.id,
        requestedBillId: requestedBillId || null,
        tenantId: identity.tenantId || null,
        category: identity.billCategory || null,
        candidateCount: resolution.candidateCount
      });
      continue;
    }

    const group = reportsByBill.get(resolution.bill.id) ?? [];
    group.push({
      id: reportSnapshot.id,
      ref: reportSnapshot.ref
    });
    reportsByBill.set(resolution.bill.id, group);
  }

  let updatedCount = 0;
  for (const [billId, reconciledReports] of reportsByBill) {
    const billRef = db.collection('bills').doc(billId);
    const didUpdate = await db.runTransaction(async (transaction) => {
      const [billSnapshot, linkedReports, fallbackReports] = await Promise.all([
        transaction.get(billRef),
        transaction.get(db.collection('tenantReports').where('billId', '==', billId)),
        Promise.all(reconciledReports.map((report) => transaction.get(report.ref)))
      ]);
      if (!billSnapshot.exists) return false;

      const extensionSnapshots = new Map<string, FirebaseFirestore.DocumentSnapshot>();
      linkedReports.docs.forEach((snapshot) => extensionSnapshots.set(snapshot.id, snapshot));
      fallbackReports.forEach((snapshot) => extensionSnapshots.set(snapshot.id, snapshot));

      const currentBill = {
        id: billSnapshot.id,
        ...billSnapshot.data()
      } as ExtensionBillCandidate;
      const approvedExtensions: Array<ApprovedExtension & { billId: string }> = [];
      const billIdCorrections: FirebaseFirestore.DocumentReference[] = [];

      extensionSnapshots.forEach((snapshot, id) => {
        if (!snapshot.exists) return;
        const report = snapshot.data()!;
        if (report.type !== 'Billing Extension' || report.status !== 'Approved' ||
            typeof report.requestedDueDate !== 'string' ||
            !isValidDateString(report.requestedDueDate)) {
          return;
        }
        const identity: ExtensionBillIdentity = {
          tenantId: typeof report.tenantId === 'string' ? report.tenantId.trim() : '',
          tenantEmail: typeof report.tenantEmail === 'string' ? report.tenantEmail.trim() : '',
          billCategory: typeof report.billCategory === 'string' ? report.billCategory.trim() : ''
        };
        if (!resolveExtensionBill([currentBill], identity, billId).bill) return;

        approvedExtensions.push({
          id,
          status: report.status,
          requestedDueDate: report.requestedDueDate,
          decidedAt: typeof report.decidedAt === 'string' ? report.decidedAt : undefined,
          date: typeof report.date === 'string' ? report.date : undefined,
          billId
        });
        if (report.billId !== billId) {
          billIdCorrections.push(snapshot.ref);
        }
      });

      const latestExtension = latestApprovedExtension(approvedExtensions);
      if (!latestExtension) return false;
      billIdCorrections.forEach((reportRef) => transaction.update(reportRef, { billId }));

      const dueDateChanged = billSnapshot.get('dueDate') !== latestExtension.requestedDueDate;
      if (dueDateChanged) {
        transaction.update(billRef, { dueDate: latestExtension.requestedDueDate });
      }
      console.info('Billing extension reconciliation checked bill.', {
        billId,
        reportId: latestExtension.id,
        dueDate: latestExtension.requestedDueDate,
        dueDateChanged
      });
      return dueDateChanged;
    });
    if (didUpdate) updatedCount += 1;
  }
  return { updatedCount };
}

export const sendScheduledBillingExtensionReconciliation = onSchedule(
  { schedule: 'every 5 minutes', timeZone: 'Asia/Manila' },
  async () => {
    const result = await reconcileAllApprovedBillingExtensions();
    console.log(`Billing extension reconciliation updated ${result.updatedCount} bill(s).`);
  }
);

export const confirmPendingLease = onCall({ secrets: [semaphoreApiKey] }, async (request) => {
  await requireAdministrator(request.auth?.uid);

  const tenantId = typeof request.data?.tenantId === 'string' ? request.data.tenantId : '';
  const leaseStartDate = request.data?.leaseStartDate;
  const leaseEndDate = request.data?.leaseEndDate;
  const rentAmount = Number(request.data?.rentAmount);
  const advanceRentMonths = Number(request.data?.advanceRentMonths);
  const requestedSecurityDepositMonths =
    request.data?.securityDepositMonths !== undefined &&
    request.data?.securityDepositMonths !== null
    ? Number(request.data?.securityDepositMonths)
    : undefined;
  const hasRequestedSecurityDepositMonths = requestedSecurityDepositMonths !== undefined;
  const legacySecurityDepositAmount = Number(request.data?.securityDepositAmount);
  if (!tenantId ||
      !isValidDateString(leaseStartDate) ||
      !isValidDateString(leaseEndDate) ||
      leaseEndDate < leaseStartDate ||
      !Number.isFinite(rentAmount) || rentAmount < 0 ||
      !Number.isInteger(advanceRentMonths) || advanceRentMonths < 1 ||
      (hasRequestedSecurityDepositMonths &&
        (typeof requestedSecurityDepositMonths !== 'number' ||
          !Number.isInteger(requestedSecurityDepositMonths) ||
          requestedSecurityDepositMonths < 0)) ||
      (!hasRequestedSecurityDepositMonths &&
        (!Number.isFinite(legacySecurityDepositAmount) || legacySecurityDepositAmount < 0))) {
    throw new HttpsError('invalid-argument', 'Provide valid lease dates, monthly rent, at least one whole month of advance rent, and a non-negative whole number of security-deposit months.');
  }

  const tenantRef = db.collection('tenants').doc(tenantId);
  const advanceBillRef = db.collection('bills').doc(`lease-advance-${tenantId}`);
  const depositRef = db.collection('securityDeposits').doc(tenantId);
  const confirmedAt = new Date().toISOString();
  const leaseResult = await db.runTransaction(async (transaction) => {
    const tenantSnapshot = await transaction.get(tenantRef);
    if (!tenantSnapshot.exists) {
      throw new HttpsError('not-found', 'Tenant account not found.');
    }

    const tenant = tenantSnapshot.data()!;
    const pending = tenant.leaseStatus === 'pending' ||
      !tenant.leaseStartDate || !tenant.leaseEndDate;
    const advanceBillSnapshot = pending ? await transaction.get(advanceBillRef) : null;
    const roomRefForUpcomingClear = !pending && tenant.leaseRenewalDeclined === true && tenant.roomNumber
      ? db.collection('rooms').doc(String(tenant.roomNumber))
      : null;
    const roomSnapshotForUpcomingClear = roomRefForUpcomingClear
      ? await transaction.get(roomRefForUpcomingClear)
      : null;
    let savedSecurityDepositAmount = Number(
      tenant.securityDepositAmount ?? legacySecurityDepositAmount
    );
    let savedSecurityDepositMonths = Number(tenant.securityDepositMonths ?? 0);
    let savedRentAmount = rentAmount;
    let depositSnapshot = null;
    let competingRejectionsToApply: Array<{
      ref: FirebaseFirestore.DocumentReference;
      rejectionReason: string;
      smsConsent: boolean;
      phone: unknown;
      smsMessage: string;
    }> = [];
    if (pending) {
      const roomRefForLease = db.collection('rooms').doc(String(tenant.roomNumber ?? ''));
      const [roomSnapshot, roomTenants, candidateAppsSnapshot] = await Promise.all([
        transaction.get(roomRefForLease),
        transaction.get(db.collection('tenants').where('roomNumber', '==', String(tenant.roomNumber ?? ''))),
        transaction.get(db.collection('applications').where('status', 'in', ['Pending', 'Under Review']))
      ]);
      depositSnapshot = await transaction.get(depositRef);
      if (!roomSnapshot.exists) {
        throw new HttpsError('failed-precondition', 'The tenant’s assigned room could not be found.');
      }

      const room = roomSnapshot.data()!;
      const roomType = room.roomType === 'Double' ? 'Shared' : room.roomType;
      const totalOccupants = roomTenants.docs.reduce((total, occupant) =>
        occupant.get('status') === 'inactive'
          ? total
          : total + Number(occupant.get('numberOfOccupants') ?? 1), 0);
      const tenantOccupants = Number(tenant.numberOfOccupants ?? 1);
      if (!Number.isInteger(tenantOccupants) || tenantOccupants < 1 ||
          !Number.isInteger(totalOccupants) || totalOccupants < tenantOccupants) {
        throw new HttpsError('failed-precondition', 'The room’s current occupant count is invalid.');
      }
      const roomNumberStr = String(tenant.roomNumber ?? '');
      const defaultCapacity = roomType === 'Shared' || roomType === 'Suite' ? 4 : 1;
      const roomCapacity = roomType === 'Single'
        ? 1
        : Number(room.maxOccupancyCapacity ?? defaultCapacity);
      const remainingSlots = Math.max(roomCapacity - totalOccupants, 0);
      const competingCandidates = candidateAppsSnapshot.docs.map((docSnapshot) => ({
        id: docSnapshot.id,
        ref: docSnapshot.ref,
        preferredRoom: docSnapshot.get('preferredRoom'),
        status: docSnapshot.get('status'),
        numberOfOccupants: docSnapshot.get('numberOfOccupants'),
        smsConsent: docSnapshot.get('smsConsent') === true,
        phone: docSnapshot.get('phone')
      }));
      competingRejectionsToApply = selectCompetingApplicationsToReject(competingCandidates, {
        approvedApplicationId: String(tenant.approvedApplicationId ?? ''),
        roomNumber: roomNumberStr,
        roomType,
        remainingSlots,
        extractRoomNumber: getRoomNumber
      }).map(({ candidate, rejectionReason, smsMessage }) => ({
        ref: candidate.ref,
        rejectionReason,
        smsConsent: candidate.smsConsent,
        phone: candidate.phone,
        smsMessage
      }));
      const roomRent = Number(room.monthlyRent ?? tenant.rentAmount);
      const roomDeposit = Number(room.securityDepositAmount ?? tenant.securityDepositAmount ?? 0);
      if (!Number.isFinite(roomRent) || roomRent < 0 ||
          (!hasRequestedSecurityDepositMonths &&
            (!Number.isFinite(roomDeposit) || roomDeposit < 0))) {
        throw new HttpsError('failed-precondition', 'The room rent or security deposit amount is invalid.');
      }
      savedRentAmount = roomType === 'Shared'
        ? calculateFixedSharedRoomCharge(roomRent, tenantOccupants)
        : roomRent;
      if (hasRequestedSecurityDepositMonths) {
        savedSecurityDepositMonths = requestedSecurityDepositMonths ?? 0;
        savedSecurityDepositAmount = Math.round(
          savedRentAmount * savedSecurityDepositMonths * 100
        ) / 100;
      } else {
        savedSecurityDepositAmount = roomType === 'Shared'
          ? calculateFixedSharedRoomCharge(roomDeposit, tenantOccupants)
          : roomDeposit;
      }
      if (depositSnapshot.exists) {
        const existingDepositAmount = Number(depositSnapshot.get('amount') ?? 0);
        if (!Number.isFinite(existingDepositAmount) || existingDepositAmount < 0) {
          throw new HttpsError('failed-precondition', 'The existing security deposit record has an invalid amount.');
        }
        if (hasRequestedSecurityDepositMonths &&
            Math.round(existingDepositAmount * 100) !==
              Math.round(savedSecurityDepositAmount * 100)) {
          throw new HttpsError(
            'failed-precondition',
            'An existing security deposit has already been billed and cannot be changed here.'
          );
        }
        savedSecurityDepositAmount = existingDepositAmount;
        if (!hasRequestedSecurityDepositMonths) {
          savedSecurityDepositMonths = Number(
            depositSnapshot.get('months') ?? tenant.securityDepositMonths ?? savedSecurityDepositMonths
          );
          if (!Number.isInteger(savedSecurityDepositMonths) || savedSecurityDepositMonths < 0) {
            throw new HttpsError('failed-precondition', 'The existing security-deposit month count is invalid.');
          }
        }
      }
    }

    const advanceRentAmount = savedRentAmount * advanceRentMonths;
    const shouldCreateAdvanceBill = pending &&
      advanceRentAmount > 0 &&
      !advanceBillSnapshot?.exists;
    const tenantBalance = Number(tenant.balance ?? 0);
    if (!Number.isFinite(tenantBalance)) {
      throw new HttpsError('failed-precondition', 'The tenant account balance is invalid.');
    }
    const advanceRentCredit = shouldCreateAdvanceBill
      ? Math.min(Math.max(tenantBalance, 0), advanceRentAmount)
      : 0;
    const advanceRentDue = advanceRentAmount - advanceRentCredit;
    const depositAmountPaid = depositSnapshot?.exists
      ? Number(depositSnapshot.get('amountPaid') ?? 0)
      : 0;
    if (!Number.isFinite(depositAmountPaid) || depositAmountPaid < 0) {
      throw new HttpsError('failed-precondition', 'The existing security deposit payment amount is invalid.');
    }
    if (pending && hasRequestedSecurityDepositMonths &&
        depositAmountPaid > savedSecurityDepositAmount) {
      throw new HttpsError(
        'failed-precondition',
        'The existing security-deposit payments exceed the agreed deposit amount.'
      );
    }
    const depositOutstanding = Math.max(savedSecurityDepositAmount - depositAmountPaid, 0);
    const availableCreditAfterAdvance = Math.max(tenantBalance - advanceRentCredit, 0);
    const depositCredit = pending
      ? Math.min(availableCreditAfterAdvance, depositOutstanding)
      : 0;
    const depositAmountPaidAfterCredit = depositAmountPaid + depositCredit;
    const depositBalanceDue = Math.max(savedSecurityDepositAmount - depositAmountPaidAfterCredit, 0);
    const updates: Record<string, unknown> = {
      leaseStartDate,
      leaseEndDate,
      ...(!tenant.actualMoveInDate ? { actualMoveInDate: leaseStartDate } : {}),
      rentAmount: savedRentAmount,
      leaseStatus: 'active',
      leaseRenewalDeclined: false
    };
    if (pending) {
      updates['securityDepositAmount'] = savedSecurityDepositAmount;
      if (hasRequestedSecurityDepositMonths) {
        updates['securityDepositMonths'] = savedSecurityDepositMonths;
      }
      if (shouldCreateAdvanceBill) {
        updates['balance'] = tenantBalance - advanceRentAmount - depositCredit;
      } else if (depositCredit > 0) {
        updates['balance'] = tenantBalance - depositCredit;
      }
    }
    transaction.update(tenantRef, updates);
    if (roomRefForUpcomingClear && roomSnapshotForUpcomingClear?.exists &&
        roomSnapshotForUpcomingClear.get('upcomingAvailabilityTenantId') === tenantId) {
      transaction.update(roomRefForUpcomingClear, {
        upcomingAvailableDate: FieldValue.delete(),
        upcomingAvailableSlots: FieldValue.delete(),
        upcomingAvailabilityTenantId: FieldValue.delete()
      });
    }

    if (pending && savedSecurityDepositAmount > 0 && !depositSnapshot?.exists) {
      transaction.set(depositRef, {
        tenantId,
        tenantEmail: tenant.email,
        tenantName: tenant.name,
        roomNumber: tenant.roomNumber,
        amount: savedSecurityDepositAmount,
        amountPaid: depositAmountPaidAfterCredit,
        balanceDue: depositBalanceDue,
        dueDate: leaseStartDate,
        status: depositBalanceDue === 0 ? 'Paid' : 'Unpaid',
        ...(hasRequestedSecurityDepositMonths
          ? { months: savedSecurityDepositMonths }
          : {}),
        createdAt: FieldValue.serverTimestamp()
      });
      const notification = createBillingNotification(
        tenant.email,
        'Security deposit billed',
        `A ₱${savedSecurityDepositAmount.toFixed(2)} security deposit` +
          `${hasRequestedSecurityDepositMonths
            ? ` (${savedSecurityDepositMonths} month${savedSecurityDepositMonths === 1 ? '' : 's'})`
            : ''} was added to your account.`
      );
      if (notification) {
        transaction.set(db.collection('notifications').doc(), notification);
      }
    } else if (pending && depositSnapshot?.exists) {
      const depositUpdates: Record<string, unknown> = {
        amountPaid: depositAmountPaidAfterCredit,
        balanceDue: depositBalanceDue,
        status: depositBalanceDue === 0 ? 'Paid' : 'Unpaid'
      };
      if (hasRequestedSecurityDepositMonths) {
        depositUpdates['months'] = savedSecurityDepositMonths;
      }
      if (depositCredit > 0 || hasRequestedSecurityDepositMonths) {
        transaction.update(depositRef, depositUpdates);
      }
    }
    if (depositCredit > 0) {
      recordAccountCreditPayment(transaction, {
        tenantId,
        tenantEmail: tenant.email,
        amount: depositCredit,
        securityDepositId: depositRef.id,
        securityDeposit: true
      });
    }

    if (shouldCreateAdvanceBill) {
      transaction.set(advanceBillRef, {
        tenantId,
        tenantEmail: tenant.email,
        tenantName: tenant.name,
        roomNumber: tenant.roomNumber,
        description: `${advanceRentMonths} month${advanceRentMonths === 1 ? '' : 's'} advance rent`,
        category: 'Rent',
        advanceRentMonths,
        amount: advanceRentAmount,
        amountPaid: advanceRentCredit,
        balanceDue: advanceRentDue,
        dueDate: leaseStartDate,
        status: advanceRentDue === 0 ? 'Paid' : 'Unpaid',
        createdAt: FieldValue.serverTimestamp()
      });
      const notification = createBillingNotification(
        tenant.email,
        'Advance rent billed',
        `A ₱${advanceRentAmount.toFixed(2)} advance-rent bill was added to your account.`
      );
      if (notification) {
        transaction.set(db.collection('notifications').doc(), notification);
      }
      recordAccountCreditPayment(transaction, {
        tenantId,
        tenantEmail: tenant.email,
        amount: advanceRentCredit,
        billId: advanceBillRef.id,
        category: 'Rent'
      });
    }

    const rejectedSmsRecipients: Array<{ phone: unknown; message: string }> = [];
    for (const rejection of competingRejectionsToApply) {
      transaction.update(rejection.ref, {
        status: 'Rejected',
        rejectionReason: rejection.rejectionReason,
        reviewedAt: confirmedAt,
        reviewedBy: request.auth?.uid
      });
      if (rejection.smsConsent) {
        rejectedSmsRecipients.push({
          phone: rejection.phone,
          message: rejection.smsMessage
        });
      }
    }

    return {
      response: {
        billId: shouldCreateAdvanceBill ? advanceBillRef.id : null,
        securityDepositAmount: pending
          ? savedSecurityDepositAmount
          : Number(tenant.securityDepositAmount ?? 0),
        securityDepositMonths: pending
          ? savedSecurityDepositMonths
          : Number(tenant.securityDepositMonths ?? 0),
        rentAmount: savedRentAmount,
        balance: shouldCreateAdvanceBill
          ? tenantBalance - advanceRentAmount - depositCredit
          : tenantBalance - depositCredit,
        rejectedCompetingCount: competingRejectionsToApply.length
      },
      rejectedSmsRecipients
    };
  });

  if (leaseResult.rejectedSmsRecipients.length > 0) {
    await Promise.all(
      leaseResult.rejectedSmsRecipients.map(({ phone, message }) =>
        sendSemaphoreSms(phone, message).catch((error) => {
          logger.error('Competing applicant rejection SMS failed after lease confirmation.', { error });
        })
      )
    );
  }

  return leaseResult.response;
});

const maxTenantPaymentProofSize = 5 * 1024 * 1024;
const tenantPaymentProofTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

async function validateTenantPaymentProof(
  tenantId: string,
  valuePath: unknown,
  valueUrl: unknown
): Promise<{ proofImagePath: string; proofImageUrl: string }> {
  if (typeof valueUrl !== 'string') {
    throw new HttpsError('invalid-argument', 'Upload a valid proof of payment photo.');
  }
  const bucket = getStorage().bucket();
  const objectPath = communityImageObjectPath(
    valueUrl,
    bucket.name,
    `tenant-payment-proofs/${tenantId}/`
  );
  if (!objectPath || valuePath !== objectPath) {
    throw new HttpsError('invalid-argument', 'Upload a valid proof of payment photo.');
  }

  const proofFile = bucket.file(objectPath);
  const [exists] = await proofFile.exists();
  if (!exists) {
    throw new HttpsError('invalid-argument', 'Upload a proof of payment photo before submitting.');
  }
  const [metadata] = await proofFile.getMetadata();
  const size = Number(metadata.size);
  if (!tenantPaymentProofTypes.has(metadata.contentType ?? '') ||
      !Number.isFinite(size) || size <= 0 || size > maxTenantPaymentProofSize) {
    throw new HttpsError(
      'invalid-argument',
      'Proof photos must be JPG, PNG, or WebP images no larger than 5 MB.'
    );
  }
  return { proofImagePath: objectPath, proofImageUrl: valueUrl };
}

function roundCurrency(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function effectiveBillTotalForAllocation(billData: FirebaseFirestore.DocumentData): number {
  const originalAmount = Math.max(0, Number(billData.amount ?? 0));
  const configured = normalizeOverdueSurchargeAmount(billData.overdueSurcharge);
  return billData.overdueSurchargeApplied === true
    ? roundCurrency(originalAmount + configured)
    : originalAmount;
}

function maybeApplyOverdueSurchargeInTransaction(
  transaction: FirebaseFirestore.Transaction,
  billRef: FirebaseFirestore.DocumentReference,
  billData: FirebaseFirestore.DocumentData,
  referenceDate: string
): number {
  const effective = getEffectiveBillAmounts(billData, referenceDate);
  if (!effective.surchargeApplicableNow || effective.configuredOverdueSurcharge <= 0) {
    return 0;
  }
  const newBalanceDue = roundCurrency(
    Math.max(0, Number(billData.balanceDue ?? (Number(billData.amount ?? 0) - Number(billData.amountPaid ?? 0)))) +
    effective.configuredOverdueSurcharge
  );
  transaction.update(billRef, {
    balanceDue: newBalanceDue,
    overdueSurcharge: effective.configuredOverdueSurcharge,
    overdueSurchargeApplied: true,
    overdueSurchargeAppliedAt: FieldValue.serverTimestamp()
  });
  billData.balanceDue = newBalanceDue;
  billData.overdueSurchargeApplied = true;
  billData.overdueSurcharge = effective.configuredOverdueSurcharge;
  return effective.configuredOverdueSurcharge;
}

async function recordPayment(
  tenantId: string,
  request: CallableRequest<Record<string, unknown>>,
  administrator: boolean
): Promise<{
  balance: number;
  appliedToRent: number;
  appliedToSecurityDeposit: number;
  accountCredit: number;
}> {
  const amount = Number(request.data?.amount);
  const method = request.data?.method;
  const paymentDate = request.data?.paymentDate;
  const target = request.data?.target === 'credit' ? 'credit' : 'bills';
  const billIds = Array.isArray(request.data?.billIds)
    ? request.data.billIds.filter((billId): billId is string => typeof billId === 'string')
    : [];
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new HttpsError('invalid-argument', 'Payment amount must be greater than zero.');
  }
  if (typeof method !== 'string' ||
      !(target === 'bills'
        ? ['GCash', 'Cash', 'Bank', 'Account Credit'].includes(method)
        : ['GCash', 'Cash', 'Bank'].includes(method)) ||
      !isValidDateString(paymentDate)) {
    throw new HttpsError('invalid-argument', 'Enter a valid payment method and date.');
  }

  const proofFields = administrator || method === 'Account Credit'
    ? {}
    : await validateTenantPaymentProof(
      tenantId,
      request.data?.proofImagePath,
      request.data?.proofImageUrl
    );
  const tenantRef = db.collection('tenants').doc(tenantId);
  const result = await db.runTransaction(async (transaction) => {
    const tenant = await transaction.get(tenantRef);
    if (!tenant.exists || (!administrator && tenant.data()?.email !== request.auth?.token.email)) {
      throw new HttpsError('not-found', 'Tenant account not found.');
    }
    const tenantData = tenant.data()!;
    const balance = Number(tenantData.balance ?? 0);
    if (!Number.isFinite(balance)) {
      throw new HttpsError('failed-precondition', 'The tenant account balance is invalid.');
    }
    const [bills, deposits] = await Promise.all([
      transaction.get(db.collection('bills').where('tenantId', '==', tenantId)),
      transaction.get(db.collection('securityDeposits').where('tenantId', '==', tenantId))
    ]);
    const billsByDueDate = [...bills.docs].sort((first, second) =>
      String(first.get('dueDate') ?? '').localeCompare(String(second.get('dueDate') ?? ''))
    );
    const depositsByDueDate = [...deposits.docs].sort((first, second) =>
      String(first.get('dueDate') ?? '').localeCompare(String(second.get('dueDate') ?? ''))
    );

    if (target === 'credit') {
      const newBalance = Math.round((balance + amount) * 100) / 100;
      transaction.update(tenantRef, { balance: newBalance });
      const paymentRef = db.collection('payments').doc();
      transaction.set(paymentRef, {
        tenantId,
        tenantEmail: tenantData.email,
        ...proofFields,
        amount,
        method,
        paymentDate,
        createdAt: FieldValue.serverTimestamp(),
        balanceAfter: newBalance,
        appliedToRent: 0,
        appliedToSecurityDeposit: 0,
        accountCredit: amount,
        target: 'credit',
        appliedToBillIds: []
      });
      return {
        balance: newBalance,
        appliedToRent: 0,
        appliedToSecurityDeposit: 0,
        accountCredit: amount
      };
    }

    if (target === 'bills' && (billIds.length > 0 || !administrator)) {
      if (billIds.length === 0) {
        throw new HttpsError('invalid-argument', 'Select at least one unpaid or partially paid bill.');
      }
      if (method === 'Account Credit' && amount > Math.max(balance, 0)) {
        throw new HttpsError('failed-precondition', 'The payment exceeds the available account credit.');
      }

      const uniqueBillIds = [...new Set(billIds)];
      const paymentLockRefs = uniqueBillIds.map((billId) =>
        paymentSubmissionLockRef(tenantId, 'bills', billId)
      );
      const paymentLockSnapshots = await Promise.all(
        paymentLockRefs.map((lockRef) => transaction.get(lockRef))
      );
      if (paymentLockSnapshots.some((snapshot) => snapshot.exists)) {
        throw new HttpsError(
          'failed-precondition',
          'A payment for one or more selected bills is already awaiting verification.'
        );
      }
      const referenceDate = getManilaDateString(new Date());
      let surchargeDebtAdded = 0;
      const selectedBills = billsByDueDate.filter((bill) => uniqueBillIds.includes(bill.id));
      if (selectedBills.length !== uniqueBillIds.length) {
        throw new HttpsError('invalid-argument', 'One or more selected bills could not be found for this tenant.');
      }
      for (const bill of selectedBills) {
        const billData = bill.data();
        surchargeDebtAdded += maybeApplyOverdueSurchargeInTransaction(transaction, bill.ref, billData, referenceDate);
      }
      const effectiveBalance = roundCurrency(balance - surchargeDebtAdded);
      if (method === 'Account Credit' && amount > Math.max(effectiveBalance, 0)) {
        throw new HttpsError('failed-precondition', 'The payment exceeds the available account credit.');
      }
      const selectedBillsWithBalance = selectedBills.filter((bill) => {
        const billData = bill.data();
        const originalAmount = Math.max(0, Number(billData.amount ?? 0));
        const amountPaid = Math.max(0, Number(billData.amountPaid ?? 0));
        const balanceDue = Math.max(
          0,
          Number.isFinite(Number(billData.balanceDue))
            ? Number(billData.balanceDue)
            : originalAmount - amountPaid
        );
        return balanceDue > 0;
      });
      if (selectedBillsWithBalance.length !== selectedBills.length) {
        throw new HttpsError('failed-precondition', 'Selected bills must have an outstanding balance.');
      }

      const allocation = calculateBillPaymentAllocation(amount, selectedBills.map((bill) => {
        const billData = bill.data();
        const billAmount = Math.max(0, Number(billData.amount ?? 0));
        const amountPaid = Math.max(0, Number(billData.amountPaid ?? 0));
        const rawBalanceDue = billData.balanceDue;
        return {
          id: bill.id,
          amount: billAmount,
          amountPaid,
          balanceDue: Math.max(
            0,
            Number.isFinite(Number(rawBalanceDue))
              ? Number(rawBalanceDue)
              : billAmount - amountPaid
          ),
          dueDate: String(billData.dueDate ?? ''),
          category: String(billData.category ?? billData.description ?? 'Bill'),
          effectiveAmount: effectiveBillTotalForAllocation(billData)
        };
      }));
      const selectedBillById = new Map(selectedBills.map((bill) => [bill.id, bill]));
      for (const allocationForBill of allocation.billAllocations) {
        const bill = selectedBillById.get(allocationForBill.billId);
        if (!bill) {
          throw new HttpsError('internal', 'A selected bill disappeared during payment allocation.');
        }
        transaction.update(bill.ref, {
          amountPaid: allocationForBill.amountPaid,
          balanceDue: allocationForBill.balanceDue,
          status: allocationForBill.status,
          lastPaymentDate: paymentDate
        });
      }

      const overpayment = allocation.overpayment;
      let newBalance: number;
      if (method === 'Account Credit') {
        newBalance = roundCurrency(effectiveBalance - amount);
      } else {
        newBalance = balanceAfterExternalBillPayment(effectiveBalance, amount, overpayment);
      }
      transaction.update(tenantRef, { balance: newBalance });
      const paymentRef = db.collection('payments').doc();
      transaction.set(paymentRef, {
        tenantId,
        tenantEmail: tenantData.email,
        ...proofFields,
        amount,
        method,
        paymentDate,
        createdAt: FieldValue.serverTimestamp(),
        balanceAfter: newBalance,
        appliedToRent: allocation.appliedAmount,
        appliedToSecurityDeposit: 0,
        appliedToBillIds: selectedBills.map((bill) => bill.id),
        accountCredit: method === 'Account Credit'
          ? Math.max(newBalance, 0)
          : overpayment
      });
      if (method !== 'Account Credit') {
        const notificationRef = db.collection('notifications').doc();
        const tenantName = typeof tenantData.name === 'string' && tenantData.name.trim()
          ? tenantData.name.trim()
          : tenantData.email;
        transaction.set(notificationRef, {
          recipient: 'admin',
          title: 'Tenant payment received',
          message: `${tenantName} paid ₱${amount.toFixed(2)}.`,
          type: 'bills',
          read: false,
          createdAt: new Date().toISOString(),
          link: '/admin/billing'
        });
      }
      return {
        balance: newBalance,
        appliedToRent: allocation.appliedAmount,
        appliedToSecurityDeposit: 0,
        accountCredit: method === 'Account Credit'
          ? Math.max(newBalance, 0)
          : overpayment
      };
    }

    const referenceDate = getManilaDateString(new Date());
    let fallbackSurchargeDebtAdded = 0;
    for (const bill of billsByDueDate) {
      const billData = bill.data();
      const outstandingBefore = Math.max(
        0,
        Number.isFinite(Number(billData.balanceDue))
          ? Number(billData.balanceDue)
          : Number(billData.amount ?? 0) - Number(billData.amountPaid ?? 0)
      );
      if (outstandingBefore <= 0 || String(billData.status ?? '') === 'Paid') {
        continue;
      }
      fallbackSurchargeDebtAdded += maybeApplyOverdueSurchargeInTransaction(
        transaction,
        bill.ref,
        billData,
        referenceDate
      );
    }
    const effectiveFallbackBalance = roundCurrency(balance - fallbackSurchargeDebtAdded);
    const rentBillsOutstanding = billsByDueDate.reduce((total, bill) => {
      const billData = bill.data();
      if (String(billData.status ?? '') === 'Paid') {
        return total;
      }
      const outstanding = Math.max(
        0,
        Number.isFinite(Number(billData.balanceDue))
          ? Number(billData.balanceDue)
          : Number(billData.amount ?? 0) - Number(billData.amountPaid ?? 0)
      );
      return outstanding > 0 ? total + outstanding : total;
    }, 0);
    const rentOutstanding = Math.max(rentBillsOutstanding, Math.max(-effectiveFallbackBalance, 0));
    const depositOutstanding = depositsByDueDate.reduce((total, deposit) => {
      if (deposit.get('status') === 'Paid') {
        return total;
      }
      return total + Math.max(
        0,
        Number(deposit.get('amount') ?? 0) - Number(deposit.get('amountPaid') ?? 0)
      );
    }, 0);

    let remainingPayment = Math.max(effectiveFallbackBalance, 0) + amount;
    const appliedToRent = Math.min(remainingPayment, rentOutstanding);
    remainingPayment -= appliedToRent;
    let amountAppliedToBills = appliedToRent;
    for (const bill of billsByDueDate) {
      const billData = bill.data();
      const outstanding = Math.max(
        0,
        Number.isFinite(Number(billData.balanceDue))
          ? Number(billData.balanceDue)
          : Number(billData.amount ?? 0) - Number(billData.amountPaid ?? 0)
      );
      if (String(billData.status ?? '') === 'Paid' || outstanding === 0 || amountAppliedToBills === 0) {
        continue;
      }
      const effectiveTotal = effectiveBillTotalForAllocation(billData);
      const applied = Math.min(amountAppliedToBills, outstanding);
      const amountPaid = roundCurrency(Number(billData.amountPaid ?? 0) + applied);
      const balanceDue = Math.max(0, roundCurrency(effectiveTotal - amountPaid));
      transaction.update(bill.ref, {
        amountPaid,
        balanceDue,
        status: balanceDue <= 0
          ? 'Paid'
          : amountPaid > 0
            ? 'Partially Paid'
            : String(billData.status ?? 'Unpaid'),
        lastPaymentDate: paymentDate
      });
      billData.amountPaid = amountPaid;
      billData.balanceDue = balanceDue;
      amountAppliedToBills = roundCurrency(amountAppliedToBills - applied);
    }
    const appliedToSecurityDeposit = Math.min(remainingPayment, depositOutstanding);
    remainingPayment -= appliedToSecurityDeposit;
    let amountAppliedToDeposits = appliedToSecurityDeposit;
    for (const deposit of depositsByDueDate) {
      const depositData = deposit.data();
      const outstanding = Math.max(
        0,
        Number(depositData.amount ?? 0) - Number(depositData.amountPaid ?? 0)
      );
      if (depositData.status === 'Paid' || outstanding === 0 || amountAppliedToDeposits === 0) {
        continue;
      }
      const applied = Math.min(amountAppliedToDeposits, outstanding);
      const amountPaid = Number(depositData.amountPaid ?? 0) + applied;
      transaction.update(deposit.ref, {
        amountPaid,
        balanceDue: Math.max(0, Number(depositData.amount ?? 0) - amountPaid),
        status: amountPaid >= Number(depositData.amount ?? 0) ? 'Paid' : 'Unpaid'
      });
      amountAppliedToDeposits -= applied;
    }

    const remainingRent = rentOutstanding - appliedToRent;
    const newBalance = remainingPayment - remainingRent;
    transaction.update(tenantRef, { balance: newBalance });
    const paymentRef = db.collection('payments').doc();
    transaction.set(paymentRef, {
      tenantId,
      tenantEmail: tenantData.email,
      ...proofFields,
      amount,
      method,
      paymentDate,
      createdAt: FieldValue.serverTimestamp(),
      balanceAfter: newBalance,
      appliedToRent,
      appliedToSecurityDeposit,
      accountCredit: Math.max(newBalance, 0)
    });
    if (!administrator) {
      const notificationRef = db.collection('notifications').doc();
      const tenantName = typeof tenantData.name === 'string' && tenantData.name.trim()
        ? tenantData.name.trim()
        : tenantData.email;
      transaction.set(notificationRef, {
        recipient: 'admin',
        title: 'Tenant payment received',
        message: `${tenantName} paid ₱${amount.toFixed(2)}.`,
        type: 'bills',
        read: false,
        createdAt: new Date().toISOString(),
        link: '/admin/billing'
      });
    }
    return {
      balance: newBalance,
      appliedToRent,
      appliedToSecurityDeposit,
      accountCredit: Math.max(newBalance, 0)
    };
  });
  return result;
}

function paymentSubmissionLockRef(
  tenantId: string,
  target: 'bills' | 'credit',
  billId = ''
) {
  const lockId = createHash('sha256')
    .update(`${tenantId}:${target}:${billId}`)
    .digest('hex');
  return db.collection('paymentSubmissionLocks').doc(lockId);
}

async function reviewTenantPaymentSubmission(
  submissionId: string,
  decision: 'approve' | 'reject',
  rejectionReason: string,
  adminId: string
): Promise<{ status: 'VERIFIED' | 'REJECTED'; balance?: number }> {
  const submissionRef = db.collection('paymentSubmissions').doc(submissionId);
  const officialPaymentRef = db.collection('payments').doc(submissionId);
  const tenantNotificationRef = db.collection('notifications').doc();

  const reviewResult = await db.runTransaction(async (transaction) => {
    const submissionSnapshot = await transaction.get(submissionRef);
    if (!submissionSnapshot.exists) {
      throw new HttpsError('not-found', 'Payment submission not found.');
    }
    const submission = submissionSnapshot.data()!;
    if (submission.status !== 'PENDING_VERIFICATION') {
      throw new HttpsError(
        'already-exists',
        'This payment submission has already been reviewed.'
      );
    }

    const tenantId = String(submission.tenantId ?? '');
    const tenantEmail = String(submission.tenantEmail ?? '').trim().toLowerCase();
    const amount = Number(submission.amount);
    const target = submission.target;
    const billIds = Array.isArray(submission.billIds)
      ? submission.billIds.filter((billId): billId is string => typeof billId === 'string')
      : [];
    if (!tenantId || !tenantEmail || !Number.isFinite(amount) || amount <= 0 ||
        (target !== 'bills' && target !== 'credit') ||
        (target === 'bills' && billIds.length === 0) ||
        (target === 'credit' && billIds.length !== 0)) {
      throw new HttpsError('failed-precondition', 'The payment submission data is invalid.');
    }

    const lockRefs = target === 'bills'
      ? billIds.map((billId) => paymentSubmissionLockRef(tenantId, target, billId))
      : [paymentSubmissionLockRef(tenantId, target)];
    const lockSnapshots = await Promise.all(
      lockRefs.map((lockRef) => transaction.get(lockRef))
    );

    if (decision === 'reject') {
      const tenantSnapshot = await transaction.get(db.collection('tenants').doc(tenantId));
      transaction.update(submissionRef, {
        status: 'REJECTED',
        rejectionReason,
        rejectedBy: adminId,
        rejectedAt: FieldValue.serverTimestamp(),
        reviewedBy: adminId,
        reviewedAt: FieldValue.serverTimestamp()
      });
      lockSnapshots.forEach((snapshot, index) => {
        if (snapshot.exists && snapshot.get('submissionId') === submissionId) {
          transaction.delete(lockRefs[index]);
        }
      });
      transaction.create(tenantNotificationRef, {
        recipient: `tenant:${tenantEmail}`,
        title: 'Payment submission rejected',
        message: `Your payment submission was rejected. Reason: ${rejectionReason}. Please review the bill and submit a new payment if needed.`,
        type: 'bills',
        read: false,
        createdAt: new Date().toISOString(),
        link: '/tenant/billing'
      });
      return {
        status: 'REJECTED' as const,
        tenant: tenantSnapshot.data()
      };
    }

    if (lockSnapshots.some((snapshot) =>
      !snapshot.exists || snapshot.get('submissionId') !== submissionId
    )) {
      throw new HttpsError(
        'failed-precondition',
        'The pending bill reservation is missing or no longer belongs to this submission.'
      );
    }

    const tenantRef = db.collection('tenants').doc(tenantId);
    const billRefs = billIds.map((billId) => db.collection('bills').doc(billId));
    const [tenantSnapshot, billSnapshots, officialPaymentSnapshot] = await Promise.all([
      transaction.get(tenantRef),
      Promise.all(billRefs.map((billRef) => transaction.get(billRef))),
      transaction.get(officialPaymentRef)
    ]);
    if (!tenantSnapshot.exists ||
        String(tenantSnapshot.get('email') ?? '').trim().toLowerCase() !== tenantEmail) {
      throw new HttpsError('not-found', 'The tenant account for this payment could not be found.');
    }
    if (officialPaymentSnapshot.exists) {
      throw new HttpsError('already-exists', 'An official transaction already exists for this submission.');
    }
    if (billSnapshots.some((bill) =>
      !bill.exists || bill.get('tenantId') !== tenantId
    )) {
      throw new HttpsError('failed-precondition', 'A selected bill no longer belongs to this tenant.');
    }

    const tenantBalance = Number(tenantSnapshot.get('balance') ?? 0);
    if (!Number.isFinite(tenantBalance)) {
      throw new HttpsError('failed-precondition', 'The tenant balance is invalid.');
    }
    const paymentDate = String(submission.paymentDate ?? '');
    const method = submission.method;
    if (!isValidDateString(paymentDate) ||
        (method !== 'GCash' && method !== 'Bank') ||
        typeof submission.transactionReference !== 'string' ||
        !submission.transactionReference.trim()) {
      throw new HttpsError('failed-precondition', 'The payment submission details are invalid.');
    }

    let balanceAfter: number;
    let appliedToBill = 0;
    let appliedToBillCategory = 'Account Credit Top-up';
    if (target === 'credit') {
      balanceAfter = Math.round((tenantBalance + amount) * 100) / 100;
    } else {
      const referenceDate = getManilaDateString(new Date());
      let surchargeDebtAdded = 0;
      for (const bill of billSnapshots) {
        const billData = bill.data() || {};
        surchargeDebtAdded += maybeApplyOverdueSurchargeInTransaction(transaction, bill.ref, billData, referenceDate);
        (bill as any)._effectiveData = billData;
      }
      const effectiveTenantBalance = roundCurrency(tenantBalance - surchargeDebtAdded);
      const selectedBills = billSnapshots.map((bill) => {
        const billData = ((bill as any)._effectiveData || bill.data() || {}) as FirebaseFirestore.DocumentData;
        const billAmount = Number(billData.amount ?? 0);
        const amountPaid = Math.max(0, Number(billData.amountPaid ?? 0));
        const rawBalanceDue = billData.balanceDue;
        const outstanding = Math.max(
          0,
          Number.isFinite(Number(rawBalanceDue))
            ? Number(rawBalanceDue)
            : billAmount - amountPaid
        );
        return {
          snapshot: bill,
          amount: billAmount,
          amountPaid,
          balanceDue: outstanding,
          dueDate: String(billData.dueDate ?? ''),
          category: String(billData.category ?? billData.description ?? 'Bill'),
          effectiveAmount: effectiveBillTotalForAllocation(billData)
        };
      }).sort((first, second) => first.dueDate.localeCompare(second.dueDate));
      const totalOutstanding = selectedBills.reduce((total, bill) => total + bill.balanceDue, 0);
      if (selectedBills.some((bill) => bill.balanceDue <= 0) ||
          amount > totalOutstanding + 0.001) {
        throw new HttpsError(
          'failed-precondition',
          'The approved amount exceeds the current outstanding balance of the selected bills.'
        );
      }

      const allocation = calculateBillPaymentAllocation(
        amount,
        selectedBills.map(({ snapshot, effectiveAmount, ...bill }) => ({
          id: snapshot.id,
          ...bill,
          effectiveAmount
        }))
      );

      const selectedBillById = new Map(
        selectedBills.map((bill) => [bill.snapshot.id, bill.snapshot])
      );
      for (const allocationForBill of allocation.billAllocations) {
        const bill = selectedBillById.get(allocationForBill.billId);
        if (!bill) {
          throw new HttpsError('internal', 'A selected bill disappeared during payment allocation.');
        }
        transaction.update(bill.ref, {
          amountPaid: allocationForBill.amountPaid,
          balanceDue: allocationForBill.balanceDue,
          status: allocationForBill.status,
          lastPaymentDate: paymentDate
        });
      }
      appliedToBill = allocation.appliedAmount;
      appliedToBillCategory = allocation.categories.join(', ');
      balanceAfter = balanceAfterExternalBillPayment(
        effectiveTenantBalance,
        amount,
        allocation.overpayment
      );
    }

    transaction.update(tenantRef, { balance: balanceAfter });
    transaction.create(officialPaymentRef, {
      tenantId,
      tenantEmail,
      amount,
      method,
      paymentDate,
      transactionReference: submission.transactionReference.trim(),
      proofImagePath: submission.proofImagePath,
      proofImageUrl: submission.proofImageUrl,
      target,
      createdAt: FieldValue.serverTimestamp(),
      verifiedBy: adminId,
      verifiedAt: FieldValue.serverTimestamp(),
      balanceAfter,
      appliedToBill,
      appliedToBillCategory,
      appliedToBillIds: billIds,
      appliedToRent: 0,
      appliedToSecurityDeposit: 0,
      accountCredit: target === 'credit' ? amount : 0
    });
    transaction.update(submissionRef, {
      status: 'VERIFIED',
      verifiedBy: adminId,
      verifiedAt: FieldValue.serverTimestamp(),
      reviewedBy: adminId,
      reviewedAt: FieldValue.serverTimestamp(),
      officialPaymentId: officialPaymentRef.id,
      rejectionReason: FieldValue.delete()
    });
    lockRefs.forEach((lockRef) => transaction.delete(lockRef));
    transaction.create(tenantNotificationRef, {
      recipient: `tenant:${tenantEmail}`,
      title: 'Payment verified',
      message: `Your payment of ₱${amount.toFixed(2)} has been verified.`,
      type: 'bills',
      read: false,
      createdAt: new Date().toISOString(),
      link: '/tenant/billing'
    });
    return { status: 'VERIFIED' as const, balance: balanceAfter };
  });

  if (reviewResult.status === 'REJECTED') {
    const result = await sendTenantSmsIfConsented(
      `payment-rejected:${submissionId}`,
      reviewResult.tenant,
      'Your payment was not verified. Please sign in to the tenant portal to review the reason and next steps before your bill due date.'
    );
    logger.info('Rejected payment SMS processing completed', {
      submissionId,
      status: result.status
    });
    return { status: 'REJECTED' };
  }
  return reviewResult;
}

export const createTenantBill = onCall(async (request) => {
  await requireAdministrator(request.auth?.uid);
  const tenantId = typeof request.data?.tenantId === 'string' ? request.data.tenantId : '';
  const amount = Number(request.data?.amount);
  const dueDate = request.data?.dueDate;
  const validCategories = [
    'Rent',
    'Utilities',
    'Internet Fees',
    'Penalties',
    'Additional Charges'
  ];
  const category = typeof request.data?.category === 'string'
    ? request.data.category
    : 'Additional Charges';
  const description = typeof request.data?.description === 'string'
    ? request.data.description.trim()
    : '';
  const rawOverdueSurcharge = request.data?.overdueSurcharge;
  const overdueSurcharge = normalizeOverdueSurchargeAmount(rawOverdueSurcharge);
  const hasOverdueSurchargeInput = rawOverdueSurcharge !== undefined && rawOverdueSurcharge !== null && rawOverdueSurcharge !== '';
  if (hasOverdueSurchargeInput) {
    const numeric = Number(rawOverdueSurcharge);
    if (!Number.isFinite(numeric) || numeric < 0) {
      throw new HttpsError('invalid-argument', 'Overdue surcharge must be zero or a positive amount.');
    }
  }
  if (!tenantId || !Number.isFinite(amount) || amount <= 0 ||
      !isValidDateString(dueDate) || !validCategories.includes(category)) {
    throw new HttpsError('invalid-argument', 'Provide a tenant, bill category, valid amount, and due date.');
  }

  const tenantRef = db.collection('tenants').doc(tenantId);
  const billRef = db.collection('bills').doc();
  const balanceAfter = await db.runTransaction(async (transaction) => {
    const tenant = await transaction.get(tenantRef);
    if (!tenant.exists) {
      throw new HttpsError('not-found', 'Tenant account not found.');
    }
    const current = tenant.data()!;
    const balance = Number(current.balance ?? 0);
    if (!Number.isFinite(balance)) {
      throw new HttpsError('failed-precondition', 'The tenant account balance is invalid.');
    }
    const amountDue = amount;
    const newBalance = balance > 0
      ? balance
      : Math.round((balance - amount) * 100) / 100;
    transaction.update(tenantRef, { balance: newBalance });
    const eligibleOverdueSurcharge = isOverdueSurchargeEligibleCategory(category)
      ? overdueSurcharge
      : 0;
    transaction.set(billRef, {
      tenantId,
      tenantEmail: current.email,
      tenantName: current.name,
      roomNumber: current.roomNumber,
      description: description ? `${category} · ${description}` : category,
      category,
      amount,
      amountPaid: 0,
      balanceDue: amountDue,
      dueDate,
      status: amountDue === 0 ? 'Paid' : 'Unpaid',
      ...(eligibleOverdueSurcharge > 0 ? { overdueSurcharge: eligibleOverdueSurcharge } : {}),
      createdAt: FieldValue.serverTimestamp()
    });
    const notification = createBillingNotification(
      current.email,
      `${category} bill available`,
      `A ₱${amount.toFixed(2)} ${category.toLowerCase()} bill was added to your account.`
    );
    if (notification) {
      transaction.set(db.collection('notifications').doc(), notification);
    }
    return newBalance;
  });
  return { billId: billRef.id, balance: balanceAfter };
});

export const updateTenantBill = onCall(async (request) => {
  await requireAdministrator(request.auth?.uid);
  const billId = typeof request.data?.billId === 'string' ? request.data.billId.trim() : '';
  const amount = Number(request.data?.amount);
  const dueDate = request.data?.dueDate;
  const description = typeof request.data?.description === 'string'
    ? request.data.description.trim()
    : '';
  const editReason = typeof request.data?.editReason === 'string'
    ? request.data.editReason.trim()
    : '';
  const rawOverdueSurcharge = request.data?.overdueSurcharge;
  const hasOverdueSurchargeInput =
    rawOverdueSurcharge !== undefined && rawOverdueSurcharge !== null && rawOverdueSurcharge !== '';
  if (hasOverdueSurchargeInput) {
    const numeric = Number(rawOverdueSurcharge);
    if (!Number.isFinite(numeric) || numeric < 0) {
      throw new HttpsError('invalid-argument', 'Overdue surcharge must be zero or a positive amount.');
    }
  }
  const overdueSurcharge = normalizeOverdueSurchargeAmount(rawOverdueSurcharge);
  if (!billId || !Number.isFinite(amount) || amount <= 0 || !isValidDateString(dueDate)) {
    throw new HttpsError('invalid-argument', 'Provide a bill ID, a positive amount, and a valid due date.');
  }
  if (description.length > 160) {
    throw new HttpsError('invalid-argument', 'Bill description must be 160 characters or fewer.');
  }
  if (editReason.length > 300) {
    throw new HttpsError('invalid-argument', 'Edit reason must be 300 characters or fewer.');
  }

  const billRef = db.collection('bills').doc(billId);
  return db.runTransaction(async (transaction) => {
    const billSnapshot = await transaction.get(billRef);
    if (!billSnapshot.exists) {
      throw new HttpsError('not-found', 'Bill record not found.');
    }
    const billData = billSnapshot.data()!;
    const tenantId = typeof billData.tenantId === 'string' ? billData.tenantId : '';
    if (!tenantId) {
      throw new HttpsError('failed-precondition', 'Bill is missing a tenant reference.');
    }
    const tenantRef = db.collection('tenants').doc(tenantId);
    const [tenantSnapshot, pendingSubmissionsSnapshot] = await Promise.all([
      transaction.get(tenantRef),
      transaction.get(
        db.collection('paymentSubmissions')
          .where('tenantId', '==', tenantId)
          .where('status', '==', 'PENDING_VERIFICATION')
      )
    ]);
    if (!tenantSnapshot.exists) {
      throw new HttpsError('not-found', 'Tenant account not found.');
    }

    const hasPendingPaymentSubmission = pendingSubmissionsSnapshot.docs.some((doc) => {
      const ids = doc.get('billIds');
      return Array.isArray(ids) && ids.includes(billId);
    });

    const category = typeof billData.category === 'string' ? billData.category : 'Additional Charges';
    let computed;
    try {
      computed = computeBillEdit({
        existing: {
          category,
          amount: Number(billData.amount ?? 0),
          amountPaid: Number(billData.amountPaid ?? 0),
          balanceDue: Number(billData.balanceDue ?? billData.amount ?? 0),
          dueDate: String(billData.dueDate ?? ''),
          status: String(billData.status ?? 'Unpaid'),
          overdueSurcharge: Number(billData.overdueSurcharge ?? 0),
          overdueSurchargeApplied: billData.overdueSurchargeApplied === true,
          utilityDetails:
            billData.utilityDetails && typeof billData.utilityDetails === 'object'
              ? (billData.utilityDetails as Record<string, unknown>)
              : undefined
        },
        currentTenantBalance: Number(tenantSnapshot.get('balance') ?? 0),
        amount,
        dueDate,
        description: description || String(billData.description ?? category),
        overdueSurcharge,
        hasPendingPaymentSubmission
      });
    } catch (error) {
      throw new HttpsError(
        'failed-precondition',
        error instanceof Error ? error.message : 'This bill cannot be edited.'
      );
    }

    transaction.update(tenantRef, { balance: computed.newTenantBalance });
    transaction.update(billRef, {
      amount: computed.amount,
      balanceDue: computed.balanceDue,
      dueDate: computed.dueDate,
      description: computed.description,
      status: computed.status,
      overdueSurcharge: computed.overdueSurcharge,
      overdueSurchargeApplied: computed.overdueSurchargeApplied,
      ...(computed.overdueSurchargeApplied
        ? { overdueSurchargeAppliedAt: FieldValue.serverTimestamp() }
        : { overdueSurchargeAppliedAt: FieldValue.delete() }),
      ...(computed.updatedUtilityDetails ? { utilityDetails: computed.updatedUtilityDetails } : {}),
      ...(editReason ? { lastEditReason: editReason } : {}),
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: request.auth?.uid ?? ''
    });

    return {
      billId,
      tenantId,
      balance: computed.newTenantBalance,
      amount: computed.amount,
      balanceDue: computed.balanceDue,
      status: computed.status
    };
  });
});

export const createRoomUtilityBills = onCall(async (request) => {
  await requireAdministrator(request.auth?.uid);
  const tenantId = typeof request.data?.tenantId === 'string' ? request.data.tenantId : '';
  const requestedRoomNumber = typeof request.data?.roomNumber === 'string'
    ? request.data.roomNumber.trim()
    : '';
  const totalAmount = Number(request.data?.totalAmount);
  const dueDate = request.data?.dueDate;
  const category = typeof request.data?.category === 'string'
    ? request.data.category
    : 'Utilities';
  const description = typeof request.data?.description === 'string'
    ? request.data.description.trim()
    : '';
  const rawUtilityDetails = request.data?.utilityDetails;
  const rawOverdueSurcharge = request.data?.overdueSurcharge;
  const overdueSurcharge = normalizeOverdueSurchargeAmount(rawOverdueSurcharge);
  const hasOverdueSurchargeInput = rawOverdueSurcharge !== undefined && rawOverdueSurcharge !== null && rawOverdueSurcharge !== '';
  if (hasOverdueSurchargeInput) {
    const numeric = Number(rawOverdueSurcharge);
    if (!Number.isFinite(numeric) || numeric < 0) {
      throw new HttpsError('invalid-argument', 'Overdue surcharge must be zero or a positive amount.');
    }
  }
  const roomTarget = Boolean(requestedRoomNumber);
  const validCategories = [
    'Utilities',
    'Internet Fees',
    'Penalties',
    'Additional Charges'
  ];
  if ((!tenantId && !roomTarget) || (tenantId && roomTarget) ||
      !Number.isFinite(totalAmount) || totalAmount <= 0 ||
      !isValidDateString(dueDate) || !validCategories.includes(category)) {
    throw new HttpsError(
      'invalid-argument',
      'Provide exactly one tenant or shared room, a positive amount, a valid category, and a due date.'
    );
  }
  let utilityDetails: Record<string, string | number> | undefined;
  let resolvedUtilityLateSurcharge = 0;
  if (rawUtilityDetails !== undefined && rawUtilityDetails !== null) {
    if (category !== 'Utilities' || typeof rawUtilityDetails !== 'object' ||
        Array.isArray(rawUtilityDetails)) {
      throw new HttpsError('invalid-argument', 'Utility details are only valid for utility bills.');
    }
    const details = rawUtilityDetails as Record<string, unknown>;
    const rawUtilityType = details['utilityType'];
    const utilityType =
      rawUtilityType === 'water' || rawUtilityType === 'electricity'
        ? rawUtilityType
        : rawUtilityType === undefined || rawUtilityType === null || rawUtilityType === ''
          ? undefined
          : null;
    if (utilityType === null) {
      throw new HttpsError('invalid-argument', 'Utility type must be water or electricity.');
    }
    const readingPeriodStart = details['readingPeriodStart'];
    const readingPeriodEnd = details['readingPeriodEnd'];
    const lateSurchargeAmount = Number(details['lateSurchargeAmount'] ?? 0);
    if (!isValidDateString(readingPeriodStart) ||
        !isValidDateString(readingPeriodEnd) ||
        readingPeriodEnd < readingPeriodStart ||
        !Number.isFinite(lateSurchargeAmount) || lateSurchargeAmount < 0) {
      throw new HttpsError('invalid-argument', 'Provide a valid reading period and surcharge amount.');
    }
    resolvedUtilityLateSurcharge = normalizeOverdueSurchargeAmount(lateSurchargeAmount);

    if (utilityType === 'water') {
      const waterAmount = Number(details['waterAmount'] ?? totalAmount);
      if (!Number.isFinite(waterAmount) || waterAmount <= 0 || Math.abs(waterAmount - totalAmount) > 0.01) {
        throw new HttpsError('invalid-argument', 'Provide a valid total amount due for the water bill.');
      }
      utilityDetails = {
        utilityType: 'water',
        readingPeriodStart,
        readingPeriodEnd,
        waterAmount: Math.round(waterAmount * 100) / 100,
        waterUnits: 0,
        waterRate: 0,
        electricityPreviousReading: 0,
        electricityCurrentReading: 0,
        electricityRate: 0,
        additionalCharges: 0,
        additionalChargeDescription: '',
        lateSurchargeAmount: resolvedUtilityLateSurcharge,
        roomTotalAmount: totalAmount
      };
    } else {
      const waterUnits = utilityType === 'electricity' ? 0 : Number(details['waterUnits'] ?? 0);
      const waterRate = utilityType === 'electricity' ? 0 : Number(details['waterRate'] ?? 0);
      const electricityPreviousReading = Number(details['electricityPreviousReading'] ?? 0);
      const electricityCurrentReading = Number(details['electricityCurrentReading'] ?? 0);
      const electricityRate = Number(details['electricityRate'] ?? 0);
      const hasSharedBreakdown =
        details['vatcAmount'] !== undefined ||
        details['fcAmount'] !== undefined ||
        details['sharedRoomCount'] !== undefined;
      const vatcAmount = hasSharedBreakdown ? Number(details['vatcAmount'] ?? 0) : 0;
      const fcAmount = hasSharedBreakdown ? Number(details['fcAmount'] ?? 0) : 0;
      const sharedRoomCount = hasSharedBreakdown ? Number(details['sharedRoomCount'] ?? 0) : 0;
      let additionalCharges = Number(details['additionalCharges'] ?? 0);
      if (hasSharedBreakdown) {
        if (!Number.isFinite(vatcAmount) || vatcAmount < 0 ||
            !Number.isFinite(fcAmount) || fcAmount < 0 ||
            !Number.isInteger(sharedRoomCount) || sharedRoomCount < 1) {
          throw new HttpsError('invalid-argument', 'Provide valid VATC, FC, and room count values.');
        }
        const expectedSharedCharge = Math.round(((vatcAmount + fcAmount) / sharedRoomCount) * 100) / 100;
        if (details['additionalCharges'] !== undefined &&
            Math.abs(additionalCharges - expectedSharedCharge) > 0.01) {
          throw new HttpsError('invalid-argument', 'Shared additional charge per room does not match (VATC + FC) divided by rooms.');
        }
        additionalCharges = expectedSharedCharge;
      }
      const additionalChargeDescription =
        typeof details['additionalChargeDescription'] === 'string'
          ? details['additionalChargeDescription'].trim()
          : '';
      const nonNegativeValues = [
        waterUnits,
        waterRate,
        electricityPreviousReading,
        electricityCurrentReading,
        electricityRate,
        additionalCharges
      ];
      if (nonNegativeValues.some((value) => !Number.isFinite(value) || value < 0) ||
          electricityCurrentReading < electricityPreviousReading ||
          additionalChargeDescription.length > 80) {
        throw new HttpsError('invalid-argument', 'Provide valid utility readings, rates, charges, and period.');
      }
      const calculatedAmount = Math.round((
        waterUnits * waterRate +
        (electricityCurrentReading - electricityPreviousReading) * electricityRate +
        additionalCharges
      ) * 100) / 100;
      if (Math.abs(calculatedAmount - totalAmount) > 0.01) {
        throw new HttpsError('invalid-argument', 'The utility bill total does not match its usage and charges.');
      }
      utilityDetails = {
        ...(utilityType ? { utilityType } : {}),
        readingPeriodStart,
        readingPeriodEnd,
        waterUnits,
        waterRate,
        electricityPreviousReading,
        electricityCurrentReading,
        electricityRate,
        ...(hasSharedBreakdown ? {
          vatcAmount: Math.round(vatcAmount * 100) / 100,
          fcAmount: Math.round(fcAmount * 100) / 100,
          sharedRoomCount,
          sharedChargePerRoom: additionalCharges
        } : {}),
        additionalCharges,
        additionalChargeDescription,
        lateSurchargeAmount: resolvedUtilityLateSurcharge,
        roomTotalAmount: totalAmount
      };
    }
  }

  const tenantRef = tenantId ? db.collection('tenants').doc(tenantId) : null;
  return db.runTransaction(async (transaction) => {
    const selectedTenantSnapshot = tenantRef
      ? await transaction.get(tenantRef)
      : null;
    if (tenantRef &&
        (!selectedTenantSnapshot?.exists || selectedTenantSnapshot.get('status') === 'inactive')) {
      throw new HttpsError('not-found', 'Active tenant account not found.');
    }

    const selectedTenant = selectedTenantSnapshot?.data();
    const roomNumber = roomTarget
      ? requestedRoomNumber
      : String(selectedTenant?.roomNumber ?? '');
    if (!roomNumber) {
      throw new HttpsError('failed-precondition', 'The selected tenant is not assigned to a room.');
    }
    const [roomSnapshot, roomTenants] = await Promise.all([
      transaction.get(db.collection('rooms').doc(roomNumber)),
      transaction.get(db.collection('tenants').where('roomNumber', '==', roomNumber))
    ]);
    const occupants = roomTenants.docs
      .filter((tenant) => roomTarget
        ? tenant.get('status') === 'active'
        : tenant.get('status') !== 'inactive')
      .sort((first, second) => first.id.localeCompare(second.id));
    if (!occupants.length) {
      throw new HttpsError(
        'failed-precondition',
        `Room ${roomNumber} has no active occupants to receive this bill.`
      );
    }
    const storedRoomType = roomSnapshot.data()?.roomType ??
      selectedTenant?.roomType ??
      occupants[0].get('roomType');
    const roomType = storedRoomType === 'Double'
      ? 'Shared'
      : storedRoomType ?? (Number(roomNumber) >= 201 ? 'Shared' : 'Single');
    if (roomTarget &&
        (roomSnapshot.get('status') === 'maintenance' || roomType !== 'Shared')) {
      throw new HttpsError(
        'failed-precondition',
        `Room ${roomNumber} is not an available shared room.`
      );
    }
    const isSharedRoom = roomType === 'Shared';
    const isMeteredElectricityBill =
      category === 'Utilities' && utilityDetails?.['utilityType'] !== 'water';
    const shouldSplitByCurrentOccupants = isSharedRoom && isMeteredElectricityBill;
    const isPerPersonRoomBill = isSharedRoom && roomTarget && !isMeteredElectricityBill;
    const billTargets = roomTarget || shouldSplitByCurrentOccupants
      ? occupants
      : selectedTenantSnapshot
        ? [selectedTenantSnapshot]
        : [];
    if (!billTargets.length) {
      throw new HttpsError('failed-precondition', 'No tenant can receive this bill.');
    }
    const occupantCounts = billTargets.map((occupant) =>
      shouldSplitByCurrentOccupants || isPerPersonRoomBill
        ? Number(occupant.get('numberOfOccupants') ?? 1)
        : 1
    );
    let shares: number[];
    try {
      shares = isPerPersonRoomBill
        ? computeSharedRoomBillShares(totalAmount, occupantCounts, 'per_person')
        : splitAmountByOccupants(totalAmount, occupantCounts);
    } catch (error) {
      throw new HttpsError(
        'failed-precondition',
        error instanceof Error ? error.message : 'The room occupancy could not be used to calculate this bill.'
      );
    }

    const billIds: string[] = [];
    const tenantBalances: Array<{ tenantId: string; balance: number }> = [];
    for (let index = 0; index < billTargets.length; index += 1) {
      const occupant = billTargets[index];
      const amount = shares[index];
      if (amount <= 0) {
        continue;
      }
      const billRef = db.collection('bills').doc();
      const data = occupant.data();
      if (!data) {
        throw new HttpsError('failed-precondition', 'A tenant account in this room could not be read.');
      }
      const balance = Number(data.balance ?? 0);
      if (!Number.isFinite(balance)) {
        throw new HttpsError('failed-precondition', `Tenant ${occupant.id} has an invalid account balance.`);
      }
      const amountDue = amount;
      const newBalance = balance > 0
        ? balance
        : Math.round((balance - amount) * 100) / 100;
      transaction.update(occupant.ref, {
        balance: newBalance
      });
      tenantBalances.push({
        tenantId: occupant.id,
        balance: newBalance
      });
      const effectiveConfiguredSurcharge = hasOverdueSurchargeInput
        ? overdueSurcharge
        : resolvedUtilityLateSurcharge;
      const eligibleOverdueSurcharge = isOverdueSurchargeEligibleCategory(category)
        ? effectiveConfiguredSurcharge
        : 0;
      const billUtilityDetails = utilityDetails
        ? utilityDetails['utilityType'] === 'water' && isPerPersonRoomBill
          ? {
              ...utilityDetails,
              waterAmount: amount,
              roomTotalAmount: amount
            }
          : utilityDetails
        : undefined;
      transaction.set(billRef, {
        tenantId: occupant.id,
        tenantEmail: data.email,
        tenantName: data.name,
        roomNumber,
        description: description
          ? `${category} · ${description} (Room ${roomNumber})`
          : `${category} · Room ${roomNumber}`,
        category,
        amount,
        amountPaid: 0,
        balanceDue: amountDue,
        dueDate,
        status: amountDue === 0 ? 'Paid' : 'Unpaid',
        ...(eligibleOverdueSurcharge > 0 ? { overdueSurcharge: eligibleOverdueSurcharge } : {}),
        ...(billUtilityDetails ? { utilityDetails: billUtilityDetails } : {}),
        createdAt: FieldValue.serverTimestamp()
      });
      const notification = createBillingNotification(
        data.email,
        `${category} bill available`,
        `A ₱${amount.toFixed(2)} ${category.toLowerCase()} bill for Room ${roomNumber} was added to your account.`
      );
      if (notification) {
        transaction.set(db.collection('notifications').doc(), notification);
      }
      billIds.push(billRef.id);
    }
    return { roomNumber, totalAmount, billCount: billIds.length, billIds, tenantBalances };
  });
});

async function createMonthlyRentBill(
  tenantRef: FirebaseFirestore.DocumentReference,
  dueDate: string
): Promise<boolean> {
  const [yearText, monthText] = dueDate.split('-');
  const year = Number(yearText);
  const month = Number(monthText);
  const monthKey = `${yearText}-${monthText}`;
  const billRef = db.collection('bills').doc(`rent-${tenantRef.id}-${monthKey}`);
  const advanceBillRef = db.collection('bills').doc(`lease-advance-${tenantRef.id}`);

  return db.runTransaction(async (transaction) => {
    const [tenantSnapshot, existingBill, advanceBill] = await Promise.all([
      transaction.get(tenantRef),
      transaction.get(billRef),
      transaction.get(advanceBillRef)
    ]);
    if (!tenantSnapshot.exists || existingBill.exists) {
      return false;
    }

    const tenant = tenantSnapshot.data()!;
    const leaseStartDate = tenant.leaseStartDate;
    const leaseEndDate = tenant.leaseEndDate;
    if (tenant.status !== 'active' ||
        tenant.leaseStatus === 'pending' ||
        !isValidDateString(leaseStartDate) ||
        !isValidDateString(leaseEndDate) ||
        dueDate < leaseStartDate ||
        dueDate > leaseEndDate) {
      return false;
    }

    const anchorDay = Number(leaseStartDate.slice(-2));
    if (getMonthlyRentDueDate(year, month, anchorDay) !== dueDate) {
      return false;
    }
    if (advanceBill.exists) {
      const startYear = Number(leaseStartDate.slice(0, 4));
      const startMonth = Number(leaseStartDate.slice(5, 7));
      const monthOffset = (year - startYear) * 12 + month - startMonth;
      const advanceMonths = Number(advanceBill.get('advanceRentMonths') ?? 0);
      if (!Number.isInteger(advanceMonths) || advanceMonths < 0) {
        throw new Error(`Tenant ${tenantRef.id} has an invalid advance-rent month count.`);
      }
      if (monthOffset < advanceMonths) {
        return false;
      }
    }
    const amount = Number(tenant.rentAmount);
    const balance = Number(tenant.balance ?? 0);
    if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(balance)) {
      throw new Error(`Tenant ${tenantRef.id} has an invalid rent amount or account balance.`);
    }

    const balanceDue = amount;
    const newBalance = balance > 0
      ? balance
      : Math.round((balance - amount) * 100) / 100;
    transaction.update(tenantRef, { balance: newBalance });
    transaction.set(billRef, {
      tenantId: tenantRef.id,
      tenantEmail: tenant.email,
      tenantName: tenant.name,
      roomNumber: tenant.roomNumber,
      description: `Monthly rent · ${monthKey}`,
      category: 'Rent',
      amount,
      amountPaid: 0,
      balanceDue,
      dueDate,
      status: balanceDue === 0 ? 'Paid' : 'Unpaid',
      createdAt: FieldValue.serverTimestamp()
    });

    const notification = createBillingNotification(
      tenant.email,
      'Monthly rent bill available',
      `A ₱${amount.toFixed(2)} rent bill for ${monthKey} was added to your account.`
    );
    if (notification) {
      transaction.set(db.collection('notifications').doc(), notification);
    }
    return true;
  });
}

export const updateAdminSmsPhone = onCall(async (request) => {
  await requireAdministrator(request.auth?.uid);
  const rawPhone = request.data && typeof request.data === 'object' && 'phone' in request.data
    ? request.data.phone
    : '';
  if (typeof rawPhone !== 'string' || rawPhone.length > 30) {
    throw new HttpsError('invalid-argument', 'Enter a valid Philippine mobile number.');
  }

  const phone = rawPhone.trim();
  const normalized = phone.replace(/\D/g, '');
  if (phone && !/^(09\d{9}|639\d{9})$/.test(normalized)) {
    throw new HttpsError(
      'invalid-argument',
      'Enter a valid Philippine mobile number, such as 09XXXXXXXXX or +639XXXXXXXXX.'
    );
  }

  await db.collection('users').doc(request.auth!.uid).set({
    phone,
    updatedAt: FieldValue.serverTimestamp()
  }, { merge: true });

  return { phone };
});
export const sendScheduledBillingReminders = onSchedule({
  schedule: '0 9 * * *',
  timeZone: 'Asia/Manila',
  secrets: [semaphoreApiKey]
}, async () => {
  const today = getManilaDateString(new Date());
  const rentTargets = [today, addDaysToDateString(today, 5)];
  const activeTenants = await db.collection('tenants')
    .where('status', '==', 'active')
    .get();

  for (const tenantSnapshot of activeTenants.docs) {
    const tenant = tenantSnapshot.data();
    const leaseStartDate = tenant.leaseStartDate;
    if (tenant.leaseStatus === 'pending' ||
        !isValidDateString(leaseStartDate) ||
        !isValidDateString(tenant.leaseEndDate)) {
      continue;
    }
    const anchorDay = Number(leaseStartDate.slice(-2));
    for (const dueDate of rentTargets) {
      const [yearText, monthText] = dueDate.split('-');
      if (getMonthlyRentDueDate(Number(yearText), Number(monthText), anchorDay) !== dueDate) {
        continue;
      }
      try {
        await createMonthlyRentBill(tenantSnapshot.ref, dueDate);
      } catch (error) {
        console.error(`Monthly rent bill could not be generated for tenant ${tenantSnapshot.id}.`, error);
      }
    }
  }

  const upcomingDueDate = addDaysToDateString(today, 5);
  const billsSnapshot = await db.collection('bills')
    .where('dueDate', 'in', [today, upcomingDueDate])
    .get();
  let sentCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  for (const billSnapshot of billsSnapshot.docs) {
    const bill = billSnapshot.data();
    if (bill.status !== 'Unpaid' || String(bill.dueDate) < today ||
        (bill.balanceDue !== undefined && Number(bill.balanceDue) <= 0)) {
      continue;
    }
    const reminderType = bill.dueDate === today ? 'due-date' : 'five-days-before';
    const reminderRef = billSnapshot.ref.collection('smsReminders').doc(reminderType);
    const tenantId = typeof bill.tenantId === 'string' ? bill.tenantId : '';
    if (!tenantId) {
      skippedCount += 1;
      console.error(`Billing reminder skipped because bill ${billSnapshot.id} has no tenant ID.`);
      continue;
    }
    const tenantRef = db.collection('tenants').doc(tenantId);
    const pendingPaymentLock = paymentSubmissionLockRef(tenantId, 'bills', billSnapshot.id);
    const reminder = await db.runTransaction(async (transaction) => {
      const [currentBill, tenantSnapshot, existingReminder, paymentLock] = await Promise.all([
        transaction.get(billSnapshot.ref),
        transaction.get(tenantRef),
        transaction.get(reminderRef),
        transaction.get(pendingPaymentLock)
      ]);
      if (existingReminder.exists ||
          paymentLock.exists ||
          !currentBill.exists ||
          currentBill.get('status') !== 'Unpaid' ||
          currentBill.get('dueDate') !== bill.dueDate ||
          !tenantSnapshot.exists ||
          !shouldSendBillingReminder(tenantSnapshot.data(), paymentLock.exists)) {
        return null;
      }
      const amountDueValue = currentBill.get('balanceDue');
      const amount = Number(
        amountDueValue ?? (Number(currentBill.get('amount') ?? 0) -
          Number(currentBill.get('amountPaid') ?? 0))
      );
      if (!Number.isFinite(amount) || amount <= 0) {
        return null;
      }

      const description = typeof currentBill.get('description') === 'string'
        ? currentBill.get('description') as string
        : 'Rent or utility';
      const phone = tenantSnapshot.get('phone');
      const message = reminderType === 'due-date'
        ? `Reminder: your ${description} bill of PHP ${amount.toFixed(2)} is due today. Please pay through the tenant portal.`
        : `Reminder: your ${description} bill of PHP ${amount.toFixed(2)} is due on ${String(bill.dueDate)}. Please pay through the tenant portal.`;
      transaction.set(reminderRef, {
        type: reminderType,
        dueDate: bill.dueDate,
        status: 'sending',
        startedAt: FieldValue.serverTimestamp()
      });
      return { phone, message };
    });

    if (!reminder) {
      skippedCount += 1;
      continue;
    }
    const result = await sendSemaphoreSms(reminder.phone, reminder.message);
    await reminderRef.update({
      status: result.status,
      completedAt: FieldValue.serverTimestamp()
    });
    if (result.status === 'queued' || result.status === 'pending' || result.status === 'sent') {
      sentCount += 1;
    } else {
      failedCount += 1;
      console.error(`Billing reminder for bill ${billSnapshot.id} was not accepted by Semaphore: ${result.status}.`);
    }
  }

  console.info(
    `Billing SMS reminder run completed for ${today}. Accepted: ${sentCount}; skipped: ${skippedCount}; failed: ${failedCount}.`
  );
});

export const requestPasswordResetOtp = onCall({ invoker: 'public', secrets: [semaphoreApiKey] }, async (request) => {
  const email = typeof request.data?.email === 'string'
    ? request.data.email.trim().toLowerCase()
    : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpsError('invalid-argument', 'Enter a valid email address.');
  }

  const genericNotFoundResponse = {
    requiresOtp: true,
    fallbackEmailOnly: false,
    maskedPhone: '',
    expiresInMinutes: 5,
    message: 'If an account exists for that email, a 6-digit verification code has been sent to its registered mobile number.'
  };

  const authUser = await getAuth().getUserByEmail(email).catch((error: { code?: string }) => {
    if (error.code === 'auth/user-not-found') {
      return null;
    }
    throw error;
  });
  if (!authUser) {
    return genericNotFoundResponse;
  }

  const [userSnap, tenantSnap] = await Promise.all([
    db.collection('users').doc(authUser.uid).get(),
    db.collection('tenants').doc(authUser.uid).get()
  ]);
  const rawPhone = String(
    userSnap.get('phone') || tenantSnap.get('phone') || ''
  ).trim();

  if (!rawPhone || !formatSemaphoreNumber(rawPhone)) {
    return {
      requiresOtp: false,
      fallbackEmailOnly: true,
      maskedPhone: '',
      expiresInMinutes: 0,
      message: 'No mobile number is registered on this account for SMS verification. Proceeding with email reset link.'
    };
  }

  const otpRef = db.collection('passwordResetOtps').doc(authUser.uid);
  const nowMs = Date.now();
  const code = generateNumericOtp();
  const salt = generateOtpSalt();
  const codeHash = hashOtpCode(code, salt);

  await db.runTransaction(async (transaction) => {
    const existing = await transaction.get(otpRef);
    if (existing.exists) {
      const lastSentAtMs = Number(existing.get('lastSentAtMs') ?? 0);
      const elapsedMs = nowMs - lastSentAtMs;
      if (elapsedMs < PASSWORD_RESET_OTP_RESEND_COOLDOWN_MS) {
        const waitSeconds = Math.max(1, Math.ceil((PASSWORD_RESET_OTP_RESEND_COOLDOWN_MS - elapsedMs) / 1000));
        throw new HttpsError(
          'resource-exhausted',
          `Please wait ${waitSeconds} second${waitSeconds === 1 ? '' : 's'} before requesting another verification code.`
        );
      }
    }

    transaction.set(otpRef, {
      uid: authUser.uid,
      email,
      codeHash,
      salt,
      attempts: 0,
      used: false,
      lastSentAtMs: nowMs,
      expiresAtMs: nowMs + PASSWORD_RESET_OTP_TTL_MS,
      updatedAt: new Date(nowMs).toISOString()
    });
  });

  const smsResult = await sendSemaphoreSms(rawPhone, buildPasswordResetOtpSms(code));
  if (!['queued', 'pending', 'sent'].includes(smsResult.status)) {
    throw new HttpsError(
      'unavailable',
      `Could not send the SMS verification code right now (${getSmsStatusMessage(smsResult.status)}). Please try again shortly.`
    );
  }

  const masked = maskPhoneNumber(rawPhone);
  return {
    requiresOtp: true,
    fallbackEmailOnly: false,
    maskedPhone: masked,
    expiresInMinutes: 5,
    message: `A 6-digit verification code was sent to ${masked}. Enter it below within 5 minutes.`
  };
});

export const verifyPasswordResetOtp = onCall({ invoker: 'public' }, async (request) => {
  const email = typeof request.data?.email === 'string'
    ? request.data.email.trim().toLowerCase()
    : '';
  const code = typeof request.data?.code === 'string'
    ? request.data.code.replace(/\D/g, '').trim()
    : '';

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpsError('invalid-argument', 'Enter a valid email address.');
  }
  if (!/^\d{6}$/.test(code)) {
    throw new HttpsError('invalid-argument', 'Enter the 6-digit verification code sent to your mobile number.');
  }

  const authUser = await getAuth().getUserByEmail(email).catch((error: { code?: string }) => {
    if (error.code === 'auth/user-not-found') {
      return null;
    }
    throw error;
  });
  if (!authUser) {
    throw new HttpsError('permission-denied', 'Invalid or expired verification code.');
  }

  const otpRef = db.collection('passwordResetOtps').doc(authUser.uid);
  const nowMs = Date.now();
  const verificationOutcome = await db.runTransaction(async (transaction) => {
    const snap = await transaction.get(otpRef);
    if (!snap.exists) {
      return { ok: false as const, reason: 'expired' as const };
    }
    const data = snap.data()!;
    const attempts = Number(data.attempts ?? 0);
    const expiresAtMs = Number(data.expiresAtMs ?? 0);
    if (data.used === true || nowMs > expiresAtMs) {
      return { ok: false as const, reason: 'expired' as const };
    }
    if (attempts >= PASSWORD_RESET_OTP_MAX_ATTEMPTS) {
      return { ok: false as const, reason: 'locked' as const };
    }

    const salt = String(data.salt ?? '');
    const codeHash = String(data.codeHash ?? '');
    if (!verifyOtpHash(code, salt, codeHash)) {
      const nextAttempts = attempts + 1;
      transaction.update(otpRef, {
        attempts: nextAttempts,
        updatedAt: new Date(nowMs).toISOString()
      });
      return {
        ok: false as const,
        reason: 'mismatch' as const,
        remaining: Math.max(0, PASSWORD_RESET_OTP_MAX_ATTEMPTS - nextAttempts)
      };
    }

    transaction.update(otpRef, {
      used: true,
      verifiedAt: new Date(nowMs).toISOString()
    });
    return { ok: true as const };
  });

  if (!verificationOutcome.ok) {
    if (verificationOutcome.reason === 'locked') {
      throw new HttpsError(
        'resource-exhausted',
        'Too many incorrect attempts. Please request a new verification code.'
      );
    }
    if (verificationOutcome.reason === 'mismatch') {
      throw new HttpsError(
        'permission-denied',
        verificationOutcome.remaining > 0
          ? `Incorrect verification code. ${verificationOutcome.remaining} attempt${verificationOutcome.remaining === 1 ? '' : 's'} remaining.`
          : 'Too many incorrect attempts. Please request a new verification code.'
      );
    }
    throw new HttpsError('failed-precondition', 'Your verification code has expired. Please request a new code.');
  }

  return { verified: true };
});

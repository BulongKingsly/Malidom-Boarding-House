export interface BillNotificationFields {
  amount?: unknown;
  category?: unknown;
  description?: unknown;
  dueDate?: unknown;
}

export interface TenantSmsPreferences {
  status?: unknown;
  smsConsent?: unknown;
  smsConsentVersion?: unknown;
}

export function billDetailsChanged(
  before: BillNotificationFields,
  after: BillNotificationFields
): boolean {
  return ['amount', 'category', 'description', 'dueDate']
    .some((field) => before[field as keyof BillNotificationFields] !==
      after[field as keyof BillNotificationFields]);
}

export function isEligibleTenantSmsRecipient(tenant: TenantSmsPreferences | undefined): boolean {
  return tenant?.status === 'active' &&
    tenant.smsConsent === true &&
    tenant.smsConsentVersion === 'tenant-alerts-v1';
}

export function shouldSendBillingReminder(
  tenant: TenantSmsPreferences | undefined,
  hasPendingPayment: boolean
): boolean {
  return !hasPendingPayment && isEligibleTenantSmsRecipient(tenant);
}

export function shouldNotifyHighPriorityMaintenance(
  priority: unknown,
  previousPriority?: unknown
): boolean {
  return priority === 'High' && previousPriority !== 'High';
}

export function isEmergencyAnnouncement(emergency: unknown): boolean {
  return emergency === true;
}

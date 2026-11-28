export type PaymentSubmissionStatus = 'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED';
export type PaymentSubmissionTarget = 'bills' | 'credit';

export interface PaymentSubmission {
  id: string;
  tenantId: string;
  tenantEmail: string;
  tenantName: string;
  roomNumber: string;
  amount: number;
  method: 'GCash' | 'Bank';
  paymentDate: string;
  transactionReference: string;
  proofImagePath: string;
  proofImageUrl: string;
  target: PaymentSubmissionTarget;
  billIds: string[];
  billCategories: string[];
  submittedAt?: unknown;
  status: PaymentSubmissionStatus;
  rejectionReason?: string;
  verifiedBy?: string;
  verifiedAt?: unknown;
  rejectedBy?: string;
  rejectedAt?: unknown;
  officialPaymentId?: string;
}

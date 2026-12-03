export type UtilityBillType = 'water' | 'electricity';

export interface UtilityBillDetails {
  utilityType?: UtilityBillType;
  readingPeriodStart: string;
  readingPeriodEnd: string;
  waterAmount?: number;
  waterUnits: number;
  waterRate: number;
  electricityPreviousReading: number;
  electricityCurrentReading: number;
  electricityRate: number;
  vatcAmount?: number;
  fcAmount?: number;
  sharedRoomCount?: number;
  sharedChargePerRoom?: number;
  additionalCharges: number;
  additionalChargeDescription: string;
  lateSurchargeAmount: number;
  roomTotalAmount: number;
}

export interface UtilityBillStatementData {
  id: string;
  tenantName: string;
  roomNumber: string;
  amount: number;
  amountPaid: number;
  balanceDue: number;
  dueDate: string;
  status: string;
  description?: string;
  lastPaymentDate?: string;
  createdAt?: unknown;
  overdueSurcharge?: number;
  overdueSurchargeApplied?: boolean;
  utilityDetails?: UtilityBillDetails;
}

export interface UtilityBillDetails {
  readingPeriodStart: string;
  readingPeriodEnd: string;
  waterUnits: number;
  waterRate: number;
  electricityPreviousReading: number;
  electricityCurrentReading: number;
  electricityRate: number;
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
  utilityDetails?: UtilityBillDetails;
}

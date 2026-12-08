export type UserRole = 'customer' | 'admin';

export interface UserAccount {
  uid: string;
  displayName: string;
  email?: string;
  phone?: string;
  role: UserRole;
  balanceTry: number;
  status: 'active' | 'suspended';
  kvkkAccepted?: boolean;
  lastTxId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformSettings {
  bankIban: string;
  bankAccountHolder: string;
  bankName: string;
  btcAddress: string;
  btcNetwork: string;
  requiredConfirmations: number;
  whatsappNumber: string;
  profitPercent: number;
  profitFixedTry: number;
  updatedAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  apiMode: 'mock_reseller' | 'official_api';
  active: boolean;
  countryCode: string;
  countryName: string;
  serviceType: string;
  costTry: number;
  availableCount: number;
  latencyMs: number;
  updatedAt: string;
}

export interface SupplierQuote extends Supplier {
  salePriceTry: number;
  profitPercentApplied: number;
  profitFixedTryApplied: number;
  profitAmountTry: number;
  isOptimal: boolean;
}

export type PaymentMethod = 'bank_transfer' | 'bitcoin';
export type PaymentStatus = 'pending' | 'approved' | 'rejected';

export interface PaymentRequest {
  id: string;
  userId: string;
  userDisplayName?: string;
  method: PaymentMethod;
  amountTry: number;
  status: PaymentStatus;
  senderName?: string;
  paymentNote?: string;
  receiptFileName?: string;
  receiptPreviewDataUrl?: string;
  btcAddress?: string;
  txHash?: string;
  confirmations?: number;
  requiredConfirmations?: number;
  reviewNote?: string;
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
}

export type TransactionType = 'topup' | 'spend' | 'refund' | 'admin_adjustment';

export interface BalanceTransaction {
  id: string;
  userId: string;
  type: TransactionType;
  amountTry: number;
  balanceBefore: number;
  balanceAfter: number;
  description: string;
  referenceId: string;
  idempotencyKey: string;
  createdAt: string;
}

export type OrderStatus = 'active' | 'completed' | 'refunded' | 'blocked';

export interface ServiceOrder {
  id: string;
  userId: string;
  userDisplayName?: string;
  supplierId: string;
  supplierName: string;
  countryName: string;
  serviceType: string;
  costTry: number;
  profitPercentApplied: number;
  profitFixedTryApplied: number;
  totalTry: number;
  assignedLabel: string;
  status: OrderStatus;
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
}

export interface DecisionTriageResult {
  category: string;
  categoryConfidence: number;
  urgencyScore: number;
  needsHumanEscalation: boolean;
  escalationConfidence: number;
  policyViolationRisk: boolean;
  policyRiskProbability: number;
}

export interface SupportLog {
  id: string;
  userId: string;
  userDisplayName?: string;
  userMessage: string;
  assistantReply: string;
  category: string;
  urgencyScore: number;
  escalatedToWhatsapp: boolean;
  policyBlocked: boolean;
  createdAt: string;
}

export interface SecurityLog {
  id: string;
  actorUid: string;
  eventType: string;
  severity: 'info' | 'warning' | 'critical';
  detail: string;
  createdAt: string;
}

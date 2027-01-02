import type {
  BundleAddOn,
  UserRole,
  RequestStatus,
  QuoteStatus,
  OrderStatus,
  ShipmentStatus,
  PaymentStatus,
  VendorStatus,
  VendorTier,
  DisputeStatus,
  DisputeType,
  DisputeSeverity,
  ProcurementCategory,
  RequestUrgency,
} from './enums';

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

// Lightweight read types used in both frontend and backend
export interface UserSummary {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
}

export interface VendorSummary {
  id: string;
  legalName: string;
  tier: VendorTier;
  status: VendorStatus;
  categories: ProcurementCategory[];
}

export interface RequestSummary {
  id: string;
  buyerId: string;
  category: ProcurementCategory;
  status: RequestStatus;
  urgency: RequestUrgency;
  deliveryCity: string;
  createdAt: string;
}

export interface QuoteSummary {
  id: string;
  requestId: string;
  totalAmount: number;
  currency: string;
  validUntil: string;
  status: QuoteStatus;
}

export interface OrderSummary {
  id: string;
  requestId: string;
  quoteId: string;
  buyerId: string;
  status: OrderStatus;
  totalAmount: number;
  currency: string;
  createdAt: string;
}

export interface PaymentSummary {
  id: string;
  orderId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  gateway: string;
  externalReference: string;
}

export interface ShipmentSummary {
  id: string;
  orderId: string;
  vendorId: string;
  status: ShipmentStatus;
  eta: string | null;
}

export interface DisputeSummary {
  id: string;
  orderId: string;
  type: DisputeType;
  severity: DisputeSeverity;
  status: DisputeStatus;
  raisedBy: string;
  createdAt: string;
}

// Bundle types
export interface BundleComponent {
  id: string;
  name: string;
  description: string;
  quantity: number;
  unit: string;
  minUnitPrice: number;
  maxUnitPrice: number;
  category: string;
}

export interface Bundle {
  id: string;
  name: string;
  category: ProcurementCategory;
  tier: string;
  description: string;
  components: BundleComponent[];
  priceMinNgn?: number;
  priceMaxNgn?: number;
  addOns: BundleAddOn[];
  capacity?: string | null;
  deliveryTime?: string | null;
  notIncluded?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateBundleDto {
  name: string;
  category: ProcurementCategory;
  tier: string;
  description: string;
  components: BundleComponent[];
  priceMinNgn?: number;
  priceMaxNgn?: number;
  addOns?: BundleAddOn[];
  capacity?: string;
  deliveryTime?: string;
  notIncluded?: string;
}

export interface UpdateBundleDto {
  name?: string;
  category?: ProcurementCategory;
  tier?: string;
  description?: string;
  components?: BundleComponent[];
  priceMinNgn?: number;
  priceMaxNgn?: number;
  addOns?: BundleAddOn[];
  capacity?: string;
  deliveryTime?: string;
  notIncluded?: string;
  isActive?: boolean;
}
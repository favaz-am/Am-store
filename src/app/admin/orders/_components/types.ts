export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED";

export type PaymentMethod = "RAZORPAY" | "WHATSAPP";
export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";

export interface OrderCustomerDTO {
  name: string;
  phone: string;
  email?: string;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
}

export interface OrderItemDTO {
  productId: string;
  title: string;
  sku: string;
  price: number;
  quantity: number;
  imageUrl: string;
}

export interface OrderDTO {
  _id: string;
  orderNumber: string;
  customer: OrderCustomerDTO;
  items: OrderItemDTO[];
  subtotal: number;
  shippingFee: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export const ORDER_STATUS_OPTIONS: OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
];

export const PAYMENT_STATUS_OPTIONS: PaymentStatus[] = [
  "PENDING",
  "PAID",
  "FAILED",
  "REFUNDED",
];

export function formatCurrency(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function formatOrderDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getOrderStatusBadgeClass(status: OrderStatus): string {
  switch (status) {
    case "CONFIRMED":
    case "DELIVERED":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "SHIPPED":
      return "border-blue-200 bg-blue-50 text-blue-700";
    case "CANCELLED":
      return "border-red-200 bg-red-50 text-red-700";
    default:
      return "border-amber-200 bg-amber-50 text-amber-800";
  }
}

export function getPaymentStatusBadgeClass(status: PaymentStatus): string {
  switch (status) {
    case "PAID":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "FAILED":
      return "border-red-200 bg-red-50 text-red-700";
    case "REFUNDED":
      return "border-zinc-300 bg-zinc-100 text-zinc-700";
    default:
      return "border-amber-200 bg-amber-50 text-amber-800";
  }
}

export function buildCustomerWhatsAppUrl(order: OrderDTO): string {
  const digits = order.customer.phone.replace(/\D/g, "");
  const normalizedPhone = digits.length === 10 ? `91${digits}` : digits;
  const text = `Hi ${order.customer.name}, regarding your Am-store order ${order.orderNumber} (${formatCurrency(
    order.totalAmount
  )}).`;
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(text)}`;
}

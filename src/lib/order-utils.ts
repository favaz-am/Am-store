const ORDER_RANDOM_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export interface WhatsAppOrderItemSummary {
  title: string;
  sku?: string;
  quantity: number;
  price: number;
}

export interface WhatsAppOrderCustomerSummary {
  name: string;
  phone: string;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
}

export interface WhatsAppOrderInput {
  orderNumber: string;
  items: WhatsAppOrderItemSummary[];
  totalAmount: number;
  customer: WhatsAppOrderCustomerSummary;
  notes?: string;
}

export function generateOrderNumber(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  const randomBytes = new Uint8Array(4);
  globalThis.crypto.getRandomValues(randomBytes);

  let suffix = "";
  for (let i = 0; i < 4; i += 1) {
    suffix += ORDER_RANDOM_CHARS[randomBytes[i] % ORDER_RANDOM_CHARS.length];
  }

  return `AM-${year}${month}${day}-${suffix}`;
}

export function buildWhatsAppOrderUrl(order: WhatsAppOrderInput): string {
  const rawNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "";
  const sanitizedNumber = rawNumber.replace(/\D/g, "");

  const itemLines = order.items.map((item) => {
    const lineTotal = (item.price * item.quantity).toLocaleString("en-IN");
    const skuPart = item.sku ? ` (${item.sku})` : "";
    return `• ${item.title}${skuPart} x ${item.quantity} — ₹${lineTotal}`;
  });

  const messageLines = [
    "*New Order — Am-store*",
    `Order Number: *${order.orderNumber}*`,
    "",
    "*Items:*",
    ...itemLines,
    "",
    `*Total Amount:* ₹${order.totalAmount.toLocaleString("en-IN")}`,
    "",
    "*Delivery Details:*",
    `Name: ${order.customer.name}`,
    `Phone: ${order.customer.phone}`,
    `Address: ${order.customer.addressLine1}, ${order.customer.city}, ${order.customer.state} - ${order.customer.postalCode}`,
  ];

  if (order.notes?.trim()) {
    messageLines.push(`Notes: ${order.notes.trim()}`);
  }

  const encodedMessage = encodeURIComponent(messageLines.join("\n"));
  if (!sanitizedNumber) {
    return `https://wa.me/?text=${encodedMessage}`;
  }

  return `https://wa.me/${sanitizedNumber}?text=${encodedMessage}`;
}

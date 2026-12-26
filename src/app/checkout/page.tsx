"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/storefront/Navbar";
import { formatCurrency } from "@/components/storefront/types";
import { useCart } from "@/context/CartContext";

interface RazorpayPaymentResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: {
    color?: string;
  };
  handler: (response: RazorpayPaymentResponse) => void | Promise<void>;
  modal?: {
    ondismiss?: () => void;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, callback: (resp: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener("error", () => resolve(false));
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const { items, subtotal, clearCart } = useCart();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [notes, setNotes] = useState("");

  const [activeMethod, setActiveMethod] = useState<"RAZORPAY" | "WHATSAPP" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isBusy = activeMethod !== null;

  function buildOrderPayload(paymentMethod: "RAZORPAY" | "WHATSAPP") {
    return {
      customer: {
        name: name.trim(),
        phone: phone.trim(),
        ...(email.trim() ? { email: email.trim() } : {}),
        addressLine1: addressLine1.trim(),
        city: city.trim(),
        state: state.trim(),
        postalCode: postalCode.trim(),
      },
      items: items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
      })),
      paymentMethod,
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    };
  }

  function validateCustomerForm(): boolean {
    if (formRef.current && !formRef.current.reportValidity()) {
      return false;
    }
    if (
      !name.trim() ||
      !phone.trim() ||
      !addressLine1.trim() ||
      !city.trim() ||
      !state.trim() ||
      !postalCode.trim()
    ) {
      setError("Please fill in all required shipping details.");
      return false;
    }
    return true;
  }

  async function handleRazorpayCheckout() {
    setError(null);
    if (!validateCustomerForm()) return;

    setActiveMethod("RAZORPAY");
    try {
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded || !window.Razorpay) {
        setError("Failed to load Razorpay Checkout SDK. Please try again.");
        setActiveMethod(null);
        return;
      }

      const initResponse = await fetch("/api/checkout/razorpay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildOrderPayload("RAZORPAY")),
      });

      const initData = (await initResponse.json()) as {
        orderNumber?: string;
        razorpayOrderId?: string;
        amount?: number;
        currency?: string;
        keyId?: string;
        error?: string;
      };

      if (
        !initResponse.ok ||
        !initData.orderNumber ||
        !initData.razorpayOrderId ||
        !initData.keyId ||
        typeof initData.amount !== "number"
      ) {
        setError(initData.error ?? "Unable to start Razorpay checkout.");
        setActiveMethod(null);
        return;
      }

      const { orderNumber, razorpayOrderId, amount, currency, keyId } = initData;

      const rzp = new window.Razorpay({
        key: keyId,
        amount,
        currency: currency ?? "INR",
        name: "Am-store",
        description: `Order ${orderNumber}`,
        order_id: razorpayOrderId,
        prefill: {
          name: name.trim(),
          contact: phone.trim(),
          ...(email.trim() ? { email: email.trim() } : {}),
        },
        theme: {
          color: "#18181b",
        },
        handler: async (paymentResponse) => {
          try {
            const verifyResponse = await fetch("/api/checkout/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                orderNumber,
                razorpay_order_id: paymentResponse.razorpay_order_id,
                razorpay_payment_id: paymentResponse.razorpay_payment_id,
                razorpay_signature: paymentResponse.razorpay_signature,
              }),
            });

            const verifyData = (await verifyResponse.json()) as {
              ok?: boolean;
              orderNumber?: string;
              error?: string;
            };

            if (!verifyResponse.ok || !verifyData.ok) {
              setError(verifyData.error ?? "Payment verification failed.");
              setActiveMethod(null);
              return;
            }

            clearCart();
            router.push(`/orders/${orderNumber}`);
          } catch {
            setError("Network error while verifying payment.");
            setActiveMethod(null);
          }
        },
        modal: {
          ondismiss: () => {
            setActiveMethod(null);
          },
        },
      });

      rzp.on("payment.failed", (resp) => {
        setError(resp.error?.description ?? "Payment failed. Please try again.");
        setActiveMethod(null);
      });

      rzp.open();
    } catch {
      setError("Network error while initiating Razorpay checkout.");
      setActiveMethod(null);
    }
  }

  async function handleWhatsAppCheckout() {
    setError(null);
    if (!validateCustomerForm()) return;

    setActiveMethod("WHATSAPP");
    try {
      const response = await fetch("/api/checkout/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildOrderPayload("WHATSAPP")),
      });

      const data = (await response.json()) as {
        orderNumber?: string;
        whatsappUrl?: string;
        error?: string;
      };

      if (!response.ok || !data.orderNumber || !data.whatsappUrl) {
        setError(data.error ?? "Failed to create WhatsApp order.");
        setActiveMethod(null);
        return;
      }

      clearCart();
      window.open(data.whatsappUrl, "_blank", "noopener,noreferrer");
      router.push(`/orders/${data.orderNumber}`);
    } catch {
      setError("Network error while placing WhatsApp order.");
      setActiveMethod(null);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">
              Checkout
            </h1>
            <p className="mt-1 text-sm text-zinc-500">
              Complete your shipping details and choose your payment method.
            </p>
          </div>
          <Link
            href="/"
            className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
          >
            ← Back to Shop
          </Link>
        </div>

        {items.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-white px-6 py-16 text-center shadow-sm">
            <h2 className="text-lg font-semibold text-zinc-900">Your cart is empty</h2>
            <p className="mt-1.5 text-sm text-zinc-500">
              Add items to your cart before proceeding to checkout.
            </p>
            <Link
              href="/"
              className="mt-6 inline-block rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800"
            >
              Browse Catalog
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Shipping Form */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm lg:col-span-7">
              <h2 className="text-lg font-semibold text-zinc-900">
                Shipping Information
              </h2>

              {error && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {error}
                </div>
              )}

              <form
                ref={formRef}
                onSubmit={(e) => e.preventDefault()}
                className="mt-5 space-y-4"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="checkout-name"
                      className="mb-1 block text-sm font-medium text-zinc-700"
                    >
                      Full Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      required
                      disabled={isBusy}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Aarav Mehta"
                      className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-900 disabled:bg-zinc-50"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-phone"
                      className="mb-1 block text-sm font-medium text-zinc-700"
                    >
                      Phone Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="checkout-phone"
                      type="tel"
                      required
                      minLength={6}
                      disabled={isBusy}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="9876543210"
                      className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-900 disabled:bg-zinc-50"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="checkout-email"
                    className="mb-1 block text-sm font-medium text-zinc-700"
                  >
                    Email <span className="text-xs text-zinc-400">(optional)</span>
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    disabled={isBusy}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="aarav@example.com"
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-900 disabled:bg-zinc-50"
                  />
                </div>

                <div>
                  <label
                    htmlFor="checkout-address"
                    className="mb-1 block text-sm font-medium text-zinc-700"
                  >
                    Address Line 1 <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="checkout-address"
                    type="text"
                    required
                    disabled={isBusy}
                    value={addressLine1}
                    onChange={(e) => setAddressLine1(e.target.value)}
                    placeholder="221B MG Road, Indiranagar"
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-900 disabled:bg-zinc-50"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="checkout-city"
                      className="mb-1 block text-sm font-medium text-zinc-700"
                    >
                      City <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="checkout-city"
                      type="text"
                      required
                      disabled={isBusy}
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Bengaluru"
                      className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-900 disabled:bg-zinc-50"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-state"
                      className="mb-1 block text-sm font-medium text-zinc-700"
                    >
                      State <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="checkout-state"
                      type="text"
                      required
                      disabled={isBusy}
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      placeholder="Karnataka"
                      className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-900 disabled:bg-zinc-50"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-postal"
                      className="mb-1 block text-sm font-medium text-zinc-700"
                    >
                      Postal Code <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="checkout-postal"
                      type="text"
                      required
                      minLength={3}
                      disabled={isBusy}
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="560038"
                      className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-900 disabled:bg-zinc-50"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="checkout-notes"
                    className="mb-1 block text-sm font-medium text-zinc-700"
                  >
                    Delivery Notes{" "}
                    <span className="text-xs text-zinc-400">(optional)</span>
                  </label>
                  <textarea
                    id="checkout-notes"
                    rows={2}
                    disabled={isBusy}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Landmark or preferred delivery time..."
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-900 disabled:bg-zinc-50"
                  />
                </div>

                <div className="space-y-3 border-t border-zinc-200 pt-5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleRazorpayCheckout()}
                    className="w-full rounded-xl bg-zinc-900 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {activeMethod === "RAZORPAY"
                      ? "Opening Razorpay..."
                      : "Pay with Razorpay (Test Mode)"}
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleWhatsAppCheckout()}
                    className="w-full rounded-xl border border-emerald-600 bg-emerald-600 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {activeMethod === "WHATSAPP"
                      ? "Creating WhatsApp Order..."
                      : "Order via WhatsApp"}
                  </button>
                </div>
              </form>
            </section>

            {/* Order Summary */}
            <aside className="h-fit rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm lg:col-span-5">
              <h2 className="text-lg font-semibold text-zinc-900">Order Summary</h2>

              <ul className="mt-4 divide-y divide-zinc-200">
                {items.map((item) => (
                  <li key={item.productId} className="flex items-center gap-3.5 py-3.5">
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100">
                      {item.imageUrl ? (
                        <Image
                          src={item.imageUrl}
                          alt={item.title}
                          fill
                          sizes="56px"
                          className="object-cover"
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-zinc-900">
                        {item.title}
                      </p>
                      <p className="text-xs text-zinc-500">
                        Qty {item.quantity} × {formatCurrency(item.price)}
                      </p>
                    </div>
                    <span className="text-sm font-semibold text-zinc-900">
                      {formatCurrency(item.price * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>

              <dl className="mt-4 space-y-2 border-t border-zinc-200 pt-4 text-sm">
                <div className="flex justify-between text-zinc-600">
                  <dt>Subtotal</dt>
                  <dd>{formatCurrency(subtotal)}</dd>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <dt>Shipping</dt>
                  <dd className="font-medium text-emerald-700">Free</dd>
                </div>
                <div className="flex justify-between border-t border-zinc-200 pt-3 text-base font-bold text-zinc-900">
                  <dt>Total</dt>
                  <dd>{formatCurrency(subtotal)}</dd>
                </div>
              </dl>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}

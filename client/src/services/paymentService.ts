// Ownership: Member 1 (project owner) — UI/UX.
//
// Paying online. Card details are typed on PayHere's own page, never here.
import { api, type ApiEnvelope } from "./api";

export interface PaymentPage {
  url: string;
  fields: Record<string, string>;
}

export async function startPayment(trackingToken: string) {
  const { data } = await api.post<ApiEnvelope<PaymentPage>>("/payments/start", undefined, {
    headers: { "x-order-tracking-token": trackingToken },
  });
  return data.data;
}

/** PayHere opens from a normal form post, so we fill one in and send it. */
export function openPaymentPage({ url, fields }: PaymentPage) {
  const form = document.createElement("form");
  form.method = "post";
  form.action = url;
  form.hidden = true;
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.append(input);
  }
  document.body.append(form);
  form.submit();
}

export async function markRefunded(orderId: string) {
  await api.patch(`/orders/${orderId}/refunded`);
}

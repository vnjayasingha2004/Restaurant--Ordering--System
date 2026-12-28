// Ownership: Member 2 (authentication and roles).
//
// The server sends one-time codes by email. Responses contain only the address.
import { forgetCheckout } from "../pages/checkout/checkoutMemory";
import { api, type ApiEnvelope } from "./api";
import { forgetOrders } from "./orderService";
import { announceSessionChange, type SessionUser } from "./session";

export interface RegisterInput {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  password: string;
}

export interface CodeSent {
  email: string;
}

export async function register(input: RegisterInput) {
  const { data } = await api.post<ApiEnvelope<CodeSent>>("/auth/register", input, { timeout: 35_000 });
  return data.data;
}

export async function verifyEmail(email: string, code: string) {
  const { data } = await api.post<ApiEnvelope<SessionUser>>("/auth/verify", { email, code });
  announceSessionChange();
  return data.data;
}

export async function resendCode(email: string) {
  const { data } = await api.post<ApiEnvelope<CodeSent>>("/auth/resend", { email }, { timeout: 35_000 });
  return data.data;
}

export async function signIn(identifier: string, password: string, remember: boolean) {
  const { data } = await api.post<ApiEnvelope<SessionUser>>("/auth/login", { identifier, password, remember });
  announceSessionChange();
  return data.data;
}

export async function signOut() {
  await api.post("/auth/logout");
  forgetCheckout();
  forgetOrders();
  announceSessionChange();
}

export async function requestReset(email: string) {
  const { data } = await api.post<ApiEnvelope<CodeSent>>("/auth/forgot", { email });
  return data.data;
}

export async function resetPassword(email: string, code: string, password: string) {
  await api.post("/auth/reset", { email, code, password });
  announceSessionChange();
}

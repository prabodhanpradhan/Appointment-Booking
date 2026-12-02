import type {
  Appointment,
  AppointmentStatus,
  AuthUser,
  BookingSettings,
  DayAvailability,
  Service,
} from "./types";

const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5001";

type ApiSuccess<T> = { success: true; data: T; message?: string };

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function getToken() {
  return localStorage.getItem("token") || "";
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem("token", token);
  else localStorage.removeItem("token");
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options?.headers as Record<string, string> | undefined),
  };

  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${apiUrl}${path}`, {
    ...options,
    headers,
  });

  let body: { message?: string; data?: T; success?: boolean } = {};
  try {
    body = await res.json();
  } catch {
    body = {};
  }

  if (!res.ok) {
    throw new ApiError(body.message || "Request failed", res.status);
  }

  return body as T;
}

export async function getHealth() {
  return request<{ success: boolean; database: string; message: string }>(
    "/api/health"
  );
}

export async function register(input: {
  name: string;
  email: string;
  password: string;
}) {
  return request<ApiSuccess<{ token: string; user: AuthUser }>>(
    "/api/auth/register",
    { method: "POST", body: JSON.stringify(input) }
  );
}

export async function login(input: { email: string; password: string }) {
  return request<ApiSuccess<{ token: string; user: AuthUser }>>(
    "/api/auth/login",
    { method: "POST", body: JSON.stringify(input) }
  );
}

export async function getMe() {
  return request<ApiSuccess<AuthUser>>("/api/auth/me");
}

export async function listServices() {
  return request<ApiSuccess<Service[]>>("/api/services");
}

export async function getSettings() {
  return request<ApiSuccess<BookingSettings>>("/api/settings");
}

export async function updateSettings(input: BookingSettings) {
  return request<ApiSuccess<BookingSettings>>("/api/settings", {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function getAvailability(date: string, serviceId: number) {
  const params = new URLSearchParams({
    date,
    serviceId: String(serviceId),
  });
  return request<ApiSuccess<DayAvailability>>(
    `/api/availability?${params.toString()}`
  );
}

export async function listAppointments() {
  return request<ApiSuccess<Appointment[]>>("/api/appointments");
}

export async function createAppointment(input: {
  serviceId: number;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  appointmentAt: string;
  notes?: string;
}) {
  return request<ApiSuccess<Appointment>>("/api/appointments", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateAppointmentStatus(
  id: number,
  status: AppointmentStatus
) {
  return request<ApiSuccess<Appointment>>(`/api/appointments/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export async function deleteAppointment(id: number) {
  return request<{ success: true; message: string }>(
    `/api/appointments/${id}`,
    { method: "DELETE" }
  );
}

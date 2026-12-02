export type Role = "super_admin" | "admin" | "user";

export type AuthUser = {
  id: number;
  name: string;
  email: string;
  role: Role;
};

export type Service = {
  id: number;
  name: string;
  description: string | null;
  duration_minutes: number;
  price: string;
  is_active?: boolean;
};

export type Appointment = {
  id: number;
  user_id?: number;
  service_id: number;
  service_name: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string | null;
  appointment_at: string;
  status: "pending" | "confirmed" | "cancelled" | "completed" | string;
  notes: string | null;
};

export type AppointmentStatus =
  | "pending"
  | "confirmed"
  | "cancelled"
  | "completed";

export type BookingSettings = {
  id?: number;
  open_time: string;
  close_time: string;
  slot_minutes: number;
  lunch_start: string;
  lunch_end: string;
  updated_at?: string;
};

export type SlotAvailability = {
  time: string;
  startAt: string;
  available: boolean;
  reason: "available" | "booked" | "past";
};

export type DayAvailability = {
  date: string;
  serviceId: number;
  settings: BookingSettings;
  slots: SlotAvailability[];
};

export type View =
  | "home"
  | "auth"
  | "book"
  | "appointments"
  | "manage"
  | "settings";

export function isStaff(role?: Role) {
  return role === "super_admin" || role === "admin";
}

export function isSuperAdmin(role?: Role) {
  return role === "super_admin";
}

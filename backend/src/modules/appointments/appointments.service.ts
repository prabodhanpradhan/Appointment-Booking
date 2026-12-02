import { query } from "../../config/db";
import { AppError } from "../../utils/AppError";
import { isStaff, type Role } from "../../utils/roles";
import { assertSlotBookable } from "../availability/availability.service";
import { getServiceById } from "../services/services.service";

export type AppointmentRow = {
  id: number;
  user_id: number;
  service_id: number;
  customer_name: string;
  customer_email: string;
  customer_phone: string | null;
  appointment_at: Date;
  status: string;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
  service_name?: string;
};

export async function listAppointments(options: {
  userId: number;
  role: Role;
}) {
  const params: unknown[] = [];
  let where = "";

  if (!isStaff(options.role)) {
    params.push(options.userId);
    where = "WHERE a.user_id = $1";
  }

  const result = await query<AppointmentRow>(
    `SELECT a.*, s.name AS service_name
     FROM appointments a
     JOIN services s ON s.id = a.service_id
     ${where}
     ORDER BY a.appointment_at ASC`,
    params
  );

  return result.rows;
}

export async function getAppointmentById(
  id: number,
  options?: { userId?: number; role?: Role }
) {
  const params: unknown[] = [id];
  let ownerFilter = "";

  if (options?.userId && options.role && !isStaff(options.role)) {
    params.push(options.userId);
    ownerFilter = "AND a.user_id = $2";
  }

  const result = await query<AppointmentRow>(
    `SELECT a.*, s.name AS service_name
     FROM appointments a
     JOIN services s ON s.id = a.service_id
     WHERE a.id = $1 ${ownerFilter}`,
    params
  );

  const appointment = result.rows[0];
  if (!appointment) {
    throw new AppError("Appointment not found", 404);
  }

  return appointment;
}

export async function createAppointment(input: {
  userId: number;
  serviceId: number;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  appointmentAt: string;
  notes?: string;
}) {
  await getServiceById(input.serviceId);

  const appointmentAt = new Date(input.appointmentAt);
  if (Number.isNaN(appointmentAt.getTime())) {
    throw new AppError("Invalid appointmentAt datetime");
  }

  if (appointmentAt.getTime() < Date.now()) {
    throw new AppError("appointmentAt must be in the future");
  }

  await assertSlotBookable({
    serviceId: input.serviceId,
    appointmentAt,
  });

  const conflict = await query(
    `SELECT id FROM appointments
     WHERE service_id = $1
       AND appointment_at = $2
       AND status <> 'cancelled'`,
    [input.serviceId, appointmentAt.toISOString()]
  );

  if ((conflict.rowCount ?? 0) > 0) {
    throw new AppError("That time slot is already booked", 409);
  }

  const result = await query<AppointmentRow>(
    `INSERT INTO appointments
      (user_id, service_id, customer_name, customer_email, customer_phone, appointment_at, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      input.userId,
      input.serviceId,
      input.customerName.trim(),
      input.customerEmail.toLowerCase(),
      input.customerPhone?.trim() || null,
      appointmentAt.toISOString(),
      input.notes?.trim() || null,
    ]
  );

  return getAppointmentById(result.rows[0]!.id);
}

export async function updateAppointmentStatus(input: {
  id: number;
  actorUserId: number;
  actorRole: Role;
  status: string;
}) {
  const allowed = new Set(["pending", "confirmed", "cancelled", "completed"]);
  if (!allowed.has(input.status)) {
    throw new AppError("Invalid status");
  }

  const appointment = await getAppointmentById(input.id, {
    userId: input.actorUserId,
    role: input.actorRole,
  });

  if (!isStaff(input.actorRole)) {
    if (appointment.user_id !== input.actorUserId) {
      throw new AppError("Not allowed to update this appointment", 403);
    }
    if (input.status !== "cancelled") {
      throw new AppError("Users can only cancel their own bookings", 403);
    }
  }

  const result = await query<AppointmentRow>(
    `UPDATE appointments
     SET status = $1, updated_at = NOW()
     WHERE id = $2
     RETURNING id`,
    [input.status, input.id]
  );

  return getAppointmentById(result.rows[0]!.id);
}

export async function deleteAppointment(input: {
  id: number;
  actorUserId: number;
  actorRole: Role;
}) {
  await getAppointmentById(input.id, {
    userId: input.actorUserId,
    role: input.actorRole,
  });

  await query("DELETE FROM appointments WHERE id = $1", [input.id]);
}

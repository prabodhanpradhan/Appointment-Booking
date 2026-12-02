import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import { normalizeRole } from "../../utils/roles";
import * as appointmentsService from "./appointments.service";

export async function list(req: Request, res: Response) {
  const data = await appointmentsService.listAppointments({
    userId: req.user!.id,
    role: normalizeRole(req.user!.role),
  });
  res.json({ success: true, data });
}

export async function getById(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    throw new AppError("Invalid appointment id");
  }

  const data = await appointmentsService.getAppointmentById(id, {
    userId: req.user!.id,
    role: normalizeRole(req.user!.role),
  });
  res.json({ success: true, data });
}

export async function create(req: Request, res: Response) {
  const {
    serviceId,
    customerName,
    customerEmail,
    customerPhone,
    appointmentAt,
    notes,
  } = req.body ?? {};

  if (!serviceId || !customerName || !customerEmail || !appointmentAt) {
    throw new AppError(
      "serviceId, customerName, customerEmail, and appointmentAt are required"
    );
  }

  const data = await appointmentsService.createAppointment({
    userId: req.user!.id,
    serviceId: Number(serviceId),
    customerName: String(customerName),
    customerEmail: String(customerEmail),
    customerPhone: customerPhone ? String(customerPhone) : undefined,
    appointmentAt: String(appointmentAt),
    notes: notes ? String(notes) : undefined,
  });

  res.status(201).json({ success: true, data });
}

export async function updateStatus(req: Request, res: Response) {
  const id = Number(req.params.id);
  const { status } = req.body ?? {};

  if (!Number.isInteger(id)) {
    throw new AppError("Invalid appointment id");
  }

  if (!status) {
    throw new AppError("status is required");
  }

  const data = await appointmentsService.updateAppointmentStatus({
    id,
    actorUserId: req.user!.id,
    actorRole: normalizeRole(req.user!.role),
    status: String(status),
  });

  res.json({ success: true, data });
}

export async function remove(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    throw new AppError("Invalid appointment id");
  }

  await appointmentsService.deleteAppointment({
    id,
    actorUserId: req.user!.id,
    actorRole: normalizeRole(req.user!.role),
  });
  res.json({ success: true, message: "Appointment deleted" });
}

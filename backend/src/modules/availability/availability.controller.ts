import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import * as availabilityService from "./availability.service";

export async function getDay(req: Request, res: Response) {
  const date = String(req.query.date || "");
  const serviceId = Number(req.query.serviceId);

  if (!date || !Number.isInteger(serviceId)) {
    throw new AppError("date and serviceId are required");
  }

  const data = await availabilityService.getDayAvailability({ date, serviceId });
  res.json({ success: true, data });
}

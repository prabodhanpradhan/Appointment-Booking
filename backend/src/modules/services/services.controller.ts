import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import * as servicesService from "./services.service";

export async function list(_req: Request, res: Response) {
  const data = await servicesService.listServices();
  res.json({ success: true, data });
}

export async function getById(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    throw new AppError("Invalid service id");
  }

  const data = await servicesService.getServiceById(id);
  res.json({ success: true, data });
}

export async function create(req: Request, res: Response) {
  const { name, description, durationMinutes, price } = req.body ?? {};

  if (!name) {
    throw new AppError("name is required");
  }

  const data = await servicesService.createService({
    name: String(name),
    description: description ? String(description) : undefined,
    durationMinutes: durationMinutes ? Number(durationMinutes) : undefined,
    price: price !== undefined ? Number(price) : undefined,
  });

  res.status(201).json({ success: true, data });
}

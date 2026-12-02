import { query } from "../../config/db";
import { AppError } from "../../utils/AppError";

export type ServiceRow = {
  id: number;
  name: string;
  description: string | null;
  duration_minutes: number;
  price: string;
  is_active: boolean;
  created_at: Date;
};

export async function listServices() {
  const result = await query<ServiceRow>(
    `SELECT id, name, description, duration_minutes, price, is_active, created_at
     FROM services
     WHERE is_active = TRUE
     ORDER BY id ASC`
  );
  return result.rows;
}

export async function getServiceById(id: number) {
  const result = await query<ServiceRow>(
    `SELECT id, name, description, duration_minutes, price, is_active, created_at
     FROM services
     WHERE id = $1`,
    [id]
  );

  const service = result.rows[0];
  if (!service) {
    throw new AppError("Service not found", 404);
  }

  return service;
}

export async function createService(input: {
  name: string;
  description?: string;
  durationMinutes?: number;
  price?: number;
}) {
  const result = await query<ServiceRow>(
    `INSERT INTO services (name, description, duration_minutes, price)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, description, duration_minutes, price, is_active, created_at`,
    [
      input.name.trim(),
      input.description?.trim() || null,
      input.durationMinutes ?? 30,
      input.price ?? 0,
    ]
  );

  return result.rows[0]!;
}

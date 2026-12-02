import bcrypt from "bcrypt";
import { pool } from "../config/db";
import { env } from "../config/env";
import { ensureDefaultSettings } from "../modules/settings/settings.service";
import type { Role } from "../utils/roles";

async function upsertUser(input: {
  name: string;
  email: string;
  password: string;
  role: Role;
}) {
  const email = input.email.toLowerCase();
  const existing = await pool.query<{ id: number }>(
    "SELECT id FROM users WHERE email = $1",
    [email]
  );

  const passwordHash = await bcrypt.hash(input.password, 10);

  if ((existing.rowCount ?? 0) === 0) {
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)`,
      [input.name, email, passwordHash, input.role]
    );
    return;
  }

  await pool.query(
    `UPDATE users
     SET role = $2, name = $3, password_hash = $4
     WHERE email = $1`,
    [email, input.role, input.name, passwordHash]
  );
}

export async function initDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      email VARCHAR(160) NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'user',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE users
      ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'user';

    CREATE TABLE IF NOT EXISTS services (
      id SERIAL PRIMARY KEY,
      name VARCHAR(160) NOT NULL,
      description TEXT,
      duration_minutes INTEGER NOT NULL DEFAULT 60,
      price NUMERIC(10, 2) NOT NULL DEFAULT 0,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
      customer_name VARCHAR(120) NOT NULL,
      customer_email VARCHAR(160) NOT NULL,
      customer_phone VARCHAR(40),
      appointment_at TIMESTAMPTZ NOT NULL,
      status VARCHAR(30) NOT NULL DEFAULT 'pending',
      notes TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS booking_settings (
      id SERIAL PRIMARY KEY,
      open_time VARCHAR(5) NOT NULL DEFAULT '10:00',
      close_time VARCHAR(5) NOT NULL DEFAULT '18:00',
      slot_minutes INTEGER NOT NULL DEFAULT 60,
      lunch_start VARCHAR(5) NOT NULL DEFAULT '13:00',
      lunch_end VARCHAR(5) NOT NULL DEFAULT '14:00',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_appointments_appointment_at
      ON appointments (appointment_at);

    CREATE INDEX IF NOT EXISTS idx_appointments_service_at
      ON appointments (service_id, appointment_at);
  `);

  // Migrate legacy single-admin accounts to super_admin when email matches.
  await pool.query(
    `UPDATE users
     SET role = 'super_admin'
     WHERE role = 'admin'
       AND lower(email) = lower($1)`,
    [env.superAdminEmail]
  );

  await ensureDefaultSettings();

  const existing = await pool.query(
    "SELECT COUNT(*)::int AS count FROM services"
  );
  const count = existing.rows[0]?.count ?? 0;

  if (count === 0) {
    await pool.query(`
      INSERT INTO services (name, description, duration_minutes, price)
      VALUES
        ('General Consultation', 'Initial consultation with a specialist', 60, 49.00),
        ('Follow-up Visit', 'Short follow-up appointment', 60, 29.00),
        ('Dental Cleaning', 'Professional dental cleaning session', 60, 79.00)
    `);
  }

  await upsertUser({
    name: env.superAdminName,
    email: env.superAdminEmail,
    password: env.superAdminPassword,
    role: "super_admin",
  });

  if (
    env.bookingAdminEmail.toLowerCase() !== env.superAdminEmail.toLowerCase()
  ) {
    await upsertUser({
      name: env.bookingAdminName,
      email: env.bookingAdminEmail,
      password: env.bookingAdminPassword,
      role: "admin",
    });
  }
}

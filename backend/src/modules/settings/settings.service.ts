import { query } from "../../config/db";
import { AppError } from "../../utils/AppError";
import {
  type BookingSettings,
  validateSettingsInput,
} from "../../utils/slots";

export type SettingsRow = BookingSettings & {
  id: number;
  updated_at: Date;
};

const DEFAULT_SETTINGS: BookingSettings = {
  open_time: "10:00",
  close_time: "18:00",
  slot_minutes: 60,
  lunch_start: "13:00",
  lunch_end: "14:00",
};

export async function ensureDefaultSettings() {
  const existing = await query<{ count: number }>(
    "SELECT COUNT(*)::int AS count FROM booking_settings"
  );

  if ((existing.rows[0]?.count ?? 0) === 0) {
    await query(
      `INSERT INTO booking_settings
        (open_time, close_time, slot_minutes, lunch_start, lunch_end)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        DEFAULT_SETTINGS.open_time,
        DEFAULT_SETTINGS.close_time,
        DEFAULT_SETTINGS.slot_minutes,
        DEFAULT_SETTINGS.lunch_start,
        DEFAULT_SETTINGS.lunch_end,
      ]
    );
  }
}

export async function getSettings(): Promise<SettingsRow> {
  await ensureDefaultSettings();
  const result = await query<SettingsRow>(
    `SELECT id, open_time, close_time, slot_minutes, lunch_start, lunch_end, updated_at
     FROM booking_settings
     ORDER BY id ASC
     LIMIT 1`
  );

  const row = result.rows[0];
  if (!row) {
    throw new AppError("Booking settings not found", 404);
  }

  return row;
}

export async function updateSettings(input: Partial<BookingSettings>) {
  let parsed: BookingSettings;
  try {
    parsed = validateSettingsInput(input);
  } catch (error) {
    throw new AppError(
      error instanceof Error ? error.message : "Invalid settings",
      400
    );
  }

  await ensureDefaultSettings();
  const current = await getSettings();

  const result = await query<SettingsRow>(
    `UPDATE booking_settings
     SET open_time = $1,
         close_time = $2,
         slot_minutes = $3,
         lunch_start = $4,
         lunch_end = $5,
         updated_at = NOW()
     WHERE id = $6
     RETURNING id, open_time, close_time, slot_minutes, lunch_start, lunch_end, updated_at`,
    [
      parsed.open_time,
      parsed.close_time,
      parsed.slot_minutes,
      parsed.lunch_start,
      parsed.lunch_end,
      current.id,
    ]
  );

  return result.rows[0]!;
}

import { query } from "../../config/db";
import { AppError } from "../../utils/AppError";
import {
  generateSlotsForDate,
  localDateTime,
  toDateKey,
} from "../../utils/slots";
import { getServiceById } from "../services/services.service";
import { getSettings } from "../settings/settings.service";

export type SlotAvailability = {
  time: string;
  startAt: string;
  available: boolean;
  reason: "available" | "booked" | "past";
};

export async function getDayAvailability(input: {
  date: string;
  serviceId: number;
}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    throw new AppError("date must be YYYY-MM-DD");
  }

  await getServiceById(input.serviceId);
  const settings = await getSettings();
  const slots = generateSlotsForDate(input.date, settings);
  const now = Date.now();

  const dayStart = localDateTime(input.date, "00:00");
  const nextDay = new Date(dayStart);
  nextDay.setDate(nextDay.getDate() + 1);

  const booked = await query<{ appointment_at: Date }>(
    `SELECT appointment_at
     FROM appointments
     WHERE service_id = $1
       AND status <> 'cancelled'
       AND appointment_at >= $2
       AND appointment_at < $3`,
    [input.serviceId, dayStart.toISOString(), nextDay.toISOString()]
  );

  const bookedTimes = new Set(
    booked.rows.map((row: { appointment_at: Date }) =>
      new Date(row.appointment_at).getTime()
    )
  );

  const data: SlotAvailability[] = slots.map((slot) => {
    if (slot.start.getTime() <= now) {
      return {
        time: slot.label,
        startAt: slot.iso,
        available: false,
        reason: "past",
      };
    }

    if (bookedTimes.has(slot.start.getTime())) {
      return {
        time: slot.label,
        startAt: slot.iso,
        available: false,
        reason: "booked",
      };
    }

    return {
      time: slot.label,
      startAt: slot.iso,
      available: true,
      reason: "available",
    };
  });

  return {
    date: input.date,
    serviceId: input.serviceId,
    settings: {
      open_time: settings.open_time,
      close_time: settings.close_time,
      slot_minutes: settings.slot_minutes,
      lunch_start: settings.lunch_start,
      lunch_end: settings.lunch_end,
    },
    slots: data,
  };
}

export async function assertSlotBookable(input: {
  serviceId: number;
  appointmentAt: Date;
}) {
  const settings = await getSettings();
  const date = toDateKey(input.appointmentAt);
  const availability = await getDayAvailability({
    date,
    serviceId: input.serviceId,
  });

  const match = availability.slots.find(
    (slot) => new Date(slot.startAt).getTime() === input.appointmentAt.getTime()
  );

  if (!match) {
    throw new AppError(
      "Selected time is not a valid bookable slot for current admin settings"
    );
  }

  if (!match.available) {
    throw new AppError(
      match.reason === "booked"
        ? "That time slot is already booked"
        : "That time slot is no longer available",
      409
    );
  }
}

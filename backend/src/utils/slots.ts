export type BookingSettings = {
  open_time: string;
  close_time: string;
  slot_minutes: number;
  lunch_start: string;
  lunch_end: string;
};

export type GeneratedSlot = {
  start: Date;
  label: string;
  iso: string;
};

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseTimeToMinutes(value: string): number {
  if (!TIME_RE.test(value)) {
    throw new Error(`Invalid time format: ${value}`);
  }
  const [hours, minutes] = value.split(":").map(Number);
  return hours! * 60 + minutes!;
}

export function minutesToTime(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function validateSettingsInput(input: Partial<BookingSettings>) {
  const open = String(input.open_time ?? "");
  const close = String(input.close_time ?? "");
  const lunchStart = String(input.lunch_start ?? "");
  const lunchEnd = String(input.lunch_end ?? "");
  const slotMinutes = Number(input.slot_minutes);

  if (![open, close, lunchStart, lunchEnd].every((t) => TIME_RE.test(t))) {
    throw new Error("Times must use HH:MM 24-hour format");
  }

  if (!Number.isInteger(slotMinutes) || slotMinutes < 15 || slotMinutes > 240) {
    throw new Error("slot_minutes must be an integer between 15 and 240");
  }

  const openMin = parseTimeToMinutes(open);
  const closeMin = parseTimeToMinutes(close);
  const lunchStartMin = parseTimeToMinutes(lunchStart);
  const lunchEndMin = parseTimeToMinutes(lunchEnd);

  if (closeMin <= openMin) {
    throw new Error("close_time must be after open_time");
  }

  if (lunchEndMin <= lunchStartMin) {
    throw new Error("lunch_end must be after lunch_start");
  }

  if (lunchStartMin < openMin || lunchEndMin > closeMin) {
    throw new Error("Lunch break must fall within working hours");
  }

  return {
    open_time: open,
    close_time: close,
    slot_minutes: slotMinutes,
    lunch_start: lunchStart,
    lunch_end: lunchEnd,
  } satisfies BookingSettings;
}

/** Build local wall-clock Date for YYYY-MM-DD + HH:MM */
export function localDateTime(date: string, time: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error("date must be YYYY-MM-DD");
  }
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return new Date(y!, m! - 1, d!, hh!, mm!, 0, 0);
}

export function generateSlotsForDate(
  date: string,
  settings: BookingSettings
): GeneratedSlot[] {
  const openMin = parseTimeToMinutes(settings.open_time);
  const closeMin = parseTimeToMinutes(settings.close_time);
  const lunchStart = parseTimeToMinutes(settings.lunch_start);
  const lunchEnd = parseTimeToMinutes(settings.lunch_end);
  const step = settings.slot_minutes;

  const slots: GeneratedSlot[] = [];

  for (let cursor = openMin; cursor + step <= closeMin; cursor += step) {
    const slotEnd = cursor + step;
    const overlapsLunch = cursor < lunchEnd && slotEnd > lunchStart;
    if (overlapsLunch) continue;

    const time = minutesToTime(cursor);
    const start = localDateTime(date, time);
    slots.push({
      start,
      label: time,
      iso: start.toISOString(),
    });
  }

  return slots;
}

export function isExactSlot(
  appointmentAt: Date,
  date: string,
  settings: BookingSettings
): boolean {
  return generateSlotsForDate(date, settings).some(
    (slot) => slot.start.getTime() === appointmentAt.getTime()
  );
}

export function toDateKey(value: Date): string {
  const y = value.getFullYear();
  const m = String(value.getMonth() + 1).padStart(2, "0");
  const d = String(value.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

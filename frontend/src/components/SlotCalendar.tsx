import { useEffect, useMemo, useState } from "react";
import * as api from "../api";
import type { SlotAvailability } from "../types";

type Props = {
  serviceId: string;
  selectedStartAt: string;
  onSelect: (startAt: string) => void;
};

function toDateInputValue(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDays(base: Date, amount: number) {
  const next = new Date(base);
  next.setDate(next.getDate() + amount);
  return next;
}

function formatDayLabel(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export default function SlotCalendar({
  serviceId,
  selectedStartAt,
  onSelect,
}: Props) {
  const today = useMemo(() => toDateInputValue(new Date()), []);
  const [date, setDate] = useState(today);
  const [slots, setSlots] = useState<SlotAvailability[]>([]);
  const [lunch, setLunch] = useState({ start: "13:00", end: "14:00" });
  const [hours, setHours] = useState({ open: "10:00", close: "18:00", mins: 60 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!serviceId) return;

    void (async () => {
      setLoading(true);
      setError("");
      try {
        const res = await api.getAvailability(date, Number(serviceId));
        setSlots(res.data.slots);
        setLunch({
          start: res.data.settings.lunch_start,
          end: res.data.settings.lunch_end,
        });
        setHours({
          open: res.data.settings.open_time,
          close: res.data.settings.close_time,
          mins: res.data.settings.slot_minutes,
        });

        if (
          selectedStartAt &&
          !res.data.slots.some(
            (slot) => slot.startAt === selectedStartAt && slot.available
          )
        ) {
          onSelect("");
        }
      } catch (err) {
        setSlots([]);
        setError(err instanceof Error ? err.message : "Failed to load slots");
      } finally {
        setLoading(false);
      }
    })();
  }, [date, serviceId]);

  const weekDates = useMemo(() => {
    const start = new Date(`${date}T00:00:00`);
    const weekday = start.getDay();
    const mondayOffset = weekday === 0 ? -6 : 1 - weekday;
    const monday = addDays(start, mondayOffset);
    return Array.from({ length: 7 }, (_, i) => toDateInputValue(addDays(monday, i)));
  }, [date]);

  return (
    <div className="slot-calendar">
      <div className="slot-calendar-head">
        <div>
          <strong>Pick a slot</strong>
          <p>
            {hours.open}–{hours.close} · {hours.mins} min slots · lunch{" "}
            {lunch.start}–{lunch.end}
          </p>
        </div>
        <label className="date-jump">
          Jump to date
          <input
            type="date"
            min={today}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
      </div>

      <div className="week-strip" role="tablist" aria-label="Choose day">
        {weekDates.map((day) => {
          const disabled = day < today;
          return (
            <button
              key={day}
              type="button"
              role="tab"
              aria-selected={day === date}
              className={`week-day ${day === date ? "active" : ""}`}
              disabled={disabled}
              onClick={() => setDate(day)}
            >
              <span>{formatDayLabel(day).split(",")[0]}</span>
              <strong>{day.slice(8)}</strong>
            </button>
          );
        })}
      </div>

      {error && <p className="slot-error">{error}</p>}
      {loading && <p className="slot-hint">Loading availability…</p>}

      {!loading && !error && (
        <div className="slot-grid">
          {slots.map((slot) => {
            const selected = selectedStartAt === slot.startAt;
            return (
              <button
                key={slot.startAt}
                type="button"
                className={`slot-chip ${slot.reason} ${selected ? "selected" : ""}`}
                disabled={!slot.available}
                onClick={() => onSelect(slot.startAt)}
                title={
                  slot.reason === "booked"
                    ? "Already booked"
                    : slot.reason === "past"
                      ? "Past slot"
                      : "Available"
                }
              >
                <span>{slot.time}</span>
                <em>
                  {slot.reason === "booked"
                    ? "Booked"
                    : slot.reason === "past"
                      ? "Past"
                      : "Open"}
                </em>
              </button>
            );
          })}
          {slots.length === 0 && (
            <p className="slot-hint">No slots for this day with current settings.</p>
          )}
        </div>
      )}
    </div>
  );
}

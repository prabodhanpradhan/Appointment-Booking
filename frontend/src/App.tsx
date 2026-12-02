import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import * as api from "./api";
import SlotCalendar from "./components/SlotCalendar";
import {
  isStaff,
  isSuperAdmin,
  type Appointment,
  type AuthUser,
  type BookingSettings,
  type Service,
  type View,
} from "./types";

function formatMoney(price: string) {
  const value = Number(price);
  if (Number.isNaN(value)) return `$${price}`;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function roleLabel(role: AuthUser["role"]) {
  if (role === "super_admin") return "Super Admin";
  if (role === "admin") return "Admin";
  return "User";
}

const defaultSettings: BookingSettings = {
  open_time: "10:00",
  close_time: "18:00",
  slot_minutes: 60,
  lunch_start: "13:00",
  lunch_end: "14:00",
};

export default function App() {
  const [view, setView] = useState<View>("home");
  const [token, setTokenState] = useState(
    () => localStorage.getItem("token") || ""
  );
  const [user, setUser] = useState<AuthUser | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [settingsForm, setSettingsForm] =
    useState<BookingSettings>(defaultSettings);
  const [apiReady, setApiReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(
    null
  );

  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    password: "",
  });

  const [bookingForm, setBookingForm] = useState({
    serviceId: "",
    customerName: "",
    customerEmail: "",
    customerPhone: "",
    appointmentAt: "",
    notes: "",
  });

  function clearAlerts() {
    setError("");
    setMessage("");
  }

  function go(next: View) {
    clearAlerts();
    setView(next);
  }

  function persistToken(value: string) {
    api.setToken(value || null);
    setTokenState(value);
  }

  async function loadServices() {
    const res = await api.listServices();
    setServices(res.data);
    if (!bookingForm.serviceId && res.data[0]) {
      setBookingForm((prev) => ({
        ...prev,
        serviceId: String(res.data[0]!.id),
      }));
    }
  }

  async function loadSettings() {
    const res = await api.getSettings();
    setSettingsForm({
      open_time: res.data.open_time,
      close_time: res.data.close_time,
      slot_minutes: res.data.slot_minutes,
      lunch_start: res.data.lunch_start,
      lunch_end: res.data.lunch_end,
    });
  }

  async function loadSession(activeToken: string) {
    if (!activeToken) {
      setUser(null);
      setAppointments([]);
      return;
    }

    try {
      const me = await api.getMe();
      setUser(me.data);
      setBookingForm((prev) => ({
        ...prev,
        customerName: prev.customerName || me.data.name,
        customerEmail: prev.customerEmail || me.data.email,
      }));

      const list = await api.listAppointments();
      setAppointments(list.data);

      if (isSuperAdmin(me.data.role)) {
        await loadSettings();
      }
    } catch {
      persistToken("");
      setUser(null);
      setAppointments([]);
    }
  }

  useEffect(() => {
    void (async () => {
      try {
        await api.getHealth();
        setApiReady(true);
      } catch {
        setApiReady(false);
      }

      try {
        await loadServices();
        await loadSettings();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load data");
      }
    })();
  }, []);

  useEffect(() => {
    void loadSession(token);
  }, [token]);

  async function handleAuth(e: FormEvent) {
    e.preventDefault();
    clearAlerts();
    setLoading(true);

    try {
      const res =
        authMode === "register"
          ? await api.register(authForm)
          : await api.login({
              email: authForm.email,
              password: authForm.password,
            });

      persistToken(res.data.token);
      setUser(res.data.user);
      setMessage(
        authMode === "register" ? "Welcome aboard." : "You're signed in."
      );

      if (isSuperAdmin(res.data.user.role)) go("settings");
      else if (isStaff(res.data.user.role)) go("manage");
      else go("book");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleBook(e: FormEvent) {
    e.preventDefault();
    if (!token) {
      go("auth");
      setMessage("Sign in to finish booking.");
      return;
    }

    if (!bookingForm.appointmentAt) {
      setError("Select an available calendar slot.");
      return;
    }

    clearAlerts();
    setLoading(true);

    try {
      await api.createAppointment({
        serviceId: Number(bookingForm.serviceId),
        customerName: bookingForm.customerName,
        customerEmail: bookingForm.customerEmail,
        customerPhone: bookingForm.customerPhone || undefined,
        appointmentAt: bookingForm.appointmentAt,
        notes: bookingForm.notes || undefined,
      });
      setMessage("Appointment requested. Waiting for admin confirmation.");
      setBookingForm((prev) => ({ ...prev, appointmentAt: "", notes: "" }));
      await loadSession(token);
      setView("appointments");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Booking failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleStatus(
    id: number,
    status: "confirmed" | "cancelled" | "completed"
  ) {
    clearAlerts();
    setLoading(true);
    try {
      await api.updateAppointmentStatus(id, status);
      setMessage(`Marked as ${status}.`);
      await loadSession(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: number) {
    clearAlerts();
    setLoading(true);
    try {
      await api.deleteAppointment(id);
      setMessage("Appointment removed.");
      await loadSession(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    clearAlerts();
    setLoading(true);
    try {
      const res = await api.updateSettings(settingsForm);
      setSettingsForm({
        open_time: res.data.open_time,
        close_time: res.data.close_time,
        slot_minutes: res.data.slot_minutes,
        lunch_start: res.data.lunch_start,
        lunch_end: res.data.lunch_end,
      });
      setMessage("Slot settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    persistToken("");
    setUser(null);
    setAppointments([]);
    setMessage("Signed out.");
    setView("home");
  }

  function startBooking(serviceId?: number) {
    if (serviceId) {
      setSelectedServiceId(serviceId);
      setBookingForm((prev) => ({ ...prev, serviceId: String(serviceId) }));
    }
    if (!token) {
      setAuthMode("login");
      go("auth");
      setMessage("Sign in to book a slot.");
      return;
    }
    go("book");
  }

  const selectedService =
    services.find((s) => String(s.id) === bookingForm.serviceId) ||
    services.find((s) => s.id === selectedServiceId) ||
    services[0];

  const staff = isStaff(user?.role);
  const superAdmin = isSuperAdmin(user?.role);
  const myAppointments = appointments.filter(
    (item) => !staff || item.user_id === user?.id
  );
  const managedAppointments = staff ? appointments : [];

  return (
    <div className="shell">
      <div className="atmosphere" aria-hidden="true" />

      <header className="topbar">
        <button type="button" className="brand" onClick={() => go("home")}>
          <span className="brand-mark" />
          Northline
        </button>

        <nav className="nav">
          <button
            type="button"
            className={view === "home" ? "active" : ""}
            onClick={() => go("home")}
          >
            Home
          </button>
          <button
            type="button"
            className={view === "book" ? "active" : ""}
            onClick={() => startBooking()}
          >
            Book
          </button>
          <button
            type="button"
            className={view === "appointments" ? "active" : ""}
            onClick={() => (token ? go("appointments") : go("auth"))}
          >
            My visits
          </button>
          {staff && (
            <button
              type="button"
              className={view === "manage" ? "active" : ""}
              onClick={() => go("manage")}
            >
              Manage
            </button>
          )}
          {superAdmin && (
            <button
              type="button"
              className={view === "settings" ? "active" : ""}
              onClick={() => go("settings")}
            >
              Settings
            </button>
          )}
        </nav>

        <div className="topbar-actions">
          <span
            className={`pulse ${apiReady ? "ok" : "bad"}`}
            title={apiReady ? "API online" : "API offline"}
          />
          {user ? (
            <>
              <span className="user-chip">
                {user.name} · {roleLabel(user.role)}
              </span>
              <button type="button" className="ghost" onClick={logout}>
                Sign out
              </button>
            </>
          ) : (
            <button type="button" className="ghost" onClick={() => go("auth")}>
              Sign in
            </button>
          )}
        </div>
      </header>

      {(error || message) && (
        <div className="toast-row" role="status">
          {error && <p className="toast error">{error}</p>}
          {message && <p className="toast ok">{message}</p>}
        </div>
      )}

      <main className="content">
        {view === "home" && (
          <section className="hero reveal">
            <p className="brand-hero">Northline</p>
            <h1>Book care without the back-and-forth.</h1>
            <p className="lede">
              Choose a service, pick an open calendar slot, and wait for admin
              confirmation.
            </p>
            <div className="cta-row">
              <button
                type="button"
                className="primary"
                onClick={() => startBooking()}
              >
                Book a visit
              </button>
              <button
                type="button"
                className="ghost"
                onClick={() => go(token ? "appointments" : "auth")}
              >
                {token ? "View appointments" : "Create account"}
              </button>
            </div>

            <div className="hero-visual" aria-hidden="true">
              <div className="orbit" />
              <div className="orbit-ring" />
            </div>
          </section>
        )}

        {view === "home" && (
          <section className="services reveal delay">
            <div className="section-head">
              <h2>Services</h2>
              <p>
                Hours {settingsForm.open_time}–{settingsForm.close_time} ·{" "}
                {settingsForm.slot_minutes} min slots · lunch{" "}
                {settingsForm.lunch_start}–{settingsForm.lunch_end}
              </p>
            </div>
            <ul className="service-list">
              {services.map((service, index) => (
                <li
                  key={service.id}
                  style={{ animationDelay: `${0.08 * index}s` }}
                >
                  <button
                    type="button"
                    onClick={() => startBooking(service.id)}
                  >
                    <div>
                      <strong>{service.name}</strong>
                      <span>{service.description}</span>
                    </div>
                    <div className="meta">
                      <em>{settingsForm.slot_minutes} min</em>
                      <b>{formatMoney(service.price)}</b>
                    </div>
                  </button>
                </li>
              ))}
              {services.length === 0 && (
                <li className="empty">No services yet.</li>
              )}
            </ul>
          </section>
        )}

        {view === "auth" && (
          <section className="auth-layout reveal">
            <div className="auth-copy">
              <p className="eyebrow">Account</p>
              <h2>
                {authMode === "login" ? "Welcome back" : "Join Northline"}
              </h2>
              <p>
                Users book slots. Admins accept or cancel. Super admins set
                hours.
              </p>
            </div>

            <form className="form-panel" onSubmit={handleAuth}>
              <div className="tabs">
                <button
                  type="button"
                  className={authMode === "login" ? "active" : ""}
                  onClick={() => setAuthMode("login")}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  className={authMode === "register" ? "active" : ""}
                  onClick={() => setAuthMode("register")}
                >
                  Register
                </button>
              </div>

              {authMode === "register" && (
                <label>
                  Name
                  <input
                    value={authForm.name}
                    onChange={(e) =>
                      setAuthForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    required
                    autoComplete="name"
                  />
                </label>
              )}

              <label>
                Email
                <input
                  type="email"
                  value={authForm.email}
                  onChange={(e) =>
                    setAuthForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                  required
                  autoComplete="email"
                />
              </label>

              <label>
                Password
                <input
                  type="password"
                  value={authForm.password}
                  onChange={(e) =>
                    setAuthForm((prev) => ({
                      ...prev,
                      password: e.target.value,
                    }))
                  }
                  required
                  minLength={6}
                  autoComplete={
                    authMode === "login" ? "current-password" : "new-password"
                  }
                />
              </label>

              <button type="submit" className="primary" disabled={loading}>
                {loading
                  ? "Please wait…"
                  : authMode === "login"
                    ? "Sign in"
                    : "Create account"}
              </button>
            </form>
          </section>
        )}

        {view === "book" && (
          <section className="book-layout reveal">
            <div className="book-copy">
              <p className="eyebrow">Booking</p>
              <h2>Reserve your slot</h2>
              <p>
                {selectedService
                  ? `${selectedService.name} · ${settingsForm.slot_minutes} min · ${formatMoney(selectedService.price)}`
                  : "Select a service to continue."}
              </p>
            </div>

            <form className="form-panel" onSubmit={handleBook}>
              <label>
                Service
                <select
                  value={bookingForm.serviceId}
                  onChange={(e) =>
                    setBookingForm((prev) => ({
                      ...prev,
                      serviceId: e.target.value,
                      appointmentAt: "",
                    }))
                  }
                  required
                >
                  {services.map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.name} — {formatMoney(service.price)}
                    </option>
                  ))}
                </select>
              </label>

              <div className="field-row">
                <label>
                  Name
                  <input
                    value={bookingForm.customerName}
                    onChange={(e) =>
                      setBookingForm((prev) => ({
                        ...prev,
                        customerName: e.target.value,
                      }))
                    }
                    required
                  />
                </label>
                <label>
                  Email
                  <input
                    type="email"
                    value={bookingForm.customerEmail}
                    onChange={(e) =>
                      setBookingForm((prev) => ({
                        ...prev,
                        customerEmail: e.target.value,
                      }))
                    }
                    required
                  />
                </label>
              </div>

              <label>
                Phone <span className="optional">(optional)</span>
                <input
                  value={bookingForm.customerPhone}
                  onChange={(e) =>
                    setBookingForm((prev) => ({
                      ...prev,
                      customerPhone: e.target.value,
                    }))
                  }
                />
              </label>

              {bookingForm.serviceId && (
                <SlotCalendar
                  serviceId={bookingForm.serviceId}
                  selectedStartAt={bookingForm.appointmentAt}
                  onSelect={(startAt) =>
                    setBookingForm((prev) => ({
                      ...prev,
                      appointmentAt: startAt,
                    }))
                  }
                />
              )}

              <label>
                Notes <span className="optional">(optional)</span>
                <textarea
                  value={bookingForm.notes}
                  onChange={(e) =>
                    setBookingForm((prev) => ({
                      ...prev,
                      notes: e.target.value,
                    }))
                  }
                  rows={3}
                />
              </label>

              <button
                type="submit"
                className="primary"
                disabled={
                  loading || !services.length || !bookingForm.appointmentAt
                }
              >
                {loading
                  ? "Booking…"
                  : token
                    ? "Confirm booking"
                    : "Sign in to book"}
              </button>
            </form>
          </section>
        )}

        {view === "appointments" && (
          <section className="appointments reveal">
            <div className="section-head">
              <h2>My visits</h2>
              <p>Track your bookings. You can cancel a pending visit.</p>
            </div>

            {!token && <p className="empty">Sign in to see your appointments.</p>}

            {token && myAppointments.length === 0 && (
              <div className="empty-state">
                <p>No appointments yet.</p>
                <button
                  type="button"
                  className="primary"
                  onClick={() => go("book")}
                >
                  Book your first visit
                </button>
              </div>
            )}

            <ul className="appointment-list">
              {myAppointments.map((item) => (
                <li key={item.id} className={`appt status-${item.status}`}>
                  <div>
                    <strong>{item.service_name}</strong>
                    <span>{formatWhen(item.appointment_at)}</span>
                    <span className="subtle">
                      {item.customer_name}
                      {item.notes ? ` · ${item.notes}` : ""}
                    </span>
                  </div>
                  <div className="appt-side">
                    <em className="badge">{item.status}</em>
                    <div className="appt-actions">
                      {item.status !== "cancelled" &&
                        item.status !== "completed" && (
                          <button
                            type="button"
                            className="ghost"
                            disabled={loading}
                            onClick={() => void handleStatus(item.id, "cancelled")}
                          >
                            Cancel
                          </button>
                        )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {view === "manage" && staff && (
          <section className="appointments reveal">
            <div className="section-head">
              <h2>Manage bookings</h2>
              <p>Accept, complete, or cancel customer bookings.</p>
            </div>

            {managedAppointments.length === 0 && (
              <p className="empty">No bookings yet.</p>
            )}

            <ul className="appointment-list">
              {managedAppointments.map((item) => (
                <li key={item.id} className={`appt status-${item.status}`}>
                  <div>
                    <strong>{item.service_name}</strong>
                    <span>{formatWhen(item.appointment_at)}</span>
                    <span className="subtle">
                      {item.customer_name} · {item.customer_email}
                      {item.notes ? ` · ${item.notes}` : ""}
                    </span>
                  </div>
                  <div className="appt-side">
                    <em className="badge">{item.status}</em>
                    <div className="appt-actions">
                      {item.status === "pending" && (
                        <button
                          type="button"
                          className="ghost"
                          disabled={loading}
                          onClick={() => void handleStatus(item.id, "confirmed")}
                        >
                          Accept
                        </button>
                      )}
                      {item.status !== "cancelled" &&
                        item.status !== "completed" && (
                          <button
                            type="button"
                            className="ghost"
                            disabled={loading}
                            onClick={() =>
                              void handleStatus(item.id, "cancelled")
                            }
                          >
                            Cancel
                          </button>
                        )}
                      {item.status === "confirmed" && (
                        <button
                          type="button"
                          className="ghost"
                          disabled={loading}
                          onClick={() => void handleStatus(item.id, "completed")}
                        >
                          Complete
                        </button>
                      )}
                      <button
                        type="button"
                        className="danger"
                        disabled={loading}
                        onClick={() => void handleDelete(item.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {view === "settings" && superAdmin && (
          <section className="auth-layout reveal">
            <div className="auth-copy">
              <p className="eyebrow">Super admin</p>
              <h2>Slot settings</h2>
              <p>
                Set working hours, slot length, and lunch break for the booking
                calendar.
              </p>
            </div>

            <form className="form-panel" onSubmit={handleSaveSettings}>
              <div className="field-row">
                <label>
                  Open time
                  <input
                    type="time"
                    value={settingsForm.open_time}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        open_time: e.target.value,
                      }))
                    }
                    required
                  />
                </label>
                <label>
                  Close time
                  <input
                    type="time"
                    value={settingsForm.close_time}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        close_time: e.target.value,
                      }))
                    }
                    required
                  />
                </label>
              </div>

              <label>
                Slot length (minutes)
                <input
                  type="number"
                  min={15}
                  max={240}
                  step={15}
                  value={settingsForm.slot_minutes}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      slot_minutes: Number(e.target.value),
                    }))
                  }
                  required
                />
              </label>

              <div className="field-row">
                <label>
                  Lunch start
                  <input
                    type="time"
                    value={settingsForm.lunch_start}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        lunch_start: e.target.value,
                      }))
                    }
                    required
                  />
                </label>
                <label>
                  Lunch end
                  <input
                    type="time"
                    value={settingsForm.lunch_end}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        lunch_end: e.target.value,
                      }))
                    }
                    required
                  />
                </label>
              </div>

              <p className="slot-hint">
                Default: 10:00–18:00, 60 min slots, lunch 13:00–14:00. Booked
                slots stay blocked for everyone.
              </p>

              <button type="submit" className="primary" disabled={loading}>
                {loading ? "Saving…" : "Save settings"}
              </button>
            </form>
          </section>
        )}
      </main>

      <footer className="footer">
        <span>Northline scheduling</span>
        <span>{apiReady ? "Connected" : "API offline"}</span>
      </footer>
    </div>
  );
}

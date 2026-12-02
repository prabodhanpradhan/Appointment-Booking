import cors from "cors";
import express from "express";
import { pool } from "./config/db";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import authRoutes from "./modules/auth/auth.routes";
import appointmentsRoutes from "./modules/appointments/appointments.routes";
import availabilityRoutes from "./modules/availability/availability.routes";
import servicesRoutes from "./modules/services/services.routes";
import settingsRoutes from "./modules/settings/settings.routes";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.status(200).json({
      success: true,
      message: "Appointment Booking API is running",
      database: "connected",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    res.status(500).json({
      success: false,
      message: "Appointment Booking API is running",
      database: message,
    });
  }
});

app.get("/api", (_req, res) => {
  res.json({
    success: true,
    message: "Appointment booking API",
    endpoints: {
      health: "GET /api/health",
      auth: ["POST /api/auth/register", "POST /api/auth/login", "GET /api/auth/me"],
      services: ["GET /api/services", "GET /api/services/:id", "POST /api/services"],
      settings: ["GET /api/settings", "PUT /api/settings"],
      availability: ["GET /api/availability?date=&serviceId="],
      appointments: [
        "GET /api/appointments",
        "GET /api/appointments/:id",
        "POST /api/appointments",
        "PATCH /api/appointments/:id/status",
        "DELETE /api/appointments/:id",
      ],
    },
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/services", servicesRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/availability", availabilityRoutes);
app.use("/api/appointments", appointmentsRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;

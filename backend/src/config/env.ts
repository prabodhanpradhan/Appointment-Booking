import "dotenv/config";

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  databaseUrl:
    process.env.DATABASE_URL ||
    "postgresql://appointment_user:appointment_password@postgres:5432/appointment_booking",
  jwtSecret: process.env.JWT_SECRET || "dev-appointment-secret-change-me",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  superAdminName:
    process.env.SUPER_ADMIN_NAME ||
    process.env.ADMIN_NAME ||
    "Super Admin",
  superAdminEmail:
    process.env.SUPER_ADMIN_EMAIL ||
    process.env.ADMIN_EMAIL ||
    "superadmin@northline.local",
  superAdminPassword:
    process.env.SUPER_ADMIN_PASSWORD ||
    process.env.ADMIN_PASSWORD ||
    "SuperAdmin@12345",
  bookingAdminName: process.env.BOOKING_ADMIN_NAME || "Booking Admin",
  bookingAdminEmail: process.env.BOOKING_ADMIN_EMAIL || "admin@northline.local",
  bookingAdminPassword: process.env.BOOKING_ADMIN_PASSWORD || "Admin@12345",
};

export type Role = "super_admin" | "admin" | "user";

export function normalizeRole(role: unknown): Role {
  if (role === "super_admin" || role === "admin") return role;
  return "user";
}

export function isStaff(role: Role) {
  return role === "super_admin" || role === "admin";
}

export function isSuperAdmin(role: Role) {
  return role === "super_admin";
}

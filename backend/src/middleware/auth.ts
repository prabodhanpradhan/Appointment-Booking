import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { query } from "../config/db";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";
import { isStaff, isSuperAdmin, normalizeRole, type Role } from "../utils/roles";

export type AuthUser = {
  id: number;
  email: string;
  role: Role;
};

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

async function loadRole(userId: number): Promise<Role> {
  const result = await query<{ role: string }>(
    "SELECT role FROM users WHERE id = $1",
    [userId]
  );
  if (!result.rows[0]) {
    throw new AppError("User not found", 401);
  }
  return normalizeRole(result.rows[0].role);
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return next(new AppError("Authentication required", 401));
  }

  const token = header.slice("Bearer ".length);

  try {
    const payload = jwt.verify(token, env.jwtSecret) as {
      id: number;
      email: string;
      role?: string;
    };
    const role = await loadRole(payload.id);
    req.user = {
      id: payload.id,
      email: payload.email,
      role,
    };
    return next();
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Invalid or expired token", 401));
  }
}

export async function requireStaff(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  if (!req.user) {
    return next(new AppError("Authentication required", 401));
  }

  if (!isStaff(req.user.role)) {
    return next(new AppError("Admin access required", 403));
  }

  return next();
}

export async function requireSuperAdmin(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  if (!req.user) {
    return next(new AppError("Authentication required", 401));
  }

  if (!isSuperAdmin(req.user.role)) {
    return next(new AppError("Super admin access required", 403));
  }

  return next();
}

/** @deprecated use requireStaff or requireSuperAdmin */
export const requireAdmin = requireStaff;

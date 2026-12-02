import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { query } from "../../config/db";
import { env } from "../../config/env";
import { AppError } from "../../utils/AppError";
import { normalizeRole, type Role } from "../../utils/roles";

type UserRow = {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: Role;
  created_at: Date;
};

function publicUser(user: Pick<UserRow, "id" | "name" | "email" | "role">) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: normalizeRole(user.role),
  };
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
}) {
  const existing = await query<UserRow>(
    "SELECT id FROM users WHERE email = $1",
    [input.email.toLowerCase()]
  );

  if ((existing.rowCount ?? 0) > 0) {
    throw new AppError("Email already registered", 409);
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const result = await query<UserRow>(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, 'user')
     RETURNING id, name, email, role, created_at`,
    [input.name.trim(), input.email.toLowerCase(), passwordHash]
  );

  const user = result.rows[0]!;
  return {
    user: publicUser(user),
    token: signToken(user.id, user.email, user.role),
  };
}

export async function loginUser(input: { email: string; password: string }) {
  const result = await query<UserRow>(
    "SELECT id, name, email, password_hash, role FROM users WHERE email = $1",
    [input.email.toLowerCase()]
  );

  const user = result.rows[0];
  if (!user) {
    throw new AppError("Invalid email or password", 401);
  }

  const valid = await bcrypt.compare(input.password, user.password_hash);
  if (!valid) {
    throw new AppError("Invalid email or password", 401);
  }

  return {
    user: publicUser(user),
    token: signToken(user.id, user.email, user.role),
  };
}

export async function getUserById(id: number) {
  const result = await query<{
    id: number;
    name: string;
    email: string;
    role: Role;
  }>("SELECT id, name, email, role FROM users WHERE id = $1", [id]);

  const user = result.rows[0];
  if (!user) {
    throw new AppError("User not found", 404);
  }

  return publicUser(user);
}

function signToken(id: number, email: string, role: Role) {
  return jwt.sign({ id, email, role: normalizeRole(role) }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions["expiresIn"],
  });
}

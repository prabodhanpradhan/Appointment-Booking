import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import * as authService from "./auth.service";

export async function register(req: Request, res: Response) {
  const { name, email, password } = req.body ?? {};

  if (!name || !email || !password) {
    throw new AppError("name, email, and password are required");
  }

  if (String(password).length < 6) {
    throw new AppError("Password must be at least 6 characters");
  }

  const data = await authService.registerUser({
    name: String(name),
    email: String(email),
    password: String(password),
  });

  res.status(201).json({ success: true, data });
}

export async function login(req: Request, res: Response) {
  const { email, password } = req.body ?? {};

  if (!email || !password) {
    throw new AppError("email and password are required");
  }

  const data = await authService.loginUser({
    email: String(email),
    password: String(password),
  });

  res.json({ success: true, data });
}

export async function me(req: Request, res: Response) {
  const user = await authService.getUserById(req.user!.id);
  res.json({ success: true, data: user });
}

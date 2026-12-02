import type { Request, Response } from "express";
import * as settingsService from "./settings.service";

export async function get(_req: Request, res: Response) {
  const data = await settingsService.getSettings();
  res.json({ success: true, data });
}

export async function update(req: Request, res: Response) {
  const data = await settingsService.updateSettings(req.body ?? {});
  res.json({ success: true, data });
}

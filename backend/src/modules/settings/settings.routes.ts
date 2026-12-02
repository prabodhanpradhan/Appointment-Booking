import { Router } from "express";
import { requireAuth, requireSuperAdmin } from "../../middleware/auth";
import { asyncHandler } from "../../utils/asyncHandler";
import * as settingsController from "./settings.controller";

const router = Router();

router.get("/", asyncHandler(settingsController.get));
router.put(
  "/",
  requireAuth,
  requireSuperAdmin,
  asyncHandler(settingsController.update)
);

export default router;

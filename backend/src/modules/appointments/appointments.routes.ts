import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { asyncHandler } from "../../utils/asyncHandler";
import * as appointmentsController from "./appointments.controller";

const router = Router();

router.use(requireAuth);

router.get("/", asyncHandler(appointmentsController.list));
router.get("/:id", asyncHandler(appointmentsController.getById));
router.post("/", asyncHandler(appointmentsController.create));
router.patch("/:id/status", asyncHandler(appointmentsController.updateStatus));
router.delete("/:id", asyncHandler(appointmentsController.remove));

export default router;

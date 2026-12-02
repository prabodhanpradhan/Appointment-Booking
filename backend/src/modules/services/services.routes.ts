import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import * as servicesController from "./services.controller";

const router = Router();

router.get("/", asyncHandler(servicesController.list));
router.get("/:id", asyncHandler(servicesController.getById));
router.post("/", asyncHandler(servicesController.create));

export default router;

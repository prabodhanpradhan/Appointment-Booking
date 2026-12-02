import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import * as availabilityController from "./availability.controller";

const router = Router();

router.get("/", asyncHandler(availabilityController.getDay));

export default router;

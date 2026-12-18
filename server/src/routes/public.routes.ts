import { Router } from "express";
import { PublicController } from "../controllers/public.controller.js";

const router = Router();

// Public read-only institutional overview (no PII)
router.get("/overview", PublicController.getOverview);

export default router;

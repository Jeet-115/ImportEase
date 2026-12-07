import { Router } from "express";
import {
  createCashReport,
  deleteCashReport,
  getCashReports,
} from "../controllers/cashReportController.js";
import { getHolidays } from "../controllers/holidayController.js";
import { requireActiveSubscription } from "../middleware/softwareAuthMiddleware.js";

const router = Router();

// Express 5 forwards rejected promises to the error handler, so no try/catch wrappers here.
router.get("/holidays", getHolidays);
router.get("/", getCashReports);
router.post("/", requireActiveSubscription, createCashReport);
router.delete("/:id", requireActiveSubscription, deleteCashReport);

export default router;

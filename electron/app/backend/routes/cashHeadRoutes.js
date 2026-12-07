import { Router } from "express";
import {
  createCashHead,
  deleteCashHead,
  downloadSample,
  downloadSampleCsv,
  getCashHeadById,
  getCashHeads,
  updateCashHead,
  uploadCashHeads,
  uploadMiddleware,
} from "../controllers/cashHeadController.js";
import { requireActiveSubscription } from "../middleware/softwareAuthMiddleware.js";

const router = Router();

router.get("/sample.xlsx", downloadSample);
router.get("/sample.csv", downloadSampleCsv);
router.post(
  "/upload",
  requireActiveSubscription,
  uploadMiddleware,
  uploadCashHeads,
);
router.get("/", getCashHeads);
router.get("/:id", getCashHeadById);
router.post("/", requireActiveSubscription, createCashHead);
router.put("/:id", requireActiveSubscription, updateCashHead);
router.delete("/:id", requireActiveSubscription, deleteCashHead);

export default router;

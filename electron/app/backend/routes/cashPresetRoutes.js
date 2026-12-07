import { Router } from "express";
import {
  createPreset,
  deletePreset,
  getPresets,
  updatePreset,
} from "../controllers/cashPresetController.js";
import { requireActiveSubscription } from "../middleware/softwareAuthMiddleware.js";

const router = Router();

router.get("/", getPresets);
router.post("/", requireActiveSubscription, createPreset);
router.put("/:id", requireActiveSubscription, updatePreset);
router.delete("/:id", requireActiveSubscription, deletePreset);

export default router;

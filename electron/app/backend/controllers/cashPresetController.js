import {
  create,
  deleteById,
  findByCompany,
  findById,
  updateById,
} from "../models/cashPresetModel.js";

const asyncHandler = (fn) => async (req, res, next) => {
  try {
    await fn(req, res, next);
  } catch (error) {
    console.error("CashPresetController Error:", error);
    res.status(error.statusCode || 500).json({ message: error.message || "Something went wrong" });
  }
};

const key = (value) => String(value || "").trim().toLowerCase();

// Returns { name, cashHeadIds } or an error message.
const validate = async ({ companyId, name, cashHeadIds }, selfId = null) => {
  const trimmed = String(name || "").trim();
  if (!trimmed) return { error: "Preset name is required." };
  const ids = Array.isArray(cashHeadIds)
    ? [...new Set(cashHeadIds.filter((id) => typeof id === "string" && id))]
    : [];
  if (!ids.length) return { error: "Pick at least one cash head for the preset." };
  const siblings = await findByCompany(companyId);
  if (siblings.some((p) => p._id !== selfId && key(p.name) === key(trimmed))) {
    return { error: "A preset with this name already exists for this company." };
  }
  return { name: trimmed, cashHeadIds: ids };
};

export const getPresets = asyncHandler(async (req, res) => {
  const { companyId } = req.query;
  if (!companyId) return res.status(400).json({ message: "companyId is required" });
  return res.json(await findByCompany(companyId));
});

export const createPreset = asyncHandler(async (req, res) => {
  const { companyId } = req.body;
  if (!companyId) return res.status(400).json({ message: "companyId is required" });
  const result = await validate(req.body);
  if (result.error) return res.status(400).json({ message: result.error });
  return res.status(201).json(await create({ companyId, ...result }));
});

export const updatePreset = asyncHandler(async (req, res) => {
  const existing = await findById(req.params.id);
  if (!existing) return res.status(404).json({ message: "Preset not found" });
  const result = await validate(
    {
      companyId: existing.companyId,
      name: req.body.name ?? existing.name,
      cashHeadIds: req.body.cashHeadIds ?? existing.cashHeadIds,
    },
    existing._id,
  );
  if (result.error) return res.status(400).json({ message: result.error });
  return res.json(await updateById(existing._id, result));
});

export const deletePreset = asyncHandler(async (req, res) => {
  const deleted = await deleteById(req.params.id);
  if (!deleted) return res.status(404).json({ message: "Preset not found" });
  return res.json({ message: "Preset deleted successfully" });
});

import express from "express";
import { param, query } from "express-validator";
import { ingestionAdminController } from "../../controllers/ingestionAdminController.js";
import { requireAuth } from "../../middlewares/authMiddleware.js";
import { requireAdmin } from "../../middlewares/roleMiddleware.js";
import { handleValidation } from "./validation.js";

const router = express.Router();

// Supervision de la collecte : admin seulement, garde posee route par route.
const admin = [requireAuth, requireAdmin];
const candidateId = param("id").isInt({ min: 1 }).withMessage("Identifiant invalide.");

router.get(
  "/admin/ingestion-runs",
  admin,
  query("limit").optional().isInt({ min: 1, max: 200 }).withMessage("Limite entre 1 et 200."),
  handleValidation,
  ingestionAdminController.listRuns
);

router.get("/admin/ingestion-summary", admin, ingestionAdminController.summary);

router.get(
  "/admin/match-candidates",
  admin,
  query("status")
    .optional()
    .isIn(["pending", "accepted", "rejected"])
    .withMessage("Statut parmi pending, accepted, rejected."),
  handleValidation,
  ingestionAdminController.listCandidates
);

router.post(
  "/admin/match-candidates/:id/accept",
  admin,
  candidateId,
  handleValidation,
  ingestionAdminController.accept
);

router.post(
  "/admin/match-candidates/:id/reject",
  admin,
  candidateId,
  handleValidation,
  ingestionAdminController.reject
);

export default router;

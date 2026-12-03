import express from "express";
import { param } from "express-validator";
import { outController } from "../../controllers/outController.js";
import { optionalAuth } from "../../middlewares/authMiddleware.js";
import { outLimiter } from "../../middlewares/rateLimit.js";
import { handleValidation, isPgUuid } from "./validation.js";

const router = express.Router();

// Clic vers un marchand : public, compte le clic puis redirige (302).
router.get(
  "/out/:offerId",
  outLimiter,
  isPgUuid(param("offerId")).withMessage("Identifiant d'offre invalide."),
  handleValidation,
  optionalAuth,
  outController.redirect
);

export default router;

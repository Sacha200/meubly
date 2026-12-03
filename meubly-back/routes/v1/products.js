import express from "express";
import { param, query } from "express-validator";
import { productController } from "../../controllers/productController.js";
import { handleValidation, isPgUuid } from "./validation.js";

const router = express.Router();

const SORTS = ["price_asc", "price_desc", "gap_desc", "newest"];

router.get(
  "/products",
  [
    query("q").optional().isString().isLength({ max: 100 }).withMessage("Recherche trop longue."),
    isPgUuid(query("category")).optional().withMessage("Catégorie invalide."),
    query("brand").optional().isString().isLength({ max: 60 }).withMessage("Marque trop longue."),
    query(["min_price", "max_price"]).optional().isFloat({ min: 0 }).withMessage("Prix invalide."),
    query("multi").optional().isIn(["true", "false"]).withMessage("multi vaut true ou false."),
    query("sort")
      .optional()
      .isIn(SORTS)
      .withMessage(`Tri parmi : ${SORTS.join(", ")}.`),
    query("page").optional().isInt({ min: 1 }).withMessage("La page doit être un entier positif."),
    query("page_size")
      .optional()
      .isInt({ min: 1, max: 48 })
      .withMessage("La taille de page doit être comprise entre 1 et 48."),
  ],
  handleValidation,
  productController.list
);

router.get(
  "/products/:id",
  isPgUuid(param("id")).withMessage("Identifiant de produit invalide."),
  handleValidation,
  productController.getById
);

router.get(
  "/furnitures/:id/price-history",
  isPgUuid(param("id")).withMessage("Identifiant de meuble invalide."),
  handleValidation,
  productController.priceHistory
);

export default router;

import { productService } from "../services/productService.js";

export const productController = {
  async list(req, res, next) {
    try {
      res.status(200).json(await productService.list(req.query));
    } catch (error) {
      next(error);
    }
  },

  async getById(req, res, next) {
    try {
      res.status(200).json(await productService.getById(req.params.id));
    } catch (error) {
      next(error);
    }
  },

  async priceHistory(req, res, next) {
    try {
      res.status(200).json(await productService.priceHistory(req.params.id));
    } catch (error) {
      next(error);
    }
  },
};

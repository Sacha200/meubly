import { outService } from "../services/outService.js";

export const outController = {
  async redirect(req, res, next) {
    try {
      const url = await outService.resolve(req.params.offerId, req.user?.id ?? null);
      res.set("Referrer-Policy", "no-referrer").redirect(302, url);
    } catch (error) {
      next(error);
    }
  },
};

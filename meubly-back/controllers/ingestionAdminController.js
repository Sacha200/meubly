import { ingestionAdminService } from "../services/ingestionAdminService.js";

export const ingestionAdminController = {
  async listRuns(req, res, next) {
    try {
      res.status(200).json(await ingestionAdminService.listRuns(Number(req.query.limit ?? 50)));
    } catch (error) {
      next(error);
    }
  },

  async summary(req, res, next) {
    try {
      res.status(200).json(await ingestionAdminService.summary());
    } catch (error) {
      next(error);
    }
  },

  async listCandidates(req, res, next) {
    try {
      res
        .status(200)
        .json(await ingestionAdminService.listCandidates(req.query.status ?? "pending"));
    } catch (error) {
      next(error);
    }
  },

  async accept(req, res, next) {
    try {
      await ingestionAdminService.accept(Number(req.params.id), req.user.id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  },

  async reject(req, res, next) {
    try {
      await ingestionAdminService.reject(Number(req.params.id), req.user.id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  },
};

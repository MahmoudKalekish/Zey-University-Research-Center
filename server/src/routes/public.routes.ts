import { lookupDoi } from "../services/doi.service.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { z } from "zod";
import { requestLimit } from "../middleware/request-limit.js";
import { Router } from "express";
import * as c from "../controllers/public.controller.js";
import { asyncHandler } from "../utils/http.js";
import { prisma } from "../config/db.js";
import { contactSchema } from "../validation/schemas.js";
import { globalSearch } from "../services/search.service.js";
import { askResearchAssistant } from "../services/ai.service.js";
import { chatSchema } from "../validation/schemas.js";
export const publicRouter = Router();
publicRouter.get("/identifiers/doi", authenticate, authorize("RESEARCHER", "ADMIN"), requestLimit(30,60_000), asyncHandler(async(req,res)=>{ const {doi}=z.object({doi:z.string().max(2048)}).parse(req.query); res.json(await lookupDoi(doi)); }));
publicRouter.get("/home", asyncHandler(c.home));
publicRouter.get("/areas", asyncHandler(c.areas));
publicRouter.get("/researchers", asyncHandler(c.researchers));
publicRouter.get("/researchers/:slug", asyncHandler(c.researcher));
publicRouter.get("/projects", asyncHandler(c.projects));
publicRouter.get("/projects/:slug", asyncHandler(c.project));
publicRouter.get("/publications", asyncHandler(c.publications));
publicRouter.get("/publications/:slug", asyncHandler(c.publication));
publicRouter.get("/content/:kind", asyncHandler(c.content));
publicRouter.get(
  "/search",
  asyncHandler(async (req: any, res: any) =>
    res.json(await globalSearch(String(req.query.q || ""), 10)),
  ),
);
publicRouter.post(
  "/contact",
  requestLimit(12, 60 * 60_000),
  asyncHandler(async (req: any, res: any) => {
    const data = contactSchema.parse(req.body);
    res.status(201).json(await prisma.contactMessage.create({ data }));
  }),
);
publicRouter.post(
  "/ai/ask",
  requestLimit(30, 60_000),
  asyncHandler(async (req: any, res: any) => {
    const data = chatSchema.parse(req.body);
    res.json(
      await askResearchAssistant(data.question, data.sessionId, req.user?.id),
    );
  }),
);

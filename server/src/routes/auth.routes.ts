import { requestLimit } from "../middleware/request-limit.js";
import { Router } from "express";
import { asyncHandler } from "../utils/http.js";
import { loginSchema, registerSchema } from "../validation/schemas.js";
import * as auth from "../services/auth.service.js";
import { authenticate } from "../middleware/auth.js";
import { z } from "zod";
import { prisma } from "../config/db.js";
export const authRouter = Router();
authRouter.post(
  "/login",
  requestLimit(30, 15 * 60_000),
  asyncHandler(async (req: any, res: any) =>
    res.json(
      await auth.login(
        loginSchema.parse(req.body).identifier, loginSchema.parse(req.body).password,
      ),
    ),
  ),
);
authRouter.post(
  "/register",
  requestLimit(10, 60 * 60_000),
  asyncHandler(async (req: any, res: any) =>
    res.status(201).json(await auth.register(registerSchema.parse(req.body))),
  ),
);
authRouter.post("/verify-email", requestLimit(30, 15 * 60_000), asyncHandler(async (req, res) => {
  const { token } = z.object({ token: z.string().max(128) }).parse(req.body);
  res.json(await auth.verifyEmail(token));
}));
authRouter.post("/resend-verification", requestLimit(5, 15 * 60_000), asyncHandler(async (req, res) => {
  const { email } = z.object({ email: z.string().trim().toLowerCase().email().max(254) }).parse(req.body);
  res.json(await auth.resendVerification(email));
}));
authRouter.get(
  "/me",
  authenticate,
  asyncHandler(async (req: any, res: any) =>
    res.json(
      await prisma.user.findUnique({
        where: { id: req.user.id },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          researcher: { select: { researcherNumber: true } },
        },
      }),
    ),
  ),
);

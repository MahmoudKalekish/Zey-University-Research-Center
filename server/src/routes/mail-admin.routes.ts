import { Router } from "express";
import { prisma } from "../config/db.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../utils/http.js";

export const mailAdminRouter = Router();
mailAdminRouter.use(authenticate, authorize("ADMIN"));
const safeFields = {
  id: true,
  to: true,
  subject: true,
  attempts: true,
  availableAt: true,
  sentAt: true,
  lastError: true,
  createdAt: true,
} as const;
mailAdminRouter.get(
  "/mail-queue",
  asyncHandler(async (_request, response) => {
    const messages = await prisma.mailMessage.findMany({
      select: safeFields,
      take: 100,
      orderBy: { createdAt: "desc" },
    });
    // Explicit allowlist also prevents future model fields from leaking into responses.
    response.json(
      messages.map(
        ({
          id,
          to,
          subject,
          attempts,
          availableAt,
          sentAt,
          lastError,
          createdAt,
        }) => ({
          id,
          to,
          subject,
          attempts,
          availableAt,
          sentAt,
          lastError,
          createdAt,
        }),
      ),
    );
  }),
);
mailAdminRouter.post(
  "/mail-queue/:id/retry",
  asyncHandler(async (request, response) => {
    // Worker claims clear lastError atomically. A queued/in-flight row cannot match.
    const result = await prisma.mailMessage.updateMany({
      where: {
        id: String(request.params.id),
        sentAt: null,
        attempts: { gt: 0 },
        lastError: { not: null },
      },
      data: { attempts: 0, availableAt: new Date(), lastError: null },
    });
    if (result.count !== 1)
      throw new HttpError(
        409,
        "Only failed, unsent messages can be retried. Refresh the queue to see its current status.",
      );
    response.json({ message: "Email queued for retry." });
  }),
);

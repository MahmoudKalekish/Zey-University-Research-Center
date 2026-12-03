import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { createHash, randomBytes } from "node:crypto";
import type { Prisma, Role } from "@prisma/client";
import { prisma } from "../config/db.js";
import { env } from "../config/env.js";
import { HttpError } from "../utils/http.js";
import { queueMail, queueResearcherNumber } from "./mail.service.js";

export const normalizeEmail = (email: string) => email.trim().toLowerCase();
const hashToken = (value: string) => createHash("sha256").update(value).digest("hex");
const token = (u: { id: string; email: string; role: Role }) =>
  jwt.sign({ id: u.id, email: u.email, role: u.role }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"] });
const pending = { verificationRequired: true, message: "Check your email to verify your account before signing in." };
export async function queueVerification(tx: Prisma.TransactionClient, user: { id: string; email: string }) {
  // Serialize resends for an account so only the newest link remains usable.
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
  const rawToken = randomBytes(32).toString("hex");
  const now = new Date();
  await tx.emailVerification.updateMany({ where: { userId: user.id, consumedAt: null }, data: { consumedAt: now } });
  await tx.emailVerification.create({ data: { userId: user.id, email: user.email, tokenHash: hashToken(rawToken), expiresAt: new Date(Date.now()+24*60*60_000) } });
  const link = `${env.CLIENT_URL}/verify-email?token=${rawToken}`;
  await queueMail(tx, user.email, "Verify your Zey Uni email", `Verify your email to access Zey University Research Center:\n\n${link}\n\nThis link expires in 24 hours and can be used once. If you did not request this, ignore this email. Your account cannot be used until verification.`);
}
export async function login(identifier: string, password: string) {
  const normalized = identifier.trim();
  const byNumber = /^ZURC-R-\d{6,}$/i.test(normalized);
  const profile = byNumber ? await prisma.researcher.findUnique({ where: { researcherNumber: normalized.toUpperCase() }, include: { user: { include: { researcher: true } } } }) : null;
  const user = byNumber ? (profile?.active ? profile.user : null) : await prisma.user.findUnique({ where: { email: normalizeEmail(normalized) }, include: { researcher: true } });
  if (!user || !user.active || !(await bcrypt.compare(password, user.passwordHash)))
    throw new HttpError(401, "Incorrect email, researcher ID, or password");
  if (!user.emailVerifiedAt) throw new HttpError(403, "Verify your email before signing in. You can request a new verification email below.");
  if (user.role === "RESEARCHER" && !user.researcher?.active)
    throw new HttpError(403, "An active researcher profile is required. Contact the center.");
  return { token: token(user), user: { id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName, role: user.role, researcherNumber: user.researcher?.researcherNumber } };
}
export async function register(data: { email: string; password: string; firstName: string; lastName: string }) {
  const email = normalizeEmail(data.email);
  if (await prisma.user.findUnique({ where: { email } })) throw new HttpError(409, "This email address is already in use. Sign in or request a verification email.");
  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({ data: { email, firstName: data.firstName, lastName: data.lastName, passwordHash: await bcrypt.hash(data.password, 12), role: "VISITOR" } });
    await queueVerification(tx, user);
  });
  return pending;
}
export async function resendVerification(email: string) {
  await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { email: normalizeEmail(email) } });
    if (user?.active && !user.emailVerifiedAt) await queueVerification(tx, user);
  });
  return { message: "If an unverified active account exists, a verification email has been queued." };
}
export async function verifyEmail(rawToken: string) {
  if (!/^[a-f0-9]{64}$/.test(rawToken)) throw new HttpError(400, "Invalid or expired verification link. Request a new email.");
  await prisma.$transaction(async (tx) => {
    const verification = await tx.emailVerification.findUnique({ where: { tokenHash: hashToken(rawToken) } });
    const now = new Date();
    if (!verification || verification.consumedAt || verification.expiresAt <= now) throw new HttpError(400, "Invalid or expired verification link. Request a new email.");
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${verification.userId} FOR UPDATE`;
    const verifiedAt = new Date();
    const user = await tx.user.findUnique({ where: { id: verification.userId }, include: { researcher: true } });
    if (!user?.active || user.email !== verification.email) throw new HttpError(400, "This verification link no longer matches an active account.");
    const claimed = await tx.emailVerification.updateMany({ where: { id: verification.id, consumedAt: null, expiresAt: { gt: verifiedAt } }, data: { consumedAt: verifiedAt } });
    if (!claimed.count) throw new HttpError(400, "This verification link has already been used.");
    await tx.user.update({ where: { id: user.id, email: verification.email, active: true }, data: { emailVerifiedAt: verifiedAt } });
    if(user.role === "RESEARCHER" && user.researcher?.active) await queueResearcherNumber(tx,user.email,user.researcher.researcherNumber);
  });
  return { message: "Email verified. You can now sign in." };
}

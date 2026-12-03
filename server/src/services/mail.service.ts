import nodemailer from "nodemailer";
import type { Prisma } from "@prisma/client";
import { prisma } from "../config/db.js";
import { env } from "../config/env.js";

type MailDatabase = Pick<Prisma.TransactionClient, "mailMessage">;
export async function queueMail(db: MailDatabase, to: string, subject: string, text: string) {
  return db.mailMessage.create({ data: { to, subject, text } });
}
export async function queueResearcherNumber(db: MailDatabase, to: string, researcherNumber: string) {
  await queueMail(db, to, "Your Zey Uni researcher ID", `Your researcher access has been approved.\n\nResearcher ID: ${researcherNumber}\n\nSign in at ${env.CLIENT_URL}/login using this ID or your verified email and your existing password. Keep your password private.`);
}
const transport = () => nodemailer.createTransport({
  host: env.SMTP_HOST, port: env.SMTP_PORT, secure: env.SMTP_SECURE,
  requireTLS: env.NODE_ENV === "production" && !env.SMTP_SECURE,
  ...(env.SMTP_USER && { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } }),
  connectionTimeout: 10000, socketTimeout: 15000,
});
export async function processNextMail() {
  const now = new Date();
  // A process can stop after its final claim. Expose the expired lease as a
  // recoverable failure instead of leaving it permanently in flight.
  await prisma.mailMessage.updateMany({
    where: { sentAt: null, attempts: { gte: 8 }, lastError: null, availableAt: { lte: now } },
    data: { lastError: "Delivery was interrupted. Review the email configuration and retry from the dashboard." },
  });
  const message = await prisma.mailMessage.findFirst({ where: { sentAt: null, availableAt: { lte: now }, attempts: { lt: 8 } }, orderBy: { createdAt: "asc" } });
  if (!message) return false;
  const claim = await prisma.mailMessage.updateMany({ where: { id: message.id, sentAt: null, availableAt: { lte: now }, attempts: message.attempts }, data: { lastError: null, attempts: { increment: 1 }, availableAt: new Date(Date.now()+60000) } });
  if (!claim.count) return false;
  try {
    await transport().sendMail({ from: env.SMTP_FROM, to: message.to, subject: message.subject, text: message.text });
    await prisma.mailMessage.update({ where: { id: message.id }, data: { sentAt: new Date(), lastError: null, text: "[Delivered; message body removed]" } });
  } catch {
    // Avoid persisting SMTP credentials, raw server responses or verification links in logs.
    await prisma.mailMessage.update({ where: { id: message.id }, data: { lastError: "Email delivery failed. Check SMTP configuration; retry is scheduled.", availableAt: new Date(Date.now()+Math.min(3600000, 30000 * 2 ** message.attempts)) } });
  }
  return true;
}
export function startMailWorker() {
  let working = false;
  const run = async () => {
    if (working) return;
    working = true;
    try { await processNextMail(); } catch { console.error("Mail queue unavailable; will retry."); } finally { working = false; }
  };
  const timer = setInterval(() => void run(), 3000);
  void run();
  return () => clearInterval(timer);
}

import { normalizeDoi, normalizeOrcid } from "../domain/identifiers.js";
import { z } from "zod";
const passwordSchema = z
  .string()
  .min(8, "Password must contain at least 8 characters")
  .max(72, "Password must contain at most 72 characters")
  .regex(/[A-Z]/, "At least one uppercase letter is required")
  .regex(/[0-9]/, "At least one number is required")
  .refine(value => Buffer.byteLength(value, "utf8") <= 72, "Password must contain at most 72 UTF-8 bytes");
const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);
export const loginSchema = z.object({
  identifier: z.string().trim().min(3).max(254),
  password: z.string().min(8, "Password must contain at least 8 characters"),
});
export const registerSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(2, "First name must contain at least 2 characters")
    .max(60),
  lastName: z
    .string()
    .trim()
    .min(2, "Last name must contain at least 2 characters")
    .max(60),
  email: emailSchema,
  password: passwordSchema,
});
export const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must contain at least 2 characters")
    .max(100),
  email: emailSchema,
  subject: z
    .string()
    .trim()
    .min(3, "Subject must contain at least 3 characters")
    .max(150),
  message: z
    .string()
    .trim()
    .min(10, "Message must contain at least 10 characters")
    .max(5000),
});
export const chatSchema = z.object({
  question: z.string().min(3).max(1000),
  sessionId: z.string().min(8).max(100),
});
export const documentQuestionSchema = z.object({
  question: z.string().trim().min(3).max(1000),
  sessionId: z.string().uuid(),
});
export const summaryRequestSchema = z.object({
  detailLevel: z.enum(["SHORT", "STANDARD", "DETAILED"]).default("STANDARD"),
});
export const summaryGenerationSchema = summaryRequestSchema.extend({
  refresh: z.boolean().optional(),
});
export const publicationConfirmationSchema = z.object({
  confirmed: z.literal(true),
});
export const publicationReturnSchema = z.object({
  reviewNote: z
    .string()
    .trim()
    .min(5, "A review note of at least 5 characters is required")
    .max(2000),
});
export const userSchema = z.object({
  email: emailSchema,
  firstName: z
    .string()
    .trim()
    .min(2, "First name must contain at least 2 characters"),
  lastName: z
    .string()
    .trim()
    .min(2, "Last name must contain at least 2 characters"),
  role: z.enum(["VISITOR", "RESEARCHER", "ADMIN"]),
  active: z.boolean().default(true),
  password: passwordSchema.optional(),
});
export const areaSchema = z.object({
  name: z.string().trim().min(2, "Name must contain at least 2 characters"),
  description: z
    .string()
    .trim()
    .min(10, "Description must contain at least 10 characters"),
  icon: z.string().default("FlaskConical"),
  imageUrl: z.string().url().nullable().optional(),
  objectives: z.array(z.string()).default([]),
});
export const researcherSchema = z.object({
  name: z.string().trim().min(2, "Name must contain at least 2 characters"),
  biography: z
    .string()
    .trim()
    .min(20, "Biography must contain at least 20 characters"),
  position: z
    .string()
    .trim()
    .min(2, "Position must contain at least 2 characters"),
  email: emailSchema.nullable().optional(),
  photoUrl: z.string().url().nullable().optional(),
  affiliation: z
    .string()
    .trim()
    .min(2, "Affiliation must contain at least 2 characters"),
  orcid: z.string().trim().transform(v => v ? normalizeOrcid(v) : null).nullable().optional(),
  linkedInUrl: z.string().url().nullable().optional(),
  scholarUrl: z.string().url().nullable().optional(),
  interests: z.array(z.string()).default([]),
  active: z.boolean().default(true),
  areaIds: z.array(z.string()).default([]),
});
export const projectSchema = z.object({
  title: z.string().trim().min(3, "Title must contain at least 3 characters"),
  description: z
    .string()
    .trim()
    .min(10, "Description must contain at least 10 characters"),
  abstract: z
    .string()
    .trim()
    .min(20, "Abstract must contain at least 20 characters"),
  objectives: z.array(z.string()),
  startDate: z.coerce.date(),
  endDate: z.coerce.date().nullable().optional(),
  status: z.enum(["PLANNED", "ACTIVE", "COMPLETED", "SUSPENDED"]),
  funding: z.string().nullable().optional(),
  featured: z.boolean().default(false),
  areaIds: z.array(z.string()).default([]),
  researcherIds: z.array(z.string()).default([]),
});
export const publicationSchema = z.object({
  contributorNames: z.array(z.string().trim().min(2).max(150)).max(100).optional(),
  title: z.string().trim().min(3, "Title must contain at least 3 characters"),
  abstract: z
    .string()
    .trim()
    .max(20000)
    .refine(value => value.length === 0 || value.length >= 20, "Provide at least 20 characters, or leave the unavailable abstract blank for a DOI record")
    .default(""),
  publicationDate: z.coerce.date(),
  publicationDatePrecision: z.enum(["DAY", "MONTH", "YEAR"]).default("DAY"),
  doi: z.string().trim().transform(v => v ? normalizeDoi(v) : null).nullable().optional(),
  venue: z
    .string()
    .trim()
    .min(2, "Journal or conference must contain at least 2 characters"),
  keywords: z.array(z.string().trim().min(2).max(60)).max(8).default([]),
  type: z.enum([
    "JOURNAL_ARTICLE",
    "CONFERENCE_PAPER",
    "BOOK_CHAPTER",
    "THESIS",
    "REPORT",
    "DATASET",
  ]),
  pdfUrl: z.string().url().nullable().optional(),
  externalUrl: z.string().url().nullable().optional(),
  featured: z.boolean().default(false),
  projectId: z.string().nullable().optional(),
  areaIds: z.array(z.string()).default([]),
  authorIds: z.array(z.string()).max(100).default([]),
});
export const researcherPublicationDraftSchema = publicationSchema.omit({
  authorIds: true,
  pdfUrl: true,
  featured: true,
});

export const researcherSelfSchema = researcherSchema.pick({ biography:true, position:true, affiliation:true, orcid:true, interests:true, areaIds:true, linkedInUrl:true, scholarUrl:true, photoUrl:true }).partial().strict();

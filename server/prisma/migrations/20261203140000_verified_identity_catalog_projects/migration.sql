BEGIN;
-- Fail rather than choose an owner or silently merge existing accounts/profiles.
DO $$ BEGIN
  IF EXISTS (SELECT lower(btrim(email)) FROM "User" GROUP BY lower(btrim(email)) HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'Conflicting account emails: resolve normalized duplicates before migrating';
  END IF;
  IF EXISTS (SELECT lower(btrim(email)) FROM "Researcher" GROUP BY lower(btrim(email)) HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'Conflicting researcher emails: resolve normalized duplicates before migrating';
  END IF;
END $$;
UPDATE "User" SET email=lower(btrim(email));
UPDATE "Researcher" SET email=lower(btrim(email));
ALTER TABLE "User" ADD COLUMN "emailVerifiedAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "User_email_normalized_key" ON "User" (lower(btrim(email)));
CREATE UNIQUE INDEX "Researcher_email_normalized_key" ON "Researcher" (lower(btrim(email)));
ALTER TABLE "User" ADD CONSTRAINT "User_email_canonical" CHECK (email=lower(btrim(email)));
ALTER TABLE "Researcher" ADD CONSTRAINT "Researcher_email_canonical" CHECK (email=lower(btrim(email)));
ALTER TABLE "Researcher" ALTER COLUMN email DROP NOT NULL;
CREATE SEQUENCE researcher_number_seq;
CREATE SEQUENCE project_number_seq;
ALTER TABLE "Researcher" ADD COLUMN "researcherNumber" TEXT;
UPDATE "Researcher" SET "researcherNumber"='ZURC-R-' || lpad(nextval('researcher_number_seq')::text,6,'0');
ALTER TABLE "Researcher" ALTER COLUMN "researcherNumber" SET NOT NULL, ALTER COLUMN "researcherNumber" SET DEFAULT ('ZURC-R-' || lpad(nextval('researcher_number_seq')::text,6,'0'));
CREATE UNIQUE INDEX "Researcher_researcherNumber_key" ON "Researcher" ("researcherNumber");
ALTER TABLE "Project" ADD COLUMN "projectNumber" TEXT;
UPDATE "Project" SET "projectNumber"='ZURC-P-' || lpad(nextval('project_number_seq')::text,6,'0');
ALTER TABLE "Project" ALTER COLUMN "projectNumber" SET NOT NULL, ALTER COLUMN "projectNumber" SET DEFAULT ('ZURC-P-' || lpad(nextval('project_number_seq')::text,6,'0'));
CREATE UNIQUE INDEX "Project_projectNumber_key" ON "Project" ("projectNumber");
ALTER TABLE "Project" ADD COLUMN "reviewStatus" TEXT NOT NULL DEFAULT 'APPROVED', ADD COLUMN "submitterId" TEXT, ADD COLUMN "submissionKey" TEXT, ADD COLUMN "submissionFingerprint" TEXT, ADD COLUMN "reviewNote" TEXT;
ALTER TABLE "Project" ADD CONSTRAINT "Project_reviewStatus_check" CHECK ("reviewStatus" IN ('APPROVED','PENDING','REJECTED'));
CREATE UNIQUE INDEX "Project_submissionKey_key" ON "Project"("submissionKey");
CREATE UNIQUE INDEX "Project_submitterId_submissionFingerprint_key" ON "Project"("submitterId","submissionFingerprint");
CREATE TABLE "EmailVerification" (
  id TEXT PRIMARY KEY, "userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  email TEXT NOT NULL, "tokenHash" TEXT NOT NULL UNIQUE, "expiresAt" TIMESTAMP(3) NOT NULL,
  "consumedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "EmailVerification_userId_createdAt_idx" ON "EmailVerification"("userId","createdAt");
CREATE TABLE "MailMessage" (
  id TEXT PRIMARY KEY, "to" TEXT NOT NULL, subject TEXT NOT NULL, text TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0, "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "sentAt" TIMESTAMP(3), "lastError" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "MailMessage_sentAt_availableAt_idx" ON "MailMessage"("sentAt","availableAt");
CREATE TABLE "CatalogOption" (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, value TEXT NOT NULL,
  "parentId" TEXT REFERENCES "CatalogOption"(id) ON DELETE RESTRICT,
  active BOOLEAN NOT NULL DEFAULT true, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CatalogOption_kind_check" CHECK(kind IN ('INSTITUTION','DEPARTMENT','POSITION','TOPIC')),
  UNIQUE(kind,value)
);
-- Preserve the current vocabulary as managed choices rather than destroying records.
INSERT INTO "CatalogOption"(id,kind,value)
SELECT 'institution-' || md5(value),'INSTITUTION',value FROM (
 SELECT affiliation value FROM "Researcher" WHERE length(btrim(affiliation))>1
 UNION SELECT institution FROM "ResearcherApplication" WHERE length(btrim(institution))>1
 UNION SELECT 'Zey University Research Center' UNION SELECT 'Lebanese University'
) values;
INSERT INTO "CatalogOption"(id,kind,value)
SELECT 'position-' || md5(value),'POSITION',value FROM (
 SELECT position value FROM "Researcher" WHERE length(btrim(position))>1
 UNION SELECT 'Researcher' UNION SELECT 'Professor' UNION SELECT 'Associate Professor' UNION SELECT 'Doctoral Researcher'
) values;
INSERT INTO "CatalogOption"(id,kind,value)
SELECT 'topic-' || md5(name),'TOPIC',name FROM "ResearchArea" ON CONFLICT DO NOTHING;
INSERT INTO "CatalogOption"(id,kind,value,"parentId") VALUES
('department-computing','DEPARTMENT','Computer Science and Business Computing','institution-' || md5('Lebanese University'));
COMMIT;

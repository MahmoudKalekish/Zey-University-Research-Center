BEGIN;

-- Padding must never truncate identifiers when a sequence passes six digits.
CREATE FUNCTION zurc_number(prefix TEXT, value BIGINT) RETURNS TEXT
LANGUAGE SQL IMMUTABLE STRICT AS $$
  SELECT prefix || lpad(value::text, greatest(6, length(value::text)), '0')
$$;
ALTER TABLE "Researcher" ALTER COLUMN "researcherNumber"
  SET DEFAULT zurc_number('ZURC-R-', nextval('researcher_number_seq'));
ALTER TABLE "Project" ALTER COLUMN "projectNumber"
  SET DEFAULT zurc_number('ZURC-P-', nextval('project_number_seq'));

-- Resends are serialized by an account lock in the application. Enforce the
-- single outstanding token invariant at the database boundary as well.
WITH ranked AS (
  SELECT id, row_number() OVER (PARTITION BY "userId" ORDER BY "createdAt" DESC, id DESC) AS rank
  FROM "EmailVerification" WHERE "consumedAt" IS NULL
)
UPDATE "EmailVerification" v SET "consumedAt"=CURRENT_TIMESTAMP
FROM ranked r WHERE v.id=r.id AND r.rank>1;
CREATE UNIQUE INDEX "EmailVerification_one_outstanding_per_user"
  ON "EmailVerification"("userId") WHERE "consumedAt" IS NULL;

ALTER TABLE "Researcher" ADD COLUMN "demoData" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Publication" ADD COLUMN "demoData" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Publication" ADD COLUMN "contributorNames" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Project" ADD COLUMN "demoData" BOOLEAN NOT NULL DEFAULT false;

-- Preserve existing development records, but identify the original demo
-- identities and their outputs honestly instead of presenting them as real.
UPDATE "Researcher" SET "demoData"=true WHERE email LIKE '%@zurc-demo.edu';
UPDATE "Publication" p SET "demoData"=true WHERE EXISTS (
  SELECT 1 FROM "PublicationAuthor" a JOIN "Researcher" r ON r.id=a."researcherId"
  WHERE a."publicationId"=p.id AND r."demoData"=true
);
UPDATE "Project" p SET "demoData"=true WHERE EXISTS (
  SELECT 1 FROM "ProjectResearcher" a JOIN "Researcher" r ON r.id=a."researcherId"
  WHERE a."projectId"=p.id AND r."demoData"=true
);

INSERT INTO "CatalogOption"(id,kind,value,"parentId") VALUES
('department-zey-research','DEPARTMENT','Center Research Programs','institution-' || md5('Zey University Research Center'))
ON CONFLICT DO NOTHING;

COMMIT;

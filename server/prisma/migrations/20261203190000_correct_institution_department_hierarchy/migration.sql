BEGIN;

-- The same department name can belong to different institutions. Other
-- vocabulary kinds continue to have globally unique values within their kind.
ALTER TABLE "CatalogOption" DROP CONSTRAINT IF EXISTS "CatalogOption_kind_value_key";
DROP INDEX IF EXISTS "CatalogOption_kind_value_key";
CREATE UNIQUE INDEX "CatalogOption_kind_value_parentId_key"
  ON "CatalogOption" (kind, value, "parentId");
CREATE UNIQUE INDEX "CatalogOption_non_department_value_key"
  ON "CatalogOption" (kind, value) WHERE kind <> 'DEPARTMENT';

-- Resolve the actual stored parent IDs. Earlier migrations incorrectly relied
-- on generated IDs and provided no children for the imported Zey subunits.
INSERT INTO "CatalogOption" (id, kind, value, "parentId")
SELECT 'department-' || md5(institution.id || ':' || choices.value),
       'DEPARTMENT', choices.value, institution.id
FROM (VALUES
  ('Zey University Research Center', 'Computer Science'),
  ('Zey University Research Center', 'Information Systems'),
  ('Zey University Research Center', 'Software Engineering'),
  ('Zey University Research Center', 'Data Science'),
  ('Zey University Research Center', 'Cybersecurity'),
  ('Zey University Research Center', 'Business Administration'),
  ('Zey University Research Center', 'Health Sciences'),
  ('Zey University Research Center', 'Urban Studies'),
  ('Zey University Research Center', 'Engineering'),
  ('Zey University Research Center', 'Systems Research'),
  ('Zey University Research Center', 'Bachelor of Computer Science'),
  ('Zey University Research Center', 'Master of Data Science'),
  ('Zey University Research Center', 'Doctoral Research Program'),
  ('Lebanese University', 'Computer Science'),
  ('Lebanese University', 'Business Computing'),
  ('Lebanese University', 'Management'),
  ('Lebanese University', 'Accounting and Auditing'),
  ('Lebanese University', 'Economics'),
  ('Lebanese University', 'Finance and Financial Institutions'),
  ('Lebanese University', 'Marketing')
) AS choices(institution, value)
JOIN "CatalogOption" institution
  ON institution.kind = 'INSTITUTION'
 AND institution.value = choices.institution
ON CONFLICT DO NOTHING;

-- These are historical affiliations/subunits, not separate universities.
-- Retain their rows and references, but remove them from new selections.
UPDATE "CatalogOption" SET active=false, "updatedAt"=CURRENT_TIMESTAMP
WHERE kind='INSTITUTION' AND value IN (
  'Zey University — Department of Computer Science',
  'Zey University — Doctoral School',
  'Zey University — Faculty of Health Sciences',
  'Zey University — Institute for Urban Studies',
  'Zey University — School of Engineering',
  'Zey University — Systems Laboratory'
);

COMMIT;

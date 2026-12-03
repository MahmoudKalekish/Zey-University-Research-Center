BEGIN;

-- Keep existing application history. New applications no longer require these
-- narrative fields, and the API does not accept or display them.
ALTER TABLE "ResearcherApplication"
  ALTER COLUMN proposal SET DEFAULT '',
  ALTER COLUMN experience SET DEFAULT '',
  ALTER COLUMN benefit SET DEFAULT '';

-- Starter vocabulary, editable through Admin -> Dropdown choices. Preserve
-- existing choices and administrator edits instead of overwriting them.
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
  ('Zey University Research Center', 'Bachelor of Computer Science'),
  ('Zey University Research Center', 'Master of Data Science'),
  ('Zey University Research Center', 'Doctoral Research Program'),
  ('Lebanese University', 'Business Computing'),
  ('Lebanese University', 'Management'),
  ('Lebanese University', 'Accounting and Auditing'),
  ('Lebanese University', 'Economics'),
  ('Lebanese University', 'Finance and Financial Institutions'),
  ('Lebanese University', 'Marketing')
) AS choices(institution, value)
JOIN "CatalogOption" institution
  ON institution.kind = 'INSTITUTION'
 AND institution.id = 'institution-' || md5(choices.institution)
ON CONFLICT DO NOTHING;

COMMIT;

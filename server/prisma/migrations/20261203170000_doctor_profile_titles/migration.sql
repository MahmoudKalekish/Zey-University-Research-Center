BEGIN;

-- Correct already imported profile labels without changing IDs, URLs, account
-- links, or names independently corrected by an administrator.
UPDATE "Researcher" AS researcher
SET name = 'Dr. ' || original.name, "updatedAt" = CURRENT_TIMESTAMP
FROM (VALUES
  ('verified-lu-mirna-atieh', 'Mirna Atieh'),
  ('verified-lu-nada-meskaoui', 'Nada Meskaoui'),
  ('verified-lu-ali-el-moussaoui', 'Ali El Moussaoui'),
  ('verified-lu-ali-kalakech', 'Ali Kalakech'),
  ('verified-lu-yahia-rabih', 'Yahia Rabih')
) AS original(id, name)
WHERE researcher.id = original.id AND researcher.name = original.name;

COMMIT;

BEGIN;
-- Remove only known generated identifiers from the original fictional demo seed.
UPDATE "Researcher" SET orcid=NULL WHERE email LIKE '%@zurc-demo.edu' AND orcid ~ '^0000-0002-10[0-9]{2}-70[0-9]{2}$';
UPDATE "Publication" SET doi=NULL,"externalUrl"=NULL WHERE doi LIKE '10.5555/cru.%' AND "externalUrl"='https://doi.org/10.5555/demo';
-- Normalize equivalents before creating expression indexes; collisions stop migration.
DO $$ BEGIN
 IF EXISTS (SELECT lower(regexp_replace(btrim(doi),'^(https?://(dx\.)?doi\.org/|doi:[[:space:]]*)','','i')) FROM "Publication" WHERE doi IS NOT NULL GROUP BY 1 HAVING count(*)>1) THEN
  RAISE EXCEPTION 'Conflicting canonical DOIs: resolve duplicate publications before migration';
 END IF;
 IF EXISTS (SELECT upper(regexp_replace(btrim(orcid),'^https?://orcid\.org/','','i')) FROM "Researcher" WHERE orcid IS NOT NULL GROUP BY 1 HAVING count(*)>1) THEN
  RAISE EXCEPTION 'Conflicting canonical ORCID identifiers: resolve ownership before migration';
 END IF;
END $$;
UPDATE "Publication" SET doi=nullif(lower(regexp_replace(btrim(doi),'^(https?://(dx\.)?doi\.org/|doi:[[:space:]]*)','','i')),'') WHERE doi IS NOT NULL;
UPDATE "Researcher" SET orcid=nullif(upper(regexp_replace(btrim(orcid),'^https?://orcid\.org/','','i')),'') WHERE orcid IS NOT NULL;
CREATE UNIQUE INDEX "Publication_doi_canonical_key" ON "Publication"(lower(regexp_replace(btrim(doi),'^(https?://(dx\.)?doi\.org/|doi:[[:space:]]*)','','i')));
CREATE UNIQUE INDEX "Researcher_orcid_canonical_key" ON "Researcher"(upper(regexp_replace(btrim(orcid),'^https?://orcid\.org/','','i')));
ALTER TABLE "Publication" ADD CONSTRAINT "Publication_doi_canonical" CHECK (doi IS NULL OR (doi=lower(btrim(doi)) AND doi ~ '^10\.[0-9]{4,9}/[^[:space:]]+$'));
ALTER TABLE "Researcher" ADD CONSTRAINT "Researcher_orcid_canonical" CHECK (orcid IS NULL OR orcid ~ '^[0-9]{4}-[0-9]{4}-[0-9]{4}-[0-9]{3}[0-9X]$');
ALTER TABLE "Project" ADD COLUMN "submissionPayloadHash" TEXT;
-- Linked profile identity follows the account, including after demotion.
UPDATE "Researcher" r SET email=u.email FROM "User" u WHERE r."userId"=u.id AND r.email IS DISTINCT FROM u.email;
CREATE FUNCTION zurc_sync_profile_email() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 UPDATE "Researcher" SET email=NEW.email WHERE "userId"=NEW.id AND email IS DISTINCT FROM NEW.email;
 RETURN NEW;
END $$;
CREATE TRIGGER "User_sync_profile_email" AFTER UPDATE OF email ON "User" FOR EACH ROW EXECUTE FUNCTION zurc_sync_profile_email();
CREATE FUNCTION zurc_check_profile_email() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF NEW."userId" IS NOT NULL AND NEW.email IS DISTINCT FROM (SELECT email FROM "User" WHERE id=NEW."userId") THEN
  RAISE EXCEPTION 'A linked researcher profile must use its account email' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER "Researcher_check_profile_email" BEFORE INSERT OR UPDATE OF email,"userId" ON "Researcher" FOR EACH ROW EXECUTE FUNCTION zurc_check_profile_email();
COMMIT;

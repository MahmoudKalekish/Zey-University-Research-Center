BEGIN;
ALTER TABLE "Publication" ADD COLUMN "publicationDatePrecision" TEXT NOT NULL DEFAULT 'DAY';
ALTER TABLE "Publication" ADD CONSTRAINT "Publication_date_precision_check"
  CHECK ("publicationDatePrecision" IN ('DAY', 'MONTH', 'YEAR'));
COMMIT;

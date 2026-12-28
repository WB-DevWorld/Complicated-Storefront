import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shops" ADD COLUMN "called" varchar;
  ALTER TABLE "_shops_v" ADD COLUMN "version_called" varchar;
  -- The shops that exist follow the name they have now, in the newest draft, with the short name behind it where shops of one brand share it.
  CREATE TEMPORARY TABLE "names_now" ON COMMIT DROP AS SELECT s."id", coalesce(v."version_name", s."name") AS "name", coalesce(v."version_key", s."key") AS "key", s."brand_id" FROM "shops" s LEFT JOIN "_shops_v" v ON v."parent_id" = s."id" AND v."latest";
  CREATE TEMPORARY TABLE "called_now" ON COMMIT DROP AS SELECT n."id", n."name", CASE WHEN EXISTS (SELECT 1 FROM "names_now" o WHERE o."id" <> n."id" AND o."name" = n."name" AND o."brand_id" IS NOT DISTINCT FROM n."brand_id") THEN n."name" || ' (' || n."key" || ')' ELSE n."name" END AS "called" FROM "names_now" n;
  UPDATE "shops" s SET "called" = CASE WHEN s."name" = c."name" THEN c."called" ELSE s."name" END FROM "called_now" c WHERE c."id" = s."id";
  UPDATE "_shops_v" v SET "version_called" = CASE WHEN v."version_name" = c."name" THEN c."called" ELSE v."version_name" END FROM "called_now" c WHERE c."id" = v."parent_id";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shops" DROP COLUMN "called";
  ALTER TABLE "_shops_v" DROP COLUMN "version_called";`)
}

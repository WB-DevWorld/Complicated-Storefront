import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shops" ADD COLUMN "connection_newsletter_url_env" varchar;
  ALTER TABLE "shops" ADD COLUMN "connection_newsletter_key_env" varchar;
  ALTER TABLE "shops" ADD COLUMN "connection_newsletter_list" numeric;
  ALTER TABLE "shops" ADD COLUMN "connection_newsletter_from" varchar;
  ALTER TABLE "shops" ADD COLUMN "connection_newsletter_daily_limit" numeric;
  ALTER TABLE "_shops_v" ADD COLUMN "version_connection_newsletter_url_env" varchar;
  ALTER TABLE "_shops_v" ADD COLUMN "version_connection_newsletter_key_env" varchar;
  ALTER TABLE "_shops_v" ADD COLUMN "version_connection_newsletter_list" numeric;
  ALTER TABLE "_shops_v" ADD COLUMN "version_connection_newsletter_from" varchar;
  ALTER TABLE "_shops_v" ADD COLUMN "version_connection_newsletter_daily_limit" numeric;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shops" DROP COLUMN "connection_newsletter_url_env";
  ALTER TABLE "shops" DROP COLUMN "connection_newsletter_key_env";
  ALTER TABLE "shops" DROP COLUMN "connection_newsletter_list";
  ALTER TABLE "shops" DROP COLUMN "connection_newsletter_from";
  ALTER TABLE "shops" DROP COLUMN "connection_newsletter_daily_limit";
  ALTER TABLE "_shops_v" DROP COLUMN "version_connection_newsletter_url_env";
  ALTER TABLE "_shops_v" DROP COLUMN "version_connection_newsletter_key_env";
  ALTER TABLE "_shops_v" DROP COLUMN "version_connection_newsletter_list";
  ALTER TABLE "_shops_v" DROP COLUMN "version_connection_newsletter_from";
  ALTER TABLE "_shops_v" DROP COLUMN "version_connection_newsletter_daily_limit";`)
}

import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shops" ADD COLUMN "look_theme_settings" jsonb;
  ALTER TABLE "_shops_v" ADD COLUMN "version_look_theme_settings" jsonb;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shops" DROP COLUMN "look_theme_settings";
  ALTER TABLE "_shops_v" DROP COLUMN "version_look_theme_settings";`)
}

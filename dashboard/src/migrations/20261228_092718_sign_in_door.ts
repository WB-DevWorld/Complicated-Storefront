import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shops" ADD COLUMN "connection_sign_in_door" boolean DEFAULT false;
  ALTER TABLE "_shops_v" ADD COLUMN "version_connection_sign_in_door" boolean DEFAULT false;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shops" DROP COLUMN "connection_sign_in_door";
  ALTER TABLE "_shops_v" DROP COLUMN "version_connection_sign_in_door";`)
}

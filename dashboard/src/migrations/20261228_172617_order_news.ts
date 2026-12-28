import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shops" ADD COLUMN "connection_order_emails_news" boolean DEFAULT false;
  ALTER TABLE "_shops_v" ADD COLUMN "version_connection_order_emails_news" boolean DEFAULT false;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shops" DROP COLUMN "connection_order_emails_news";
  ALTER TABLE "_shops_v" DROP COLUMN "version_connection_order_emails_news";`)
}

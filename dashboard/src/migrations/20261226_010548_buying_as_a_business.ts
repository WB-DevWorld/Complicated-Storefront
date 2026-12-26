import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shops" ADD COLUMN "selling_quote_requests" boolean DEFAULT false;
  ALTER TABLE "shops" ADD COLUMN "selling_buyer_details" boolean DEFAULT false;
  ALTER TABLE "_shops_v" ADD COLUMN "version_selling_quote_requests" boolean DEFAULT false;
  ALTER TABLE "_shops_v" ADD COLUMN "version_selling_buyer_details" boolean DEFAULT false;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shops" DROP COLUMN "selling_quote_requests";
  ALTER TABLE "shops" DROP COLUMN "selling_buyer_details";
  ALTER TABLE "_shops_v" DROP COLUMN "version_selling_quote_requests";
  ALTER TABLE "_shops_v" DROP COLUMN "version_selling_buyer_details";`)
}

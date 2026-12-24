import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "total_rows" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"shop_id" integer NOT NULL,
  	"day" varchar NOT NULL,
  	"country" varchar DEFAULT '' NOT NULL,
  	"kind" varchar NOT NULL,
  	"name" varchar NOT NULL,
  	"count" numeric NOT NULL
  );
  
  CREATE TABLE "total_batches" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"batch" varchar NOT NULL,
  	"day" varchar NOT NULL
  );
  
  ALTER TABLE "shops" ADD COLUMN "selling_measure" boolean DEFAULT false;
  ALTER TABLE "_shops_v" ADD COLUMN "version_selling_measure" boolean DEFAULT false;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "total_rows_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "total_batches_id" integer;
  ALTER TABLE "total_rows" ADD CONSTRAINT "total_rows_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "total_rows_shop_idx" ON "total_rows" USING btree ("shop_id");
  CREATE INDEX "total_rows_day_idx" ON "total_rows" USING btree ("day");
  CREATE UNIQUE INDEX "shop_day_country_kind_name_idx" ON "total_rows" USING btree ("shop_id","day","country","kind","name");
  CREATE UNIQUE INDEX "total_batches_batch_idx" ON "total_batches" USING btree ("batch");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_total_rows_fk" FOREIGN KEY ("total_rows_id") REFERENCES "public"."total_rows"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_total_batches_fk" FOREIGN KEY ("total_batches_id") REFERENCES "public"."total_batches"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_total_rows_id_idx" ON "payload_locked_documents_rels" USING btree ("total_rows_id");
  CREATE INDEX "payload_locked_documents_rels_total_batches_id_idx" ON "payload_locked_documents_rels" USING btree ("total_batches_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "total_rows" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "total_batches" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "total_rows" CASCADE;
  DROP TABLE "total_batches" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_total_rows_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_total_batches_fk";
  
  DROP INDEX "payload_locked_documents_rels_total_rows_id_idx";
  DROP INDEX "payload_locked_documents_rels_total_batches_id_idx";
  ALTER TABLE "shops" DROP COLUMN "selling_measure";
  ALTER TABLE "_shops_v" DROP COLUMN "version_selling_measure";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "total_rows_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "total_batches_id";`)
}

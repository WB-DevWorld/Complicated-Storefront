import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "referrers" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"shop_id" integer NOT NULL,
  	"code" varchar,
  	"name" varchar NOT NULL,
  	"email" varchar,
  	"until" timestamp(3) with time zone,
  	"note" varchar,
  	"changed_by_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "shops" ADD COLUMN "selling_referrals_on" boolean DEFAULT false;
  ALTER TABLE "shops" ADD COLUMN "selling_referrals_days" numeric DEFAULT 30;
  ALTER TABLE "_shops_v" ADD COLUMN "version_selling_referrals_on" boolean DEFAULT false;
  ALTER TABLE "_shops_v" ADD COLUMN "version_selling_referrals_days" numeric DEFAULT 30;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "referrers_id" integer;
  ALTER TABLE "referrers" ADD CONSTRAINT "referrers_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "referrers" ADD CONSTRAINT "referrers_changed_by_id_staff_id_fk" FOREIGN KEY ("changed_by_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "referrers_shop_idx" ON "referrers" USING btree ("shop_id");
  CREATE INDEX "referrers_changed_by_idx" ON "referrers" USING btree ("changed_by_id");
  CREATE INDEX "referrers_updated_at_idx" ON "referrers" USING btree ("updated_at");
  CREATE INDEX "referrers_created_at_idx" ON "referrers" USING btree ("created_at");
  CREATE UNIQUE INDEX "shop_code_idx" ON "referrers" USING btree ("shop_id","code");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_referrers_fk" FOREIGN KEY ("referrers_id") REFERENCES "public"."referrers"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_referrers_id_idx" ON "payload_locked_documents_rels" USING btree ("referrers_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "referrers" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "referrers" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_referrers_fk";
  
  DROP INDEX "payload_locked_documents_rels_referrers_id_idx";
  ALTER TABLE "shops" DROP COLUMN "selling_referrals_on";
  ALTER TABLE "shops" DROP COLUMN "selling_referrals_days";
  ALTER TABLE "_shops_v" DROP COLUMN "version_selling_referrals_on";
  ALTER TABLE "_shops_v" DROP COLUMN "version_selling_referrals_days";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "referrers_id";`)
}

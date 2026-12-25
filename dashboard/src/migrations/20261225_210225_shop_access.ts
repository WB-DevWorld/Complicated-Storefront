import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "shop_access" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"shop_id" integer NOT NULL,
  	"found" boolean DEFAULT false,
  	"shows_others" boolean DEFAULT false,
  	"shared_sign_in" boolean DEFAULT false,
  	"visitors_join" boolean DEFAULT true,
  	"visitors_buy" boolean DEFAULT true,
  	"visitors_review" boolean DEFAULT true,
  	"visitors_trade" boolean DEFAULT true,
  	"changed_by_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "shop_access_id" integer;
  ALTER TABLE "shop_access" ADD CONSTRAINT "shop_access_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "shop_access" ADD CONSTRAINT "shop_access_changed_by_id_staff_id_fk" FOREIGN KEY ("changed_by_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "shop_access_shop_idx" ON "shop_access" USING btree ("shop_id");
  CREATE INDEX "shop_access_changed_by_idx" ON "shop_access" USING btree ("changed_by_id");
  CREATE INDEX "shop_access_updated_at_idx" ON "shop_access" USING btree ("updated_at");
  CREATE INDEX "shop_access_created_at_idx" ON "shop_access" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_shop_access_fk" FOREIGN KEY ("shop_access_id") REFERENCES "public"."shop_access"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_shop_access_id_idx" ON "payload_locked_documents_rels" USING btree ("shop_access_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shop_access" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "shop_access" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_shop_access_fk";
  
  DROP INDEX "payload_locked_documents_rels_shop_access_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "shop_access_id";`)
}

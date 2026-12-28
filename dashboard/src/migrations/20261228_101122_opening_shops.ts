import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "brands_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"staff_id" integer
  );
  
  ALTER TABLE "brands" ADD COLUMN "opens" boolean DEFAULT false;
  ALTER TABLE "brands" ADD COLUMN "country" varchar;
  ALTER TABLE "invitations" ADD COLUMN "brand_id" integer;
  ALTER TABLE "brands_rels" ADD CONSTRAINT "brands_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "brands_rels" ADD CONSTRAINT "brands_rels_staff_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "brands_rels_order_idx" ON "brands_rels" USING btree ("order");
  CREATE INDEX "brands_rels_parent_idx" ON "brands_rels" USING btree ("parent_id");
  CREATE INDEX "brands_rels_path_idx" ON "brands_rels" USING btree ("path");
  CREATE INDEX "brands_rels_staff_id_idx" ON "brands_rels" USING btree ("staff_id");
  ALTER TABLE "invitations" ADD CONSTRAINT "invitations_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "invitations_brand_idx" ON "invitations" USING btree ("brand_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "brands_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "brands_rels" CASCADE;
  ALTER TABLE "invitations" DROP CONSTRAINT "invitations_brand_id_brands_id_fk";
  
  DROP INDEX "invitations_brand_idx";
  ALTER TABLE "brands" DROP COLUMN "opens";
  ALTER TABLE "brands" DROP COLUMN "country";
  ALTER TABLE "invitations" DROP COLUMN "brand_id";`)
}

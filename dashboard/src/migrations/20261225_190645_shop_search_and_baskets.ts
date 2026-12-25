import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "shops_content_synonyms" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"words" varchar
  );
  
  CREATE TABLE "_shops_v_version_content_synonyms" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"words" varchar,
  	"_uuid" varchar
  );
  
  ALTER TABLE "shops" ADD COLUMN "selling_share_basket" boolean DEFAULT false;
  ALTER TABLE "shops" ADD COLUMN "selling_buy_again" boolean DEFAULT false;
  ALTER TABLE "shops" ADD COLUMN "selling_return_requests" boolean DEFAULT false;
  ALTER TABLE "_shops_v" ADD COLUMN "version_selling_share_basket" boolean DEFAULT false;
  ALTER TABLE "_shops_v" ADD COLUMN "version_selling_buy_again" boolean DEFAULT false;
  ALTER TABLE "_shops_v" ADD COLUMN "version_selling_return_requests" boolean DEFAULT false;
  ALTER TABLE "shops_content_synonyms" ADD CONSTRAINT "shops_content_synonyms_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_content_synonyms" ADD CONSTRAINT "_shops_v_version_content_synonyms_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "shops_content_synonyms_order_idx" ON "shops_content_synonyms" USING btree ("_order");
  CREATE INDEX "shops_content_synonyms_parent_id_idx" ON "shops_content_synonyms" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_version_content_synonyms_order_idx" ON "_shops_v_version_content_synonyms" USING btree ("_order");
  CREATE INDEX "_shops_v_version_content_synonyms_parent_id_idx" ON "_shops_v_version_content_synonyms" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "shops_content_synonyms" CASCADE;
  DROP TABLE "_shops_v_version_content_synonyms" CASCADE;
  ALTER TABLE "shops" DROP COLUMN "selling_share_basket";
  ALTER TABLE "shops" DROP COLUMN "selling_buy_again";
  ALTER TABLE "shops" DROP COLUMN "selling_return_requests";
  ALTER TABLE "_shops_v" DROP COLUMN "version_selling_share_basket";
  ALTER TABLE "_shops_v" DROP COLUMN "version_selling_buy_again";
  ALTER TABLE "_shops_v" DROP COLUMN "version_selling_return_requests";`)
}

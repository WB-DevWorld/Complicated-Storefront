import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_shops_blocks_promises_promises_icon" AS ENUM('delivery', 'payment', 'returns', 'quality', 'help', 'place', 'bulk', 'brands');
  CREATE TYPE "public"."enum__shops_v_blocks_promises_promises_icon" AS ENUM('delivery', 'payment', 'returns', 'quality', 'help', 'place', 'bulk', 'brands');
  CREATE TABLE "shops_blocks_promises_promises" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"icon" "enum_shops_blocks_promises_promises_icon",
  	"to" varchar
  );
  
  CREATE TABLE "shops_blocks_promises_promises_locales" (
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "shops_blocks_promises" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "_shops_v_blocks_promises_promises" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"icon" "enum__shops_v_blocks_promises_promises_icon",
  	"to" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_shops_v_blocks_promises_promises_locales" (
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_shops_v_blocks_promises" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  ALTER TABLE "shops_blocks_promises_promises" ADD CONSTRAINT "shops_blocks_promises_promises_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops_blocks_promises"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_blocks_promises_promises_locales" ADD CONSTRAINT "shops_blocks_promises_promises_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops_blocks_promises_promises"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_blocks_promises" ADD CONSTRAINT "shops_blocks_promises_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_promises_promises" ADD CONSTRAINT "_shops_v_blocks_promises_promises_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v_blocks_promises"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_promises_promises_locales" ADD CONSTRAINT "_shops_v_blocks_promises_promises_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v_blocks_promises_promises"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_promises" ADD CONSTRAINT "_shops_v_blocks_promises_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "shops_blocks_promises_promises_order_idx" ON "shops_blocks_promises_promises" USING btree ("_order");
  CREATE INDEX "shops_blocks_promises_promises_parent_id_idx" ON "shops_blocks_promises_promises" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "shops_blocks_promises_promises_locales_locale_parent_id_uniq" ON "shops_blocks_promises_promises_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "shops_blocks_promises_promises_locales_parent_id_idx" ON "shops_blocks_promises_promises_locales" USING btree ("_parent_id");
  CREATE INDEX "shops_blocks_promises_order_idx" ON "shops_blocks_promises" USING btree ("_order");
  CREATE INDEX "shops_blocks_promises_parent_id_idx" ON "shops_blocks_promises" USING btree ("_parent_id");
  CREATE INDEX "shops_blocks_promises_path_idx" ON "shops_blocks_promises" USING btree ("_path");
  CREATE INDEX "_shops_v_blocks_promises_promises_order_idx" ON "_shops_v_blocks_promises_promises" USING btree ("_order");
  CREATE INDEX "_shops_v_blocks_promises_promises_parent_id_idx" ON "_shops_v_blocks_promises_promises" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_shops_v_blocks_promises_promises_locales_locale_parent_id_u" ON "_shops_v_blocks_promises_promises_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_shops_v_blocks_promises_promises_locales_parent_id_idx" ON "_shops_v_blocks_promises_promises_locales" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_blocks_promises_order_idx" ON "_shops_v_blocks_promises" USING btree ("_order");
  CREATE INDEX "_shops_v_blocks_promises_parent_id_idx" ON "_shops_v_blocks_promises" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_blocks_promises_path_idx" ON "_shops_v_blocks_promises" USING btree ("_path");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "shops_blocks_promises_promises" CASCADE;
  DROP TABLE "shops_blocks_promises_promises_locales" CASCADE;
  DROP TABLE "shops_blocks_promises" CASCADE;
  DROP TABLE "_shops_v_blocks_promises_promises" CASCADE;
  DROP TABLE "_shops_v_blocks_promises_promises_locales" CASCADE;
  DROP TABLE "_shops_v_blocks_promises" CASCADE;
  DROP TYPE "public"."enum_shops_blocks_promises_promises_icon";
  DROP TYPE "public"."enum__shops_v_blocks_promises_promises_icon";`)
}

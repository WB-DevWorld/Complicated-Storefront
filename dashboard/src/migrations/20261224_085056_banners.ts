import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "shops_blocks_banners_banners" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"picture_id" integer,
  	"to" varchar
  );
  
  CREATE TABLE "shops_blocks_banners_banners_locales" (
  	"title" varchar,
  	"text" varchar,
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "shops_blocks_banners" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "_shops_v_blocks_banners_banners" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"picture_id" integer,
  	"to" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_shops_v_blocks_banners_banners_locales" (
  	"title" varchar,
  	"text" varchar,
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_shops_v_blocks_banners" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  ALTER TABLE "shops_blocks_banners_banners" ADD CONSTRAINT "shops_blocks_banners_banners_picture_id_pictures_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."pictures"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "shops_blocks_banners_banners" ADD CONSTRAINT "shops_blocks_banners_banners_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops_blocks_banners"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_blocks_banners_banners_locales" ADD CONSTRAINT "shops_blocks_banners_banners_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops_blocks_banners_banners"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_blocks_banners" ADD CONSTRAINT "shops_blocks_banners_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_banners_banners" ADD CONSTRAINT "_shops_v_blocks_banners_banners_picture_id_pictures_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."pictures"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_banners_banners" ADD CONSTRAINT "_shops_v_blocks_banners_banners_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v_blocks_banners"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_banners_banners_locales" ADD CONSTRAINT "_shops_v_blocks_banners_banners_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v_blocks_banners_banners"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_banners" ADD CONSTRAINT "_shops_v_blocks_banners_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "shops_blocks_banners_banners_order_idx" ON "shops_blocks_banners_banners" USING btree ("_order");
  CREATE INDEX "shops_blocks_banners_banners_parent_id_idx" ON "shops_blocks_banners_banners" USING btree ("_parent_id");
  CREATE INDEX "shops_blocks_banners_banners_picture_idx" ON "shops_blocks_banners_banners" USING btree ("picture_id");
  CREATE UNIQUE INDEX "shops_blocks_banners_banners_locales_locale_parent_id_unique" ON "shops_blocks_banners_banners_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "shops_blocks_banners_banners_locales_parent_id_idx" ON "shops_blocks_banners_banners_locales" USING btree ("_parent_id");
  CREATE INDEX "shops_blocks_banners_order_idx" ON "shops_blocks_banners" USING btree ("_order");
  CREATE INDEX "shops_blocks_banners_parent_id_idx" ON "shops_blocks_banners" USING btree ("_parent_id");
  CREATE INDEX "shops_blocks_banners_path_idx" ON "shops_blocks_banners" USING btree ("_path");
  CREATE INDEX "_shops_v_blocks_banners_banners_order_idx" ON "_shops_v_blocks_banners_banners" USING btree ("_order");
  CREATE INDEX "_shops_v_blocks_banners_banners_parent_id_idx" ON "_shops_v_blocks_banners_banners" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_blocks_banners_banners_picture_idx" ON "_shops_v_blocks_banners_banners" USING btree ("picture_id");
  CREATE UNIQUE INDEX "_shops_v_blocks_banners_banners_locales_locale_parent_id_uni" ON "_shops_v_blocks_banners_banners_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_shops_v_blocks_banners_banners_locales_parent_id_idx" ON "_shops_v_blocks_banners_banners_locales" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_blocks_banners_order_idx" ON "_shops_v_blocks_banners" USING btree ("_order");
  CREATE INDEX "_shops_v_blocks_banners_parent_id_idx" ON "_shops_v_blocks_banners" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_blocks_banners_path_idx" ON "_shops_v_blocks_banners" USING btree ("_path");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "shops_blocks_banners_banners" CASCADE;
  DROP TABLE "shops_blocks_banners_banners_locales" CASCADE;
  DROP TABLE "shops_blocks_banners" CASCADE;
  DROP TABLE "_shops_v_blocks_banners_banners" CASCADE;
  DROP TABLE "_shops_v_blocks_banners_banners_locales" CASCADE;
  DROP TABLE "_shops_v_blocks_banners" CASCADE;`)
}

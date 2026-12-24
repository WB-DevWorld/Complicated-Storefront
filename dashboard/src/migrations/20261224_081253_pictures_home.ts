import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "shops_blocks_banner" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"picture_id" integer,
  	"to" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "shops_blocks_banner_locales" (
  	"title" varchar,
  	"text" varchar,
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "shops_blocks_words" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "shops_blocks_words_locales" (
  	"title" varchar,
  	"body" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "shops_blocks_categories" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "shops_blocks_newest" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "shops_blocks_shelves" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "shops_blocks_category" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"handle" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "shops_blocks_category_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "shops_blocks_collection" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"handle" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "shops_blocks_collection_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_shops_v_blocks_banner" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"picture_id" integer,
  	"to" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_shops_v_blocks_banner_locales" (
  	"title" varchar,
  	"text" varchar,
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_shops_v_blocks_words" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_shops_v_blocks_words_locales" (
  	"title" varchar,
  	"body" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_shops_v_blocks_categories" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_shops_v_blocks_newest" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_shops_v_blocks_shelves" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_shops_v_blocks_category" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"handle" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_shops_v_blocks_category_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_shops_v_blocks_collection" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"handle" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_shops_v_blocks_collection_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "pictures" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"shop_id" integer NOT NULL,
  	"hash" varchar,
  	"slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric
  );
  
  CREATE TABLE "pictures_locales" (
  	"title" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "picture_files" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"hash" varchar NOT NULL,
  	"data" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "shops" ADD COLUMN "look_logo_id" integer;
  ALTER TABLE "shops" ADD COLUMN "look_icon_id" integer;
  ALTER TABLE "_shops_v" ADD COLUMN "version_look_logo_id" integer;
  ALTER TABLE "_shops_v" ADD COLUMN "version_look_icon_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "pictures_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "picture_files_id" integer;
  ALTER TABLE "shops_blocks_banner" ADD CONSTRAINT "shops_blocks_banner_picture_id_pictures_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."pictures"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "shops_blocks_banner" ADD CONSTRAINT "shops_blocks_banner_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_blocks_banner_locales" ADD CONSTRAINT "shops_blocks_banner_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops_blocks_banner"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_blocks_words" ADD CONSTRAINT "shops_blocks_words_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_blocks_words_locales" ADD CONSTRAINT "shops_blocks_words_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops_blocks_words"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_blocks_categories" ADD CONSTRAINT "shops_blocks_categories_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_blocks_newest" ADD CONSTRAINT "shops_blocks_newest_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_blocks_shelves" ADD CONSTRAINT "shops_blocks_shelves_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_blocks_category" ADD CONSTRAINT "shops_blocks_category_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_blocks_category_locales" ADD CONSTRAINT "shops_blocks_category_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops_blocks_category"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_blocks_collection" ADD CONSTRAINT "shops_blocks_collection_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_blocks_collection_locales" ADD CONSTRAINT "shops_blocks_collection_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops_blocks_collection"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_banner" ADD CONSTRAINT "_shops_v_blocks_banner_picture_id_pictures_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."pictures"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_banner" ADD CONSTRAINT "_shops_v_blocks_banner_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_banner_locales" ADD CONSTRAINT "_shops_v_blocks_banner_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v_blocks_banner"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_words" ADD CONSTRAINT "_shops_v_blocks_words_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_words_locales" ADD CONSTRAINT "_shops_v_blocks_words_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v_blocks_words"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_categories" ADD CONSTRAINT "_shops_v_blocks_categories_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_newest" ADD CONSTRAINT "_shops_v_blocks_newest_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_shelves" ADD CONSTRAINT "_shops_v_blocks_shelves_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_category" ADD CONSTRAINT "_shops_v_blocks_category_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_category_locales" ADD CONSTRAINT "_shops_v_blocks_category_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v_blocks_category"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_collection" ADD CONSTRAINT "_shops_v_blocks_collection_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_collection_locales" ADD CONSTRAINT "_shops_v_blocks_collection_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v_blocks_collection"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pictures" ADD CONSTRAINT "pictures_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pictures_locales" ADD CONSTRAINT "pictures_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pictures"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "shops_blocks_banner_order_idx" ON "shops_blocks_banner" USING btree ("_order");
  CREATE INDEX "shops_blocks_banner_parent_id_idx" ON "shops_blocks_banner" USING btree ("_parent_id");
  CREATE INDEX "shops_blocks_banner_path_idx" ON "shops_blocks_banner" USING btree ("_path");
  CREATE INDEX "shops_blocks_banner_picture_idx" ON "shops_blocks_banner" USING btree ("picture_id");
  CREATE UNIQUE INDEX "shops_blocks_banner_locales_locale_parent_id_unique" ON "shops_blocks_banner_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "shops_blocks_banner_locales_parent_id_idx" ON "shops_blocks_banner_locales" USING btree ("_parent_id");
  CREATE INDEX "shops_blocks_words_order_idx" ON "shops_blocks_words" USING btree ("_order");
  CREATE INDEX "shops_blocks_words_parent_id_idx" ON "shops_blocks_words" USING btree ("_parent_id");
  CREATE INDEX "shops_blocks_words_path_idx" ON "shops_blocks_words" USING btree ("_path");
  CREATE UNIQUE INDEX "shops_blocks_words_locales_locale_parent_id_unique" ON "shops_blocks_words_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "shops_blocks_words_locales_parent_id_idx" ON "shops_blocks_words_locales" USING btree ("_parent_id");
  CREATE INDEX "shops_blocks_categories_order_idx" ON "shops_blocks_categories" USING btree ("_order");
  CREATE INDEX "shops_blocks_categories_parent_id_idx" ON "shops_blocks_categories" USING btree ("_parent_id");
  CREATE INDEX "shops_blocks_categories_path_idx" ON "shops_blocks_categories" USING btree ("_path");
  CREATE INDEX "shops_blocks_newest_order_idx" ON "shops_blocks_newest" USING btree ("_order");
  CREATE INDEX "shops_blocks_newest_parent_id_idx" ON "shops_blocks_newest" USING btree ("_parent_id");
  CREATE INDEX "shops_blocks_newest_path_idx" ON "shops_blocks_newest" USING btree ("_path");
  CREATE INDEX "shops_blocks_shelves_order_idx" ON "shops_blocks_shelves" USING btree ("_order");
  CREATE INDEX "shops_blocks_shelves_parent_id_idx" ON "shops_blocks_shelves" USING btree ("_parent_id");
  CREATE INDEX "shops_blocks_shelves_path_idx" ON "shops_blocks_shelves" USING btree ("_path");
  CREATE INDEX "shops_blocks_category_order_idx" ON "shops_blocks_category" USING btree ("_order");
  CREATE INDEX "shops_blocks_category_parent_id_idx" ON "shops_blocks_category" USING btree ("_parent_id");
  CREATE INDEX "shops_blocks_category_path_idx" ON "shops_blocks_category" USING btree ("_path");
  CREATE UNIQUE INDEX "shops_blocks_category_locales_locale_parent_id_unique" ON "shops_blocks_category_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "shops_blocks_category_locales_parent_id_idx" ON "shops_blocks_category_locales" USING btree ("_parent_id");
  CREATE INDEX "shops_blocks_collection_order_idx" ON "shops_blocks_collection" USING btree ("_order");
  CREATE INDEX "shops_blocks_collection_parent_id_idx" ON "shops_blocks_collection" USING btree ("_parent_id");
  CREATE INDEX "shops_blocks_collection_path_idx" ON "shops_blocks_collection" USING btree ("_path");
  CREATE UNIQUE INDEX "shops_blocks_collection_locales_locale_parent_id_unique" ON "shops_blocks_collection_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "shops_blocks_collection_locales_parent_id_idx" ON "shops_blocks_collection_locales" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_blocks_banner_order_idx" ON "_shops_v_blocks_banner" USING btree ("_order");
  CREATE INDEX "_shops_v_blocks_banner_parent_id_idx" ON "_shops_v_blocks_banner" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_blocks_banner_path_idx" ON "_shops_v_blocks_banner" USING btree ("_path");
  CREATE INDEX "_shops_v_blocks_banner_picture_idx" ON "_shops_v_blocks_banner" USING btree ("picture_id");
  CREATE UNIQUE INDEX "_shops_v_blocks_banner_locales_locale_parent_id_unique" ON "_shops_v_blocks_banner_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_shops_v_blocks_banner_locales_parent_id_idx" ON "_shops_v_blocks_banner_locales" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_blocks_words_order_idx" ON "_shops_v_blocks_words" USING btree ("_order");
  CREATE INDEX "_shops_v_blocks_words_parent_id_idx" ON "_shops_v_blocks_words" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_blocks_words_path_idx" ON "_shops_v_blocks_words" USING btree ("_path");
  CREATE UNIQUE INDEX "_shops_v_blocks_words_locales_locale_parent_id_unique" ON "_shops_v_blocks_words_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_shops_v_blocks_words_locales_parent_id_idx" ON "_shops_v_blocks_words_locales" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_blocks_categories_order_idx" ON "_shops_v_blocks_categories" USING btree ("_order");
  CREATE INDEX "_shops_v_blocks_categories_parent_id_idx" ON "_shops_v_blocks_categories" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_blocks_categories_path_idx" ON "_shops_v_blocks_categories" USING btree ("_path");
  CREATE INDEX "_shops_v_blocks_newest_order_idx" ON "_shops_v_blocks_newest" USING btree ("_order");
  CREATE INDEX "_shops_v_blocks_newest_parent_id_idx" ON "_shops_v_blocks_newest" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_blocks_newest_path_idx" ON "_shops_v_blocks_newest" USING btree ("_path");
  CREATE INDEX "_shops_v_blocks_shelves_order_idx" ON "_shops_v_blocks_shelves" USING btree ("_order");
  CREATE INDEX "_shops_v_blocks_shelves_parent_id_idx" ON "_shops_v_blocks_shelves" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_blocks_shelves_path_idx" ON "_shops_v_blocks_shelves" USING btree ("_path");
  CREATE INDEX "_shops_v_blocks_category_order_idx" ON "_shops_v_blocks_category" USING btree ("_order");
  CREATE INDEX "_shops_v_blocks_category_parent_id_idx" ON "_shops_v_blocks_category" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_blocks_category_path_idx" ON "_shops_v_blocks_category" USING btree ("_path");
  CREATE UNIQUE INDEX "_shops_v_blocks_category_locales_locale_parent_id_unique" ON "_shops_v_blocks_category_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_shops_v_blocks_category_locales_parent_id_idx" ON "_shops_v_blocks_category_locales" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_blocks_collection_order_idx" ON "_shops_v_blocks_collection" USING btree ("_order");
  CREATE INDEX "_shops_v_blocks_collection_parent_id_idx" ON "_shops_v_blocks_collection" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_blocks_collection_path_idx" ON "_shops_v_blocks_collection" USING btree ("_path");
  CREATE UNIQUE INDEX "_shops_v_blocks_collection_locales_locale_parent_id_unique" ON "_shops_v_blocks_collection_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_shops_v_blocks_collection_locales_parent_id_idx" ON "_shops_v_blocks_collection_locales" USING btree ("_parent_id");
  CREATE INDEX "pictures_shop_idx" ON "pictures" USING btree ("shop_id");
  CREATE INDEX "pictures_hash_idx" ON "pictures" USING btree ("hash");
  CREATE INDEX "pictures_updated_at_idx" ON "pictures" USING btree ("updated_at");
  CREATE INDEX "pictures_created_at_idx" ON "pictures" USING btree ("created_at");
  CREATE UNIQUE INDEX "pictures_filename_idx" ON "pictures" USING btree ("filename");
  CREATE UNIQUE INDEX "pictures_locales_locale_parent_id_unique" ON "pictures_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pictures_locales_parent_id_idx" ON "pictures_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "picture_files_hash_idx" ON "picture_files" USING btree ("hash");
  CREATE INDEX "picture_files_updated_at_idx" ON "picture_files" USING btree ("updated_at");
  CREATE INDEX "picture_files_created_at_idx" ON "picture_files" USING btree ("created_at");
  ALTER TABLE "shops" ADD CONSTRAINT "shops_look_logo_id_pictures_id_fk" FOREIGN KEY ("look_logo_id") REFERENCES "public"."pictures"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "shops" ADD CONSTRAINT "shops_look_icon_id_pictures_id_fk" FOREIGN KEY ("look_icon_id") REFERENCES "public"."pictures"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_shops_v" ADD CONSTRAINT "_shops_v_version_look_logo_id_pictures_id_fk" FOREIGN KEY ("version_look_logo_id") REFERENCES "public"."pictures"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_shops_v" ADD CONSTRAINT "_shops_v_version_look_icon_id_pictures_id_fk" FOREIGN KEY ("version_look_icon_id") REFERENCES "public"."pictures"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pictures_fk" FOREIGN KEY ("pictures_id") REFERENCES "public"."pictures"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_picture_files_fk" FOREIGN KEY ("picture_files_id") REFERENCES "public"."picture_files"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "shops_look_look_logo_idx" ON "shops" USING btree ("look_logo_id");
  CREATE INDEX "shops_look_look_icon_idx" ON "shops" USING btree ("look_icon_id");
  CREATE INDEX "_shops_v_version_look_version_look_logo_idx" ON "_shops_v" USING btree ("version_look_logo_id");
  CREATE INDEX "_shops_v_version_look_version_look_icon_idx" ON "_shops_v" USING btree ("version_look_icon_id");
  CREATE INDEX "payload_locked_documents_rels_pictures_id_idx" ON "payload_locked_documents_rels" USING btree ("pictures_id");
  CREATE INDEX "payload_locked_documents_rels_picture_files_id_idx" ON "payload_locked_documents_rels" USING btree ("picture_files_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shops_blocks_banner" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "shops_blocks_banner_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "shops_blocks_words" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "shops_blocks_words_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "shops_blocks_categories" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "shops_blocks_newest" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "shops_blocks_shelves" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "shops_blocks_category" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "shops_blocks_category_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "shops_blocks_collection" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "shops_blocks_collection_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_shops_v_blocks_banner" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_shops_v_blocks_banner_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_shops_v_blocks_words" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_shops_v_blocks_words_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_shops_v_blocks_categories" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_shops_v_blocks_newest" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_shops_v_blocks_shelves" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_shops_v_blocks_category" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_shops_v_blocks_category_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_shops_v_blocks_collection" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_shops_v_blocks_collection_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pictures" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pictures_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "picture_files" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "shops_blocks_banner" CASCADE;
  DROP TABLE "shops_blocks_banner_locales" CASCADE;
  DROP TABLE "shops_blocks_words" CASCADE;
  DROP TABLE "shops_blocks_words_locales" CASCADE;
  DROP TABLE "shops_blocks_categories" CASCADE;
  DROP TABLE "shops_blocks_newest" CASCADE;
  DROP TABLE "shops_blocks_shelves" CASCADE;
  DROP TABLE "shops_blocks_category" CASCADE;
  DROP TABLE "shops_blocks_category_locales" CASCADE;
  DROP TABLE "shops_blocks_collection" CASCADE;
  DROP TABLE "shops_blocks_collection_locales" CASCADE;
  DROP TABLE "_shops_v_blocks_banner" CASCADE;
  DROP TABLE "_shops_v_blocks_banner_locales" CASCADE;
  DROP TABLE "_shops_v_blocks_words" CASCADE;
  DROP TABLE "_shops_v_blocks_words_locales" CASCADE;
  DROP TABLE "_shops_v_blocks_categories" CASCADE;
  DROP TABLE "_shops_v_blocks_newest" CASCADE;
  DROP TABLE "_shops_v_blocks_shelves" CASCADE;
  DROP TABLE "_shops_v_blocks_category" CASCADE;
  DROP TABLE "_shops_v_blocks_category_locales" CASCADE;
  DROP TABLE "_shops_v_blocks_collection" CASCADE;
  DROP TABLE "_shops_v_blocks_collection_locales" CASCADE;
  DROP TABLE "pictures" CASCADE;
  DROP TABLE "pictures_locales" CASCADE;
  DROP TABLE "picture_files" CASCADE;
  ALTER TABLE "shops" DROP CONSTRAINT "shops_look_logo_id_pictures_id_fk";
  
  ALTER TABLE "shops" DROP CONSTRAINT "shops_look_icon_id_pictures_id_fk";
  
  ALTER TABLE "_shops_v" DROP CONSTRAINT "_shops_v_version_look_logo_id_pictures_id_fk";
  
  ALTER TABLE "_shops_v" DROP CONSTRAINT "_shops_v_version_look_icon_id_pictures_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_pictures_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_picture_files_fk";
  
  DROP INDEX "shops_look_look_logo_idx";
  DROP INDEX "shops_look_look_icon_idx";
  DROP INDEX "_shops_v_version_look_version_look_logo_idx";
  DROP INDEX "_shops_v_version_look_version_look_icon_idx";
  DROP INDEX "payload_locked_documents_rels_pictures_id_idx";
  DROP INDEX "payload_locked_documents_rels_picture_files_id_idx";
  ALTER TABLE "shops" DROP COLUMN "look_logo_id";
  ALTER TABLE "shops" DROP COLUMN "look_icon_id";
  ALTER TABLE "_shops_v" DROP COLUMN "version_look_logo_id";
  ALTER TABLE "_shops_v" DROP COLUMN "version_look_icon_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "pictures_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "picture_files_id";`)
}

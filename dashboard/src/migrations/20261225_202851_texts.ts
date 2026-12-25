import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_pages_blocks_promises_promises_icon" AS ENUM('delivery', 'payment', 'returns', 'quality', 'help', 'place', 'bulk', 'brands');
  CREATE TYPE "public"."enum__pages_v_blocks_promises_promises_icon" AS ENUM('delivery', 'payment', 'returns', 'quality', 'help', 'place', 'bulk', 'brands');
  CREATE TABLE "pages_blocks_banner" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"picture_id" integer,
  	"to" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_banner_locales" (
  	"title" varchar,
  	"text" varchar,
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_banners_banners" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"picture_id" integer,
  	"to" varchar
  );
  
  CREATE TABLE "pages_blocks_banners_banners_locales" (
  	"title" varchar,
  	"text" varchar,
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_banners" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_promises_promises" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"icon" "enum_pages_blocks_promises_promises_icon",
  	"to" varchar
  );
  
  CREATE TABLE "pages_blocks_promises_promises_locales" (
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_promises" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_words" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_words_locales" (
  	"title" varchar,
  	"body" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_categories" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_newest" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_shelves" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_articles" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_articles_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_category" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"handle" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_category_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_collection" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"handle" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_collection_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_former" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_banner" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"picture_id" integer,
  	"to" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_banner_locales" (
  	"title" varchar,
  	"text" varchar,
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_banners_banners" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"picture_id" integer,
  	"to" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_banners_banners_locales" (
  	"title" varchar,
  	"text" varchar,
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_banners" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_promises_promises" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"icon" "enum__pages_v_blocks_promises_promises_icon",
  	"to" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_promises_promises_locales" (
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_promises" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_words" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_words_locales" (
  	"title" varchar,
  	"body" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_categories" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_newest" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_shelves" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_articles" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_articles_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_category" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"handle" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_category_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_collection" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"handle" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_collection_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_version_former" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "articles_former" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar
  );
  
  CREATE TABLE "articles_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "articles_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"topics_id" integer,
  	"articles_id" integer
  );
  
  CREATE TABLE "_articles_v_version_former" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_articles_v_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "_articles_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"topics_id" integer,
  	"articles_id" integer
  );
  
  CREATE TABLE "topics" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"shop_id" integer NOT NULL,
  	"hidden" boolean DEFAULT false,
  	"changed_by_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "topics_locales" (
  	"title" varchar NOT NULL,
  	"description" varchar,
  	"search_title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  DROP INDEX "shop_name_2_idx";
  ALTER TABLE "pages" ADD COLUMN "share_picture_id" integer;
  ALTER TABLE "pages" ADD COLUMN "from" timestamp(3) with time zone;
  ALTER TABLE "pages" ADD COLUMN "until" timestamp(3) with time zone;
  ALTER TABLE "pages" ADD COLUMN "ready" boolean DEFAULT false;
  ALTER TABLE "pages" ADD COLUMN "remark" varchar;
  ALTER TABLE "pages_locales" ADD COLUMN "search_title" varchar;
  ALTER TABLE "pages_locales" ADD COLUMN "share_title" varchar;
  ALTER TABLE "pages_locales" ADD COLUMN "share_description" varchar;
  ALTER TABLE "_pages_v" ADD COLUMN "version_share_picture_id" integer;
  ALTER TABLE "_pages_v" ADD COLUMN "version_from" timestamp(3) with time zone;
  ALTER TABLE "_pages_v" ADD COLUMN "version_until" timestamp(3) with time zone;
  ALTER TABLE "_pages_v" ADD COLUMN "version_ready" boolean DEFAULT false;
  ALTER TABLE "_pages_v" ADD COLUMN "version_remark" varchar;
  ALTER TABLE "_pages_v_locales" ADD COLUMN "version_search_title" varchar;
  ALTER TABLE "_pages_v_locales" ADD COLUMN "version_share_title" varchar;
  ALTER TABLE "_pages_v_locales" ADD COLUMN "version_share_description" varchar;
  ALTER TABLE "articles" ADD COLUMN "share_picture_id" integer;
  ALTER TABLE "articles" ADD COLUMN "until" timestamp(3) with time zone;
  ALTER TABLE "articles" ADD COLUMN "ready" boolean DEFAULT false;
  ALTER TABLE "articles" ADD COLUMN "remark" varchar;
  ALTER TABLE "articles_locales" ADD COLUMN "search_title" varchar;
  ALTER TABLE "articles_locales" ADD COLUMN "share_title" varchar;
  ALTER TABLE "articles_locales" ADD COLUMN "share_description" varchar;
  ALTER TABLE "_articles_v" ADD COLUMN "version_share_picture_id" integer;
  ALTER TABLE "_articles_v" ADD COLUMN "version_until" timestamp(3) with time zone;
  ALTER TABLE "_articles_v" ADD COLUMN "version_ready" boolean DEFAULT false;
  ALTER TABLE "_articles_v" ADD COLUMN "version_remark" varchar;
  ALTER TABLE "_articles_v_locales" ADD COLUMN "version_search_title" varchar;
  ALTER TABLE "_articles_v_locales" ADD COLUMN "version_share_title" varchar;
  ALTER TABLE "_articles_v_locales" ADD COLUMN "version_share_description" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "topics_id" integer;
  ALTER TABLE "pages_blocks_banner" ADD CONSTRAINT "pages_blocks_banner_picture_id_pictures_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."pictures"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_banner" ADD CONSTRAINT "pages_blocks_banner_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_banner_locales" ADD CONSTRAINT "pages_blocks_banner_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_banner"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_banners_banners" ADD CONSTRAINT "pages_blocks_banners_banners_picture_id_pictures_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."pictures"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_banners_banners" ADD CONSTRAINT "pages_blocks_banners_banners_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_banners"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_banners_banners_locales" ADD CONSTRAINT "pages_blocks_banners_banners_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_banners_banners"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_banners" ADD CONSTRAINT "pages_blocks_banners_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_promises_promises" ADD CONSTRAINT "pages_blocks_promises_promises_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_promises"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_promises_promises_locales" ADD CONSTRAINT "pages_blocks_promises_promises_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_promises_promises"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_promises" ADD CONSTRAINT "pages_blocks_promises_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_words" ADD CONSTRAINT "pages_blocks_words_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_words_locales" ADD CONSTRAINT "pages_blocks_words_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_words"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_categories" ADD CONSTRAINT "pages_blocks_categories_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_newest" ADD CONSTRAINT "pages_blocks_newest_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_shelves" ADD CONSTRAINT "pages_blocks_shelves_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_articles" ADD CONSTRAINT "pages_blocks_articles_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_articles_locales" ADD CONSTRAINT "pages_blocks_articles_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_category" ADD CONSTRAINT "pages_blocks_category_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_category_locales" ADD CONSTRAINT "pages_blocks_category_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_category"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_collection" ADD CONSTRAINT "pages_blocks_collection_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_collection_locales" ADD CONSTRAINT "pages_blocks_collection_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_collection"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_former" ADD CONSTRAINT "pages_former_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_banner" ADD CONSTRAINT "_pages_v_blocks_banner_picture_id_pictures_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."pictures"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_banner" ADD CONSTRAINT "_pages_v_blocks_banner_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_banner_locales" ADD CONSTRAINT "_pages_v_blocks_banner_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_banner"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_banners_banners" ADD CONSTRAINT "_pages_v_blocks_banners_banners_picture_id_pictures_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."pictures"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_banners_banners" ADD CONSTRAINT "_pages_v_blocks_banners_banners_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_banners"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_banners_banners_locales" ADD CONSTRAINT "_pages_v_blocks_banners_banners_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_banners_banners"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_banners" ADD CONSTRAINT "_pages_v_blocks_banners_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_promises_promises" ADD CONSTRAINT "_pages_v_blocks_promises_promises_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_promises"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_promises_promises_locales" ADD CONSTRAINT "_pages_v_blocks_promises_promises_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_promises_promises"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_promises" ADD CONSTRAINT "_pages_v_blocks_promises_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_words" ADD CONSTRAINT "_pages_v_blocks_words_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_words_locales" ADD CONSTRAINT "_pages_v_blocks_words_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_words"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_categories" ADD CONSTRAINT "_pages_v_blocks_categories_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_newest" ADD CONSTRAINT "_pages_v_blocks_newest_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_shelves" ADD CONSTRAINT "_pages_v_blocks_shelves_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_articles" ADD CONSTRAINT "_pages_v_blocks_articles_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_articles_locales" ADD CONSTRAINT "_pages_v_blocks_articles_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_category" ADD CONSTRAINT "_pages_v_blocks_category_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_category_locales" ADD CONSTRAINT "_pages_v_blocks_category_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_category"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_collection" ADD CONSTRAINT "_pages_v_blocks_collection_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_collection_locales" ADD CONSTRAINT "_pages_v_blocks_collection_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_collection"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_former" ADD CONSTRAINT "_pages_v_version_former_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "articles_former" ADD CONSTRAINT "articles_former_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "articles_texts" ADD CONSTRAINT "articles_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "articles_rels" ADD CONSTRAINT "articles_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "articles_rels" ADD CONSTRAINT "articles_rels_topics_fk" FOREIGN KEY ("topics_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "articles_rels" ADD CONSTRAINT "articles_rels_articles_fk" FOREIGN KEY ("articles_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_articles_v_version_former" ADD CONSTRAINT "_articles_v_version_former_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_articles_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_articles_v_texts" ADD CONSTRAINT "_articles_v_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_articles_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_articles_v_rels" ADD CONSTRAINT "_articles_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_articles_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_articles_v_rels" ADD CONSTRAINT "_articles_v_rels_topics_fk" FOREIGN KEY ("topics_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_articles_v_rels" ADD CONSTRAINT "_articles_v_rels_articles_fk" FOREIGN KEY ("articles_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "topics" ADD CONSTRAINT "topics_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "topics" ADD CONSTRAINT "topics_changed_by_id_staff_id_fk" FOREIGN KEY ("changed_by_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "topics_locales" ADD CONSTRAINT "topics_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "pages_blocks_banner_order_idx" ON "pages_blocks_banner" USING btree ("_order");
  CREATE INDEX "pages_blocks_banner_parent_id_idx" ON "pages_blocks_banner" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_banner_path_idx" ON "pages_blocks_banner" USING btree ("_path");
  CREATE INDEX "pages_blocks_banner_picture_idx" ON "pages_blocks_banner" USING btree ("picture_id");
  CREATE UNIQUE INDEX "pages_blocks_banner_locales_locale_parent_id_unique" ON "pages_blocks_banner_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_banner_locales_parent_id_idx" ON "pages_blocks_banner_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_banners_banners_order_idx" ON "pages_blocks_banners_banners" USING btree ("_order");
  CREATE INDEX "pages_blocks_banners_banners_parent_id_idx" ON "pages_blocks_banners_banners" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_banners_banners_picture_idx" ON "pages_blocks_banners_banners" USING btree ("picture_id");
  CREATE UNIQUE INDEX "pages_blocks_banners_banners_locales_locale_parent_id_unique" ON "pages_blocks_banners_banners_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_banners_banners_locales_parent_id_idx" ON "pages_blocks_banners_banners_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_banners_order_idx" ON "pages_blocks_banners" USING btree ("_order");
  CREATE INDEX "pages_blocks_banners_parent_id_idx" ON "pages_blocks_banners" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_banners_path_idx" ON "pages_blocks_banners" USING btree ("_path");
  CREATE INDEX "pages_blocks_promises_promises_order_idx" ON "pages_blocks_promises_promises" USING btree ("_order");
  CREATE INDEX "pages_blocks_promises_promises_parent_id_idx" ON "pages_blocks_promises_promises" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_promises_promises_locales_locale_parent_id_uniq" ON "pages_blocks_promises_promises_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_promises_promises_locales_parent_id_idx" ON "pages_blocks_promises_promises_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_promises_order_idx" ON "pages_blocks_promises" USING btree ("_order");
  CREATE INDEX "pages_blocks_promises_parent_id_idx" ON "pages_blocks_promises" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_promises_path_idx" ON "pages_blocks_promises" USING btree ("_path");
  CREATE INDEX "pages_blocks_words_order_idx" ON "pages_blocks_words" USING btree ("_order");
  CREATE INDEX "pages_blocks_words_parent_id_idx" ON "pages_blocks_words" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_words_path_idx" ON "pages_blocks_words" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_words_locales_locale_parent_id_unique" ON "pages_blocks_words_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_words_locales_parent_id_idx" ON "pages_blocks_words_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_categories_order_idx" ON "pages_blocks_categories" USING btree ("_order");
  CREATE INDEX "pages_blocks_categories_parent_id_idx" ON "pages_blocks_categories" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_categories_path_idx" ON "pages_blocks_categories" USING btree ("_path");
  CREATE INDEX "pages_blocks_newest_order_idx" ON "pages_blocks_newest" USING btree ("_order");
  CREATE INDEX "pages_blocks_newest_parent_id_idx" ON "pages_blocks_newest" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_newest_path_idx" ON "pages_blocks_newest" USING btree ("_path");
  CREATE INDEX "pages_blocks_shelves_order_idx" ON "pages_blocks_shelves" USING btree ("_order");
  CREATE INDEX "pages_blocks_shelves_parent_id_idx" ON "pages_blocks_shelves" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_shelves_path_idx" ON "pages_blocks_shelves" USING btree ("_path");
  CREATE INDEX "pages_blocks_articles_order_idx" ON "pages_blocks_articles" USING btree ("_order");
  CREATE INDEX "pages_blocks_articles_parent_id_idx" ON "pages_blocks_articles" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_articles_path_idx" ON "pages_blocks_articles" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_articles_locales_locale_parent_id_unique" ON "pages_blocks_articles_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_articles_locales_parent_id_idx" ON "pages_blocks_articles_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_category_order_idx" ON "pages_blocks_category" USING btree ("_order");
  CREATE INDEX "pages_blocks_category_parent_id_idx" ON "pages_blocks_category" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_category_path_idx" ON "pages_blocks_category" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_category_locales_locale_parent_id_unique" ON "pages_blocks_category_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_category_locales_parent_id_idx" ON "pages_blocks_category_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_collection_order_idx" ON "pages_blocks_collection" USING btree ("_order");
  CREATE INDEX "pages_blocks_collection_parent_id_idx" ON "pages_blocks_collection" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_collection_path_idx" ON "pages_blocks_collection" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_collection_locales_locale_parent_id_unique" ON "pages_blocks_collection_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_collection_locales_parent_id_idx" ON "pages_blocks_collection_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_former_order_idx" ON "pages_former" USING btree ("_order");
  CREATE INDEX "pages_former_parent_id_idx" ON "pages_former" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_banner_order_idx" ON "_pages_v_blocks_banner" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_banner_parent_id_idx" ON "_pages_v_blocks_banner" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_banner_path_idx" ON "_pages_v_blocks_banner" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_banner_picture_idx" ON "_pages_v_blocks_banner" USING btree ("picture_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_banner_locales_locale_parent_id_unique" ON "_pages_v_blocks_banner_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_banner_locales_parent_id_idx" ON "_pages_v_blocks_banner_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_banners_banners_order_idx" ON "_pages_v_blocks_banners_banners" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_banners_banners_parent_id_idx" ON "_pages_v_blocks_banners_banners" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_banners_banners_picture_idx" ON "_pages_v_blocks_banners_banners" USING btree ("picture_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_banners_banners_locales_locale_parent_id_uni" ON "_pages_v_blocks_banners_banners_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_banners_banners_locales_parent_id_idx" ON "_pages_v_blocks_banners_banners_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_banners_order_idx" ON "_pages_v_blocks_banners" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_banners_parent_id_idx" ON "_pages_v_blocks_banners" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_banners_path_idx" ON "_pages_v_blocks_banners" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_promises_promises_order_idx" ON "_pages_v_blocks_promises_promises" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_promises_promises_parent_id_idx" ON "_pages_v_blocks_promises_promises" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_promises_promises_locales_locale_parent_id_u" ON "_pages_v_blocks_promises_promises_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_promises_promises_locales_parent_id_idx" ON "_pages_v_blocks_promises_promises_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_promises_order_idx" ON "_pages_v_blocks_promises" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_promises_parent_id_idx" ON "_pages_v_blocks_promises" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_promises_path_idx" ON "_pages_v_blocks_promises" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_words_order_idx" ON "_pages_v_blocks_words" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_words_parent_id_idx" ON "_pages_v_blocks_words" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_words_path_idx" ON "_pages_v_blocks_words" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_words_locales_locale_parent_id_unique" ON "_pages_v_blocks_words_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_words_locales_parent_id_idx" ON "_pages_v_blocks_words_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_categories_order_idx" ON "_pages_v_blocks_categories" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_categories_parent_id_idx" ON "_pages_v_blocks_categories" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_categories_path_idx" ON "_pages_v_blocks_categories" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_newest_order_idx" ON "_pages_v_blocks_newest" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_newest_parent_id_idx" ON "_pages_v_blocks_newest" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_newest_path_idx" ON "_pages_v_blocks_newest" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_shelves_order_idx" ON "_pages_v_blocks_shelves" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_shelves_parent_id_idx" ON "_pages_v_blocks_shelves" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_shelves_path_idx" ON "_pages_v_blocks_shelves" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_articles_order_idx" ON "_pages_v_blocks_articles" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_articles_parent_id_idx" ON "_pages_v_blocks_articles" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_articles_path_idx" ON "_pages_v_blocks_articles" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_articles_locales_locale_parent_id_unique" ON "_pages_v_blocks_articles_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_articles_locales_parent_id_idx" ON "_pages_v_blocks_articles_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_category_order_idx" ON "_pages_v_blocks_category" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_category_parent_id_idx" ON "_pages_v_blocks_category" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_category_path_idx" ON "_pages_v_blocks_category" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_category_locales_locale_parent_id_unique" ON "_pages_v_blocks_category_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_category_locales_parent_id_idx" ON "_pages_v_blocks_category_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_collection_order_idx" ON "_pages_v_blocks_collection" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_collection_parent_id_idx" ON "_pages_v_blocks_collection" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_collection_path_idx" ON "_pages_v_blocks_collection" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_collection_locales_locale_parent_id_unique" ON "_pages_v_blocks_collection_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_collection_locales_parent_id_idx" ON "_pages_v_blocks_collection_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_former_order_idx" ON "_pages_v_version_former" USING btree ("_order");
  CREATE INDEX "_pages_v_version_former_parent_id_idx" ON "_pages_v_version_former" USING btree ("_parent_id");
  CREATE INDEX "articles_former_order_idx" ON "articles_former" USING btree ("_order");
  CREATE INDEX "articles_former_parent_id_idx" ON "articles_former" USING btree ("_parent_id");
  CREATE INDEX "articles_texts_order_parent" ON "articles_texts" USING btree ("order","parent_id");
  CREATE INDEX "articles_rels_order_idx" ON "articles_rels" USING btree ("order");
  CREATE INDEX "articles_rels_parent_idx" ON "articles_rels" USING btree ("parent_id");
  CREATE INDEX "articles_rels_path_idx" ON "articles_rels" USING btree ("path");
  CREATE INDEX "articles_rels_topics_id_idx" ON "articles_rels" USING btree ("topics_id");
  CREATE INDEX "articles_rels_articles_id_idx" ON "articles_rels" USING btree ("articles_id");
  CREATE INDEX "_articles_v_version_former_order_idx" ON "_articles_v_version_former" USING btree ("_order");
  CREATE INDEX "_articles_v_version_former_parent_id_idx" ON "_articles_v_version_former" USING btree ("_parent_id");
  CREATE INDEX "_articles_v_texts_order_parent" ON "_articles_v_texts" USING btree ("order","parent_id");
  CREATE INDEX "_articles_v_rels_order_idx" ON "_articles_v_rels" USING btree ("order");
  CREATE INDEX "_articles_v_rels_parent_idx" ON "_articles_v_rels" USING btree ("parent_id");
  CREATE INDEX "_articles_v_rels_path_idx" ON "_articles_v_rels" USING btree ("path");
  CREATE INDEX "_articles_v_rels_topics_id_idx" ON "_articles_v_rels" USING btree ("topics_id");
  CREATE INDEX "_articles_v_rels_articles_id_idx" ON "_articles_v_rels" USING btree ("articles_id");
  CREATE INDEX "topics_shop_idx" ON "topics" USING btree ("shop_id");
  CREATE INDEX "topics_changed_by_idx" ON "topics" USING btree ("changed_by_id");
  CREATE INDEX "topics_updated_at_idx" ON "topics" USING btree ("updated_at");
  CREATE INDEX "topics_created_at_idx" ON "topics" USING btree ("created_at");
  CREATE UNIQUE INDEX "shop_name_2_idx" ON "topics" USING btree ("shop_id","name");
  CREATE UNIQUE INDEX "topics_locales_locale_parent_id_unique" ON "topics_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "topics_locales_parent_id_idx" ON "topics_locales" USING btree ("_parent_id");
  ALTER TABLE "pages" ADD CONSTRAINT "pages_share_picture_id_pictures_id_fk" FOREIGN KEY ("share_picture_id") REFERENCES "public"."pictures"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_share_picture_id_pictures_id_fk" FOREIGN KEY ("version_share_picture_id") REFERENCES "public"."pictures"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "articles" ADD CONSTRAINT "articles_share_picture_id_pictures_id_fk" FOREIGN KEY ("share_picture_id") REFERENCES "public"."pictures"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_articles_v" ADD CONSTRAINT "_articles_v_version_share_picture_id_pictures_id_fk" FOREIGN KEY ("version_share_picture_id") REFERENCES "public"."pictures"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_topics_fk" FOREIGN KEY ("topics_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "pages_share_share_picture_idx" ON "pages" USING btree ("share_picture_id");
  CREATE INDEX "pages_ready_idx" ON "pages" USING btree ("ready");
  CREATE INDEX "_pages_v_version_share_version_share_picture_idx" ON "_pages_v" USING btree ("version_share_picture_id");
  CREATE INDEX "_pages_v_version_version_ready_idx" ON "_pages_v" USING btree ("version_ready");
  CREATE INDEX "articles_share_share_picture_idx" ON "articles" USING btree ("share_picture_id");
  CREATE INDEX "articles_ready_idx" ON "articles" USING btree ("ready");
  CREATE INDEX "_articles_v_version_share_version_share_picture_idx" ON "_articles_v" USING btree ("version_share_picture_id");
  CREATE INDEX "_articles_v_version_version_ready_idx" ON "_articles_v" USING btree ("version_ready");
  CREATE UNIQUE INDEX "shop_name_3_idx" ON "roles" USING btree ("shop_id","name");
  CREATE INDEX "payload_locked_documents_rels_topics_id_idx" ON "payload_locked_documents_rels" USING btree ("topics_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_banner" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_banner_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_banners_banners" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_banners_banners_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_banners" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_promises_promises" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_promises_promises_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_promises" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_words" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_words_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_categories" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_newest" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_shelves" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_articles" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_articles_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_category" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_category_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_collection" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_collection_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_former" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_banner" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_banner_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_banners_banners" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_banners_banners_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_banners" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_promises_promises" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_promises_promises_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_promises" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_words" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_words_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_categories" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_newest" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_shelves" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_articles" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_articles_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_category" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_category_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_collection" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_collection_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_version_former" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "articles_former" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "articles_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "articles_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_articles_v_version_former" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_articles_v_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_articles_v_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "topics" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "topics_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "pages_blocks_banner" CASCADE;
  DROP TABLE "pages_blocks_banner_locales" CASCADE;
  DROP TABLE "pages_blocks_banners_banners" CASCADE;
  DROP TABLE "pages_blocks_banners_banners_locales" CASCADE;
  DROP TABLE "pages_blocks_banners" CASCADE;
  DROP TABLE "pages_blocks_promises_promises" CASCADE;
  DROP TABLE "pages_blocks_promises_promises_locales" CASCADE;
  DROP TABLE "pages_blocks_promises" CASCADE;
  DROP TABLE "pages_blocks_words" CASCADE;
  DROP TABLE "pages_blocks_words_locales" CASCADE;
  DROP TABLE "pages_blocks_categories" CASCADE;
  DROP TABLE "pages_blocks_newest" CASCADE;
  DROP TABLE "pages_blocks_shelves" CASCADE;
  DROP TABLE "pages_blocks_articles" CASCADE;
  DROP TABLE "pages_blocks_articles_locales" CASCADE;
  DROP TABLE "pages_blocks_category" CASCADE;
  DROP TABLE "pages_blocks_category_locales" CASCADE;
  DROP TABLE "pages_blocks_collection" CASCADE;
  DROP TABLE "pages_blocks_collection_locales" CASCADE;
  DROP TABLE "pages_former" CASCADE;
  DROP TABLE "_pages_v_blocks_banner" CASCADE;
  DROP TABLE "_pages_v_blocks_banner_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_banners_banners" CASCADE;
  DROP TABLE "_pages_v_blocks_banners_banners_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_banners" CASCADE;
  DROP TABLE "_pages_v_blocks_promises_promises" CASCADE;
  DROP TABLE "_pages_v_blocks_promises_promises_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_promises" CASCADE;
  DROP TABLE "_pages_v_blocks_words" CASCADE;
  DROP TABLE "_pages_v_blocks_words_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_categories" CASCADE;
  DROP TABLE "_pages_v_blocks_newest" CASCADE;
  DROP TABLE "_pages_v_blocks_shelves" CASCADE;
  DROP TABLE "_pages_v_blocks_articles" CASCADE;
  DROP TABLE "_pages_v_blocks_articles_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_category" CASCADE;
  DROP TABLE "_pages_v_blocks_category_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_collection" CASCADE;
  DROP TABLE "_pages_v_blocks_collection_locales" CASCADE;
  DROP TABLE "_pages_v_version_former" CASCADE;
  DROP TABLE "articles_former" CASCADE;
  DROP TABLE "articles_texts" CASCADE;
  DROP TABLE "articles_rels" CASCADE;
  DROP TABLE "_articles_v_version_former" CASCADE;
  DROP TABLE "_articles_v_texts" CASCADE;
  DROP TABLE "_articles_v_rels" CASCADE;
  DROP TABLE "topics" CASCADE;
  DROP TABLE "topics_locales" CASCADE;
  ALTER TABLE "pages" DROP CONSTRAINT "pages_share_picture_id_pictures_id_fk";
  
  ALTER TABLE "_pages_v" DROP CONSTRAINT "_pages_v_version_share_picture_id_pictures_id_fk";
  
  ALTER TABLE "articles" DROP CONSTRAINT "articles_share_picture_id_pictures_id_fk";
  
  ALTER TABLE "_articles_v" DROP CONSTRAINT "_articles_v_version_share_picture_id_pictures_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_topics_fk";
  
  DROP INDEX "pages_share_share_picture_idx";
  DROP INDEX "pages_ready_idx";
  DROP INDEX "_pages_v_version_share_version_share_picture_idx";
  DROP INDEX "_pages_v_version_version_ready_idx";
  DROP INDEX "articles_share_share_picture_idx";
  DROP INDEX "articles_ready_idx";
  DROP INDEX "_articles_v_version_share_version_share_picture_idx";
  DROP INDEX "_articles_v_version_version_ready_idx";
  DROP INDEX "shop_name_3_idx";
  DROP INDEX "payload_locked_documents_rels_topics_id_idx";
  CREATE UNIQUE INDEX "shop_name_2_idx" ON "roles" USING btree ("shop_id","name");
  ALTER TABLE "pages" DROP COLUMN "share_picture_id";
  ALTER TABLE "pages" DROP COLUMN "from";
  ALTER TABLE "pages" DROP COLUMN "until";
  ALTER TABLE "pages" DROP COLUMN "ready";
  ALTER TABLE "pages" DROP COLUMN "remark";
  ALTER TABLE "pages_locales" DROP COLUMN "search_title";
  ALTER TABLE "pages_locales" DROP COLUMN "share_title";
  ALTER TABLE "pages_locales" DROP COLUMN "share_description";
  ALTER TABLE "_pages_v" DROP COLUMN "version_share_picture_id";
  ALTER TABLE "_pages_v" DROP COLUMN "version_from";
  ALTER TABLE "_pages_v" DROP COLUMN "version_until";
  ALTER TABLE "_pages_v" DROP COLUMN "version_ready";
  ALTER TABLE "_pages_v" DROP COLUMN "version_remark";
  ALTER TABLE "_pages_v_locales" DROP COLUMN "version_search_title";
  ALTER TABLE "_pages_v_locales" DROP COLUMN "version_share_title";
  ALTER TABLE "_pages_v_locales" DROP COLUMN "version_share_description";
  ALTER TABLE "articles" DROP COLUMN "share_picture_id";
  ALTER TABLE "articles" DROP COLUMN "until";
  ALTER TABLE "articles" DROP COLUMN "ready";
  ALTER TABLE "articles" DROP COLUMN "remark";
  ALTER TABLE "articles_locales" DROP COLUMN "search_title";
  ALTER TABLE "articles_locales" DROP COLUMN "share_title";
  ALTER TABLE "articles_locales" DROP COLUMN "share_description";
  ALTER TABLE "_articles_v" DROP COLUMN "version_share_picture_id";
  ALTER TABLE "_articles_v" DROP COLUMN "version_until";
  ALTER TABLE "_articles_v" DROP COLUMN "version_ready";
  ALTER TABLE "_articles_v" DROP COLUMN "version_remark";
  ALTER TABLE "_articles_v_locales" DROP COLUMN "version_search_title";
  ALTER TABLE "_articles_v_locales" DROP COLUMN "version_share_title";
  ALTER TABLE "_articles_v_locales" DROP COLUMN "version_share_description";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "topics_id";
  DROP TYPE "public"."enum_pages_blocks_promises_promises_icon";
  DROP TYPE "public"."enum__pages_v_blocks_promises_promises_icon";`)
}

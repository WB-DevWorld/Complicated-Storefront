import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_shops_blocks_promises_promises_icon" AS ENUM('delivery', 'payment', 'returns', 'quality', 'help', 'place', 'bulk', 'brands');
  CREATE TYPE "public"."enum_shops_search_lists_kind" AS ENUM('category', 'collection', 'brand');
  CREATE TYPE "public"."enum_shops_selling_returns_countries" AS ENUM('af', 'ax', 'al', 'dz', 'as', 'ad', 'ao', 'ai', 'aq', 'ag', 'ar', 'am', 'aw', 'ac', 'au', 'at', 'az', 'bs', 'bh', 'bd', 'bb', 'by', 'be', 'bz', 'bj', 'bm', 'bt', 'bo', 'bq', 'ba', 'bw', 'bv', 'br', 'io', 'vg', 'bn', 'bg', 'bf', 'bi', 'cv', 'kh', 'cm', 'ca', 'ky', 'cf', 'td', 'cl', 'cn', 'cx', 'cc', 'co', 'km', 'ck', 'cr', 'hr', 'cu', 'cw', 'cy', 'cz', 'cd', 'dk', 'dj', 'dm', 'do', 'tl', 'ec', 'eg', 'sv', 'gq', 'er', 'ee', 'sz', 'et', 'fk', 'fo', 'fj', 'fi', 'fr', 'gf', 'pf', 'tf', 'ga', 'gm', 'ge', 'de', 'gh', 'gi', 'gr', 'gl', 'gd', 'gp', 'gu', 'gt', 'gg', 'gn', 'gw', 'gy', 'ht', 'hm', 'hn', 'hk', 'hu', 'is', 'in', 'id', 'ir', 'iq', 'ie', 'im', 'il', 'it', 'ci', 'jm', 'jp', 'je', 'jo', 'kz', 'ke', 'ki', 'xk', 'kw', 'kg', 'la', 'lv', 'lb', 'ls', 'lr', 'ly', 'li', 'lt', 'lu', 'mo', 'mg', 'mw', 'my', 'mv', 'ml', 'mt', 'mh', 'mq', 'mr', 'mu', 'yt', 'mx', 'fm', 'md', 'mc', 'mn', 'me', 'ms', 'ma', 'mz', 'mm', 'na', 'nr', 'np', 'nl', 'nc', 'nz', 'ni', 'ne', 'ng', 'nu', 'nf', 'kp', 'mk', 'mp', 'no', 'om', 'pk', 'pw', 'ps', 'pa', 'pg', 'py', 'pe', 'ph', 'pn', 'pl', 'pt', 'pr', 'qa', 'cg', 're', 'ro', 'ru', 'rw', 'bl', 'sh', 'kn', 'lc', 'mf', 'pm', 'vc', 'ws', 'sm', 'st', 'sa', 'sn', 'rs', 'sc', 'sl', 'sg', 'sx', 'sk', 'si', 'sb', 'so', 'za', 'gs', 'kr', 'ss', 'es', 'lk', 'sd', 'sr', 'sj', 'se', 'ch', 'sy', 'tw', 'tj', 'tz', 'th', 'tg', 'tk', 'to', 'tt', 'ta', 'tn', 'tr', 'tm', 'tc', 'tv', 'um', 'vi', 'ug', 'ua', 'ae', 'gb', 'us', 'uy', 'uz', 'vu', 'va', 've', 'vn', 'wf', 'eh', 'ye', 'zm', 'zw');
  CREATE TYPE "public"."enum_shops_selling_returns_how" AS ENUM('mail', 'store');
  CREATE TYPE "public"."enum_shops_selling_returns_paid_by" AS ENUM('shop', 'customer');
  CREATE TYPE "public"."enum__shops_v_blocks_promises_promises_icon" AS ENUM('delivery', 'payment', 'returns', 'quality', 'help', 'place', 'bulk', 'brands');
  CREATE TYPE "public"."enum__shops_v_version_search_lists_kind" AS ENUM('category', 'collection', 'brand');
  CREATE TYPE "public"."enum__shops_v_version_selling_returns_countries" AS ENUM('af', 'ax', 'al', 'dz', 'as', 'ad', 'ao', 'ai', 'aq', 'ag', 'ar', 'am', 'aw', 'ac', 'au', 'at', 'az', 'bs', 'bh', 'bd', 'bb', 'by', 'be', 'bz', 'bj', 'bm', 'bt', 'bo', 'bq', 'ba', 'bw', 'bv', 'br', 'io', 'vg', 'bn', 'bg', 'bf', 'bi', 'cv', 'kh', 'cm', 'ca', 'ky', 'cf', 'td', 'cl', 'cn', 'cx', 'cc', 'co', 'km', 'ck', 'cr', 'hr', 'cu', 'cw', 'cy', 'cz', 'cd', 'dk', 'dj', 'dm', 'do', 'tl', 'ec', 'eg', 'sv', 'gq', 'er', 'ee', 'sz', 'et', 'fk', 'fo', 'fj', 'fi', 'fr', 'gf', 'pf', 'tf', 'ga', 'gm', 'ge', 'de', 'gh', 'gi', 'gr', 'gl', 'gd', 'gp', 'gu', 'gt', 'gg', 'gn', 'gw', 'gy', 'ht', 'hm', 'hn', 'hk', 'hu', 'is', 'in', 'id', 'ir', 'iq', 'ie', 'im', 'il', 'it', 'ci', 'jm', 'jp', 'je', 'jo', 'kz', 'ke', 'ki', 'xk', 'kw', 'kg', 'la', 'lv', 'lb', 'ls', 'lr', 'ly', 'li', 'lt', 'lu', 'mo', 'mg', 'mw', 'my', 'mv', 'ml', 'mt', 'mh', 'mq', 'mr', 'mu', 'yt', 'mx', 'fm', 'md', 'mc', 'mn', 'me', 'ms', 'ma', 'mz', 'mm', 'na', 'nr', 'np', 'nl', 'nc', 'nz', 'ni', 'ne', 'ng', 'nu', 'nf', 'kp', 'mk', 'mp', 'no', 'om', 'pk', 'pw', 'ps', 'pa', 'pg', 'py', 'pe', 'ph', 'pn', 'pl', 'pt', 'pr', 'qa', 'cg', 're', 'ro', 'ru', 'rw', 'bl', 'sh', 'kn', 'lc', 'mf', 'pm', 'vc', 'ws', 'sm', 'st', 'sa', 'sn', 'rs', 'sc', 'sl', 'sg', 'sx', 'sk', 'si', 'sb', 'so', 'za', 'gs', 'kr', 'ss', 'es', 'lk', 'sd', 'sr', 'sj', 'se', 'ch', 'sy', 'tw', 'tj', 'tz', 'th', 'tg', 'tk', 'to', 'tt', 'ta', 'tn', 'tr', 'tm', 'tc', 'tv', 'um', 'vi', 'ug', 'ua', 'ae', 'gb', 'us', 'uy', 'uz', 'vu', 'va', 've', 'vn', 'wf', 'eh', 'ye', 'zm', 'zw');
  CREATE TYPE "public"."enum__shops_v_version_selling_returns_how" AS ENUM('mail', 'store');
  CREATE TYPE "public"."enum__shops_v_version_selling_returns_paid_by" AS ENUM('shop', 'customer');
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
  
  CREATE TABLE "shops_search_lists" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"kind" "enum_shops_search_lists_kind" DEFAULT 'category',
  	"handle" varchar,
  	"picture_id" integer,
  	"hidden" boolean DEFAULT false
  );
  
  CREATE TABLE "shops_search_lists_locales" (
  	"title" varchar,
  	"description" varchar,
  	"intro" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "shops_selling_returns_countries" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_shops_selling_returns_countries",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "shops_selling_returns_how" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_shops_selling_returns_how",
  	"id" serial PRIMARY KEY NOT NULL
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
  
  CREATE TABLE "_shops_v_version_search_lists" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"kind" "enum__shops_v_version_search_lists_kind" DEFAULT 'category',
  	"handle" varchar,
  	"picture_id" integer,
  	"hidden" boolean DEFAULT false,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_shops_v_version_search_lists_locales" (
  	"title" varchar,
  	"description" varchar,
  	"intro" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_shops_v_version_selling_returns_countries" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__shops_v_version_selling_returns_countries",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_shops_v_version_selling_returns_how" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__shops_v_version_selling_returns_how",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  ALTER TABLE "shops" ADD COLUMN "selling_returns_days" numeric;
  ALTER TABLE "shops" ADD COLUMN "selling_returns_paid_by" "enum_shops_selling_returns_paid_by";
  ALTER TABLE "shops" ADD COLUMN "selling_returns_page" varchar;
  ALTER TABLE "shops" ADD COLUMN "connection_index_now_key" varchar;
  ALTER TABLE "_shops_v" ADD COLUMN "version_selling_returns_days" numeric;
  ALTER TABLE "_shops_v" ADD COLUMN "version_selling_returns_paid_by" "enum__shops_v_version_selling_returns_paid_by";
  ALTER TABLE "_shops_v" ADD COLUMN "version_selling_returns_page" varchar;
  ALTER TABLE "_shops_v" ADD COLUMN "version_connection_index_now_key" varchar;
  ALTER TABLE "pages" ADD COLUMN "hidden" boolean DEFAULT false;
  ALTER TABLE "_pages_v" ADD COLUMN "version_hidden" boolean DEFAULT false;
  ALTER TABLE "shops_blocks_promises_promises" ADD CONSTRAINT "shops_blocks_promises_promises_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops_blocks_promises"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_blocks_promises_promises_locales" ADD CONSTRAINT "shops_blocks_promises_promises_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops_blocks_promises_promises"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_blocks_promises" ADD CONSTRAINT "shops_blocks_promises_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_search_lists" ADD CONSTRAINT "shops_search_lists_picture_id_pictures_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."pictures"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "shops_search_lists" ADD CONSTRAINT "shops_search_lists_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_search_lists_locales" ADD CONSTRAINT "shops_search_lists_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops_search_lists"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_selling_returns_countries" ADD CONSTRAINT "shops_selling_returns_countries_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_selling_returns_how" ADD CONSTRAINT "shops_selling_returns_how_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_promises_promises" ADD CONSTRAINT "_shops_v_blocks_promises_promises_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v_blocks_promises"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_promises_promises_locales" ADD CONSTRAINT "_shops_v_blocks_promises_promises_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v_blocks_promises_promises"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_blocks_promises" ADD CONSTRAINT "_shops_v_blocks_promises_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_search_lists" ADD CONSTRAINT "_shops_v_version_search_lists_picture_id_pictures_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."pictures"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_shops_v_version_search_lists" ADD CONSTRAINT "_shops_v_version_search_lists_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_search_lists_locales" ADD CONSTRAINT "_shops_v_version_search_lists_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v_version_search_lists"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_selling_returns_countries" ADD CONSTRAINT "_shops_v_version_selling_returns_countries_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_selling_returns_how" ADD CONSTRAINT "_shops_v_version_selling_returns_how_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "shops_blocks_promises_promises_order_idx" ON "shops_blocks_promises_promises" USING btree ("_order");
  CREATE INDEX "shops_blocks_promises_promises_parent_id_idx" ON "shops_blocks_promises_promises" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "shops_blocks_promises_promises_locales_locale_parent_id_uniq" ON "shops_blocks_promises_promises_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "shops_blocks_promises_promises_locales_parent_id_idx" ON "shops_blocks_promises_promises_locales" USING btree ("_parent_id");
  CREATE INDEX "shops_blocks_promises_order_idx" ON "shops_blocks_promises" USING btree ("_order");
  CREATE INDEX "shops_blocks_promises_parent_id_idx" ON "shops_blocks_promises" USING btree ("_parent_id");
  CREATE INDEX "shops_blocks_promises_path_idx" ON "shops_blocks_promises" USING btree ("_path");
  CREATE INDEX "shops_search_lists_order_idx" ON "shops_search_lists" USING btree ("_order");
  CREATE INDEX "shops_search_lists_parent_id_idx" ON "shops_search_lists" USING btree ("_parent_id");
  CREATE INDEX "shops_search_lists_picture_idx" ON "shops_search_lists" USING btree ("picture_id");
  CREATE UNIQUE INDEX "shops_search_lists_locales_locale_parent_id_unique" ON "shops_search_lists_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "shops_search_lists_locales_parent_id_idx" ON "shops_search_lists_locales" USING btree ("_parent_id");
  CREATE INDEX "shops_selling_returns_countries_order_idx" ON "shops_selling_returns_countries" USING btree ("order");
  CREATE INDEX "shops_selling_returns_countries_parent_idx" ON "shops_selling_returns_countries" USING btree ("parent_id");
  CREATE INDEX "shops_selling_returns_how_order_idx" ON "shops_selling_returns_how" USING btree ("order");
  CREATE INDEX "shops_selling_returns_how_parent_idx" ON "shops_selling_returns_how" USING btree ("parent_id");
  CREATE INDEX "_shops_v_blocks_promises_promises_order_idx" ON "_shops_v_blocks_promises_promises" USING btree ("_order");
  CREATE INDEX "_shops_v_blocks_promises_promises_parent_id_idx" ON "_shops_v_blocks_promises_promises" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_shops_v_blocks_promises_promises_locales_locale_parent_id_u" ON "_shops_v_blocks_promises_promises_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_shops_v_blocks_promises_promises_locales_parent_id_idx" ON "_shops_v_blocks_promises_promises_locales" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_blocks_promises_order_idx" ON "_shops_v_blocks_promises" USING btree ("_order");
  CREATE INDEX "_shops_v_blocks_promises_parent_id_idx" ON "_shops_v_blocks_promises" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_blocks_promises_path_idx" ON "_shops_v_blocks_promises" USING btree ("_path");
  CREATE INDEX "_shops_v_version_search_lists_order_idx" ON "_shops_v_version_search_lists" USING btree ("_order");
  CREATE INDEX "_shops_v_version_search_lists_parent_id_idx" ON "_shops_v_version_search_lists" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_version_search_lists_picture_idx" ON "_shops_v_version_search_lists" USING btree ("picture_id");
  CREATE UNIQUE INDEX "_shops_v_version_search_lists_locales_locale_parent_id_uniqu" ON "_shops_v_version_search_lists_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_shops_v_version_search_lists_locales_parent_id_idx" ON "_shops_v_version_search_lists_locales" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_version_selling_returns_countries_order_idx" ON "_shops_v_version_selling_returns_countries" USING btree ("order");
  CREATE INDEX "_shops_v_version_selling_returns_countries_parent_idx" ON "_shops_v_version_selling_returns_countries" USING btree ("parent_id");
  CREATE INDEX "_shops_v_version_selling_returns_how_order_idx" ON "_shops_v_version_selling_returns_how" USING btree ("order");
  CREATE INDEX "_shops_v_version_selling_returns_how_parent_idx" ON "_shops_v_version_selling_returns_how" USING btree ("parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "shops_blocks_promises_promises" CASCADE;
  DROP TABLE "shops_blocks_promises_promises_locales" CASCADE;
  DROP TABLE "shops_blocks_promises" CASCADE;
  DROP TABLE "shops_search_lists" CASCADE;
  DROP TABLE "shops_search_lists_locales" CASCADE;
  DROP TABLE "shops_selling_returns_countries" CASCADE;
  DROP TABLE "shops_selling_returns_how" CASCADE;
  DROP TABLE "_shops_v_blocks_promises_promises" CASCADE;
  DROP TABLE "_shops_v_blocks_promises_promises_locales" CASCADE;
  DROP TABLE "_shops_v_blocks_promises" CASCADE;
  DROP TABLE "_shops_v_version_search_lists" CASCADE;
  DROP TABLE "_shops_v_version_search_lists_locales" CASCADE;
  DROP TABLE "_shops_v_version_selling_returns_countries" CASCADE;
  DROP TABLE "_shops_v_version_selling_returns_how" CASCADE;
  ALTER TABLE "shops" DROP COLUMN "selling_returns_days";
  ALTER TABLE "shops" DROP COLUMN "selling_returns_paid_by";
  ALTER TABLE "shops" DROP COLUMN "selling_returns_page";
  ALTER TABLE "shops" DROP COLUMN "connection_index_now_key";
  ALTER TABLE "_shops_v" DROP COLUMN "version_selling_returns_days";
  ALTER TABLE "_shops_v" DROP COLUMN "version_selling_returns_paid_by";
  ALTER TABLE "_shops_v" DROP COLUMN "version_selling_returns_page";
  ALTER TABLE "_shops_v" DROP COLUMN "version_connection_index_now_key";
  ALTER TABLE "pages" DROP COLUMN "hidden";
  ALTER TABLE "_pages_v" DROP COLUMN "version_hidden";
  DROP TYPE "public"."enum_shops_blocks_promises_promises_icon";
  DROP TYPE "public"."enum_shops_search_lists_kind";
  DROP TYPE "public"."enum_shops_selling_returns_countries";
  DROP TYPE "public"."enum_shops_selling_returns_how";
  DROP TYPE "public"."enum_shops_selling_returns_paid_by";
  DROP TYPE "public"."enum__shops_v_blocks_promises_promises_icon";
  DROP TYPE "public"."enum__shops_v_version_search_lists_kind";
  DROP TYPE "public"."enum__shops_v_version_selling_returns_countries";
  DROP TYPE "public"."enum__shops_v_version_selling_returns_how";
  DROP TYPE "public"."enum__shops_v_version_selling_returns_paid_by";`)
}

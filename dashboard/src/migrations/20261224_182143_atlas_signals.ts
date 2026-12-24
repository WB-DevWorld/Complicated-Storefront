import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_shops_signals_same_day_days" AS ENUM('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun');
  CREATE TYPE "public"."enum_shops_signals_marks" AS ENUM('visa', 'mastercard', 'mtn', 'telecel', 'airteltigo');
  CREATE TYPE "public"."enum_shops_signals_place_hours_days" AS ENUM('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun');
  CREATE TYPE "public"."enum_shops_look_words" AS ENUM('basket', 'cart');
  CREATE TYPE "public"."enum_shops_signals_sold_days" AS ENUM('7', '30', '90', '365');
  CREATE TYPE "public"."enum__shops_v_version_signals_same_day_days" AS ENUM('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun');
  CREATE TYPE "public"."enum__shops_v_version_signals_marks" AS ENUM('visa', 'mastercard', 'mtn', 'telecel', 'airteltigo');
  CREATE TYPE "public"."enum__shops_v_version_signals_place_hours_days" AS ENUM('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun');
  CREATE TYPE "public"."enum__shops_v_version_look_words" AS ENUM('basket', 'cart');
  CREATE TYPE "public"."enum__shops_v_version_signals_sold_days" AS ENUM('7', '30', '90', '365');
  ALTER TYPE "public"."enum_shops_look_design" ADD VALUE 'atlas';
  ALTER TYPE "public"."enum_shops_look_fonts" ADD VALUE 'plex-sans';
  ALTER TYPE "public"."enum__shops_v_version_look_design" ADD VALUE 'atlas';
  ALTER TYPE "public"."enum__shops_v_version_look_fonts" ADD VALUE 'plex-sans';
  CREATE TABLE "shops_signals_same_day_days" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_shops_signals_same_day_days",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "shops_signals_marks" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_shops_signals_marks",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "shops_signals_place_hours_days" (
  	"order" integer NOT NULL,
  	"parent_id" varchar NOT NULL,
  	"value" "enum_shops_signals_place_hours_days",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "shops_signals_place_hours" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"from" varchar,
  	"to" varchar
  );
  
  CREATE TABLE "_shops_v_version_signals_same_day_days" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__shops_v_version_signals_same_day_days",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_shops_v_version_signals_marks" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__shops_v_version_signals_marks",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_shops_v_version_signals_place_hours_days" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__shops_v_version_signals_place_hours_days",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_shops_v_version_signals_place_hours" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"from" varchar,
  	"to" varchar,
  	"_uuid" varchar
  );
  
  ALTER TABLE "shops" ADD COLUMN "look_words" "enum_shops_look_words" DEFAULT 'basket';
  ALTER TABLE "shops" ADD COLUMN "signals_sold_on" boolean DEFAULT false;
  ALTER TABLE "shops" ADD COLUMN "signals_sold_least" numeric;
  ALTER TABLE "shops" ADD COLUMN "signals_sold_days" "enum_shops_signals_sold_days" DEFAULT '30';
  ALTER TABLE "shops" ADD COLUMN "signals_viewing_on" boolean DEFAULT false;
  ALTER TABLE "shops" ADD COLUMN "signals_viewing_least" numeric;
  ALTER TABLE "shops" ADD COLUMN "signals_customers_on" boolean DEFAULT false;
  ALTER TABLE "shops" ADD COLUMN "signals_customers_count" numeric;
  ALTER TABLE "shops" ADD COLUMN "signals_same_day_on" boolean DEFAULT false;
  ALTER TABLE "shops" ADD COLUMN "signals_same_day_before" varchar;
  ALTER TABLE "shops" ADD COLUMN "signals_same_day_to" varchar;
  ALTER TABLE "shops" ADD COLUMN "signals_google_on" boolean DEFAULT false;
  ALTER TABLE "shops" ADD COLUMN "signals_google_url" varchar;
  ALTER TABLE "shops" ADD COLUMN "signals_google_rating" numeric;
  ALTER TABLE "shops" ADD COLUMN "signals_google_count" numeric;
  ALTER TABLE "shops" ADD COLUMN "signals_place_on" boolean DEFAULT false;
  ALTER TABLE "shops" ADD COLUMN "signals_place_address" varchar;
  ALTER TABLE "shops" ADD COLUMN "signals_place_map" varchar;
  ALTER TABLE "shops" ADD COLUMN "signals_business" boolean DEFAULT true;
  ALTER TABLE "shops_locales" ADD COLUMN "signals_same_day_areas" varchar;
  ALTER TABLE "shops_locales" ADD COLUMN "signals_area" varchar;
  ALTER TABLE "_shops_v" ADD COLUMN "version_look_words" "enum__shops_v_version_look_words" DEFAULT 'basket';
  ALTER TABLE "_shops_v" ADD COLUMN "version_signals_sold_on" boolean DEFAULT false;
  ALTER TABLE "_shops_v" ADD COLUMN "version_signals_sold_least" numeric;
  ALTER TABLE "_shops_v" ADD COLUMN "version_signals_sold_days" "enum__shops_v_version_signals_sold_days" DEFAULT '30';
  ALTER TABLE "_shops_v" ADD COLUMN "version_signals_viewing_on" boolean DEFAULT false;
  ALTER TABLE "_shops_v" ADD COLUMN "version_signals_viewing_least" numeric;
  ALTER TABLE "_shops_v" ADD COLUMN "version_signals_customers_on" boolean DEFAULT false;
  ALTER TABLE "_shops_v" ADD COLUMN "version_signals_customers_count" numeric;
  ALTER TABLE "_shops_v" ADD COLUMN "version_signals_same_day_on" boolean DEFAULT false;
  ALTER TABLE "_shops_v" ADD COLUMN "version_signals_same_day_before" varchar;
  ALTER TABLE "_shops_v" ADD COLUMN "version_signals_same_day_to" varchar;
  ALTER TABLE "_shops_v" ADD COLUMN "version_signals_google_on" boolean DEFAULT false;
  ALTER TABLE "_shops_v" ADD COLUMN "version_signals_google_url" varchar;
  ALTER TABLE "_shops_v" ADD COLUMN "version_signals_google_rating" numeric;
  ALTER TABLE "_shops_v" ADD COLUMN "version_signals_google_count" numeric;
  ALTER TABLE "_shops_v" ADD COLUMN "version_signals_place_on" boolean DEFAULT false;
  ALTER TABLE "_shops_v" ADD COLUMN "version_signals_place_address" varchar;
  ALTER TABLE "_shops_v" ADD COLUMN "version_signals_place_map" varchar;
  ALTER TABLE "_shops_v" ADD COLUMN "version_signals_business" boolean DEFAULT true;
  ALTER TABLE "_shops_v_locales" ADD COLUMN "version_signals_same_day_areas" varchar;
  ALTER TABLE "_shops_v_locales" ADD COLUMN "version_signals_area" varchar;
  ALTER TABLE "shops_signals_same_day_days" ADD CONSTRAINT "shops_signals_same_day_days_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_signals_marks" ADD CONSTRAINT "shops_signals_marks_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_signals_place_hours_days" ADD CONSTRAINT "shops_signals_place_hours_days_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."shops_signals_place_hours"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_signals_place_hours" ADD CONSTRAINT "shops_signals_place_hours_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_signals_same_day_days" ADD CONSTRAINT "_shops_v_version_signals_same_day_days_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_signals_marks" ADD CONSTRAINT "_shops_v_version_signals_marks_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_signals_place_hours_days" ADD CONSTRAINT "_shops_v_version_signals_place_hours_days_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_shops_v_version_signals_place_hours"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_signals_place_hours" ADD CONSTRAINT "_shops_v_version_signals_place_hours_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "shops_signals_same_day_days_order_idx" ON "shops_signals_same_day_days" USING btree ("order");
  CREATE INDEX "shops_signals_same_day_days_parent_idx" ON "shops_signals_same_day_days" USING btree ("parent_id");
  CREATE INDEX "shops_signals_marks_order_idx" ON "shops_signals_marks" USING btree ("order");
  CREATE INDEX "shops_signals_marks_parent_idx" ON "shops_signals_marks" USING btree ("parent_id");
  CREATE INDEX "shops_signals_place_hours_days_order_idx" ON "shops_signals_place_hours_days" USING btree ("order");
  CREATE INDEX "shops_signals_place_hours_days_parent_idx" ON "shops_signals_place_hours_days" USING btree ("parent_id");
  CREATE INDEX "shops_signals_place_hours_order_idx" ON "shops_signals_place_hours" USING btree ("_order");
  CREATE INDEX "shops_signals_place_hours_parent_id_idx" ON "shops_signals_place_hours" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_version_signals_same_day_days_order_idx" ON "_shops_v_version_signals_same_day_days" USING btree ("order");
  CREATE INDEX "_shops_v_version_signals_same_day_days_parent_idx" ON "_shops_v_version_signals_same_day_days" USING btree ("parent_id");
  CREATE INDEX "_shops_v_version_signals_marks_order_idx" ON "_shops_v_version_signals_marks" USING btree ("order");
  CREATE INDEX "_shops_v_version_signals_marks_parent_idx" ON "_shops_v_version_signals_marks" USING btree ("parent_id");
  CREATE INDEX "_shops_v_version_signals_place_hours_days_order_idx" ON "_shops_v_version_signals_place_hours_days" USING btree ("order");
  CREATE INDEX "_shops_v_version_signals_place_hours_days_parent_idx" ON "_shops_v_version_signals_place_hours_days" USING btree ("parent_id");
  CREATE INDEX "_shops_v_version_signals_place_hours_order_idx" ON "_shops_v_version_signals_place_hours" USING btree ("_order");
  CREATE INDEX "_shops_v_version_signals_place_hours_parent_id_idx" ON "_shops_v_version_signals_place_hours" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "shops_signals_same_day_days" CASCADE;
  DROP TABLE "shops_signals_marks" CASCADE;
  DROP TABLE "shops_signals_place_hours_days" CASCADE;
  DROP TABLE "shops_signals_place_hours" CASCADE;
  DROP TABLE "_shops_v_version_signals_same_day_days" CASCADE;
  DROP TABLE "_shops_v_version_signals_marks" CASCADE;
  DROP TABLE "_shops_v_version_signals_place_hours_days" CASCADE;
  DROP TABLE "_shops_v_version_signals_place_hours" CASCADE;
  ALTER TABLE "shops" ALTER COLUMN "look_design" SET DATA TYPE text;
  ALTER TABLE "shops" ALTER COLUMN "look_design" SET DEFAULT 'market'::text;
  DROP TYPE "public"."enum_shops_look_design";
  CREATE TYPE "public"."enum_shops_look_design" AS ENUM('market', 'studio', 'bloom', 'volt', 'folio', 'clay');
  ALTER TABLE "shops" ALTER COLUMN "look_design" SET DEFAULT 'market'::"public"."enum_shops_look_design";
  ALTER TABLE "shops" ALTER COLUMN "look_design" SET DATA TYPE "public"."enum_shops_look_design" USING "look_design"::"public"."enum_shops_look_design";
  ALTER TABLE "shops" ALTER COLUMN "look_fonts" SET DATA TYPE text;
  ALTER TABLE "shops" ALTER COLUMN "look_fonts" SET DEFAULT 'system'::text;
  DROP TYPE "public"."enum_shops_look_fonts";
  CREATE TYPE "public"."enum_shops_look_fonts" AS ENUM('system', 'mulish-worksans', 'urbanist-worksans', 'figtree', 'instrument-cabin', 'figtree-inter', 'albert-sans');
  ALTER TABLE "shops" ALTER COLUMN "look_fonts" SET DEFAULT 'system'::"public"."enum_shops_look_fonts";
  ALTER TABLE "shops" ALTER COLUMN "look_fonts" SET DATA TYPE "public"."enum_shops_look_fonts" USING "look_fonts"::"public"."enum_shops_look_fonts";
  ALTER TABLE "_shops_v" ALTER COLUMN "version_look_design" SET DATA TYPE text;
  ALTER TABLE "_shops_v" ALTER COLUMN "version_look_design" SET DEFAULT 'market'::text;
  DROP TYPE "public"."enum__shops_v_version_look_design";
  CREATE TYPE "public"."enum__shops_v_version_look_design" AS ENUM('market', 'studio', 'bloom', 'volt', 'folio', 'clay');
  ALTER TABLE "_shops_v" ALTER COLUMN "version_look_design" SET DEFAULT 'market'::"public"."enum__shops_v_version_look_design";
  ALTER TABLE "_shops_v" ALTER COLUMN "version_look_design" SET DATA TYPE "public"."enum__shops_v_version_look_design" USING "version_look_design"::"public"."enum__shops_v_version_look_design";
  ALTER TABLE "_shops_v" ALTER COLUMN "version_look_fonts" SET DATA TYPE text;
  ALTER TABLE "_shops_v" ALTER COLUMN "version_look_fonts" SET DEFAULT 'system'::text;
  DROP TYPE "public"."enum__shops_v_version_look_fonts";
  CREATE TYPE "public"."enum__shops_v_version_look_fonts" AS ENUM('system', 'mulish-worksans', 'urbanist-worksans', 'figtree', 'instrument-cabin', 'figtree-inter', 'albert-sans');
  ALTER TABLE "_shops_v" ALTER COLUMN "version_look_fonts" SET DEFAULT 'system'::"public"."enum__shops_v_version_look_fonts";
  ALTER TABLE "_shops_v" ALTER COLUMN "version_look_fonts" SET DATA TYPE "public"."enum__shops_v_version_look_fonts" USING "version_look_fonts"::"public"."enum__shops_v_version_look_fonts";
  ALTER TABLE "shops" DROP COLUMN "look_words";
  ALTER TABLE "shops" DROP COLUMN "signals_sold_on";
  ALTER TABLE "shops" DROP COLUMN "signals_sold_least";
  ALTER TABLE "shops" DROP COLUMN "signals_sold_days";
  ALTER TABLE "shops" DROP COLUMN "signals_viewing_on";
  ALTER TABLE "shops" DROP COLUMN "signals_viewing_least";
  ALTER TABLE "shops" DROP COLUMN "signals_customers_on";
  ALTER TABLE "shops" DROP COLUMN "signals_customers_count";
  ALTER TABLE "shops" DROP COLUMN "signals_same_day_on";
  ALTER TABLE "shops" DROP COLUMN "signals_same_day_before";
  ALTER TABLE "shops" DROP COLUMN "signals_same_day_to";
  ALTER TABLE "shops" DROP COLUMN "signals_google_on";
  ALTER TABLE "shops" DROP COLUMN "signals_google_url";
  ALTER TABLE "shops" DROP COLUMN "signals_google_rating";
  ALTER TABLE "shops" DROP COLUMN "signals_google_count";
  ALTER TABLE "shops" DROP COLUMN "signals_place_on";
  ALTER TABLE "shops" DROP COLUMN "signals_place_address";
  ALTER TABLE "shops" DROP COLUMN "signals_place_map";
  ALTER TABLE "shops" DROP COLUMN "signals_business";
  ALTER TABLE "shops_locales" DROP COLUMN "signals_same_day_areas";
  ALTER TABLE "shops_locales" DROP COLUMN "signals_area";
  ALTER TABLE "_shops_v" DROP COLUMN "version_look_words";
  ALTER TABLE "_shops_v" DROP COLUMN "version_signals_sold_on";
  ALTER TABLE "_shops_v" DROP COLUMN "version_signals_sold_least";
  ALTER TABLE "_shops_v" DROP COLUMN "version_signals_sold_days";
  ALTER TABLE "_shops_v" DROP COLUMN "version_signals_viewing_on";
  ALTER TABLE "_shops_v" DROP COLUMN "version_signals_viewing_least";
  ALTER TABLE "_shops_v" DROP COLUMN "version_signals_customers_on";
  ALTER TABLE "_shops_v" DROP COLUMN "version_signals_customers_count";
  ALTER TABLE "_shops_v" DROP COLUMN "version_signals_same_day_on";
  ALTER TABLE "_shops_v" DROP COLUMN "version_signals_same_day_before";
  ALTER TABLE "_shops_v" DROP COLUMN "version_signals_same_day_to";
  ALTER TABLE "_shops_v" DROP COLUMN "version_signals_google_on";
  ALTER TABLE "_shops_v" DROP COLUMN "version_signals_google_url";
  ALTER TABLE "_shops_v" DROP COLUMN "version_signals_google_rating";
  ALTER TABLE "_shops_v" DROP COLUMN "version_signals_google_count";
  ALTER TABLE "_shops_v" DROP COLUMN "version_signals_place_on";
  ALTER TABLE "_shops_v" DROP COLUMN "version_signals_place_address";
  ALTER TABLE "_shops_v" DROP COLUMN "version_signals_place_map";
  ALTER TABLE "_shops_v" DROP COLUMN "version_signals_business";
  ALTER TABLE "_shops_v_locales" DROP COLUMN "version_signals_same_day_areas";
  ALTER TABLE "_shops_v_locales" DROP COLUMN "version_signals_area";
  DROP TYPE "public"."enum_shops_signals_same_day_days";
  DROP TYPE "public"."enum_shops_signals_marks";
  DROP TYPE "public"."enum_shops_signals_place_hours_days";
  DROP TYPE "public"."enum_shops_look_words";
  DROP TYPE "public"."enum_shops_signals_sold_days";
  DROP TYPE "public"."enum__shops_v_version_signals_same_day_days";
  DROP TYPE "public"."enum__shops_v_version_signals_marks";
  DROP TYPE "public"."enum__shops_v_version_signals_place_hours_days";
  DROP TYPE "public"."enum__shops_v_version_look_words";
  DROP TYPE "public"."enum__shops_v_version_signals_sold_days";`)
}

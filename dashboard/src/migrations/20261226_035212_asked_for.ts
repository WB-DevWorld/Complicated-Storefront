import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_requests_missing" AS ENUM('back', 'version', 'new');
  CREATE TYPE "public"."enum_requests_buyer" AS ENUM('retail', 'bulk', 'wholesale');
  CREATE TYPE "public"."enum_requests_channel" AS ENUM('web', 'store', 'phone', 'chat');
  CREATE TYPE "public"."enum_wants_missing" AS ENUM('back', 'version', 'new');
  CREATE TYPE "public"."enum_wants_step" AS ENUM('asked', 'buying', 'coming', 'here', 'declined');
  ALTER TYPE "public"."enum_requests_kind" ADD VALUE 'wanted';
  CREATE TABLE "wants" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"shop_id" integer NOT NULL,
  	"key" varchar,
  	"title" varchar NOT NULL,
  	"missing" "enum_wants_missing" NOT NULL,
  	"handle" varchar,
  	"product" varchar,
  	"variant" varchar,
  	"code" varchar,
  	"step" "enum_wants_step" DEFAULT 'asked' NOT NULL,
  	"expected" varchar,
  	"material" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "shops" ADD COLUMN "support_wanted" boolean DEFAULT false;
  ALTER TABLE "_shops_v" ADD COLUMN "version_support_wanted" boolean DEFAULT false;
  ALTER TABLE "requests" ADD COLUMN "want_id" integer;
  ALTER TABLE "requests" ADD COLUMN "missing" "enum_requests_missing";
  ALTER TABLE "requests" ADD COLUMN "quantity" numeric;
  ALTER TABLE "requests" ADD COLUMN "buyer" "enum_requests_buyer";
  ALTER TABLE "requests" ADD COLUMN "place" varchar;
  ALTER TABLE "requests" ADD COLUMN "needed_by" varchar;
  ALTER TABLE "requests" ADD COLUMN "channel" "enum_requests_channel";
  ALTER TABLE "requests" ADD COLUMN "told" timestamp(3) with time zone;
  ALTER TABLE "requests" ADD COLUMN "gone" boolean DEFAULT false;
  ALTER TABLE "wants" ADD CONSTRAINT "wants_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "wants_shop_idx" ON "wants" USING btree ("shop_id");
  CREATE INDEX "wants_step_idx" ON "wants" USING btree ("step");
  CREATE INDEX "wants_updated_at_idx" ON "wants" USING btree ("updated_at");
  CREATE INDEX "wants_created_at_idx" ON "wants" USING btree ("created_at");
  CREATE UNIQUE INDEX "shop_key_idx" ON "wants" USING btree ("shop_id","key");
  ALTER TABLE "requests" ADD CONSTRAINT "requests_want_id_wants_id_fk" FOREIGN KEY ("want_id") REFERENCES "public"."wants"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "requests_want_idx" ON "requests" USING btree ("want_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "wants" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "wants" CASCADE;
  ALTER TABLE "requests" DROP CONSTRAINT "requests_want_id_wants_id_fk";
  
  ALTER TABLE "requests" ALTER COLUMN "kind" SET DATA TYPE text;
  DROP TYPE "public"."enum_requests_kind";
  CREATE TYPE "public"."enum_requests_kind" AS ENUM('question', 'return', 'quote');
  ALTER TABLE "requests" ALTER COLUMN "kind" SET DATA TYPE "public"."enum_requests_kind" USING "kind"::"public"."enum_requests_kind";
  DROP INDEX "requests_want_idx";
  ALTER TABLE "shops" DROP COLUMN "support_wanted";
  ALTER TABLE "_shops_v" DROP COLUMN "version_support_wanted";
  ALTER TABLE "requests" DROP COLUMN "want_id";
  ALTER TABLE "requests" DROP COLUMN "missing";
  ALTER TABLE "requests" DROP COLUMN "quantity";
  ALTER TABLE "requests" DROP COLUMN "buyer";
  ALTER TABLE "requests" DROP COLUMN "place";
  ALTER TABLE "requests" DROP COLUMN "needed_by";
  ALTER TABLE "requests" DROP COLUMN "channel";
  ALTER TABLE "requests" DROP COLUMN "told";
  ALTER TABLE "requests" DROP COLUMN "gone";
  DROP TYPE "public"."enum_requests_missing";
  DROP TYPE "public"."enum_requests_buyer";
  DROP TYPE "public"."enum_requests_channel";
  DROP TYPE "public"."enum_wants_missing";
  DROP TYPE "public"."enum_wants_step";`)
}

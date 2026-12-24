import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_reviews_state" AS ENUM('waiting', 'shown', 'refused');
  CREATE TYPE "public"."enum_reviews_reason" AS ENUM('off-topic', 'insult', 'private', 'advert', 'fake', 'unlawful');
  CREATE TYPE "public"."enum_reviews_lang" AS ENUM('en', 'fr');
  CREATE TABLE "reviews" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"state" "enum_reviews_state" DEFAULT 'waiting' NOT NULL,
  	"reason" "enum_reviews_reason",
  	"answer" varchar,
  	"title" varchar NOT NULL,
  	"stars" numeric NOT NULL,
  	"name" varchar NOT NULL,
  	"lang" "enum_reviews_lang" NOT NULL,
  	"words" varchar NOT NULL,
  	"shop_id" integer NOT NULL,
  	"said" timestamp(3) with time zone NOT NULL,
  	"decided_by_id" integer,
  	"product" varchar NOT NULL,
  	"by" varchar NOT NULL,
  	"proof" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "shops" ADD COLUMN "selling_reviews" boolean DEFAULT false;
  ALTER TABLE "_shops_v" ADD COLUMN "version_selling_reviews" boolean DEFAULT false;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "reviews_id" integer;
  ALTER TABLE "reviews" ADD CONSTRAINT "reviews_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reviews" ADD CONSTRAINT "reviews_decided_by_id_staff_id_fk" FOREIGN KEY ("decided_by_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "reviews_state_idx" ON "reviews" USING btree ("state");
  CREATE INDEX "reviews_shop_idx" ON "reviews" USING btree ("shop_id");
  CREATE INDEX "reviews_decided_by_idx" ON "reviews" USING btree ("decided_by_id");
  CREATE INDEX "reviews_updated_at_idx" ON "reviews" USING btree ("updated_at");
  CREATE INDEX "reviews_created_at_idx" ON "reviews" USING btree ("created_at");
  CREATE UNIQUE INDEX "shop_product_by_idx" ON "reviews" USING btree ("shop_id","product","by");
  CREATE UNIQUE INDEX "shop_proof_idx" ON "reviews" USING btree ("shop_id","proof");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_reviews_fk" FOREIGN KEY ("reviews_id") REFERENCES "public"."reviews"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_reviews_id_idx" ON "payload_locked_documents_rels" USING btree ("reviews_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "reviews" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "reviews" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_reviews_fk";
  
  DROP INDEX "payload_locked_documents_rels_reviews_id_idx";
  ALTER TABLE "shops" DROP COLUMN "selling_reviews";
  ALTER TABLE "_shops_v" DROP COLUMN "version_selling_reviews";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "reviews_id";
  DROP TYPE "public"."enum_reviews_state";
  DROP TYPE "public"."enum_reviews_reason";
  DROP TYPE "public"."enum_reviews_lang";`)
}

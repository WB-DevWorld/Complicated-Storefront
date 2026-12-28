import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// "connection_sign_in_door" in "shops" and "version_connection_sign_in_door" in "_shops_v" are read by nobody any more. They stay for one
// release, so that the dashboard before this one still runs on this database. A later step drops them by hand: the list beside this file
// doesn't hold them, so `migrate:create` won't write it.
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_shop_accounts_status" AS ENUM('prepared', 'address_proof_needed', 'in_review', 'activating', 'active', 'not_approved', 'suspended', 'cancelled');
  CREATE TABLE "shop_accounts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"shop_id" integer NOT NULL,
  	"ours" boolean DEFAULT false,
  	"name" varchar NOT NULL,
  	"client_id" varchar NOT NULL,
  	"description" varchar,
  	"address" varchar NOT NULL,
  	"status" "enum_shop_accounts_status" DEFAULT 'prepared',
  	"checked_at" timestamp(3) with time zone,
  	"proof_host" varchar,
  	"proof_value" varchar,
  	"reason" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "shop_accounts_id" integer;
  ALTER TABLE "shop_accounts" ADD CONSTRAINT "shop_accounts_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "shop_accounts_shop_idx" ON "shop_accounts" USING btree ("shop_id");
  CREATE INDEX "shop_accounts_client_id_idx" ON "shop_accounts" USING btree ("client_id");
  CREATE INDEX "shop_accounts_status_idx" ON "shop_accounts" USING btree ("status");
  CREATE INDEX "shop_accounts_updated_at_idx" ON "shop_accounts" USING btree ("updated_at");
  CREATE INDEX "shop_accounts_created_at_idx" ON "shop_accounts" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_shop_accounts_fk" FOREIGN KEY ("shop_accounts_id") REFERENCES "public"."shop_accounts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_shop_accounts_id_idx" ON "payload_locked_documents_rels" USING btree ("shop_accounts_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shop_accounts" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "shop_accounts" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_shop_accounts_fk";
  
  DROP INDEX "payload_locked_documents_rels_shop_accounts_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "shop_accounts_id";
  DROP TYPE "public"."enum_shop_accounts_status";`)
}

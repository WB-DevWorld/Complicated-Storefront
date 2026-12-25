import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_domains_status" AS ENUM('waiting', 'proven', 'certificate', 'live', 'failed', 'removed');
  CREATE TYPE "public"."enum_keys_kind" AS ENUM('medusa', 'customer', 'signin');
  CREATE TYPE "public"."enum_brands_status" AS ENUM('draft', 'active', 'suspended', 'closed');
  CREATE TYPE "public"."enum_invitations_role" AS ENUM('owner', 'publisher', 'editor', 'orders');
  ALTER TYPE "public"."enum_staff_shops_role" ADD VALUE 'orders';
  ALTER TYPE "public"."enum_staff_shops_role" ADD VALUE 'owner';
  CREATE TABLE "shops_address_former" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"host" varchar
  );
  
  CREATE TABLE "_shops_v_version_address_former" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"host" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "domains" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"shop_id" integer NOT NULL,
  	"host" varchar NOT NULL,
  	"status" "enum_domains_status" DEFAULT 'waiting',
  	"main" boolean DEFAULT false,
  	"checked_at" timestamp(3) with time zone,
  	"reason" varchar,
  	"token" varchar NOT NULL,
  	"held" varchar,
  	"proven_at" timestamp(3) with time zone,
  	"missing_since" timestamp(3) with time zone,
  	"asked_at" timestamp(3) with time zone,
  	"was_live" boolean DEFAULT false,
  	"cloudflare_id" varchar,
  	"added_by_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "keys" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"shop_id" integer NOT NULL,
  	"kind" "enum_keys_kind" DEFAULT 'medusa' NOT NULL,
  	"public_half" varchar,
  	"ready" boolean DEFAULT false,
  	"setting" varchar,
  	"last" varchar,
  	"sealed" varchar,
  	"sealed_for" varchar,
  	"changed_by_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "brands" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"company" varchar,
  	"contact_name" varchar,
  	"contact_email" varchar,
  	"contact_phone" varchar,
  	"status" "enum_brands_status" DEFAULT 'active' NOT NULL,
  	"notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "history" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"words" varchar NOT NULL,
  	"who" varchar NOT NULL,
  	"shop_id" integer,
  	"brand_id" integer,
  	"what" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "closings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"shop_id" integer NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "invitations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"token_hash" varchar NOT NULL,
  	"role" "enum_invitations_role" NOT NULL,
  	"note" varchar,
  	"by_id" integer,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"withdrawn_at" timestamp(3) with time zone,
  	"used_at" timestamp(3) with time zone,
  	"used_by_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "invitations_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"shops_id" integer
  );
  
  ALTER TABLE "shops" ADD COLUMN "brand_id" integer;
  ALTER TABLE "shops" ADD COLUMN "address_ours" boolean DEFAULT false;
  ALTER TABLE "shops" ADD COLUMN "selling_discount_codes" boolean DEFAULT false;
  ALTER TABLE "shops" ADD COLUMN "connection_order_emails_host" varchar;
  ALTER TABLE "shops" ADD COLUMN "connection_order_emails_port" numeric;
  ALTER TABLE "shops" ADD COLUMN "connection_order_emails_from" varchar;
  ALTER TABLE "shops" ADD COLUMN "connection_order_emails_password_env" varchar;
  ALTER TABLE "shops" ADD COLUMN "connection_order_emails_notice_key_env" varchar;
  ALTER TABLE "shops" ADD COLUMN "connection_visitors_url_env" varchar;
  ALTER TABLE "shops" ADD COLUMN "connection_visitors_website_id" varchar;
  ALTER TABLE "_shops_v" ADD COLUMN "version_brand_id" integer;
  ALTER TABLE "_shops_v" ADD COLUMN "version_address_ours" boolean DEFAULT false;
  ALTER TABLE "_shops_v" ADD COLUMN "version_selling_discount_codes" boolean DEFAULT false;
  ALTER TABLE "_shops_v" ADD COLUMN "version_connection_order_emails_host" varchar;
  ALTER TABLE "_shops_v" ADD COLUMN "version_connection_order_emails_port" numeric;
  ALTER TABLE "_shops_v" ADD COLUMN "version_connection_order_emails_from" varchar;
  ALTER TABLE "_shops_v" ADD COLUMN "version_connection_order_emails_password_env" varchar;
  ALTER TABLE "_shops_v" ADD COLUMN "version_connection_order_emails_notice_key_env" varchar;
  ALTER TABLE "_shops_v" ADD COLUMN "version_connection_visitors_url_env" varchar;
  ALTER TABLE "_shops_v" ADD COLUMN "version_connection_visitors_website_id" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "domains_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "keys_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "brands_id" integer;
  ALTER TABLE "shops_address_former" ADD CONSTRAINT "shops_address_former_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_address_former" ADD CONSTRAINT "_shops_v_version_address_former_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "domains" ADD CONSTRAINT "domains_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "domains" ADD CONSTRAINT "domains_added_by_id_staff_id_fk" FOREIGN KEY ("added_by_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "keys" ADD CONSTRAINT "keys_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "keys" ADD CONSTRAINT "keys_changed_by_id_staff_id_fk" FOREIGN KEY ("changed_by_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "history" ADD CONSTRAINT "history_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "history" ADD CONSTRAINT "history_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "closings" ADD CONSTRAINT "closings_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "invitations" ADD CONSTRAINT "invitations_by_id_staff_id_fk" FOREIGN KEY ("by_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "invitations" ADD CONSTRAINT "invitations_used_by_id_staff_id_fk" FOREIGN KEY ("used_by_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "invitations_rels" ADD CONSTRAINT "invitations_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."invitations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "invitations_rels" ADD CONSTRAINT "invitations_rels_shops_fk" FOREIGN KEY ("shops_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "shops_address_former_order_idx" ON "shops_address_former" USING btree ("_order");
  CREATE INDEX "shops_address_former_parent_id_idx" ON "shops_address_former" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_version_address_former_order_idx" ON "_shops_v_version_address_former" USING btree ("_order");
  CREATE INDEX "_shops_v_version_address_former_parent_id_idx" ON "_shops_v_version_address_former" USING btree ("_parent_id");
  CREATE INDEX "domains_shop_idx" ON "domains" USING btree ("shop_id");
  CREATE INDEX "domains_host_idx" ON "domains" USING btree ("host");
  CREATE INDEX "domains_status_idx" ON "domains" USING btree ("status");
  CREATE UNIQUE INDEX "domains_held_idx" ON "domains" USING btree ("held");
  CREATE INDEX "domains_cloudflare_id_idx" ON "domains" USING btree ("cloudflare_id");
  CREATE INDEX "domains_added_by_idx" ON "domains" USING btree ("added_by_id");
  CREATE INDEX "domains_updated_at_idx" ON "domains" USING btree ("updated_at");
  CREATE INDEX "domains_created_at_idx" ON "domains" USING btree ("created_at");
  CREATE INDEX "keys_shop_idx" ON "keys" USING btree ("shop_id");
  CREATE INDEX "keys_changed_by_idx" ON "keys" USING btree ("changed_by_id");
  CREATE INDEX "keys_updated_at_idx" ON "keys" USING btree ("updated_at");
  CREATE INDEX "keys_created_at_idx" ON "keys" USING btree ("created_at");
  CREATE UNIQUE INDEX "shop_kind_idx" ON "keys" USING btree ("shop_id","kind");
  CREATE INDEX "brands_status_idx" ON "brands" USING btree ("status");
  CREATE INDEX "brands_updated_at_idx" ON "brands" USING btree ("updated_at");
  CREATE INDEX "brands_created_at_idx" ON "brands" USING btree ("created_at");
  CREATE INDEX "history_shop_idx" ON "history" USING btree ("shop_id");
  CREATE INDEX "history_brand_idx" ON "history" USING btree ("brand_id");
  CREATE INDEX "history_what_idx" ON "history" USING btree ("what");
  CREATE INDEX "history_updated_at_idx" ON "history" USING btree ("updated_at");
  CREATE INDEX "history_created_at_idx" ON "history" USING btree ("created_at");
  CREATE UNIQUE INDEX "closings_shop_idx" ON "closings" USING btree ("shop_id");
  CREATE INDEX "closings_updated_at_idx" ON "closings" USING btree ("updated_at");
  CREATE INDEX "closings_created_at_idx" ON "closings" USING btree ("created_at");
  CREATE UNIQUE INDEX "invitations_token_hash_idx" ON "invitations" USING btree ("token_hash");
  CREATE INDEX "invitations_by_idx" ON "invitations" USING btree ("by_id");
  CREATE INDEX "invitations_used_by_idx" ON "invitations" USING btree ("used_by_id");
  CREATE INDEX "invitations_updated_at_idx" ON "invitations" USING btree ("updated_at");
  CREATE INDEX "invitations_created_at_idx" ON "invitations" USING btree ("created_at");
  CREATE INDEX "invitations_rels_order_idx" ON "invitations_rels" USING btree ("order");
  CREATE INDEX "invitations_rels_parent_idx" ON "invitations_rels" USING btree ("parent_id");
  CREATE INDEX "invitations_rels_path_idx" ON "invitations_rels" USING btree ("path");
  CREATE INDEX "invitations_rels_shops_id_idx" ON "invitations_rels" USING btree ("shops_id");
  ALTER TABLE "shops" ADD CONSTRAINT "shops_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_shops_v" ADD CONSTRAINT "_shops_v_version_brand_id_brands_id_fk" FOREIGN KEY ("version_brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_domains_fk" FOREIGN KEY ("domains_id") REFERENCES "public"."domains"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_keys_fk" FOREIGN KEY ("keys_id") REFERENCES "public"."keys"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_brands_fk" FOREIGN KEY ("brands_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "shops_brand_idx" ON "shops" USING btree ("brand_id");
  CREATE INDEX "_shops_v_version_version_brand_idx" ON "_shops_v" USING btree ("version_brand_id");
  CREATE INDEX "payload_locked_documents_rels_domains_id_idx" ON "payload_locked_documents_rels" USING btree ("domains_id");
  CREATE INDEX "payload_locked_documents_rels_keys_id_idx" ON "payload_locked_documents_rels" USING btree ("keys_id");
  CREATE INDEX "payload_locked_documents_rels_brands_id_idx" ON "payload_locked_documents_rels" USING btree ("brands_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shops_address_former" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_shops_v_version_address_former" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "domains" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "keys" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "brands" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "history" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "closings" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "invitations" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "invitations_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "shops_address_former" CASCADE;
  DROP TABLE "_shops_v_version_address_former" CASCADE;
  DROP TABLE "domains" CASCADE;
  DROP TABLE "keys" CASCADE;
  DROP TABLE "brands" CASCADE;
  DROP TABLE "history" CASCADE;
  DROP TABLE "closings" CASCADE;
  DROP TABLE "invitations" CASCADE;
  DROP TABLE "invitations_rels" CASCADE;
  ALTER TABLE "shops" DROP CONSTRAINT "shops_brand_id_brands_id_fk";
  
  ALTER TABLE "_shops_v" DROP CONSTRAINT "_shops_v_version_brand_id_brands_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_domains_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_keys_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_brands_fk";
  
  ALTER TABLE "staff_shops" ALTER COLUMN "role" SET DATA TYPE text;
  ALTER TABLE "staff_shops" ALTER COLUMN "role" SET DEFAULT 'editor'::text;
  DROP TYPE "public"."enum_staff_shops_role";
  CREATE TYPE "public"."enum_staff_shops_role" AS ENUM('editor', 'publisher');
  ALTER TABLE "staff_shops" ALTER COLUMN "role" SET DEFAULT 'editor'::"public"."enum_staff_shops_role";
  ALTER TABLE "staff_shops" ALTER COLUMN "role" SET DATA TYPE "public"."enum_staff_shops_role" USING "role"::"public"."enum_staff_shops_role";
  DROP INDEX "shops_brand_idx";
  DROP INDEX "_shops_v_version_version_brand_idx";
  DROP INDEX "payload_locked_documents_rels_domains_id_idx";
  DROP INDEX "payload_locked_documents_rels_keys_id_idx";
  DROP INDEX "payload_locked_documents_rels_brands_id_idx";
  ALTER TABLE "shops" DROP COLUMN "brand_id";
  ALTER TABLE "shops" DROP COLUMN "address_ours";
  ALTER TABLE "shops" DROP COLUMN "selling_discount_codes";
  ALTER TABLE "shops" DROP COLUMN "connection_order_emails_host";
  ALTER TABLE "shops" DROP COLUMN "connection_order_emails_port";
  ALTER TABLE "shops" DROP COLUMN "connection_order_emails_from";
  ALTER TABLE "shops" DROP COLUMN "connection_order_emails_password_env";
  ALTER TABLE "shops" DROP COLUMN "connection_order_emails_notice_key_env";
  ALTER TABLE "shops" DROP COLUMN "connection_visitors_url_env";
  ALTER TABLE "shops" DROP COLUMN "connection_visitors_website_id";
  ALTER TABLE "_shops_v" DROP COLUMN "version_brand_id";
  ALTER TABLE "_shops_v" DROP COLUMN "version_address_ours";
  ALTER TABLE "_shops_v" DROP COLUMN "version_selling_discount_codes";
  ALTER TABLE "_shops_v" DROP COLUMN "version_connection_order_emails_host";
  ALTER TABLE "_shops_v" DROP COLUMN "version_connection_order_emails_port";
  ALTER TABLE "_shops_v" DROP COLUMN "version_connection_order_emails_from";
  ALTER TABLE "_shops_v" DROP COLUMN "version_connection_order_emails_password_env";
  ALTER TABLE "_shops_v" DROP COLUMN "version_connection_order_emails_notice_key_env";
  ALTER TABLE "_shops_v" DROP COLUMN "version_connection_visitors_url_env";
  ALTER TABLE "_shops_v" DROP COLUMN "version_connection_visitors_website_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "domains_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "keys_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "brands_id";
  DROP TYPE "public"."enum_domains_status";
  DROP TYPE "public"."enum_keys_kind";
  DROP TYPE "public"."enum_brands_status";
  DROP TYPE "public"."enum_invitations_role";`)
}

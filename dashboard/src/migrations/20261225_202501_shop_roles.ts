import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_roles_base" AS ENUM('administrator', 'manager', 'products', 'orders', 'content', 'marketing', 'support', 'fulfilment', 'publisher', 'editor');
  CREATE TABLE "roles" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"shop_id" integer NOT NULL,
  	"name" varchar NOT NULL,
  	"base" "enum_roles_base",
  	"permissions" jsonb NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "staff_shops" ALTER COLUMN "role" SET DATA TYPE text;
  ALTER TABLE "staff_shops" ALTER COLUMN "role" SET DEFAULT 'editor'::text;
  DROP TYPE "public"."enum_staff_shops_role";
  CREATE TYPE "public"."enum_staff_shops_role" AS ENUM('owner', 'administrator', 'manager', 'products', 'orders', 'content', 'marketing', 'support', 'fulfilment', 'publisher', 'editor', 'custom');
  ALTER TABLE "staff_shops" ALTER COLUMN "role" SET DEFAULT 'editor'::"public"."enum_staff_shops_role";
  ALTER TABLE "staff_shops" ALTER COLUMN "role" SET DATA TYPE "public"."enum_staff_shops_role" USING "role"::"public"."enum_staff_shops_role";
  ALTER TABLE "invitations" ALTER COLUMN "role" SET DATA TYPE text;
  DROP TYPE "public"."enum_invitations_role";
  CREATE TYPE "public"."enum_invitations_role" AS ENUM('owner', 'administrator', 'manager', 'products', 'orders', 'content', 'marketing', 'support', 'fulfilment', 'publisher', 'editor', 'custom');
  ALTER TABLE "invitations" ALTER COLUMN "role" SET DATA TYPE "public"."enum_invitations_role" USING "role"::"public"."enum_invitations_role";
  ALTER TABLE "staff_shops" ADD COLUMN "custom_id" integer;
  ALTER TABLE "staff_shops" ADD COLUMN "off" boolean DEFAULT false;
  ALTER TABLE "invitations" ADD COLUMN "custom_id" integer;
  ALTER TABLE "roles" ADD CONSTRAINT "roles_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "roles_shop_idx" ON "roles" USING btree ("shop_id");
  CREATE INDEX "roles_updated_at_idx" ON "roles" USING btree ("updated_at");
  CREATE INDEX "roles_created_at_idx" ON "roles" USING btree ("created_at");
  CREATE UNIQUE INDEX "shop_name_2_idx" ON "roles" USING btree ("shop_id","name");
  ALTER TABLE "staff_shops" ADD CONSTRAINT "staff_shops_custom_id_roles_id_fk" FOREIGN KEY ("custom_id") REFERENCES "public"."roles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "invitations" ADD CONSTRAINT "invitations_custom_id_roles_id_fk" FOREIGN KEY ("custom_id") REFERENCES "public"."roles"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "staff_shops_custom_idx" ON "staff_shops" USING btree ("custom_id");
  CREATE INDEX "invitations_custom_idx" ON "invitations" USING btree ("custom_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "roles" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "roles" CASCADE;
  ALTER TABLE "staff_shops" DROP CONSTRAINT "staff_shops_custom_id_roles_id_fk";
  
  ALTER TABLE "invitations" DROP CONSTRAINT "invitations_custom_id_roles_id_fk";
  
  ALTER TABLE "staff_shops" ALTER COLUMN "role" SET DATA TYPE text;
  ALTER TABLE "staff_shops" ALTER COLUMN "role" SET DEFAULT 'editor'::text;
  DROP TYPE "public"."enum_staff_shops_role";
  CREATE TYPE "public"."enum_staff_shops_role" AS ENUM('editor', 'publisher', 'orders', 'owner');
  ALTER TABLE "staff_shops" ALTER COLUMN "role" SET DEFAULT 'editor'::"public"."enum_staff_shops_role";
  ALTER TABLE "staff_shops" ALTER COLUMN "role" SET DATA TYPE "public"."enum_staff_shops_role" USING "role"::"public"."enum_staff_shops_role";
  ALTER TABLE "invitations" ALTER COLUMN "role" SET DATA TYPE text;
  DROP TYPE "public"."enum_invitations_role";
  CREATE TYPE "public"."enum_invitations_role" AS ENUM('owner', 'publisher', 'editor', 'orders');
  ALTER TABLE "invitations" ALTER COLUMN "role" SET DATA TYPE "public"."enum_invitations_role" USING "role"::"public"."enum_invitations_role";
  DROP INDEX "staff_shops_custom_idx";
  DROP INDEX "invitations_custom_idx";
  ALTER TABLE "staff_shops" DROP COLUMN "custom_id";
  ALTER TABLE "staff_shops" DROP COLUMN "off";
  ALTER TABLE "invitations" DROP COLUMN "custom_id";
  DROP TYPE "public"."enum_roles_base";`)
}

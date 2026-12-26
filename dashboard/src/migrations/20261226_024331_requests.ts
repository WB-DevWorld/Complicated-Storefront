import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_requests_kind" AS ENUM('question', 'return', 'quote');
  CREATE TYPE "public"."enum_requests_topic" AS ENUM('product', 'order', 'delivery', 'payment', 'return', 'other');
  CREATE TYPE "public"."enum_requests_state" AS ENUM('waiting', 'answered', 'closed');
  CREATE TYPE "public"."enum_requests_stage" AS ENUM('asked', 'agreed', 'refused', 'arrived', 'refunded');
  CREATE TYPE "public"."enum_requests_way_back" AS ENUM('brought', 'collected');
  CREATE TYPE "public"."enum_request_messages_from" AS ENUM('customer', 'staff', 'note');
  CREATE TYPE "public"."enum_request_messages_mail" AS ENUM('waiting', 'sending', 'sent', 'failed');
  CREATE TABLE "requests" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"shop_id" integer NOT NULL,
  	"ref" varchar NOT NULL,
  	"kind" "enum_requests_kind" NOT NULL,
  	"topic" "enum_requests_topic" NOT NULL,
  	"state" "enum_requests_state" NOT NULL,
  	"stage" "enum_requests_stage",
  	"agreed_at" timestamp(3) with time zone,
  	"way_back" "enum_requests_way_back",
  	"urgent" boolean DEFAULT false,
  	"name" varchar NOT NULL,
  	"email" varchar,
  	"phone" varchar,
  	"lang" varchar NOT NULL,
  	"country" varchar NOT NULL,
  	"product" varchar,
  	"product_title" varchar,
  	"order" varchar,
  	"order_own" boolean DEFAULT false,
  	"assigned_id" integer,
  	"waits" timestamp(3) with time zone,
  	"first_answer" timestamp(3) with time zone,
  	"closed_at" timestamp(3) with time zone,
  	"helped" boolean DEFAULT null,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "request_messages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"shop_id" integer NOT NULL,
  	"request_id" integer NOT NULL,
  	"from" "enum_request_messages_from" NOT NULL,
  	"words" varchar NOT NULL,
  	"who" varchar,
  	"mail" "enum_request_messages_mail",
  	"same" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ready_answers" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"words" varchar NOT NULL,
  	"shop_id" integer NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "shops" ADD COLUMN "support_on" boolean DEFAULT false;
  ALTER TABLE "shops" ADD COLUMN "support_answer_hours" numeric;
  ALTER TABLE "shops" ADD COLUMN "support_list" boolean DEFAULT false;
  ALTER TABLE "_shops_v" ADD COLUMN "version_support_on" boolean DEFAULT false;
  ALTER TABLE "_shops_v" ADD COLUMN "version_support_answer_hours" numeric;
  ALTER TABLE "_shops_v" ADD COLUMN "version_support_list" boolean DEFAULT false;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "ready_answers_id" integer;
  ALTER TABLE "requests" ADD CONSTRAINT "requests_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "requests" ADD CONSTRAINT "requests_assigned_id_staff_id_fk" FOREIGN KEY ("assigned_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "request_messages" ADD CONSTRAINT "request_messages_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "request_messages" ADD CONSTRAINT "request_messages_request_id_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."requests"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ready_answers" ADD CONSTRAINT "ready_answers_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "requests_shop_idx" ON "requests" USING btree ("shop_id");
  CREATE UNIQUE INDEX "requests_ref_idx" ON "requests" USING btree ("ref");
  CREATE INDEX "requests_state_idx" ON "requests" USING btree ("state");
  CREATE INDEX "requests_email_idx" ON "requests" USING btree ("email");
  CREATE INDEX "requests_order_idx" ON "requests" USING btree ("order");
  CREATE INDEX "requests_assigned_idx" ON "requests" USING btree ("assigned_id");
  CREATE INDEX "requests_waits_idx" ON "requests" USING btree ("waits");
  CREATE INDEX "requests_updated_at_idx" ON "requests" USING btree ("updated_at");
  CREATE INDEX "requests_created_at_idx" ON "requests" USING btree ("created_at");
  CREATE INDEX "request_messages_shop_idx" ON "request_messages" USING btree ("shop_id");
  CREATE INDEX "request_messages_request_idx" ON "request_messages" USING btree ("request_id");
  CREATE INDEX "request_messages_mail_idx" ON "request_messages" USING btree ("mail");
  CREATE INDEX "request_messages_updated_at_idx" ON "request_messages" USING btree ("updated_at");
  CREATE INDEX "request_messages_created_at_idx" ON "request_messages" USING btree ("created_at");
  CREATE UNIQUE INDEX "shop_same_idx" ON "request_messages" USING btree ("shop_id","same");
  CREATE INDEX "ready_answers_shop_idx" ON "ready_answers" USING btree ("shop_id");
  CREATE INDEX "ready_answers_updated_at_idx" ON "ready_answers" USING btree ("updated_at");
  CREATE INDEX "ready_answers_created_at_idx" ON "ready_answers" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_ready_answers_fk" FOREIGN KEY ("ready_answers_id") REFERENCES "public"."ready_answers"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_ready_answers_id_idx" ON "payload_locked_documents_rels" USING btree ("ready_answers_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "requests" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "request_messages" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "ready_answers" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "requests" CASCADE;
  DROP TABLE "request_messages" CASCADE;
  DROP TABLE "ready_answers" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_ready_answers_fk";
  
  DROP INDEX "payload_locked_documents_rels_ready_answers_id_idx";
  ALTER TABLE "shops" DROP COLUMN "support_on";
  ALTER TABLE "shops" DROP COLUMN "support_answer_hours";
  ALTER TABLE "shops" DROP COLUMN "support_list";
  ALTER TABLE "_shops_v" DROP COLUMN "version_support_on";
  ALTER TABLE "_shops_v" DROP COLUMN "version_support_answer_hours";
  ALTER TABLE "_shops_v" DROP COLUMN "version_support_list";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "ready_answers_id";
  DROP TYPE "public"."enum_requests_kind";
  DROP TYPE "public"."enum_requests_topic";
  DROP TYPE "public"."enum_requests_state";
  DROP TYPE "public"."enum_requests_stage";
  DROP TYPE "public"."enum_requests_way_back";
  DROP TYPE "public"."enum_request_messages_from";
  DROP TYPE "public"."enum_request_messages_mail";`)
}

import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_want_lines_status" AS ENUM('new', 'waiting', 'in_stock', 'on_order', 'arrived', 'told', 'closed', 'lost');
  CREATE TABLE "want_lines" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"shop_id" integer NOT NULL,
  	"want_id" integer,
  	"ref" varchar NOT NULL,
  	"sku" varchar,
  	"asked" varchar NOT NULL,
  	"town" varchar,
  	"quantity" numeric NOT NULL,
  	"customers" numeric NOT NULL,
  	"needed" varchar,
  	"buying" varchar,
  	"status" "enum_want_lines_status" DEFAULT 'new' NOT NULL,
  	"fixed" boolean DEFAULT false,
  	"material" varchar,
  	"due" varchar,
  	"problem" varchar,
  	"tried" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "wants" ADD COLUMN "sku" varchar;
  ALTER TABLE "want_lines" ADD CONSTRAINT "want_lines_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "want_lines" ADD CONSTRAINT "want_lines_want_id_wants_id_fk" FOREIGN KEY ("want_id") REFERENCES "public"."wants"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "want_lines_shop_idx" ON "want_lines" USING btree ("shop_id");
  CREATE INDEX "want_lines_want_idx" ON "want_lines" USING btree ("want_id");
  CREATE UNIQUE INDEX "want_lines_ref_idx" ON "want_lines" USING btree ("ref");
  CREATE INDEX "want_lines_status_idx" ON "want_lines" USING btree ("status");
  CREATE INDEX "want_lines_updated_at_idx" ON "want_lines" USING btree ("updated_at");
  CREATE INDEX "want_lines_created_at_idx" ON "want_lines" USING btree ("created_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "want_lines" CASCADE;
  ALTER TABLE "wants" DROP COLUMN "sku";
  DROP TYPE "public"."enum_want_lines_status";`)
}

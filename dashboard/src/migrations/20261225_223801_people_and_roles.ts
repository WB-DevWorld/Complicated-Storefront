import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "staff_shops" ADD COLUMN "until" timestamp(3) with time zone;
  ALTER TABLE "history" ADD COLUMN "staff_id" integer;
  ALTER TABLE "invitations" ADD COLUMN "until" timestamp(3) with time zone;
  ALTER TABLE "roles" ADD COLUMN "follows" varchar;
  ALTER TABLE "history" ADD CONSTRAINT "history_staff_id_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "history_staff_idx" ON "history" USING btree ("staff_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "history" DROP CONSTRAINT "history_staff_id_staff_id_fk";
  
  DROP INDEX "history_staff_idx";
  ALTER TABLE "staff_shops" DROP COLUMN "until";
  ALTER TABLE "history" DROP COLUMN "staff_id";
  ALTER TABLE "invitations" DROP COLUMN "until";
  ALTER TABLE "roles" DROP COLUMN "follows";`)
}

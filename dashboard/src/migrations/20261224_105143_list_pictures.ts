import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shops_search_lists" ADD COLUMN "picture_id" integer;
  ALTER TABLE "_shops_v_version_search_lists" ADD COLUMN "picture_id" integer;
  ALTER TABLE "shops_search_lists" ADD CONSTRAINT "shops_search_lists_picture_id_pictures_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."pictures"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_shops_v_version_search_lists" ADD CONSTRAINT "_shops_v_version_search_lists_picture_id_pictures_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."pictures"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "shops_search_lists_picture_idx" ON "shops_search_lists" USING btree ("picture_id");
  CREATE INDEX "_shops_v_version_search_lists_picture_idx" ON "_shops_v_version_search_lists" USING btree ("picture_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shops_search_lists" DROP CONSTRAINT "shops_search_lists_picture_id_pictures_id_fk";
  
  ALTER TABLE "_shops_v_version_search_lists" DROP CONSTRAINT "_shops_v_version_search_lists_picture_id_pictures_id_fk";
  
  DROP INDEX "shops_search_lists_picture_idx";
  DROP INDEX "_shops_v_version_search_lists_picture_idx";
  ALTER TABLE "shops_search_lists" DROP COLUMN "picture_id";
  ALTER TABLE "_shops_v_version_search_lists" DROP COLUMN "picture_id";`)
}

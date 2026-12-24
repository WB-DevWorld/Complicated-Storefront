import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_shops_selling_delivery_rider_regions" AS ENUM('Ahafo', 'Ashanti', 'Bono', 'Bono East', 'Central', 'Eastern', 'Greater Accra', 'North East', 'Northern', 'Oti', 'Savannah', 'Upper East', 'Upper West', 'Volta', 'Western', 'Western North');
  CREATE TYPE "public"."enum__shops_v_version_selling_delivery_rider_regions" AS ENUM('Ahafo', 'Ashanti', 'Bono', 'Bono East', 'Central', 'Eastern', 'Greater Accra', 'North East', 'Northern', 'Oti', 'Savannah', 'Upper East', 'Upper West', 'Volta', 'Western', 'Western North');
  CREATE TABLE "shops_selling_delivery_rider_regions" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_shops_selling_delivery_rider_regions",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_shops_v_version_selling_delivery_rider_regions" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__shops_v_version_selling_delivery_rider_regions",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  ALTER TABLE "shops" ADD COLUMN "selling_delivery_order" boolean DEFAULT true;
  ALTER TABLE "shops" ADD COLUMN "selling_delivery_rider" boolean DEFAULT true;
  ALTER TABLE "_shops_v" ADD COLUMN "version_selling_delivery_order" boolean DEFAULT true;
  ALTER TABLE "_shops_v" ADD COLUMN "version_selling_delivery_rider" boolean DEFAULT true;
  ALTER TABLE "shops_selling_delivery_rider_regions" ADD CONSTRAINT "shops_selling_delivery_rider_regions_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_selling_delivery_rider_regions" ADD CONSTRAINT "_shops_v_version_selling_delivery_rider_regions_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "shops_selling_delivery_rider_regions_order_idx" ON "shops_selling_delivery_rider_regions" USING btree ("order");
  CREATE INDEX "shops_selling_delivery_rider_regions_parent_idx" ON "shops_selling_delivery_rider_regions" USING btree ("parent_id");
  CREATE INDEX "_shops_v_version_selling_delivery_rider_regions_order_idx" ON "_shops_v_version_selling_delivery_rider_regions" USING btree ("order");
  CREATE INDEX "_shops_v_version_selling_delivery_rider_regions_parent_idx" ON "_shops_v_version_selling_delivery_rider_regions" USING btree ("parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "shops_selling_delivery_rider_regions" CASCADE;
  DROP TABLE "_shops_v_version_selling_delivery_rider_regions" CASCADE;
  ALTER TABLE "shops" DROP COLUMN "selling_delivery_order";
  ALTER TABLE "shops" DROP COLUMN "selling_delivery_rider";
  ALTER TABLE "_shops_v" DROP COLUMN "version_selling_delivery_order";
  ALTER TABLE "_shops_v" DROP COLUMN "version_selling_delivery_rider";
  DROP TYPE "public"."enum_shops_selling_delivery_rider_regions";
  DROP TYPE "public"."enum__shops_v_version_selling_delivery_rider_regions";`)
}

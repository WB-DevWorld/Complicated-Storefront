import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_shops_look_design" AS ENUM('market', 'studio', 'bloom', 'volt', 'folio', 'clay');
  CREATE TYPE "public"."enum__shops_v_version_look_design" AS ENUM('market', 'studio', 'bloom', 'volt', 'folio', 'clay');
  ALTER TYPE "public"."enum_shops_look_fonts" ADD VALUE 'urbanist-worksans';
  ALTER TYPE "public"."enum_shops_look_fonts" ADD VALUE 'figtree';
  ALTER TYPE "public"."enum_shops_look_fonts" ADD VALUE 'instrument-cabin';
  ALTER TYPE "public"."enum_shops_look_fonts" ADD VALUE 'figtree-inter';
  ALTER TYPE "public"."enum_shops_look_fonts" ADD VALUE 'albert-sans';
  ALTER TYPE "public"."enum__shops_v_version_look_fonts" ADD VALUE 'urbanist-worksans';
  ALTER TYPE "public"."enum__shops_v_version_look_fonts" ADD VALUE 'figtree';
  ALTER TYPE "public"."enum__shops_v_version_look_fonts" ADD VALUE 'instrument-cabin';
  ALTER TYPE "public"."enum__shops_v_version_look_fonts" ADD VALUE 'figtree-inter';
  ALTER TYPE "public"."enum__shops_v_version_look_fonts" ADD VALUE 'albert-sans';
  ALTER TABLE "shops" ADD COLUMN "look_design" "enum_shops_look_design" DEFAULT 'market';
  ALTER TABLE "_shops_v" ADD COLUMN "version_look_design" "enum__shops_v_version_look_design" DEFAULT 'market';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shops" ALTER COLUMN "look_fonts" SET DATA TYPE text;
  ALTER TABLE "shops" ALTER COLUMN "look_fonts" SET DEFAULT 'system'::text;
  DROP TYPE "public"."enum_shops_look_fonts";
  CREATE TYPE "public"."enum_shops_look_fonts" AS ENUM('system', 'mulish-worksans');
  ALTER TABLE "shops" ALTER COLUMN "look_fonts" SET DEFAULT 'system'::"public"."enum_shops_look_fonts";
  ALTER TABLE "shops" ALTER COLUMN "look_fonts" SET DATA TYPE "public"."enum_shops_look_fonts" USING "look_fonts"::"public"."enum_shops_look_fonts";
  ALTER TABLE "_shops_v" ALTER COLUMN "version_look_fonts" SET DATA TYPE text;
  ALTER TABLE "_shops_v" ALTER COLUMN "version_look_fonts" SET DEFAULT 'system'::text;
  DROP TYPE "public"."enum__shops_v_version_look_fonts";
  CREATE TYPE "public"."enum__shops_v_version_look_fonts" AS ENUM('system', 'mulish-worksans');
  ALTER TABLE "_shops_v" ALTER COLUMN "version_look_fonts" SET DEFAULT 'system'::"public"."enum__shops_v_version_look_fonts";
  ALTER TABLE "_shops_v" ALTER COLUMN "version_look_fonts" SET DATA TYPE "public"."enum__shops_v_version_look_fonts" USING "version_look_fonts"::"public"."enum__shops_v_version_look_fonts";
  ALTER TABLE "shops" DROP COLUMN "look_design";
  ALTER TABLE "_shops_v" DROP COLUMN "version_look_design";
  DROP TYPE "public"."enum_shops_look_design";
  DROP TYPE "public"."enum__shops_v_version_look_design";`)
}

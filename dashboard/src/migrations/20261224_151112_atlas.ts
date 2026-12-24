import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_shops_look_design" ADD VALUE 'atlas';
  ALTER TYPE "public"."enum_shops_look_fonts" ADD VALUE 'plex-sans';
  ALTER TYPE "public"."enum__shops_v_version_look_design" ADD VALUE 'atlas';
  ALTER TYPE "public"."enum__shops_v_version_look_fonts" ADD VALUE 'plex-sans';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shops" ALTER COLUMN "look_design" SET DATA TYPE text;
  ALTER TABLE "shops" ALTER COLUMN "look_design" SET DEFAULT 'market'::text;
  DROP TYPE "public"."enum_shops_look_design";
  CREATE TYPE "public"."enum_shops_look_design" AS ENUM('market', 'studio', 'bloom', 'volt', 'folio', 'clay');
  ALTER TABLE "shops" ALTER COLUMN "look_design" SET DEFAULT 'market'::"public"."enum_shops_look_design";
  ALTER TABLE "shops" ALTER COLUMN "look_design" SET DATA TYPE "public"."enum_shops_look_design" USING "look_design"::"public"."enum_shops_look_design";
  ALTER TABLE "shops" ALTER COLUMN "look_fonts" SET DATA TYPE text;
  ALTER TABLE "shops" ALTER COLUMN "look_fonts" SET DEFAULT 'system'::text;
  DROP TYPE "public"."enum_shops_look_fonts";
  CREATE TYPE "public"."enum_shops_look_fonts" AS ENUM('system', 'mulish-worksans', 'urbanist-worksans', 'figtree', 'instrument-cabin', 'figtree-inter', 'albert-sans');
  ALTER TABLE "shops" ALTER COLUMN "look_fonts" SET DEFAULT 'system'::"public"."enum_shops_look_fonts";
  ALTER TABLE "shops" ALTER COLUMN "look_fonts" SET DATA TYPE "public"."enum_shops_look_fonts" USING "look_fonts"::"public"."enum_shops_look_fonts";
  ALTER TABLE "_shops_v" ALTER COLUMN "version_look_design" SET DATA TYPE text;
  ALTER TABLE "_shops_v" ALTER COLUMN "version_look_design" SET DEFAULT 'market'::text;
  DROP TYPE "public"."enum__shops_v_version_look_design";
  CREATE TYPE "public"."enum__shops_v_version_look_design" AS ENUM('market', 'studio', 'bloom', 'volt', 'folio', 'clay');
  ALTER TABLE "_shops_v" ALTER COLUMN "version_look_design" SET DEFAULT 'market'::"public"."enum__shops_v_version_look_design";
  ALTER TABLE "_shops_v" ALTER COLUMN "version_look_design" SET DATA TYPE "public"."enum__shops_v_version_look_design" USING "version_look_design"::"public"."enum__shops_v_version_look_design";
  ALTER TABLE "_shops_v" ALTER COLUMN "version_look_fonts" SET DATA TYPE text;
  ALTER TABLE "_shops_v" ALTER COLUMN "version_look_fonts" SET DEFAULT 'system'::text;
  DROP TYPE "public"."enum__shops_v_version_look_fonts";
  CREATE TYPE "public"."enum__shops_v_version_look_fonts" AS ENUM('system', 'mulish-worksans', 'urbanist-worksans', 'figtree', 'instrument-cabin', 'figtree-inter', 'albert-sans');
  ALTER TABLE "_shops_v" ALTER COLUMN "version_look_fonts" SET DEFAULT 'system'::"public"."enum__shops_v_version_look_fonts";
  ALTER TABLE "_shops_v" ALTER COLUMN "version_look_fonts" SET DATA TYPE "public"."enum__shops_v_version_look_fonts" USING "version_look_fonts"::"public"."enum__shops_v_version_look_fonts";`)
}

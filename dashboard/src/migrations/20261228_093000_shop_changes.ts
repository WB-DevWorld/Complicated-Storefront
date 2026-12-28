import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Written by hand. Notes which shop every change belongs to, so that a shop's server can ask what changed
 * (src/on-demand.ts). The database does it, because some changes never pass through the forms: a domain's step,
 * a key that is locked again, a shop brought back from a copy. Lines are only added, so two changes never wait
 * for each other. `xid` is the number of the change's own transaction. Payload doesn't know the table.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  CREATE TABLE "shop_changes" ("xid" xid8 NOT NULL DEFAULT pg_current_xact_id(), "shop_id" integer NOT NULL, "at" timestamptz NOT NULL DEFAULT now(), PRIMARY KEY ("xid", "shop_id"));
  CREATE INDEX "shop_changes_shop_idx" ON "shop_changes" ("shop_id", "xid");
  CREATE FUNCTION "note_shop_change"() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN
    IF TG_OP <> 'INSERT' THEN INSERT INTO "shop_changes" ("shop_id") SELECT (to_jsonb(OLD) ->> TG_ARGV[0])::integer WHERE to_jsonb(OLD) ->> TG_ARGV[0] IS NOT NULL ON CONFLICT DO NOTHING; END IF;
    IF TG_OP <> 'DELETE' THEN INSERT INTO "shop_changes" ("shop_id") SELECT (to_jsonb(NEW) ->> TG_ARGV[0])::integer WHERE to_jsonb(NEW) ->> TG_ARGV[0] IS NOT NULL ON CONFLICT DO NOTHING; END IF;
    RETURN NULL;
  END $$;
  CREATE FUNCTION "note_brand_change"() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN
    INSERT INTO "shop_changes" ("shop_id") SELECT "parent_id" FROM "_shops_v" WHERE "latest" AND "version_brand_id" = NEW."id" AND "parent_id" IS NOT NULL UNION SELECT "id" FROM "shops" WHERE "brand_id" = NEW."id" ON CONFLICT DO NOTHING;
    RETURN NULL;
  END $$;
  CREATE TRIGGER "note_shop_change" AFTER INSERT OR UPDATE OR DELETE ON "shops" FOR EACH ROW EXECUTE FUNCTION "note_shop_change"('id');
  CREATE TRIGGER "note_shop_change" AFTER INSERT OR UPDATE OR DELETE ON "pages" FOR EACH ROW EXECUTE FUNCTION "note_shop_change"('shop_id');
  CREATE TRIGGER "note_shop_change" AFTER INSERT OR UPDATE OR DELETE ON "articles" FOR EACH ROW EXECUTE FUNCTION "note_shop_change"('shop_id');
  CREATE TRIGGER "note_shop_change" AFTER INSERT OR UPDATE OR DELETE ON "menus" FOR EACH ROW EXECUTE FUNCTION "note_shop_change"('shop_id');
  CREATE TRIGGER "note_shop_change" AFTER INSERT OR UPDATE OR DELETE ON "pictures" FOR EACH ROW EXECUTE FUNCTION "note_shop_change"('shop_id');
  CREATE TRIGGER "note_shop_change" AFTER INSERT OR UPDATE OR DELETE ON "keys" FOR EACH ROW EXECUTE FUNCTION "note_shop_change"('shop_id');
  CREATE TRIGGER "note_shop_change" AFTER INSERT OR UPDATE OR DELETE ON "topics" FOR EACH ROW EXECUTE FUNCTION "note_shop_change"('shop_id');
  CREATE TRIGGER "note_shop_change" AFTER INSERT OR UPDATE OR DELETE ON "shop_access" FOR EACH ROW EXECUTE FUNCTION "note_shop_change"('shop_id');
  CREATE TRIGGER "note_shop_change" AFTER INSERT OR UPDATE OR DELETE ON "closings" FOR EACH ROW EXECUTE FUNCTION "note_shop_change"('shop_id');
  -- Every hour a domain is looked up again. That alone changes nothing for customers.
  CREATE TRIGGER "note_shop_change" AFTER INSERT OR DELETE ON "domains" FOR EACH ROW EXECUTE FUNCTION "note_shop_change"('shop_id');
  CREATE TRIGGER "note_shop_change_in" AFTER UPDATE ON "domains" FOR EACH ROW WHEN ((OLD."shop_id", OLD."host", OLD."status", OLD."main", OLD."was_live") IS DISTINCT FROM (NEW."shop_id", NEW."host", NEW."status", NEW."main", NEW."was_live")) EXECUTE FUNCTION "note_shop_change"('shop_id');
  -- Which brand a shop belongs to counts in a draft already, and a brand that stops closes its shops.
  CREATE TRIGGER "note_shop_change" AFTER INSERT OR UPDATE OR DELETE ON "_shops_v" FOR EACH ROW EXECUTE FUNCTION "note_shop_change"('parent_id');
  CREATE TRIGGER "note_brand_change" AFTER UPDATE ON "brands" FOR EACH ROW WHEN (OLD."status" IS DISTINCT FROM NEW."status") EXECUTE FUNCTION "note_brand_change"();`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  DROP TRIGGER "note_brand_change" ON "brands";
  DROP TRIGGER "note_shop_change_in" ON "domains";
  DROP TRIGGER "note_shop_change" ON "shops"; DROP TRIGGER "note_shop_change" ON "pages"; DROP TRIGGER "note_shop_change" ON "articles"; DROP TRIGGER "note_shop_change" ON "menus";
  DROP TRIGGER "note_shop_change" ON "pictures"; DROP TRIGGER "note_shop_change" ON "keys"; DROP TRIGGER "note_shop_change" ON "topics"; DROP TRIGGER "note_shop_change" ON "shop_access";
  DROP TRIGGER "note_shop_change" ON "closings"; DROP TRIGGER "note_shop_change" ON "domains"; DROP TRIGGER "note_shop_change" ON "_shops_v";
  DROP FUNCTION "note_brand_change"(); DROP FUNCTION "note_shop_change"(); DROP TABLE "shop_changes";`)
}

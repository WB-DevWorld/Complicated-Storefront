import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."_locales" AS ENUM('en', 'fr');
  CREATE TYPE "public"."enum_shops_selling_languages" AS ENUM('en', 'fr');
  CREATE TYPE "public"."enum_shops_selling_checkout_countries" AS ENUM('af', 'ax', 'al', 'dz', 'as', 'ad', 'ao', 'ai', 'aq', 'ag', 'ar', 'am', 'aw', 'ac', 'au', 'at', 'az', 'bs', 'bh', 'bd', 'bb', 'by', 'be', 'bz', 'bj', 'bm', 'bt', 'bo', 'bq', 'ba', 'bw', 'bv', 'br', 'io', 'vg', 'bn', 'bg', 'bf', 'bi', 'cv', 'kh', 'cm', 'ca', 'ky', 'cf', 'td', 'cl', 'cn', 'cx', 'cc', 'co', 'km', 'ck', 'cr', 'hr', 'cu', 'cw', 'cy', 'cz', 'cd', 'dk', 'dj', 'dm', 'do', 'tl', 'ec', 'eg', 'sv', 'gq', 'er', 'ee', 'sz', 'et', 'fk', 'fo', 'fj', 'fi', 'fr', 'gf', 'pf', 'tf', 'ga', 'gm', 'ge', 'de', 'gh', 'gi', 'gr', 'gl', 'gd', 'gp', 'gu', 'gt', 'gg', 'gn', 'gw', 'gy', 'ht', 'hm', 'hn', 'hk', 'hu', 'is', 'in', 'id', 'ir', 'iq', 'ie', 'im', 'il', 'it', 'ci', 'jm', 'jp', 'je', 'jo', 'kz', 'ke', 'ki', 'xk', 'kw', 'kg', 'la', 'lv', 'lb', 'ls', 'lr', 'ly', 'li', 'lt', 'lu', 'mo', 'mg', 'mw', 'my', 'mv', 'ml', 'mt', 'mh', 'mq', 'mr', 'mu', 'yt', 'mx', 'fm', 'md', 'mc', 'mn', 'me', 'ms', 'ma', 'mz', 'mm', 'na', 'nr', 'np', 'nl', 'nc', 'nz', 'ni', 'ne', 'ng', 'nu', 'nf', 'kp', 'mk', 'mp', 'no', 'om', 'pk', 'pw', 'ps', 'pa', 'pg', 'py', 'pe', 'ph', 'pn', 'pl', 'pt', 'pr', 'qa', 'cg', 're', 'ro', 'ru', 'rw', 'bl', 'sh', 'kn', 'lc', 'mf', 'pm', 'vc', 'ws', 'sm', 'st', 'sa', 'sn', 'rs', 'sc', 'sl', 'sg', 'sx', 'sk', 'si', 'sb', 'so', 'za', 'gs', 'kr', 'ss', 'es', 'lk', 'sd', 'sr', 'sj', 'se', 'ch', 'sy', 'tw', 'tj', 'tz', 'th', 'tg', 'tk', 'to', 'tt', 'ta', 'tn', 'tr', 'tm', 'tc', 'tv', 'um', 'vi', 'ug', 'ua', 'ae', 'gb', 'us', 'uy', 'uz', 'vu', 'va', 've', 'vn', 'wf', 'eh', 'ye', 'zm', 'zw');
  CREATE TYPE "public"."enum_shops_selling_indexed_countries" AS ENUM('af', 'ax', 'al', 'dz', 'as', 'ad', 'ao', 'ai', 'aq', 'ag', 'ar', 'am', 'aw', 'ac', 'au', 'at', 'az', 'bs', 'bh', 'bd', 'bb', 'by', 'be', 'bz', 'bj', 'bm', 'bt', 'bo', 'bq', 'ba', 'bw', 'bv', 'br', 'io', 'vg', 'bn', 'bg', 'bf', 'bi', 'cv', 'kh', 'cm', 'ca', 'ky', 'cf', 'td', 'cl', 'cn', 'cx', 'cc', 'co', 'km', 'ck', 'cr', 'hr', 'cu', 'cw', 'cy', 'cz', 'cd', 'dk', 'dj', 'dm', 'do', 'tl', 'ec', 'eg', 'sv', 'gq', 'er', 'ee', 'sz', 'et', 'fk', 'fo', 'fj', 'fi', 'fr', 'gf', 'pf', 'tf', 'ga', 'gm', 'ge', 'de', 'gh', 'gi', 'gr', 'gl', 'gd', 'gp', 'gu', 'gt', 'gg', 'gn', 'gw', 'gy', 'ht', 'hm', 'hn', 'hk', 'hu', 'is', 'in', 'id', 'ir', 'iq', 'ie', 'im', 'il', 'it', 'ci', 'jm', 'jp', 'je', 'jo', 'kz', 'ke', 'ki', 'xk', 'kw', 'kg', 'la', 'lv', 'lb', 'ls', 'lr', 'ly', 'li', 'lt', 'lu', 'mo', 'mg', 'mw', 'my', 'mv', 'ml', 'mt', 'mh', 'mq', 'mr', 'mu', 'yt', 'mx', 'fm', 'md', 'mc', 'mn', 'me', 'ms', 'ma', 'mz', 'mm', 'na', 'nr', 'np', 'nl', 'nc', 'nz', 'ni', 'ne', 'ng', 'nu', 'nf', 'kp', 'mk', 'mp', 'no', 'om', 'pk', 'pw', 'ps', 'pa', 'pg', 'py', 'pe', 'ph', 'pn', 'pl', 'pt', 'pr', 'qa', 'cg', 're', 'ro', 'ru', 'rw', 'bl', 'sh', 'kn', 'lc', 'mf', 'pm', 'vc', 'ws', 'sm', 'st', 'sa', 'sn', 'rs', 'sc', 'sl', 'sg', 'sx', 'sk', 'si', 'sb', 'so', 'za', 'gs', 'kr', 'ss', 'es', 'lk', 'sd', 'sr', 'sj', 'se', 'ch', 'sy', 'tw', 'tj', 'tz', 'th', 'tg', 'tk', 'to', 'tt', 'ta', 'tn', 'tr', 'tm', 'tc', 'tv', 'um', 'vi', 'ug', 'ua', 'ae', 'gb', 'us', 'uy', 'uz', 'vu', 'va', 've', 'vn', 'wf', 'eh', 'ye', 'zm', 'zw');
  CREATE TYPE "public"."enum_shops_selling_excluded_countries" AS ENUM('af', 'ax', 'al', 'dz', 'as', 'ad', 'ao', 'ai', 'aq', 'ag', 'ar', 'am', 'aw', 'ac', 'au', 'at', 'az', 'bs', 'bh', 'bd', 'bb', 'by', 'be', 'bz', 'bj', 'bm', 'bt', 'bo', 'bq', 'ba', 'bw', 'bv', 'br', 'io', 'vg', 'bn', 'bg', 'bf', 'bi', 'cv', 'kh', 'cm', 'ca', 'ky', 'cf', 'td', 'cl', 'cn', 'cx', 'cc', 'co', 'km', 'ck', 'cr', 'hr', 'cu', 'cw', 'cy', 'cz', 'cd', 'dk', 'dj', 'dm', 'do', 'tl', 'ec', 'eg', 'sv', 'gq', 'er', 'ee', 'sz', 'et', 'fk', 'fo', 'fj', 'fi', 'fr', 'gf', 'pf', 'tf', 'ga', 'gm', 'ge', 'de', 'gh', 'gi', 'gr', 'gl', 'gd', 'gp', 'gu', 'gt', 'gg', 'gn', 'gw', 'gy', 'ht', 'hm', 'hn', 'hk', 'hu', 'is', 'in', 'id', 'ir', 'iq', 'ie', 'im', 'il', 'it', 'ci', 'jm', 'jp', 'je', 'jo', 'kz', 'ke', 'ki', 'xk', 'kw', 'kg', 'la', 'lv', 'lb', 'ls', 'lr', 'ly', 'li', 'lt', 'lu', 'mo', 'mg', 'mw', 'my', 'mv', 'ml', 'mt', 'mh', 'mq', 'mr', 'mu', 'yt', 'mx', 'fm', 'md', 'mc', 'mn', 'me', 'ms', 'ma', 'mz', 'mm', 'na', 'nr', 'np', 'nl', 'nc', 'nz', 'ni', 'ne', 'ng', 'nu', 'nf', 'kp', 'mk', 'mp', 'no', 'om', 'pk', 'pw', 'ps', 'pa', 'pg', 'py', 'pe', 'ph', 'pn', 'pl', 'pt', 'pr', 'qa', 'cg', 're', 'ro', 'ru', 'rw', 'bl', 'sh', 'kn', 'lc', 'mf', 'pm', 'vc', 'ws', 'sm', 'st', 'sa', 'sn', 'rs', 'sc', 'sl', 'sg', 'sx', 'sk', 'si', 'sb', 'so', 'za', 'gs', 'kr', 'ss', 'es', 'lk', 'sd', 'sr', 'sj', 'se', 'ch', 'sy', 'tw', 'tj', 'tz', 'th', 'tg', 'tk', 'to', 'tt', 'ta', 'tn', 'tr', 'tm', 'tc', 'tv', 'um', 'vi', 'ug', 'ua', 'ae', 'gb', 'us', 'uy', 'uz', 'vu', 'va', 've', 'vn', 'wf', 'eh', 'ye', 'zm', 'zw');
  CREATE TYPE "public"."enum_shops_selling_country_languages_languages" AS ENUM('en', 'fr');
  CREATE TYPE "public"."enum_shops_selling_country_languages_country" AS ENUM('af', 'ax', 'al', 'dz', 'as', 'ad', 'ao', 'ai', 'aq', 'ag', 'ar', 'am', 'aw', 'ac', 'au', 'at', 'az', 'bs', 'bh', 'bd', 'bb', 'by', 'be', 'bz', 'bj', 'bm', 'bt', 'bo', 'bq', 'ba', 'bw', 'bv', 'br', 'io', 'vg', 'bn', 'bg', 'bf', 'bi', 'cv', 'kh', 'cm', 'ca', 'ky', 'cf', 'td', 'cl', 'cn', 'cx', 'cc', 'co', 'km', 'ck', 'cr', 'hr', 'cu', 'cw', 'cy', 'cz', 'cd', 'dk', 'dj', 'dm', 'do', 'tl', 'ec', 'eg', 'sv', 'gq', 'er', 'ee', 'sz', 'et', 'fk', 'fo', 'fj', 'fi', 'fr', 'gf', 'pf', 'tf', 'ga', 'gm', 'ge', 'de', 'gh', 'gi', 'gr', 'gl', 'gd', 'gp', 'gu', 'gt', 'gg', 'gn', 'gw', 'gy', 'ht', 'hm', 'hn', 'hk', 'hu', 'is', 'in', 'id', 'ir', 'iq', 'ie', 'im', 'il', 'it', 'ci', 'jm', 'jp', 'je', 'jo', 'kz', 'ke', 'ki', 'xk', 'kw', 'kg', 'la', 'lv', 'lb', 'ls', 'lr', 'ly', 'li', 'lt', 'lu', 'mo', 'mg', 'mw', 'my', 'mv', 'ml', 'mt', 'mh', 'mq', 'mr', 'mu', 'yt', 'mx', 'fm', 'md', 'mc', 'mn', 'me', 'ms', 'ma', 'mz', 'mm', 'na', 'nr', 'np', 'nl', 'nc', 'nz', 'ni', 'ne', 'ng', 'nu', 'nf', 'kp', 'mk', 'mp', 'no', 'om', 'pk', 'pw', 'ps', 'pa', 'pg', 'py', 'pe', 'ph', 'pn', 'pl', 'pt', 'pr', 'qa', 'cg', 're', 'ro', 'ru', 'rw', 'bl', 'sh', 'kn', 'lc', 'mf', 'pm', 'vc', 'ws', 'sm', 'st', 'sa', 'sn', 'rs', 'sc', 'sl', 'sg', 'sx', 'sk', 'si', 'sb', 'so', 'za', 'gs', 'kr', 'ss', 'es', 'lk', 'sd', 'sr', 'sj', 'se', 'ch', 'sy', 'tw', 'tj', 'tz', 'th', 'tg', 'tk', 'to', 'tt', 'ta', 'tn', 'tr', 'tm', 'tc', 'tv', 'um', 'vi', 'ug', 'ua', 'ae', 'gb', 'us', 'uy', 'uz', 'vu', 'va', 've', 'vn', 'wf', 'eh', 'ye', 'zm', 'zw');
  CREATE TYPE "public"."enum_shops_look_fonts" AS ENUM('system', 'mulish-worksans');
  CREATE TYPE "public"."enum_shops_selling_default_language" AS ENUM('en', 'fr');
  CREATE TYPE "public"."enum_shops_selling_catalogue_language" AS ENUM('en', 'fr');
  CREATE TYPE "public"."enum_shops_selling_price_country" AS ENUM('af', 'ax', 'al', 'dz', 'as', 'ad', 'ao', 'ai', 'aq', 'ag', 'ar', 'am', 'aw', 'ac', 'au', 'at', 'az', 'bs', 'bh', 'bd', 'bb', 'by', 'be', 'bz', 'bj', 'bm', 'bt', 'bo', 'bq', 'ba', 'bw', 'bv', 'br', 'io', 'vg', 'bn', 'bg', 'bf', 'bi', 'cv', 'kh', 'cm', 'ca', 'ky', 'cf', 'td', 'cl', 'cn', 'cx', 'cc', 'co', 'km', 'ck', 'cr', 'hr', 'cu', 'cw', 'cy', 'cz', 'cd', 'dk', 'dj', 'dm', 'do', 'tl', 'ec', 'eg', 'sv', 'gq', 'er', 'ee', 'sz', 'et', 'fk', 'fo', 'fj', 'fi', 'fr', 'gf', 'pf', 'tf', 'ga', 'gm', 'ge', 'de', 'gh', 'gi', 'gr', 'gl', 'gd', 'gp', 'gu', 'gt', 'gg', 'gn', 'gw', 'gy', 'ht', 'hm', 'hn', 'hk', 'hu', 'is', 'in', 'id', 'ir', 'iq', 'ie', 'im', 'il', 'it', 'ci', 'jm', 'jp', 'je', 'jo', 'kz', 'ke', 'ki', 'xk', 'kw', 'kg', 'la', 'lv', 'lb', 'ls', 'lr', 'ly', 'li', 'lt', 'lu', 'mo', 'mg', 'mw', 'my', 'mv', 'ml', 'mt', 'mh', 'mq', 'mr', 'mu', 'yt', 'mx', 'fm', 'md', 'mc', 'mn', 'me', 'ms', 'ma', 'mz', 'mm', 'na', 'nr', 'np', 'nl', 'nc', 'nz', 'ni', 'ne', 'ng', 'nu', 'nf', 'kp', 'mk', 'mp', 'no', 'om', 'pk', 'pw', 'ps', 'pa', 'pg', 'py', 'pe', 'ph', 'pn', 'pl', 'pt', 'pr', 'qa', 'cg', 're', 'ro', 'ru', 'rw', 'bl', 'sh', 'kn', 'lc', 'mf', 'pm', 'vc', 'ws', 'sm', 'st', 'sa', 'sn', 'rs', 'sc', 'sl', 'sg', 'sx', 'sk', 'si', 'sb', 'so', 'za', 'gs', 'kr', 'ss', 'es', 'lk', 'sd', 'sr', 'sj', 'se', 'ch', 'sy', 'tw', 'tj', 'tz', 'th', 'tg', 'tk', 'to', 'tt', 'ta', 'tn', 'tr', 'tm', 'tc', 'tv', 'um', 'vi', 'ug', 'ua', 'ae', 'gb', 'us', 'uy', 'uz', 'vu', 'va', 've', 'vn', 'wf', 'eh', 'ye', 'zm', 'zw');
  CREATE TYPE "public"."enum_shops_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__shops_v_version_selling_languages" AS ENUM('en', 'fr');
  CREATE TYPE "public"."enum__shops_v_version_selling_checkout_countries" AS ENUM('af', 'ax', 'al', 'dz', 'as', 'ad', 'ao', 'ai', 'aq', 'ag', 'ar', 'am', 'aw', 'ac', 'au', 'at', 'az', 'bs', 'bh', 'bd', 'bb', 'by', 'be', 'bz', 'bj', 'bm', 'bt', 'bo', 'bq', 'ba', 'bw', 'bv', 'br', 'io', 'vg', 'bn', 'bg', 'bf', 'bi', 'cv', 'kh', 'cm', 'ca', 'ky', 'cf', 'td', 'cl', 'cn', 'cx', 'cc', 'co', 'km', 'ck', 'cr', 'hr', 'cu', 'cw', 'cy', 'cz', 'cd', 'dk', 'dj', 'dm', 'do', 'tl', 'ec', 'eg', 'sv', 'gq', 'er', 'ee', 'sz', 'et', 'fk', 'fo', 'fj', 'fi', 'fr', 'gf', 'pf', 'tf', 'ga', 'gm', 'ge', 'de', 'gh', 'gi', 'gr', 'gl', 'gd', 'gp', 'gu', 'gt', 'gg', 'gn', 'gw', 'gy', 'ht', 'hm', 'hn', 'hk', 'hu', 'is', 'in', 'id', 'ir', 'iq', 'ie', 'im', 'il', 'it', 'ci', 'jm', 'jp', 'je', 'jo', 'kz', 'ke', 'ki', 'xk', 'kw', 'kg', 'la', 'lv', 'lb', 'ls', 'lr', 'ly', 'li', 'lt', 'lu', 'mo', 'mg', 'mw', 'my', 'mv', 'ml', 'mt', 'mh', 'mq', 'mr', 'mu', 'yt', 'mx', 'fm', 'md', 'mc', 'mn', 'me', 'ms', 'ma', 'mz', 'mm', 'na', 'nr', 'np', 'nl', 'nc', 'nz', 'ni', 'ne', 'ng', 'nu', 'nf', 'kp', 'mk', 'mp', 'no', 'om', 'pk', 'pw', 'ps', 'pa', 'pg', 'py', 'pe', 'ph', 'pn', 'pl', 'pt', 'pr', 'qa', 'cg', 're', 'ro', 'ru', 'rw', 'bl', 'sh', 'kn', 'lc', 'mf', 'pm', 'vc', 'ws', 'sm', 'st', 'sa', 'sn', 'rs', 'sc', 'sl', 'sg', 'sx', 'sk', 'si', 'sb', 'so', 'za', 'gs', 'kr', 'ss', 'es', 'lk', 'sd', 'sr', 'sj', 'se', 'ch', 'sy', 'tw', 'tj', 'tz', 'th', 'tg', 'tk', 'to', 'tt', 'ta', 'tn', 'tr', 'tm', 'tc', 'tv', 'um', 'vi', 'ug', 'ua', 'ae', 'gb', 'us', 'uy', 'uz', 'vu', 'va', 've', 'vn', 'wf', 'eh', 'ye', 'zm', 'zw');
  CREATE TYPE "public"."enum__shops_v_version_selling_indexed_countries" AS ENUM('af', 'ax', 'al', 'dz', 'as', 'ad', 'ao', 'ai', 'aq', 'ag', 'ar', 'am', 'aw', 'ac', 'au', 'at', 'az', 'bs', 'bh', 'bd', 'bb', 'by', 'be', 'bz', 'bj', 'bm', 'bt', 'bo', 'bq', 'ba', 'bw', 'bv', 'br', 'io', 'vg', 'bn', 'bg', 'bf', 'bi', 'cv', 'kh', 'cm', 'ca', 'ky', 'cf', 'td', 'cl', 'cn', 'cx', 'cc', 'co', 'km', 'ck', 'cr', 'hr', 'cu', 'cw', 'cy', 'cz', 'cd', 'dk', 'dj', 'dm', 'do', 'tl', 'ec', 'eg', 'sv', 'gq', 'er', 'ee', 'sz', 'et', 'fk', 'fo', 'fj', 'fi', 'fr', 'gf', 'pf', 'tf', 'ga', 'gm', 'ge', 'de', 'gh', 'gi', 'gr', 'gl', 'gd', 'gp', 'gu', 'gt', 'gg', 'gn', 'gw', 'gy', 'ht', 'hm', 'hn', 'hk', 'hu', 'is', 'in', 'id', 'ir', 'iq', 'ie', 'im', 'il', 'it', 'ci', 'jm', 'jp', 'je', 'jo', 'kz', 'ke', 'ki', 'xk', 'kw', 'kg', 'la', 'lv', 'lb', 'ls', 'lr', 'ly', 'li', 'lt', 'lu', 'mo', 'mg', 'mw', 'my', 'mv', 'ml', 'mt', 'mh', 'mq', 'mr', 'mu', 'yt', 'mx', 'fm', 'md', 'mc', 'mn', 'me', 'ms', 'ma', 'mz', 'mm', 'na', 'nr', 'np', 'nl', 'nc', 'nz', 'ni', 'ne', 'ng', 'nu', 'nf', 'kp', 'mk', 'mp', 'no', 'om', 'pk', 'pw', 'ps', 'pa', 'pg', 'py', 'pe', 'ph', 'pn', 'pl', 'pt', 'pr', 'qa', 'cg', 're', 'ro', 'ru', 'rw', 'bl', 'sh', 'kn', 'lc', 'mf', 'pm', 'vc', 'ws', 'sm', 'st', 'sa', 'sn', 'rs', 'sc', 'sl', 'sg', 'sx', 'sk', 'si', 'sb', 'so', 'za', 'gs', 'kr', 'ss', 'es', 'lk', 'sd', 'sr', 'sj', 'se', 'ch', 'sy', 'tw', 'tj', 'tz', 'th', 'tg', 'tk', 'to', 'tt', 'ta', 'tn', 'tr', 'tm', 'tc', 'tv', 'um', 'vi', 'ug', 'ua', 'ae', 'gb', 'us', 'uy', 'uz', 'vu', 'va', 've', 'vn', 'wf', 'eh', 'ye', 'zm', 'zw');
  CREATE TYPE "public"."enum__shops_v_version_selling_excluded_countries" AS ENUM('af', 'ax', 'al', 'dz', 'as', 'ad', 'ao', 'ai', 'aq', 'ag', 'ar', 'am', 'aw', 'ac', 'au', 'at', 'az', 'bs', 'bh', 'bd', 'bb', 'by', 'be', 'bz', 'bj', 'bm', 'bt', 'bo', 'bq', 'ba', 'bw', 'bv', 'br', 'io', 'vg', 'bn', 'bg', 'bf', 'bi', 'cv', 'kh', 'cm', 'ca', 'ky', 'cf', 'td', 'cl', 'cn', 'cx', 'cc', 'co', 'km', 'ck', 'cr', 'hr', 'cu', 'cw', 'cy', 'cz', 'cd', 'dk', 'dj', 'dm', 'do', 'tl', 'ec', 'eg', 'sv', 'gq', 'er', 'ee', 'sz', 'et', 'fk', 'fo', 'fj', 'fi', 'fr', 'gf', 'pf', 'tf', 'ga', 'gm', 'ge', 'de', 'gh', 'gi', 'gr', 'gl', 'gd', 'gp', 'gu', 'gt', 'gg', 'gn', 'gw', 'gy', 'ht', 'hm', 'hn', 'hk', 'hu', 'is', 'in', 'id', 'ir', 'iq', 'ie', 'im', 'il', 'it', 'ci', 'jm', 'jp', 'je', 'jo', 'kz', 'ke', 'ki', 'xk', 'kw', 'kg', 'la', 'lv', 'lb', 'ls', 'lr', 'ly', 'li', 'lt', 'lu', 'mo', 'mg', 'mw', 'my', 'mv', 'ml', 'mt', 'mh', 'mq', 'mr', 'mu', 'yt', 'mx', 'fm', 'md', 'mc', 'mn', 'me', 'ms', 'ma', 'mz', 'mm', 'na', 'nr', 'np', 'nl', 'nc', 'nz', 'ni', 'ne', 'ng', 'nu', 'nf', 'kp', 'mk', 'mp', 'no', 'om', 'pk', 'pw', 'ps', 'pa', 'pg', 'py', 'pe', 'ph', 'pn', 'pl', 'pt', 'pr', 'qa', 'cg', 're', 'ro', 'ru', 'rw', 'bl', 'sh', 'kn', 'lc', 'mf', 'pm', 'vc', 'ws', 'sm', 'st', 'sa', 'sn', 'rs', 'sc', 'sl', 'sg', 'sx', 'sk', 'si', 'sb', 'so', 'za', 'gs', 'kr', 'ss', 'es', 'lk', 'sd', 'sr', 'sj', 'se', 'ch', 'sy', 'tw', 'tj', 'tz', 'th', 'tg', 'tk', 'to', 'tt', 'ta', 'tn', 'tr', 'tm', 'tc', 'tv', 'um', 'vi', 'ug', 'ua', 'ae', 'gb', 'us', 'uy', 'uz', 'vu', 'va', 've', 'vn', 'wf', 'eh', 'ye', 'zm', 'zw');
  CREATE TYPE "public"."enum__shops_v_version_selling_country_languages_languages" AS ENUM('en', 'fr');
  CREATE TYPE "public"."enum__shops_v_version_selling_country_languages_country" AS ENUM('af', 'ax', 'al', 'dz', 'as', 'ad', 'ao', 'ai', 'aq', 'ag', 'ar', 'am', 'aw', 'ac', 'au', 'at', 'az', 'bs', 'bh', 'bd', 'bb', 'by', 'be', 'bz', 'bj', 'bm', 'bt', 'bo', 'bq', 'ba', 'bw', 'bv', 'br', 'io', 'vg', 'bn', 'bg', 'bf', 'bi', 'cv', 'kh', 'cm', 'ca', 'ky', 'cf', 'td', 'cl', 'cn', 'cx', 'cc', 'co', 'km', 'ck', 'cr', 'hr', 'cu', 'cw', 'cy', 'cz', 'cd', 'dk', 'dj', 'dm', 'do', 'tl', 'ec', 'eg', 'sv', 'gq', 'er', 'ee', 'sz', 'et', 'fk', 'fo', 'fj', 'fi', 'fr', 'gf', 'pf', 'tf', 'ga', 'gm', 'ge', 'de', 'gh', 'gi', 'gr', 'gl', 'gd', 'gp', 'gu', 'gt', 'gg', 'gn', 'gw', 'gy', 'ht', 'hm', 'hn', 'hk', 'hu', 'is', 'in', 'id', 'ir', 'iq', 'ie', 'im', 'il', 'it', 'ci', 'jm', 'jp', 'je', 'jo', 'kz', 'ke', 'ki', 'xk', 'kw', 'kg', 'la', 'lv', 'lb', 'ls', 'lr', 'ly', 'li', 'lt', 'lu', 'mo', 'mg', 'mw', 'my', 'mv', 'ml', 'mt', 'mh', 'mq', 'mr', 'mu', 'yt', 'mx', 'fm', 'md', 'mc', 'mn', 'me', 'ms', 'ma', 'mz', 'mm', 'na', 'nr', 'np', 'nl', 'nc', 'nz', 'ni', 'ne', 'ng', 'nu', 'nf', 'kp', 'mk', 'mp', 'no', 'om', 'pk', 'pw', 'ps', 'pa', 'pg', 'py', 'pe', 'ph', 'pn', 'pl', 'pt', 'pr', 'qa', 'cg', 're', 'ro', 'ru', 'rw', 'bl', 'sh', 'kn', 'lc', 'mf', 'pm', 'vc', 'ws', 'sm', 'st', 'sa', 'sn', 'rs', 'sc', 'sl', 'sg', 'sx', 'sk', 'si', 'sb', 'so', 'za', 'gs', 'kr', 'ss', 'es', 'lk', 'sd', 'sr', 'sj', 'se', 'ch', 'sy', 'tw', 'tj', 'tz', 'th', 'tg', 'tk', 'to', 'tt', 'ta', 'tn', 'tr', 'tm', 'tc', 'tv', 'um', 'vi', 'ug', 'ua', 'ae', 'gb', 'us', 'uy', 'uz', 'vu', 'va', 've', 'vn', 'wf', 'eh', 'ye', 'zm', 'zw');
  CREATE TYPE "public"."enum__shops_v_version_look_fonts" AS ENUM('system', 'mulish-worksans');
  CREATE TYPE "public"."enum__shops_v_version_selling_default_language" AS ENUM('en', 'fr');
  CREATE TYPE "public"."enum__shops_v_version_selling_catalogue_language" AS ENUM('en', 'fr');
  CREATE TYPE "public"."enum__shops_v_version_selling_price_country" AS ENUM('af', 'ax', 'al', 'dz', 'as', 'ad', 'ao', 'ai', 'aq', 'ag', 'ar', 'am', 'aw', 'ac', 'au', 'at', 'az', 'bs', 'bh', 'bd', 'bb', 'by', 'be', 'bz', 'bj', 'bm', 'bt', 'bo', 'bq', 'ba', 'bw', 'bv', 'br', 'io', 'vg', 'bn', 'bg', 'bf', 'bi', 'cv', 'kh', 'cm', 'ca', 'ky', 'cf', 'td', 'cl', 'cn', 'cx', 'cc', 'co', 'km', 'ck', 'cr', 'hr', 'cu', 'cw', 'cy', 'cz', 'cd', 'dk', 'dj', 'dm', 'do', 'tl', 'ec', 'eg', 'sv', 'gq', 'er', 'ee', 'sz', 'et', 'fk', 'fo', 'fj', 'fi', 'fr', 'gf', 'pf', 'tf', 'ga', 'gm', 'ge', 'de', 'gh', 'gi', 'gr', 'gl', 'gd', 'gp', 'gu', 'gt', 'gg', 'gn', 'gw', 'gy', 'ht', 'hm', 'hn', 'hk', 'hu', 'is', 'in', 'id', 'ir', 'iq', 'ie', 'im', 'il', 'it', 'ci', 'jm', 'jp', 'je', 'jo', 'kz', 'ke', 'ki', 'xk', 'kw', 'kg', 'la', 'lv', 'lb', 'ls', 'lr', 'ly', 'li', 'lt', 'lu', 'mo', 'mg', 'mw', 'my', 'mv', 'ml', 'mt', 'mh', 'mq', 'mr', 'mu', 'yt', 'mx', 'fm', 'md', 'mc', 'mn', 'me', 'ms', 'ma', 'mz', 'mm', 'na', 'nr', 'np', 'nl', 'nc', 'nz', 'ni', 'ne', 'ng', 'nu', 'nf', 'kp', 'mk', 'mp', 'no', 'om', 'pk', 'pw', 'ps', 'pa', 'pg', 'py', 'pe', 'ph', 'pn', 'pl', 'pt', 'pr', 'qa', 'cg', 're', 'ro', 'ru', 'rw', 'bl', 'sh', 'kn', 'lc', 'mf', 'pm', 'vc', 'ws', 'sm', 'st', 'sa', 'sn', 'rs', 'sc', 'sl', 'sg', 'sx', 'sk', 'si', 'sb', 'so', 'za', 'gs', 'kr', 'ss', 'es', 'lk', 'sd', 'sr', 'sj', 'se', 'ch', 'sy', 'tw', 'tj', 'tz', 'th', 'tg', 'tk', 'to', 'tt', 'ta', 'tn', 'tr', 'tm', 'tc', 'tv', 'um', 'vi', 'ug', 'ua', 'ae', 'gb', 'us', 'uy', 'uz', 'vu', 'va', 've', 'vn', 'wf', 'eh', 'ye', 'zm', 'zw');
  CREATE TYPE "public"."enum__shops_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__shops_v_published_locale" AS ENUM('en', 'fr');
  CREATE TYPE "public"."enum_pages_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__pages_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__pages_v_published_locale" AS ENUM('en', 'fr');
  CREATE TYPE "public"."enum_staff_shops_role" AS ENUM('editor', 'publisher');
  CREATE TABLE "shops_look_same_as" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"url" varchar
  );
  
  CREATE TABLE "shops_content_menu" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"to" varchar
  );
  
  CREATE TABLE "shops_content_menu_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "shops_content_footer" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"to" varchar
  );
  
  CREATE TABLE "shops_content_footer_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "shops_search_redirects" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"from" varchar,
  	"to" varchar
  );
  
  CREATE TABLE "shops_address_hosts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"host" varchar
  );
  
  CREATE TABLE "shops_selling_languages" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_shops_selling_languages",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "shops_selling_checkout_countries" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_shops_selling_checkout_countries",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "shops_selling_indexed_countries" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_shops_selling_indexed_countries",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "shops_selling_excluded_countries" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_shops_selling_excluded_countries",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "shops_selling_country_languages_languages" (
  	"order" integer NOT NULL,
  	"parent_id" varchar NOT NULL,
  	"value" "enum_shops_selling_country_languages_languages",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "shops_selling_country_languages" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"country" "enum_shops_selling_country_languages_country"
  );
  
  CREATE TABLE "shops_selling_payments_hosts" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"host" varchar
  );
  
  CREATE TABLE "shops_selling_payments" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"provider" varchar
  );
  
  CREATE TABLE "shops_selling_payments_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "shops_connection_media_hosts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"host" varchar
  );
  
  CREATE TABLE "shops" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"key" varchar,
  	"changed_by_id" integer,
  	"look_primary" varchar,
  	"look_accent" varchar,
  	"look_header" varchar,
  	"look_fonts" "enum_shops_look_fonts" DEFAULT 'system',
  	"look_logo_url" varchar,
  	"look_phone" varchar,
  	"look_whatsapp" varchar,
  	"look_email" varchar,
  	"look_app_name" varchar,
  	"look_icons_small" varchar,
  	"look_icons_large" varchar,
  	"look_icons_maskable" varchar,
  	"content_notice_to" varchar,
  	"search_about" varchar,
  	"address_public_origin" varchar,
  	"address_public_path" varchar,
  	"address_edge_key_env" varchar,
  	"selling_default_language" "enum_shops_selling_default_language" DEFAULT 'en',
  	"selling_catalogue_language" "enum_shops_selling_catalogue_language",
  	"selling_price_country" "enum_shops_selling_price_country",
  	"selling_rates_url" varchar,
  	"connection_url_env" varchar,
  	"connection_publishable_key_env" varchar,
  	"connection_customer_key_env" varchar,
  	"connection_sales_channel_id" varchar,
  	"connection_media_field_prefix" varchar,
  	"connection_media_sales_channel_id" varchar,
  	"connection_media_offline" boolean DEFAULT true,
  	"connection_sign_in_client_id" varchar,
  	"connection_sign_in_issuer" varchar,
  	"connection_sign_in_api" varchar,
  	"connection_sign_in_website" varchar,
  	"connection_sign_in_private_key_env" varchar,
  	"connection_sign_in_organizations" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_shops_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "shops_locales" (
  	"look_tagline" varchar,
  	"content_notice" varchar,
  	"search_home_title" varchar,
  	"search_home_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_shops_v_version_look_same_as" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"url" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_shops_v_version_content_menu" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"to" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_shops_v_version_content_menu_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_shops_v_version_content_footer" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"to" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_shops_v_version_content_footer_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_shops_v_version_search_redirects" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"from" varchar,
  	"to" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_shops_v_version_address_hosts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"host" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_shops_v_version_selling_languages" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__shops_v_version_selling_languages",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_shops_v_version_selling_checkout_countries" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__shops_v_version_selling_checkout_countries",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_shops_v_version_selling_indexed_countries" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__shops_v_version_selling_indexed_countries",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_shops_v_version_selling_excluded_countries" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__shops_v_version_selling_excluded_countries",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_shops_v_version_selling_country_languages_languages" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__shops_v_version_selling_country_languages_languages",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_shops_v_version_selling_country_languages" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"country" "enum__shops_v_version_selling_country_languages_country",
  	"_uuid" varchar
  );
  
  CREATE TABLE "_shops_v_version_selling_payments_hosts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"host" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_shops_v_version_selling_payments" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"provider" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_shops_v_version_selling_payments_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_shops_v_version_connection_media_hosts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"host" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_shops_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_name" varchar,
  	"version_key" varchar,
  	"version_changed_by_id" integer,
  	"version_look_primary" varchar,
  	"version_look_accent" varchar,
  	"version_look_header" varchar,
  	"version_look_fonts" "enum__shops_v_version_look_fonts" DEFAULT 'system',
  	"version_look_logo_url" varchar,
  	"version_look_phone" varchar,
  	"version_look_whatsapp" varchar,
  	"version_look_email" varchar,
  	"version_look_app_name" varchar,
  	"version_look_icons_small" varchar,
  	"version_look_icons_large" varchar,
  	"version_look_icons_maskable" varchar,
  	"version_content_notice_to" varchar,
  	"version_search_about" varchar,
  	"version_address_public_origin" varchar,
  	"version_address_public_path" varchar,
  	"version_address_edge_key_env" varchar,
  	"version_selling_default_language" "enum__shops_v_version_selling_default_language" DEFAULT 'en',
  	"version_selling_catalogue_language" "enum__shops_v_version_selling_catalogue_language",
  	"version_selling_price_country" "enum__shops_v_version_selling_price_country",
  	"version_selling_rates_url" varchar,
  	"version_connection_url_env" varchar,
  	"version_connection_publishable_key_env" varchar,
  	"version_connection_customer_key_env" varchar,
  	"version_connection_sales_channel_id" varchar,
  	"version_connection_media_field_prefix" varchar,
  	"version_connection_media_sales_channel_id" varchar,
  	"version_connection_media_offline" boolean DEFAULT true,
  	"version_connection_sign_in_client_id" varchar,
  	"version_connection_sign_in_issuer" varchar,
  	"version_connection_sign_in_api" varchar,
  	"version_connection_sign_in_website" varchar,
  	"version_connection_sign_in_private_key_env" varchar,
  	"version_connection_sign_in_organizations" boolean DEFAULT false,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__shops_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__shops_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_shops_v_locales" (
  	"version_look_tagline" varchar,
  	"version_content_notice" varchar,
  	"version_search_home_title" varchar,
  	"version_search_home_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "pages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"shop_id" integer,
  	"name" varchar,
  	"changed_by_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_pages_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "pages_locales" (
  	"title" varchar,
  	"description" varchar,
  	"body" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_shop_id" integer,
  	"version_name" varchar,
  	"version_changed_by_id" integer,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__pages_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__pages_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_pages_v_locales" (
  	"version_title" varchar,
  	"version_description" varchar,
  	"version_body" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "staff_shops" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"shop_id" integer,
  	"role" "enum_staff_shops_role" DEFAULT 'editor'
  );
  
  CREATE TABLE "staff" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"email" varchar,
  	"person" varchar NOT NULL,
  	"platform" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"shops_id" integer,
  	"pages_id" integer,
  	"staff_id" integer
  );
  
  CREATE TABLE "payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"staff_id" integer
  );
  
  CREATE TABLE "payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "shops_look_same_as" ADD CONSTRAINT "shops_look_same_as_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_content_menu" ADD CONSTRAINT "shops_content_menu_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_content_menu_locales" ADD CONSTRAINT "shops_content_menu_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops_content_menu"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_content_footer" ADD CONSTRAINT "shops_content_footer_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_content_footer_locales" ADD CONSTRAINT "shops_content_footer_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops_content_footer"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_search_redirects" ADD CONSTRAINT "shops_search_redirects_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_address_hosts" ADD CONSTRAINT "shops_address_hosts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_selling_languages" ADD CONSTRAINT "shops_selling_languages_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_selling_checkout_countries" ADD CONSTRAINT "shops_selling_checkout_countries_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_selling_indexed_countries" ADD CONSTRAINT "shops_selling_indexed_countries_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_selling_excluded_countries" ADD CONSTRAINT "shops_selling_excluded_countries_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_selling_country_languages_languages" ADD CONSTRAINT "shops_selling_country_languages_languages_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."shops_selling_country_languages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_selling_country_languages" ADD CONSTRAINT "shops_selling_country_languages_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_selling_payments_hosts" ADD CONSTRAINT "shops_selling_payments_hosts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops_selling_payments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_selling_payments" ADD CONSTRAINT "shops_selling_payments_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_selling_payments_locales" ADD CONSTRAINT "shops_selling_payments_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops_selling_payments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops_connection_media_hosts" ADD CONSTRAINT "shops_connection_media_hosts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shops" ADD CONSTRAINT "shops_changed_by_id_staff_id_fk" FOREIGN KEY ("changed_by_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "shops_locales" ADD CONSTRAINT "shops_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_look_same_as" ADD CONSTRAINT "_shops_v_version_look_same_as_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_content_menu" ADD CONSTRAINT "_shops_v_version_content_menu_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_content_menu_locales" ADD CONSTRAINT "_shops_v_version_content_menu_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v_version_content_menu"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_content_footer" ADD CONSTRAINT "_shops_v_version_content_footer_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_content_footer_locales" ADD CONSTRAINT "_shops_v_version_content_footer_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v_version_content_footer"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_search_redirects" ADD CONSTRAINT "_shops_v_version_search_redirects_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_address_hosts" ADD CONSTRAINT "_shops_v_version_address_hosts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_selling_languages" ADD CONSTRAINT "_shops_v_version_selling_languages_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_selling_checkout_countries" ADD CONSTRAINT "_shops_v_version_selling_checkout_countries_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_selling_indexed_countries" ADD CONSTRAINT "_shops_v_version_selling_indexed_countries_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_selling_excluded_countries" ADD CONSTRAINT "_shops_v_version_selling_excluded_countries_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_selling_country_languages_languages" ADD CONSTRAINT "_shops_v_version_selling_country_languages_languages_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_shops_v_version_selling_country_languages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_selling_country_languages" ADD CONSTRAINT "_shops_v_version_selling_country_languages_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_selling_payments_hosts" ADD CONSTRAINT "_shops_v_version_selling_payments_hosts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v_version_selling_payments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_selling_payments" ADD CONSTRAINT "_shops_v_version_selling_payments_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_selling_payments_locales" ADD CONSTRAINT "_shops_v_version_selling_payments_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v_version_selling_payments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v_version_connection_media_hosts" ADD CONSTRAINT "_shops_v_version_connection_media_hosts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_shops_v" ADD CONSTRAINT "_shops_v_parent_id_shops_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."shops"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_shops_v" ADD CONSTRAINT "_shops_v_version_changed_by_id_staff_id_fk" FOREIGN KEY ("version_changed_by_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_shops_v_locales" ADD CONSTRAINT "_shops_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_shops_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages" ADD CONSTRAINT "pages_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages" ADD CONSTRAINT "pages_changed_by_id_staff_id_fk" FOREIGN KEY ("changed_by_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_locales" ADD CONSTRAINT "pages_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_parent_id_pages_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_shop_id_shops_id_fk" FOREIGN KEY ("version_shop_id") REFERENCES "public"."shops"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_changed_by_id_staff_id_fk" FOREIGN KEY ("version_changed_by_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_locales" ADD CONSTRAINT "_pages_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "staff_shops" ADD CONSTRAINT "staff_shops_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "staff_shops" ADD CONSTRAINT "staff_shops_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."staff"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_shops_fk" FOREIGN KEY ("shops_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_staff_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_staff_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "shops_look_same_as_order_idx" ON "shops_look_same_as" USING btree ("_order");
  CREATE INDEX "shops_look_same_as_parent_id_idx" ON "shops_look_same_as" USING btree ("_parent_id");
  CREATE INDEX "shops_content_menu_order_idx" ON "shops_content_menu" USING btree ("_order");
  CREATE INDEX "shops_content_menu_parent_id_idx" ON "shops_content_menu" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "shops_content_menu_locales_locale_parent_id_unique" ON "shops_content_menu_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "shops_content_menu_locales_parent_id_idx" ON "shops_content_menu_locales" USING btree ("_parent_id");
  CREATE INDEX "shops_content_footer_order_idx" ON "shops_content_footer" USING btree ("_order");
  CREATE INDEX "shops_content_footer_parent_id_idx" ON "shops_content_footer" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "shops_content_footer_locales_locale_parent_id_unique" ON "shops_content_footer_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "shops_content_footer_locales_parent_id_idx" ON "shops_content_footer_locales" USING btree ("_parent_id");
  CREATE INDEX "shops_search_redirects_order_idx" ON "shops_search_redirects" USING btree ("_order");
  CREATE INDEX "shops_search_redirects_parent_id_idx" ON "shops_search_redirects" USING btree ("_parent_id");
  CREATE INDEX "shops_address_hosts_order_idx" ON "shops_address_hosts" USING btree ("_order");
  CREATE INDEX "shops_address_hosts_parent_id_idx" ON "shops_address_hosts" USING btree ("_parent_id");
  CREATE INDEX "shops_selling_languages_order_idx" ON "shops_selling_languages" USING btree ("order");
  CREATE INDEX "shops_selling_languages_parent_idx" ON "shops_selling_languages" USING btree ("parent_id");
  CREATE INDEX "shops_selling_checkout_countries_order_idx" ON "shops_selling_checkout_countries" USING btree ("order");
  CREATE INDEX "shops_selling_checkout_countries_parent_idx" ON "shops_selling_checkout_countries" USING btree ("parent_id");
  CREATE INDEX "shops_selling_indexed_countries_order_idx" ON "shops_selling_indexed_countries" USING btree ("order");
  CREATE INDEX "shops_selling_indexed_countries_parent_idx" ON "shops_selling_indexed_countries" USING btree ("parent_id");
  CREATE INDEX "shops_selling_excluded_countries_order_idx" ON "shops_selling_excluded_countries" USING btree ("order");
  CREATE INDEX "shops_selling_excluded_countries_parent_idx" ON "shops_selling_excluded_countries" USING btree ("parent_id");
  CREATE INDEX "shops_selling_country_languages_languages_order_idx" ON "shops_selling_country_languages_languages" USING btree ("order");
  CREATE INDEX "shops_selling_country_languages_languages_parent_idx" ON "shops_selling_country_languages_languages" USING btree ("parent_id");
  CREATE INDEX "shops_selling_country_languages_order_idx" ON "shops_selling_country_languages" USING btree ("_order");
  CREATE INDEX "shops_selling_country_languages_parent_id_idx" ON "shops_selling_country_languages" USING btree ("_parent_id");
  CREATE INDEX "shops_selling_payments_hosts_order_idx" ON "shops_selling_payments_hosts" USING btree ("_order");
  CREATE INDEX "shops_selling_payments_hosts_parent_id_idx" ON "shops_selling_payments_hosts" USING btree ("_parent_id");
  CREATE INDEX "shops_selling_payments_order_idx" ON "shops_selling_payments" USING btree ("_order");
  CREATE INDEX "shops_selling_payments_parent_id_idx" ON "shops_selling_payments" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "shops_selling_payments_locales_locale_parent_id_unique" ON "shops_selling_payments_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "shops_selling_payments_locales_parent_id_idx" ON "shops_selling_payments_locales" USING btree ("_parent_id");
  CREATE INDEX "shops_connection_media_hosts_order_idx" ON "shops_connection_media_hosts" USING btree ("_order");
  CREATE INDEX "shops_connection_media_hosts_parent_id_idx" ON "shops_connection_media_hosts" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "shops_key_idx" ON "shops" USING btree ("key");
  CREATE INDEX "shops_changed_by_idx" ON "shops" USING btree ("changed_by_id");
  CREATE INDEX "shops_updated_at_idx" ON "shops" USING btree ("updated_at");
  CREATE INDEX "shops_created_at_idx" ON "shops" USING btree ("created_at");
  CREATE INDEX "shops__status_idx" ON "shops" USING btree ("_status");
  CREATE UNIQUE INDEX "shops_locales_locale_parent_id_unique" ON "shops_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "shops_locales_parent_id_idx" ON "shops_locales" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_version_look_same_as_order_idx" ON "_shops_v_version_look_same_as" USING btree ("_order");
  CREATE INDEX "_shops_v_version_look_same_as_parent_id_idx" ON "_shops_v_version_look_same_as" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_version_content_menu_order_idx" ON "_shops_v_version_content_menu" USING btree ("_order");
  CREATE INDEX "_shops_v_version_content_menu_parent_id_idx" ON "_shops_v_version_content_menu" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_shops_v_version_content_menu_locales_locale_parent_id_uniqu" ON "_shops_v_version_content_menu_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_shops_v_version_content_menu_locales_parent_id_idx" ON "_shops_v_version_content_menu_locales" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_version_content_footer_order_idx" ON "_shops_v_version_content_footer" USING btree ("_order");
  CREATE INDEX "_shops_v_version_content_footer_parent_id_idx" ON "_shops_v_version_content_footer" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_shops_v_version_content_footer_locales_locale_parent_id_uni" ON "_shops_v_version_content_footer_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_shops_v_version_content_footer_locales_parent_id_idx" ON "_shops_v_version_content_footer_locales" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_version_search_redirects_order_idx" ON "_shops_v_version_search_redirects" USING btree ("_order");
  CREATE INDEX "_shops_v_version_search_redirects_parent_id_idx" ON "_shops_v_version_search_redirects" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_version_address_hosts_order_idx" ON "_shops_v_version_address_hosts" USING btree ("_order");
  CREATE INDEX "_shops_v_version_address_hosts_parent_id_idx" ON "_shops_v_version_address_hosts" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_version_selling_languages_order_idx" ON "_shops_v_version_selling_languages" USING btree ("order");
  CREATE INDEX "_shops_v_version_selling_languages_parent_idx" ON "_shops_v_version_selling_languages" USING btree ("parent_id");
  CREATE INDEX "_shops_v_version_selling_checkout_countries_order_idx" ON "_shops_v_version_selling_checkout_countries" USING btree ("order");
  CREATE INDEX "_shops_v_version_selling_checkout_countries_parent_idx" ON "_shops_v_version_selling_checkout_countries" USING btree ("parent_id");
  CREATE INDEX "_shops_v_version_selling_indexed_countries_order_idx" ON "_shops_v_version_selling_indexed_countries" USING btree ("order");
  CREATE INDEX "_shops_v_version_selling_indexed_countries_parent_idx" ON "_shops_v_version_selling_indexed_countries" USING btree ("parent_id");
  CREATE INDEX "_shops_v_version_selling_excluded_countries_order_idx" ON "_shops_v_version_selling_excluded_countries" USING btree ("order");
  CREATE INDEX "_shops_v_version_selling_excluded_countries_parent_idx" ON "_shops_v_version_selling_excluded_countries" USING btree ("parent_id");
  CREATE INDEX "_shops_v_version_selling_country_languages_languages_order_idx" ON "_shops_v_version_selling_country_languages_languages" USING btree ("order");
  CREATE INDEX "_shops_v_version_selling_country_languages_languages_parent_idx" ON "_shops_v_version_selling_country_languages_languages" USING btree ("parent_id");
  CREATE INDEX "_shops_v_version_selling_country_languages_order_idx" ON "_shops_v_version_selling_country_languages" USING btree ("_order");
  CREATE INDEX "_shops_v_version_selling_country_languages_parent_id_idx" ON "_shops_v_version_selling_country_languages" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_version_selling_payments_hosts_order_idx" ON "_shops_v_version_selling_payments_hosts" USING btree ("_order");
  CREATE INDEX "_shops_v_version_selling_payments_hosts_parent_id_idx" ON "_shops_v_version_selling_payments_hosts" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_version_selling_payments_order_idx" ON "_shops_v_version_selling_payments" USING btree ("_order");
  CREATE INDEX "_shops_v_version_selling_payments_parent_id_idx" ON "_shops_v_version_selling_payments" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_shops_v_version_selling_payments_locales_locale_parent_id_u" ON "_shops_v_version_selling_payments_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_shops_v_version_selling_payments_locales_parent_id_idx" ON "_shops_v_version_selling_payments_locales" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_version_connection_media_hosts_order_idx" ON "_shops_v_version_connection_media_hosts" USING btree ("_order");
  CREATE INDEX "_shops_v_version_connection_media_hosts_parent_id_idx" ON "_shops_v_version_connection_media_hosts" USING btree ("_parent_id");
  CREATE INDEX "_shops_v_parent_idx" ON "_shops_v" USING btree ("parent_id");
  CREATE INDEX "_shops_v_version_version_key_idx" ON "_shops_v" USING btree ("version_key");
  CREATE INDEX "_shops_v_version_version_changed_by_idx" ON "_shops_v" USING btree ("version_changed_by_id");
  CREATE INDEX "_shops_v_version_version_updated_at_idx" ON "_shops_v" USING btree ("version_updated_at");
  CREATE INDEX "_shops_v_version_version_created_at_idx" ON "_shops_v" USING btree ("version_created_at");
  CREATE INDEX "_shops_v_version_version__status_idx" ON "_shops_v" USING btree ("version__status");
  CREATE INDEX "_shops_v_created_at_idx" ON "_shops_v" USING btree ("created_at");
  CREATE INDEX "_shops_v_updated_at_idx" ON "_shops_v" USING btree ("updated_at");
  CREATE INDEX "_shops_v_snapshot_idx" ON "_shops_v" USING btree ("snapshot");
  CREATE INDEX "_shops_v_published_locale_idx" ON "_shops_v" USING btree ("published_locale");
  CREATE INDEX "_shops_v_latest_idx" ON "_shops_v" USING btree ("latest");
  CREATE UNIQUE INDEX "_shops_v_locales_locale_parent_id_unique" ON "_shops_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_shops_v_locales_parent_id_idx" ON "_shops_v_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_shop_idx" ON "pages" USING btree ("shop_id");
  CREATE INDEX "pages_changed_by_idx" ON "pages" USING btree ("changed_by_id");
  CREATE INDEX "pages_updated_at_idx" ON "pages" USING btree ("updated_at");
  CREATE INDEX "pages_created_at_idx" ON "pages" USING btree ("created_at");
  CREATE INDEX "pages__status_idx" ON "pages" USING btree ("_status");
  CREATE UNIQUE INDEX "shop_name_idx" ON "pages" USING btree ("shop_id","name");
  CREATE UNIQUE INDEX "pages_locales_locale_parent_id_unique" ON "pages_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_locales_parent_id_idx" ON "pages_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_parent_idx" ON "_pages_v" USING btree ("parent_id");
  CREATE INDEX "_pages_v_version_version_shop_idx" ON "_pages_v" USING btree ("version_shop_id");
  CREATE INDEX "_pages_v_version_version_changed_by_idx" ON "_pages_v" USING btree ("version_changed_by_id");
  CREATE INDEX "_pages_v_version_version_updated_at_idx" ON "_pages_v" USING btree ("version_updated_at");
  CREATE INDEX "_pages_v_version_version_created_at_idx" ON "_pages_v" USING btree ("version_created_at");
  CREATE INDEX "_pages_v_version_version__status_idx" ON "_pages_v" USING btree ("version__status");
  CREATE INDEX "_pages_v_created_at_idx" ON "_pages_v" USING btree ("created_at");
  CREATE INDEX "_pages_v_updated_at_idx" ON "_pages_v" USING btree ("updated_at");
  CREATE INDEX "_pages_v_snapshot_idx" ON "_pages_v" USING btree ("snapshot");
  CREATE INDEX "_pages_v_published_locale_idx" ON "_pages_v" USING btree ("published_locale");
  CREATE INDEX "_pages_v_latest_idx" ON "_pages_v" USING btree ("latest");
  CREATE INDEX "version_shop_version_name_idx" ON "_pages_v" USING btree ("version_shop_id","version_name");
  CREATE UNIQUE INDEX "_pages_v_locales_locale_parent_id_unique" ON "_pages_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_locales_parent_id_idx" ON "_pages_v_locales" USING btree ("_parent_id");
  CREATE INDEX "staff_shops_order_idx" ON "staff_shops" USING btree ("_order");
  CREATE INDEX "staff_shops_parent_id_idx" ON "staff_shops" USING btree ("_parent_id");
  CREATE INDEX "staff_shops_shop_idx" ON "staff_shops" USING btree ("shop_id");
  CREATE UNIQUE INDEX "staff_person_idx" ON "staff" USING btree ("person");
  CREATE INDEX "staff_updated_at_idx" ON "staff" USING btree ("updated_at");
  CREATE INDEX "staff_created_at_idx" ON "staff" USING btree ("created_at");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_shops_id_idx" ON "payload_locked_documents_rels" USING btree ("shops_id");
  CREATE INDEX "payload_locked_documents_rels_pages_id_idx" ON "payload_locked_documents_rels" USING btree ("pages_id");
  CREATE INDEX "payload_locked_documents_rels_staff_id_idx" ON "payload_locked_documents_rels" USING btree ("staff_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_staff_id_idx" ON "payload_preferences_rels" USING btree ("staff_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload_migrations" USING btree ("created_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "shops_look_same_as" CASCADE;
  DROP TABLE "shops_content_menu" CASCADE;
  DROP TABLE "shops_content_menu_locales" CASCADE;
  DROP TABLE "shops_content_footer" CASCADE;
  DROP TABLE "shops_content_footer_locales" CASCADE;
  DROP TABLE "shops_search_redirects" CASCADE;
  DROP TABLE "shops_address_hosts" CASCADE;
  DROP TABLE "shops_selling_languages" CASCADE;
  DROP TABLE "shops_selling_checkout_countries" CASCADE;
  DROP TABLE "shops_selling_indexed_countries" CASCADE;
  DROP TABLE "shops_selling_excluded_countries" CASCADE;
  DROP TABLE "shops_selling_country_languages_languages" CASCADE;
  DROP TABLE "shops_selling_country_languages" CASCADE;
  DROP TABLE "shops_selling_payments_hosts" CASCADE;
  DROP TABLE "shops_selling_payments" CASCADE;
  DROP TABLE "shops_selling_payments_locales" CASCADE;
  DROP TABLE "shops_connection_media_hosts" CASCADE;
  DROP TABLE "shops" CASCADE;
  DROP TABLE "shops_locales" CASCADE;
  DROP TABLE "_shops_v_version_look_same_as" CASCADE;
  DROP TABLE "_shops_v_version_content_menu" CASCADE;
  DROP TABLE "_shops_v_version_content_menu_locales" CASCADE;
  DROP TABLE "_shops_v_version_content_footer" CASCADE;
  DROP TABLE "_shops_v_version_content_footer_locales" CASCADE;
  DROP TABLE "_shops_v_version_search_redirects" CASCADE;
  DROP TABLE "_shops_v_version_address_hosts" CASCADE;
  DROP TABLE "_shops_v_version_selling_languages" CASCADE;
  DROP TABLE "_shops_v_version_selling_checkout_countries" CASCADE;
  DROP TABLE "_shops_v_version_selling_indexed_countries" CASCADE;
  DROP TABLE "_shops_v_version_selling_excluded_countries" CASCADE;
  DROP TABLE "_shops_v_version_selling_country_languages_languages" CASCADE;
  DROP TABLE "_shops_v_version_selling_country_languages" CASCADE;
  DROP TABLE "_shops_v_version_selling_payments_hosts" CASCADE;
  DROP TABLE "_shops_v_version_selling_payments" CASCADE;
  DROP TABLE "_shops_v_version_selling_payments_locales" CASCADE;
  DROP TABLE "_shops_v_version_connection_media_hosts" CASCADE;
  DROP TABLE "_shops_v" CASCADE;
  DROP TABLE "_shops_v_locales" CASCADE;
  DROP TABLE "pages" CASCADE;
  DROP TABLE "pages_locales" CASCADE;
  DROP TABLE "_pages_v" CASCADE;
  DROP TABLE "_pages_v_locales" CASCADE;
  DROP TABLE "staff_shops" CASCADE;
  DROP TABLE "staff" CASCADE;
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TYPE "public"."_locales";
  DROP TYPE "public"."enum_shops_selling_languages";
  DROP TYPE "public"."enum_shops_selling_checkout_countries";
  DROP TYPE "public"."enum_shops_selling_indexed_countries";
  DROP TYPE "public"."enum_shops_selling_excluded_countries";
  DROP TYPE "public"."enum_shops_selling_country_languages_languages";
  DROP TYPE "public"."enum_shops_selling_country_languages_country";
  DROP TYPE "public"."enum_shops_look_fonts";
  DROP TYPE "public"."enum_shops_selling_default_language";
  DROP TYPE "public"."enum_shops_selling_catalogue_language";
  DROP TYPE "public"."enum_shops_selling_price_country";
  DROP TYPE "public"."enum_shops_status";
  DROP TYPE "public"."enum__shops_v_version_selling_languages";
  DROP TYPE "public"."enum__shops_v_version_selling_checkout_countries";
  DROP TYPE "public"."enum__shops_v_version_selling_indexed_countries";
  DROP TYPE "public"."enum__shops_v_version_selling_excluded_countries";
  DROP TYPE "public"."enum__shops_v_version_selling_country_languages_languages";
  DROP TYPE "public"."enum__shops_v_version_selling_country_languages_country";
  DROP TYPE "public"."enum__shops_v_version_look_fonts";
  DROP TYPE "public"."enum__shops_v_version_selling_default_language";
  DROP TYPE "public"."enum__shops_v_version_selling_catalogue_language";
  DROP TYPE "public"."enum__shops_v_version_selling_price_country";
  DROP TYPE "public"."enum__shops_v_version_status";
  DROP TYPE "public"."enum__shops_v_published_locale";
  DROP TYPE "public"."enum_pages_status";
  DROP TYPE "public"."enum__pages_v_version_status";
  DROP TYPE "public"."enum__pages_v_published_locale";
  DROP TYPE "public"."enum_staff_shops_role";`)
}

ALTER TABLE "normans" ADD COLUMN IF NOT EXISTS "portrait" varchar(500);
ALTER TABLE "characters" ADD COLUMN IF NOT EXISTS "past_image" varchar(500);

-- Emotions is now part of Mind ("Mind and emotions").
UPDATE "routine_block" SET "area" = 'mind' WHERE "area" = 'emotions';--> statement-breakpoint
UPDATE "goal" SET "area" = 'mind' WHERE "area" = 'emotions';--> statement-breakpoint
UPDATE "habit" SET "area" = 'mind' WHERE "area" = 'emotions';--> statement-breakpoint
UPDATE "book" SET "area" = 'mind' WHERE "area" = 'emotions';--> statement-breakpoint
DELETE FROM "area_level" e WHERE e."area" = 'emotions' AND EXISTS (SELECT 1 FROM "area_level" m WHERE m."user_id" = e."user_id" AND m."area" = 'mind');--> statement-breakpoint
UPDATE "area_level" SET "area" = 'mind' WHERE "area" = 'emotions';--> statement-breakpoint
DELETE FROM "week_score" e WHERE e."area" = 'emotions' AND EXISTS (SELECT 1 FROM "week_score" m WHERE m."user_id" = e."user_id" AND m."week" = e."week" AND m."area" = 'mind');--> statement-breakpoint
UPDATE "week_score" SET "area" = 'mind' WHERE "area" = 'emotions';--> statement-breakpoint
UPDATE "week_plan" SET "extra_area" = 'mind' WHERE "extra_area" = 'emotions';--> statement-breakpoint
UPDATE "month_plan" SET "focus" = ARRAY(SELECT x FROM (SELECT x, min(n) AS n FROM unnest(array_replace("focus", 'emotions', 'mind')) WITH ORDINALITY AS t(x, n) GROUP BY x) s ORDER BY n) WHERE 'emotions' = ANY("focus");

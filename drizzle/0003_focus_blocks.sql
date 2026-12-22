ALTER TABLE "routine_block" ADD COLUMN "focus" boolean DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE "routine_block" SET "focus" = true WHERE "title" IN ('Study', 'AI project', 'Saturday morning');

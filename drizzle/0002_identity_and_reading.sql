ALTER TABLE "area_level" ADD COLUMN "identity" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "area_level" ADD COLUMN "criteria" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "book" ADD COLUMN "kind" text DEFAULT 'book' NOT NULL;--> statement-breakpoint
ALTER TABLE "book" ADD COLUMN "url" text;--> statement-breakpoint
ALTER TABLE "book" ADD COLUMN "takeaway" text DEFAULT '' NOT NULL;
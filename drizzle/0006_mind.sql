CREATE TABLE "book_note" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"book_id" uuid NOT NULL,
	"kind" text DEFAULT 'idea' NOT NULL,
	"text" text NOT NULL,
	"page" integer,
	"day" date NOT NULL,
	"ended_on" date,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "practice_check" (
	"user_id" text NOT NULL,
	"note_id" uuid NOT NULL,
	"day" date NOT NULL,
	CONSTRAINT "practice_check_note_id_day_pk" PRIMARY KEY("note_id","day")
);
--> statement-breakpoint
CREATE TABLE "reading_log" (
	"user_id" text NOT NULL,
	"book_id" uuid NOT NULL,
	"day" date NOT NULL,
	"to_page" integer NOT NULL,
	"pages" integer NOT NULL,
	CONSTRAINT "reading_log_user_id_book_id_day_pk" PRIMARY KEY("user_id","book_id","day")
);
--> statement-breakpoint
ALTER TABLE "book" ADD COLUMN "shelf" text;--> statement-breakpoint
ALTER TABLE "book" ADD COLUMN "pages" integer;--> statement-breakpoint
ALTER TABLE "book" ADD COLUMN "page" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "book" ADD COLUMN "started_on" date;--> statement-breakpoint
ALTER TABLE "book" ADD COLUMN "rating" integer;--> statement-breakpoint
ALTER TABLE "user_plan" ADD COLUMN "mind_seeded" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "book_note" ADD CONSTRAINT "book_note_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "book_note" ADD CONSTRAINT "book_note_book_id_book_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."book"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_check" ADD CONSTRAINT "practice_check_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_check" ADD CONSTRAINT "practice_check_note_id_book_note_id_fk" FOREIGN KEY ("note_id") REFERENCES "public"."book_note"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reading_log" ADD CONSTRAINT "reading_log_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reading_log" ADD CONSTRAINT "reading_log_book_id_book_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."book"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "book_note_user_idx" ON "book_note" USING btree ("user_id","day");--> statement-breakpoint
CREATE INDEX "practice_check_user_day_idx" ON "practice_check" USING btree ("user_id","day");--> statement-breakpoint
CREATE INDEX "reading_log_user_day_idx" ON "reading_log" USING btree ("user_id","day");
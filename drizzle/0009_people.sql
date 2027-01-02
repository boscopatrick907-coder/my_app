CREATE TABLE "challenge_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"day" date NOT NULL,
	"challenge" text NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"feel" text DEFAULT 'ok' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contact_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"person_id" uuid,
	"day" date NOT NULL,
	"kind" text NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "person" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"circle" text DEFAULT 'friend' NOT NULL,
	"every_days" integer,
	"last_contact" date,
	"birthday" text,
	"notes" text DEFAULT '' NOT NULL,
	"ask_next" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_plan" ADD COLUMN "people_seeded" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user_plan" ADD COLUMN "people_start" date;--> statement-breakpoint
ALTER TABLE "challenge_log" ADD CONSTRAINT "challenge_log_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_log" ADD CONSTRAINT "contact_log_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_log" ADD CONSTRAINT "contact_log_person_id_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."person"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "person" ADD CONSTRAINT "person_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "challenge_log_user_day_idx" ON "challenge_log" USING btree ("user_id","day");--> statement-breakpoint
CREATE INDEX "contact_log_user_day_idx" ON "contact_log" USING btree ("user_id","day");--> statement-breakpoint
CREATE INDEX "person_user_idx" ON "person" USING btree ("user_id");
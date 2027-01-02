CREATE TABLE "body_item" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"list" text NOT NULL,
	"category" text DEFAULT '' NOT NULL,
	"position" integer NOT NULL,
	"name" text NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'check' NOT NULL,
	"price_fcfa" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "body_test" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"day" date NOT NULL,
	"pushups" integer,
	"plank_sec" integer,
	"squats" integer,
	"run_min" integer,
	"weight_kg" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "groom_task" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"position" integer NOT NULL,
	"title" text NOT NULL,
	"every_days" integer NOT NULL,
	"last_done" date,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workout_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"day" date NOT NULL,
	"kind" text NOT NULL,
	"session" text DEFAULT '' NOT NULL,
	"week" integer,
	"rounds" integer,
	"minutes" integer,
	"meters" integer,
	"pushups" integer,
	"feel" text DEFAULT 'ok' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_plan" ADD COLUMN "body_seeded" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user_plan" ADD COLUMN "body_start" date;--> statement-breakpoint
ALTER TABLE "user_plan" ADD COLUMN "run_day" text DEFAULT 'sun' NOT NULL;--> statement-breakpoint
ALTER TABLE "body_item" ADD CONSTRAINT "body_item_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "body_test" ADD CONSTRAINT "body_test_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "groom_task" ADD CONSTRAINT "groom_task_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_log" ADD CONSTRAINT "workout_log_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "body_item_user_idx" ON "body_item" USING btree ("user_id","list");--> statement-breakpoint
CREATE INDEX "body_test_user_idx" ON "body_test" USING btree ("user_id","day");--> statement-breakpoint
CREATE INDEX "groom_task_user_idx" ON "groom_task" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "workout_log_user_day_idx" ON "workout_log" USING btree ("user_id","day");
CREATE TABLE "funding" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"kind" text DEFAULT 'accelerator' NOT NULL,
	"url" text DEFAULT '' NOT NULL,
	"what" text DEFAULT '' NOT NULL,
	"deadline" date,
	"status" text DEFAULT 'check' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "industry" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"position" integer NOT NULL,
	"name" text NOT NULL,
	"scores" integer[] DEFAULT '{0,0,0,0,0,0}' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "interview" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"day" date NOT NULL,
	"who" text NOT NULL,
	"industry" text DEFAULT '' NOT NULL,
	"problem" text DEFAULT '' NOT NULL,
	"tools" text DEFAULT '' NOT NULL,
	"would_pay" text DEFAULT 'maybe' NOT NULL,
	"quote" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lead" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"city" text DEFAULT '' NOT NULL,
	"country" text DEFAULT '' NOT NULL,
	"reach" text DEFAULT '' NOT NULL,
	"stage" text DEFAULT 'new' NOT NULL,
	"contact" text DEFAULT 'ok' NOT NULL,
	"value_eur" integer,
	"monthly" boolean DEFAULT false NOT NULL,
	"contacted_on" date,
	"follow_ups" integer DEFAULT 0 NOT NULL,
	"next_follow_up" date,
	"won_on" date,
	"deposit_on" date,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_plan" ADD COLUMN "business_seeded" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user_plan" ADD COLUMN "offer" jsonb;--> statement-breakpoint
ALTER TABLE "user_plan" ADD COLUMN "startup" jsonb;--> statement-breakpoint
ALTER TABLE "funding" ADD CONSTRAINT "funding_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "industry" ADD CONSTRAINT "industry_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interview" ADD CONSTRAINT "interview_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead" ADD CONSTRAINT "lead_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "funding_user_idx" ON "funding" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "industry_user_idx" ON "industry" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "interview_user_day_idx" ON "interview" USING btree ("user_id","day");--> statement-breakpoint
CREATE INDEX "lead_user_idx" ON "lead" USING btree ("user_id");
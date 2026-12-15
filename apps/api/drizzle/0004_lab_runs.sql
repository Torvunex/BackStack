CREATE TABLE "lab_runs" (
	"user_id" uuid NOT NULL,
	"challenge" text NOT NULL,
	"device_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"status" text NOT NULL,
	"checks" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lab_runs_user_id_challenge_pk" PRIMARY KEY("user_id","challenge"),
	CONSTRAINT "lab_runs_status_check" CHECK ("lab_runs"."status" in ('running','passed','failed','stopped'))
);
--> statement-breakpoint
ALTER TABLE "lab_runs" ADD CONSTRAINT "lab_runs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_runs" ADD CONSTRAINT "lab_runs_device_id_lab_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."lab_devices"("id") ON DELETE cascade ON UPDATE no action;
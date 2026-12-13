CREATE TABLE "user_tracks" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"track" text NOT NULL,
	"chosen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_tracks_track_check" CHECK ("user_tracks"."track" in ('node','python'))
);
--> statement-breakpoint
ALTER TABLE "user_tracks" ADD CONSTRAINT "user_tracks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
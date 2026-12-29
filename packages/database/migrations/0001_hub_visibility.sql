CREATE TYPE "public"."hub_visibility" AS ENUM('private', 'public');--> statement-breakpoint
ALTER TABLE "public"."hubs" ADD COLUMN "visibility" "public"."hub_visibility" DEFAULT 'private' NOT NULL;

ALTER TABLE "document_version" ADD COLUMN "public_token" text;--> statement-breakpoint
ALTER TABLE "document_version" ADD COLUMN "published_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "document_version" ADD CONSTRAINT "document_version_public_token_uq" UNIQUE("public_token");
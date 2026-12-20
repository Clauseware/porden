CREATE TABLE "claim_photos" (
	"photo_id" uuid PRIMARY KEY NOT NULL,
	"customer_id" text NOT NULL,
	"handoff_id" uuid,
	"content_type" text NOT NULL,
	"byte_size" integer NOT NULL,
	"bytes" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "claim_photos_handoff_id_unique" UNIQUE("handoff_id"),
	CONSTRAINT "claim_photos_type_check" CHECK ("claim_photos"."content_type" IN ('image/jpeg', 'image/png', 'image/webp')),
	CONSTRAINT "claim_photos_size_check" CHECK ("claim_photos"."byte_size" > 0 AND "claim_photos"."byte_size" <= 1000000 AND octet_length("claim_photos"."bytes") = "claim_photos"."byte_size")
);

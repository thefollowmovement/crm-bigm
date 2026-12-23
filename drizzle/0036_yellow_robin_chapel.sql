ALTER TYPE "public"."ingredient_unit" ADD VALUE 'COLIS';--> statement-breakpoint
ALTER TABLE "ingredients" ADD COLUMN "range" text;--> statement-breakpoint
ALTER TABLE "ingredients" ADD COLUMN "supplier_label" text;
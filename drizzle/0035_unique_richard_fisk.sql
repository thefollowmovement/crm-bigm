CREATE TYPE "public"."platform_agreement_status" AS ENUM('NEGOCIATION', 'ACTIF', 'TERMINE');--> statement-breakpoint
CREATE TYPE "public"."app_request_priority" AS ENUM('BASSE', 'NORMALE', 'HAUTE');--> statement-breakpoint
CREATE TYPE "public"."app_request_status" AS ENUM('A_TRANSMETTRE', 'TRANSMIS', 'EN_COURS', 'LIVRE');--> statement-breakpoint
CREATE TYPE "public"."app_request_type" AS ENUM('BUG', 'EVOLUTION');--> statement-breakpoint
CREATE TYPE "public"."supply_campaign_status" AS ENUM('A_COMMANDER', 'COMMANDE', 'CONDITIONNE', 'REPARTI', 'TERMINE');--> statement-breakpoint
CREATE TYPE "public"."supply_campaign_type" AS ENUM('JOUETS', 'MERCH');--> statement-breakpoint
CREATE TYPE "public"."follow_up_type" AS ENUM('VISITE_CENTRALE', 'REUNION_DPS', 'ECHANGE_DEPOT', 'POINT_UBER_EATS', 'POINT_SAVOUR', 'AUTRE');--> statement-breakpoint
CREATE TYPE "public"."packaging_status" AS ENUM('IDEE', 'EN_TEST', 'VALIDE', 'DEPLOYE', 'ABANDONNE');--> statement-breakpoint
CREATE TYPE "public"."platform_incident_status" AS ENUM('OUVERT', 'RESOLU');--> statement-breakpoint
CREATE TYPE "public"."platform_incident_type" AS ENUM('STORE_FERME', 'MAUVAISE_NOTE', 'RECLAMATION', 'REMBOURSEMENT', 'AUTRE');--> statement-breakpoint
CREATE TYPE "public"."platform_status" AS ENUM('EN_ATTENTE', 'ACTIF', 'SUSPENDU');--> statement-breakpoint
CREATE TYPE "public"."supply_category" AS ENUM('ALIMENTAIRE', 'SAUCE', 'EMBALLAGE', 'JOUET', 'MERCH', 'AUTRE');--> statement-breakpoint
CREATE TYPE "public"."supply_order_kind" AS ENUM('COMMANDE', 'DISPATCH');--> statement-breakpoint
CREATE TYPE "public"."supply_order_status" AS ENUM('COMMANDEE', 'CONFIRMEE', 'EXPEDIEE', 'LIVREE', 'ANNULEE');--> statement-breakpoint
ALTER TYPE "public"."attachment_entity" ADD VALUE 'PLATFORM_AGREEMENT';--> statement-breakpoint
ALTER TYPE "public"."platform_type" ADD VALUE 'APPLI_BIG_M';--> statement-breakpoint
ALTER TYPE "public"."pole" ADD VALUE 'APPRO';--> statement-breakpoint
ALTER TYPE "public"."role" ADD VALUE 'APPRO';--> statement-breakpoint
CREATE TABLE "app_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "app_request_type" NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"priority" "app_request_priority" DEFAULT 'NORMALE' NOT NULL,
	"status" "app_request_status" DEFAULT 'A_TRANSMETTRE' NOT NULL,
	"sent_date" date,
	"delivered_date" date,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "channel_listings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"platform" "platform_type" NOT NULL,
	"price" numeric(12, 2),
	"is_listed" boolean DEFAULT true NOT NULL,
	"photo_ok" boolean DEFAULT false NOT NULL,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "follow_ups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "follow_up_type" NOT NULL,
	"date" date NOT NULL,
	"title" text NOT NULL,
	"participants" text,
	"notes" text,
	"actions" text,
	"depot_id" uuid,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_counts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"round_id" uuid NOT NULL,
	"depot_id" uuid NOT NULL,
	"counted_on" date NOT NULL,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"count_id" uuid NOT NULL,
	"ingredient_id" uuid NOT NULL,
	"quantity" numeric(12, 3) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_rounds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"due_date" date NOT NULL,
	"ingredient_ids" text[] NOT NULL,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "packaging_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"ingredient_id" uuid,
	"status" "packaging_status" DEFAULT 'IDEE' NOT NULL,
	"target_date" date,
	"notes" text,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "platform_agreements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"platform" "platform_type" NOT NULL,
	"status" "platform_agreement_status" DEFAULT 'NEGOCIATION' NOT NULL,
	"commission_pct" numeric(5, 2),
	"bonus" text,
	"conditions" text,
	"start_date" date,
	"end_date" date,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "platform_incidents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"platform" "platform_type" NOT NULL,
	"type" "platform_incident_type" NOT NULL,
	"status" "platform_incident_status" DEFAULT 'OUVERT' NOT NULL,
	"date" date NOT NULL,
	"refund_amount" numeric(12, 2),
	"description" text NOT NULL,
	"resolution" text,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "platform_stats" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"platform" "platform_type" NOT NULL,
	"week_start" date NOT NULL,
	"revenue" numeric(12, 2) NOT NULL,
	"orders" integer NOT NULL,
	"rating" numeric(3, 2),
	"cancellations" integer DEFAULT 0 NOT NULL,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stat_sends" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"supplier_id" uuid NOT NULL,
	"quarter" text NOT NULL,
	"sent_on" date NOT NULL,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stat_suppliers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text,
	"product_ids" text[] DEFAULT '{}' NOT NULL,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stockouts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ingredient_id" uuid NOT NULL,
	"depot_id" uuid,
	"start_date" date NOT NULL,
	"expected_date" date,
	"resolved_date" date,
	"notes" text,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "supply_campaigns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "supply_campaign_type" NOT NULL,
	"title" text NOT NULL,
	"status" "supply_campaign_status" DEFAULT 'A_COMMANDER' NOT NULL,
	"quantity" integer,
	"order_date" date,
	"pack_date" date,
	"dispatch_date" date,
	"start_date" date NOT NULL,
	"notes" text,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "supply_order_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"ingredient_id" uuid NOT NULL,
	"quantity" numeric(12, 3) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "supply_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "supply_order_kind" DEFAULT 'COMMANDE' NOT NULL,
	"category" "supply_category" DEFAULT 'ALIMENTAIRE' NOT NULL,
	"supplier" text DEFAULT 'DPS' NOT NULL,
	"depot_id" uuid,
	"campaign_id" uuid,
	"order_date" date NOT NULL,
	"expected_date" date,
	"delivered_date" date,
	"status" "supply_order_status" DEFAULT 'COMMANDEE' NOT NULL,
	"notes" text,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "depots" ADD COLUMN "contact_name" text;--> statement-breakpoint
ALTER TABLE "depots" ADD COLUMN "contact_phone" text;--> statement-breakpoint
ALTER TABLE "depots" ADD COLUMN "is_central" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "ingredients" ADD COLUMN "reference" text;--> statement-breakpoint
ALTER TABLE "ingredients" ADD COLUMN "category" "supply_category" DEFAULT 'ALIMENTAIRE' NOT NULL;--> statement-breakpoint
ALTER TABLE "ingredients" ADD COLUMN "replaced_by_id" uuid;--> statement-breakpoint
ALTER TABLE "store_platforms" ADD COLUMN "status" "platform_status";--> statement-breakpoint
ALTER TABLE "app_requests" ADD CONSTRAINT "app_requests_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "channel_listings" ADD CONSTRAINT "channel_listings_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "channel_listings" ADD CONSTRAINT "channel_listings_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_depot_id_depots_id_fk" FOREIGN KEY ("depot_id") REFERENCES "public"."depots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_counts" ADD CONSTRAINT "inventory_counts_round_id_inventory_rounds_id_fk" FOREIGN KEY ("round_id") REFERENCES "public"."inventory_rounds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_counts" ADD CONSTRAINT "inventory_counts_depot_id_depots_id_fk" FOREIGN KEY ("depot_id") REFERENCES "public"."depots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_counts" ADD CONSTRAINT "inventory_counts_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_lines" ADD CONSTRAINT "inventory_lines_count_id_inventory_counts_id_fk" FOREIGN KEY ("count_id") REFERENCES "public"."inventory_counts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_lines" ADD CONSTRAINT "inventory_lines_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_rounds" ADD CONSTRAINT "inventory_rounds_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "packaging_changes" ADD CONSTRAINT "packaging_changes_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "packaging_changes" ADD CONSTRAINT "packaging_changes_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_agreements" ADD CONSTRAINT "platform_agreements_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_incidents" ADD CONSTRAINT "platform_incidents_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_incidents" ADD CONSTRAINT "platform_incidents_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_stats" ADD CONSTRAINT "platform_stats_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_stats" ADD CONSTRAINT "platform_stats_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stat_sends" ADD CONSTRAINT "stat_sends_supplier_id_stat_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."stat_suppliers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stat_sends" ADD CONSTRAINT "stat_sends_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stat_suppliers" ADD CONSTRAINT "stat_suppliers_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stockouts" ADD CONSTRAINT "stockouts_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stockouts" ADD CONSTRAINT "stockouts_depot_id_depots_id_fk" FOREIGN KEY ("depot_id") REFERENCES "public"."depots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stockouts" ADD CONSTRAINT "stockouts_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supply_campaigns" ADD CONSTRAINT "supply_campaigns_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supply_order_lines" ADD CONSTRAINT "supply_order_lines_order_id_supply_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."supply_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supply_order_lines" ADD CONSTRAINT "supply_order_lines_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supply_orders" ADD CONSTRAINT "supply_orders_depot_id_depots_id_fk" FOREIGN KEY ("depot_id") REFERENCES "public"."depots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supply_orders" ADD CONSTRAINT "supply_orders_campaign_id_supply_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."supply_campaigns"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supply_orders" ADD CONSTRAINT "supply_orders_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "channel_listings_product_platform_unique" ON "channel_listings" USING btree ("product_id","platform");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_counts_round_depot_unique" ON "inventory_counts" USING btree ("round_id","depot_id");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_lines_count_ingredient_unique" ON "inventory_lines" USING btree ("count_id","ingredient_id");--> statement-breakpoint
CREATE UNIQUE INDEX "platform_stats_store_platform_week_unique" ON "platform_stats" USING btree ("store_id","platform","week_start");--> statement-breakpoint
CREATE UNIQUE INDEX "stat_sends_supplier_quarter_unique" ON "stat_sends" USING btree ("supplier_id","quarter");
CREATE TYPE "public"."disciplinary_type" AS ENUM('ENTRETIEN', 'AVERTISSEMENT', 'BLAME', 'MISE_A_PIED', 'LICENCIEMENT', 'AUTRE');--> statement-breakpoint
CREATE TYPE "public"."financing_status" AS ENUM('A_ETUDIER', 'EN_COURS', 'ACCORD', 'REFUS');--> statement-breakpoint
CREATE TYPE "public"."job_candidate_status" AS ENUM('RECU', 'ENTRETIEN', 'RETENU', 'REFUSE');--> statement-breakpoint
CREATE TYPE "public"."job_opening_status" AS ENUM('OUVERT', 'POURVU', 'ANNULE');--> statement-breakpoint
CREATE TYPE "public"."lease_stage" AS ENUM('LOI', 'NEGOCIATION', 'SIGNE', 'ABANDONNE');--> statement-breakpoint
CREATE TYPE "public"."operation_channel" AS ENUM('SUR_PLACE', 'PLATEFORME', 'BORNE');--> statement-breakpoint
CREATE TYPE "public"."premises_source" AS ENUM('AGENT', 'FONCIERE', 'ANNONCE', 'RESEAU', 'AUTRE');--> statement-breakpoint
CREATE TYPE "public"."product_operation_kind" AS ENUM('PROMOTION', 'STRATEGIE', 'NOUVEAU_PRODUIT');--> statement-breakpoint
ALTER TYPE "public"."attachment_entity" ADD VALUE 'JOB_CANDIDATE';--> statement-breakpoint
ALTER TYPE "public"."attachment_entity" ADD VALUE 'DISCIPLINARY';--> statement-breakpoint
CREATE TABLE "branch_daily_stats" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"date" date NOT NULL,
	"revenue" numeric(12, 2) NOT NULL,
	"tickets" integer NOT NULL,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "disciplinary_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employee_id" uuid NOT NULL,
	"type" "disciplinary_type" NOT NULL,
	"date" date NOT NULL,
	"reason" text NOT NULL,
	"decision" text,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employee_shifts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employee_id" uuid NOT NULL,
	"date" date NOT NULL,
	"start_time" text NOT NULL,
	"end_time" text NOT NULL,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_candidates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"opening_id" uuid NOT NULL,
	"name" text NOT NULL,
	"phone" text,
	"email" text,
	"status" "job_candidate_status" DEFAULT 'RECU' NOT NULL,
	"notes" text,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_openings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"title" text NOT NULL,
	"contract_type" "employee_contract_type" NOT NULL,
	"needed_date" date,
	"status" "job_opening_status" DEFAULT 'OUVERT' NOT NULL,
	"notes" text,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "premises_lease_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"premises_id" uuid NOT NULL,
	"stage" "lease_stage" NOT NULL,
	"event_date" date NOT NULL,
	"notes" text,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_operation_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"operation_id" uuid NOT NULL,
	"channel" "operation_channel" NOT NULL,
	"label" text NOT NULL,
	"done" boolean DEFAULT false NOT NULL,
	"done_at" timestamp with time zone,
	"done_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_operations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "product_operation_kind" NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"product_id" uuid,
	"promo_price" numeric(12, 2),
	"start_date" date NOT NULL,
	"end_date" date,
	"objective" text,
	"result" text,
	"is_cancelled" boolean DEFAULT false NOT NULL,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "source" "premises_source";--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "footfall_score" integer;--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "competition_score" integer;--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "catchment_score" integer;--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "accessibility_score" integer;--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "field_notes" text;--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "market_study" text;--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "forecast_revenue" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "forecast_food_cost_pct" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "forecast_payroll" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "forecast_other_fixed" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "forecast_variable_pct" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "application_docs" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "offer_date" date;--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "offer_rent" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "offer_free_months" integer;--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "offer_steps" text;--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "offer_works" text;--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "offer_works_amount" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "lease_stage" "lease_stage";--> statement-breakpoint
ALTER TABLE "prospects" ADD COLUMN "profile" text;--> statement-breakpoint
ALTER TABLE "prospects" ADD COLUMN "financing_status" "financing_status";--> statement-breakpoint
ALTER TABLE "prospects" ADD COLUMN "financing_notes" text;--> statement-breakpoint
ALTER TABLE "prospects" ADD COLUMN "package_presented_date" date;--> statement-breakpoint
ALTER TABLE "prospects" ADD COLUMN "entry_fee" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "prospects" ADD COLUMN "royalty_pct" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "prospects" ADD COLUMN "package_notes" text;--> statement-breakpoint
ALTER TABLE "prospects" ADD COLUMN "dip_date" date;--> statement-breakpoint
ALTER TABLE "prospects" ADD COLUMN "franchise_contract_sent_date" date;--> statement-breakpoint
ALTER TABLE "prospects" ADD COLUMN "entry_fee_paid_date" date;--> statement-breakpoint
ALTER TABLE "prospects" ADD COLUMN "franchise_signed_date" date;--> statement-breakpoint
ALTER TABLE "branch_daily_stats" ADD CONSTRAINT "branch_daily_stats_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "branch_daily_stats" ADD CONSTRAINT "branch_daily_stats_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "disciplinary_records" ADD CONSTRAINT "disciplinary_records_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "disciplinary_records" ADD CONSTRAINT "disciplinary_records_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_shifts" ADD CONSTRAINT "employee_shifts_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_shifts" ADD CONSTRAINT "employee_shifts_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_candidates" ADD CONSTRAINT "job_candidates_opening_id_job_openings_id_fk" FOREIGN KEY ("opening_id") REFERENCES "public"."job_openings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_candidates" ADD CONSTRAINT "job_candidates_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_openings" ADD CONSTRAINT "job_openings_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_openings" ADD CONSTRAINT "job_openings_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "premises_lease_events" ADD CONSTRAINT "premises_lease_events_premises_id_premises_id_fk" FOREIGN KEY ("premises_id") REFERENCES "public"."premises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "premises_lease_events" ADD CONSTRAINT "premises_lease_events_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_operation_items" ADD CONSTRAINT "product_operation_items_operation_id_product_operations_id_fk" FOREIGN KEY ("operation_id") REFERENCES "public"."product_operations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_operation_items" ADD CONSTRAINT "product_operation_items_done_by_id_users_id_fk" FOREIGN KEY ("done_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_operations" ADD CONSTRAINT "product_operations_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_operations" ADD CONSTRAINT "product_operations_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "branch_daily_stats_store_date_unique" ON "branch_daily_stats" USING btree ("store_id","date");--> statement-breakpoint
CREATE INDEX "disciplinary_records_employee_idx" ON "disciplinary_records" USING btree ("employee_id");--> statement-breakpoint
CREATE UNIQUE INDEX "employee_shifts_start_unique" ON "employee_shifts" USING btree ("employee_id","date","start_time");--> statement-breakpoint
CREATE INDEX "employee_shifts_date_idx" ON "employee_shifts" USING btree ("date");--> statement-breakpoint
CREATE INDEX "job_candidates_opening_idx" ON "job_candidates" USING btree ("opening_id");--> statement-breakpoint
CREATE INDEX "job_openings_store_idx" ON "job_openings" USING btree ("store_id","status");--> statement-breakpoint
CREATE INDEX "premises_lease_events_premises_idx" ON "premises_lease_events" USING btree ("premises_id");--> statement-breakpoint
CREATE INDEX "product_operation_items_operation_idx" ON "product_operation_items" USING btree ("operation_id");--> statement-breakpoint
CREATE INDEX "product_operations_kind_idx" ON "product_operations" USING btree ("kind","start_date");
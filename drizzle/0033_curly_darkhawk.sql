CREATE TYPE "public"."digital_tool" AS ENUM('POS_KDS', 'CHECKLIST_OUVERTURE', 'FIDELITE', 'MENU_BOARDS');--> statement-breakpoint
CREATE TYPE "public"."incident_category" AS ENUM('QUALITE', 'LIVRAISON', 'RUPTURE', 'PRIX', 'AUTRE');--> statement-breakpoint
CREATE TYPE "public"."incident_severity" AS ENUM('MINEURE', 'MAJEURE', 'CRITIQUE');--> statement-breakpoint
CREATE TYPE "public"."incident_status" AS ENUM('OUVERT', 'EN_COURS', 'RESOLU');--> statement-breakpoint
CREATE TYPE "public"."legal_case_status" AS ENUM('A_VALIDER', 'OUVERT', 'EN_COURS', 'CLOS');--> statement-breakpoint
CREATE TYPE "public"."legal_case_type" AS ENUM('MISE_EN_DEMEURE', 'PROCEDURE_COLLECTIVE', 'ACCORD_TRANSACTIONNEL', 'CONTENTIEUX', 'AUTRE');--> statement-breakpoint
CREATE TYPE "public"."opening_plan_kind" AS ENUM('ARCHITECTE', 'CUISINE');--> statement-breakpoint
CREATE TYPE "public"."rating_source" AS ENUM('GOOGLE', 'UBER_EATS', 'DELIVEROO', 'JUST_EAT', 'TRIPADVISOR', 'AUTRE');--> statement-breakpoint
CREATE TYPE "public"."review_status" AS ENUM('A_VALIDER', 'VALIDE', 'REFUSE');--> statement-breakpoint
CREATE TYPE "public"."site_decision" AS ENUM('GO', 'NO_GO');--> statement-breakpoint
CREATE TYPE "public"."store_tool_status" AS ENUM('NON_EQUIPE', 'PLANIFIE', 'EQUIPE');--> statement-breakpoint
ALTER TYPE "public"."attachment_entity" ADD VALUE 'OPENING_PLAN';--> statement-breakpoint
ALTER TYPE "public"."attachment_entity" ADD VALUE 'MYSTERY_VISIT';--> statement-breakpoint
ALTER TYPE "public"."attachment_entity" ADD VALUE 'LEGAL_CASE';--> statement-breakpoint
ALTER TYPE "public"."attachment_entity" ADD VALUE 'SUPPLIER_INCIDENT';--> statement-breakpoint
ALTER TYPE "public"."visit_type" ADD VALUE 'TECHNIQUE';--> statement-breakpoint
CREATE TABLE "customer_ratings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"source" "rating_source" NOT NULL,
	"rating" numeric(3, 2) NOT NULL,
	"review_count" integer,
	"recorded_on" date NOT NULL,
	"comment" text,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "delistings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"supplier_name" text NOT NULL,
	"product_name" text,
	"reason" text NOT NULL,
	"replacement" text,
	"effective_on" date,
	"status" "review_status" DEFAULT 'A_VALIDER' NOT NULL,
	"decided_by_id" uuid,
	"decided_at" timestamp with time zone,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "legal_case_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"event_date" date NOT NULL,
	"note" text NOT NULL,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "legal_cases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" integer GENERATED ALWAYS AS IDENTITY (sequence name "legal_cases_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"type" "legal_case_type" NOT NULL,
	"status" "legal_case_status" DEFAULT 'OUVERT' NOT NULL,
	"title" text NOT NULL,
	"store_id" uuid,
	"counterparty" text,
	"amount" numeric(12, 2),
	"opened_on" date NOT NULL,
	"due_date" date,
	"closed_on" date,
	"description" text,
	"validated_by_id" uuid,
	"validated_at" timestamp with time zone,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mystery_visits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"visit_date" date NOT NULL,
	"score" numeric(5, 2) NOT NULL,
	"provider" text DEFAULT 'Qualimetrie' NOT NULL,
	"comment" text,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "opening_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"kind" "opening_plan_kind" NOT NULL,
	"title" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"status" "review_status" DEFAULT 'A_VALIDER' NOT NULL,
	"comment" text,
	"created_by_id" uuid NOT NULL,
	"decided_by_id" uuid,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "store_tools" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"tool" "digital_tool" NOT NULL,
	"status" "store_tool_status" DEFAULT 'NON_EQUIPE' NOT NULL,
	"provider" text,
	"installed_on" date,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "supplier_incidents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"supplier_name" text NOT NULL,
	"store_id" uuid,
	"category" "incident_category" NOT NULL,
	"severity" "incident_severity" DEFAULT 'MINEURE' NOT NULL,
	"status" "incident_status" DEFAULT 'OUVERT' NOT NULL,
	"occurred_on" date NOT NULL,
	"description" text NOT NULL,
	"resolution" text,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "contracts" ADD COLUMN "termination_date" date;--> statement-breakpoint
ALTER TABLE "contracts" ADD COLUMN "termination_reason" text;--> statement-breakpoint
ALTER TABLE "document_folders" ADD COLUMN "system_key" text;--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "decision" "site_decision";--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "decision_date" date;--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "decision_by_id" uuid;--> statement-breakpoint
ALTER TABLE "premises" ADD COLUMN "decision_comment" text;--> statement-breakpoint
ALTER TABLE "software_registry" ADD COLUMN "tool_key" "digital_tool";--> statement-breakpoint
ALTER TABLE "customer_ratings" ADD CONSTRAINT "customer_ratings_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_ratings" ADD CONSTRAINT "customer_ratings_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delistings" ADD CONSTRAINT "delistings_decided_by_id_users_id_fk" FOREIGN KEY ("decided_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delistings" ADD CONSTRAINT "delistings_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legal_case_events" ADD CONSTRAINT "legal_case_events_case_id_legal_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."legal_cases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legal_case_events" ADD CONSTRAINT "legal_case_events_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legal_cases" ADD CONSTRAINT "legal_cases_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legal_cases" ADD CONSTRAINT "legal_cases_validated_by_id_users_id_fk" FOREIGN KEY ("validated_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legal_cases" ADD CONSTRAINT "legal_cases_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mystery_visits" ADD CONSTRAINT "mystery_visits_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mystery_visits" ADD CONSTRAINT "mystery_visits_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opening_plans" ADD CONSTRAINT "opening_plans_project_id_opening_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."opening_projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opening_plans" ADD CONSTRAINT "opening_plans_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opening_plans" ADD CONSTRAINT "opening_plans_decided_by_id_users_id_fk" FOREIGN KEY ("decided_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_tools" ADD CONSTRAINT "store_tools_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_incidents" ADD CONSTRAINT "supplier_incidents_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_incidents" ADD CONSTRAINT "supplier_incidents_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "customer_ratings_store_idx" ON "customer_ratings" USING btree ("store_id","source","recorded_on");--> statement-breakpoint
CREATE INDEX "legal_case_events_case_idx" ON "legal_case_events" USING btree ("case_id","event_date");--> statement-breakpoint
CREATE INDEX "legal_cases_type_status_idx" ON "legal_cases" USING btree ("type","status");--> statement-breakpoint
CREATE INDEX "mystery_visits_store_date_idx" ON "mystery_visits" USING btree ("store_id","visit_date");--> statement-breakpoint
CREATE INDEX "opening_plans_project_idx" ON "opening_plans" USING btree ("project_id","kind");--> statement-breakpoint
CREATE UNIQUE INDEX "store_tools_store_tool_unique" ON "store_tools" USING btree ("store_id","tool");--> statement-breakpoint
CREATE INDEX "supplier_incidents_status_idx" ON "supplier_incidents" USING btree ("status","severity");--> statement-breakpoint
ALTER TABLE "premises" ADD CONSTRAINT "premises_decision_by_id_users_id_fk" FOREIGN KEY ("decision_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "document_folders_system_key_unique" ON "document_folders" USING btree ("system_key");
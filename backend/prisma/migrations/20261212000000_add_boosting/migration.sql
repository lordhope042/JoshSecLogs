-- ============================================================================
--  Add SMM boosting (JustAnotherPanel + Peakerr)
--  Migration: 20261212000000_add_boosting
-- ============================================================================

-- CreateEnum
CREATE TYPE "BoostingOrderStatus" AS ENUM (
  'PENDING',
  'IN_PROGRESS',
  'PROCESSING',
  'COMPLETED',
  'PARTIAL',
  'CANCELED',
  'FAILED'
);

-- CreateTable: boosting_services
CREATE TABLE "boosting_services" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "serviceId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "rateUsd" DECIMAL(18,6) NOT NULL,
    "min" INTEGER NOT NULL DEFAULT 1,
    "max" INTEGER NOT NULL DEFAULT 1,
    "refill" BOOLEAN NOT NULL DEFAULT false,
    "cancel" BOOLEAN NOT NULL DEFAULT false,
    "dripfeed" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "markupPercent" DOUBLE PRECISION,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "boosting_services_pkey" PRIMARY KEY ("id")
);

-- CreateTable: boosting_orders
CREATE TABLE "boosting_orders" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "serviceId" INTEGER NOT NULL,
    "serviceName" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "serviceType" TEXT NOT NULL,
    "link" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "providerOrderId" TEXT,
    "providerCostUsd" DECIMAL(18,6),
    "chargeUsd" DECIMAL(18,6),
    "sellingPriceNgn" DECIMAL(18,2) NOT NULL,
    "status" "BoostingOrderStatus" NOT NULL DEFAULT 'PENDING',
    "providerStatus" TEXT,
    "startCount" INTEGER,
    "remains" INTEGER,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "refillId" TEXT,
    "refillStatus" TEXT,
    "refundedAt" TIMESTAMP(3),
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "boosting_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable: boosting_provider_settings
CREATE TABLE "boosting_provider_settings" (
    "provider" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "markupPercent" DOUBLE PRECISION NOT NULL DEFAULT 25,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "boosting_provider_settings_pkey" PRIMARY KEY ("provider")
);

-- Indexes
CREATE UNIQUE INDEX "boosting_services_provider_serviceId_key"
    ON "boosting_services"("provider", "serviceId");
CREATE INDEX "boosting_services_provider_active_idx"
    ON "boosting_services"("provider", "active");
CREATE INDEX "boosting_services_provider_category_idx"
    ON "boosting_services"("provider", "category");
CREATE INDEX "boosting_services_name_idx"
    ON "boosting_services"("name");

CREATE INDEX "boosting_orders_userId_createdAt_idx"
    ON "boosting_orders"("userId", "createdAt");
CREATE INDEX "boosting_orders_provider_status_idx"
    ON "boosting_orders"("provider", "status");
CREATE INDEX "boosting_orders_providerOrderId_idx"
    ON "boosting_orders"("providerOrderId");
CREATE INDEX "boosting_orders_createdAt_idx"
    ON "boosting_orders"("createdAt");

-- Foreign keys
-- NOTE: the users table is normally "users" (Prisma @@map) but some setups use
-- the default "User". This block detects whichever exists so the migration is
-- safe either way.
DO $$
DECLARE
    users_table text;
BEGIN
    SELECT tablename INTO users_table
    FROM pg_tables
    WHERE schemaname = 'public' AND tablename IN ('users', 'User')
    ORDER BY (tablename = 'users') DESC
    LIMIT 1;

    IF users_table IS NULL THEN
        RAISE EXCEPTION 'Could not find the users table (looked for "users" and "User").';
    END IF;

    EXECUTE format(
        'ALTER TABLE "boosting_orders" ADD CONSTRAINT "boosting_orders_userId_fkey" ' ||
        'FOREIGN KEY ("userId") REFERENCES %I("id") ON DELETE CASCADE ON UPDATE CASCADE',
        users_table
    );
END $$;

-- Seed the two providers (both enabled by default; harmless if unconfigured).
INSERT INTO "boosting_provider_settings" ("provider", "enabled", "markupPercent", "updatedAt")
VALUES
    ('JAP', true, 25, CURRENT_TIMESTAMP),
    ('PEAKERR', true, 25, CURRENT_TIMESTAMP)
ON CONFLICT ("provider") DO NOTHING;

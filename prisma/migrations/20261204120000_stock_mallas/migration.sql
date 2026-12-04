-- Controlador de stock de mallas.
-- Idempotente: lib/stock/server.ts también crea estas tablas al primer uso.

CREATE TABLE IF NOT EXISTS "StockConfig" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "clave" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StockConfig_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "StockTanda" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "envio" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "gastoTotal" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "aportes" JSONB NOT NULL DEFAULT '{}',
    "notas" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StockTanda_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "StockMalla" (
    "id" TEXT NOT NULL,
    "tandaId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "costo" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "fotos" TEXT[],
    "videos" TEXT[],
    "talles" JSONB NOT NULL DEFAULT '[]',
    "notas" TEXT NOT NULL DEFAULT '',
    "conDetalle" BOOLEAN NOT NULL DEFAULT false,
    "detalleNota" TEXT NOT NULL DEFAULT '',
    "detalleFotos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "detalleVideos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StockMalla_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "StockMalla_tandaId_fkey" FOREIGN KEY ("tandaId") REFERENCES "StockTanda"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "StockVenta" (
    "id" TEXT NOT NULL,
    "mallaId" TEXT NOT NULL,
    "talleId" TEXT NOT NULL,
    "talle" TEXT NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'vendida',
    "vendedor" TEXT NOT NULL,
    "precio" DOUBLE PRECISION NOT NULL,
    "sena" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "senaPor" TEXT,
    "cliente" TEXT NOT NULL DEFAULT '',
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StockVenta_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "StockVenta_mallaId_fkey" FOREIGN KEY ("mallaId") REFERENCES "StockMalla"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Detalles y señas (por si las tablas ya existían sin estas columnas)
ALTER TABLE "StockMalla" ADD COLUMN IF NOT EXISTS "conDetalle" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "StockMalla" ADD COLUMN IF NOT EXISTS "detalleNota" TEXT NOT NULL DEFAULT '';
ALTER TABLE "StockMalla" ADD COLUMN IF NOT EXISTS "detalleFotos" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "StockMalla" ADD COLUMN IF NOT EXISTS "detalleVideos" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "StockVenta" ADD COLUMN IF NOT EXISTS "estado" TEXT NOT NULL DEFAULT 'vendida';
ALTER TABLE "StockVenta" ADD COLUMN IF NOT EXISTS "sena" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "StockVenta" ADD COLUMN IF NOT EXISTS "senaPor" TEXT;
ALTER TABLE "StockVenta" ADD COLUMN IF NOT EXISTS "cliente" TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS "StockMalla_tandaId_idx" ON "StockMalla"("tandaId");
CREATE INDEX IF NOT EXISTS "StockVenta_mallaId_idx" ON "StockVenta"("mallaId");

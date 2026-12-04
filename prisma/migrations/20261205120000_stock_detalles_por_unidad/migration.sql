-- Los detalles pasan a ser por unidad: de 3 mallas de un modelo, una sola puede tener detalle.
ALTER TABLE "StockMalla" ADD COLUMN IF NOT EXISTS "detalles" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "StockVenta" ADD COLUMN IF NOT EXISTS "detalleId" TEXT;

-- Cuándo arrancó cada tanda (para las analíticas)
ALTER TABLE "StockTanda" ADD COLUMN IF NOT EXISTS "fechaInicio" TIMESTAMP(3);

-- El detalle viejo (de toda la malla) pasa a ser una unidad del primer talle
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'StockMalla' AND column_name = 'conDetalle') THEN
    UPDATE "StockMalla" SET
      "detalles" = jsonb_build_array(jsonb_build_object(
        'id', md5(random()::text || "id"),
        'talleId', "talles"->0->>'id',
        'nota', "detalleNota",
        'fotos', to_jsonb(COALESCE("detalleFotos", ARRAY[]::TEXT[])),
        'videos', to_jsonb(COALESCE("detalleVideos", ARRAY[]::TEXT[]))
      )),
      "conDetalle" = false
    WHERE "conDetalle" = true AND "detalles" = '[]'::jsonb AND jsonb_array_length("talles") > 0;
  END IF;
END $$;

ALTER TABLE "StockMalla"
  DROP COLUMN IF EXISTS "conDetalle",
  DROP COLUMN IF EXISTS "detalleNota",
  DROP COLUMN IF EXISTS "detalleFotos",
  DROP COLUMN IF EXISTS "detalleVideos";

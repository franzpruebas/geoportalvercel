CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS public.reportes_ciudadanos (
  id BIGSERIAL PRIMARY KEY,
  tipo_problema TEXT NOT NULL,
  comentarios TEXT,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  geom GEOMETRY(POINT, 4326),
  estado TEXT DEFAULT 'pendiente',
  fecha_creacion TIMESTAMPTZ DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION set_geom_point()
RETURNS TRIGGER AS $$
BEGIN
  NEW.geom = ST_SetSRID(ST_MakePoint(NEW.lng, NEW.lat), 4326);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_reportes_geom ON public.reportes_ciudadanos;
CREATE TRIGGER trg_reportes_geom
  BEFORE INSERT ON public.reportes_ciudadanos
  FOR EACH ROW EXECUTE FUNCTION set_geom_point();

CREATE INDEX IF NOT EXISTS idx_reportes_geom ON public.reportes_ciudadanos USING GIST (geom);

ALTER TABLE public.reportes_ciudadanos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "insert_anon" ON public.reportes_ciudadanos;
CREATE POLICY "insert_anon" ON public.reportes_ciudadanos
  FOR INSERT TO anon
  WITH CHECK (true);

DROP POLICY IF EXISTS "select_anon" ON public.reportes_ciudadanos;
CREATE POLICY "select_anon" ON public.reportes_ciudadanos
  FOR SELECT TO anon
  USING (true);

DROP POLICY IF EXISTS "update_auth" ON public.reportes_ciudadanos;
CREATE POLICY "update_auth" ON public.reportes_ciudadanos
  FOR UPDATE TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "delete_auth" ON public.reportes_ciudadanos;
CREATE POLICY "delete_auth" ON public.reportes_ciudadanos
  FOR DELETE TO authenticated
  USING (true);

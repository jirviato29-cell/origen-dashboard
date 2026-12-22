-- Avisos con imagen (flyer) y evento del calendario. Idempotente.
-- 1) Dos columnas nuevas en avisos (opcionales: un aviso sin imagen sigue igual).
ALTER TABLE avisos ADD COLUMN IF NOT EXISTS imagen_url text;
ALTER TABLE avisos ADD COLUMN IF NOT EXISTS evento_id integer
  REFERENCES calendario_eventos(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS avisos_evento_id_idx ON avisos (evento_id) WHERE evento_id IS NOT NULL;

-- 2) Carpeta pública para las imágenes (los flyers son para verse). 5 MB, solo imágenes.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('avisos-imagenes', 'avisos-imagenes', true, 5242880,
        ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

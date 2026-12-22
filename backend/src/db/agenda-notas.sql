-- Mi agenda del voluntario: nota opcional cuando dice que no puede.
-- Ejemplo: "Salgo de viaje ese fin de semana". La ve su líder al programar.
-- Se aplica a mano en Supabase (no corre solo). Idempotente.

ALTER TABLE disponibilidad
  ADD COLUMN IF NOT EXISTS nota text;

ALTER TABLE asignaciones
  ADD COLUMN IF NOT EXISTS nota_voluntario text;

-- Máximo 200 letras, para que quepa en la lista del líder.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'disponibilidad_nota_largo') THEN
    ALTER TABLE disponibilidad
      ADD CONSTRAINT disponibilidad_nota_largo CHECK (nota IS NULL OR char_length(nota) <= 200);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'asignaciones_nota_voluntario_largo') THEN
    ALTER TABLE asignaciones
      ADD CONSTRAINT asignaciones_nota_voluntario_largo CHECK (nota_voluntario IS NULL OR char_length(nota_voluntario) <= 200);
  END IF;
END $$;

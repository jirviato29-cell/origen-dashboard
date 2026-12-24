-- Solicitudes de registro de voluntarios por liga pública.
--
-- Una persona nueva abre la liga /registro/<campus>, llena el formulario y
-- queda aquí como 'pendiente'. NO crea ficha ni cuenta: un líder (o
-- stewardship/administración) la revisa y la aprueba o la rechaza desde el
-- panel. Al aprobar se crea la ficha en `voluntarios` y la cuenta en
-- `usuarios` (clave = últimos 4 de su WhatsApp), igual que el alta del líder.
--
-- Correr UNA vez en Supabase antes de publicar el cambio.

CREATE TABLE IF NOT EXISTS solicitudes_voluntario (
  id              bigserial PRIMARY KEY,
  campus          text        NOT NULL REFERENCES campus(id),
  nombre          text        NOT NULL,
  apodo           text        NOT NULL,           -- con esto entra al portal
  whatsapp        text        NOT NULL,           -- 10 dígitos limpios
  cumpleanos      date,
  correo          text,
  ministerio_ids  bigint[]    NOT NULL DEFAULT '{}', -- en qué ministerio sirve (hasta 3)
  asiste_desde    text,                           -- 'nuevo' | 'menos_6m' | '6m_1a' | 'mas_1a'
  bautizado       boolean,                        -- null = no contestó
  iglesia_bautizo text,
  es_menor        boolean     NOT NULL DEFAULT false,
  tutor_nombre    text,
  tutor_whatsapp  text,
  comentario      text,
  -- ¿Le gustaría o siente el llamado de servir en otro staff o área? (opcional)
  interes_ministerio_id bigint REFERENCES ministerios(id) ON DELETE SET NULL,
  interes_otra_area     text,                    -- si escogió "otra área de la iglesia"
  interes_porque        text,                    -- por qué
  estado          text        NOT NULL DEFAULT 'pendiente'
                  CHECK (estado IN ('pendiente', 'aprobada', 'rechazada')),
  revisado_por    integer     REFERENCES usuarios(id),
  revisado_at     timestamptz,
  voluntario_id   integer     REFERENCES voluntarios(id),
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- Si la tabla ya existía de antes, agrega los campos del llamado.
ALTER TABLE solicitudes_voluntario ADD COLUMN IF NOT EXISTS interes_ministerio_id bigint REFERENCES ministerios(id) ON DELETE SET NULL;
ALTER TABLE solicitudes_voluntario ADD COLUMN IF NOT EXISTS interes_otra_area text;
ALTER TABLE solicitudes_voluntario ADD COLUMN IF NOT EXISTS interes_porque text;

CREATE INDEX IF NOT EXISTS idx_solicitudes_voluntario_pendientes
  ON solicitudes_voluntario (campus, created_at DESC)
  WHERE estado = 'pendiente';

-- Una misma persona (mismo WhatsApp) no deja dos solicitudes pendientes.
CREATE UNIQUE INDEX IF NOT EXISTS uq_solicitud_pendiente_whatsapp
  ON solicitudes_voluntario (campus, whatsapp)
  WHERE estado = 'pendiente';

-- Nadie entra a esta tabla con la llave pública de Supabase: solo el backend.
ALTER TABLE solicitudes_voluntario ENABLE ROW LEVEL SECURITY;

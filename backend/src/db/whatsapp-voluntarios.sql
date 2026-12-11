-- Confirmación semanal de voluntarios por WhatsApp.
-- NO aplicado todavía en la base real. Se corre una sola vez cuando Josué lo apruebe.

-- 1) Permiso del voluntario para recibir avisos por WhatsApp (Meta pide
--    consentimiento previo). Lo marca el propio voluntario desde su portal.
ALTER TABLE voluntarios
  ADD COLUMN IF NOT EXISTS whatsapp_acepta    boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS whatsapp_acepta_at timestamptz;

-- 2) Bitácora de cada mensaje: qué se mandó, a quién, si llegó y qué contestó.
CREATE TABLE IF NOT EXISTS whatsapp_mensajes (
  id              bigserial PRIMARY KEY,
  voluntario_id   integer NOT NULL REFERENCES voluntarios(id) ON DELETE CASCADE,
  telefono        text    NOT NULL,                 -- 10 dígitos, sin lada de país
  tipo            text    NOT NULL CHECK (tipo IN ('confirmar_puesto','preguntar_domingo')),
  ronda           text    NOT NULL DEFAULT 'primera' CHECK (ronda IN ('primera','recordatorio')),
  fecha_servicio  date    NOT NULL,
  asignacion_id   bigint  REFERENCES asignaciones(id) ON DELETE SET NULL,
  plantilla       text    NOT NULL,
  wa_message_id   text,
  estado          text    NOT NULL DEFAULT 'preparado'
                  CHECK (estado IN ('preparado','enviado','entregado','leido','fallido','respondido')),
  respuesta       text    CHECK (respuesta IN ('si','no')),
  error           text,
  campus          text    NOT NULL DEFAULT 'ags',
  created_at      timestamptz NOT NULL DEFAULT now(),
  enviado_at      timestamptz,
  respondido_at   timestamptz
);

-- Un solo mensaje por voluntario, domingo, tipo y ronda: aunque el envío se
-- dispare dos veces, nadie recibe el mismo mensaje repetido.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_wa_msg_ronda
  ON whatsapp_mensajes (voluntario_id, fecha_servicio, tipo, ronda);
CREATE INDEX IF NOT EXISTS idx_wa_msg_wamid ON whatsapp_mensajes (wa_message_id);
CREATE INDEX IF NOT EXISTS idx_wa_msg_tel   ON whatsapp_mensajes (telefono, created_at DESC);

-- Igual que el resto de tablas cuando se cierre la base: el servidor entra como
-- postgres y no se ve afectado; nadie de fuera puede leerla con la llave pública.
ALTER TABLE whatsapp_mensajes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON whatsapp_mensajes FROM anon, authenticated;

-- Roles: guardar cuándo cada líder mandó el rol de una fecha.
-- NO APLICADO. Solo agrega una tabla nueva; no cambia ni borra nada existente.
-- Mientras no exista, la pantalla Roles de stewardship funciona igual, solo
-- sin la columna "Rol mandado".
CREATE TABLE IF NOT EXISTS roles_enviados (
  id            bigserial PRIMARY KEY,
  ministerio_id bigint NOT NULL REFERENCES ministerios(id) ON DELETE CASCADE,
  fecha         date   NOT NULL,
  evento_id     integer REFERENCES calendario_eventos(id) ON DELETE CASCADE,
  campus        text   NOT NULL,
  enviado_por   bigint REFERENCES usuarios(id) ON DELETE SET NULL,
  -- 'personal' = el líder tocó "Sí, mandar" y abrió los WhatsApp uno por uno.
  -- 'meta'     = se mandó por la línea de Meta (cuando exista).
  modo          text   NOT NULL DEFAULT 'personal' CHECK (modo IN ('personal', 'meta')),
  enviado_at    timestamptz NOT NULL DEFAULT now()
);
-- Uno por staff y fecha (domingo: evento_id NULL).
CREATE UNIQUE INDEX IF NOT EXISTS roles_enviados_uno
  ON roles_enviados (ministerio_id, fecha, COALESCE(evento_id, 0));
ALTER TABLE roles_enviados ENABLE ROW LEVEL SECURITY;

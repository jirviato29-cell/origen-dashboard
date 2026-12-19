const express = require('express');
const crypto  = require('crypto');
const jwt     = require('jsonwebtoken');
const pool    = require('../db/pool');
const { JWT_SECRET } = require('../lib/session');
const wa = require('../lib/whatsapp');
const { hoyMexico, proximoDomingo, fechaLarga } = require('../lib/fechasMx');

const router = express.Router();

// Recordatorio semanal por WhatsApp para el próximo domingo.
//
//   ronda 'primera' (viernes):
//     · confirmar_puesto  → tiene posición asignada ese domingo y no ha respondido.
//     · preguntar_domingo → no tiene posición ni marcó si puede o no ese domingo.
//   ronda 'recordatorio' (sábado): solo confirmar_puesto, a quien siga sin responder.
//
// Solo a voluntarios que aceptaron avisos por WhatsApp y tienen número de 10 dígitos.
// Nadie recibe el mismo mensaje dos veces (índice único en whatsapp_mensajes).
// Mientras WA_ENVIO_ACTIVO no sea '1', todo es simulación: se regresa la lista y
// no se manda nada ni se escribe nada.

const RONDAS = ['primera', 'recordatorio'];
const tope = () => Number.parseInt(process.env.WA_TOPE_POR_ENVIO || '200', 10);
const primerNombre = (n) => String(n || '').trim().split(/\s+/)[0] || 'hola';

async function armarLista(fecha, ronda) {
  // Posiciones pendientes de confirmar ese domingo (una fila por voluntario).
  const { rows: puestos } = await pool.query(
    `SELECT v.id AS voluntario_id, v.nombre, v.campus,
            right(regexp_replace(v.whatsapp, '[^0-9]', '', 'g'), 10) AS telefono,
            string_agg(DISTINCT COALESCE(p.nombre, a.posicion, m.nombre, 'tu ministerio'), ' y ') AS puestos
       FROM asignaciones a
       JOIN voluntarios v ON v.id = a.voluntario_id
       LEFT JOIN posiciones  p ON p.id = a.posicion_id
       LEFT JOIN ministerios m ON m.id = a.ministerio_id
      WHERE a.fecha = $1
        AND COALESCE(a.estado_confirmacion, '') NOT IN ('confirmado', 'rechazado')
        AND v.whatsapp_acepta = true
        AND length(regexp_replace(COALESCE(v.whatsapp, ''), '[^0-9]', '', 'g')) >= 10
      GROUP BY v.id`,
    [fecha]
  );

  let preguntar = [];
  if (ronda === 'primera') {
    // Sin posición ese domingo y sin haber dicho si puede o no.
    const r = await pool.query(
      `SELECT v.id AS voluntario_id, v.nombre, v.campus,
              right(regexp_replace(v.whatsapp, '[^0-9]', '', 'g'), 10) AS telefono
         FROM voluntarios v
        WHERE v.whatsapp_acepta = true
          AND length(regexp_replace(COALESCE(v.whatsapp, ''), '[^0-9]', '', 'g')) >= 10
          AND NOT EXISTS (SELECT 1 FROM asignaciones a WHERE a.voluntario_id = v.id AND a.fecha = $1)
          AND NOT EXISTS (SELECT 1 FROM disponibilidad d
                           WHERE d.voluntario_id = v.id AND d.fecha = $1 AND d.evento_id IS NULL)`,
      [fecha]
    );
    preguntar = r.rows;
  }

  const fechaTexto = fechaLarga(fecha);
  return [
    ...puestos.map((x) => ({
      ...x, tipo: 'confirmar_puesto',
      plantilla: wa.PLANTILLAS.confirmar_puesto(),
      variables: [primerNombre(x.nombre), fechaTexto, x.puestos],
    })),
    ...preguntar.map((x) => ({
      ...x, tipo: 'preguntar_domingo',
      plantilla: wa.PLANTILLAS.preguntar_domingo(),
      variables: [primerNombre(x.nombre), fechaTexto],
    })),
  ];
}

// ── Llave del envío automático: va en un encabezado, nunca en la dirección ───
function llaveValida(req) {
  const esperada = process.env.RECORDATORIOS_KEY || '';
  const recibida = String(req.headers['x-recordatorios-key'] || '');
  if (esperada.length < 24 || recibida.length !== esperada.length) return false;
  return crypto.timingSafeEqual(Buffer.from(recibida), Buffer.from(esperada));
}

// ── POST /api/recordatorios/semanal  { ronda } ────────────────────────────────
router.post('/semanal', async (req, res) => {
  if (!llaveValida(req)) return res.status(401).json({ error: 'No autorizado' });
  const ronda = RONDAS.includes(req.body?.ronda) ? req.body.ronda : 'primera';
  const fecha = proximoDomingo();

  try {
    const lista = await armarLista(fecha, ronda);
    if (!wa.envioActivo()) {
      return res.json({ simulacion: true, fecha, ronda, total: lista.length });
    }
    if (lista.length > tope()) {
      console.warn(`[recordatorios] ${lista.length} destinatarios pasan el tope ${tope()}; no se envió nada`);
      return res.status(409).json({ error: 'Pasa el tope de mensajes por envío', total: lista.length });
    }

    const resumen = { fecha, ronda, enviados: 0, repetidos: 0, fallidos: 0 };
    for (const d of lista) {
      // Reservar la fila primero: si ya existía, este mensaje ya se mandó.
      const { rows } = await pool.query(
        `INSERT INTO whatsapp_mensajes (voluntario_id, telefono, tipo, ronda, fecha_servicio, plantilla, campus)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (voluntario_id, fecha_servicio, tipo, ronda) DO NOTHING
         RETURNING id`,
        [d.voluntario_id, d.telefono, d.tipo, ronda, fecha, d.plantilla, d.campus || 'ags']
      );
      if (rows.length === 0) { resumen.repetidos++; continue; }
      const id = rows[0].id;
      try {
        const wamid = await wa.enviarPlantilla({
          telefono10: d.telefono, plantilla: d.plantilla, variables: d.variables,
          payloadSi: `M:${id}:SI`, payloadNo: `M:${id}:NO`,
        });
        await pool.query(
          `UPDATE whatsapp_mensajes SET estado = 'enviado', wa_message_id = $2, enviado_at = now() WHERE id = $1`,
          [id, wamid]
        );
        resumen.enviados++;
      } catch (err) {
        await pool.query(
          `UPDATE whatsapp_mensajes SET estado = 'fallido', error = $2 WHERE id = $1`,
          [id, String(err.message).slice(0, 300)]
        );
        resumen.fallidos++;
      }
    }
    console.log('[recordatorios] envío', resumen);
    return res.json(resumen);
  } catch (err) {
    console.error('[recordatorios] semanal:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// ── GET /api/recordatorios/vista-previa?ronda=primera ─────────────────────────
// Para stewardship y pastores: a quién le llegaría qué mensaje este viernes.
// No manda nada. Solo muestra los últimos 4 dígitos del número.
router.get('/vista-previa', async (req, res) => {
  const auth  = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  let usuario;
  try { usuario = jwt.verify(token || '', JWT_SECRET); } catch { return res.status(401).json({ error: 'No autorizado' }); }
  if (!['stewardship', 'pastor'].includes(usuario?.rol)) return res.status(403).json({ error: 'Acceso denegado' });

  const ronda = RONDAS.includes(req.query.ronda) ? req.query.ronda : 'primera';
  const fecha = proximoDomingo();
  try {
    const lista = await armarLista(fecha, ronda);
    const visibles = usuario.acceso_global ? lista : lista.filter((d) => (d.campus || 'ags') === (usuario.campus || 'ags'));
    return res.json({
      fecha, ronda, hoy: hoyMexico(), envio_activo: wa.envioActivo(),
      destinatarios: visibles.map((d) => ({
        nombre: d.nombre, campus: d.campus, tipo: d.tipo,
        telefono: `******${d.telefono.slice(-4)}`, variables: d.variables,
      })),
    });
  } catch (err) {
    console.error('[recordatorios] vista-previa:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

module.exports = router;

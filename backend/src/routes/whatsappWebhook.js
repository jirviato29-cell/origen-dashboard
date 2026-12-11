const express = require('express');
const crypto  = require('crypto');
const pool    = require('../db/pool');
const wa      = require('../lib/whatsapp');
const { hoyMexico, fechaLarga } = require('../lib/fechasMx');

const router = express.Router();

// Webhook de Meta: aquí llegan las respuestas de los voluntarios (botón o texto)
// y los avisos de "entregado / leído / falló". Lo que contestan queda en:
//   · asignaciones.estado_confirmacion  (si tenía posición: confirmado / rechazado)
//   · disponibilidad                    (si no tenía: disponible / no_disponible)
// y en whatsapp_mensajes como bitácora.

// ── GET: Meta valida la dirección una sola vez al configurarla ───────────────
router.get('/', (req, res) => {
  const ok = req.query['hub.mode'] === 'subscribe'
    && process.env.WA_VERIFY_TOKEN
    && req.query['hub.verify_token'] === process.env.WA_VERIFY_TOKEN;
  return ok ? res.status(200).send(String(req.query['hub.challenge'] || '')) : res.sendStatus(403);
});

// Firma de Meta: sin WA_APP_SECRET o con firma mala, no se procesa nada.
function firmaValida(req) {
  const secreto = process.env.WA_APP_SECRET;
  const firma = String(req.headers['x-hub-signature-256'] || '');
  if (!secreto || !req.rawBody || !firma.startsWith('sha256=')) return false;
  const esperada = 'sha256=' + crypto.createHmac('sha256', secreto).update(req.rawBody).digest('hex');
  return firma.length === esperada.length && crypto.timingSafeEqual(Buffer.from(firma), Buffer.from(esperada));
}

const quitarAcentos = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
function leerTexto(t) {
  const s = quitarAcentos(String(t || '').toLowerCase()).replace(/[^a-z0-9 ]/g, ' ').trim();
  if (/^(si|sip|claro|confirmo|confirmado|ahi estare|ahi estoy|va|ok|okay|de acuerdo|puedo)\b/.test(s)) return 'si';
  if (/^(no|nop|no puedo|esta vez no|tampoco)\b/.test(s)) return 'no';
  return null;
}

async function aplicarRespuesta(mensaje, respuesta) {
  const fecha = mensaje.fecha;
  if (mensaje.tipo === 'confirmar_puesto') {
    await pool.query(
      `UPDATE asignaciones SET estado_confirmacion = $1, updated_at = now()
        WHERE voluntario_id = $2 AND fecha = $3`,
      [respuesta === 'si' ? 'confirmado' : 'rechazado', mensaje.voluntario_id, fecha]
    );
  } else {
    await pool.query(
      `INSERT INTO disponibilidad (voluntario_id, fecha, evento_id, estado, campus)
       VALUES ($1, $2, NULL, $3, $4)
       ON CONFLICT (voluntario_id, fecha) WHERE evento_id IS NULL
       DO UPDATE SET estado = EXCLUDED.estado, updated_at = now()`,
      [mensaje.voluntario_id, fecha, respuesta === 'si' ? 'disponible' : 'no_disponible', mensaje.campus]
    );
  }
  await pool.query(
    `UPDATE whatsapp_mensajes SET estado = 'respondido', respuesta = $2, respondido_at = now() WHERE id = $1`,
    [mensaje.id, respuesta]
  );
}

function textoGracias(mensaje, respuesta) {
  const nombre = String(mensaje.nombre || '').trim().split(/\s+/)[0] || '';
  const dia = `el domingo ${fechaLarga(mensaje.fecha)}`;
  if (mensaje.tipo === 'confirmar_puesto') {
    return respuesta === 'si'
      ? `¡Gracias, ${nombre}! Quedó confirmado tu servicio ${dia}. Dios te bendiga.`
      : `Gracias por avisar, ${nombre}. Quedó registrado que no puedes servir ${dia}; tu líder ya lo verá.`;
  }
  return respuesta === 'si'
    ? `¡Gracias, ${nombre}! Quedó registrado que puedes servir ${dia}. Tu líder te dirá tu posición.`
    : `Gracias por avisar, ${nombre}. Quedó registrado que ${dia} no puedes servir.`;
}

const SELECT_MENSAJE = `
  SELECT w.id, w.voluntario_id, w.telefono, w.tipo, w.campus,
         to_char(w.fecha_servicio, 'YYYY-MM-DD') AS fecha, v.nombre
    FROM whatsapp_mensajes w JOIN voluntarios v ON v.id = w.voluntario_id`;

async function procesarMensaje(msg) {
  const telefono = wa.diezDigitos(msg.from);
  if (!telefono) return;

  let respuesta = null;
  let mensaje = null;

  const payload = msg.type === 'button' ? msg.button?.payload
    : msg.type === 'interactive' ? msg.interactive?.button_reply?.id : null;
  const m = /^M:(\d+):(SI|NO)$/.exec(String(payload || ''));
  if (m) {
    const { rows } = await pool.query(`${SELECT_MENSAJE} WHERE w.id = $1`, [m[1]]);
    // El botón solo cuenta si lo toca el mismo número al que se mandó.
    if (rows[0] && rows[0].telefono === telefono) { mensaje = rows[0]; respuesta = m[2] === 'SI' ? 'si' : 'no'; }
  } else if (msg.type === 'text') {
    respuesta = leerTexto(msg.text?.body);
    const { rows } = await pool.query(
      `${SELECT_MENSAJE}
        WHERE w.telefono = $1 AND w.fecha_servicio > $2 AND w.estado <> 'fallido'
        ORDER BY w.created_at DESC LIMIT 1`,
      [telefono, hoyMexico()]
    );
    mensaje = rows[0] || null;
  }
  if (!mensaje) return; // alguien escribió sin que le hayamos mandado nada

  const puedeEscribir = wa.envioActivo();
  if (!respuesta) {
    if (puedeEscribir) await wa.enviarTexto(telefono, 'Para registrar tu respuesta toca uno de los botones del mensaje, o escribe SÍ o NO.').catch(() => {});
    return;
  }
  // Se acepta hasta el sábado; el mismo domingo ya no se cambia.
  if (hoyMexico() >= mensaje.fecha) {
    if (puedeEscribir) await wa.enviarTexto(telefono, 'Ya cerró el registro para ese domingo. Si necesitas algo, avísale a tu líder.').catch(() => {});
    return;
  }
  await aplicarRespuesta(mensaje, respuesta);
  if (puedeEscribir) await wa.enviarTexto(telefono, textoGracias(mensaje, respuesta)).catch(() => {});
}

async function procesarEstado(st) {
  if (!st?.id) return;
  if (st.status === 'delivered') {
    await pool.query(`UPDATE whatsapp_mensajes SET estado = 'entregado' WHERE wa_message_id = $1 AND estado = 'enviado'`, [st.id]);
  } else if (st.status === 'read') {
    await pool.query(`UPDATE whatsapp_mensajes SET estado = 'leido' WHERE wa_message_id = $1 AND estado IN ('enviado','entregado')`, [st.id]);
  } else if (st.status === 'failed') {
    const err = st.errors?.[0]?.title || 'falló';
    await pool.query(`UPDATE whatsapp_mensajes SET estado = 'fallido', error = $2 WHERE wa_message_id = $1 AND estado <> 'respondido'`, [st.id, String(err).slice(0, 300)]);
  }
}

// ── POST: avisos de Meta ──────────────────────────────────────────────────────
router.post('/', async (req, res) => {
  if (!firmaValida(req)) return res.sendStatus(403);
  try {
    for (const entry of req.body?.entry || []) {
      for (const change of entry.changes || []) {
        const v = change.value || {};
        for (const st of v.statuses || []) await procesarEstado(st);
        for (const msg of v.messages || []) await procesarMensaje(msg);
      }
    }
  } catch (err) {
    console.error('[whatsapp-webhook]', err.message);
  }
  // Siempre 200 para que Meta no repita el mismo aviso una y otra vez.
  return res.sendStatus(200);
});

module.exports = router;
module.exports._leerTexto = leerTexto;

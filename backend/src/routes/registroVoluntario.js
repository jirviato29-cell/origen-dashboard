const express = require('express');
const pool    = require('../db/pool');
const { campusValidos } = require('../lib/campusValidos');

const router = express.Router();

// Registro público de voluntarios por liga: /registro/<campus>.
//
// Es la ÚNICA puerta sin sesión que escribe en la base, así que:
// - solo guarda una SOLICITUD 'pendiente' (no crea ficha ni cuenta); un líder la
//   aprueba después desde el panel;
// - limita cuántas solicitudes manda una misma IP por hora;
// - tiene un campo trampa (`sitio_web`) que una persona no ve y un robot llena;
// - nunca devuelve datos de otras personas (ni si un WhatsApp ya existe).

const MAX_POR_HORA = 5;
const intentos = new Map(); // ip -> [timestamps]

function ipDe(req) {
  const xf = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return xf || req.ip || 'desconocida';
}

function demasiados(ip) {
  const ahora = Date.now();
  const recientes = (intentos.get(ip) || []).filter(t => ahora - t < 60 * 60 * 1000);
  recientes.push(ahora);
  intentos.set(ip, recientes);
  // Limpieza simple para que el mapa no crezca sin fin.
  if (intentos.size > 5000) intentos.clear();
  return recientes.length > MAX_POR_HORA;
}

const texto = (v, max = 120) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const soloDigitos = (v) => String(v ?? '').replace(/\D/g, '');
const ASISTE = ['nuevo', 'menos_6m', '6m_1a', 'mas_1a'];

function campusValido(req, res) {
  const campus = String(req.params.campus || '').toLowerCase();
  if (!campusValidos().includes(campus)) {
    res.status(404).json({ error: 'Esta liga no es válida' });
    return null;
  }
  return campus;
}

// GET /api/registro-voluntario/:campus — nombre del campus y sus ministerios,
// para pintar el formulario. Solo datos públicos.
router.get('/:campus', async (req, res) => {
  const campus = campusValido(req, res);
  if (!campus) return;
  try {
    const { rows: c } = await pool.query(
      'SELECT id, nombre FROM campus WHERE id = $1 AND activo = true',
      [campus]
    );
    if (!c.length) return res.status(404).json({ error: 'Esta liga no es válida' });
    const { rows: ministerios } = await pool.query(
      "SELECT id, nombre FROM ministerios WHERE campus = $1 ORDER BY regexp_replace(nombre, '^Staff (de )?', '', 'i')",
      [campus]
    );
    return res.json({ campus: c[0], ministerios });
  } catch (err) {
    console.error('[registro-voluntario] GET:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// POST /api/registro-voluntario/:campus — deja la solicitud pendiente.
router.post('/:campus', async (req, res) => {
  const campus = campusValido(req, res);
  if (!campus) return;

  // Campo trampa: si viene lleno, respondemos "gracias" sin guardar nada.
  if (texto(req.body?.sitio_web)) return res.status(201).json({ ok: true });

  if (demasiados(ipDe(req))) {
    return res.status(429).json({ error: 'Ya recibimos varias solicitudes desde aquí. Intenta más tarde.' });
  }

  const nombre   = texto(req.body?.nombre);
  const apodo    = texto(req.body?.apodo, 40);
  const whatsapp = soloDigitos(req.body?.whatsapp).slice(-10);
  const correo   = texto(req.body?.correo, 120) || null;
  const comentario = texto(req.body?.comentario, 500) || null;
  // El llamado a otro staff o área: todo opcional.
  const interesId = Number.isInteger(Number(req.body?.interes_ministerio_id)) && Number(req.body?.interes_ministerio_id) > 0
    ? Number(req.body.interes_ministerio_id) : null;
  const interesOtra = interesId ? null : (texto(req.body?.interes_otra_area, 120) || null);
  const interesPorque = (interesId || interesOtra || req.body?.interes_otra === true)
    ? (texto(req.body?.interes_porque, 500) || null) : null;
  const asiste   = ASISTE.includes(req.body?.asiste_desde) ? req.body.asiste_desde : null;
  const esMenor  = req.body?.es_menor === true;
  const bautizado = typeof req.body?.bautizado === 'boolean' ? req.body.bautizado : null;
  const iglesiaBautizo = bautizado ? (texto(req.body?.iglesia_bautizo, 120) || null) : null;
  const tutorNombre   = esMenor ? (texto(req.body?.tutor_nombre) || null) : null;
  const tutorWhatsapp = esMenor ? (soloDigitos(req.body?.tutor_whatsapp).slice(-10) || null) : null;

  let cumpleanos = null;
  if (typeof req.body?.cumpleanos === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.cumpleanos)) {
    cumpleanos = req.body.cumpleanos;
  }

  const ministerioIds = Array.isArray(req.body?.ministerio_ids)
    ? [...new Set(req.body.ministerio_ids.map(Number).filter(Number.isInteger))].slice(0, 3)
    : [];

  if (!nombre)  return res.status(400).json({ error: 'Escribe tu nombre completo' });
  if (!apodo)   return res.status(400).json({ error: 'Escribe cómo te gusta que te digan' });
  if (whatsapp.length !== 10) {
    return res.status(400).json({ error: 'Tu WhatsApp debe tener 10 números' });
  }
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
    return res.status(400).json({ error: 'Revisa tu correo' });
  }
  if (esMenor && (!tutorNombre || !tutorWhatsapp || tutorWhatsapp.length !== 10)) {
    return res.status(400).json({ error: 'Escribe el nombre y el WhatsApp de tu papá, mamá o tutor' });
  }

  try {
    // Solo ministerios que de verdad son de este campus.
    let idsValidos = [];
    if (ministerioIds.length) {
      const { rows } = await pool.query(
        'SELECT id FROM ministerios WHERE campus = $1 AND id = ANY($2::bigint[])',
        [campus, ministerioIds]
      );
      const ok = new Set(rows.map(r => Number(r.id)));
      idsValidos = ministerioIds.filter(id => ok.has(id));
    }
    let interesValido = null;
    if (interesId) {
      const { rows } = await pool.query(
        'SELECT id FROM ministerios WHERE campus = $1 AND id = $2', [campus, interesId]
      );
      interesValido = rows.length ? interesId : null;
    }

    await pool.query(
      `INSERT INTO solicitudes_voluntario
         (campus, nombre, apodo, whatsapp, cumpleanos, correo, ministerio_ids,
          asiste_desde, bautizado, iglesia_bautizo, es_menor, tutor_nombre, tutor_whatsapp, comentario,
          interes_ministerio_id, interes_otra_area, interes_porque)
       VALUES ($1,$2,$3,$4,$5,$6,$7::bigint[],$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
      [campus, nombre, apodo, whatsapp, cumpleanos, correo, idsValidos,
       asiste, bautizado, iglesiaBautizo, esMenor, tutorNombre, tutorWhatsapp, comentario,
       interesValido, interesOtra, interesPorque]
    );
    return res.status(201).json({ ok: true });
  } catch (err) {
    // Ya hay una solicitud pendiente con ese WhatsApp: para la persona es lo
    // mismo, ya la recibimos.
    if (err.code === '23505') return res.status(201).json({ ok: true });
    console.error('[registro-voluntario] POST:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

module.exports = router;

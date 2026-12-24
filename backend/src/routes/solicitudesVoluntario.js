const express = require('express');
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const pool    = require('../db/pool');
const { JWT_SECRET } = require('../lib/session');
const { esLiderMinisterio } = require('../lib/liderMinisterio');
const { nombresDeMinisterios, buscarPorWhatsapp } = require('../utils/voluntarios');

const router = express.Router();

// Revisión de las solicitudes que llegan por la liga pública de registro.
//
// - El líder de ministerio ve las de SU campus que pidieron su ministerio o que
//   no eligieron ninguno; al aprobar, la cuenta queda en su ministerio.
// - stewardship / administración ven todas las del campus activo.
// Al aprobar se crea la ficha y la cuenta igual que en el alta del líder
// (clave = últimos 4 del WhatsApp). Si ya había ficha con ese WhatsApp, se usa
// esa y no se duplica.

const ROLES_ELEVADOS = ['stewardship', 'administracion'];

function requireRevisor(req, res, next) {
  const auth  = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'No autorizado' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (!esLiderMinisterio(payload) && !ROLES_ELEVADOS.includes(payload.rol)) {
      return res.status(403).json({ error: 'Acceso denegado' });
    }
    req.authUsuario = payload;
    return next();
  } catch {
    return res.status(401).json({ error: 'Token inválido' });
  }
}

router.use(requireRevisor);

// Contexto SIEMPRE desde la base, nunca del cliente.
async function contexto(req, res) {
  const { rows } = await pool.query(
    'SELECT id, rol, ministerio_id, campus FROM usuarios WHERE id = $1 AND activo = true',
    [req.authUsuario.id]
  );
  if (!rows.length) {
    res.status(401).json({ error: 'Tu cuenta ya no está activa' });
    return null;
  }
  const u = rows[0];
  const elevado = ROLES_ELEVADOS.includes(u.rol);
  // Elevados operan en el campus activo (campusMiddleware); líderes en el suyo.
  const campus = elevado ? (req.campus || u.campus || 'ags') : (u.campus || 'ags');
  if (!elevado && !u.ministerio_id) {
    res.status(400).json({ error: 'Tu cuenta no tiene un ministerio asignado' });
    return null;
  }
  return { usuarioId: u.id, elevado, campus, ministerioId: u.ministerio_id ? Number(u.ministerio_id) : null };
}

// Filtro de visibilidad reutilizable ($1 = campus, $2 = ministerio del líder o null).
const VISIBLE = `s.campus = $1
  AND ($2::bigint IS NULL OR cardinality(s.ministerio_ids) = 0 OR $2::bigint = ANY(s.ministerio_ids))`;

// GET /api/solicitudes-voluntario — pendientes que puedo revisar.
router.get('/', async (req, res) => {
  try {
    const ctx = await contexto(req, res);
    if (!ctx) return;
    const { rows } = await pool.query(
      `SELECT s.id, s.nombre, s.apodo, s.whatsapp, s.cumpleanos, s.correo,
              s.asiste_desde, s.bautizado, s.iglesia_bautizo, s.es_menor, s.tutor_nombre, s.tutor_whatsapp,
              s.comentario, s.created_at, s.interes_otra_area, s.interes_porque,
              (SELECT m.nombre FROM ministerios m WHERE m.id = s.interes_ministerio_id) AS interes_ministerio,
              coalesce((SELECT array_agg(m.nombre ORDER BY m.nombre)
                          FROM ministerios m WHERE m.id = ANY(s.ministerio_ids)), '{}') AS ministerios
         FROM solicitudes_voluntario s
        WHERE s.estado = 'pendiente' AND ${VISIBLE}
        ORDER BY s.created_at`,
      [ctx.campus, ctx.elevado ? null : ctx.ministerioId]
    );
    return res.json({ campus: ctx.campus, solicitudes: rows });
  } catch (err) {
    console.error('[solicitudes-voluntario] GET:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// POST /api/solicitudes-voluntario/:id/aprobar  { apodo? }
router.post('/:id/aprobar', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Solicitud no válida' });
  const apodoNuevo = typeof req.body?.apodo === 'string' ? req.body.apodo.trim().slice(0, 40) : '';

  const client = await pool.connect();
  try {
    const ctx = await contexto(req, res);
    if (!ctx) return;

    await client.query('BEGIN');
    const { rows: sol } = await client.query(
      `SELECT s.* FROM solicitudes_voluntario s
        WHERE s.id = $3 AND s.estado = 'pendiente' AND ${VISIBLE}
        FOR UPDATE`,
      [ctx.campus, ctx.elevado ? null : ctx.ministerioId, id]
    );
    if (!sol.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Esta solicitud ya no está pendiente' });
    }
    const s = sol[0];
    const apodo = apodoNuevo || s.apodo;

    // Ministerio de la cuenta: el del líder que aprueba; si aprueba
    // stewardship, el primero que eligió la persona (o ninguno).
    const pedidos = (s.ministerio_ids || []).map(Number);
    const ministerioCuenta = ctx.elevado ? (pedidos[0] ?? null) : ctx.ministerioId;
    const ministerios = [...new Set([...(ministerioCuenta ? [ministerioCuenta] : []), ...pedidos])];

    // ¿Ya existe ficha con este WhatsApp en el campus? Se usa esa.
    const existente = await buscarPorWhatsapp(client, s.campus, s.whatsapp);
    let fichaId;
    if (existente) {
      fichaId = existente.id;
      await client.query(
        `UPDATE voluntarios
            SET cumpleanos = coalesce(cumpleanos, $2),
                correo     = coalesce(correo, $3)
          WHERE id = $1`,
        [fichaId, s.cumpleanos, s.correo]
      );
    } else {
      const [m1, m2, m3] = await nombresDeMinisterios(client, ministerios);
      const { rows: ficha } = await client.query(
        `INSERT INTO voluntarios (nombre, whatsapp, cumpleanos, correo, campus, ministerio1, ministerio2, ministerio3, registrado_por)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
        [s.nombre, s.whatsapp, s.cumpleanos, s.correo, s.campus, m1, m2, m3, ctx.usuarioId]
      );
      fichaId = ficha[0].id;
    }

    // ¿Ya tiene cuenta de voluntario? Entonces no se crea otra.
    const { rows: cuentaVieja } = await client.query(
      `SELECT id, apodo FROM usuarios WHERE rol = 'voluntario' AND voluntario_id = $1 LIMIT 1`,
      [fichaId]
    );

    let respuesta;
    if (cuentaVieja.length) {
      respuesta = { ya_tenia_cuenta: true, nombre: s.nombre, apodo: cuentaVieja[0].apodo };
    } else {
      if (ministerioCuenta) {
        const { rows: rep } = await client.query(
          `SELECT 1 FROM usuarios
            WHERE rol = 'voluntario' AND ministerio_id = $1
              AND lower(btrim(apodo)) = lower(btrim($2)) LIMIT 1`,
          [ministerioCuenta, apodo]
        );
        if (rep.length) {
          await client.query('ROLLBACK');
          return res.status(409).json({ error: 'Ya hay un voluntario con ese nombre de acceso en el ministerio. Escribe otro.' });
        }
      }
      const clave = s.whatsapp.slice(-4);
      const claveHash = await bcrypt.hash(clave, 10);
      await client.query(
        `INSERT INTO usuarios (nombre, rol, apodo, clave_hash, activo, campus, acceso_global, voluntario_id, ministerio_id)
         VALUES ($1, 'voluntario', $2, $3, true, $4, false, $5, $6)`,
        [s.nombre, apodo, claveHash, s.campus, fichaId, ministerioCuenta]
      );
      respuesta = { ya_tenia_cuenta: false, nombre: s.nombre, apodo, clave, whatsapp: s.whatsapp };
    }

    if (ministerios.length) {
      await client.query(
        `INSERT INTO voluntario_ministerios (voluntario_id, ministerio_id, campus)
         SELECT $1, mid, $2 FROM unnest($3::bigint[]) AS mid
         ON CONFLICT (voluntario_id, ministerio_id) DO NOTHING`,
        [fichaId, s.campus, ministerios]
      );
    }

    await client.query(
      `UPDATE solicitudes_voluntario
          SET estado = 'aprobada', revisado_por = $2, revisado_at = now(), voluntario_id = $3
        WHERE id = $1`,
      [id, ctx.usuarioId, fichaId]
    );
    await client.query('COMMIT');
    return res.json(respuesta);
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch { /* sin tx */ }
    console.error('[solicitudes-voluntario] aprobar:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  } finally {
    client.release();
  }
});

// POST /api/solicitudes-voluntario/:id/rechazar
router.post('/:id/rechazar', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Solicitud no válida' });
  try {
    const ctx = await contexto(req, res);
    if (!ctx) return;
    const { rowCount } = await pool.query(
      `UPDATE solicitudes_voluntario s
          SET estado = 'rechazada', revisado_por = $4, revisado_at = now()
        WHERE s.id = $3 AND s.estado = 'pendiente' AND ${VISIBLE}`,
      [ctx.campus, ctx.elevado ? null : ctx.ministerioId, id, ctx.usuarioId]
    );
    if (!rowCount) return res.status(404).json({ error: 'Esta solicitud ya no está pendiente' });
    return res.json({ ok: true });
  } catch (err) {
    console.error('[solicitudes-voluntario] rechazar:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

module.exports = router;

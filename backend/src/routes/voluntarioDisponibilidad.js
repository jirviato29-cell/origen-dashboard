const express = require('express');
const jwt     = require('jsonwebtoken');
const pool    = require('../db/pool');
const { JWT_SECRET } = require('../lib/session');

const router = express.Router();

// Disponibilidad del voluntario: marca por domingo y por evento del mes.
//
// La tabla `disponibilidad` distingue los dos casos con evento_id: NULL es un
// domingo normal, no-NULL es un evento. Por eso tiene dos indices unicos
// parciales, y por eso un evento que cae en domingo son DOS filas distintas.

const ESTADOS = ['disponible', 'no_disponible'];

// ── Fechas ───────────────────────────────────────────────────────────────────
// Todo se maneja como string 'YYYY-MM-DD' y la aritmetica va en UTC, que no
// tiene horario de verano y por tanto nunca corre un dia.

// "Hoy" en la zona de la iglesia, NO en la del servidor: Render corre en UTC,
// asi que un `new Date()` directo adelanta el bloqueo unas horas (de 18:00 de
// Mexico en adelante, UTC ya es el dia siguiente). 'en-CA' formatea YYYY-MM-DD.
const TZ = 'America/Mexico_City';
const fmtMx = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
});
const hoyMexico = () => fmtMx.format(new Date());

const esFechaISO = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

const aUTC = (iso) => {
  const [a, m, d] = iso.split('-').map(Number);
  return Date.UTC(a, m - 1, d);
};
const desdeUTC = (ms) => new Date(ms).toISOString().slice(0, 10);
const restaDias = (iso, n) => desdeUTC(aUTC(iso) - n * 86400000);

// 0 = domingo
const diaSemana = (iso) => new Date(aUTC(iso)).getUTCDay();
const esDomingo = (iso) => diaSemana(iso) === 0;

// Regla de cierre: el cambio se cierra 1 dia antes (el sabado para el
// domingo). Bloqueado si hoy (en Mexico) ya alcanzo esa fecha limite.
// Comparar strings 'YYYY-MM-DD' es comparacion cronologica correcta.
const estaBloqueada = (iso, hoy) => hoy >= restaDias(iso, 1);

function domingosDelMes(anio, mes) {
  const dias = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const out = [];
  for (let d = 1; d <= dias; d++) {
    const iso = `${anio}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (esDomingo(iso)) out.push(iso);
  }
  return out;
}

// ── Auth ─────────────────────────────────────────────────────────────────────

function requireVoluntario(req, res, next) {
  const auth  = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'No autorizado' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    // Sin voluntario_id no hay ficha que marcar: la cuenta existe pero no
    // apunta a nadie del directorio.
    if (payload.rol !== 'voluntario' || !payload.voluntario_id) {
      return res.status(403).json({ error: 'Acceso denegado' });
    }
    req.authVoluntario = payload;
    return next();
  } catch {
    return res.status(401).json({ error: 'Token inválido' });
  }
}

router.use(requireVoluntario);

// SEGURIDAD: el campus sale de la ficha del voluntario en la BD, buscada por el
// voluntario_id del token. Nunca del cliente ni del header X-Campus: si no, un
// voluntario podria marcarse en los eventos de otro campus. El ministerio_id
// vive en usuarios (lo pone el lider al alta) y define en cuales eventos puede
// servir; se resuelve por el u.id del token para que no lo pueda alterar el
// cliente. Devuelve null y ya respondio si no hay contexto valido.
async function contextoVoluntario(req, res) {
  const { rows } = await pool.query(
    `SELECT v.id AS voluntario_id, v.campus, u.ministerio_id
       FROM voluntarios v
       JOIN usuarios u ON u.voluntario_id = v.id AND u.id = $2
      WHERE v.id = $1`,
    [req.authVoluntario.voluntario_id, req.authVoluntario.id]
  );
  if (rows.length === 0) {
    res.status(403).json({ error: 'Tu ficha de voluntario ya no existe' });
    return null;
  }
  return {
    voluntarioId: rows[0].voluntario_id,
    campus:       rows[0].campus || 'ags',
    ministerioId: rows[0].ministerio_id ?? null,
  };
}

// ── GET /api/voluntario/disponibilidad?mes=YYYY-MM ────────────────────────────
router.get('/', async (req, res) => {
  const mes = req.query.mes;
  if (typeof mes !== 'string' || !/^\d{4}-\d{2}$/.test(mes)) {
    return res.status(400).json({ error: 'Falta el mes en formato YYYY-MM' });
  }
  const [anio, nMes] = mes.split('-').map(Number);
  if (nMes < 1 || nMes > 12) {
    return res.status(400).json({ error: 'Mes inválido' });
  }

  try {
    const ctx = await contextoVoluntario(req, res);
    if (!ctx) return;

    const diasEnMes = new Date(Date.UTC(anio, nMes, 0)).getUTCDate();
    const primerDia = `${mes}-01`;
    const ultimoDia = `${mes}-${String(diasEnMes).padStart(2, '0')}`;
    const hoy = hoyMexico();

    // Eventos del mes de su campus (todos, servicio + informativos). Se
    // agrega el color del tipo con LEFT JOIN a tipos_evento (que vive por
    // campus y por nombre = calendario_eventos.tipo). puede_marcar es true si:
    //  - el evento es de servicio (para_voluntarios), Y
    //  - el evento es ABIERTO (evento_abierto), en cuyo caso cualquiera puede
    //    marcar sin importar su ministerio (incluso sin ministerio_id), O
    //  - el ministerio del voluntario esta entre los del evento.
    // Un evento informativo (para_voluntarios = false) nunca es marcable.
    const { rows: eventos } = await pool.query(
      `SELECT
         e.id,
         e.nombre,
         to_char(e.fecha, 'YYYY-MM-DD') AS fecha,
         e.tipo,
         e.para_voluntarios,
         t.color AS tipo_color,
         (SELECT a.imagen_url FROM avisos a
           WHERE a.evento_id = e.id AND a.imagen_url IS NOT NULL
           ORDER BY a.created_at DESC LIMIT 1) AS imagen_url,
         CASE
           WHEN e.para_voluntarios = false THEN false
           WHEN e.evento_abierto = true THEN true
           WHEN $4::int IS NULL THEN false
           ELSE EXISTS (
             SELECT 1 FROM evento_ministerios em
              WHERE em.evento_id = e.id AND em.ministerio_id = $4::int
           )
         END AS puede_marcar
         FROM calendario_eventos e
         LEFT JOIN tipos_evento t ON t.nombre = e.tipo AND t.campus = e.campus
        WHERE e.campus = $1 AND e.fecha >= $2 AND e.fecha <= $3
        ORDER BY e.fecha, e.id`,
      [ctx.campus, primerDia, ultimoDia, ctx.ministerioId]
    );

    // Lo ya respondido por este voluntario en el mes.
    const { rows: marcas } = await pool.query(
      `SELECT to_char(fecha, 'YYYY-MM-DD') AS fecha, evento_id, estado, nota
         FROM disponibilidad
        WHERE voluntario_id = $1 AND fecha >= $2 AND fecha <= $3`,
      [ctx.voluntarioId, primerDia, ultimoDia]
    );

    const estadoDomingo = new Map();
    const estadoEvento  = new Map();
    const notaDomingo   = new Map();
    const notaEvento    = new Map();
    for (const m of marcas) {
      if (m.evento_id === null) { estadoDomingo.set(m.fecha, m.estado); notaDomingo.set(m.fecha, m.nota); }
      else { estadoEvento.set(m.evento_id, m.estado); notaEvento.set(m.evento_id, m.nota); }
    }

    const dias = [
      ...domingosDelMes(anio, nMes).map((fecha) => ({
        fecha,
        tipo: 'domingo',
        nombre: 'Domingo',
        evento_id: null,
        estado: estadoDomingo.get(fecha) ?? null,
        nota: notaDomingo.get(fecha) ?? null,
        bloqueado: estaBloqueada(fecha, hoy),
        para_voluntarios: false,
        puede_marcar: true,       // domingos siempre marcables (salvo bloqueo)
        tipo_evento: null,
        tipo_color: null,
        imagen_url: null,
      })),
      ...eventos.map((e) => ({
        fecha: e.fecha,
        tipo: 'evento',
        nombre: e.nombre,
        evento_id: e.id,
        estado: estadoEvento.get(e.id) ?? null,
        nota: notaEvento.get(e.id) ?? null,
        bloqueado: estaBloqueada(e.fecha, hoy),
        para_voluntarios: e.para_voluntarios === true,
        puede_marcar: e.puede_marcar === true,
        tipo_evento: e.tipo || null,
        tipo_color: e.tipo_color || null,
        imagen_url: e.imagen_url || null,
      })),
    ].sort((a, b) => (a.fecha === b.fecha ? (a.tipo === 'domingo' ? -1 : 1) : a.fecha < b.fecha ? -1 : 1));

    return res.json({
      mes,
      primerDia,
      diasEnMes,
      // 0 = domingo. Con esto el front sabe cuántos huecos van antes del día 1.
      diaSemanaPrimero: diaSemana(primerDia),
      hoy,
      dias,
    });
  } catch (err) {
    console.error('[voluntario/disponibilidad] GET:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// ── POST /api/voluntario/disponibilidad ───────────────────────────────────────
router.post('/', async (req, res) => {
  const fecha  = req.body?.fecha;
  const estado = req.body?.estado;
  const eventoId = req.body?.evento_id ?? null;
  // Nota opcional ("salgo de viaje"). Solo se guarda cuando dice que no puede.
  const notaCruda = req.body?.nota;
  if (notaCruda != null && typeof notaCruda !== 'string') {
    return res.status(400).json({ error: 'La nota tiene que ser texto' });
  }
  const notaLimpia = (notaCruda || '').trim().slice(0, 200);
  const nota = estado === 'no_disponible' && notaLimpia ? notaLimpia : null;

  if (!esFechaISO(fecha)) {
    return res.status(400).json({ error: 'Falta la fecha en formato YYYY-MM-DD' });
  }
  if (!ESTADOS.includes(estado)) {
    return res.status(400).json({ error: 'Estado inválido' });
  }
  if (eventoId !== null && !Number.isInteger(eventoId)) {
    return res.status(400).json({ error: 'evento_id inválido' });
  }

  try {
    const ctx = await contextoVoluntario(req, res);
    if (!ctx) return;

    if (eventoId === null) {
      // Domingo normal: la fecha tiene que ser realmente un domingo.
      if (!esDomingo(fecha)) {
        return res.status(400).json({ error: 'Esa fecha no es un domingo' });
      }
    } else {
      // Evento: tiene que existir, ser de su campus, caer en esa fecha, ser de
      // servicio Y (ser ABIERTO O estar asignado a su ministerio). Misma regla
      // que puede_marcar del listado. Un evento abierto se permite aunque el
      // voluntario no tenga ministerio_id; por eso ya no hay short-circuit por
      // ministerioId null (para eventos no abiertos, el EXISTS contra
      // em.ministerio_id = NULL no casa y sigue devolviendo 403).
      const { rows } = await pool.query(
        `SELECT 1 FROM calendario_eventos e
          WHERE e.id = $1 AND e.campus = $2
            AND to_char(e.fecha, 'YYYY-MM-DD') = $3
            AND e.para_voluntarios = true
            AND (
              e.evento_abierto = true
              OR EXISTS (
                SELECT 1 FROM evento_ministerios em
                 WHERE em.evento_id = e.id AND em.ministerio_id = $4::int
              )
            )`,
        [eventoId, ctx.campus, fecha, ctx.ministerioId]
      );
      if (rows.length === 0) {
        return res.status(403).json({ error: 'No puedes apuntarte a este evento' });
      }
    }

    // El bloqueo se valida en el servidor, no solo en la pantalla: el front
    // podria estar desactualizado o alguien podria llamar al endpoint directo.
    if (estaBloqueada(fecha, hoyMexico())) {
      return res.status(403).json({ error: 'Ya cerró el cambio para esta fecha' });
    }

    // UPSERT contra el índice único parcial que corresponda. La inferencia
    // necesita repetir el WHERE del índice para saber cuál usar.
    const sql = eventoId === null
      ? `INSERT INTO disponibilidad (voluntario_id, fecha, evento_id, estado, campus, nota)
         VALUES ($1, $2, NULL, $3, $4, $5)
         ON CONFLICT (voluntario_id, fecha) WHERE evento_id IS NULL
         DO UPDATE SET estado = EXCLUDED.estado, nota = EXCLUDED.nota, updated_at = now()
         RETURNING id, to_char(fecha, 'YYYY-MM-DD') AS fecha, evento_id, estado, nota`
      : `INSERT INTO disponibilidad (voluntario_id, fecha, evento_id, estado, campus, nota)
         VALUES ($1, $2, $6, $3, $4, $5)
         ON CONFLICT (voluntario_id, evento_id) WHERE evento_id IS NOT NULL
         DO UPDATE SET estado = EXCLUDED.estado, nota = EXCLUDED.nota, fecha = EXCLUDED.fecha, updated_at = now()
         RETURNING id, to_char(fecha, 'YYYY-MM-DD') AS fecha, evento_id, estado, nota`;

    const params = eventoId === null
      ? [ctx.voluntarioId, fecha, estado, ctx.campus, nota]
      : [ctx.voluntarioId, fecha, estado, ctx.campus, nota, eventoId];

    const { rows } = await pool.query(sql, params);
    return res.json(rows[0]);
  } catch (err) {
    console.error('[voluntario/disponibilidad] POST:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

module.exports = router;
// Se exportan para reusarlos en otras rutas del voluntario (p. ej.
// voluntarioPuestos), igual que liderVoluntarios expone requireLider/contextoLider.
module.exports.requireVoluntario = requireVoluntario;
module.exports.contextoVoluntario = contextoVoluntario;

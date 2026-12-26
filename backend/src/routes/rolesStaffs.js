const express = require('express');
const pool    = require('../db/pool');
// Mismo guard que "Líderes y equipos": solo stewardship o administracion.
const { requireAdmin } = require('./usuarios');

const router = express.Router();
router.use(requireAdmin);

// "Roles" (vista global de stewardship): por fecha, cómo va el rol de CADA
// staff del campus. SOLO LECTURA: asignar puestos es del líder de cada staff.
// Todo se filtra por req.campus (del contexto), nunca del cliente.

const TZ = 'America/Mexico_City';
const fmtMx = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const hoyMexico = () => fmtMx.format(new Date());
const esFechaISO = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const esDomingo = (iso) => { const [a, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(a, m - 1, d)).getUTCDay() === 0; };
function parseEventoId(v) {
  if (v === undefined || v === null || v === '' || v === 'null') return null;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : false;
}

// ── GET /api/roles/fechas?mes=YYYY-MM ─────────────────────────────────────────
// Mismo formato que /lider/programar/fechas (para reusar el selector de fechas):
// todos los domingos del mes + todos los eventos de servicio del campus.
router.get('/fechas', async (req, res) => {
  const mes = req.query.mes;
  if (typeof mes !== 'string' || !/^\d{4}-\d{2}$/.test(mes)) {
    return res.status(400).json({ error: 'Falta el mes en formato YYYY-MM' });
  }
  const [anio, nMes] = mes.split('-').map(Number);
  const dias = new Date(Date.UTC(anio, nMes, 0)).getUTCDate();
  const desde = `${mes}-01`;
  const hasta = `${mes}-${String(dias).padStart(2, '0')}`;
  try {
    const { rows: evs } = await pool.query(
      `SELECT e.id, e.nombre, e.tipo, e.para_voluntarios, to_char(e.fecha, 'YYYY-MM-DD') AS fecha, t.color AS tipo_color
         FROM calendario_eventos e
         LEFT JOIN tipos_evento t ON t.nombre = e.tipo AND t.campus = e.campus
        WHERE e.campus = $1 AND e.fecha >= $2 AND e.fecha <= $3`,
      [req.campus, desde, hasta]
    );
    const porFecha = new Map(evs.map((e) => [e.fecha, e]));
    const fechas = [];
    for (let d = 1; d <= dias; d++) {
      const iso = `${mes}-${String(d).padStart(2, '0')}`;
      if (!esDomingo(iso)) continue;
      const ev = porFecha.get(iso);
      fechas.push({
        fecha: iso, evento_id: null, tipo: 'domingo',
        nombre: ev?.nombre || 'Servicio dominical',
        tipo_evento: ev?.tipo || 'Servicio dominical', tipo_color: ev?.tipo_color || null,
      });
    }
    evs.filter((e) => e.para_voluntarios).forEach((e) => fechas.push({
      fecha: e.fecha, evento_id: e.id, tipo: 'evento', nombre: e.nombre,
      tipo_evento: e.tipo || null, tipo_color: e.tipo_color || null,
    }));
    const hoy = hoyMexico();
    const lista = fechas
      .filter((f) => f.fecha >= hoy)
      .sort((a, b) => (a.fecha === b.fecha ? (a.tipo === 'domingo' ? -1 : 1) : (a.fecha < b.fecha ? -1 : 1)));
    return res.json({ mes, fechas: lista });
  } catch (err) {
    console.error('[roles] GET /fechas:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// ── GET /api/roles?fecha=YYYY-MM-DD&evento_id= ────────────────────────────────
// Un renglón por staff que sirve esa fecha: domingo = todos los staffs; evento
// = todos si es abierto, o solo los ligados en evento_ministerios.
router.get('/', async (req, res) => {
  const fecha = req.query.fecha;
  if (!esFechaISO(fecha)) return res.status(400).json({ error: 'Falta la fecha en formato YYYY-MM-DD' });
  const eventoId = parseEventoId(req.query.evento_id);
  if (eventoId === false) return res.status(400).json({ error: 'evento_id inválido' });
  const campus = req.campus;
  try {
    let filtroMin = '';
    let nombre = 'Servicio dominical';
    if (eventoId === null) {
      if (!esDomingo(fecha)) return res.status(404).json({ error: 'Esa fecha no es domingo' });
    } else {
      const { rows } = await pool.query(
        `SELECT id, nombre, evento_abierto FROM calendario_eventos
          WHERE id = $1 AND campus = $2 AND to_char(fecha, 'YYYY-MM-DD') = $3 AND para_voluntarios = true`,
        [eventoId, campus, fecha]
      );
      if (!rows.length) return res.status(404).json({ error: 'No se encontró ese evento' });
      nombre = rows[0].nombre;
      if (!rows[0].evento_abierto) {
        filtroMin = `AND m.id IN (SELECT ministerio_id FROM evento_ministerios WHERE evento_id = ${Number(eventoId)})`;
      }
    }

    const [{ rows: mins }, { rows: lids }, { rows: pos }, { rows: asig }] = await Promise.all([
      pool.query(`SELECT m.id, m.nombre, m.color FROM ministerios m WHERE m.campus = $1 ${filtroMin}
                  ORDER BY regexp_replace(m.nombre, '^Staff (de )?', '', 'i')`, [campus]),
      pool.query(`SELECT nombre, ministerio_id FROM usuarios
                   WHERE ministerio_id IS NOT NULL AND rol <> 'voluntario' AND activo = true AND campus = $1
                   ORDER BY nombre`, [campus]),
      pool.query(`SELECT id, ministerio_id, nombre FROM posiciones
                   WHERE campus = $1 AND activo = true ORDER BY orden NULLS LAST, nombre`, [campus]),
      pool.query(`SELECT a.ministerio_id, a.posicion_id, a.posicion, a.estado_confirmacion,
                         COALESCE(u.nombre, v.nombre) AS nombre,
                         (COALESCE(regexp_replace(v.whatsapp, '\\D', '', 'g'), '') ~ '\\d{10}$') AS tiene_whatsapp
                    FROM asignaciones a
                    JOIN voluntarios v ON v.id = a.voluntario_id
                    LEFT JOIN usuarios u ON u.voluntario_id = v.id AND u.rol = 'voluntario'
                   WHERE a.campus = $1 AND a.fecha = $2 AND a.evento_id IS NOT DISTINCT FROM $3::int
                   ORDER BY nombre`, [campus, fecha, eventoId]),
    ]);

    // "Rol mandado": tabla nueva (roles_enviados). Si todavía no existe en la
    // base, la pantalla funciona igual y solo no enseña esa columna.
    let enviados = null;
    try {
      const { rows } = await pool.query(
        `SELECT ministerio_id, enviado_at FROM roles_enviados
          WHERE campus = $1 AND fecha = $2 AND evento_id IS NOT DISTINCT FROM $3::int`,
        [campus, fecha, eventoId]
      );
      enviados = new Map(rows.map((r) => [Number(r.ministerio_id), r.enviado_at]));
    } catch (e) {
      if (e.code !== '42P01') throw e; // 42P01 = la tabla no existe todavía
    }

    const staffs = mins.map((m) => {
      const id = Number(m.id);
      const puestos = pos.filter((p) => Number(p.ministerio_id) === id).map((p) => {
        const gente = asig.filter((a) => Number(a.ministerio_id) === id && Number(a.posicion_id) === Number(p.id));
        return {
          id: p.id, nombre: p.nombre,
          personas: gente.map((a) => ({ nombre: a.nombre, estado: a.estado_confirmacion, tiene_whatsapp: a.tiene_whatsapp })),
        };
      });
      return {
        id, nombre: m.nombre, color: m.color,
        lideres: lids.filter((l) => Number(l.ministerio_id) === id).map((l) => l.nombre),
        puestos,
        rol_mandado: enviados ? (enviados.get(id) || null) : undefined,
      };
    });

    return res.json({ fecha, evento_id: eventoId, nombre, guarda_rol_mandado: !!enviados, staffs });
  } catch (err) {
    console.error('[roles] GET:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

module.exports = router;

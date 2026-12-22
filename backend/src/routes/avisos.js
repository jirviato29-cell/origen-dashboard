const express = require('express');
const jwt     = require('jsonwebtoken');
const webpush = require('web-push');
const pool    = require('../db/pool');
const multer  = require('multer');
const supabase = require('../utils/supabaseClient');
const { JWT_SECRET } = require('../lib/session');
const {
  TIPOS_VALIDOS,
  filtroSuscripciones,
} = require('../lib/avisosDestinatarios');
const { campusValidos } = require('../lib/campusValidos');

const router = express.Router();

// ── Configuración VAPID ───────────────────────────────────────────────────────
// Mismas claves de entorno que routes/push.js. Se leen del entorno (Render),
// nunca del código. web-push guarda las claves en un singleton, así que volver a
// llamar setVapidDetails aquí es idempotente y deja este router autocontenido.
const VAPID_PUBLIC  = process.env.VAPID_PUBLIC_KEY  || '';
const VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY || '';
const VAPID_SUBJECT = process.env.VAPID_SUBJECT     || 'mailto:origen@example.com';
const vapidConfigurado = Boolean(VAPID_PUBLIC && VAPID_PRIVATE);
if (vapidConfigurado) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);
}

// ── Auth: SOLO stewardship, verificado del TOKEN (nunca del body) ─────────────
function requireStewardship(req, res, next) {
  const auth  = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'No autorizado' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (payload?.rol !== 'stewardship') {
      return res.status(403).json({ error: 'Acceso denegado' });
    }
    req.authUsuario = payload;
    return next();
  } catch {
    return res.status(401).json({ error: 'Token inválido' });
  }
}
router.use(requireStewardship);

// Campus del stewardship. Los 3 campus son INDEPENDIENTES: cada quien manda y ve
// SOLO los avisos de su campus. El campus NUNCA se toma del body/query (no se
// puede elegir otro campus); se resuelve del contexto del usuario, igual que
// campusMiddleware: con acceso_global opera en el campus activo (header
// X-Campus, validado); el resto, siempre en su propio campus del token.
function campusDelUsuario(req) {
  const p = req.authUsuario || {};
  const reales = campusValidos();
  const propio = p.campus || reales[0] || 'ags';
  if (p.acceso_global) {
    const h = req.headers['x-campus'];
    return (h && reales.includes(h)) ? h : propio;
  }
  return propio;
}

// ── Constantes de validación ──────────────────────────────────────────────────
// El título sigue corto (cabe en la notificación). El texto ahora puede ser
// largo: NO viaja completo en el push, sino que se lee dentro de la app.
const MAX_TITULO  = 60;
const MAX_MENSAJE = 2000;

// Longitud del adelanto que sí viaja en la notificación (el resto se lee en la
// app). La resolución de destinatarios y filtros vive en lib/avisosDestinatarios.
const ADELANTO_MAX = 120;

// Recorta el texto a un adelanto para la notificación: corta en la última
// palabra completa dentro del límite y agrega puntos suspensivos si se cortó.
// El texto completo NUNCA viaja en el push; se lee dentro de la app.
function adelantoTexto(texto, max = ADELANTO_MAX) {
  const limpio = String(texto || '').replace(/\s+/g, ' ').trim();
  if (limpio.length <= max) return limpio;
  const cortado = limpio.slice(0, max);
  const ultimoEspacio = cortado.lastIndexOf(' ');
  const base = ultimoEspacio > 0 ? cortado.slice(0, ultimoEspacio) : cortado;
  return `${base.trimEnd()}…`;
}

// ── GET /api/avisos/destinatarios ─────────────────────────────────────────────
// Conteo previo (para el modal de confirmación): a cuántas PERSONAS con
// notificaciones activas llegaría el aviso con los filtros dados.
router.get('/destinatarios', async (req, res) => {
  try {
    const campus = campusDelUsuario(req);   // del contexto, no del query
    const tipo   = String(req.query.tipo_destinatario || '');
    const ministerioId = req.query.ministerio_id ? Number(req.query.ministerio_id) : null;

    if (!TIPOS_VALIDOS.includes(tipo))    return res.status(400).json({ error: 'Tipo de destinatario inválido' });
    if (ministerioId !== null && !Number.isInteger(ministerioId)) {
      return res.status(400).json({ error: 'ministerio_id inválido' });
    }

    const { where, params } = filtroSuscripciones({ campus, ministerioId, tipo });
    // Una fila por PERSONA (agrupada por usuario, no por dispositivo), ordenada
    // alfabéticamente. El conteo es el número de personas; los nombres van para
    // el modal de confirmación. No cambia la lógica de resolución de filtros.
    const { rows } = await pool.query(
      `SELECT u.nombre
         FROM push_suscripciones ps
         JOIN usuarios u ON u.id = ps.usuario_id
        WHERE ${where}
        GROUP BY u.id, u.nombre
        ORDER BY lower(u.nombre) ASC`,
      params
    );
    const nombres = rows.map((r) => r.nombre).filter(Boolean);
    return res.json({ total: nombres.length, nombres });
  } catch (err) {
    console.error('[avisos] GET /destinatarios:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// ── POST /api/avisos ──────────────────────────────────────────────────────────
// Envía un aviso push masivo a las suscripciones que cumplen los filtros y deja
// registro en `avisos`. El emisor (creado_por) sale del token, no del body.
// ── Imagen del aviso (flyer) ──────────────────────────────────────────────────
// Se sube primero (POST /api/avisos/imagen) y el aviso guarda solo la URL
// pública. Solo se aceptan URLs de NUESTRA carpeta, para que un aviso nunca
// muestre una imagen de otro sitio.
const BUCKET_IMAGENES = 'avisos-imagenes';
const IMG_TIPOS = ['image/jpeg', 'image/png', 'image/webp'];
const IMG_MAX = 5 * 1024 * 1024;
const subirImagen = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: IMG_MAX + 1 },
  fileFilter: (_req, file, cb) => (IMG_TIPOS.includes(file.mimetype)
    ? cb(null, true)
    : cb(new Error('Solo se aceptan imágenes JPG, PNG o WEBP.'))),
});

function prefijoImagenes() {
  const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  return `${base}/storage/v1/object/public/${BUCKET_IMAGENES}/`;
}
function imagenValida(url) {
  if (url == null || url === '') return true;
  return typeof url === 'string' && url.startsWith(prefijoImagenes()) && !url.includes('..');
}

// ── POST /api/avisos/imagen ───────────────────────────────────────────────────
router.post('/imagen', (req, res) => {
  subirImagen.single('file')(req, res, async (err) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'La imagen pasa de 5 MB.' : err.message });
    }
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: 'No se recibió la imagen.' });
    if (req.file.size > IMG_MAX) return res.status(400).json({ error: 'La imagen pasa de 5 MB.' });
    try {
      const ext = req.file.mimetype === 'image/png' ? 'png' : req.file.mimetype === 'image/webp' ? 'webp' : 'jpg';
      const nombre = `${campusDelUsuario(req)}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: errSubida } = await supabase.storage.from(BUCKET_IMAGENES)
        .upload(nombre, req.file.buffer, { contentType: req.file.mimetype, cacheControl: '31536000', upsert: false });
      if (errSubida) throw errSubida;
      const { data } = supabase.storage.from(BUCKET_IMAGENES).getPublicUrl(nombre);
      return res.json({ url: data.publicUrl });
    } catch (e) {
      console.error('[avisos] POST /imagen:', e?.message || e);
      return res.status(500).json({ error: 'No se pudo subir la imagen' });
    }
  });
});

router.post('/', async (req, res) => {
  if (!vapidConfigurado) {
    return res.status(503).json({ error: 'El servidor no tiene configuradas las claves VAPID' });
  }
  try {
    const titulo  = typeof req.body?.titulo  === 'string' ? req.body.titulo.trim()  : '';
    const mensaje = typeof req.body?.mensaje === 'string' ? req.body.mensaje.trim() : '';
    const campus  = campusDelUsuario(req);   // del contexto, no del body: solo su campus
    const tipo    = req.body?.tipo_destinatario;
    const ministerioId = req.body?.ministerio_id == null ? null : Number(req.body.ministerio_id);
    const imagenUrl = typeof req.body?.imagen_url === 'string' && req.body.imagen_url.trim() ? req.body.imagen_url.trim() : null;
    const eventoId  = req.body?.evento_id == null || req.body.evento_id === '' ? null : Number(req.body.evento_id);

    // Validación estricta. Con imagen, el mensaje es opcional (el flyer ya lo dice).
    if (!titulo)  return res.status(400).json({ error: 'El título es obligatorio' });
    if (!mensaje && !imagenUrl) return res.status(400).json({ error: 'El mensaje es obligatorio' });
    if (!imagenValida(imagenUrl)) return res.status(400).json({ error: 'Imagen inválida' });
    if (eventoId !== null) {
      if (!Number.isInteger(eventoId)) return res.status(400).json({ error: 'evento_id inválido' });
      const { rows: ev } = await pool.query('SELECT 1 FROM calendario_eventos WHERE id = $1 AND campus = $2', [eventoId, campus]);
      if (ev.length === 0) return res.status(400).json({ error: 'Ese evento no es de tu campus' });
    }
    if (titulo.length  > MAX_TITULO)  return res.status(400).json({ error: `El título no puede pasar de ${MAX_TITULO} caracteres` });
    if (mensaje.length > MAX_MENSAJE) return res.status(400).json({ error: `El mensaje no puede pasar de ${MAX_MENSAJE} caracteres` });
    if (!TIPOS_VALIDOS.includes(tipo))    return res.status(400).json({ error: 'Tipo de destinatario inválido' });
    if (ministerioId !== null && !Number.isInteger(ministerioId)) {
      return res.status(400).json({ error: 'ministerio_id inválido' });
    }

    // Suscripciones que cumplen los filtros (con su usuario para contar personas).
    const { where, params } = filtroSuscripciones({ campus, ministerioId, tipo });
    const { rows: subs } = await pool.query(
      `SELECT ps.id, ps.usuario_id, ps.endpoint, ps.p256dh, ps.auth
         FROM push_suscripciones ps
         JOIN usuarios u ON u.id = ps.usuario_id
        WHERE ${where}`,
      params
    );

    const totalPersonas = new Set(subs.map((s) => s.usuario_id)).size;

    // Se registra el aviso ANTES de enviar para tener su id: la notificación
    // lleva la URL /avisos/ID y el texto completo se lee dentro de la app. Los
    // totales se guardan ahora (destinatarios) y se ajustan al final (entregados).
    const { rows: insertados } = await pool.query(
      `INSERT INTO avisos (titulo, texto, destinatarios, campus, ministerio_id, creado_por, total_destinatarios, total_entregados, imagen_url, evento_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 0, $8, $9)
       RETURNING id`,
      [titulo, mensaje, tipo, campus, ministerioId, req.authUsuario.id, totalPersonas, imagenUrl, eventoId]
    );
    const avisoId = insertados[0].id;

    // El push NO lleva el texto completo: solo un adelanto (primeros ~120
    // caracteres, cortado en palabra completa). La URL apunta al aviso concreto.
    const payload = JSON.stringify({
      titulo,
      cuerpo: mensaje ? adelantoTexto(mensaje) : 'Toca para ver la imagen del evento',
      ...(imagenUrl ? { image: imagenUrl } : {}),
      url:   `/avisos/${avisoId}`,
      avisoId,
      icon:  '/pwa-192x192.png',
      badge: '/badge.png',
    });

    // Envío en lotes de 100 con Promise.allSettled: un fallo individual nunca
    // detiene el resto. Las suscripciones muertas (404/410) se borran para que
    // la tabla no se llene de basura. "Entregado" se cuenta por PERSONA: basta
    // que uno de sus dispositivos reciba el push.
    const personasEntregadas = new Set();
    const idsMuertas = [];
    const LOTE = 100;

    for (let i = 0; i < subs.length; i += LOTE) {
      const lote = subs.slice(i, i + LOTE);
      const resultados = await Promise.allSettled(
        lote.map((s) => webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload
        ))
      );
      resultados.forEach((r, idx) => {
        const sub = lote[idx];
        if (r.status === 'fulfilled') {
          personasEntregadas.add(sub.usuario_id);
        } else {
          const code = r.reason?.statusCode;
          if (code === 404 || code === 410) idsMuertas.push(sub.id);
        }
      });
    }

    // Limpieza de suscripciones muertas (best-effort, no crítico).
    if (idsMuertas.length > 0) {
      await pool.query('DELETE FROM push_suscripciones WHERE id = ANY($1::bigint[])', [idsMuertas])
        .catch((e) => console.error('[avisos] limpieza de muertas falló:', e?.message));
    }
    // Refresca ultimo_ok de las que sí entregaron (best-effort).
    const idsOk = subs.filter((s) => personasEntregadas.has(s.usuario_id)).map((s) => s.id);
    if (idsOk.length > 0) {
      await pool.query('UPDATE push_suscripciones SET ultimo_ok = now() WHERE id = ANY($1::bigint[])', [idsOk])
        .catch(() => { /* no crítico */ });
    }

    const totalEntregados = personasEntregadas.size;
    const totalFallidos   = totalPersonas - totalEntregados;

    // Ajusta el total de entregados REAL sobre el aviso ya registrado.
    await pool.query('UPDATE avisos SET total_entregados = $1 WHERE id = $2', [totalEntregados, avisoId])
      .catch((e) => console.error('[avisos] update total_entregados falló:', e?.message));

    return res.json({
      total_destinatarios: totalPersonas,
      total_entregados:    totalEntregados,
      total_fallidos:      totalFallidos,
    });
  } catch (err) {
    console.error('[avisos] POST /:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// ── GET /api/avisos ───────────────────────────────────────────────────────────
// Historial: últimos 30 avisos DEL CAMPUS ACTIVO (más recientes primero), con el
// nombre del ministerio (si aplica) y el conteo de LEÍDOS.
//
// Se filtra por el campus activo (header X-Campus, que el front manda en cada
// petición). Antes NO se filtraba y el historial mezclaba los campus: los avisos
// de Aguascalientes aparecían también en Guadalajara y Mérida. Se incluyen los
// avisos enviados a 'todos' los campus, porque también aplican a este campus
// (mismo criterio que la lectura del destinatario, filtroAvisosParaUsuario).
router.get('/', async (req, res) => {
  try {
    const campus = campusDelUsuario(req);   // del contexto, no del header crudo
    // Incluye los avisos históricos enviados a 'todos' (antes existía esa opción);
    // los envíos nuevos ya son siempre de un solo campus.
    const filtro = `WHERE (a.campus = $1 OR a.campus = 'todos')`;
    const params = [campus];

    const { rows } = await pool.query(
      `SELECT a.id,
              a.titulo,
              a.texto,
              a.destinatarios,
              a.campus,
              a.ministerio_id,
              m.nombre AS ministerio_nombre,
              a.total_destinatarios,
              a.total_entregados,
              a.created_at,
              a.imagen_url,
              a.evento_id,
              (SELECT COUNT(*)::int FROM avisos_vistos av WHERE av.aviso_id = a.id) AS total_leidos
         FROM avisos a
         LEFT JOIN ministerios m ON m.id = a.ministerio_id
        ${filtro}
        ORDER BY a.created_at DESC
        LIMIT 30`,
      params
    );
    return res.json(rows);
  } catch (err) {
    console.error('[avisos] GET /:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// ── GET /api/avisos/:id/lectores ──────────────────────────────────────────────
// Solo stewardship (heredado del router). Nombres de quienes ABRIERON el aviso y
// la fecha de lectura, del más reciente al más antiguo.
router.get('/:id/lectores', async (req, res) => {
  const avisoId = Number(req.params.id);
  if (!Number.isInteger(avisoId)) {
    return res.status(400).json({ error: 'id inválido' });
  }
  try {
    const { rows } = await pool.query(
      `SELECT u.nombre, av.visto_at
         FROM avisos_vistos av
         JOIN usuarios u ON u.id = av.usuario_id
        WHERE av.aviso_id = $1
        ORDER BY av.visto_at DESC`,
      [avisoId]
    );
    return res.json({ total: rows.length, lectores: rows });
  } catch (err) {
    console.error('[avisos] GET /:id/lectores:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

module.exports = router;

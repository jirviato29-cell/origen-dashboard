require('dotenv').config();
require('dns').setDefaultResultOrder('ipv4first');
const express = require('express');
const cors = require('cors');

const campusMiddleware           = require('./middleware/campus');
const requireAuth                = require('./middleware/requireAuth');
const campusRouter               = require('./routes/campus');
const authRouter          = require('./routes/auth');
const authVoluntarioRouter = require('./routes/authVoluntario');
const usuariosRouter      = require('./routes/usuarios');
const equiposRouter       = require('./routes/equipos');
const voluntariosRouter   = require('./routes/voluntarios');
const liderVoluntariosRouter = require('./routes/liderVoluntarios');
const liderPosicionesRouter = require('./routes/liderPosiciones');
const liderProgramarRouter = require('./routes/liderProgramar');
const liderPerfilRouter = require('./routes/liderPerfil');
const voluntarioDisponibilidadRouter = require('./routes/voluntarioDisponibilidad');
const voluntarioPuestosRouter        = require('./routes/voluntarioPuestos');
const ingresosRouter      = require('./routes/ingresos');
const gastosRouter        = require('./routes/gastos');
const gastosEventosRouter = require('./routes/gastosEventos');
const categoriasRouter    = require('./routes/categorias');
const dashboardRouter     = require('./routes/dashboard');
const asistenciaRouter    = require('./routes/asistencia');
const ofrendasRouter      = require('./routes/ofrendas');
const eventosRouter       = require('./routes/eventos');
const comprobantesRouter         = require('./routes/comprobantes');
const calendarioRouter           = require('./routes/calendario');
const serviciosDominicalesRouter = require('./routes/serviciosDominicales');
const participantesRouter        = require('./routes/participantes');
const abonosRouter               = require('./routes/abonos');
const cortesRouter               = require('./routes/cortes');
const visitantesRouter           = require('./routes/visitantes');
const ofrendasEspecialesRouter   = require('./routes/ofrendas_especiales');
const tiposEventoRouter          = require('./routes/tiposEvento');
const ministeriosRouter          = require('./routes/ministerios');
const camposPersonalizadosRouter = require('./routes/camposPersonalizados');
const pushRouter                 = require('./routes/push');
const miPerfilRouter             = require('./routes/miPerfil');
const avisosRouter               = require('./routes/avisos');
const misAvisosRouter            = require('./routes/misAvisos');
const whatsappWebhookRouter      = require('./routes/whatsappWebhook');
const recordatoriosRouter        = require('./routes/recordatoriosVoluntarios');
const voluntarioWhatsappRouter   = require('./routes/voluntarioWhatsapp');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
// rawBody: el webhook de WhatsApp necesita el cuerpo tal cual para revisar la firma de Meta.
app.use(express.json({ verify: (req, _res, buf) => { req.rawBody = buf; } }));

app.get('/api/health', (req, res) => res.json({ status: 'ok', app: 'Origen Dashboard' }));

// Rutas públicas (sin campus middleware)
app.use('/api', authRouter);
app.use('/api', authVoluntarioRouter);
app.use('/api/campus', campusRouter);

// Notificaciones push: ruta protegida con su PROPIO middleware de JWT
// (acepta cualquier rol autenticado). No depende de req.campus, por eso se
// monta antes del campusMiddleware.
app.use('/api/push', pushRouter);

// Perfil de solo lectura del usuario del token (nombre, campus, ministerio) para
// la pestaña Configuración. Mismo criterio que push: acepta cualquier rol y no
// depende de req.campus, así que se monta antes del campusMiddleware.
app.use('/api/mi-perfil', miPerfilRouter);

// Avisos push masivos (solo stewardship). Verifica el rol del token y resuelve
// los destinatarios en el backend; no depende de req.campus (el campus es un
// filtro del body), por eso se monta antes del campusMiddleware.
app.use('/api/avisos', avisosRouter);

// Lectura de avisos por el destinatario (voluntario/líder). Resuelve todo por el
// usuario del token (campus/ministerio/rol desde la base), no depende de
// req.campus, así que se monta antes del campusMiddleware, igual que push.
app.use('/api/mis-avisos', misAvisosRouter);

// WhatsApp: webhook de Meta (firma propia) y envío semanal (llave propia o
// sesión de stewardship/pastor para la vista previa). No dependen de req.campus.
app.use('/api/whatsapp/webhook', whatsappWebhookRouter);
app.use('/api/recordatorios', recordatoriosRouter);

// A partir de aquí todas las peticiones resuelven req.campus
app.use(campusMiddleware);

app.use('/api/usuarios',    usuariosRouter);
// Protegido: mismo requireAdmin (stewardship/administracion). Vista global de
// ministerios con su lider y voluntarios con cuenta. Solo lectura, por campus.
app.use('/api/equipos',     equiposRouter);
app.use('/api/voluntarios', voluntariosRouter);
// Protegido: el router exige token y rol de líder/staff (requireLider).
app.use('/api/lider/voluntarios', liderVoluntariosRouter);
// Protegido: mismo requireLider. Catálogo de posiciones del ministerio (PASO 5).
app.use('/api/lider/posiciones', liderPosicionesRouter);
// Protegido: mismo requireLider. Programar servicio: fechas, detalle y asignar (PASO 5).
app.use('/api/lider/programar', liderProgramarRouter);
// Protegido: mismo requireLider. Perfil del líder (nombre de su ministerio).
app.use('/api/lider/perfil', liderPerfilRouter);
// Protegido: el router exige token y rol de voluntario (requireVoluntario).
app.use('/api/voluntario/disponibilidad', voluntarioDisponibilidadRouter);
// Protegido: mismo requireVoluntario. "Mis puestos": ve sus asignaciones (solo lectura).
app.use('/api/voluntario/puestos', voluntarioPuestosRouter);
// Protegido: mismo requireVoluntario. Acepta avisos por WhatsApp y su número.
app.use('/api/voluntario/whatsapp', voluntarioWhatsappRouter);


// Finanzas: exigen sesión (cualquier rol).
app.use('/api/ingresos',   requireAuth, ingresosRouter);
app.use('/api/gastos',     requireAuth, gastosRouter);
app.use('/api/gastos-eventos', requireAuth, gastosEventosRouter);
app.use('/api/categorias', requireAuth, categoriasRouter);
app.use('/api/dashboard',  requireAuth, dashboardRouter);
app.use('/api/asistencia', asistenciaRouter);
app.use('/api/ofrendas',   requireAuth, ofrendasRouter);
app.use('/api/eventos',        eventosRouter);
app.use('/api/comprobantes',          comprobantesRouter);
app.use('/api/calendario',           calendarioRouter);
app.use('/api/servicios-dominicales', serviciosDominicalesRouter);
app.use('/api/participantes',         participantesRouter);
app.use('/api/abonos',               requireAuth, abonosRouter);
app.use('/api/cortes',               requireAuth, cortesRouter);
app.use('/api/visitantes',              visitantesRouter);
app.use('/api/ofrendas-especiales',    ofrendasEspecialesRouter);
app.use('/api/tipos-evento',           tiposEventoRouter);
app.use('/api/ministerios',            ministeriosRouter);
app.use('/api/campos-personalizados',  camposPersonalizadosRouter);

app.use((err, req, res, _next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Error interno del servidor' });
});

app.listen(PORT, () => {
  console.log(`Origen Dashboard API corriendo en http://localhost:${PORT}`);
});

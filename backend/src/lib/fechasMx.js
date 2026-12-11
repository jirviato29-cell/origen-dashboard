// Fechas en la zona de la iglesia (Render corre en UTC). Strings 'YYYY-MM-DD'.
const TZ = 'America/Mexico_City';
const fmtMx = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const hoyMexico = () => fmtMx.format(new Date());

const aUTC = (iso) => { const [a, m, d] = iso.split('-').map(Number); return Date.UTC(a, m - 1, d); };
const desdeUTC = (ms) => new Date(ms).toISOString().slice(0, 10);
const sumaDias = (iso, n) => desdeUTC(aUTC(iso) + n * 86400000);
const diaSemana = (iso) => new Date(aUTC(iso)).getUTCDay(); // 0 = domingo

// El próximo domingo después de hoy (si hoy es domingo, el de la otra semana).
function proximoDomingo(hoy = hoyMexico()) {
  const faltan = (7 - diaSemana(hoy)) % 7 || 7;
  return sumaDias(hoy, faltan);
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
  'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
// '2026-12-13' → '13 de diciembre'
function fechaLarga(iso) {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} de ${MESES[m - 1]}`;
}

module.exports = { hoyMexico, sumaDias, diaSemana, proximoDomingo, fechaLarga };

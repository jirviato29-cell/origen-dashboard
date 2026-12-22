// Piezas compartidas por "Mi servicio" y "Mi agenda" del voluntario: colores,
// fechas en español y los estilos grandes pensados para adultos mayores.

export const FONT = '"DM Sans",-apple-system,BlinkMacSystemFont,system-ui,sans-serif';
export const NAVY = '#112540';
export const NARANJA = '#E0561A';
export const VERDE = '#15915A';
export const ROJO = '#C2302B';
export const GRIS = '#4F5A69';

export const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const DIAS_CORTO = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export const aUTC = (iso) => { const [a, m, d] = iso.split('-').map(Number); return Date.UTC(a, m - 1, d); };
export const dow = (iso) => new Date(aUTC(iso)).getUTCDay();
export const fechaTexto = (iso) => `${DIAS[dow(iso)]} ${Number(iso.slice(8, 10))} de ${MESES[Number(iso.slice(5, 7)) - 1]}`;
export const diasHasta = (hoy, iso) => Math.round((aUTC(iso) - aUTC(hoy)) / 86400000);
export const cuandoEs = (hoy, iso) => {
  if (!hoy) return '';
  const n = diasHasta(hoy, iso);
  if (n <= 0) return 'Es hoy';
  if (n === 1) return 'Es mañana';
  return `Faltan ${n} días`;
};
export const nombreDe = (it) => (it.tipo === 'domingo' ? 'Servicio del domingo' : it.nombre);
export const primerNombre = (s) => String(s || '').trim().split(/\s+/)[0] || '';

export const CSS = `
.ms{font-family:${FONT};color:${NAVY};width:100%;max-width:760px;display:flex;flex-direction:column;gap:22px;letter-spacing:-.005em;}
.ms *{box-sizing:border-box;}
.ms-hola{font-size:26px;font-weight:800;line-height:1.2;margin:0;}
.ms-hola-s{font-size:18px;color:${GRIS};margin-top:6px;line-height:1.4;}

.ms-hero{background:linear-gradient(135deg,#0B1A2F,#1A3354);border-radius:22px;padding:24px 22px;color:#fff;box-shadow:0 12px 30px rgba(11,26,47,.18);}
.ms-hero-eye{font-size:16px;font-weight:700;color:#FFB48A;}
.ms-hero-f{font-size:30px;font-weight:800;line-height:1.15;margin-top:6px;letter-spacing:-.02em;}
.ms-hero-c{display:inline-block;margin-top:10px;font-size:16px;font-weight:700;background:rgba(255,255,255,.12);border-radius:999px;padding:6px 14px;}
.ms-hero-q{font-size:22px;font-weight:700;margin-top:20px;}
.ms-hero-p{margin-top:16px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);border-radius:16px;padding:14px 16px;}
.ms-hero-p .l{font-size:16px;color:#C9D6E8;}
.ms-hero-p .v{font-size:24px;font-weight:800;margin-top:2px;}
.ms-hero-p .m{font-size:16px;color:#C9D6E8;margin-top:2px;}
.ms-btns{display:flex;gap:12px;margin-top:16px;}
.ms-estado{display:flex;align-items:center;gap:12px;margin-top:18px;font-size:22px;font-weight:800;}
.ms-estado .c{width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;}
.ms-cerrado{margin-top:16px;font-size:18px;line-height:1.4;color:#E4ECF6;}

.ms-sec-t{font-size:22px;font-weight:800;margin:0 0 4px;}
.ms-sec-s{font-size:17px;color:${GRIS};margin:0 0 14px;line-height:1.4;}
.ms-list{display:flex;flex-direction:column;gap:12px;}
.ms-row{background:#fff;border:1.5px solid #E2E6EC;border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:12px;}
.ms-row-top{display:flex;align-items:center;gap:14px;}
.ms-chip{width:64px;height:64px;border-radius:16px;background:${NAVY};color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;flex-shrink:0;}
.ms-chip .d{font-size:16px;font-weight:700;color:#BFD0E6;line-height:1;}
.ms-chip .n{font-size:28px;font-weight:800;line-height:1.05;}
.ms-row-n{font-size:20px;font-weight:800;line-height:1.25;overflow-wrap:anywhere;}
.ms-row-m{font-size:16px;color:${GRIS};margin-top:3px;}
.ms-row-e{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;}
.ms-row-e .s{display:inline-flex;align-items:center;gap:10px;font-size:19px;font-weight:800;}

.ms-prox{background:#fff;border:1.5px solid #E2E6EC;border-radius:18px;overflow:hidden;}
.ms-prox-i{display:flex;align-items:center;gap:14px;padding:14px 16px;border-top:1px solid #EEF1F5;}
.ms-prox-i:first-child{border-top:none;}
.ms-prox-dot{width:14px;height:14px;border-radius:50%;flex-shrink:0;}
.ms-prox-n{font-size:19px;font-weight:700;line-height:1.25;}
.ms-prox-f{font-size:16px;color:${GRIS};margin-top:2px;}
.ms-vacio{font-size:18px;color:${GRIS};padding:18px 16px;line-height:1.4;}
.ms-link{display:flex;align-items:center;justify-content:center;gap:8px;min-height:56px;margin-top:12px;border-radius:14px;border:1.5px solid #CBD2DC;background:#fff;color:${NAVY};font-size:18px;font-weight:700;text-decoration:none;}
.ms-err{padding:14px 16px;border-radius:14px;background:#FCEBEA;border:1px solid #F3CBC9;color:${ROJO};font-size:17px;font-weight:600;line-height:1.4;}
.ms-cargando{font-size:18px;color:${GRIS};padding:20px 4px;}
.ms-cuenta{font-size:17px;font-weight:700;color:${VERDE};background:#E6F5EC;border-radius:999px;padding:8px 16px;align-self:flex-start;}

/* "¡Gracias!" con palomita animada */
.ms-gr{position:fixed;inset:0;z-index:60;background:rgba(11,26,47,.55);display:flex;align-items:center;justify-content:center;padding:24px;animation:msFade .2s ease-out;}
.ms-gr-b{background:#fff;border-radius:26px;padding:34px 30px;text-align:center;max-width:340px;width:100%;animation:msPop .35s cubic-bezier(.2,1.4,.4,1);}
.ms-gr-c{width:104px;height:104px;border-radius:50%;margin:0 auto 18px;display:flex;align-items:center;justify-content:center;}
.ms-gr-c path{stroke-dasharray:40;stroke-dashoffset:40;animation:msDraw .45s .15s ease-out forwards;}
.ms-gr-t{font-size:30px;font-weight:800;color:${NAVY};}
.ms-gr-s{font-size:18px;color:${GRIS};margin-top:8px;line-height:1.4;}
/* "¿Nos dices por qué?" al decir que no */
.ms-nt-b{background:#fff;border-radius:24px;padding:26px 22px;max-width:420px;width:100%;animation:msPop .3s cubic-bezier(.2,1.4,.4,1);}
.ms-nt-t{font-size:24px;font-weight:800;color:${NAVY};line-height:1.25;}
.ms-nt-o{display:flex;align-items:center;gap:10px;margin-top:14px;background:#FFF1E8;color:#B4461A;border-radius:14px;padding:12px 14px;font-size:19px;font-weight:800;line-height:1.3;}
.ms-nt-o svg{flex-shrink:0;}
.ms-nt-s{font-size:17px;color:${GRIS};margin-top:6px;line-height:1.4;}
.ms-nt-f{font-size:16px;color:${GRIS};margin-top:4px;}
.ms-nt-x{width:100%;min-height:110px;margin-top:14px;border:1.5px solid #CBD2DC;border-radius:14px;padding:12px 14px;font-family:${FONT};font-size:18px;color:${NAVY};resize:vertical;}
.ms-nt-x:focus{outline:none;border-color:${NAVY};}
.ms-nota{font-size:17px;color:${GRIS};line-height:1.4;background:#F5F7FA;border-radius:12px;padding:10px 12px;}
.ms-nota b{color:${NAVY};}
/* Mi agenda compacta: pastillas de meses y renglones */
.ag-meses{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 4px;scrollbar-width:none;}
.ag-meses::-webkit-scrollbar{display:none;}
.ag-cab{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap;}
.ag-cab h3{font-size:20px;font-weight:800;margin:0;}
.ag-res{font-size:15px;color:${GRIS};font-weight:600;}
.ag-res b{font-weight:800;}
.ag-lista{background:#fff;border:1.5px solid #E2E6EC;border-radius:18px;overflow:hidden;}
.ag-r{display:flex;align-items:center;gap:12px;padding:12px 14px;border-top:1px solid #EEF1F5;}
.ag-r:first-child{border-top:none;}
.ag-r-f{width:46px;flex-shrink:0;text-align:center;line-height:1.05;}
.ag-r-f .d{display:block;font-size:13px;font-weight:700;color:${GRIS};}
.ag-r-f .n{display:block;font-size:24px;font-weight:800;color:${NAVY};}
.ag-r-f.tinta{border:1.5px solid transparent;border-radius:10px;padding:4px 0;}
.ag-r-t{flex:1;min-width:0;}
.ag-r-n{font-size:17px;font-weight:700;line-height:1.25;display:flex;align-items:center;gap:8px;overflow-wrap:anywhere;}
.ag-r-n.dom{font-weight:600;color:#3A4656;}
.ag-r-dot{width:10px;height:10px;border-radius:50%;flex-shrink:0;}
.ag-r-s{font-size:15px;font-weight:600;margin-top:2px;}
.ag-r-nota{font-size:14px;color:${GRIS};margin-top:3px;font-style:italic;overflow-wrap:anywhere;}
.ag-r-b{display:flex;gap:8px;flex-shrink:0;}
.ag-r-img{all:unset;cursor:pointer;margin-top:5px;font-size:15px;font-weight:800;color:#E0561A;text-decoration:underline;text-underline-offset:3px;}
.ag-img-fondo{position:fixed;inset:0;z-index:1000;background:rgba(8,16,30,.88);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:18px;}
.ag-img-fondo img{max-width:100%;max-height:78vh;border-radius:14px;box-shadow:0 10px 40px rgba(0,0,0,.4);}
.ag-img-cerrar{min-height:52px;padding:0 28px;border-radius:14px;border:none;background:#fff;color:#112540;font-size:18px;font-weight:800;cursor:pointer;}
.ag-grupo{display:flex;flex-direction:column;gap:8px;}
.ag-mes-t{font-size:15px;font-weight:800;color:${GRIS};text-transform:capitalize;padding-left:4px;}
.mi-prox{background:linear-gradient(160deg,#13294B 0%,#0B1A2F 100%);color:#fff;border-radius:18px;padding:14px 14px 14px 14px;box-shadow:0 6px 18px rgba(11,26,47,.18);}
.mi-prox-t{font-size:14px;font-weight:800;color:#FF9A5C;margin-bottom:10px;}
.mi-prox-row{display:flex;align-items:center;gap:12px;}
.mi-prox-n{font-size:19px;font-weight:800;line-height:1.2;overflow-wrap:anywhere;}
.mi-prox-s{font-size:15px;font-weight:700;margin-top:3px;}
.mi-prox-nota{font-size:14px;color:#C9D4E3;margin-top:3px;font-style:italic;overflow-wrap:anywhere;}
.mi-tile{width:52px;height:56px;flex-shrink:0;border-radius:12px;background:${NAVY};color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.05;}
.mi-tile .d{font-size:12px;font-weight:700;opacity:.8;}
.mi-tile .n{font-size:22px;font-weight:800;}
.mi-tile.claro{background:#fff;color:${NAVY};}
.mi-tile.claro .d{color:${GRIS};opacity:1;}
.mi-txt{flex:1;min-width:0;}
.mi-r{display:flex;align-items:center;gap:12px;padding:10px 12px;background:#fff;border:1.5px solid #D8E0EB;border-left:5px solid ${NAVY};border-radius:14px;}
.mi-r-n{font-size:17px;font-weight:700;line-height:1.25;color:${NAVY};overflow-wrap:anywhere;}
.mi-r-s{font-size:15px;font-weight:600;margin-top:2px;}
.mi-cuando{flex-shrink:0;font-size:14px;font-weight:700;color:#5B6B82;text-align:right;max-width:84px;line-height:1.2;}
.mi-yo{display:flex;align-items:center;gap:12px;}
.mi-avatar{width:46px;height:46px;border-radius:50%;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;background:${NAVY};color:#fff;font-size:20px;font-weight:800;}
.mi-yo-t{font-size:14px;font-weight:700;color:${GRIS};}
.mi-yo-n{font-size:20px;font-weight:800;color:${NAVY};line-height:1.15;}
.mi-yo-c{display:flex;flex-direction:column;align-items:center;line-height:1.05;font-size:13px;font-weight:700;color:${GRIS};}
.mi-yo-c b{font-size:22px;color:${NAVY};}
.ag-mas{display:flex;align-items:center;justify-content:center;gap:8px;min-height:48px;border-radius:14px;border:1.5px dashed #CBD2DC;color:${NAVY};font-size:17px;font-weight:700;text-decoration:none;margin-bottom:24px;}
@keyframes msFade{from{opacity:0}to{opacity:1}}
@keyframes msPop{from{transform:scale(.7);opacity:0}to{transform:scale(1);opacity:1}}
@keyframes msDraw{to{stroke-dashoffset:0}}
@media (prefers-reduced-motion: reduce){.ms-gr,.ms-gr-b,.ms-gr-c path{animation:none;stroke-dashoffset:0;}}
@media(min-width:720px){.ms-hero{padding:30px 32px;}.ms-hero-f{font-size:34px;}}
`;


// Los 12 meses que se pueden ver, de este mes en adelante ('YYYY-MM').
export const docesMeses = (desde) => Array.from({ length: 12 }, (_, i) => {
  const [a, m] = desde.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1 + i, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
});
export const difMeses = (de, a) => {
  const [a1, m1] = de.split('-').map(Number);
  const [a2, m2] = a.split('-').map(Number);
  return (a2 - a1) * 12 + (m2 - m1);
};

import { useMemo } from 'react';
import AvisoDestacado from '../../components/AvisoDestacado';
import { I } from '../../components/Icons';
import { useTiposEvento } from '../../context/TiposEventoContext';
import useDisponibilidadMes, { claveItem } from '../../hooks/useDisponibilidadMes';

// "Calendario de la iglesia" del voluntario: SOLO PARA VER. En lugar de una
// cuadrícula con cuadritos chicos, cada fecha del mes es un renglón grande con
// su día, el nombre del evento y (si ya contestaste) tu respuesta. Para contestar
// se usa la pantalla "Mi servicio". Nada por debajo de 16px.

const FONT = '"DM Sans",-apple-system,BlinkMacSystemFont,system-ui,sans-serif';
const NAVY = '#112540';
const GRIS = '#4F5A69';
const VERDE = '#15915A';
const ROJO = '#C2302B';
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const DIAS_CORTO = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const dow = (iso) => { const [a, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(a, m - 1, d)).getUTCDay(); };
const nombreMes = (mes) => MESES[Number(mes.slice(5, 7)) - 1];
const sumaMesTxt = (mes, n) => {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return MESES[d.getUTCMonth()];
};

const CSS = `
.ci{font-family:${FONT};color:${NAVY};width:100%;max-width:760px;display:flex;flex-direction:column;gap:18px;}
.ci *{box-sizing:border-box;}
.ci-nav{display:flex;align-items:center;justify-content:space-between;gap:10px;background:#fff;border:1.5px solid #E2E6EC;border-radius:18px;padding:10px;}
.ci-mes{font-size:26px;font-weight:800;text-align:center;flex:1;}
.ci-mes small{display:block;font-size:16px;font-weight:600;color:${GRIS};}
.ci-dia{display:flex;gap:14px;align-items:flex-start;background:#fff;border:1.5px solid #E2E6EC;border-radius:18px;padding:16px;}
.ci-dia.pasado{opacity:.55;}
.ci-dia.hoy{border-color:#FF6B2B;box-shadow:0 0 0 3px #FFE5D6;}
.ci-chip{width:64px;height:64px;border-radius:16px;background:${NAVY};color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;flex-shrink:0;}
.ci-chip .d{font-size:16px;font-weight:700;color:#BFD0E6;line-height:1;}
.ci-chip .n{font-size:28px;font-weight:800;line-height:1.05;}
.ci-evs{display:flex;flex-direction:column;gap:10px;min-width:0;flex:1;padding-top:2px;}
.ci-ev-n{display:flex;align-items:center;gap:10px;font-size:20px;font-weight:800;line-height:1.25;overflow-wrap:anywhere;}
.ci-ev-dot{width:14px;height:14px;border-radius:50%;flex-shrink:0;}
.ci-ev-t{font-size:16px;color:${GRIS};margin-top:2px;margin-left:24px;}
.ci-ev-r{display:inline-flex;align-items:center;gap:8px;font-size:17px;font-weight:700;margin-top:6px;margin-left:24px;}
.ci-hoy{font-size:16px;font-weight:800;color:#E0561B;}
.ci-vacio{font-size:18px;color:${GRIS};background:#fff;border:1.5px dashed #CBD2DC;border-radius:18px;padding:26px 18px;text-align:center;line-height:1.4;}
.ci-err{padding:14px 16px;border-radius:14px;background:#FCEBEA;border:1px solid #F3CBC9;color:${ROJO};font-size:17px;font-weight:600;}
`;

function BotonMes({ onClick, children, label }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} style={{
      minHeight: 56, minWidth: 56, padding: '0 14px', borderRadius: 14, border: '1.5px solid #CBD2DC',
      background: '#fff', color: NAVY, fontFamily: FONT, fontSize: 17, fontWeight: 700, cursor: 'pointer',
      display: 'inline-flex', alignItems: 'center', gap: 6,
    }}>{children}</button>
  );
}

export default function CalendarioIglesia() {
  const { mes, dias, hoyISO, cargando, error, irAMes, irHoy } = useDisponibilidadMes();
  const { tipoColor = {} } = useTiposEvento() || {};

  // Una tarjeta por fecha del mes con sus eventos (el domingo trae el servicio).
  const porFecha = useMemo(() => {
    const map = new Map();
    for (const d of dias) {
      if (!map.has(d.fecha)) map.set(d.fecha, []);
      map.get(d.fecha).push(d);
    }
    return [...map.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  }, [dias]);

  const colorDe = (it) => (it.tipo === 'domingo'
    ? (tipoColor['Servicio dominical'] || '#2C86C4')
    : (tipoColor[it.tipo_evento] || it.tipo_color || '#FF6B2B'));

  const esMesActual = hoyISO && mes === hoyISO.slice(0, 7);

  return (
    <>
      <AvisoDestacado />
      <div className="ci">
        <style>{CSS}</style>

        <div className="ci-nav">
          <BotonMes onClick={() => irAMes(-1)} label="Mes anterior">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M15 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <span className="ci-hide-sm">{sumaMesTxt(mes, -1)}</span>
          </BotonMes>
          <div className="ci-mes">
            {nombreMes(mes)}
            <small>{mes.slice(0, 4)}</small>
          </div>
          <BotonMes onClick={() => irAMes(1)} label="Mes siguiente">
            <span className="ci-hide-sm">{sumaMesTxt(mes, 1)}</span>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </BotonMes>
        </div>
        {!esMesActual && hoyISO && (
          <button type="button" onClick={irHoy} style={{
            alignSelf: 'center', minHeight: 52, padding: '0 22px', borderRadius: 999, border: 'none',
            background: '#FFF4EE', color: '#C2410C', fontFamily: FONT, fontSize: 17, fontWeight: 700, cursor: 'pointer',
          }}>Regresar a este mes</button>
        )}

        {error && <div className="ci-err">{error}</div>}
        {cargando ? (
          <div className="ci-vacio">Cargando el calendario…</div>
        ) : porFecha.length === 0 ? (
          <div className="ci-vacio">Este mes no hay eventos en el calendario.</div>
        ) : porFecha.map(([fecha, items]) => {
          const esHoy = fecha === hoyISO;
          const pasado = hoyISO && fecha < hoyISO;
          return (
            <div key={fecha} className={`ci-dia${esHoy ? ' hoy' : ''}${pasado ? ' pasado' : ''}`}>
              <div className="ci-chip">
                <span className="d">{DIAS_CORTO[dow(fecha)]}</span>
                <span className="n">{Number(fecha.slice(8, 10))}</span>
              </div>
              <div className="ci-evs">
                {esHoy && <div className="ci-hoy">Hoy</div>}
                {items.map(it => (
                  <div key={claveItem(it)}>
                    <div className="ci-ev-n">
                      <span className="ci-ev-dot" style={{ background: colorDe(it) }} />
                      {it.tipo === 'domingo' ? 'Servicio del domingo' : it.nombre}
                    </div>
                    <div className="ci-ev-t">{DIAS[dow(fecha)]}{it.tipo_evento ? ` · ${it.tipo_evento}` : ''}</div>
                    {it.estado === 'disponible' && <div className="ci-ev-r" style={{ color: VERDE }}><I.check size={20} /> Vas a servir</div>}
                    {it.estado === 'no_disponible' && <div className="ci-ev-r" style={{ color: ROJO }}><I.x size={20} /> Dijiste que no puedes</div>}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <style>{`@media(max-width:420px){.ci-hide-sm{display:none;}}`}</style>
    </>
  );
}

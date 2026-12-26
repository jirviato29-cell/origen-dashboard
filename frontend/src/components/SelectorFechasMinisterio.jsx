import { useEffect, useMemo, useState } from 'react';
import { liderProgramarApi } from '../services/api';
import { useTiposEvento } from '../context/TiposEventoContext';

// Selector de fechas del ministerio, compartido por las pantallas del líder que
// trabajan sobre una fecha (Programar servicio y Quién va dónde): navegación de
// mes + tarjetas de fecha (con el color de su tipo de evento) + leyenda de
// contadores. Es CONTROLADO por callbacks para no duplicar la lógica en cada
// pantalla:
//   onSelect(fechaObj|null)  -> avisa qué fecha quedó elegida (auto-elige la 1ª)
//   onError(msg)             -> reporta errores de carga al contenedor
//   reloadSignal             -> al cambiar, re-consulta el mes actual (p.ej. tras
//                               asignar/quitar en Programar servicio, para que los
//                               contadores de las tarjetas se refresquen).
// Reusa el mismo endpoint /lider/programar/fechas y los mapas de color de
// useTiposEvento (tipoCellBg/tipoColor), igual que el resto del calendario.

const NAVY_900   = '#112540';
const ORANGE_500 = '#FF6B2B';
const GRAY_500   = '#7A8699';
const GRAY_300   = '#CBD2DC';
const GRAY_200   = '#E2E6EC';
const GRAY_50    = '#F6F7F9';

const DIAS_SEM = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const CSS = `
.sfm-nav{display:flex;align-items:center;gap:8px;margin:6px 0 8px;}
.sfm-mes{font-size:15px;font-weight:800;color:${NAVY_900};text-transform:capitalize;flex:1;}
/* Una sola fila que se desliza con el dedo; cada fecha es una pastilla chica. */
.sfm-fechas{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 8px;scrollbar-width:thin;-webkit-overflow-scrolling:touch;}
.sfm-pill{flex:0 0 auto;position:relative;}
.sfm-ley{display:flex;align-items:center;gap:6px;font-size:12px;color:${GRAY_500};font-weight:600;}
.sfm-ley-dot{width:9px;height:9px;border-radius:50%;background:${ORANGE_500};}
.sfm-falta{position:absolute;top:-3px;right:-3px;width:11px;height:11px;border-radius:50%;background:${ORANGE_500};border:2px solid #fff;}
.sfm-empty{padding:22px 16px;text-align:center;border:1px dashed ${GRAY_200};border-radius:12px;background:${GRAY_50};}
.sfm-empty-t{font-size:13px;font-weight:700;color:${NAVY_900};}
.sfm-empty-s{font-size:12px;color:${GRAY_500};margin-top:4px;}
.sfm-loading{padding:20px;text-align:center;font-size:13px;color:${GRAY_500};}
`;

// index.css:106 tiene `.app button { font: inherit; color: inherit; }`, que por
// especificidad le gana a las clases: los botones van con estilo INLINE.
const FUENTE_BTN = {
  fontFamily: '"DM Sans", -apple-system, BlinkMacSystemFont, system-ui, sans-serif',
  fontWeight: 700,
};
const estiloFlecha = () => ({ ...FUENTE_BTN, fontSize: 16, width: 34, height: 34, borderRadius: 10, border: `1px solid ${GRAY_200}`, background: '#fff', color: NAVY_900, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' });
// Tarjeta de fecha pintada con el color de su tipo (fondo = tipoCellBg[tipo],
// barra lateral = tipoColor[tipo]). Sin tipo/mapa → neutro. La SELECCIONADA se
// distingue con un anillo naranja (boxShadow), sin perder el color del tipo.
const estiloPill = (activa, accent) => ({
  ...FUENTE_BTN,
  cursor: 'pointer',
  minHeight: 44,
  padding: '0 16px',
  borderRadius: 999,
  fontSize: 15,
  whiteSpace: 'nowrap',
  border: `1.5px solid ${activa ? NAVY_900 : GRAY_200}`,
  borderBottom: `3px solid ${activa ? NAVY_900 : (accent || GRAY_300)}`,
  background: activa ? NAVY_900 : '#fff',
  color: activa ? '#fff' : NAVY_900,
});

// ── Helpers de mes (aritmética UTC para no correr de día por zona) ────────────
const mesDeHoy = () => {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`;
};
const sumaMes = (mes, n) => {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};
const tituloMes = (mes) => {
  const [a, m] = mes.split('-').map(Number);
  return `${MESES[m - 1]} ${a}`;
};
const diaDeISO = (iso) => Number(iso.slice(8, 10));
const dowDeISO = (iso) => {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
};

// Clave estable de una fecha (fecha + evento, o 'dom' para domingos sin evento).
const claveFecha = (f) => `${f.fecha}|${f.evento_id ?? 'dom'}`;

// `cargarFechas` (opcional) cambia de dónde salen las fechas; por omisión, las
// del staff del líder. Stewardship lo usa con las de todos los staffs.
export default function SelectorFechasMinisterio({ onSelect, onError, onFechas, faltaEn, inicial, reloadSignal = 0, cargarFechas }) {
  // Mismos mapas de color que el calendario de stewardship (provider app-wide).
  const { tipoColor = {} } = useTiposEvento() || {};
  // `inicial` ({ fecha, evento_id }) abre directo en esa fecha, p. ej. desde
  // Eventos de la iglesia.
  const [mes, setMes] = useState(() => (inicial?.fecha ? inicial.fecha.slice(0, 7) : mesDeHoy()));
  const [claveInicial, setClaveInicial] = useState(() => (inicial?.fecha ? claveFecha(inicial) : null));
  const [fechas, setFechas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [sel, setSel] = useState(null); // clave de la fecha elegida

  // Fechas del mes. Se re-consulta al cambiar de mes o al pulsar reloadSignal.
  useEffect(() => {
    let vivo = true;
    setCargando(true);
    (async () => {
      try {
        const { data } = await (cargarFechas || liderProgramarApi.getFechas)(mes);
        if (!vivo) return;
        const lista = Array.isArray(data.fechas) ? data.fechas : [];
        setFechas(lista);
        onFechas?.(lista);
        onError?.('');
        // Conserva la selección si sigue existiendo; si no, elige la primera.
        setSel(prev => {
          if (claveInicial && lista.some(f => claveFecha(f) === claveInicial)) return claveInicial;
          const sigue = prev && lista.some(f => claveFecha(f) === prev);
          return sigue ? prev : (lista.length ? claveFecha(lista[0]) : null);
        });
        setClaveInicial(null);
      } catch (err) {
        if (vivo) {
          onError?.(err.response?.data?.error || 'No se pudieron cargar las fechas');
          setFechas([]);
          setSel(null);
        }
      } finally {
        if (vivo) setCargando(false);
      }
    })();
    return () => { vivo = false; };
  }, [mes, reloadSignal]); // eslint-disable-line react-hooks/exhaustive-deps

  const fechaSel = useMemo(
    () => fechas.find(f => claveFecha(f) === sel) || null,
    [fechas, sel],
  );

  // Avisa al contenedor SOLO cuando cambia la fecha elegida (no en cada recarga
  // de contadores): así el detalle no se vuelve a pedir de más.
  useEffect(() => { onSelect?.(fechaSel); }, [sel]); // eslint-disable-line react-hooks/exhaustive-deps

  const irAMes = (n) => { setSel(null); setFechas([]); setMes(m => sumaMes(m, n)); };

  return (
    <div>
      <style>{CSS}</style>

      <div className="sfm-nav">
        <div className="sfm-mes">{tituloMes(mes)}</div>
        <button style={estiloFlecha()} onClick={() => irAMes(-1)} aria-label="Mes anterior">‹</button>
        <button style={estiloFlecha()} onClick={() => irAMes(1)} aria-label="Mes siguiente">›</button>
      </div>

      {cargando ? (
        <div className="sfm-loading">Cargando fechas…</div>
      ) : fechas.length === 0 ? (
        <div className="sfm-empty">
          <div className="sfm-empty-t">No hay fechas próximas en este mes.</div>
          <div className="sfm-empty-s">Se muestran solo las fechas de hoy en adelante donde sirve tu staff.</div>
        </div>
      ) : (
        <>
          <div className="sfm-fechas">
            {fechas.map((f) => {
              const activa = claveFecha(f) === sel;
              const accent = f.tipo_evento ? tipoColor[f.tipo_evento] : null;
              return (
                <button key={claveFecha(f)} className="sfm-pill" style={estiloPill(activa, accent)}
                  onClick={() => setSel(claveFecha(f))} title={f.nombre} aria-pressed={activa}>
                  {DIAS_SEM[dowDeISO(f.fecha)]} {diaDeISO(f.fecha)}
                  {faltaEn?.(f) && <span className="sfm-falta" aria-label="Le faltan puestos" />}
                </button>
              );
            })}
          </div>
          {faltaEn && fechas.some(f => faltaEn(f)) && (
            <div className="sfm-ley"><span className="sfm-ley-dot" />Le faltan puestos por llenar</div>
          )}
        </>
      )}
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { calendarioApi } from '../../services/api';
import { useTiposEvento } from '../../context/TiposEventoContext';
import useLiderPerfil from '../../hooks/useLiderPerfil';

// "Eventos de la iglesia" del líder: lista del mes (sin cuadrícula), de hoy en
// adelante. Todos los eventos de la iglesia y, marcados, en los que sirve su
// staff. La regla de "sirve tu staff" es la MISMA que usa Asignar puestos
// (backend /lider/programar/fechas):
//   - todos los domingos (servicio dominical);
//   - un evento marcado para voluntarios que está abierto a todos los staffs,
//     o que tiene a este staff entre sus ministerios (evento_ministerios).
// Un evento que no es para voluntarios se muestra como informativo.

const NAVY_900 = '#112540';
const ORANGE_500 = '#FF6B2B';
const ORANGE_600 = '#E0561B';
const ORANGE_50 = '#FFF4EE';
const GRAY_600 = '#5B6675';
const GRAY_500 = '#7A8699';
const GRAY_200 = '#E2E6EC';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

const pad = (n) => String(n).padStart(2, '0');
const mesDeHoy = () => { const n = new Date(); return `${n.getFullYear()}-${pad(n.getMonth() + 1)}`; };
const hoyISO = () => { const n = new Date(); return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`; };
const sumaMes = (mes, n) => { const [a, m] = mes.split('-').map(Number); const d = new Date(a, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const dowDeISO = (iso) => { const [a, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(a, m - 1, d)).getUTCDay(); };
const domingosDe = (mes) => {
  const [a, m] = mes.split('-').map(Number);
  const out = [];
  for (let d = 1; d <= new Date(a, m, 0).getDate(); d++) {
    const iso = `${mes}-${pad(d)}`;
    if (dowDeISO(iso) === 0) out.push(iso);
  }
  return out;
};

const CSS = `
.evl-nav{display:flex;align-items:center;gap:8px;margin-bottom:10px;}
.evl-mes{font-size:15px;font-weight:800;color:${NAVY_900};text-transform:capitalize;flex:1;}
.evl-filtro{display:flex;gap:8px;margin-bottom:12px;}
.evl-lista{display:flex;flex-direction:column;gap:8px;}
.evl-fila{display:flex;align-items:center;gap:12px;padding:10px 12px;border:1px solid ${GRAY_200};border-radius:14px;background:#fff;border-left-width:5px;}
.evl-fila.mio{background:${ORANGE_50};border-color:#F7CDB6;}
.evl-dia{width:48px;flex-shrink:0;text-align:center;border-radius:10px;padding:5px 0;}
.evl-dia-n{font-size:19px;font-weight:800;line-height:1.1;}
.evl-dia-d{font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;}
.evl-info{flex:1;min-width:0;}
.evl-nombre{font-size:15px;font-weight:800;color:${NAVY_900};line-height:1.25;}
.evl-tipo{font-size:12.5px;color:${GRAY_600};margin-top:2px;}
.evl-sirve{display:inline-block;margin-top:5px;font-size:11.5px;font-weight:800;color:${ORANGE_600};}
.evl-ir{flex-shrink:0;font-size:13px;font-weight:800;color:#fff;background:${ORANGE_500};padding:9px 12px;border-radius:10px;text-decoration:none;white-space:nowrap;}
.evl-msg{padding:18px;text-align:center;font-size:13px;color:${GRAY_500};}
`;

const FLECHA = { fontFamily: 'inherit', fontWeight: 800, fontSize: 16, width: 34, height: 34, borderRadius: 10, border: `1px solid ${GRAY_200}`, background: '#fff', color: NAVY_900, cursor: 'pointer' };
const PILL = (on) => ({ fontFamily: 'inherit', fontWeight: 800, fontSize: 14, minHeight: 40, padding: '0 16px', borderRadius: 999, cursor: 'pointer', border: `1.5px solid ${on ? NAVY_900 : GRAY_200}`, background: on ? NAVY_900 : '#fff', color: on ? '#fff' : NAVY_900 });

// Tinte suave del color del tipo para la cajita de la fecha.
function tinte(hex, a) {
  let h = (hex || '#9CB0CC').replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export default function CalendarioLider() {
  const { ministerioId } = useLiderPerfil();
  const { tipoColor = {} } = useTiposEvento() || {};
  const [mes, setMes] = useState(mesDeHoy);
  const [eventos, setEventos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [soloMio, setSoloMio] = useState(false);
  const year = Number(mes.slice(0, 4));

  useEffect(() => {
    let vivo = true;
    (async () => {
      setCargando(true);
      try {
        const { data } = await calendarioApi.getAll({ year });
        if (vivo) setEventos(Array.isArray(data) ? data : []);
      } catch {
        if (vivo) setEventos([]);
      } finally {
        if (vivo) setCargando(false);
      }
    })();
    return () => { vivo = false; };
  }, [year]);

  const filas = useMemo(() => {
    const hoy = hoyISO();
    const mios = (ev) => ev.para_voluntarios === true && (
      ev.evento_abierto === true
      || (ev.ministerio_ids || []).map(String).includes(String(ministerioId)));
    const lista = [
      ...domingosDe(mes).map(f => ({ clave: `${f}|dom`, fecha: f, evento_id: null, nombre: 'Servicio dominical', tipo: 'Servicio dominical', mio: true })),
      ...eventos
        .filter(ev => String(ev.fecha || '').slice(0, 7) === mes)
        .map(ev => ({ clave: `${String(ev.fecha).slice(0, 10)}|${ev.id}`, fecha: String(ev.fecha).slice(0, 10), evento_id: ev.id, nombre: ev.nombre, tipo: ev.tipo, mio: mios(ev) })),
    ].filter(f => f.fecha >= hoy);
    lista.sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.evento_id == null ? -1 : 1));
    return soloMio ? lista.filter(f => f.mio) : lista;
  }, [eventos, mes, ministerioId, soloMio]);

  const [, m] = mes.split('-').map(Number);

  return (
    <div>
      <style>{CSS}</style>

      <div className="evl-nav">
        <div className="evl-mes">{MESES[m - 1]} {year}</div>
        <button style={FLECHA} onClick={() => setMes(x => sumaMes(x, -1))} aria-label="Mes anterior">‹</button>
        <button style={FLECHA} onClick={() => setMes(x => sumaMes(x, 1))} aria-label="Mes siguiente">›</button>
      </div>

      <div className="evl-filtro">
        <button style={PILL(!soloMio)} onClick={() => setSoloMio(false)} aria-pressed={!soloMio}>Todos</button>
        <button style={PILL(soloMio)} onClick={() => setSoloMio(true)} aria-pressed={soloMio}>Donde sirve mi staff</button>
      </div>

      {cargando ? (
        <div className="evl-msg">Cargando…</div>
      ) : filas.length === 0 ? (
        <div className="evl-msg">{soloMio ? 'Tu staff no sirve en ninguna fecha que quede en este mes.' : 'Ya no quedan eventos en este mes.'}</div>
      ) : (
        <div className="evl-lista">
          {filas.map((f) => {
            const color = tipoColor[f.tipo] || (f.evento_id == null ? '#9CB0CC' : '#64748B');
            const destino = `/lider_ministerio/programar?fecha=${f.fecha}${f.evento_id != null ? `&evento=${f.evento_id}` : ''}`;
            return (
              <div key={f.clave} className={`evl-fila${f.mio ? ' mio' : ''}`} style={{ borderLeftColor: color }}>
                <div className="evl-dia" style={{ background: tinte(color, 0.16), color: NAVY_900 }}>
                  <div className="evl-dia-n">{Number(f.fecha.slice(8, 10))}</div>
                  <div className="evl-dia-d" style={{ color: GRAY_600 }}>{DIAS[dowDeISO(f.fecha)]}</div>
                </div>
                <div className="evl-info">
                  <div className="evl-nombre">{f.nombre}</div>
                  {f.tipo && f.tipo !== f.nombre && <div className="evl-tipo">{f.tipo}</div>}
                  {f.mio && <span className="evl-sirve">Sirve tu staff</span>}
                </div>
                {f.mio && <Link to={destino} className="evl-ir">Asignar</Link>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

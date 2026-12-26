import { useEffect, useMemo, useState } from 'react';
import { liderProgramarApi } from '../../services/api';

// "Historial": las fechas que YA PASARON del mes, con a quién le tocó cada
// puesto y qué contestó. Ojo: el sistema guarda la asignación y la respuesta
// del voluntario, no si de verdad llegó; por eso los textos no dicen "asistió".

const NAVY_900 = '#112540';
const ROJO = '#D23B36';
const ORANGE_600 = '#E0561B';
const ORANGE_50 = '#FFF4EE';
const GRAY_600 = '#5B6675';
const GRAY_500 = '#7A8699';
const GRAY_200 = '#E2E6EC';
const GRAY_100 = '#EEF1F5';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

const RESPUESTA = {
  confirmado: { t: 'Confirmó', c: '#0F7A49' },
  rechazado:  { t: 'Dijo que no podía', c: ROJO },
  pendiente:  { t: 'No contestó', c: '#B7791F' },
};

const CSS = `
.his-nav{display:flex;align-items:center;gap:8px;margin-bottom:12px;}
.his-mes{font-size:15px;font-weight:800;color:${NAVY_900};text-transform:capitalize;flex:1;}
.his-msg{padding:18px;text-align:center;font-size:13px;color:${GRAY_500};}
.his-lista{display:flex;flex-direction:column;gap:10px;}
.his-fecha{border:1px solid ${GRAY_200};border-radius:14px;background:#fff;overflow:hidden;}
.his-fecha-h{display:flex;align-items:baseline;gap:8px;padding:10px 14px;background:${GRAY_100};}
.his-fecha-d{font-size:14px;font-weight:800;color:${NAVY_900};}
.his-fecha-n{font-size:12.5px;color:${GRAY_600};}
.his-fila{display:flex;gap:10px;padding:8px 14px;border-top:1px solid ${GRAY_100};font-size:13.5px;align-items:baseline;flex-wrap:wrap;}
.his-fila:first-of-type{border-top:none;}
.his-puesto{width:38%;min-width:110px;color:${GRAY_600};font-weight:700;font-size:12.5px;}
.his-quien{font-weight:700;color:${NAVY_900};}
.his-resp{font-size:12px;font-weight:700;margin-left:auto;}
.his-veces{margin-top:16px;border:1px solid ${GRAY_200};border-radius:14px;padding:12px 14px;background:#fff;}
.his-veces-t{font-size:14px;font-weight:800;color:${NAVY_900};}
.his-veces-s{font-size:12px;color:${GRAY_500};margin:2px 0 8px;}
.his-chips{display:flex;flex-wrap:wrap;gap:6px;}
.his-chip{font-size:12.5px;font-weight:600;padding:5px 10px;border-radius:999px;background:${GRAY_100};color:${GRAY_600};}
.his-chip.ojo{background:${ORANGE_50};color:${ORANGE_600};}
`;

const FLECHA = {
  fontFamily: 'inherit', fontWeight: 800, fontSize: 16, width: 34, height: 34, borderRadius: 10,
  border: `1px solid ${GRAY_200}`, background: '#fff', color: NAVY_900, cursor: 'pointer',
};

const mesDeHoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const sumaMes = (mes, n) => {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(a, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const dowDeISO = (iso) => { const [a, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(a, m - 1, d)).getUTCDay(); };

export default function TableroServicio() {
  const [mes, setMes] = useState(mesDeHoy);
  const [filas, setFilas] = useState([]);
  const [estado, setEstado] = useState('cargando');

  useEffect(() => {
    let vivo = true;
    (async () => {
      setEstado('cargando');
      try {
        const { data } = await liderProgramarApi.getHistorial(mes);
        if (!vivo) return;
        setFilas(Array.isArray(data?.asignaciones) ? data.asignaciones : []);
        setEstado('ok');
      } catch {
        if (vivo) { setFilas([]); setEstado('error'); }
      }
    })();
    return () => { vivo = false; };
  }, [mes]);

  // Agrupa por fecha (la más reciente primero, como viene del servidor).
  const fechas = useMemo(() => {
    const mapa = new Map();
    for (const f of filas) {
      const k = `${f.fecha}|${f.evento_id ?? 'dom'}`;
      if (!mapa.has(k)) mapa.set(k, { fecha: f.fecha, nombre: f.nombre, gente: [] });
      mapa.get(k).gente.push(f);
    }
    return [...mapa.values()];
  }, [filas]);

  // Por persona: cuántas veces tuvo puesto y cuántas confirmó.
  const porPersona = useMemo(() => {
    const m = new Map();
    for (const f of filas) {
      if (!m.has(f.voluntario_id)) m.set(f.voluntario_id, { nombre: f.voluntario, veces: 0, confirmo: 0, noPudo: 0 });
      const p = m.get(f.voluntario_id);
      p.veces += 1;
      if (f.estado_confirmacion === 'confirmado') p.confirmo += 1;
      if (f.estado_confirmacion === 'rechazado') p.noPudo += 1;
    }
    return [...m.values()].sort((a, b) => b.veces - a.veces || a.nombre.localeCompare(b.nombre));
  }, [filas]);

  const [, m] = mes.split('-').map(Number);

  return (
    <div>
      <style>{CSS}</style>

      <div className="his-nav">
        <div className="his-mes">{MESES[m - 1]} {mes.slice(0, 4)}</div>
        <button style={FLECHA} onClick={() => setMes(x => sumaMes(x, -1))} aria-label="Mes anterior">‹</button>
        <button style={FLECHA} onClick={() => setMes(x => sumaMes(x, 1))} aria-label="Mes siguiente">›</button>
      </div>

      {estado === 'cargando' ? (
        <div className="his-msg">Cargando…</div>
      ) : estado === 'error' ? (
        <div className="his-msg">No se pudo cargar el historial de este mes.</div>
      ) : fechas.length === 0 ? (
        <div className="his-msg">En este mes todavía no hay fechas pasadas con puestos asignados.</div>
      ) : (
        <>
          <div className="his-lista">
            {fechas.map((f) => (
              <div key={`${f.fecha}|${f.nombre}`} className="his-fecha">
                <div className="his-fecha-h">
                  <span className="his-fecha-d">{DIAS[dowDeISO(f.fecha)]} {Number(f.fecha.slice(8, 10))}</span>
                  <span className="his-fecha-n">{f.nombre}</span>
                </div>
                {f.gente.map((g) => {
                  const r = RESPUESTA[g.estado_confirmacion] || RESPUESTA.pendiente;
                  return (
                    <div key={`${g.voluntario_id}-${g.posicion}`} className="his-fila">
                      <span className="his-puesto">{g.posicion}</span>
                      <span className="his-quien">{g.voluntario}</span>
                      <span className="his-resp" style={{ color: r.c }}>{r.t}</span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="his-veces">
            <div className="his-veces-t">Cuántas veces tuvo puesto cada quien</div>
            <div className="his-veces-s">En este mes, contando las fechas que ya pasaron.</div>
            <div className="his-chips">
              {porPersona.map(p => (
                <span key={p.nombre} className={`his-chip${p.noPudo ? ' ojo' : ''}`}>
                  {p.nombre}: {p.veces === 1 ? '1 vez' : `${p.veces} veces`}
                  {p.noPudo ? ` · ${p.noPudo === 1 ? '1 no pudo' : `${p.noPudo} no pudo`}` : ''}
                </span>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

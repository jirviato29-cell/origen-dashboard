import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { liderProgramarApi, liderPosicionesApi } from '../../services/api';

// "Rol del mes": todo el mes de un vistazo. Una tarjeta por fecha con cada
// puesto y quién va (y si ya confirmó), más cuántas veces le toca a cada
// quien en el mes, para repartir parejo. Solo lectura: para cambiar a alguien
// se usa "Programar servicio".

const NAVY_900 = '#112540';
const ORANGE_600 = '#E0561B';
const ORANGE_50 = '#FFF4EE';
const ROJO = '#D23B36';
const GRAY_600 = '#5B6675';
const GRAY_500 = '#7A8699';
const GRAY_200 = '#E2E6EC';
const GRAY_100 = '#EEF1F5';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

const ESTADO = {
  pendiente:  { t: 'Esperando', c: '#B7791F' },
  confirmado: { t: 'Confirmó', c: '#0F7A49' },
  rechazado:  { t: 'No puede ir', c: ROJO },
};

const CSS = `
.rol-nav{display:flex;align-items:center;justify-content:center;gap:14px;margin-bottom:12px;}
.rol-mes{font-size:17px;font-weight:800;color:${NAVY_900};text-transform:capitalize;min-width:150px;text-align:center;}
.rol-warn{margin:12px 0;padding:12px 14px;border-radius:12px;background:${ORANGE_50};border:1px solid #F2B48F;font-size:13px;color:#3D4654;}
.rol-warn a{color:${ORANGE_600};font-weight:700;text-decoration:none;}
.rol-msg{padding:18px;text-align:center;font-size:13px;color:${GRAY_500};}
.rol-fechas{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px;}
.rol-card{border:1px solid ${GRAY_200};border-radius:14px;background:#fff;overflow:hidden;}
.rol-card-h{padding:10px 14px;background:${NAVY_900};color:#fff;}
.rol-card-d{font-size:15px;font-weight:800;}
.rol-card-n{font-size:12px;opacity:.75;margin-top:1px;}
.rol-fila{display:flex;gap:10px;padding:9px 14px;border-top:1px solid ${GRAY_100};align-items:flex-start;}
.rol-fila:first-of-type{border-top:none;}
.rol-puesto{width:42%;flex-shrink:0;font-size:12.5px;font-weight:700;color:${GRAY_600};padding-top:1px;}
.rol-gente{flex:1;display:flex;flex-direction:column;gap:3px;}
.rol-p{font-size:13.5px;font-weight:700;color:${NAVY_900};}
.rol-e{font-size:11.5px;font-weight:700;margin-left:6px;}
.rol-falta{font-size:12.5px;font-weight:800;color:${ORANGE_600};}
.rol-veces{margin-top:18px;border:1px solid ${GRAY_200};border-radius:14px;padding:12px 14px;background:#fff;}
.rol-veces-t{font-size:14px;font-weight:800;color:${NAVY_900};margin-bottom:8px;}
.rol-veces-s{font-size:12px;color:${GRAY_500};margin:-4px 0 8px;}
.rol-chips{display:flex;flex-wrap:wrap;gap:6px;}
.rol-chip{font-size:12.5px;font-weight:600;padding:5px 10px;border-radius:999px;background:${GRAY_100};color:${GRAY_600};}
.rol-chip.cero{background:${ORANGE_50};color:${ORANGE_600};}
`;

const FLECHA = {
  fontFamily: 'inherit', fontWeight: 800, fontSize: 20, width: 40, height: 40, borderRadius: 10,
  border: `1.5px solid ${GRAY_200}`, background: '#fff', color: NAVY_900, cursor: 'pointer',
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
const claveFecha = (f) => `${f.fecha}|${f.evento_id ?? 'dom'}`;

export default function TableroServicio() {
  const [mes, setMes] = useState(mesDeHoy);
  const [posiciones, setPosiciones] = useState([]);
  const [fechas, setFechas] = useState([]);
  const [roster, setRoster] = useState({});   // clave → voluntarios[]
  const [estado, setEstado] = useState('cargando');

  useEffect(() => {
    let vivo = true;
    liderPosicionesApi.getPosiciones()
      .then(({ data }) => { if (vivo) setPosiciones(Array.isArray(data) ? data : []); })
      .catch(() => {});
    return () => { vivo = false; };
  }, []);

  useEffect(() => {
    let vivo = true;
    (async () => {
      setEstado('cargando');
      try {
        const { data } = await liderProgramarApi.getFechas(mes);
        const lista = Array.isArray(data?.fechas) ? data.fechas : [];
        const pares = await Promise.allSettled(lista.map(f =>
          liderProgramarApi.getDetalle(f.fecha, f.evento_id).then(r => [claveFecha(f), r.data?.voluntarios || []])));
        if (!vivo) return;
        const mapa = {};
        for (const r of pares) if (r.status === 'fulfilled') mapa[r.value[0]] = r.value[1];
        setFechas(lista);
        setRoster(mapa);
        setEstado('ok');
      } catch {
        if (vivo) { setFechas([]); setRoster({}); setEstado('error'); }
      }
    })();
    return () => { vivo = false; };
  }, [mes]);

  const puestos = useMemo(
    () => [...posiciones].sort((a, b) => (a.orden - b.orden) || a.nombre.localeCompare(b.nombre)),
    [posiciones],
  );

  // Cuántas veces le toca a cada quien en el mes (todos los del staff).
  const veces = useMemo(() => {
    const gente = new Map();
    for (const lista of Object.values(roster)) {
      for (const v of lista) {
        if (!gente.has(v.voluntario_id)) gente.set(v.voluntario_id, { nombre: v.nombre, n: 0 });
        if (v.asignacion_id) gente.get(v.voluntario_id).n += 1;
      }
    }
    return [...gente.values()].sort((a, b) => b.n - a.n || a.nombre.localeCompare(b.nombre));
  }, [roster]);

  const [, m] = mes.split('-').map(Number);

  return (
    <div>
      <style>{CSS}</style>

      <div className="rol-nav">
        <button style={FLECHA} onClick={() => setMes(x => sumaMes(x, -1))} aria-label="Mes anterior">‹</button>
        <div className="rol-mes">{MESES[m - 1]} {mes.slice(0, 4)}</div>
        <button style={FLECHA} onClick={() => setMes(x => sumaMes(x, 1))} aria-label="Mes siguiente">›</button>
      </div>

      {puestos.length === 0 && (
        <div className="rol-warn">
          Primero escribe los puestos de tu staff en <Link to="/lider_ministerio/posiciones">Puestos</Link>.
        </div>
      )}

      {estado === 'cargando' ? (
        <div className="rol-msg">Cargando el rol…</div>
      ) : estado === 'error' ? (
        <div className="rol-msg">No se pudo cargar el rol de este mes.</div>
      ) : fechas.length === 0 ? (
        <div className="rol-msg">No hay fechas de hoy en adelante en este mes donde sirva tu staff.</div>
      ) : (
        <>
          <div className="rol-fechas">
            {fechas.map((f) => {
              const vs = roster[claveFecha(f)] || [];
              return (
                <div key={claveFecha(f)} className="rol-card">
                  <div className="rol-card-h">
                    <div className="rol-card-d">{DIAS[dowDeISO(f.fecha)]} {Number(f.fecha.slice(8, 10))}</div>
                    <div className="rol-card-n">{f.nombre}</div>
                  </div>
                  {puestos.map((p) => {
                    const aqui = vs.filter(v => v.posicion_id === p.id);
                    return (
                      <div key={p.id} className="rol-fila">
                        <div className="rol-puesto">{p.nombre}</div>
                        <div className="rol-gente">
                          {aqui.length === 0 ? <span className="rol-falta">Falta alguien</span> : aqui.map(v => {
                            const e = ESTADO[v.estado_confirmacion] || ESTADO.pendiente;
                            return (
                              <span key={v.voluntario_id} className="rol-p">
                                {v.nombre}<span className="rol-e" style={{ color: e.c }}>{e.t}</span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {veces.length > 0 && (
            <div className="rol-veces">
              <div className="rol-veces-t">Cuántas veces le toca a cada quien</div>
              <div className="rol-veces-s">Así ves si alguien está sirviendo de más o si a alguien no le ha tocado.</div>
              <div className="rol-chips">
                {veces.map(g => (
                  <span key={g.nombre} className={`rol-chip${g.n === 0 ? ' cero' : ''}`}>
                    {g.nombre}: {g.n === 0 ? 'no le toca' : g.n === 1 ? '1 vez' : `${g.n} veces`}
                  </span>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

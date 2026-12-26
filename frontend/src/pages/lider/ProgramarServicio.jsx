import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { liderProgramarApi, liderPosicionesApi } from '../../services/api';
import SelectorFechasMinisterio from '../../components/SelectorFechasMinisterio';

// "Programar servicio" (PASO 5, parte 2): el líder elige una fecha donde sirve
// su ministerio y, a los voluntarios que dijeron "sí sirvo", les asigna una
// POSICIÓN del catálogo de su ministerio. Toda la seguridad (ministerio, campus,
// a quién puede asignar, que haya dicho que sí) la resuelve el backend.
// El selector de fechas de arriba es el componente compartido
// SelectorFechasMinisterio (mismo que usa "Quién va dónde").

const NAVY_900   = '#112540';
const ORANGE_50  = '#FFF4EE';
const ORANGE_600 = '#E0561B';
const ORANGE_500 = '#FF6B2B';
const VERDE      = '#15915A';
const ROJO       = '#D23B36';
const ROJO_50    = '#FCEBEA';
const GRAY_700   = '#3D4654';
const GRAY_600   = '#5B6675';
const GRAY_500   = '#7A8699';
const GRAY_200   = '#E2E6EC';
const GRAY_100   = '#EEF1F5';
const GRAY_50    = '#F6F7F9';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const CSS = `
.prg-head{margin-bottom:14px;}
.prg-h2{font-size:16px;font-weight:800;letter-spacing:-.02em;color:${NAVY_900};margin:0;}
.prg-h2-note{font-size:12.5px;color:${GRAY_500};margin-top:3px;}

.prg-warn{margin:12px 0;padding:12px 14px;border-radius:12px;background:${ORANGE_50};border:1px solid ${ORANGE_500};color:${GRAY_700};font-size:13px;line-height:1.5;}
.prg-warn a{color:${ORANGE_600};font-weight:700;text-decoration:none;}
.prg-error{margin:12px 0;padding:12px 14px;border-radius:12px;background:${ROJO_50};border:1px solid #F3CBC9;color:${ROJO};font-size:13px;font-weight:600;}
.prg-empty{padding:22px 16px;text-align:center;border:1px dashed ${GRAY_200};border-radius:12px;background:${GRAY_50};}
.prg-empty-t{font-size:13px;font-weight:700;color:${NAVY_900};}
.prg-empty-s{font-size:12px;color:${GRAY_500};margin-top:4px;}
.prg-loading{padding:20px;text-align:center;font-size:13px;color:${GRAY_500};}

.prg-detalle{margin-top:10px;}
.prg-detalle-t{font-size:14px;font-weight:800;color:${NAVY_900};}
.prg-group{margin-top:14px;}
.prg-group-h{font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;margin-bottom:8px;display:flex;align-items:center;gap:7px;}
.prg-group-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;}
.prg-list{display:flex;flex-direction:column;gap:8px;}
.prg-row{display:flex;align-items:center;gap:11px;padding:11px 12px;border:1px solid ${GRAY_200};border-radius:11px;background:#fff;flex-wrap:wrap;}
.prg-row-asig{border-color:#FFD9C7;background:${ORANGE_50};}
.prg-avatar{width:32px;height:32px;border-radius:9px;background:${GRAY_100};color:${GRAY_600};display:flex;align-items:center;justify-content:center;font-size:12.5px;font-weight:800;flex-shrink:0;}
.prg-info{flex:1;min-width:120px;}
.prg-nombre{font-size:13.5px;font-weight:700;color:${NAVY_900};letter-spacing:-.01em;}
.prg-meta{font-size:11.5px;color:${GRAY_500};margin-top:2px;}
.prg-assign{display:flex;align-items:center;gap:7px;flex:1;min-width:210px;justify-content:flex-end;flex-wrap:wrap;}
.prg-select{max-width:190px;padding:8px 10px;border-radius:9px;border:1.5px solid ${GRAY_200};font-size:13px;outline:none;box-sizing:border-box;color:${NAVY_900};font-family:inherit;background:#fff;cursor:pointer;}
.prg-select:focus{border-color:${NAVY_900};}
.prg-resumen{display:flex;gap:14px;flex-wrap:wrap;margin:8px 0 4px;font-size:13px;color:${GRAY_600};}
.prg-resumen b{color:${NAVY_900};font-size:15px;}
.prg-puestos{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px;margin-top:12px;}
.prg-puesto{border:1px solid ${GRAY_200};border-radius:14px;padding:12px;background:#fff;display:flex;flex-direction:column;gap:8px;}
.prg-puesto.vacio{border-style:dashed;border-color:#F2B48F;background:${ORANGE_50};}
.prg-puesto-h{display:flex;align-items:center;justify-content:space-between;gap:8px;}
.prg-puesto-n{font-size:15px;font-weight:800;color:${NAVY_900};}
.prg-falta{font-size:11.5px;font-weight:800;color:${ORANGE_600};}
.prg-quien{display:flex;align-items:center;gap:10px;}
.prg-estado{display:inline-block;margin-top:3px;font-size:11.5px;font-weight:800;padding:2px 8px;border-radius:999px;}
.prg-poner{max-width:none;width:100%;}
.prg-chips{display:flex;flex-wrap:wrap;gap:6px;}
.prg-chip{font-size:12.5px;font-weight:600;padding:5px 10px;border-radius:999px;background:#E8F5EF;color:#0F7A49;}
.prg-chip.gris{background:${GRAY_100};color:${GRAY_600};}
.prg-conf{font-size:10.5px;font-weight:700;color:${GRAY_500};}
`;

// index.css:106 tiene `.app button { font: inherit; color: inherit; }`, que por
// especificidad le gana a las clases: los botones van con estilo INLINE.
const FUENTE_BTN = {
  fontFamily: '"DM Sans", -apple-system, BlinkMacSystemFont, system-ui, sans-serif',
  fontWeight: 700,
};
const estiloQuitar = (habilitado, hover) => ({
  ...FUENTE_BTN,
  fontSize: 12,
  padding: '8px 12px',
  borderRadius: 9,
  border: '1.5px solid',
  flexShrink: 0,
  cursor: habilitado ? 'pointer' : 'not-allowed',
  backgroundColor: habilitado ? (hover ? ROJO : '#fff') : GRAY_100,
  borderColor: habilitado ? (hover ? ROJO : '#F3CBC9') : GRAY_200,
  color: habilitado ? (hover ? '#fff' : ROJO) : GRAY_500,
  transition: 'background .12s, color .12s, border-color .12s',
});

const diaDeISO = (iso) => Number(iso.slice(8, 10));
const inicial = (n) => (n || '?').trim().charAt(0).toUpperCase();
const claveFecha = (f) => `${f.fecha}|${f.evento_id ?? 'dom'}`;
const DIAS_LARGO = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const dowDeISO = (iso) => { const [a, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(a, m - 1, d)).getUTCDay(); };
// Cómo va la respuesta de cada quien a su puesto, en palabras claras.
const ESTADO = {
  pendiente:  { t: 'Esperando que confirme', c: '#B7791F', bg: '#FFF7E6' },
  confirmado: { t: 'Confirmó', c: '#0F7A49', bg: '#E8F5EF' },
  rechazado:  { t: 'No puede ir', c: '#D23B36', bg: '#FCEBEA' },
};
const veces = (n) => (n === 0 ? 'no le ha tocado este mes' : n === 1 ? '1 vez este mes' : `${n} veces este mes`);

export default function ProgramarServicio() {
  const [fechaSel, setFechaSel] = useState(null);  // la elige el selector
  const [detalle, setDetalle] = useState(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [posiciones, setPosiciones] = useState([]);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(null);  // voluntario_id en proceso
  const [hoverQuitar, setHoverQuitar] = useState(null);
  const [recargaFechas, setRecargaFechas] = useState(0);
  // Roster de TODAS las fechas del mes visible, para contar cuántas veces le
  // toca a cada quien y repartir parejo (rolar).
  const [fechasMes, setFechasMes] = useState([]);
  const [rosterMes, setRosterMes] = useState({});   // clave → voluntarios[]

  // Catálogo de posiciones del ministerio (una vez).
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const { data } = await liderPosicionesApi.getPosiciones();
        if (vivo) setPosiciones(Array.isArray(data) ? data : []);
      } catch { /* el aviso de "sin posiciones" cubre el caso vacío */ }
    })();
    return () => { vivo = false; };
  }, []);

  // Detalle (roster) de la fecha elegida.
  useEffect(() => {
    if (!fechaSel) { setDetalle(null); return; }
    let vivo = true;
    setCargandoDetalle(true);
    (async () => {
      try {
        const { data } = await liderProgramarApi.getDetalle(fechaSel.fecha, fechaSel.evento_id);
        if (!vivo) return;
        setDetalle(data);
        setError('');
      } catch (err) {
        if (vivo) { setError(err.response?.data?.error || 'No se pudo cargar el equipo de esta fecha'); setDetalle(null); }
      } finally {
        if (vivo) setCargandoDetalle(false);
      }
    })();
    return () => { vivo = false; };
  }, [fechaSel]);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const pares = await Promise.allSettled(fechasMes.map(f =>
        liderProgramarApi.getDetalle(f.fecha, f.evento_id).then(r => [claveFecha(f), r.data?.voluntarios || []])));
      if (!vivo) return;
      const mapa = {};
      for (const r of pares) if (r.status === 'fulfilled') mapa[r.value[0]] = r.value[1];
      setRosterMes(mapa);
    })();
    return () => { vivo = false; };
  }, [fechasMes]);

  // El roster de la fecha elegida manda sobre el del mes (es el más reciente).
  const vecesMes = useMemo(() => {
    const cuenta = new Map();
    const mapa = { ...rosterMes };
    if (fechaSel && detalle) mapa[claveFecha(fechaSel)] = detalle.voluntarios;
    for (const lista of Object.values(mapa)) {
      for (const v of lista) if (v.asignacion_id) cuenta.set(v.voluntario_id, (cuenta.get(v.voluntario_id) || 0) + 1);
    }
    return cuenta;
  }, [rosterMes, detalle, fechaSel]);

  const refrescarFechas = () => setRecargaFechas(n => n + 1);

  async function asignar(v, posicionId) {
    if (!posicionId || !fechaSel) return;
    setEnviando(v.voluntario_id);
    setError('');
    try {
      const { data } = await liderProgramarApi.asignar({
        voluntario_id: v.voluntario_id,
        fecha: fechaSel.fecha,
        evento_id: fechaSel.evento_id,
        posicion_id: Number(posicionId),
      });
      setDetalle(d => ({
        ...d,
        voluntarios: d.voluntarios.map(x => x.voluntario_id === v.voluntario_id
          ? { ...x, asignacion_id: data.asignacion_id, posicion_id: data.posicion_id,
              posicion: data.posicion, estado_confirmacion: data.estado_confirmacion }
          : x),
      }));
      refrescarFechas();
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo asignar la posición');
    } finally {
      setEnviando(null);
    }
  }

  async function quitar(v) {
    if (!v.asignacion_id) return;
    setEnviando(v.voluntario_id);
    setError('');
    try {
      await liderProgramarApi.quitar(v.asignacion_id);
      setDetalle(d => ({
        ...d,
        voluntarios: d.voluntarios.map(x => x.voluntario_id === v.voluntario_id
          ? { ...x, asignacion_id: null, posicion_id: null, posicion: null, estado_confirmacion: null }
          : x),
      }));
      refrescarFechas();
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo quitar la posición');
    } finally {
      setEnviando(null);
    }
  }

  // Agrupa el roster por estado de disponibilidad.
  const grupos = useMemo(() => {
    const vs = detalle?.voluntarios ?? [];
    return {
      disponibles: vs.filter(v => v.disponibilidad === 'disponible'),
      sinResponder: vs.filter(v => v.disponibilidad == null),
      noPueden: vs.filter(v => v.disponibilidad === 'no_disponible'),
    };
  }, [detalle]);

  const sinPosiciones = posiciones.length === 0;
  const libres = grupos.disponibles.filter(v => !v.asignacion_id);

  return (
    <div>
      <style>{CSS}</style>

      {sinPosiciones && (
        <div className="prg-warn">
          Primero escribe los puestos de tu staff en{' '}
          <Link to="/lider_ministerio/posiciones">Puestos</Link>.
        </div>
      )}

      <SelectorFechasMinisterio
        onSelect={setFechaSel}
        onError={setError}
        onFechas={setFechasMes}
        reloadSignal={recargaFechas}
      />

      {error && <div className="prg-error">{error}</div>}

      {fechaSel && (
        <div className="prg-detalle">
          <div className="prg-detalle-t">
            {fechaSel.nombre} · {DIAS_LARGO[dowDeISO(fechaSel.fecha)]} {diaDeISO(fechaSel.fecha)} de {MESES[Number(fechaSel.fecha.slice(5, 7)) - 1]}
          </div>

          {cargandoDetalle ? (
            <div className="prg-loading">Cargando equipo…</div>
          ) : !detalle || detalle.voluntarios.length === 0 ? (
            <div className="prg-empty" style={{ marginTop: 12 }}>
              <div className="prg-empty-t">Todavía no tienes voluntarios en tu staff</div>
              <div className="prg-empty-s">Da de alta a tu equipo en “Mis voluntarios”.</div>
            </div>
          ) : (
            <>
              <div className="prg-resumen">
                <span><b>{grupos.disponibles.length}</b> pueden ir</span>
                <span><b>{libres.length}</b> sin puesto</span>
                <span><b>{grupos.sinResponder.length}</b> no han contestado</span>
              </div>

              {/* Un cuadro por puesto: quién va y cómo va su respuesta. */}
              <div className="prg-puestos">
                {posiciones.map((p) => {
                  const enPuesto = (detalle.voluntarios || []).filter(v => v.posicion_id === p.id);
                  return (
                    <div key={p.id} className={`prg-puesto${enPuesto.length ? '' : ' vacio'}`}>
                      <div className="prg-puesto-h">
                        <span className="prg-puesto-n">{p.nombre}</span>
                        {!enPuesto.length && <span className="prg-falta">Falta alguien</span>}
                      </div>
                      {enPuesto.map((v) => {
                        const est = ESTADO[v.estado_confirmacion] || ESTADO.pendiente;
                        const ocupado = enviando === v.voluntario_id;
                        return (
                          <div key={v.voluntario_id} className="prg-quien">
                            <div className="prg-avatar">{inicial(v.nombre)}</div>
                            <div className="prg-info">
                              <div className="prg-nombre">{v.nombre}</div>
                              <span className="prg-estado" style={{ color: est.c, background: est.bg }}>{est.t}</span>
                              {v.estado_confirmacion === 'rechazado' && v.nota_puesto && (
                                <div className="prg-meta">Su nota: “{v.nota_puesto}”</div>
                              )}
                            </div>
                            <button
                              style={estiloQuitar(!ocupado, hoverQuitar === v.voluntario_id)}
                              onMouseEnter={() => setHoverQuitar(v.voluntario_id)}
                              onMouseLeave={() => setHoverQuitar(null)}
                              onClick={() => quitar(v)}
                              disabled={ocupado}
                            >
                              {ocupado ? '…' : 'Quitar'}
                            </button>
                          </div>
                        );
                      })}
                      {libres.length > 0 && (
                        <select
                          className="prg-select prg-poner"
                          value=""
                          disabled={enviando != null}
                          onChange={(e) => {
                            const v = libres.find(x => String(x.voluntario_id) === e.target.value);
                            if (v) asignar(v, p.id);
                          }}
                        >
                          <option value="">{enPuesto.length ? '+ Poner a alguien más' : '+ Escoge quién va'}</option>
                          {[...libres]
                            .sort((x, y) => (vecesMes.get(x.voluntario_id) || 0) - (vecesMes.get(y.voluntario_id) || 0) || x.nombre.localeCompare(y.nombre))
                            .map(v => (
                              <option key={v.voluntario_id} value={v.voluntario_id}>
                                {v.nombre} · {veces(vecesMes.get(v.voluntario_id) || 0)}
                              </option>
                            ))}
                        </select>
                      )}
                    </div>
                  );
                })}
              </div>

              {grupos.disponibles.length === 0 && (
                <div className="prg-empty-s" style={{ marginTop: 10 }}>Nadie ha dicho que puede ir en esta fecha todavía.</div>
              )}

              {libres.length > 0 && (
                <div className="prg-group">
                  <div className="prg-group-h" style={{ color: VERDE }}>
                    <span className="prg-group-dot" style={{ background: VERDE }} />
                    Pueden ir y todavía no tienen puesto ({libres.length})
                  </div>
                  <div className="prg-chips">
                    {libres.map(v => (
                      <span key={v.voluntario_id} className="prg-chip">{v.nombre} · {veces(vecesMes.get(v.voluntario_id) || 0)}</span>
                    ))}
                  </div>
                </div>
              )}

              {grupos.sinResponder.length > 0 && (
                <div className="prg-group">
                  <div className="prg-group-h" style={{ color: GRAY_500 }}>
                    <span className="prg-group-dot" style={{ background: GRAY_500 }} />
                    No han contestado si pueden ({grupos.sinResponder.length})
                  </div>
                  <div className="prg-chips">
                    {grupos.sinResponder.map(v => <span key={v.voluntario_id} className="prg-chip gris">{v.nombre}</span>)}
                  </div>
                  <div className="prg-empty-s" style={{ marginTop: 6 }}>Para darles puesto, primero tienen que marcar que pueden en su portal.</div>
                </div>
              )}

              {grupos.noPueden.length > 0 && (
                <div className="prg-group">
                  <div className="prg-group-h" style={{ color: ROJO }}>
                    <span className="prg-group-dot" style={{ background: ROJO }} />
                    No pueden esta fecha ({grupos.noPueden.length})
                  </div>
                  <div className="prg-list">
                    {grupos.noPueden.map((v) => (
                      <div key={v.voluntario_id} className="prg-row" style={{ background: ROJO_50, borderColor: '#F3CBC9' }}>
                        <div className="prg-avatar">{inicial(v.nombre)}</div>
                        <div className="prg-info">
                          <div className="prg-nombre">{v.nombre}</div>
                          {v.nota_disponibilidad && <div className="prg-meta">Su nota: “{v.nota_disponibilidad}”</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

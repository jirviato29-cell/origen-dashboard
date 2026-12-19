import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AvisoDestacado from '../../components/AvisoDestacado';
import AvisosWhatsapp from '../../components/AvisosWhatsapp';
import { I } from '../../components/Icons';
import { useAuth } from '../../context/AuthContext';
import { useTiposEvento } from '../../context/TiposEventoContext';
import { voluntarioPuestosApi } from '../../services/api';
import useDisponibilidadMes, { claveItem, mesDeHoy, sumaMes } from '../../hooks/useDisponibilidadMes';
import { refrescarInvitaciones } from '../../hooks/useInvitacionesPendientes';
import { marcarPuestosVistos, invalidarPuestosNuevos } from '../../hooks/usePuestosNuevos';

// "Mi servicio": la pantalla de inicio del voluntario. Junta en un solo lugar lo
// que antes estaba en Mi calendario, Invitaciones y Mis puestos:
//   1. Este domingo: ¿puedes servir? (o el puesto que te asignaron) con dos
//      botones grandes.
//   2. Las siguientes fechas donde puedes servir, cada una con Sí / No.
//   3. Lo que viene en la iglesia (solo para ver).
// Pensada para adultos mayores en el teléfono: nada por debajo de 16px, botones
// de 56 a 64px, el estado siempre con ícono + palabra (nunca solo color), y una
// palomita grande de "¡Gracias!" al contestar. Los colores y la fuente de los
// botones van INLINE porque la regla global `.app button{color:inherit}` los pisa.

const FONT = '"DM Sans",-apple-system,BlinkMacSystemFont,system-ui,sans-serif';
const NAVY = '#112540';
const VERDE = '#15915A';
const ROJO = '#C2302B';
const GRIS = '#4F5A69';

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const DIAS_CORTO = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const aUTC = (iso) => { const [a, m, d] = iso.split('-').map(Number); return Date.UTC(a, m - 1, d); };
const dow = (iso) => new Date(aUTC(iso)).getUTCDay();
const fechaTexto = (iso) => `${DIAS[dow(iso)]} ${Number(iso.slice(8, 10))} de ${MESES[Number(iso.slice(5, 7)) - 1]}`;
const diasHasta = (hoy, iso) => Math.round((aUTC(iso) - aUTC(hoy)) / 86400000);
const cuandoEs = (hoy, iso) => {
  if (!hoy) return '';
  const n = diasHasta(hoy, iso);
  if (n <= 0) return 'Es hoy';
  if (n === 1) return 'Es mañana';
  return `Faltan ${n} días`;
};
const nombreDe = (it) => (it.tipo === 'domingo' ? 'Servicio del domingo' : it.nombre);
const primerNombre = (s) => String(s || '').trim().split(/\s+/)[0] || '';

const CSS = `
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
@keyframes msFade{from{opacity:0}to{opacity:1}}
@keyframes msPop{from{transform:scale(.7);opacity:0}to{transform:scale(1);opacity:1}}
@keyframes msDraw{to{stroke-dashoffset:0}}
@media (prefers-reduced-motion: reduce){.ms-gr,.ms-gr-b,.ms-gr-c path{animation:none;stroke-dashoffset:0;}}
@media(min-width:720px){.ms-hero{padding:30px 32px;}.ms-hero-f{font-size:34px;}}
`;

// Botón grande Sí / No (estilos inline por la regla global de botones).
function BotonRespuesta({ si, onClick, disabled, alto = 64, enOscuro = false }) {
  const base = {
    flex: 1, minWidth: 0, minHeight: alto, borderRadius: 16, cursor: disabled ? 'default' : 'pointer',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10,
    fontFamily: FONT, fontSize: alto >= 64 ? 21 : 19, fontWeight: 800, opacity: disabled ? 0.6 : 1,
  };
  const estilo = si
    ? { ...base, background: VERDE, color: '#fff', border: `2px solid ${VERDE}` }
    : { ...base, background: enOscuro ? 'transparent' : '#fff', color: enOscuro ? '#fff' : ROJO,
        border: `2px solid ${enOscuro ? 'rgba(255,255,255,.55)' : '#E7B9B7'}` };
  return (
    <button type="button" onClick={onClick} disabled={disabled} style={estilo}>
      {si ? <I.check size={24} /> : <I.x size={24} />}
      {si ? 'Sí puedo' : 'No puedo'}
    </button>
  );
}

function BotonCambiar({ onClick, enOscuro = false }) {
  return (
    <button type="button" onClick={onClick} style={{
      minHeight: 52, padding: '0 20px', borderRadius: 14, cursor: 'pointer', fontFamily: FONT,
      fontSize: 18, fontWeight: 700, background: enOscuro ? 'transparent' : '#fff',
      color: enOscuro ? '#fff' : NAVY, border: `1.5px solid ${enOscuro ? 'rgba(255,255,255,.55)' : '#CBD2DC'}`,
    }}>Cambiar</button>
  );
}

function Gracias({ tipo, onClose }) {
  useEffect(() => { const t = setTimeout(onClose, 2200); return () => clearTimeout(t); }, [onClose]);
  const si = tipo === 'si';
  return (
    <div className="ms-gr" onClick={onClose} role="status" aria-live="polite">
      <div className="ms-gr-b">
        <div className="ms-gr-c" style={{ background: si ? '#E6F5EC' : '#EEF1F5' }}>
          <svg width="62" height="62" viewBox="0 0 24 24" fill="none" stroke={si ? VERDE : NAVY} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </div>
        <div className="ms-gr-t">{si ? '¡Gracias!' : 'Gracias por avisar'}</div>
        <div className="ms-gr-s">{si ? 'Ya quedó: vas a servir.' : 'Ya quedó guardado. Tu líder lo verá.'}</div>
      </div>
    </div>
  );
}

export default function MiServicio() {
  const { userName } = useAuth();
  const { tipoColor = {} } = useTiposEvento() || {};

  // Este mes y el siguiente (dos instancias del mismo hook de disponibilidad).
  const mesA = mesDeHoy();
  const mesB = sumaMes(mesA, 1);
  const dispA = useDisponibilidadMes(mesA);
  const dispB = useDisponibilidadMes(mesB);
  const dispDe = (iso) => (iso.slice(0, 7) === mesA ? dispA : dispB);
  const hoy = dispA.hoyISO || dispB.hoyISO;

  // Puestos asignados por el líder (confirmar / no puedo).
  const [puestos, setPuestos] = useState([]);
  const [errPuesto, setErrPuesto] = useState('');
  const [enviandoP, setEnviandoP] = useState(null);
  useEffect(() => {
    let vivo = true;
    voluntarioPuestosApi.getAll()
      .then(({ data }) => { if (vivo) { setPuestos(data.puestos || []); marcarPuestosVistos(); } })
      .catch(() => { if (vivo) setPuestos([]); });
    return () => { vivo = false; };
  }, []);
  const puestoDe = (it) => puestos.find(p => p.fecha === it.fecha && (p.evento_id ?? null) === (it.evento_id ?? null)) || null;

  const [cambiando, setCambiando] = useState({});
  const [gracias, setGracias] = useState(null);

  // Fechas donde le toca contestar: domingos + eventos marcables, de hoy en adelante.
  const fechas = useMemo(() => {
    const todas = [...dispA.dias, ...dispB.dias]
      .filter(d => (!hoy || d.fecha >= hoy) && (d.tipo === 'domingo' || d.puede_marcar));
    return todas.sort((a, b) => (a.fecha === b.fecha ? (a.tipo === 'domingo' ? -1 : 1) : a.fecha < b.fecha ? -1 : 1));
  }, [dispA.dias, dispB.dias, hoy]);

  const esteDomingo = fechas.find(d => d.tipo === 'domingo') || null;
  const siguientes = fechas.filter(d => d !== esteDomingo).slice(0, 8);

  // Lo que viene en la iglesia: eventos (todos, no solo los de servicio).
  const proximos = useMemo(() => (
    [...dispA.dias, ...dispB.dias]
      .filter(d => d.tipo === 'evento' && (!hoy || d.fecha >= hoy))
      .sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0))
      .slice(0, 5)
  ), [dispA.dias, dispB.dias, hoy]);

  // Respuesta de una fecha: 'si' | 'no' | null (el puesto manda si existe).
  const respuestaDe = (it) => {
    const p = puestoDe(it);
    if (p) return p.estado_confirmacion === 'confirmado' ? 'si' : p.estado_confirmacion === 'rechazado' ? 'no' : null;
    return it.estado === 'disponible' ? 'si' : it.estado === 'no_disponible' ? 'no' : null;
  };
  const contestadas = fechas.filter(it => respuestaDe(it)).length;

  async function responder(it, si) {
    const p = puestoDe(it);
    let ok = false;
    if (p) {
      setEnviandoP(p.asignacion_id);
      setErrPuesto('');
      try {
        const estado = si ? 'confirmado' : 'rechazado';
        const { data } = await voluntarioPuestosApi.confirmar(p.asignacion_id, estado);
        const a = data?.asignacion || {};
        setPuestos(ps => ps.map(x => x.asignacion_id === p.asignacion_id
          ? { ...x, estado_confirmacion: a.estado_confirmacion ?? estado } : x));
        invalidarPuestosNuevos();
        ok = true;
      } catch (err) {
        setErrPuesto(err.response?.data?.error || 'No se pudo guardar tu respuesta');
      } finally {
        setEnviandoP(null);
      }
    } else {
      ok = await dispDe(it.fecha).marcar(it, si ? 'disponible' : 'no_disponible');
      refrescarInvitaciones();
    }
    if (ok) {
      setCambiando(c => { const n = { ...c }; delete n[claveItem(it)]; return n; });
      setGracias(si ? 'si' : 'no');
    }
  }

  const ocupado = (it) => {
    const p = puestoDe(it);
    return p ? enviandoP === p.asignacion_id : dispDe(it.fecha).enviando === claveItem(it);
  };

  const cargando = dispA.cargando && dispB.cargando;
  const error = dispA.error || dispB.error || errPuesto;

  // ── Tarjeta grande de "este domingo" ──────────────────────────────────────
  function renderHero() {
    if (!esteDomingo) return null;
    const it = esteDomingo;
    const p = puestoDe(it);
    const r = respuestaDe(it);
    const abierto = !it.bloqueado && (r == null || cambiando[claveItem(it)]);
    return (
      <div className="ms-hero">
        <div className="ms-hero-eye">{p ? 'Este domingo te toca servir' : 'Este domingo'}</div>
        <div className="ms-hero-f">{fechaTexto(it.fecha)}</div>
        <span className="ms-hero-c">{cuandoEs(hoy, it.fecha)}</span>
        {p && (
          <div className="ms-hero-p">
            <div className="l">Tu lugar</div>
            <div className="v">{p.posicion || 'Servicio'}</div>
            {p.ministerio && <div className="m">{p.ministerio}</div>}
          </div>
        )}
        {abierto ? (
          <>
            <div className="ms-hero-q">{p ? '¿Cuentan contigo?' : '¿Puedes servir este domingo?'}</div>
            <div className="ms-btns">
              <BotonRespuesta si onClick={() => responder(it, true)} disabled={ocupado(it)} />
              <BotonRespuesta si={false} enOscuro onClick={() => responder(it, false)} disabled={ocupado(it)} />
            </div>
          </>
        ) : r ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <div className="ms-estado">
              <span className="c" style={{ background: r === 'si' ? VERDE : 'rgba(255,255,255,.18)' }}>
                {r === 'si' ? <I.check size={24} /> : <I.x size={24} />}
              </span>
              {r === 'si' ? 'Sí vas a servir' : 'Dijiste que no puedes'}
            </div>
            {!it.bloqueado && <BotonCambiar enOscuro onClick={() => setCambiando(c => ({ ...c, [claveItem(it)]: true }))} />}
          </div>
        ) : (
          <div className="ms-cerrado">Ya no se puede contestar aquí. Si puedes ir, avísale a tu líder.</div>
        )}
      </div>
    );
  }

  return (
    <>
      <AvisoDestacado />
      <div className="ms">
        <style>{CSS}</style>

        <div>
          <h2 className="ms-hola">Hola{primerNombre(userName) ? `, ${primerNombre(userName)}` : ''}</h2>
          <div className="ms-hola-s">Aquí ves cuándo puedes servir y lo que viene en la iglesia.</div>
        </div>

        {error && <div className="ms-err">{error}</div>}
        {cargando ? <div className="ms-cargando">Cargando…</div> : renderHero()}

        {!cargando && siguientes.length > 0 && (
          <section>
            <h3 className="ms-sec-t">Siguientes fechas</h3>
            <p className="ms-sec-s">Dinos si puedes servir. Puedes cambiar tu respuesta hasta un día antes.</p>
            {fechas.length > 0 && (
              <div className="ms-cuenta" style={{ marginBottom: 14 }}>
                Ya contestaste {contestadas} de {fechas.length} fechas
              </div>
            )}
            <div className="ms-list">
              {siguientes.map(it => {
                const p = puestoDe(it);
                const r = respuestaDe(it);
                const clave = claveItem(it);
                const abierto = !it.bloqueado && (r == null || cambiando[clave]);
                return (
                  <div className="ms-row" key={clave}>
                    <div className="ms-row-top">
                      <div className="ms-chip">
                        <span className="d">{DIAS_CORTO[dow(it.fecha)]}</span>
                        <span className="n">{Number(it.fecha.slice(8, 10))}</span>
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div className="ms-row-n">{nombreDe(it)}</div>
                        <div className="ms-row-m">
                          {fechaTexto(it.fecha)}{p ? ` · Tu lugar: ${p.posicion}` : ''}
                        </div>
                      </div>
                    </div>
                    {abierto ? (
                      <div className="ms-btns" style={{ marginTop: 0 }}>
                        <BotonRespuesta si alto={56} onClick={() => responder(it, true)} disabled={ocupado(it)} />
                        <BotonRespuesta si={false} alto={56} onClick={() => responder(it, false)} disabled={ocupado(it)} />
                      </div>
                    ) : (
                      <div className="ms-row-e">
                        {r === 'si' && <span className="s" style={{ color: VERDE }}><I.check size={24} /> Sí vas a servir</span>}
                        {r === 'no' && <span className="s" style={{ color: ROJO }}><I.x size={24} /> No puedes</span>}
                        {r == null && <span className="s" style={{ color: GRIS }}><I.clock size={22} /> Ya cerró</span>}
                        {r && !it.bloqueado && <BotonCambiar onClick={() => setCambiando(c => ({ ...c, [clave]: true }))} />}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {!cargando && (
          <section>
            <h3 className="ms-sec-t">Lo que viene en la iglesia</h3>
            <div className="ms-prox">
              {proximos.length === 0 ? (
                <div className="ms-vacio">Por ahora no hay eventos especiales en el calendario.</div>
              ) : proximos.map(ev => (
                <div className="ms-prox-i" key={claveItem(ev)}>
                  <span className="ms-prox-dot" style={{ background: tipoColor[ev.tipo_evento] || ev.tipo_color || '#FF6B2B' }} />
                  <div style={{ minWidth: 0 }}>
                    <div className="ms-prox-n">{ev.nombre}</div>
                    <div className="ms-prox-f">{fechaTexto(ev.fecha)}</div>
                  </div>
                </div>
              ))}
            </div>
            <Link to="/voluntario/calendario" className="ms-link">
              <I.calendar size={22} /> Ver el calendario de la iglesia
            </Link>
          </section>
        )}

        <AvisosWhatsapp />
      </div>
      {gracias && <Gracias tipo={gracias} onClose={() => setGracias(null)} />}
    </>
  );
}

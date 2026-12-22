import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AvisoDestacado from '../../components/AvisoDestacado';
import { I } from '../../components/Icons';
import { useAuth } from '../../context/AuthContext';
import { useTiposEvento } from '../../context/TiposEventoContext';
import { voluntarioPuestosApi } from '../../services/api';
import useDisponibilidadMes, { claveItem, mesDeHoy, sumaMes } from '../../hooks/useDisponibilidadMes';
import {
  VERDE, ROJO, GRIS, DIAS_CORTO, dow, fechaTexto, cuandoEs, nombreDe, primerNombre, CSS,
} from './servicioComun';
import { BotonRespuesta, BotonCambiar, Gracias, PreguntaNota, NotaGuardada } from './ServicioPiezas';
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
  const [pidiendoNota, setPidiendoNota] = useState(null);   // fecha a la que dijo "No puedo"
  const notaDe = (it) => { const p = puestoDe(it); return (p ? p.nota : it.nota) || ''; };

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

  async function responder(it, si, nota = '') {
    const p = puestoDe(it);
    let ok = false;
    if (p) {
      setEnviandoP(p.asignacion_id);
      setErrPuesto('');
      try {
        const estado = si ? 'confirmado' : 'rechazado';
        const { data } = await voluntarioPuestosApi.confirmar(p.asignacion_id, estado, nota);
        const a = data?.asignacion || {};
        setPuestos(ps => ps.map(x => x.asignacion_id === p.asignacion_id
          ? { ...x, estado_confirmacion: a.estado_confirmacion ?? estado, nota: a.nota ?? null } : x));
        invalidarPuestosNuevos();
        ok = true;
      } catch (err) {
        setErrPuesto(err.response?.data?.error || 'No se pudo guardar tu respuesta');
      } finally {
        setEnviandoP(null);
      }
    } else {
      ok = await dispDe(it.fecha).marcar(it, si ? 'disponible' : 'no_disponible', nota);
      refrescarInvitaciones();
    }
    if (ok) {
      setCambiando(c => { const n = { ...c }; delete n[claveItem(it)]; return n; });
      setGracias(si ? 'si' : 'no');
    }
    return ok;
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
              <BotonRespuesta si={false} enOscuro onClick={() => setPidiendoNota(it)} disabled={ocupado(it)} />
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
            {r === 'no' && notaDe(it) && (
              <div style={{ flexBasis: '100%', fontSize: 17, color: '#E4ECF6', lineHeight: 1.4 }}>Tu nota: {notaDe(it)}</div>
            )}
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
                        <BotonRespuesta si={false} alto={56} onClick={() => setPidiendoNota(it)} disabled={ocupado(it)} />
                      </div>
                    ) : (
                      <div className="ms-row-e">
                        {r === 'si' && <span className="s" style={{ color: VERDE }}><I.check size={24} /> Sí vas a servir</span>}
                        {r === 'no' && <span className="s" style={{ color: ROJO }}><I.x size={24} /> No puedes</span>}
                        {r == null && <span className="s" style={{ color: GRIS }}><I.clock size={22} /> Ya cerró</span>}
                        {r && !it.bloqueado && <BotonCambiar onClick={() => setCambiando(c => ({ ...c, [clave]: true }))} />}
                        {r === 'no' && notaDe(it) && <div style={{ flexBasis: '100%' }}><NotaGuardada nota={notaDe(it)} /></div>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <Link to="/voluntario/agenda" className="ms-link">
              <I.calendar size={22} /> Ver mi agenda de todo el año
            </Link>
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
      </div>
      {gracias && <Gracias tipo={gracias} onClose={() => setGracias(null)} />}
      {pidiendoNota && (
        <PreguntaNota
          titulo={`${nombreDe(pidiendoNota)} · ${fechaTexto(pidiendoNota.fecha)}`}
          notaInicial={notaDe(pidiendoNota)}
          enviando={ocupado(pidiendoNota)}
          onCancelar={() => setPidiendoNota(null)}
          onGuardar={async (nota) => { const it = pidiendoNota; setPidiendoNota(null); await responder(it, false, nota); }}
        />
      )}
    </>
  );
}

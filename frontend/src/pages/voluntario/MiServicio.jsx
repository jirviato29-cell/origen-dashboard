import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { I } from '../../components/Icons';
import { useAuth } from '../../context/AuthContext';
import { useTiposEvento } from '../../context/TiposEventoContext';
import { voluntarioPuestosApi } from '../../services/api';
import useDisponibilidadMes, { claveItem, mesDeHoy, sumaMes } from '../../hooks/useDisponibilidadMes';
import {
  VERDE, ROJO, NAVY, fechaTexto, cuandoEs, nombreDe, primerNombre, CSS, docesMeses, difMeses,
} from './servicioComun';
import { BotonRespuesta, BotonCambiar, Gracias, PreguntaNota, SelectorMes, FilaFecha } from './ServicioPiezas';
import { refrescarInvitaciones } from '../../hooks/useInvitacionesPendientes';
import { marcarPuestosVistos, invalidarPuestosNuevos } from '../../hooks/usePuestosNuevos';

// "Mi servicio": la pantalla de inicio del voluntario. Junta en un solo lugar lo
// que antes estaba en Mi calendario, Invitaciones y Mis puestos:
//   1. Este domingo: ¿puedes servir? (o el puesto que te asignaron) con dos
//      botones grandes.
//   2. Los meses arriba: toca uno y salen sus domingos y eventos, cada uno con
//      Sí / No (los eventos que no son de su servicio, solo para que los sepa).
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
  // El mes que eligió arriba. Este mes y el siguiente usan las instancias de
  // arriba (así la tarjeta grande y la lista nunca se contradicen); cualquier
  // otro mes usa una tercera instancia.
  const meses = useMemo(() => docesMeses(mesA), [mesA]);
  const [mesSel, setMesSel] = useState(mesA);
  const dispOtro = useDisponibilidadMes(sumaMes(mesA, 2));
  const dispDeMes = (mes) => (mes === mesA ? dispA : mes === mesB ? dispB : dispOtro);
  const dispDe = (iso) => dispDeMes(iso.slice(0, 7));
  const elegirMes = (mes) => {
    setCambiando({});
    setMesSel(mes);
    if (mes !== mesA && mes !== mesB) {
      const n = difMeses(dispOtro.mes, mes);
      if (n) dispOtro.irAMes(n);
    }
  };
  const dispSel = dispDeMes(mesSel);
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

  // Todo lo del mes elegido, menos el domingo que ya sale en la tarjeta grande.
  const delMes = useMemo(() => [...dispSel.dias]
    .filter(d => !esteDomingo || claveItem(d) !== claveItem(esteDomingo))
    .sort((a, b) => (a.fecha === b.fecha ? (a.tipo === 'domingo' ? -1 : 1) : a.fecha < b.fecha ? -1 : 1)),
  [dispSel.dias, esteDomingo]);

  // Respuesta de una fecha: 'si' | 'no' | null (el puesto manda si existe).
  const respuestaDe = (it) => {
    const p = puestoDe(it);
    if (p) return p.estado_confirmacion === 'confirmado' ? 'si' : p.estado_confirmacion === 'rechazado' ? 'no' : null;
    return it.estado === 'disponible' ? 'si' : it.estado === 'no_disponible' ? 'no' : null;
  };
  const futurosMes = [...dispSel.dias].filter(d => (!hoy || d.fecha >= hoy) && (d.tipo === 'domingo' || d.puede_marcar));
  const nSi = futurosMes.filter(d => respuestaDe(d) === 'si').length;
  const nNo = futurosMes.filter(d => respuestaDe(d) === 'no').length;
  const nFalta = futurosMes.filter(d => !respuestaDe(d) && !d.bloqueado).length;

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
  const error = dispA.error || dispB.error || (dispSel === dispOtro ? dispOtro.error : '') || errPuesto;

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
      <div className="ms">
        <style>{CSS}</style>

        <div>
          <h2 className="ms-hola">Hola{primerNombre(userName) ? `, ${primerNombre(userName)}` : ''}</h2>
          <div className="ms-hola-s">Aquí ves cuándo puedes servir y lo que viene en la iglesia.</div>
        </div>

        {error && <div className="ms-err">{error}</div>}
        {cargando ? <div className="ms-cargando">Cargando…</div> : renderHero()}

        {!cargando && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <h3 className="ms-sec-t">Tus fechas</h3>
              <p className="ms-sec-s" style={{ margin: 0 }}>Toca un mes y dinos si puedes servir. Puedes cambiar tu respuesta hasta un día antes.</p>
            </div>
            <SelectorMes meses={meses} mes={mesSel} onChange={elegirMes} />
            {!dispSel.cargando && futurosMes.length > 0 && (
              <div className="ag-res">
                <span style={{ background: '#E6F5EC', color: VERDE }}>{nSi} sí puedo</span>
                <span style={{ background: '#FCEBEA', color: ROJO }}>{nNo} no puedo</span>
                {nFalta > 0 && <span style={{ background: '#EEF1F5', color: NAVY }}>{nFalta} sin contestar</span>}
              </div>
            )}
            {dispSel.cargando ? (
              <div className="ms-cargando">Cargando…</div>
            ) : delMes.length === 0 ? (
              <div className="ms-vacio">No hay más fechas en este mes.</div>
            ) : (
              <div className="ms-list">
                {delMes.map((it) => {
                  const clave = claveItem(it);
                  const r = respuestaDe(it);
                  return (
                    <FilaFecha
                      key={clave}
                      it={it}
                      hoy={hoy}
                      puesto={puestoDe(it)}
                      respuesta={r}
                      nota={notaDe(it)}
                      abierto={!it.bloqueado && (r == null || cambiando[clave])}
                      ocupado={ocupado(it)}
                      color={tipoColor[it.tipo_evento] || it.tipo_color}
                      onSi={() => responder(it, true)}
                      onNo={() => setPidiendoNota(it)}
                      onCambiar={() => setCambiando(c => ({ ...c, [clave]: true }))}
                    />
                  );
                })}
              </div>
            )}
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

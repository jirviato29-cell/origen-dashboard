import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { I } from '../../components/Icons';
import { useAuth } from '../../context/AuthContext';
import { voluntarioPuestosApi, voluntarioDisponibilidadApi } from '../../services/api';
import { mesDeHoy, sumaMes } from '../../hooks/useDisponibilidadMes';
import { marcarPuestosVistos, invalidarPuestosNuevos } from '../../hooks/usePuestosNuevos';
import {
  VERDE, ROJO, GRIS, DIAS_CORTO, dow, fechaTexto, cuandoEs, primerNombre, CSS,
} from './servicioComun';
import { BotonRespuesta, BotonCambiar, Gracias, PreguntaNota, NotaGuardada } from './ServicioPiezas';

// "Mi agenda" (antes "Mi servicio"): las fechas que el voluntario agendó (marcó ✓
// en "Eventos de la iglesia") y donde va a participar, de hoy en adelante.
//   - Si su líder ya le dio una posición en esa fecha, se muestra ahí ("Tu lugar")
//     y, si falta, se contesta con Sí / No.
//   - Una posición que el líder le dio en una fecha que no agendó también sale.
//   1. La próxima fecha, en una tarjeta grande.
//   2. Las siguientes, en renglones.
//   3. Si no tiene ninguna, lo manda a "Eventos de la iglesia" para agendar.
// Apartar domingos y ver los eventos del año vive en "Eventos de la iglesia".
// Pensada para adultos mayores en el teléfono: letra grande, botones grandes y
// el estado siempre con ícono + palabra.

const nombreServicio = (p) => (p.evento_id == null ? 'Servicio del domingo' : (p.nombre || 'Servicio'));
const hoyISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function MiServicio() {
  const { userName } = useAuth();
  const hoy = hoyISO();

  const [puestos, setPuestos] = useState([]);
  const [agendadas, setAgendadas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(null);
  const [cambiando, setCambiando] = useState({});
  const [gracias, setGracias] = useState(null);
  const [pidiendoNota, setPidiendoNota] = useState(null);

  useEffect(() => {
    let vivo = true;
    // Puestos + lo que marcó ✓ en los próximos 12 meses (un pedido por mes).
    const meses = Array.from({ length: 12 }, (_, i) => sumaMes(mesDeHoy(), i));
    Promise.all([
      voluntarioPuestosApi.getAll(),
      Promise.all(meses.map(m => voluntarioDisponibilidadApi.getMes(m))),
    ])
      .then(([{ data }, respuestas]) => {
        if (!vivo) return;
        setPuestos(data.puestos || []);
        const dias = respuestas.flatMap(r => r.data?.dias || []);
        setAgendadas(dias.filter(d => d.estado === 'disponible' && d.fecha >= hoy));
        setError('');
        marcarPuestosVistos();
      })
      .catch((err) => { if (vivo) { setPuestos([]); setAgendadas([]); setError(err.response?.data?.error || 'No se pudieron cargar tus fechas'); } })
      .finally(() => { if (vivo) setCargando(false); });
    return () => { vivo = false; };
  }, [hoy]);

  const respuestaDe = (p) => (p.estado_confirmacion === 'confirmado' ? 'si' : p.estado_confirmacion === 'rechazado' ? 'no' : null);

  async function responder(p, si, nota = '') {
    setEnviando(p.asignacion_id);
    setError('');
    try {
      const estado = si ? 'confirmado' : 'rechazado';
      const { data } = await voluntarioPuestosApi.confirmar(p.asignacion_id, estado, nota);
      const a = data?.asignacion || {};
      setPuestos(ps => ps.map(x => x.asignacion_id === p.asignacion_id
        ? { ...x, estado_confirmacion: a.estado_confirmacion ?? estado, nota: a.nota ?? null } : x));
      invalidarPuestosNuevos();
      setCambiando(c => { const n = { ...c }; delete n[p.asignacion_id]; return n; });
      setGracias(si ? 'si' : 'no');
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo guardar tu respuesta');
    } finally {
      setEnviando(null);
    }
  }

  // Una sola lista por fecha + evento: lo agendado, con su puesto si ya lo tiene.
  const clave = (x) => `${x.fecha}-${x.evento_id ?? 'dom'}`;
  const porClave = new Map();
  for (const d of agendadas) {
    porClave.set(clave(d), {
      clave: clave(d), fecha: d.fecha, evento_id: d.evento_id ?? null,
      nombre: d.evento_id == null ? 'Servicio del domingo' : (d.nombre || 'Evento'), puesto: null,
    });
  }
  for (const p of puestos) {
    const k = clave(p);
    const ya = porClave.get(k);
    if (ya) ya.puesto = p;
    else porClave.set(k, { clave: k, fecha: p.fecha, evento_id: p.evento_id ?? null, nombre: nombreServicio(p), puesto: p });
  }
  const fechas = [...porClave.values()].sort((a, b) =>
    a.fecha === b.fecha ? ((a.evento_id == null) ? -1 : 1) : (a.fecha < b.fecha ? -1 : 1));
  const proximo = fechas[0] || null;
  const siguientes = fechas.slice(1);

  function renderHero(f) {
    if (!f.puesto) return renderHeroAgendada(f);
    const p = f.puesto;
    const r = respuestaDe(p);
    const abierto = !p.bloqueado && (r == null || cambiando[p.asignacion_id]);
    const ocupado = enviando === p.asignacion_id;
    return (
      <div className="ms-hero">
        <div className="ms-hero-eye">Tu próxima fecha</div>
        <div className="ms-hero-f">{fechaTexto(p.fecha)}</div>
        <span className="ms-hero-c">{cuandoEs(hoy, p.fecha)}</span>
        <div className="ms-hero-p">
          <div className="l">Tu lugar</div>
          <div className="v">{p.posicion || 'Servicio'}</div>
          <div className="m">{[p.ministerio, p.evento_id != null ? p.nombre : null].filter(Boolean).join(' · ')}</div>
        </div>
        {abierto ? (
          <>
            <div className="ms-hero-q">¿Cuentan contigo?</div>
            <div className="ms-btns">
              <BotonRespuesta si onClick={() => responder(p, true)} disabled={ocupado} />
              <BotonRespuesta si={false} enOscuro onClick={() => setPidiendoNota(p)} disabled={ocupado} />
            </div>
          </>
        ) : r ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <div className="ms-estado">
              <span className="c" style={{ background: r === 'si' ? VERDE : 'rgba(255,255,255,.18)' }}>
                {r === 'si' ? <I.check size={24} /> : <I.x size={24} />}
              </span>
              {r === 'si' ? 'Confirmaste que sí' : 'Dijiste que no puedes'}
            </div>
            {r === 'no' && p.nota && (
              <div style={{ flexBasis: '100%', fontSize: 17, color: '#E4ECF6', lineHeight: 1.4 }}>Tu nota: {p.nota}</div>
            )}
            {!p.bloqueado && <BotonCambiar enOscuro onClick={() => setCambiando(c => ({ ...c, [p.asignacion_id]: true }))} />}
          </div>
        ) : (
          <div className="ms-cerrado">Ya no se puede contestar aquí. Si puedes ir, avísale a tu líder.</div>
        )}
      </div>
    );
  }

  function renderHeroAgendada(f) {
    return (
      <div className="ms-hero">
        <div className="ms-hero-eye">Tu próxima fecha</div>
        <div className="ms-hero-f">{fechaTexto(f.fecha)}</div>
        <span className="ms-hero-c">{cuandoEs(hoy, f.fecha)}</span>
        <div className="ms-hero-p">
          <div className="l">Vas a participar en</div>
          <div className="v">{f.nombre}</div>
        </div>
        <div className="ms-estado">
          <span className="c" style={{ background: VERDE }}><I.check size={24} /></span>
          Agendado
        </div>
      </div>
    );
  }

  function renderFilaAgendada(f) {
    return (
      <div className="ms-row" key={f.clave}>
        <div className="ms-row-top">
          <div className="ms-chip">
            <span className="d">{DIAS_CORTO[dow(f.fecha)]}</span>
            <span className="n">{Number(f.fecha.slice(8, 10))}</span>
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="ms-row-n">{f.nombre}</div>
            <div className="ms-row-m">{fechaTexto(f.fecha)}</div>
          </div>
        </div>
        <div className="ms-row-e">
          <span className="s" style={{ color: VERDE }}><I.check size={24} /> Agendado</span>
        </div>
      </div>
    );
  }

  function renderFila(f) {
    if (!f.puesto) return renderFilaAgendada(f);
    const p = f.puesto;
    const r = respuestaDe(p);
    const abierto = !p.bloqueado && (r == null || cambiando[p.asignacion_id]);
    const ocupado = enviando === p.asignacion_id;
    return (
      <div className="ms-row" key={f.clave}>
        <div className="ms-row-top">
          <div className="ms-chip">
            <span className="d">{DIAS_CORTO[dow(p.fecha)]}</span>
            <span className="n">{Number(p.fecha.slice(8, 10))}</span>
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="ms-row-n">{p.posicion || 'Servicio'}</div>
            <div className="ms-row-m">{nombreServicio(p)} · {fechaTexto(p.fecha)}</div>
          </div>
        </div>
        {abierto ? (
          <div className="ms-btns" style={{ marginTop: 0 }}>
            <BotonRespuesta si alto={56} onClick={() => responder(p, true)} disabled={ocupado} />
            <BotonRespuesta si={false} alto={56} onClick={() => setPidiendoNota(p)} disabled={ocupado} />
          </div>
        ) : (
          <div className="ms-row-e">
            {r === 'si' && <span className="s" style={{ color: VERDE }}><I.check size={24} /> Confirmaste</span>}
            {r === 'no' && <span className="s" style={{ color: ROJO }}><I.x size={24} /> No puedes</span>}
            {r == null && <span className="s" style={{ color: GRIS }}><I.clock size={22} /> Ya cerró</span>}
            {r && !p.bloqueado && <BotonCambiar onClick={() => setCambiando(c => ({ ...c, [p.asignacion_id]: true }))} />}
            {r === 'no' && p.nota && <div style={{ flexBasis: '100%' }}><NotaGuardada nota={p.nota} /></div>}
          </div>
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
          <div className="ms-hola-s">Aquí ves las fechas que agendaste para participar.</div>
        </div>

        {error && <div className="ms-err">{error}</div>}

        {cargando ? (
          <div className="ms-cargando">Cargando…</div>
        ) : !proximo ? (
          <div className="ms-row" style={{ gap: 14 }}>
            <div className="ms-row-n">Todavía no tienes fechas agendadas</div>
            <div className="ms-sec-s" style={{ margin: 0 }}>
              Marca en Eventos de la iglesia los domingos y eventos donde sí puedes participar.
            </div>
            <Link to="/voluntario/agenda" className="ms-link" style={{ marginTop: 0 }}>
              <I.clock size={22} /> Ir a Eventos de la iglesia
            </Link>
          </div>
        ) : (
          <>
            {renderHero(proximo)}
            {siguientes.length > 0 && (
              <section>
                <h3 className="ms-sec-t">Tus siguientes fechas</h3>
                <p className="ms-sec-s">Para cambiar una fecha, entra a Eventos de la iglesia hasta un día antes.</p>
                <div className="ms-list">{siguientes.map(renderFila)}</div>
              </section>
            )}
            <Link to="/voluntario/agenda" className="ms-link">
              <I.clock size={22} /> Agendar más fechas en Eventos de la iglesia
            </Link>
          </>
        )}
      </div>

      {gracias && <Gracias tipo={gracias} nombre={primerNombre(userName)} onClose={() => setGracias(null)} />}
      {pidiendoNota && (
        <PreguntaNota
          titulo={`${nombreServicio(pidiendoNota)} · ${fechaTexto(pidiendoNota.fecha)}`}
          notaInicial={pidiendoNota.nota || ''}
          enviando={enviando === pidiendoNota.asignacion_id}
          onCancelar={() => setPidiendoNota(null)}
          onGuardar={async (nota) => { const p = pidiendoNota; setPidiendoNota(null); await responder(p, false, nota); }}
        />
      )}
    </>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { I } from '../../components/Icons';
import { useAuth } from '../../context/AuthContext';
import { voluntarioPuestosApi, voluntarioDisponibilidadApi } from '../../services/api';
import { mesDeHoy, sumaMes } from '../../hooks/useDisponibilidadMes';
import { marcarPuestosVistos, invalidarPuestosNuevos } from '../../hooks/usePuestosNuevos';
import {
  VERDE, ROJO, GRIS, DIAS_CORTO, MESES, dow, fechaTexto, cuandoEs, primerNombre, CSS,
} from './servicioComun';
import { BotonRedondo, Gracias, PreguntaNota } from './ServicioPiezas';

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

  // Un renglón por fecha, igual que en Eventos: fecha chica, qué es y su estado.
  // Si su líder ya le dio una posición, se ve ahí y la contesta con ✓ / ✕.
  function renderFila(f, i) {
    const p = f.puesto;
    const esDom = f.evento_id == null;
    const r = p ? respuestaDe(p) : 'si';
    const primero = i === 0;
    const cuando = primero ? cuandoEs(hoy, f.fecha) : '';
    let sub; let subColor;
    if (p) {
      const estado = r === 'si' ? 'Confirmaste' : r === 'no' ? 'No puedes' : p.bloqueado ? 'Ya cerró' : '¿Cuentan contigo?';
      sub = [`Tu lugar: ${p.posicion || 'por confirmar'}`, estado].join(' · ');
      subColor = r === 'si' ? VERDE : r === 'no' ? ROJO : GRIS;
    } else {
      sub = 'Agendado';
      subColor = VERDE;
    }
    return (
      <div className={`ag-r ${primero ? 'ag-r-prox' : ''}`} key={f.clave}>
        <div className="ag-r-f">
          <span className="d">{DIAS_CORTO[dow(f.fecha)]}</span>
          <span className="n">{Number(f.fecha.slice(8, 10))}</span>
        </div>
        <div className="ag-r-t">
          {primero && <div className="ag-r-prox-t">Próxima · {cuando}</div>}
          <div className={`ag-r-n ${esDom ? 'dom' : ''}`}>
            {!esDom && <span className="ag-r-dot" style={{ background: '#FF6B2B' }} />}
            {esDom ? 'Servicio' : f.nombre}
          </div>
          <div className="ag-r-s" style={{ color: subColor }}>{sub}</div>
          {p && r === 'no' && p.nota && <div className="ag-r-nota">“{p.nota}”</div>}
        </div>
        {p ? (
          <div className="ag-r-b">
            <BotonRedondo si lleno={r === 'si'} disabled={p.bloqueado || enviando === p.asignacion_id}
              onClick={() => r !== 'si' && responder(p, true)} />
            <BotonRedondo si={false} lleno={r === 'no'} disabled={p.bloqueado || enviando === p.asignacion_id}
              onClick={() => setPidiendoNota(p)} />
          </div>
        ) : (
          <span className="ag-r-ok" aria-label="Agendado"><I.check size={22} /></span>
        )}
      </div>
    );
  }

  // Agrupadas por mes, con el nombre del mes arriba de cada grupo.
  const porMes = [];
  for (const f of fechas) {
    const m = f.fecha.slice(0, 7);
    const g = porMes[porMes.length - 1];
    if (g && g.mes === m) g.fechas.push(f); else porMes.push({ mes: m, fechas: [f] });
  }

  return (
    <>
      <div className="ms">
        <style>{CSS}</style>

        <div className="ag-cab">
          <h3>Fechas que agendaste</h3>
          {!cargando && fechas.length > 0 && (
            <div className="ag-res"><b style={{ color: VERDE }}>{fechas.length}</b> {fechas.length === 1 ? 'fecha' : 'fechas'}</div>
          )}
        </div>

        {error && <div className="ms-err">{error}</div>}

        {cargando ? (
          <div className="ms-cargando">Cargando…</div>
        ) : fechas.length === 0 ? (
          <div className="ms-row" style={{ gap: 12 }}>
            <div className="ms-row-n">Todavía no tienes fechas agendadas</div>
            <div className="ms-sec-s" style={{ margin: 0 }}>
              Marca en Eventos de la iglesia los domingos y eventos donde sí puedes participar.
            </div>
            <Link to="/voluntario/agenda" className="ms-link" style={{ marginTop: 0 }}>
              <I.calendar size={22} /> Ir a Eventos de la iglesia
            </Link>
          </div>
        ) : (
          <>
            {porMes.map(g => (
              <section key={g.mes} className="ag-grupo">
                <div className="ag-mes-t">{MESES[Number(g.mes.slice(5, 7)) - 1]}</div>
                <div className="ag-lista">{g.fechas.map(f => renderFila(f, fechas.indexOf(f)))}</div>
              </section>
            ))}
            <Link to="/voluntario/agenda" className="ag-mas">
              <I.calendar size={20} /> Agendar más fechas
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

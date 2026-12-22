import { useEffect, useMemo, useState } from 'react';
import { useTiposEvento } from '../../context/TiposEventoContext';
import { voluntarioPuestosApi } from '../../services/api';
import useDisponibilidadMes, { claveItem, mesDeHoy } from '../../hooks/useDisponibilidadMes';
import { refrescarInvitaciones } from '../../hooks/useInvitacionesPendientes';
import { invalidarPuestosNuevos } from '../../hooks/usePuestosNuevos';
import { NAVY, VERDE, ROJO, fechaTexto, nombreDe, CSS, docesMeses, difMeses } from './servicioComun';
import { Gracias, PreguntaNota, SelectorMes, FilaFecha } from './ServicioPiezas';

// "Mi agenda": todos los domingos y eventos del año, mes por mes. El voluntario
// marca desde ya cuáles sí puede y cuáles no, y si no puede deja una nota
// ("salgo de viaje") que ve su líder. Mismo estilo grande que "Mi servicio".

export default function MiAgenda() {
  const { tipoColor = {} } = useTiposEvento() || {};
  const hoyMes = mesDeHoy();
  const disp = useDisponibilidadMes(hoyMes);
  const hoy = disp.hoyISO;

  // Los 12 meses que se pueden ver: de este mes en adelante.
  const meses = useMemo(() => docesMeses(hoyMes), [hoyMes]);

  // Puestos que ya le asignó su líder (para esas fechas se contesta el puesto).
  const [puestos, setPuestos] = useState([]);
  const [errPuesto, setErrPuesto] = useState('');
  const [enviandoP, setEnviandoP] = useState(null);
  useEffect(() => {
    let vivo = true;
    voluntarioPuestosApi.getAll()
      .then(({ data }) => { if (vivo) setPuestos(data.puestos || []); })
      .catch(() => { if (vivo) setPuestos([]); });
    return () => { vivo = false; };
  }, []);
  const puestoDe = (it) => puestos.find(p => p.fecha === it.fecha && (p.evento_id ?? null) === (it.evento_id ?? null)) || null;

  const [cambiando, setCambiando] = useState({});
  const [gracias, setGracias] = useState(null);
  const [pidiendoNota, setPidiendoNota] = useState(null);

  const respuestaDe = (it) => {
    const p = puestoDe(it);
    if (p) return p.estado_confirmacion === 'confirmado' ? 'si' : p.estado_confirmacion === 'rechazado' ? 'no' : null;
    return it.estado === 'disponible' ? 'si' : it.estado === 'no_disponible' ? 'no' : null;
  };
  const notaDe = (it) => { const p = puestoDe(it); return (p ? p.nota : it.nota) || ''; };
  const ocupado = (it) => {
    const p = puestoDe(it);
    return p ? enviandoP === p.asignacion_id : disp.enviando === claveItem(it);
  };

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
      ok = await disp.marcar(it, si ? 'disponible' : 'no_disponible', nota);
      refrescarInvitaciones();
    }
    if (ok) {
      setCambiando(c => { const n = { ...c }; delete n[claveItem(it)]; return n; });
      setGracias(si ? 'si' : 'no');
    }
  }

  // Lo del mes: domingos y eventos donde puede servir (con botones) y el resto
  // de los eventos de la iglesia (solo para que lo sepa).
  const items = useMemo(() => [...disp.dias].sort((a, b) => (
    a.fecha === b.fecha ? (a.tipo === 'domingo' ? -1 : 1) : a.fecha < b.fecha ? -1 : 1
  )), [disp.dias]);
  const marcables = items.filter(d => d.tipo === 'domingo' || d.puede_marcar);
  const futuros = marcables.filter(d => !hoy || d.fecha >= hoy);
  const nSi = futuros.filter(d => respuestaDe(d) === 'si').length;
  const nNo = futuros.filter(d => respuestaDe(d) === 'no').length;
  const nFalta = futuros.filter(d => !respuestaDe(d) && !d.bloqueado).length;

  const irA = (mes) => { const n = difMeses(disp.mes, mes); if (n) { setCambiando({}); disp.irAMes(n); } };
  const error = disp.error || errPuesto;

  const renderFila = (it) => {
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
  };

  return (
    <>
      <div className="ms">
        <style>{CSS}</style>

        <div>
          <h2 className="ms-hola">Mi agenda</h2>
          <div className="ms-hola-s">
            Todos los domingos y eventos del año. Marca desde ahora cuáles sí puedes y cuáles no.
            Si no puedes, nos puedes decir por qué.
          </div>
        </div>

        <SelectorMes meses={meses} mes={disp.mes} onChange={irA} />

        {!disp.cargando && futuros.length > 0 && (
          <div className="ag-res">
            <span style={{ background: '#E6F5EC', color: VERDE }}>{nSi} sí puedo</span>
            <span style={{ background: '#FCEBEA', color: ROJO }}>{nNo} no puedo</span>
            {nFalta > 0 && <span style={{ background: '#EEF1F5', color: NAVY }}>{nFalta} sin contestar</span>}
          </div>
        )}

        {error && <div className="ms-err">{error}</div>}

        {disp.cargando ? (
          <div className="ms-cargando">Cargando…</div>
        ) : items.length === 0 ? (
          <div className="ms-vacio">No hay fechas en este mes.</div>
        ) : (
          <div className="ms-list">{items.map(renderFila)}</div>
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

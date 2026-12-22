import { useEffect, useMemo, useState } from 'react';
import { I } from '../../components/Icons';
import { useTiposEvento } from '../../context/TiposEventoContext';
import { voluntarioPuestosApi } from '../../services/api';
import useDisponibilidadMes, { claveItem, mesDeHoy } from '../../hooks/useDisponibilidadMes';
import { refrescarInvitaciones } from '../../hooks/useInvitacionesPendientes';
import { invalidarPuestosNuevos } from '../../hooks/usePuestosNuevos';
import {
  FONT, NAVY, VERDE, ROJO, GRIS, DIAS_CORTO, MESES, dow, fechaTexto, nombreDe, CSS,
} from './servicioComun';
import { BotonRespuesta, BotonCambiar, Gracias, PreguntaNota, NotaGuardada } from './ServicioPiezas';

// "Mi agenda": todos los domingos y eventos del año, mes por mes. El voluntario
// marca desde ya cuáles sí puede y cuáles no, y si no puede deja una nota
// ("salgo de viaje") que ve su líder. Mismo estilo grande que "Mi servicio".

const CSS_AGENDA = `
.ag-meses{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 6px;scrollbar-width:thin;}
.ag-nav{display:flex;align-items:center;justify-content:space-between;gap:10px;}
.ag-nav-t{font-size:24px;font-weight:800;text-transform:capitalize;text-align:center;flex:1;}
.ag-res{display:flex;gap:8px;flex-wrap:wrap;}
.ag-res span{font-size:16px;font-weight:700;border-radius:999px;padding:6px 14px;}
.ag-info{background:#fff;border:1.5px dashed #CBD2DC;border-radius:18px;padding:14px 16px;display:flex;align-items:center;gap:14px;}
.ag-info .t{font-size:16px;color:${GRIS};margin-top:2px;}
.ag-pasado{opacity:.55;}
`;

const mesLargo = (mes) => {
  const [a, m] = mes.split('-').map(Number);
  return `${MESES[m - 1]} ${a}`;
};
const difMeses = (de, a) => {
  const [a1, m1] = de.split('-').map(Number);
  const [a2, m2] = a.split('-').map(Number);
  return (a2 - a1) * 12 + (m2 - m1);
};

function BotonFlecha({ izquierda, onClick, disabled }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={izquierda ? 'Mes anterior' : 'Mes siguiente'} style={{
      width: 56, height: 56, borderRadius: 16, border: '1.5px solid #CBD2DC', background: '#fff',
      color: NAVY, cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.4 : 1,
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
    }}>
      <span style={{ display: 'inline-flex', transform: izquierda ? 'rotate(180deg)' : 'none' }}><I.chevR size={26} /></span>
    </button>
  );
}

export default function MiAgenda() {
  const { tipoColor = {} } = useTiposEvento() || {};
  const hoyMes = mesDeHoy();
  const disp = useDisponibilidadMes(hoyMes);
  const hoy = disp.hoyISO;

  // Los 12 meses que se pueden ver: de este mes en adelante.
  const meses = useMemo(() => Array.from({ length: 12 }, (_, i) => {
    const [a, m] = hoyMes.split('-').map(Number);
    const d = new Date(Date.UTC(a, m - 1 + i, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  }), [hoyMes]);
  const idx = meses.indexOf(disp.mes);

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

  function renderFila(it) {
    const clave = claveItem(it);
    const pasado = hoy && it.fecha < hoy;
    const chip = (
      <div className="ms-chip" style={pasado ? { background: '#8A94A3' } : undefined}>
        <span className="d">{DIAS_CORTO[dow(it.fecha)]}</span>
        <span className="n">{Number(it.fecha.slice(8, 10))}</span>
      </div>
    );

    // Evento solo informativo: se ve, pero no se contesta.
    if (!(it.tipo === 'domingo' || it.puede_marcar)) {
      return (
        <div className={`ag-info ${pasado ? 'ag-pasado' : ''}`} key={clave}>
          {chip}
          <div style={{ minWidth: 0 }}>
            <div className="ms-row-n" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="ms-prox-dot" style={{ background: tipoColor[it.tipo_evento] || it.tipo_color || '#FF6B2B' }} />
              {it.nombre}
            </div>
            <div className="t">{fechaTexto(it.fecha)} · Para que lo sepas</div>
          </div>
        </div>
      );
    }

    const p = puestoDe(it);
    const r = respuestaDe(it);
    const abierto = !pasado && !it.bloqueado && (r == null || cambiando[clave]);
    return (
      <div className={`ms-row ${pasado ? 'ag-pasado' : ''}`} key={clave}>
        <div className="ms-row-top">
          {chip}
          <div style={{ minWidth: 0 }}>
            <div className="ms-row-n">{nombreDe(it)}</div>
            <div className="ms-row-m">{fechaTexto(it.fecha)}{p ? ` · Tu lugar: ${p.posicion}` : ''}</div>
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
            {r == null && <span className="s" style={{ color: GRIS }}><I.clock size={22} /> {pasado ? 'Ya pasó' : 'Ya cerró'}</span>}
            {r && !pasado && !it.bloqueado && <BotonCambiar onClick={() => setCambiando(c => ({ ...c, [clave]: true }))} />}
            {r === 'no' && notaDe(it) && <div style={{ flexBasis: '100%' }}><NotaGuardada nota={notaDe(it)} /></div>}
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="ms">
        <style>{CSS}{CSS_AGENDA}</style>

        <div>
          <h2 className="ms-hola">Mi agenda</h2>
          <div className="ms-hola-s">
            Todos los domingos y eventos del año. Marca desde ahora cuáles sí puedes y cuáles no.
            Si no puedes, nos puedes decir por qué.
          </div>
        </div>

        <div className="ag-meses" role="tablist" aria-label="Meses">
          {meses.map((m) => {
            const activo = m === disp.mes;
            return (
              <button key={m} type="button" role="tab" aria-selected={activo} onClick={() => irA(m)} style={{
                flexShrink: 0, minHeight: 48, padding: '0 16px', borderRadius: 999, cursor: 'pointer',
                fontFamily: FONT, fontSize: 17, fontWeight: 700, textTransform: 'capitalize',
                background: activo ? NAVY : '#fff', color: activo ? '#fff' : NAVY,
                border: `1.5px solid ${activo ? NAVY : '#CBD2DC'}`,
              }}>{MESES[Number(m.slice(5, 7)) - 1].slice(0, 3)}</button>
            );
          })}
        </div>

        <div className="ag-nav">
          <BotonFlecha izquierda disabled={idx <= 0} onClick={() => idx > 0 && irA(meses[idx - 1])} />
          <div className="ag-nav-t">{mesLargo(disp.mes)}</div>
          <BotonFlecha disabled={idx >= meses.length - 1} onClick={() => idx < meses.length - 1 && irA(meses[idx + 1])} />
        </div>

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

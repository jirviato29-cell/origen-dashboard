import { useEffect, useState } from 'react';
import { I } from '../../components/Icons';
import {
  FONT, NAVY, VERDE, ROJO, GRIS, MESES, DIAS_CORTO, dow, fechaTexto, nombreDe,
} from './servicioComun';

// Botón grande Sí / No (estilos inline por la regla global de botones).
export function BotonRespuesta({ si, onClick, disabled, alto = 64, enOscuro = false }) {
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

export function BotonCambiar({ onClick, enOscuro = false }) {
  return (
    <button type="button" onClick={onClick} style={{
      minHeight: 52, padding: '0 20px', borderRadius: 14, cursor: 'pointer', fontFamily: FONT,
      fontSize: 18, fontWeight: 700, background: enOscuro ? 'transparent' : '#fff',
      color: enOscuro ? '#fff' : NAVY, border: `1.5px solid ${enOscuro ? 'rgba(255,255,255,.55)' : '#CBD2DC'}`,
    }}>Cambiar</button>
  );
}

export function Gracias({ tipo, onClose }) {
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
        <div className="ms-gr-s">{si ? 'Ya quedó: vas a servir.' : 'Ya quedó guardado.'}</div>
      </div>
    </div>
  );
}

// Al tocar "No puedo": pregunta el motivo, sin obligar. La nota la ve su líder.
export function PreguntaNota({ titulo, notaInicial = '', onGuardar, onCancelar, enviando }) {
  const [nota, setNota] = useState(notaInicial || '');
  const btn = (fuerte) => ({
    width: '100%', minHeight: 58, borderRadius: 16, cursor: enviando ? 'default' : 'pointer',
    fontFamily: FONT, fontSize: 19, fontWeight: 800, opacity: enviando ? 0.6 : 1,
    background: fuerte ? NAVY : '#fff', color: fuerte ? '#fff' : NAVY,
    border: `2px solid ${fuerte ? NAVY : '#CBD2DC'}`,
  });
  return (
    <div className="ms-gr" role="dialog" aria-modal="true" aria-label="Gracias por avisarnos">
      <div className="ms-nt-b">
        <div className="ms-nt-t">Gracias por avisarnos</div>
        <div className="ms-nt-f">{titulo}</div>
        <div className="ms-nt-o">
          <I.heart size={22} />
          <span>Podemos orar por ti: por tu viaje, por tu familia o por el motivo de tu ausencia.</span>
        </div>
        <div className="ms-nt-s">
          Si gustas, puedes dejarnos una nota. Es opcional.
        </div>
        <textarea
          className="ms-nt-x"
          value={nota}
          maxLength={200}
          onChange={(e) => setNota(e.target.value)}
          placeholder="Por ejemplo: salgo de viaje con mi familia"
          autoFocus
        />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
          <button type="button" style={btn(true)} disabled={enviando} onClick={() => onGuardar(nota.trim())}>
            Guardar
          </button>
          <button type="button" disabled={enviando} onClick={onCancelar} style={{
            minHeight: 48, background: 'transparent', border: 'none', cursor: 'pointer',
            fontFamily: FONT, fontSize: 18, fontWeight: 700, color: GRIS,
          }}>Mejor no, regresar</button>
        </div>
      </div>
    </div>
  );
}

// Muestra la nota guardada debajo de "No puedes".
export function NotaGuardada({ nota }) {
  if (!nota) return null;
  return <div className="ms-nota"><b>Tu nota:</b> {nota}</div>;
}

// ── Meses arriba (Mi servicio y Mi agenda) ───────────────────────────────────
// Fila de botones con los 12 meses, más flechas y el nombre del mes elegido.
export function SelectorMes({ meses, mes, onChange }) {
  const idx = meses.indexOf(mes);
  const flecha = (izq) => {
    const destino = meses[idx + (izq ? -1 : 1)];
    return (
      <button type="button" onClick={() => destino && onChange(destino)} disabled={!destino}
        aria-label={izq ? 'Mes anterior' : 'Mes siguiente'} style={{
          width: 56, height: 56, borderRadius: 16, border: '1.5px solid #CBD2DC', background: '#fff',
          color: NAVY, cursor: destino ? 'pointer' : 'default', opacity: destino ? 1 : 0.4,
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>
        <span style={{ display: 'inline-flex', transform: izq ? 'rotate(180deg)' : 'none' }}><I.chevR size={26} /></span>
      </button>
    );
  };
  return (
    <>
      <div className="ag-meses" role="tablist" aria-label="Meses">
        {meses.map((m) => {
          const activo = m === mes;
          return (
            <button key={m} type="button" role="tab" aria-selected={activo} onClick={() => onChange(m)} style={{
              flexShrink: 0, minHeight: 48, padding: '0 16px', borderRadius: 999, cursor: 'pointer',
              fontFamily: FONT, fontSize: 17, fontWeight: 700, textTransform: 'capitalize',
              background: activo ? NAVY : '#fff', color: activo ? '#fff' : NAVY,
              border: `1.5px solid ${activo ? NAVY : '#CBD2DC'}`,
            }}>{MESES[Number(m.slice(5, 7)) - 1].slice(0, 3)}</button>
          );
        })}
      </div>
      <div className="ag-nav">
        {flecha(true)}
        <div className="ag-nav-t">{MESES[Number(mes.slice(5, 7)) - 1]} {mes.slice(0, 4)}</div>
        {flecha(false)}
      </div>
    </>
  );
}

// Una fecha del mes: domingo o evento donde sirve (con Sí / No) o evento solo
// para que lo sepa.
export function FilaFecha({ it, hoy, puesto, respuesta, nota, abierto, ocupado, color, onSi, onNo, onCambiar }) {
  const pasado = hoy && it.fecha < hoy;
  const chip = (
    <div className="ms-chip" style={pasado ? { background: '#8A94A3' } : undefined}>
      <span className="d">{DIAS_CORTO[dow(it.fecha)]}</span>
      <span className="n">{Number(it.fecha.slice(8, 10))}</span>
    </div>
  );
  if (!(it.tipo === 'domingo' || it.puede_marcar)) {
    return (
      <div className={`ag-info ${pasado ? 'ag-pasado' : ''}`}>
        {chip}
        <div style={{ minWidth: 0 }}>
          <div className="ms-row-n" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="ms-prox-dot" style={{ background: color || '#FF6B2B' }} />
            {it.nombre}
          </div>
          <div className="t">{fechaTexto(it.fecha)} · Para que lo sepas</div>
        </div>
      </div>
    );
  }
  const r = respuesta;
  return (
    <div className={`ms-row ${pasado ? 'ag-pasado' : ''}`}>
      <div className="ms-row-top">
        {chip}
        <div style={{ minWidth: 0 }}>
          <div className="ms-row-n">{nombreDe(it)}</div>
          <div className="ms-row-m">{fechaTexto(it.fecha)}{puesto ? ` · Tu lugar: ${puesto.posicion}` : ''}</div>
        </div>
      </div>
      {abierto && !pasado ? (
        <div className="ms-btns" style={{ marginTop: 0 }}>
          <BotonRespuesta si alto={56} onClick={onSi} disabled={ocupado} />
          <BotonRespuesta si={false} alto={56} onClick={onNo} disabled={ocupado} />
        </div>
      ) : (
        <div className="ms-row-e">
          {r === 'si' && <span className="s" style={{ color: VERDE }}><I.check size={24} /> Sí vas a servir</span>}
          {r === 'no' && <span className="s" style={{ color: ROJO }}><I.x size={24} /> No puedes</span>}
          {r == null && <span className="s" style={{ color: GRIS }}><I.clock size={22} /> {pasado ? 'Ya pasó' : 'Ya cerró'}</span>}
          {r && !pasado && !it.bloqueado && <BotonCambiar onClick={onCambiar} />}
          {r === 'no' && nota && <div style={{ flexBasis: '100%' }}><NotaGuardada nota={nota} /></div>}
        </div>
      )}
    </div>
  );
}

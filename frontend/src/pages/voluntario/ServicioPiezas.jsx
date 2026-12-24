import { useEffect, useState } from 'react';
import { I } from '../../components/Icons';
import {
  FONT, NAVY, VERDE, ROJO, GRIS, MESES, DIAS_CORTO, dow,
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

export function Gracias({ tipo, nombre = '', onClose }) {
  const si = tipo === 'si';
  useEffect(() => { const t = setTimeout(onClose, si ? 5000 : 2500); return () => clearTimeout(t); }, [onClose, si]);
  return (
    <div className="ms-gr" onClick={onClose} role="status" aria-live="polite">
      <div className="ms-gr-b">
        <div className="ms-gr-c" style={{ background: si ? '#E6F5EC' : '#EEF1F5' }}>
          <svg width="62" height="62" viewBox="0 0 24 24" fill="none" stroke={si ? VERDE : NAVY} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </div>
        <div className="ms-gr-t">{si ? `¡Gracias${nombre ? `, ${nombre}` : ''}!` : 'Gracias por avisar'}</div>
        <div className="ms-gr-s">{si ? 'Gracias por tu vida, tu corazón y tu disponibilidad. Juntos construimos la iglesia de Cristo.' : 'Ya quedó guardado.'}</div>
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

// ── Mi agenda compacta ───────────────────────────────────────────────────────
// Pastillas de meses (sin flechas: las pastillas ya dicen el mes).
export function SelectorMes({ meses, mes, onChange, color = NAVY }) {
  return (
    <div className="ag-meses" role="tablist" aria-label="Meses">
      {meses.map((m) => {
        const activo = m === mes;
        const n = Number(m.slice(5, 7));
        return (
          <button key={m} type="button" role="tab" aria-selected={activo} onClick={() => onChange(m)} style={{
            flexShrink: 0, minHeight: 40, padding: '0 14px', borderRadius: 999, cursor: 'pointer',
            fontFamily: FONT, fontSize: 16, fontWeight: 700, textTransform: 'capitalize',
            background: activo ? color : '#fff', color: activo ? '#fff' : NAVY,
            border: `1.5px solid ${activo ? color : '#D5DAE1'}`,
          }}>{MESES[n - 1].slice(0, 3)}</button>
        );
      })}
    </div>
  );
}

// Botón redondo ✓ / ✕ de cada renglón. Lleno = su respuesta actual.
export function BotonRedondo({ si, lleno, onClick, disabled }) {
  const color = si ? VERDE : ROJO;
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      aria-label={si ? 'Sí puedo' : 'No puedo'} aria-pressed={lleno} style={{
        width: 46, height: 46, borderRadius: '50%', flexShrink: 0, cursor: disabled ? 'default' : 'pointer',
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        background: lleno ? color : '#fff', color: lleno ? '#fff' : color,
        border: `2px solid ${lleno ? color : (si ? '#B5DEC6' : '#EBC3C1')}`, opacity: disabled ? 0.45 : 1,
      }}>
      {si ? <I.check size={22} /> : <I.x size={22} />}
    </button>
  );
}

// Un renglón de la agenda: fecha chica, nombre y ✓ / ✕ a la derecha. Si ya
// contestó, su respuesta queda llena y puede tocar la otra para cambiarla.
// Los eventos que no son de su servicio salen sin botones, solo para que los sepa.
export function FilaFecha({ it, puesto, respuesta, nota, ocupado, color, onSi, onNo }) {
  const [verImg, setVerImg] = useState(false);
  const marcable = it.tipo === 'domingo' || it.puede_marcar;
  const cerrado = it.bloqueado;
  const r = respuesta;
  // La segunda línea solo sale cuando dice algo nuevo (nada de "¿Puedes?" en
  // cada renglón: la pregunta va una sola vez arriba de la lista).
  const estado = !marcable ? 'Para que lo sepas'
    : puesto ? `Tu lugar: ${puesto.posicion}`
    : cerrado ? (r === 'si' ? 'Dijiste que sí · ya cerró' : r === 'no' ? 'Dijiste que no · ya cerró' : 'Ya cerró')
    : r === 'si' ? 'Sí vas' : r === 'no' ? 'No puedes' : '';
  const esDomingo = it.tipo === 'domingo';
  // Los domingos van neutros; cada tipo de evento lleva su color (el mismo del
  // calendario de la iglesia) solo en una raya a la izquierda y el cuadrito de la fecha.
  const tinta = !esDomingo && color ? color : null;
  const tipo = !esDomingo && it.tipo_evento ? it.tipo_evento : '';
  const subColor = !marcable || cerrado ? GRIS : r === 'si' ? VERDE : r === 'no' ? ROJO : GRIS;
  return (
    <div className="ag-r" style={tinta ? { boxShadow: `inset 6px 0 0 ${tinta}` } : undefined}>
      <div className={`ag-r-f ${tinta ? 'tinta' : ''}`} style={tinta ? { background: `${tinta}24`, borderColor: `${tinta}66` } : undefined}>
        <span className="d">{DIAS_CORTO[dow(it.fecha)]}</span>
        <span className="n">{Number(it.fecha.slice(8, 10))}</span>
      </div>
      <div className="ag-r-t">
        <div className={`ag-r-n ${esDomingo ? 'dom' : ''}`}>
          {esDomingo ? 'Servicio' : it.nombre}
        </div>
        {(tipo || estado) && (
          <div className="ag-r-s">
            {tipo && <span style={{ color: GRIS }}>{tipo}</span>}
            {tipo && estado && <span style={{ color: GRIS }}> · </span>}
            {estado && <span style={{ color: subColor }}>{estado}</span>}
          </div>
        )}
        {r === 'no' && nota && <div className="ag-r-nota">“{nota}”</div>}
        {it.imagen_url && (
          <button type="button" className="ag-r-img" onClick={() => setVerImg(true)}>Ver imagen del evento</button>
        )}
      </div>
      {marcable && (
        <div className="ag-r-b">
          <BotonRedondo si lleno={r === 'si'} disabled={cerrado || ocupado} onClick={() => r !== 'si' && onSi()} />
          <BotonRedondo si={false} lleno={r === 'no'} disabled={cerrado || ocupado} onClick={onNo} />
        </div>
      )}
      {verImg && (
        <div className="ag-img-fondo" role="dialog" aria-label={it.nombre} onClick={() => setVerImg(false)}>
          <img src={it.imagen_url} alt={it.nombre} />
          <button type="button" className="ag-img-cerrar" onClick={() => setVerImg(false)}>Cerrar</button>
        </div>
      )}
    </div>
  );
}

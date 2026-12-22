import { useEffect, useState } from 'react';
import { I } from '../../components/Icons';
import { FONT, NAVY, VERDE, ROJO, GRIS } from './servicioComun';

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
        <div className="ms-gr-s">{si ? 'Ya quedó: vas a servir.' : 'Ya quedó guardado. Tu líder lo verá.'}</div>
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
          Si gustas, puedes dejarnos una nota. Es opcional y tu líder la va a leer.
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
            {nota.trim() ? 'Guardar' : 'Guardar sin nota'}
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

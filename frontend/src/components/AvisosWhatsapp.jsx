import { useEffect, useState } from 'react';
import { voluntarioWhatsappApi } from '../services/api';

// Tarjeta para que el voluntario acepte (o deje de recibir) los avisos de su
// servicio por WhatsApp. Letra grande y botones de 48px, igual que Mis puestos.
const FONT = '"DM Sans",-apple-system,BlinkMacSystemFont,system-ui,sans-serif';
const NAVY = '#112540';
const VERDE = '#15915A';

export default function AvisosWhatsapp() {
  const [cargando, setCargando] = useState(true);
  const [acepta, setAcepta] = useState(false);
  const [numero, setNumero] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    let vivo = true;
    voluntarioWhatsappApi.get()
      .then(({ data }) => { if (vivo) { setAcepta(data.acepta); setNumero(data.whatsapp || ''); } })
      .catch(() => {})
      .finally(() => { if (vivo) setCargando(false); });
    return () => { vivo = false; };
  }, []);

  const guardar = async (nuevo) => {
    setGuardando(true); setMsg('');
    try {
      const { data } = await voluntarioWhatsappApi.guardar(nuevo, numero);
      setAcepta(data.acepta); setNumero(data.whatsapp || '');
      setMsg(data.acepta ? 'Listo. Te llegarán tus avisos por WhatsApp.' : 'Listo. Ya no te llegarán avisos por WhatsApp.');
    } catch (err) {
      setMsg(err.response?.data?.error || 'No se pudo guardar');
    } finally {
      setGuardando(false);
    }
  };

  if (cargando) return null;

  const caja = { border: '1px solid #E2E6EC', borderRadius: 18, padding: 18, marginBottom: 16, background: '#fff', fontFamily: FONT };
  const boton = (fondo) => ({ minHeight: 56, padding: '0 20px', borderRadius: 14, border: 'none', background: fondo, color: '#fff', fontSize: 18, fontWeight: 600, fontFamily: FONT, cursor: 'pointer' });

  return (
    <div style={caja}>
      <div style={{ fontSize: 22, fontWeight: 800, color: NAVY, marginBottom: 6 }}>Avisos por WhatsApp</div>
      <div style={{ fontSize: 17, color: '#4F5A69', marginBottom: 14, lineHeight: 1.4 }}>
        Cada viernes te escribimos para preguntarte por el domingo. Contestas ahí mismo con un botón.
      </div>
      <label htmlFor="aw-num" style={{ fontSize: 17, fontWeight: 600, color: NAVY, display: 'block', marginBottom: 6 }}>Tu WhatsApp (10 dígitos)</label>
      <input id="aw-num" type="tel" inputMode="numeric" value={numero} onChange={(e) => setNumero(e.target.value)}
        placeholder="4491234567"
        style={{ width: '100%', maxWidth: 280, minHeight: 56, fontSize: 20, padding: '0 12px', borderRadius: 10, border: '1px solid #CBD2DC', marginBottom: 12, fontFamily: FONT }} />
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        {acepta ? (
          <>
            <span style={{ fontSize: 17, color: VERDE, fontWeight: 700 }}>Recibes avisos por WhatsApp</span>
            <button type="button" disabled={guardando} onClick={() => guardar(true)} style={boton(NAVY)}>Guardar número</button>
            <button type="button" disabled={guardando} onClick={() => guardar(false)} style={boton('#7A8699')}>Ya no quiero avisos</button>
          </>
        ) : (
          <button type="button" disabled={guardando} onClick={() => guardar(true)} style={boton(VERDE)}>Sí, quiero recibir avisos</button>
        )}
      </div>
      {msg && <div style={{ fontSize: 17, color: NAVY, marginTop: 10 }}>{msg}</div>}
    </div>
  );
}

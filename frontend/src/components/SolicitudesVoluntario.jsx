import { useCallback, useEffect, useState } from 'react';
import { solicitudesVoluntarioApi } from '../services/api';

// Liga de registro + solicitudes pendientes, para el líder y stewardship.
// La liga se copia o se manda por WhatsApp; quien la llena queda aquí hasta
// que alguien la aprueba (y se le crea su acceso) o la descarta.

const NAVY_900 = '#112540';
const ORANGE_500 = '#FF6B2B';
const GREEN_700 = '#15803D';

const CSS = `
.sv-card{background:#fff;border:1px solid #E2E6EC;border-radius:16px;padding:18px;margin-bottom:18px;}
.sv-h3{font-size:18px;font-weight:800;color:${NAVY_900};margin:0 0 4px;}
.sv-note{font-size:14px;color:#5B6676;margin:0 0 12px;line-height:1.45;}
.sv-liga{display:flex;gap:8px;flex-wrap:wrap;align-items:center;}
.sv-url{flex:1 1 220px;min-width:0;padding:10px 12px;border-radius:10px;background:#F6F7F9;border:1px solid #E2E6EC;font-size:14px;color:${NAVY_900};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.sv-btn{min-height:42px;padding:8px 14px;border-radius:10px;border:none;font-size:15px;font-weight:700;cursor:pointer;font-family:inherit;text-decoration:none;display:inline-flex;align-items:center;}
.sv-btn-p{background:${NAVY_900};color:#fff;}
.sv-btn-o{background:${ORANGE_500};color:#fff;}
.sv-btn-g{background:#EEF1F5;color:${NAVY_900};}
.sv-btn:disabled{opacity:.5;cursor:not-allowed;}
.sv-item{border-top:1px solid #EEF1F5;padding:14px 0;}
.sv-item:first-of-type{border-top:none;}
.sv-name{font-size:17px;font-weight:700;color:${NAVY_900};}
.sv-meta{font-size:14px;color:#5B6676;margin-top:3px;line-height:1.5;}
.sv-acc{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;align-items:center;}
.sv-apodo{min-height:42px;padding:8px 10px;border-radius:10px;border:1px solid #CBD2DC;font-size:15px;font-family:inherit;width:150px;}
.sv-flash{background:#E8F6EE;border-radius:12px;padding:12px 14px;margin-bottom:12px;font-size:15px;color:${GREEN_700};line-height:1.5;}
.sv-err{color:#D23B36;font-size:14px;margin:8px 0 0;}
.sv-badge{display:inline-block;background:${ORANGE_500};color:#fff;border-radius:999px;font-size:12px;font-weight:800;padding:2px 8px;margin-left:6px;vertical-align:middle;}
`;

const ASISTE = { nuevo: 'Es nuevo', menos_6m: 'Menos de 6 meses en Origen', '6m_1a': '6 meses a 1 año en Origen', mas_1a: 'Más de 1 año en Origen' };

const waLink = (num, texto) => `https://wa.me/52${String(num || '').replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(texto)}`;

export default function SolicitudesVoluntario() {
  const [campus, setCampus] = useState(null);
  const [lista, setLista] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [copiado, setCopiado] = useState(false);
  const [ocupado, setOcupado] = useState(null);
  const [apodos, setApodos] = useState({});
  const [flash, setFlash] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const { data } = await solicitudesVoluntarioApi.getAll();
      setCampus(data.campus);
      setLista(data.solicitudes || []);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudieron cargar las solicitudes');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    let vivo = true;
    solicitudesVoluntarioApi.getAll()
      .then(({ data }) => { if (vivo) { setCampus(data.campus); setLista(data.solicitudes || []); } })
      .catch(err => { if (vivo) setError(err.response?.data?.error || 'No se pudieron cargar las solicitudes'); })
      .finally(() => { if (vivo) setCargando(false); });
    return () => { vivo = false; };
  }, []);

  const liga = campus ? `${window.location.origin}/registro/${campus}` : '';
  const textoLiga = `¡Hola! Para registrarte como voluntario de Origen, llena tus datos aquí: ${liga}`;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(liga);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch { /* el navegador no dejó copiar; la liga sigue a la vista */ }
  }

  async function aprobar(s) {
    if (ocupado) return;
    setOcupado(s.id);
    setError('');
    try {
      const apodo = (apodos[s.id] ?? s.apodo).trim();
      const { data } = await solicitudesVoluntarioApi.aprobar(s.id, { apodo });
      setFlash({ ...data, whatsappDestino: s.whatsapp });
      await cargar();
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo aprobar');
    } finally {
      setOcupado(null);
    }
  }

  async function descartar(s) {
    if (ocupado) return;
    if (!window.confirm(`¿Descartar la solicitud de ${s.nombre}? No se le dará acceso.`)) return;
    setOcupado(s.id);
    setError('');
    try {
      await solicitudesVoluntarioApi.rechazar(s.id);
      await cargar();
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo descartar');
    } finally {
      setOcupado(null);
    }
  }

  const bienvenida = flash && !flash.ya_tenia_cuenta
    ? `¡Hola ${flash.apodo}! Bienvenido al equipo de voluntarios de Origen. Entra a ${window.location.origin}/voluntario/login con tu nombre "${flash.apodo}" y tu clave ${flash.clave} (los últimos 4 números de tu WhatsApp).`
    : '';

  return (
    <div className="sv-card">
      <style>{CSS}</style>
      <h3 className="sv-h3">
        Liga para registrarse
        {lista.length > 0 && <span className="sv-badge">{lista.length} nuevas</span>}
      </h3>
      <p className="sv-note">Mándasela a quien quiera servir. Sus datos llegan aquí y tú decides si le das acceso.</p>

      {liga && (
        <div className="sv-liga">
          <div className="sv-url" title={liga}>{liga}</div>
          <button type="button" className="sv-btn sv-btn-p" onClick={copiar}>{copiado ? 'Copiada' : 'Copiar liga'}</button>
          <a className="sv-btn sv-btn-o" href={`https://wa.me/?text=${encodeURIComponent(textoLiga)}`} target="_blank" rel="noreferrer">
            Mandar por WhatsApp
          </a>
        </div>
      )}

      {flash && (
        <div className="sv-flash" style={{ marginTop: 14 }}>
          {flash.ya_tenia_cuenta
            ? <>{flash.nombre} ya tenía acceso con el nombre “{flash.apodo}”. Lo sumamos a tu equipo.</>
            : <>Listo. {flash.nombre} entra con el nombre “{flash.apodo}” y la clave <b>{flash.clave}</b>.{' '}
                <a href={waLink(flash.whatsappDestino, bienvenida)} target="_blank" rel="noreferrer">Mandarle su acceso por WhatsApp</a></>}
        </div>
      )}

      {error && <p className="sv-err">{error}</p>}

      {!cargando && lista.length > 0 && (
        <div style={{ marginTop: 14 }}>
          {lista.map(s => (
            <div className="sv-item" key={s.id}>
              <div className="sv-name">{s.nombre} <span style={{ fontWeight: 500, color: '#5B6676' }}>· “{s.apodo}”</span></div>
              <div className="sv-meta">
                WhatsApp {s.whatsapp}
                {s.ministerios?.length > 0 && <> · Sirve en: {s.ministerios.join(', ')}</>}
                {s.asiste_desde && <> · {ASISTE[s.asiste_desde]}</>}
                {s.bautizado === true && <> · Bautizado{s.iglesia_bautizo ? ` en ${s.iglesia_bautizo}` : ''}</>}
                {s.bautizado === false && <> · Todavía no se bautiza</>}
                {s.es_menor && <><br />Menor de edad. Tutor: {s.tutor_nombre} ({s.tutor_whatsapp})</>}
                {(s.interes_ministerio || s.interes_otra_area || s.interes_porque) && (
                  <><br />Le gustaría servir en: {s.interes_ministerio || s.interes_otra_area || 'otra área'}{s.interes_porque ? ` · “${s.interes_porque}”` : ''}</>
                )}
                {s.comentario && <><br />“{s.comentario}”</>}
              </div>
              <div className="sv-acc">
                <input className="sv-apodo" aria-label="Nombre de acceso"
                  value={apodos[s.id] ?? s.apodo}
                  onChange={e => setApodos(a => ({ ...a, [s.id]: e.target.value }))} />
                <button type="button" className="sv-btn sv-btn-p" disabled={ocupado === s.id || !(apodos[s.id] ?? s.apodo).trim()}
                  onClick={() => aprobar(s)}>
                  {ocupado === s.id ? 'Guardando…' : 'Darle acceso'}
                </button>
                <button type="button" className="sv-btn sv-btn-g" disabled={ocupado === s.id} onClick={() => descartar(s)}>
                  Descartar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

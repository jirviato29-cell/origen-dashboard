import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { registroVoluntarioApi } from '../../services/api';

// Registro de voluntario por liga: /registro/<campus>.
// Pantalla pública (sin sesión). La persona deja sus datos y queda como
// solicitud pendiente; su líder la aprueba y le da su acceso.
// Letra grande y pocos pasos: muchos voluntarios son adultos mayores.

const NAVY_950 = '#0B1A2F';
const NAVY_900 = '#112540';
const NAVY_300 = '#9CB0CC';
const ORANGE_500 = '#FF6B2B';
const GREEN_700 = '#15803D';
const RED = '#D23B36';

// "Staff de Audio" → "Audio": en la lista se lee más corto en el celular.
const nombreCorto = (n) => String(n || '').replace(/^Staff (de )?/i, '');

const CSS = `
.rv-root{min-height:100vh;background:${NAVY_950};display:flex;flex-direction:column;align-items:center;padding:36px 16px 48px;font-family:"DM Sans",-apple-system,BlinkMacSystemFont,system-ui,sans-serif;}
.rv-wrap{width:100%;max-width:520px;}
.rv-brand{text-align:center;margin-bottom:26px;}
.rv-brand img{width:160px;height:auto;display:block;margin:0 auto;}
.rv-tag{margin-top:12px;font-size:16px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:${NAVY_300};}
.rv-panel{background:#fff;border-radius:24px;padding:28px 22px;box-shadow:0 30px 80px rgba(0,0,0,.45);}
.rv-title{font-size:30px;font-weight:800;letter-spacing:-.02em;color:${NAVY_900};margin:0;}
.rv-sub{font-size:18px;line-height:1.45;color:#4F5A69;margin:8px 0 24px;}
.rv-verso{margin:0 0 20px;padding:18px 18px 16px;border-radius:16px;background:${NAVY_950};color:#fff;border-left:6px solid ${ORANGE_500};}
.rv-verso p{margin:0;font-size:20px;line-height:1.45;font-weight:600;}
.rv-verso cite{display:block;margin-top:10px;font-style:normal;font-size:15px;font-weight:700;letter-spacing:.04em;color:${ORANGE_500};}
.rv-pasos{margin:0 0 26px;padding:16px 18px;border-radius:16px;background:#F1F5FA;}
.rv-pasos h2{margin:0 0 10px;font-size:19px;font-weight:800;color:${NAVY_900};}
.rv-pasos ol{margin:0;padding-left:24px;}
.rv-pasos li{font-size:17px;line-height:1.45;color:#33404F;margin-bottom:8px;}
.rv-pasos li:last-child{margin-bottom:0;}
.rv-field{margin-bottom:22px;}
.rv-label{display:block;font-size:19px;font-weight:700;color:${NAVY_900};margin-bottom:6px;}
.rv-hint{display:block;font-size:16px;font-weight:500;color:#4F5A69;margin-bottom:8px;}
.rv-opt{font-weight:500;color:#6B7684;}
.rv-input,.rv-select,.rv-area{width:100%;min-height:58px;padding:12px 16px;border-radius:14px;border:2px solid #CBD2DC;font-size:20px;box-sizing:border-box;color:${NAVY_900};font-family:inherit;background:#fff;outline:none;}
.rv-area{min-height:96px;resize:vertical;}
.rv-input:focus,.rv-select:focus,.rv-area:focus{border-color:${NAVY_900};}
.rv-staff{margin-top:10px;}
.rv-staff:first-of-type{margin-top:0;}
.rv-staff-t{display:block;font-size:17px;font-weight:600;color:#33404F;margin:16px 0 6px;}
.rv-llamado{margin:4px 0 24px;padding:18px 16px;border-radius:16px;background:#FFF4EE;border:2px solid #FFD9C4;}
.rv-chips{display:flex;flex-wrap:wrap;gap:10px;}
.rv-chip{min-height:52px;padding:10px 18px;border-radius:999px;border:2px solid #CBD2DC;background:#fff;font-size:18px;font-weight:600;color:${NAVY_900};cursor:pointer;font-family:inherit;}
.rv-chip.on{background:${NAVY_900};border-color:${NAVY_900};color:#fff;}
.rv-chip:disabled{opacity:.45;cursor:not-allowed;}
.rv-check{display:flex;gap:12px;align-items:center;font-size:19px;font-weight:600;color:${NAVY_900};cursor:pointer;min-height:52px;}
.rv-check input{width:28px;height:28px;flex-shrink:0;}
.rv-tutor{margin-top:12px;padding:16px;border-radius:16px;background:#F1F5FA;}
.rv-error{margin:0 0 18px;font-size:18px;line-height:1.4;color:${RED};font-weight:600;}
.rv-btn{width:100%;min-height:64px;border-radius:14px;border:none;font-size:22px;font-weight:700;font-family:inherit;background:${ORANGE_500};color:#fff;cursor:pointer;}
.rv-btn:disabled{background:#EEF1F5;color:#7A8699;cursor:not-allowed;}
.rv-trap{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden;}
.rv-ok{text-align:center;padding:12px 0;}
.rv-ok-icon{width:88px;height:88px;border-radius:50%;background:#E8F6EE;color:${GREEN_700};display:flex;align-items:center;justify-content:center;margin:0 auto 18px;font-size:48px;font-weight:800;}
.rv-ok p{font-size:19px;line-height:1.5;color:#33404F;margin:10px 0 0;}
.rv-ok .rv-ok-big{font-size:21px;line-height:1.5;color:#1F2A3A;margin-top:14px;}
.rv-ok .rv-ok-small{font-size:16px;color:#5B6676;margin-top:22px;padding-top:16px;border-top:1px solid #E2E6EC;}
.rv-foot{margin-top:20px;text-align:center;}
.rv-foot a{font-size:17px;font-weight:600;color:${NAVY_300};text-decoration:none;}
`;

const ASISTE = [
  { v: 'nuevo',    t: 'Soy nuevo' },
  { v: 'menos_6m', t: 'Menos de 6 meses' },
  { v: '6m_1a',    t: 'De 6 meses a 1 año' },
  { v: 'mas_1a',   t: 'Más de 1 año' },
];

const VACIO = {
  nombre: '', apodo: '', whatsapp: '', cumpleanos: '', correo: '',
  ministerio_ids: [], asiste_desde: '', bautizado: null, iglesia_bautizo: '', es_menor: false,
  tutor_nombre: '', tutor_whatsapp: '', comentario: '', sitio_web: '',
  interes: '', interes_otra_area: '', interes_porque: '',
};

export default function RegistroVoluntario() {
  const { campus } = useParams();
  const [info, setInfo] = useState(null);       // { campus, ministerios }
  const [noValida, setNoValida] = useState(false);
  const [form, setForm] = useState(VACIO);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState(false);

  useEffect(() => {
    let vivo = true;
    registroVoluntarioApi.info(campus)
      .then(({ data }) => { if (vivo) setInfo(data); })
      .catch(() => { if (vivo) setNoValida(true); });
    return () => { vivo = false; };
  }, [campus]);

  const set = (campo) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm(f => ({ ...f, [campo]: v }));
    setError('');
  };
  const soloNumeros = (campo) => (e) => {
    setForm(f => ({ ...f, [campo]: e.target.value.replace(/\D/g, '').slice(0, 10) }));
    setError('');
  };
  // Hasta 3 staffs, cada uno en su lista. Si borra uno, los de abajo suben.
  const elegirStaff = (i, valor) => {
    setForm(f => {
      const slots = [0, 1, 2].map(k => f.ministerio_ids[k] ?? null);
      slots[i] = valor ? Number(valor) : null;
      return { ...f, ministerio_ids: slots.filter(Boolean) };
    });
    setError('');
  };

  const completo = form.nombre.trim() && form.apodo.trim() && form.whatsapp.length === 10
    && (!info?.ministerios?.length || form.ministerio_ids.length > 0)
    && (!form.es_menor || (form.tutor_nombre.trim() && form.tutor_whatsapp.length === 10));

  async function enviar(e) {
    e.preventDefault();
    if (!completo || enviando) return;
    setEnviando(true);
    setError('');
    try {
      const { interes, ...resto } = form;
      await registroVoluntarioApi.enviar(campus, {
        ...resto,
        interes_ministerio_id: interes && interes !== 'otra' ? Number(interes) : null,
        interes_otra: interes === 'otra',
      });
      setListo(true);
      window.scrollTo(0, 0);
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo enviar. Revisa tu internet e intenta otra vez.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="rv-root">
      <style>{CSS}</style>
      <div className="rv-wrap">
        <div className="rv-brand">
          <img src="/assets/origen-logo-white.png" alt="Origen" />
          <div className="rv-tag">{info ? `Voluntarios · ${info.campus.nombre}` : 'Voluntarios'}</div>
        </div>

        <div className="rv-panel">
          {noValida && (
            <>
              <h1 className="rv-title">Esta liga no funciona</h1>
              <p className="rv-sub">Pídele a tu líder que te mande la liga otra vez.</p>
            </>
          )}

          {!noValida && !info && <p className="rv-sub">Cargando…</p>}

          {info && listo && (
            <div className="rv-ok">
              <div className="rv-ok-icon">✓</div>
              <h1 className="rv-title">¡Gracias, {form.apodo.trim()}!</h1>
              <p className="rv-ok-big">Tus respuestas nos ayudan a conocerte mejor, a crecer y a estar más unidos. ¡Qué alegría que seas parte de esta familia!</p>
              <p className="rv-ok-small">Te vamos a mandar por WhatsApp tu acceso al portal de voluntarios. Tu clave será los <b>últimos 4 números de tu WhatsApp</b>.</p>
            </div>
          )}

          {info && !listo && (
            <form onSubmit={enviar} noValidate>
              <h1 className="rv-title">Censo de voluntarios</h1>
              <p className="rv-sub">Si ya sirves en Origen, ayúdanos a tener tus datos al día. Solo toma un minuto.</p>

              <blockquote className="rv-verso">
                <p>“Porque ni aun el Hijo del Hombre vino esperando que todos le sirvieran, sino a servir a todos y a dar su vida como precio de rescate para la salvación de muchos.”</p>
                <cite>Marcos 10:45 · TPT</cite>
              </blockquote>

              <div className="rv-pasos">
                <h2>Cómo llenarlo</h2>
                <ol>
                  <li>Escribe tus datos con calma. Lo que dice “si quieres” lo puedes dejar vacío.</li>
                  <li>Revisa bien tu WhatsApp: los últimos 4 números serán tu clave para entrar.</li>
                  <li>Al final toca <b>Guardar</b>. Te vamos a mandar por WhatsApp tu acceso al portal.</li>
                </ol>
              </div>

              <div className="rv-field">
                <label className="rv-label" htmlFor="rv-nombre">Tu nombre completo</label>
                <input id="rv-nombre" className="rv-input" value={form.nombre} onChange={set('nombre')}
                  autoComplete="name" placeholder="Nombre y apellidos" />
              </div>

              <div className="rv-field">
                <label className="rv-label" htmlFor="rv-apodo">¿Cómo te gusta que te digan?</label>
                <span className="rv-hint">Con este nombre vas a entrar a tu espacio.</span>
                <input id="rv-apodo" className="rv-input" value={form.apodo} onChange={set('apodo')}
                  autoComplete="nickname" placeholder="Por ejemplo: Rosy" />
              </div>

              <div className="rv-field">
                <label className="rv-label" htmlFor="rv-whats">Tu WhatsApp</label>
                <span className="rv-hint">10 números. Los últimos 4 serán tu clave.</span>
                <input id="rv-whats" className="rv-input" value={form.whatsapp} onChange={soloNumeros('whatsapp')}
                  inputMode="numeric" autoComplete="tel-national" placeholder="449 000 0000" />
              </div>

              {info.ministerios.length > 0 && (
                <div className="rv-field">
                  <label className="rv-label" htmlFor="rv-staff-0">¿En qué staff sirves?</label>
                  {[0, 1, 2].map((i) => {
                    if (i > form.ministerio_ids.length) return null;
                    const actual = form.ministerio_ids[i] ?? '';
                    const otros = form.ministerio_ids.filter((_, k) => k !== i);
                    return (
                      <div key={i} className="rv-staff">
                        {i > 0 && (
                          <label className="rv-staff-t" htmlFor={`rv-staff-${i}`}>
                            ¿Sirves en otro? <span className="rv-opt">(si no, déjalo así)</span>
                          </label>
                        )}
                        <select id={`rv-staff-${i}`} className="rv-select" value={actual}
                          onChange={(e) => elegirStaff(i, e.target.value)}>
                          <option value="">{i === 0 ? 'Escoge tu staff' : 'No, solo los de arriba'}</option>
                          {info.ministerios
                            .filter(m => !otros.includes(Number(m.id)))
                            .map(m => <option key={m.id} value={m.id}>{nombreCorto(m.nombre)}</option>)}
                        </select>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="rv-field">
                <label className="rv-label" htmlFor="rv-cumple">Tu cumpleaños <span className="rv-opt">(si quieres)</span></label>
                <input id="rv-cumple" type="date" className="rv-input" value={form.cumpleanos} onChange={set('cumpleanos')} />
              </div>

              <div className="rv-field">
                <label className="rv-label" htmlFor="rv-asiste">¿Cuánto tiempo llevas en Origen?</label>
                <select id="rv-asiste" className="rv-select" value={form.asiste_desde} onChange={set('asiste_desde')}>
                  <option value="">Escoge una opción</option>
                  {ASISTE.map(a => <option key={a.v} value={a.v}>{a.t}</option>)}
                </select>
              </div>

              <div className="rv-field">
                <span className="rv-label">¿Estás bautizado?</span>
                <div className="rv-chips">
                  {[{ v: true, t: 'Sí' }, { v: false, t: 'Todavía no' }].map(o => (
                    <button type="button" key={o.t} className={`rv-chip${form.bautizado === o.v ? ' on' : ''}`}
                      aria-pressed={form.bautizado === o.v}
                      onClick={() => setForm(f => ({ ...f, bautizado: f.bautizado === o.v ? null : o.v }))}>
                      {o.t}
                    </button>
                  ))}
                </div>
                {form.bautizado === true && (
                  <div style={{ marginTop: 14 }}>
                    <label className="rv-label" htmlFor="rv-iglesia">¿En qué iglesia te bautizaste?</label>
                    <input id="rv-iglesia" className="rv-input" value={form.iglesia_bautizo} onChange={set('iglesia_bautizo')}
                      maxLength={120} placeholder="Por ejemplo: Origen" />
                  </div>
                )}
              </div>

              <div className="rv-field">
                <label className="rv-check">
                  <input type="checkbox" checked={form.es_menor} onChange={set('es_menor')} />
                  Tengo menos de 18 años
                </label>
                {form.es_menor && (
                  <div className="rv-tutor">
                    <div className="rv-field">
                      <label className="rv-label" htmlFor="rv-tutor">Nombre de tu papá, mamá o tutor</label>
                      <input id="rv-tutor" className="rv-input" value={form.tutor_nombre} onChange={set('tutor_nombre')} />
                    </div>
                    <div className="rv-field" style={{ marginBottom: 0 }}>
                      <label className="rv-label" htmlFor="rv-tutor-w">Su WhatsApp</label>
                      <input id="rv-tutor-w" className="rv-input" value={form.tutor_whatsapp}
                        onChange={soloNumeros('tutor_whatsapp')} inputMode="numeric" placeholder="10 números" />
                    </div>
                  </div>
                )}
              </div>

              <div className="rv-field">
                <label className="rv-label" htmlFor="rv-correo">Tu correo <span className="rv-opt">(si quieres)</span></label>
                <input id="rv-correo" type="email" className="rv-input" value={form.correo} onChange={set('correo')}
                  autoComplete="email" />
              </div>

              <div className="rv-field">
                <label className="rv-label" htmlFor="rv-coment">¿Algo que quieras contarnos? <span className="rv-opt">(si quieres)</span></label>
                <textarea id="rv-coment" className="rv-area" value={form.comentario} onChange={set('comentario')}
                  maxLength={500} />
              </div>

              {info.ministerios.length > 0 && (
                <div className="rv-llamado">
                  <label className="rv-label" htmlFor="rv-interes">
                    ¿Te gustaría o sientes el llamado de participar en otro staff o área de la iglesia? <span className="rv-opt">(si quieres)</span>
                  </label>
                  <select id="rv-interes" className="rv-select" value={form.interes}
                    onChange={(e) => { const v = e.target.value; setForm(f => ({ ...f, interes: v, ...(v ? {} : { interes_otra_area: '', interes_porque: '' }) })); }}>
                    <option value="">No por ahora</option>
                    {info.ministerios
                      .filter(m => !form.ministerio_ids.includes(Number(m.id)))
                      .map(m => <option key={m.id} value={m.id}>{nombreCorto(m.nombre)}</option>)}
                    <option value="otra">Otra área de la iglesia</option>
                  </select>
                  {form.interes === 'otra' && (
                    <input className="rv-input" style={{ marginTop: 10 }} value={form.interes_otra_area} onChange={set('interes_otra_area')}
                      maxLength={120} placeholder="¿Cuál área?" aria-label="¿Cuál área?" />
                  )}
                  {form.interes && (
                    <div style={{ marginTop: 14 }}>
                      <label className="rv-label" htmlFor="rv-porque">Nos gustaría que nos compartas por qué</label>
                      <textarea id="rv-porque" className="rv-area" value={form.interes_porque} onChange={set('interes_porque')}
                        maxLength={500} />
                    </div>
                  )}
                </div>
              )}

              {/* Campo trampa: una persona no lo ve; un robot lo llena. */}
              <div className="rv-trap" aria-hidden="true">
                <label htmlFor="rv-web">No llenes este campo</label>
                <input id="rv-web" tabIndex={-1} autoComplete="off" value={form.sitio_web} onChange={set('sitio_web')} />
              </div>

              {error && <p className="rv-error" role="alert">{error}</p>}

              <button type="submit" className="rv-btn" disabled={!completo || enviando}>
                {enviando ? 'Guardando…' : 'Guardar'}
              </button>
            </form>
          )}
        </div>

        <div className="rv-foot">
          <Link to="/voluntario/login">¿Ya tienes tu acceso? Entra aquí</Link>
        </div>
      </div>
    </div>
  );
}

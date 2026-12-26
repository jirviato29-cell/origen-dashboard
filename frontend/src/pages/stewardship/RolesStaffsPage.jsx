import { useEffect, useMemo, useState } from 'react';
import { rolesApi } from '../../services/api';
import SelectorFechasMinisterio from '../../components/SelectorFechasMinisterio';

// "Roles de los staffs" (stewardship): SOLO LECTURA. Por fecha, cómo va el rol
// de cada staff: puestos llenos, confirmados y si el líder ya mandó el rol.
// Asignar puestos lo hace cada líder en su portal; aquí no se cambia nada.

const NAVY_900 = '#112540';
const VERDE    = '#0F7A49';
const AMBAR    = '#B7791F';
const ROJO     = '#D23B36';
const GRAY_600 = '#5B6675';
const GRAY_500 = '#7A8699';
const GRAY_300 = '#CBD2DC';
const GRAY_200 = '#E2E6EC';
const GRAY_100 = '#EEF1F5';

// Solo en la vista previa: enseña "Le llegó" como se verá con la línea de Meta.
// Con WhatsApp personal no sabemos si de verdad llegó, así que no se dice.
const ROL_SIMULADO = import.meta.env.VITE_ROL_SIMULADO === '1';

const corto = (n) => (n || '').replace(/^Staff (de )?/i, '');
const ESTADO = {
  pendiente:  { t: 'No ha confirmado', c: AMBAR },
  confirmado: { t: 'Confirmó', c: VERDE },
  rechazado:  { t: 'No puede ir', c: ROJO },
};

// Cómo va cada staff, para ordenar (los atrasados primero) y pintar la etiqueta.
function estadoStaff(s) {
  const total = s.puestos.length;
  const llenos = s.puestos.filter(p => p.personas.length > 0).length;
  const gente = s.puestos.flatMap(p => p.personas);
  const confirmados = gente.filter(p => p.estado === 'confirmado').length;
  const noPueden = gente.filter(p => p.estado === 'rechazado').length;
  let nivel, etiqueta, color;
  if (total === 0) { nivel = 1; etiqueta = 'Sin puestos creados'; color = GRAY_500; }
  else if (llenos < total) { nivel = 0; etiqueta = `Le faltan ${total - llenos}`; color = AMBAR; }
  else if (noPueden > 0) { nivel = 0; etiqueta = noPueden === 1 ? '1 no puede ir' : `${noPueden} no pueden ir`; color = ROJO; }
  else if (s.rol_mandado === null) { nivel = 2; etiqueta = 'Falta mandar el rol'; color = AMBAR; }
  else { nivel = 3; etiqueta = 'Completo'; color = VERDE; }
  return { total, llenos, confirmados, asignados: gente.length, noPueden, nivel, etiqueta, color };
}

const horaCorta = (iso) => {
  try {
    return new Date(iso).toLocaleString('es-MX', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Mexico_City' });
  } catch { return ''; }
};

const CSS = `
.rs-root{font-family:"DM Sans",-apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:${NAVY_900};max-width:880px;}
.rs-nota{font-size:13px;color:${GRAY_600};margin:0 0 12px;}
.rs-resumen{font-size:14px;font-weight:700;margin:14px 0 10px;line-height:1.45;}
.rs-resumen span{white-space:nowrap;}
.rs-lista{display:flex;flex-direction:column;gap:8px;}
.rs-row{background:#fff;border:1px solid ${GRAY_200};border-radius:14px;overflow:hidden;}
.rs-head{display:flex;align-items:center;gap:10px;width:100%;padding:12px 14px;background:none;border:none;cursor:pointer;text-align:left;font:inherit;color:inherit;min-height:56px;}
.rs-bar{width:5px;align-self:stretch;border-radius:4px;flex-shrink:0;}
.rs-main{flex:1;min-width:0;}
.rs-nom{font-size:15px;font-weight:800;}
.rs-sub{font-size:12.5px;color:${GRAY_600};margin-top:2px;}
.rs-nums{display:flex;flex-direction:column;align-items:flex-end;gap:3px;flex-shrink:0;}
.rs-tag{font-size:11.5px;font-weight:800;border-radius:999px;padding:3px 9px;background:${GRAY_100};}
.rs-mini{font-size:12px;color:${GRAY_600};font-variant-numeric:tabular-nums;}
.rs-chev{color:${GRAY_300};font-size:16px;flex-shrink:0;transition:transform .15s;}
.rs-chev.abierto{transform:rotate(90deg);}
.rs-body{border-top:1px solid ${GRAY_100};padding:10px 14px 14px;display:flex;flex-direction:column;gap:10px;}
.rs-envio{font-size:12.5px;font-weight:700;border-radius:10px;padding:8px 10px;}
.rs-puesto{border:1px solid ${GRAY_200};border-radius:10px;overflow:hidden;}
.rs-puesto-t{font-size:12.5px;font-weight:800;padding:7px 10px;background:${GRAY_100};}
.rs-pers{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap;padding:7px 10px;border-top:1px solid ${GRAY_100};font-size:13.5px;}
.rs-pers:first-of-type{border-top:none;}
.rs-pers-n{font-weight:700;}
.rs-pers-e{font-size:12px;font-weight:800;margin-left:auto;}
.rs-nowa{font-size:11px;font-weight:800;color:${ROJO};background:#FCEBEA;border-radius:999px;padding:2px 7px;}
.rs-llego{font-size:11px;font-weight:800;color:${VERDE};background:#E8F5EF;border-radius:999px;padding:2px 7px;}
.rs-vacio{font-size:13px;color:${AMBAR};font-weight:700;padding:7px 10px;}
.rs-aviso{font-size:12.5px;font-weight:700;color:${AMBAR};background:#FFF7E6;border-radius:10px;padding:8px 10px;}
.rs-sim{font-size:11.5px;font-weight:700;color:${GRAY_500};}
.rs-empty{font-size:14px;color:${GRAY_600};padding:20px 4px;}
.rs-error{background:#FCEBEA;color:${ROJO};font-weight:700;border-radius:10px;padding:10px 12px;font-size:13px;margin:10px 0;}
`;

export default function RolesStaffsPage() {
  const [fechaSel, setFechaSel] = useState(null);
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [abierto, setAbierto] = useState(null);

  useEffect(() => {
    if (!fechaSel) return undefined;
    let vivo = true;
    (async () => {
      try {
        const { data } = await rolesApi.getRoles(fechaSel.fecha, fechaSel.evento_id);
        if (vivo) { setDatos(data); setError(''); }
      } catch (err) {
        if (vivo) { setDatos(null); setError(err.response?.data?.error || 'No se pudieron cargar los roles'); }
      }
    })();
    return () => { vivo = false; };
  }, [fechaSel]);

  const staffs = useMemo(() => {
    if (!datos || !fechaSel || datos.fecha !== fechaSel.fecha || (datos.evento_id ?? null) !== (fechaSel.evento_id ?? null)) return null;
    return (datos.staffs || [])
      .map(s => ({ ...s, est: estadoStaff(s) }))
      .sort((a, b) => a.est.nivel - b.est.nivel
        || (a.est.total ? a.est.llenos / a.est.total : 1) - (b.est.total ? b.est.llenos / b.est.total : 1)
        || corto(a.nombre).localeCompare(corto(b.nombre)));
  }, [datos, fechaSel]);

  const resumen = useMemo(() => {
    if (!staffs) return null;
    const conPuestos = staffs.filter(s => s.est.total > 0);
    return {
      total: staffs.length,
      completos: conPuestos.filter(s => s.est.llenos === s.est.total).length,
      faltan: conPuestos.filter(s => s.est.llenos < s.est.total).length,
      sinPuestos: staffs.length - conPuestos.length,
      mandados: datos?.guarda_rol_mandado ? conPuestos.filter(s => s.rol_mandado).length : null,
      conPuestos: conPuestos.length,
    };
  }, [staffs, datos]);

  return (
    <div className="rs-root">
      <style>{CSS}</style>
      <p className="rs-nota">Cómo va el rol de cada staff. Solo es para ver: cada líder asigna los puestos desde su portal.</p>

      <SelectorFechasMinisterio
        cargarFechas={rolesApi.getFechas}
        onSelect={(f) => { setFechaSel(f); setAbierto(null); }}
        onError={setError}
      />

      {error && <div className="rs-error">{error}</div>}

      {resumen && (
        <div className="rs-resumen">
          <span>{resumen.total} staffs sirven</span>{' · '}
          <span style={{ color: VERDE }}>{resumen.completos} completos</span>{' · '}
          <span style={{ color: AMBAR }}>{resumen.faltan} con puestos vacíos</span>
          {resumen.sinPuestos > 0 && <>{' · '}<span style={{ color: GRAY_500 }}>{resumen.sinPuestos} sin puestos creados</span></>}
          {resumen.mandados !== null && <>{' · '}<span>rol mandado {resumen.mandados} de {resumen.conPuestos}</span></>}
        </div>
      )}

      {staffs && staffs.length === 0 && (
        <div className="rs-empty">En esta fecha no sirve ningún staff.</div>
      )}

      {staffs && staffs.length > 0 && (
        <div className="rs-lista">
          {staffs.map(s => {
            const e = s.est;
            const open = abierto === s.id;
            const gente = s.puestos.flatMap(p => p.personas);
            const sinWa = gente.filter(p => !p.tiene_whatsapp && p.estado !== 'rechazado');
            const noConf = gente.filter(p => p.estado === 'pendiente');
            return (
              <div key={s.id} className="rs-row">
                <button type="button" className="rs-head" onClick={() => setAbierto(open ? null : s.id)} aria-expanded={open}>
                  <span className="rs-bar" style={{ background: s.color || GRAY_300 }} />
                  <span className="rs-main">
                    <div className="rs-nom">{corto(s.nombre)}</div>
                    <div className="rs-sub">
                      {s.lideres.length ? `Líder: ${s.lideres.join(', ')}` : <span style={{ color: ROJO, fontWeight: 700 }}>Sin líder asignado</span>}
                    </div>
                  </span>
                  <span className="rs-nums">
                    <span className="rs-tag" style={{ color: e.color }}>{e.etiqueta}</span>
                    {e.total > 0 && (
                      <span className="rs-mini">
                        {e.llenos} de {e.total} puestos · {e.confirmados} confirmados
                        {s.rol_mandado !== undefined && (s.rol_mandado ? ' · rol mandado' : ' · sin mandar')}
                      </span>
                    )}
                  </span>
                  <span className={`rs-chev${open ? ' abierto' : ''}`}>›</span>
                </button>

                {open && (
                  <div className="rs-body">
                    {e.total === 0 ? (
                      <div className="rs-aviso">Este staff todavía no tiene puestos creados. Su líder los crea en “Crear puestos”.</div>
                    ) : (
                      <>
                        {s.rol_mandado !== undefined && (
                          <div className="rs-envio" style={{ background: s.rol_mandado ? '#E8F5EF' : '#FFF7E6', color: s.rol_mandado ? VERDE : AMBAR }}>
                            {s.rol_mandado ? `El líder mandó el rol: ${horaCorta(s.rol_mandado)}` : 'El líder todavía no manda el rol.'}
                          </div>
                        )}
                        {ROL_SIMULADO && s.rol_mandado && (
                          <div className="rs-sim">Vista previa: “Le llegó” es simulación, todavía no se manda nada de verdad.</div>
                        )}
                        {s.puestos.map(p => (
                          <div key={p.id} className="rs-puesto">
                            <div className="rs-puesto-t">{p.nombre}</div>
                            {p.personas.length === 0 ? (
                              <div className="rs-vacio">Nadie todavía</div>
                            ) : p.personas.map((x, i) => (
                              <div key={i} className="rs-pers">
                                <span className="rs-pers-n">{x.nombre}</span>
                                {!x.tiene_whatsapp && <span className="rs-nowa">Sin WhatsApp</span>}
                                {ROL_SIMULADO && s.rol_mandado && x.tiene_whatsapp && x.estado !== 'rechazado' && <span className="rs-llego">Le llegó</span>}
                                <span className="rs-pers-e" style={{ color: (ESTADO[x.estado] || ESTADO.pendiente).c }}>
                                  {(ESTADO[x.estado] || ESTADO.pendiente).t}
                                </span>
                              </div>
                            ))}
                          </div>
                        ))}
                        {noConf.length > 0 && (
                          <div className="rs-aviso">Todavía no confirman: {noConf.map(x => x.nombre).join(', ')}.</div>
                        )}
                        {sinWa.length > 0 && (
                          <div className="rs-aviso">Sin WhatsApp registrado: {sinWa.map(x => x.nombre).join(', ')}. A ellos no les llega el rol.</div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

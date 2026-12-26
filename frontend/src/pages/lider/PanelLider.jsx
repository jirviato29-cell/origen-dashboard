// Pantallas del líder de ministerio, separadas en tres rutas/pestañas.
// El título de página lo pone la topbar del Layout (ROUTE_INFO) y el nombre del
// ministerio va en la topbar; aquí NO se repiten. Cada pantalla solo muestra su
// descripción corta arriba del contenido, dentro del contenedor estándar.
import useLiderPerfil from '../../hooks/useLiderPerfil';
import AvisoDestacado from '../../components/AvisoDestacado';
import MisVoluntarios from './MisVoluntarios';
import PosicionesMinisterio from './PosicionesMinisterio';
import ProgramarServicio from './ProgramarServicio';
import TableroServicio from './TableroServicio';
import CalendarioLider from './CalendarioLider';

const GRAY_500 = '#7A8699';
const GRAY_200 = '#E2E6EC';

const CSS = `
/* Ancho completo del área de contenido (el padding lo pone .page del Layout);
   sin max-width para que no quede espacio muerto a la derecha. */
.pl-root{font-family:"DM Sans",-apple-system,BlinkMacSystemFont,system-ui,sans-serif;letter-spacing:-.006em;width:100%;}
.pl-sub{font-size:13px;color:${GRAY_500};margin:0;}
.pl-warn{margin-top:12px;padding:11px 14px;border-radius:10px;background:#FEF2F2;border:1px solid #FECACA;color:#D23B36;font-size:12.5px;font-weight:600;}
.pl-card{margin-top:16px;background:#fff;border:1px solid ${GRAY_200};border-radius:16px;padding:24px;}
`;

// Contenedor compartido por las pantallas del líder: descripción + tarjeta.
// `bare`: para pantallas que ya traen su propia tarjeta (p. ej. el calendario),
// no se envuelve en .pl-card para no anidar dos tarjetas.
function LiderShell({ sub, children, bare = false }) {
  const { estado } = useLiderPerfil();
  return (
    <div className="pl-root">
      <style>{CSS}</style>
      <AvisoDestacado />
      <div className="pl-sub">{sub}</div>
      {estado === 'sin_ministerio' && (
        <div className="pl-warn">
          Sin ministerio asignado — pídele al administrador que te lo asigne.
        </div>
      )}
      {bare ? <div style={{ marginTop: 16 }}>{children}</div> : <div className="pl-card">{children}</div>}
    </div>
  );
}

export function LiderVoluntarios() {
  return (
    <LiderShell sub="Da de alta a tu equipo. Su clave son los últimos 4 números de su WhatsApp; pásasela.">
      <MisVoluntarios />
    </LiderShell>
  );
}

export function LiderPosiciones() {
  return (
    <LiderShell sub="Escribe una vez los puestos de tu staff (por ejemplo, Puerta principal o Recibidor). Luego los repartes en Programar servicio.">
      <PosicionesMinisterio />
    </LiderShell>
  );
}

export function LiderProgramar() {
  return (
    <LiderShell sub="1. Toca una fecha.  2. En cada puesto, escoge quién va.  3. Cada quien confirma desde su portal.">
      <ProgramarServicio />
    </LiderShell>
  );
}

export function LiderTablero() {
  return (
    <LiderShell sub="Todo el mes de un vistazo: quién va en cada puesto y si ya confirmó. Para cambiar a alguien, usa Programar servicio.">
      <TableroServicio />
    </LiderShell>
  );
}

export function LiderCalendario() {
  return (
    <LiderShell sub="Calendario del mes. Los eventos donde participa tu ministerio van resaltados." bare>
      <CalendarioLider />
    </LiderShell>
  );
}

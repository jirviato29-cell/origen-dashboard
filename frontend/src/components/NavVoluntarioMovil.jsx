import { NavLink } from 'react-router-dom';
import { I } from './Icons';
import useMisAvisos from '../hooks/useMisAvisos';

// Barra de pestañas fija abajo, SOLO para el voluntario y SOLO en teléfono
// (en computadora queda el menú lateral). Para adultos mayores es más fácil
// tocar una pestaña grande con ícono y palabra que abrir el menú de tres rayas.

const TABS = [
  { to: '/voluntario/servicio',      label: 'Mi servicio', icon: I.home },
  { to: '/voluntario/calendario',    label: 'Calendario',  icon: I.calendar },
  { to: '/avisos',                   label: 'Avisos',      icon: I.bell, badge: true },
  { to: '/voluntario/configuracion', label: 'Mi cuenta',   icon: I.settings },
];

const CSS = `
.nvm{position:fixed;left:0;right:0;bottom:0;z-index:25;background:#fff;border-top:1px solid #E2E6EC;box-shadow:0 -6px 20px rgba(11,26,47,.08);display:flex;padding:6px 6px calc(6px + env(safe-area-inset-bottom));font-family:"DM Sans",-apple-system,BlinkMacSystemFont,system-ui,sans-serif;}
.nvm a{flex:1;min-height:64px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;border-radius:14px;color:#4F5A69;text-decoration:none;font-size:16px;font-weight:700;position:relative;}
.nvm a.active{color:#112540;background:#FFF4EE;}
.nvm a.active svg{color:#FF6B2B;}
.nvm-b{position:absolute;top:6px;right:calc(50% - 22px);min-width:22px;height:22px;border-radius:11px;background:#D23B36;color:#fff;font-size:13px;font-weight:800;display:flex;align-items:center;justify-content:center;padding:0 6px;}
.nvm-pad{height:96px;}
@media(min-width:1024px){.nvm,.nvm-pad{display:none;}}
`;

export default function NavVoluntarioMovil() {
  const { noLeidos = 0 } = useMisAvisos(true) || {};
  return (
    <>
      <style>{CSS}</style>
      <div className="nvm-pad" aria-hidden="true" />
      <nav className="nvm" aria-label="Menú del voluntario">
        {TABS.map(t => (
          <NavLink key={t.to} to={t.to}>
            <t.icon size={26} />
            {t.label}
            {t.badge && noLeidos > 0 && <span className="nvm-b">{noLeidos}</span>}
          </NavLink>
        ))}
      </nav>
    </>
  );
}

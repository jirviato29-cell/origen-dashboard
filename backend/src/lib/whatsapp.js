// Envío por WhatsApp (Meta Cloud API, sin intermediarios).
//
// Variables de entorno (Render), ninguna va en el código:
//   WA_TOKEN            → token permanente del usuario de sistema de Meta
//   WA_PHONE_NUMBER_ID  → id del número de la iglesia en Meta
//   WA_APP_SECRET       → secreto de la app de Meta (firma del webhook)
//   WA_VERIFY_TOKEN     → texto que inventamos para que Meta valide el webhook
//   WA_ENVIO_ACTIVO     → '1' para mandar de verdad. Cualquier otro valor = solo simulación.
//   WA_PLANTILLA_CONFIRMAR / WA_PLANTILLA_PREGUNTAR → nombres aprobados por Meta
//   WA_IDIOMA           → código de idioma de las plantillas (por defecto es_MX)

const GRAPH = 'https://graph.facebook.com/v21.0';

const envioActivo = () => process.env.WA_ENVIO_ACTIVO === '1'
  && Boolean(process.env.WA_TOKEN && process.env.WA_PHONE_NUMBER_ID);

const PLANTILLAS = {
  confirmar_puesto:  () => process.env.WA_PLANTILLA_CONFIRMAR || 'origen_confirmar_servicio',
  preguntar_domingo: () => process.env.WA_PLANTILLA_PREGUNTAR || 'origen_preguntar_domingo',
};
const idioma = () => process.env.WA_IDIOMA || 'es_MX';

// Últimos 10 dígitos (identidad de la persona). México: Meta a veces manda el
// número entrante como 521XXXXXXXXXX y a veces como 52XXXXXXXXXX; con los
// últimos 10 siempre casa.
function diezDigitos(v) {
  const d = String(v || '').replace(/\D/g, '');
  return d.length >= 10 ? d.slice(-10) : null;
}
const aInternacional = (diez) => `52${diez}`;

async function llamarGraph(cuerpo) {
  const r = await fetch(`${GRAPH}/${process.env.WA_PHONE_NUMBER_ID}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.WA_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(cuerpo),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = data?.error?.message || `HTTP ${r.status}`;
    const e = new Error(msg);
    e.status = r.status;
    throw e;
  }
  return data?.messages?.[0]?.id || null;
}

// Plantilla con texto variable ({{1}}, {{2}}, ...) y dos botones de respuesta
// rápida. Cada botón lleva un payload que nos regresa Meta cuando lo tocan.
async function enviarPlantilla({ telefono10, plantilla, variables, payloadSi, payloadNo }) {
  return llamarGraph({
    messaging_product: 'whatsapp',
    to: aInternacional(telefono10),
    type: 'template',
    template: {
      name: plantilla,
      language: { code: idioma() },
      components: [
        { type: 'body', parameters: variables.map((t) => ({ type: 'text', text: String(t) })) },
        { type: 'button', sub_type: 'quick_reply', index: '0', parameters: [{ type: 'payload', payload: payloadSi }] },
        { type: 'button', sub_type: 'quick_reply', index: '1', parameters: [{ type: 'payload', payload: payloadNo }] },
      ],
    },
  });
}

// Texto libre: solo sirve dentro de las 24 h desde que la persona nos escribió
// (por ejemplo, el "gracias" justo después de que toca un botón).
async function enviarTexto(telefono10, texto) {
  return llamarGraph({
    messaging_product: 'whatsapp',
    to: aInternacional(telefono10),
    type: 'text',
    text: { body: texto },
  });
}

module.exports = { envioActivo, PLANTILLAS, diezDigitos, enviarPlantilla, enviarTexto };

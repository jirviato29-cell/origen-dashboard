# Confirmación semanal de voluntarios por WhatsApp

## Cómo funciona
1. El voluntario entra a su portal, va a **Mis puestos** y toca **Sí, quiero recibir avisos** (con su WhatsApp a 10 dígitos).
2. Cada **viernes 6 pm** el servidor revisa el próximo domingo:
   - Si el voluntario tiene posición asignada y no ha respondido → plantilla `origen_confirmar_servicio`.
   - Si no tiene posición y no marcó si puede o no → plantilla `origen_preguntar_domingo`.
3. El **sábado 12 pm** se manda un recordatorio solo a quien tiene posición y sigue sin responder.
4. El voluntario toca **Sí** o **No** (o escribe SÍ / NO). Queda en el sistema:
   - con posición → `asignaciones.estado_confirmacion` (el líder lo ve en su Tablero)
   - sin posición → `disponibilidad` (el líder lo ve al Programar)
5. Se aceptan respuestas hasta el sábado. Nadie recibe el mismo mensaje dos veces.

## Plantillas para dar de alta en Meta (categoría: Utilidad, idioma: Español (MEX))

**origen_confirmar_servicio**
> Hola {{1}}, te toca servir este domingo {{2}} en {{3}}. ¿Nos confirmas que vas a estar?

Botones de respuesta rápida: `Sí, ahí estaré` · `No puedo`
Ejemplo: {{1}} Ana · {{2}} 14 de diciembre · {{3}} Bienvenida

**origen_preguntar_domingo**
> Hola {{1}}, todavía no sabemos si podrás servir este domingo {{2}}. ¿Vas a estar de voluntario?

Botones de respuesta rápida: `Sí, puedo servir` · `Esta vez no`
Ejemplo: {{1}} Ana · {{2}} 14 de diciembre

## Variables en Render (servicio origen-dashboard-backend)
| Variable | Qué es |
|---|---|
| WA_TOKEN | Token permanente del usuario de sistema (Meta Business) |
| WA_PHONE_NUMBER_ID | Id del número de la iglesia |
| WA_APP_SECRET | Secreto de la app de Meta |
| WA_VERIFY_TOKEN | Texto inventado, el mismo que se pone en Meta al configurar el webhook |
| RECORDATORIOS_KEY | Llave larga (mínimo 24 caracteres), la misma en los secretos de GitHub |
| WA_ENVIO_ACTIVO | `1` para mandar de verdad. Sin esto, todo es simulación |
| WA_TOPE_POR_ENVIO | Opcional, por defecto 200 |

Webhook en Meta: `https://<servidor>/api/whatsapp/webhook`, campo **messages**.

## Vista previa
`GET /api/recordatorios/vista-previa?ronda=primera` con sesión de stewardship o pastor: muestra a quién le llegaría qué, sin mandar nada.

## Base de datos
Correr una sola vez `backend/src/db/whatsapp-voluntarios.sql`.

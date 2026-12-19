const express = require('express');
const pool    = require('../db/pool');
const { requireVoluntario } = require('./voluntarioDisponibilidad');
const { diezDigitos } = require('../lib/whatsapp');

const router = express.Router();
router.use(requireVoluntario);

// El voluntario decide si recibe sus avisos de servicio por WhatsApp y corrige
// su número. Todo se resuelve por el voluntario_id del token.

router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT whatsapp, whatsapp_acepta FROM voluntarios WHERE id = $1',
      [req.authVoluntario.voluntario_id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'No encontramos tu ficha' });
    return res.json({ whatsapp: diezDigitos(rows[0].whatsapp), acepta: rows[0].whatsapp_acepta === true });
  } catch (err) {
    console.error('[voluntario/whatsapp] GET:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

router.put('/', async (req, res) => {
  const acepta = req.body?.acepta === true;
  const numero = diezDigitos(req.body?.whatsapp);
  if (acepta && !numero) return res.status(400).json({ error: 'Escribe tu WhatsApp a 10 dígitos' });
  try {
    const { rows } = await pool.query(
      `UPDATE voluntarios
          SET whatsapp = COALESCE($2, whatsapp),
              whatsapp_acepta = $3,
              whatsapp_acepta_at = CASE WHEN $3 THEN now() ELSE whatsapp_acepta_at END
        WHERE id = $1
        RETURNING whatsapp, whatsapp_acepta`,
      [req.authVoluntario.voluntario_id, numero, acepta]
    );
    if (!rows[0]) return res.status(404).json({ error: 'No encontramos tu ficha' });
    return res.json({ whatsapp: diezDigitos(rows[0].whatsapp), acepta: rows[0].whatsapp_acepta === true });
  } catch (err) {
    console.error('[voluntario/whatsapp] PUT:', err);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
});

module.exports = router;

-- Lista de staffs de Origen Aguascalientes (cerrada por Josué el 23 dic 2026).
-- SIN APLICAR. Renombra conservando los ids, así los líderes, posiciones,
-- eventos y avisos ligados a cada ministerio siguen igual.

-- 1) Renombrar (mismo id)
UPDATE ministerios SET nombre = 'Staff de Alabanza Worship'          WHERE id = 1  AND campus = 'ags';
UPDATE ministerios SET nombre = 'Staff de Anfitriones y Bienvenida'  WHERE id = 3  AND campus = 'ags';
UPDATE ministerios SET nombre = 'Staff de Foto y Video'              WHERE id = 5  AND campus = 'ags';
UPDATE ministerios SET nombre = 'Staff de Oración y Santuario'       WHERE id = 9  AND campus = 'ags';
UPDATE ministerios SET nombre = 'Staff de Origen Kids'               WHERE id = 11 AND campus = 'ags';
UPDATE ministerios SET nombre = 'Staff de Proyección'                WHERE id = 13 AND campus = 'ags';
UPDATE ministerios SET nombre = 'Staff de Punto de Encuentro'        WHERE id = 15 AND campus = 'ags';
UPDATE ministerios SET nombre = 'Staff de Santa Cena'                WHERE id = 17 AND campus = 'ags';
UPDATE ministerios SET nombre = 'Staff de Eventos y Decoración'      WHERE id = 25 AND campus = 'ags';
UPDATE ministerios SET nombre = 'Staff de Alpha'                     WHERE id = 29 AND campus = 'ags';
UPDATE ministerios SET nombre = 'Staff de Producción de Servicio'    WHERE id = 37 AND campus = 'ags';
-- Se quedan igual: 23 Staff de Audio, 27 Staff de Hombres, 31 Staff de Mujeres,
-- 33 Staff Logístico, 35 Staff Mcs.

-- 2) Nuevo
INSERT INTO ministerios (nombre, campus)
SELECT 'Staff 25:40 Misericordia', 'ags'
WHERE NOT EXISTS (SELECT 1 FROM ministerios WHERE campus = 'ags' AND nombre = 'Staff 25:40 Misericordia');

-- 3) Se quita: Staff Producción y carga (39). No tiene nada ligado; la carga pasa a Logístico.
DELETE FROM ministerios WHERE id = 39 AND campus = 'ags';

-- 4) Jóvenes 20+ (41) → CTeens. PENDIENTE de Josué: tiene un líder ligado.
--    Opción A (el líder de Jóvenes 20+ pasa a ser líder de CTeens):
--      UPDATE ministerios SET nombre = 'Staff de CTeens' WHERE id = 41 AND campus = 'ags';
--    Opción B (CTeens nuevo; Jóvenes 20+ se borra y su líder se queda sin ministerio):
--      INSERT INTO ministerios (nombre, campus) VALUES ('Staff de CTeens', 'ags');
--      DELETE FROM ministerios WHERE id = 41 AND campus = 'ags';

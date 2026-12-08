import express from 'express';
import pool from '../config/db.js';
import { detectFieldType, validateFormPayload } from '../utils/forms.js';

const router = express.Router();

// ---------- Helpers d'écriture (utilisés dans une transaction) ----------

async function insertSection(conn, formId, section, position) {
  const [result] = await conn.query(
    'INSERT INTO sections (form_id, section_id, title, position) VALUES (?, ?, ?, ?)',
    [formId, String(section.id ?? `section-${Date.now()}-${position}`), section.title || `Section ${position + 1}`, position]
  );
  return result.insertId;
}

function fieldRow(field) {
  return {
    fieldId: field.id,
    label: String(field.label).trim(),
    type: detectFieldType(field.id, field.type),
    required: Boolean(field.required),
    showOtherOption: Boolean(field.showOtherOption),
  };
}

async function insertField(conn, sectionDbId, field, position) {
  const f = fieldRow(field);
  const [result] = await conn.query(
    `INSERT INTO fields (section_id, field_id, label, type, required, showOtherOption, position)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [sectionDbId, f.fieldId, f.label, f.type, f.required, f.showOtherOption, position]
  );
  return result.insertId;
}

async function updateField(conn, fieldDbId, sectionDbId, field, position) {
  const f = fieldRow(field);
  await conn.query(
    `UPDATE fields SET section_id = ?, field_id = ?, label = ?, type = ?, required = ?, showOtherOption = ?, position = ?
     WHERE id = ?`,
    [sectionDbId, f.fieldId, f.label, f.type, f.required, f.showOtherOption, position, fieldDbId]
  );
  // Les options sont recréées ; conditional_inputs part en cascade avec conditional_options.
  await conn.query('DELETE FROM field_options WHERE field_id = ?', [fieldDbId]);
  await conn.query('DELETE FROM conditional_options WHERE field_id = ?', [fieldDbId]);
}

async function insertFieldChildren(conn, fieldDbId, field) {
  for (const option of field.options ?? []) {
    await conn.query('INSERT INTO field_options (field_id, option_text) VALUES (?, ?)', [fieldDbId, option]);
  }
  for (const cond of field.conditionalOptions ?? []) {
    const [condResult] = await conn.query(
      'INSERT INTO conditional_options (field_id, option_text, radio_question, radio_options) VALUES (?, ?, ?, ?)',
      [
        fieldDbId,
        cond.option ?? '',
        cond.radioQuestion || null,
        cond.radioOptions?.length ? JSON.stringify(cond.radioOptions) : null,
      ]
    );
    for (const input of cond.inputs ?? []) {
      await conn.query(
        'INSERT INTO conditional_inputs (conditional_option_id, label) VALUES (?, ?)',
        [condResult.insertId, input.label ?? '']
      );
    }
  }
}

async function withTransaction(work) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// ---------- Routes ----------

router.get('/', async (req, res) => {
  try {
    const [forms] = await pool.query(`
      SELECT f.id, f.title, f.description, f.createdAt,
        COUNT(r.id) AS responseCount,
        MAX(r.submitted_at) AS lastResponse
      FROM forms f
      LEFT JOIN form_responses r ON r.form_id = f.id
      GROUP BY f.id
      ORDER BY f.createdAt DESC
    `);
    res.json(forms);
  } catch (err) {
    console.error('Error listing forms:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/', async (req, res) => {
  const errors = validateFormPayload(req.body);
  if (errors.length) return res.status(400).json({ message: errors[0], errors });

  const { title, description, sections } = req.body;
  const createdBy = req.user?.fullName || req.user?.role || 'superadmin';

  try {
    const formId = await withTransaction(async (conn) => {
      const [formResult] = await conn.query(
        'INSERT INTO forms (title, description, createdBy) VALUES (?, ?, ?)',
        [title.trim(), description ?? '', createdBy]
      );
      const id = formResult.insertId;

      for (const [si, section] of sections.entries()) {
        const sectionDbId = await insertSection(conn, id, section, si);
        for (const [fi, field] of section.fields.entries()) {
          const fieldDbId = await insertField(conn, sectionDbId, field, fi);
          await insertFieldChildren(conn, fieldDbId, field);
        }
      }
      return id;
    });

    res.status(201).json({ message: 'Form created', id: formId });
  } catch (err) {
    console.error('Error creating form:', err);
    res.status(500).json({ message: 'Failed to create form' });
  }
});

router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const [[form]] = await pool.query('SELECT * FROM forms WHERE id = ?', [id]);
    if (!form) return res.status(404).json({ message: 'Form not found' });

    const [sections] = await pool.query(
      'SELECT * FROM sections WHERE form_id = ? ORDER BY position, id',
      [id]
    );

    for (const section of sections) {
      const [fields] = await pool.query(
        'SELECT * FROM fields WHERE section_id = ? ORDER BY position, id',
        [section.id]
      );

      for (const field of fields) {
        field.type = detectFieldType(field.field_id, field.type);
        field.required = Boolean(field.required);
        field.showOtherOption = Boolean(field.showOtherOption);

        const [options] = await pool.query(
          'SELECT option_text FROM field_options WHERE field_id = ? ORDER BY id',
          [field.id]
        );
        field.options = options.map((o) => o.option_text);

        const [conds] = await pool.query(
          'SELECT id, option_text, radio_question, radio_options FROM conditional_options WHERE field_id = ? ORDER BY id',
          [field.id]
        );
        field.conditionalOptions = [];
        for (const cond of conds) {
          const [inputs] = await pool.query(
            'SELECT label FROM conditional_inputs WHERE conditional_option_id = ? ORDER BY id',
            [cond.id]
          );
          let radioOptions = [];
          try {
            radioOptions = cond.radio_options ? JSON.parse(cond.radio_options) : [];
          } catch {
            radioOptions = [];
          }
          field.conditionalOptions.push({
            option: cond.option_text,
            inputs,
            radioQuestion: cond.radio_question,
            radioOptions,
          });
        }
      }
      section.fields = fields;
    }

    form.sections = sections;
    res.json(form);
  } catch (err) {
    console.error('Error fetching form:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Mise à jour : les sections et champs existants gardent leur id (dbId), pour que
// les réponses déjà enregistrées (indexées par id de champ) restent liées.
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const errors = validateFormPayload(req.body);
  if (errors.length) return res.status(400).json({ message: errors[0], errors });

  const { title, description, sections } = req.body;

  try {
    const found = await withTransaction(async (conn) => {
      const [[form]] = await conn.query('SELECT id FROM forms WHERE id = ? FOR UPDATE', [id]);
      if (!form) return false;

      await conn.query('UPDATE forms SET title = ?, description = ? WHERE id = ?', [
        title.trim(),
        description ?? '',
        id,
      ]);

      const [oldSections] = await conn.query('SELECT id FROM sections WHERE form_id = ?', [id]);
      const [oldFields] = await conn.query(
        'SELECT f.id FROM fields f JOIN sections s ON f.section_id = s.id WHERE s.form_id = ?',
        [id]
      );
      const oldSectionIds = new Set(oldSections.map((s) => s.id));
      const oldFieldIds = new Set(oldFields.map((f) => f.id));
      const keptSections = new Set();
      const keptFields = new Set();

      for (const [si, section] of sections.entries()) {
        const sectionDbId = Number(section.dbId);
        let sid;
        if (oldSectionIds.has(sectionDbId)) {
          await conn.query('UPDATE sections SET section_id = ?, title = ?, position = ? WHERE id = ?', [
            String(section.id ?? sectionDbId),
            section.title || `Section ${si + 1}`,
            si,
            sectionDbId,
          ]);
          sid = sectionDbId;
        } else {
          sid = await insertSection(conn, id, section, si);
        }
        keptSections.add(sid);

        for (const [fi, field] of section.fields.entries()) {
          const fieldDbId = Number(field.dbId);
          let fid;
          if (oldFieldIds.has(fieldDbId) && !keptFields.has(fieldDbId)) {
            await updateField(conn, fieldDbId, sid, field, fi);
            fid = fieldDbId;
          } else {
            fid = await insertField(conn, sid, field, fi);
          }
          await insertFieldChildren(conn, fid, field);
          keptFields.add(fid);
        }
      }

      const removedFields = [...oldFieldIds].filter((fid) => !keptFields.has(fid));
      if (removedFields.length) await conn.query('DELETE FROM fields WHERE id IN (?)', [removedFields]);
      const removedSections = [...oldSectionIds].filter((sid) => !keptSections.has(sid));
      if (removedSections.length) await conn.query('DELETE FROM sections WHERE id IN (?)', [removedSections]);

      return true;
    });

    if (!found) return res.status(404).json({ message: 'Form not found' });
    res.json({ message: 'Form updated', id: Number(id) });
  } catch (err) {
    console.error('Error updating form:', err);
    res.status(500).json({ message: 'Failed to update form' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    // form_responses n'a pas de clé étrangère vers forms : on supprime les soumissions
    // dans la même transaction pour ne pas laisser de réponses orphelines.
    const [result] = await withTransaction(async (conn) => {
      await conn.query('DELETE FROM form_responses WHERE form_id = ?', [req.params.id]);
      return conn.query('DELETE FROM forms WHERE id = ?', [req.params.id]);
    });
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Form not found' });
    res.json({ message: 'Form deleted' });
  } catch (err) {
    console.error('Error deleting form:', err);
    res.status(500).json({ message: 'Failed to delete form' });
  }
});

export default router;

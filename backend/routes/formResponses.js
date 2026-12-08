import express from 'express';
import pool from '../config/db.js';
import { requireRole } from '../middleware/auth.js';
import { withFormattedAnswers } from '../services/responses.js';

const router = express.Router();

export const STATUSES = ['pending', 'approved', 'rejected', 'needs_correction'];

const toId = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

// Colonnes communes aux listes. LEFT JOIN : une réponse dont le client a disparu reste visible.
const LIST_SELECT = `
  SELECT fr.id, fr.form_id AS formId, f.title AS formTitle,
         fr.client_id AS clientId, c.companyName AS clientName,
         fr.status, fr.submitted_at AS submittedAt`;
const LIST_FROM = `
  FROM form_responses fr
  JOIN forms f ON fr.form_id = f.id
  LEFT JOIN clients c ON fr.client_id = c.id`;

// POST /api/form-responses — enregistre une soumission
router.post('/', async (req, res) => {
  const formId = toId(req.body?.formId);
  const clientId = toId(req.body?.clientId);
  let answers = req.body?.answers;
  if (typeof answers === 'string') {
    try { answers = JSON.parse(answers); } catch { answers = null; }
  }
  if (!formId) return res.status(400).json({ message: 'formId is required' });
  if (!clientId) return res.status(400).json({ message: 'clientId is required' });
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
    return res.status(400).json({ message: 'Invalid answers format' });
  }

  try {
    const [[form]] = await pool.query('SELECT id FROM forms WHERE id = ?', [formId]);
    if (!form) return res.status(404).json({ message: 'Form not found' });
    const [[client]] = await pool.query('SELECT id FROM clients WHERE id = ?', [clientId]);
    if (!client) return res.status(404).json({ message: 'Client not found' });

    const [result] = await pool.query(
      'INSERT INTO form_responses (form_id, client_id, answers) VALUES (?, ?, ?)',
      [formId, clientId, JSON.stringify(answers)]
    );
    res.status(201).json({ message: 'Form response saved', responseId: result.insertId });
  } catch (error) {
    console.error('Error saving form response:', error);
    res.status(500).json({ message: 'Failed to save form response' });
  }
});

// GET /api/form-responses — liste légère (sans les réponses) pour le tableau des soumissions
router.get('/', async (_req, res) => {
  try {
    const [rows] = await pool.query(`${LIST_SELECT} ${LIST_FROM} ORDER BY fr.submitted_at DESC, fr.id DESC`);
    res.json(rows);
  } catch (err) {
    console.error('Error fetching form responses:', err);
    res.status(500).json({ message: 'Error fetching form responses' });
  }
});

// GET /api/form-responses/form/:formId — réponses d'un formulaire, mises en forme (blocks)
router.get('/form/:formId', async (req, res) => {
  const formId = toId(req.params.formId);
  if (!formId) return res.status(400).json({ message: 'Invalid form id' });
  try {
    const [rows] = await pool.query(
      `${LIST_SELECT}, fr.answers ${LIST_FROM} WHERE fr.form_id = ? ORDER BY fr.submitted_at DESC, fr.id DESC`,
      [formId]
    );
    res.json(await withFormattedAnswers(rows));
  } catch (err) {
    console.error('Error fetching form responses:', err);
    res.status(500).json({ message: 'Error fetching form responses' });
  }
});

// PUT /api/form-responses/:id/status — revue (assistance / super-admin)
router.put('/:id/status', requireRole('superadmin', 'assistance'), async (req, res) => {
  const id = toId(req.params.id);
  const { status } = req.body ?? {};
  if (!id) return res.status(400).json({ message: 'Invalid response id' });
  if (!STATUSES.includes(status)) {
    return res.status(400).json({ message: `status must be one of: ${STATUSES.join(', ')}` });
  }

  try {
    const [[current]] = await pool.query('SELECT status FROM form_responses WHERE id = ?', [id]);
    if (!current) return res.status(404).json({ message: 'Response not found' });
    if (current.status === 'approved') {
      return res.status(409).json({ message: 'Cannot modify status after approval' });
    }
    await pool.query('UPDATE form_responses SET status = ? WHERE id = ?', [status, id]);
    res.json({ message: 'Status updated', status });
  } catch (err) {
    console.error('Error updating status:', err);
    res.status(500).json({ message: 'Failed to update status' });
  }
});

export default router;

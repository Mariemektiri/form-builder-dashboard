import express from 'express';
import pool from '../config/db.js';
import { requireRole } from '../middleware/auth.js';
import { withFormattedAnswers } from '../services/responses.js';

const router = express.Router();
// GET /api/clients/:clientId/responses — soumissions d'un client, mises en forme (blocks)
router.get('/:clientId/responses', async (req, res) => {
  const clientId = Number(req.params.clientId);
  if (!Number.isInteger(clientId) || clientId <= 0) return res.status(400).json({ message: 'Invalid client id' });
  try {
    const [[client]] = await pool.query('SELECT id, companyName, contactPerson, email, phone FROM clients WHERE id = ?', [clientId]);
    if (!client) return res.status(404).json({ message: 'Client not found' });
    const [rows] = await pool.query(
      `SELECT fr.id, fr.form_id AS formId, f.title AS formTitle, fr.status,
              fr.submitted_at AS submittedAt, fr.answers
       FROM form_responses fr JOIN forms f ON fr.form_id = f.id
       WHERE fr.client_id = ?
       ORDER BY fr.submitted_at DESC, fr.id DESC`,
      [clientId]
    );
    res.json({ client, responses: await withFormattedAnswers(rows) });
  } catch (err) {
    console.error('Error fetching client responses:', err);
    res.status(500).json({ message: 'Error fetching client responses' });
  }
});

// GET /api/clients/summary
router.get('/summary', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        c.id,
        c.companyName,
        c.contactPerson,
        c.email,
        c.phone,
        MAX(f.submitted_at) AS lastSubmission,
        CAST(COALESCE(SUM(f.status = 'pending'), 0) AS UNSIGNED) AS pendingCount,
        CAST(COALESCE(SUM(f.status = 'approved'), 0) AS UNSIGNED) AS approvedCount,
        CAST(COALESCE(SUM(f.status = 'rejected'), 0) AS UNSIGNED) AS rejectedCount,
        CAST(COALESCE(SUM(f.status = 'needs_correction'), 0) AS UNSIGNED) AS needsCorrectionCount
      FROM clients c
      LEFT JOIN form_responses f ON c.id = f.client_id
      GROUP BY c.id
      ORDER BY c.companyName
    `);

    // Wrap each row in a `client` object to match frontend type
    const summary = rows.map((row) => ({
      client: {
        id: row.id,
        companyName: row.companyName,
        contactPerson: row.contactPerson,
        email: row.email,
        phone: row.phone,
      },
      lastSubmission: row.lastSubmission,
      pendingCount: Number(row.pendingCount),
      approvedCount: Number(row.approvedCount),
      rejectedCount: Number(row.rejectedCount),
      needsCorrectionCount: Number(row.needsCorrectionCount),
    }));

    res.json(summary);
  } catch (error) {
    console.error('Error fetching client summary:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM clients ORDER BY companyName, id');
    res.json(rows);
  } catch (error) {
    console.error('Error fetching clients:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get single client by id
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const [clients] = await pool.query('SELECT * FROM clients WHERE id = ?', [id]);
    if (clients.length === 0) {
      return res.status(404).json({ error: 'Client not found' });
    }
    res.json(clients[0]);
  } catch (error) {
    console.error('Error fetching client:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/', async (req, res) => {
  if (!String(req.body?.companyName ?? '').trim()) {
    return res.status(400).json({ message: 'Company name is required' });
  }
  // Champs vides -> NULL (une date vide '' est refusée par MySQL).
  for (const [key, value] of Object.entries(req.body)) {
    if (typeof value === 'string' && !value.trim()) req.body[key] = null;
  }
  try {
    const {
      companyName,
      legalForm,
      registrationNumber,
      vatNumber,
      industry,
      foundingDate,
      address,
      city,
      postalCode,
      country,
      phone,
      email,
      website,
      description,
      employees,
      revenue,
      ceoName,
      contactPerson
    } = req.body;

    // Insert query with all columns
    const [result] = await pool.query(
      `INSERT INTO clients (
        companyName, legalForm, registrationNumber, vatNumber, industry,
        foundingDate, address, city, postalCode, country, phone, email,
        website, description, employees, revenue, ceoName, contactPerson
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        companyName,
        legalForm,
        registrationNumber,
        vatNumber,
        industry,
        foundingDate,
        address,
        city,
        postalCode,
        country,
        phone,
        email,
        website,
        description,
        employees,
        revenue,
        ceoName,
        contactPerson
      ]
    );

    res.status(201).json({
      message: 'Client added successfully',
      clientId: result.insertId
    });
  } catch (error) {
    console.error('Error saving client:', error);
    res.status(500).json({ error: 'Failed to save client' });
  }
});

// Update client (only essential fields)
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { companyName, email, phone, industry, city } = req.body;
  if (!String(companyName ?? '').trim()) {
    return res.status(400).json({ message: 'Company name is required' });
  }

  try {
    const [result] = await pool.query(
      `UPDATE clients SET
        companyName = ?,
        email = ?,
        phone = ?,
        industry = ?,
        city = ?
      WHERE id = ?`,
      [companyName, email, phone, industry, city, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Client not found' });
    }

    res.json({ message: 'Client updated successfully' });
  } catch (error) {
    console.error('Error updating client:', error);
    res.status(500).json({ error: 'Failed to update client' });
  }
});

// Suppression : refusée si le client a des soumissions (clé étrangère form_responses.client_id).
router.delete('/:id', requireRole('superadmin', 'commercial'), async (req, res) => {
  const { id } = req.params;
  try {
    const [[{ count }]] = await pool.query('SELECT COUNT(*) AS count FROM form_responses WHERE client_id = ?', [id]);
    if (Number(count) > 0) {
      return res.status(409).json({
        message: `This client has ${count} submission(s) and cannot be deleted.`,
      });
    }
    const [result] = await pool.query('DELETE FROM clients WHERE id = ?', [id]);
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Client not found' });
    res.json({ message: 'Client deleted' });
  } catch (error) {
    console.error('Error deleting client:', error);
    res.status(500).json({ message: 'Failed to delete client' });
  }
});


export default router;

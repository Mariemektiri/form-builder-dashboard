import express from 'express';
import pool from '../config/db.js';
import { fillDailySeries, normalizeStatusCounts } from '../utils/analytics.js';

const router = express.Router();

const MAX_DAYS = 365;

// GET /api/analytics/overview?days=30
router.get('/overview', async (req, res) => {
  const days = Math.min(Math.max(Number.parseInt(req.query.days, 10) || 30, 7), MAX_DAYS);

  try {
    const [[totals]] = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM forms) AS forms,
        (SELECT COUNT(*) FROM form_responses) AS responses,
        (SELECT COUNT(*) FROM clients) AS clients,
        (SELECT COUNT(*) FROM form_responses WHERE status = 'pending' OR status IS NULL) AS pending,
        DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS today
    `);

    const [statusRows] = await pool.query(
      'SELECT status, COUNT(*) AS count FROM form_responses GROUP BY status'
    );

    const [dailyRows] = await pool.query(
      `SELECT DATE_FORMAT(submitted_at, '%Y-%m-%d') AS day, COUNT(*) AS count
       FROM form_responses
       WHERE submitted_at >= CURDATE() - INTERVAL ? DAY
       GROUP BY day`,
      [days - 1]
    );

    const [topForms] = await pool.query(`
      SELECT f.id, f.title AS label, COUNT(r.id) AS count
      FROM forms f
      LEFT JOIN form_responses r ON r.form_id = f.id
      GROUP BY f.id, f.title
      ORDER BY count DESC, f.title
      LIMIT 5
    `);

    const [topClients] = await pool.query(`
      SELECT c.id, c.companyName AS label, COUNT(r.id) AS count
      FROM clients c
      JOIN form_responses r ON r.client_id = c.id
      GROUP BY c.id, c.companyName
      ORDER BY count DESC, c.companyName
      LIMIT 5
    `);

    const toNumber = (rows) => rows.map((r) => ({ ...r, count: Number(r.count) }));

    res.json({
      totals: {
        forms: Number(totals.forms),
        responses: Number(totals.responses),
        clients: Number(totals.clients),
        pending: Number(totals.pending),
      },
      byStatus: normalizeStatusCounts(statusRows),
      daily: fillDailySeries(dailyRows, totals.today, days),
      topForms: toNumber(topForms),
      topClients: toNumber(topClients),
    });
  } catch (error) {
    console.error('Error building analytics overview:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;

import express from 'express';
import bcrypt from 'bcrypt';
import pool from '../config/db.js';

const router = express.Router();
const saltRounds = 10;



router.post('/', async (req, res) => {
  const { fullName, email, password } = req.body;
  if (!fullName || !email || !password) {
    return res.status(400).json({ message: 'Full name, email and password are required' });
  }

  try {
    const [existing] = await pool.query('SELECT id FROM users WHERE role = "superadmin" LIMIT 1');
    if (existing.length > 0) {
      return res.status(409).json({ message: 'A superadmin already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, saltRounds);
    await pool.query(
      'INSERT INTO users (fullName, email, password, role, isProtected) VALUES (?, ?, ?, "superadmin", true)',
      [fullName, email, hashedPassword]
    );

    global.setupMode = false;
    res.json({ message: 'Superadmin created successfully' });
  } catch (err) {
    console.error('Setup error:', err);
    res.status(500).json({ message: 'Server error during setup' });
  }
});

export default router;

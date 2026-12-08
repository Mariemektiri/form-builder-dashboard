import express from 'express';
import pool from '../config/db.js';
import bcrypt from 'bcrypt';

const router = express.Router();
const saltRounds = 10;

export async function ensureSuperAdminExists() {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM users WHERE role = ? LIMIT 1',
      ['superadmin']
    );

    if (rows.length === 0) {
      console.log('🛑 No superadmin found. Enabling first-time setup.');
      global.setupMode = true;
    } else {
      console.log('✅ Superadmin exists. Setup mode disabled.');
      global.setupMode = false;
    }
  } catch (error) {
    console.error('Error checking superadmin:', error);
    global.setupMode = true;
  }
}


const ROLES = ['superadmin', 'commercial', 'assistance'];
const MIN_PASSWORD = 8;

function checkUser(body, { creating }) {
  const { fullName, email, password, role } = body ?? {};
  if (!String(fullName ?? '').trim()) return 'Full name is required';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email ?? ''))) return 'A valid email is required';
  if (creating && !password) return 'Password is required';
  if (password && String(password).length < MIN_PASSWORD) return `Password must be at least ${MIN_PASSWORD} characters`;
  if (role !== undefined && !ROLES.includes(role)) return 'Unknown role';
  return null;
}

async function emailTaken(email, exceptId = null) {
  const [rows] = await pool.query('SELECT id FROM users WHERE email = ? AND id <> ?', [email, exceptId ?? 0]);
  return rows.length > 0;
}

router.get('/', async (req, res) => {
  try {
    const [users] = await pool.query('SELECT id, fullName, email, role, isProtected FROM users ORDER BY fullName');
    res.json(users.map((u) => ({ ...u, isProtected: Boolean(u.isProtected) })));
  } catch (err) {
    console.error('Error listing users:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/', async (req, res) => {
  const error = checkUser(req.body, { creating: true });
  if (error) return res.status(400).json({ message: error });
  const { fullName, email, password, role = 'commercial' } = req.body;
  try {
    if (await emailTaken(email)) return res.status(409).json({ message: 'This email is already used' });
    const hashedPassword = await bcrypt.hash(password, saltRounds);
    const [result] = await pool.query(
      'INSERT INTO users (fullName, email, password, role) VALUES (?, ?, ?, ?)',
      [fullName.trim(), email, hashedPassword, role]
    );
    res.status(201).json({ message: 'User created', id: result.insertId });
  } catch (err) {
    console.error('Error creating user:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Mot de passe vide = inchangé (auparavant un mot de passe vide écrasait le hash).
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const error = checkUser(req.body, { creating: false });
  if (error) return res.status(400).json({ message: error });
  const { fullName, email, password, role } = req.body;

  try {
    const [[user]] = await pool.query('SELECT isProtected FROM users WHERE id = ?', [id]);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (await emailTaken(email, id)) return res.status(409).json({ message: 'This email is already used' });

    // Le super-admin protégé garde son nom et son rôle.
    const sets = user.isProtected ? ['email = ?'] : ['fullName = ?', 'email = ?', 'role = ?'];
    const values = user.isProtected ? [email] : [fullName.trim(), email, role ?? 'commercial'];
    if (password) {
      sets.push('password = ?');
      values.push(await bcrypt.hash(password, saltRounds));
    }
    await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, [...values, id]);
    res.json({ message: 'User updated' });
  } catch (err) {
    console.error('Error updating user:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const [[user]] = await pool.query('SELECT isProtected FROM users WHERE id = ?', [id]);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.isProtected) return res.status(403).json({ message: 'The main super admin cannot be deleted' });
    if (Number(id) === Number(req.user?.id)) return res.status(400).json({ message: 'You cannot delete your own account' });
    await pool.query('DELETE FROM users WHERE id = ?', [id]);
    res.json({ message: 'User deleted' });
  } catch (err) {
    console.error('Error deleting user:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;

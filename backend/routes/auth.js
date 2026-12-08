import express from 'express';
import pool from '../config/db.js';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { sendOtpEmail } from '../utils/mailer.js';
import { createOtpStore } from '../utils/otp.js';
import { JWT_SECRET } from '../config/jwt.js';

const router = express.Router();
const otpStore = createOtpStore();

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const [users] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length === 0) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const user = users[0];
    const valid = await bcrypt.compare(password, user.password);

    if (!valid) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    
    const otp = otpStore.issue(email);
    await sendOtpEmail(email, otp);

    res.status(200).json({
  status: 'otp_required',
  message: 'OTP sent to email',
  email, 
});

  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});
router.post('/verify-otp', async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!otpStore.verify(email, otp)) {
      return res.status(400).json({ message: 'Invalid or expired OTP' });
    }

    
    const [users] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    const user = users[0];

    const token = jwt.sign(
      { id: user.id, role: user.role, fullName: user.fullName },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    res.json({ token, role: user.role, fullName: user.fullName });
  } catch (err) {
    console.error('OTP verification error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});


export default router;

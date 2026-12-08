import express from 'express';
import cors from 'cors';
import pool from './config/db.js';

import usersRouter, { ensureSuperAdminExists } from './routes/users.js';
import authRouter from './routes/auth.js';
import formRoutes from './routes/forms.js'; 
import dotenv from 'dotenv';
import setupRouter from './routes/setup.js'; 
import settingsRouter from './routes/settings.js';
import formResponsesRouter from './routes/formResponses.js';
import reportRouter from './routes/reports.js';
import clientsRouter from './routes/clients.js';
import path from 'path';
import supportRoutes from './routes/support.js';
import analyticsRouter from './routes/analytics.js';
import { ensureSchema } from './config/migrate.js';
import { authenticateToken, requireRole, protectWrites, restrictWrites } from './middleware/auth.js';

const app = express();
dotenv.config();
app.use(cors({ exposedHeaders: ['Content-Disposition'] }));
app.use(express.json());
app.use(express.static(path.join(process.cwd(), 'public')));



try {
  await ensureSchema(pool);
} catch (err) {
  console.error('Schema check failed:', err.message);
}
await ensureSuperAdminExists();


// ✅ Check if superadmin exists (for frontend to know whether to redirect)
app.get('/check-superadmin', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM users WHERE role = "superadmin" LIMIT 1');
    const exists = rows.length > 0;
    res.json({ exists });
  } catch (err) {
    console.error('Error checking superadmin:', err);
    res.status(500).json({ exists: false });
  }
});
 



if (global.setupMode) {
  app.use('/setup', setupRouter);
} else {
  app.use('/auth', authRouter);
}

// Routes publiques : connexion, OTP, formulaire de support
app.use('/api/auth', authRouter);
app.use(supportRoutes);

// Paramètres : lecture publique (logo/pied de page), modification super-admin et assistance
app.use('/api/settings', protectWrites('superadmin', 'assistance'), settingsRouter);

// Routes protégées : JWT obligatoire
app.use('/api/users', authenticateToken, requireRole('superadmin'), usersRouter);
app.use('/api/forms', authenticateToken, restrictWrites('superadmin'), formRoutes);
app.use('/api/clients', authenticateToken, clientsRouter);
app.use('/api/form-responses', authenticateToken, formResponsesRouter);
app.use('/api/reports', authenticateToken, reportRouter);
app.use('/api/analytics', authenticateToken, analyticsRouter);


const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`🚀 Server listening on port ${PORT}`);
});

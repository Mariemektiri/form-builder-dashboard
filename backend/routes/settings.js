import express from 'express';
import multer from 'multer';
import pool from '../config/db.js';

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'public/uploads');
  },
  filename: (req, file, cb) => {
    // Extension déduite du type MIME validé, jamais du nom envoyé par le client.
    cb(null, `logo_${Date.now()}${LOGO_TYPES[file.mimetype]}`);
  }
});

// Images matricielles uniquement : pas de SVG ni de HTML, qui pourraient contenir du script.
const LOGO_TYPES = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif' };
const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (LOGO_TYPES[file.mimetype]) cb(null, true);
    else cb(new Error('Logo must be a PNG, JPEG, WebP or GIF image'));
  },
});

// Erreurs d'upload renvoyées en JSON (400) au lieu de la page d'erreur HTML.
const uploadLogo = (req, res, next) =>
  upload.fields([{ name: 'logo', maxCount: 1 }])(req, res, (err) => {
    if (!err) return next();
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'Logo must be 2 MB or smaller' : err.message;
    res.status(400).json({ message });
  });

// GET route unchanged
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM settings LIMIT 1');
    if (rows.length === 0) {
      return res.json({
        siteName: 'EZZA',
        footerText: '© 2025 Tous droits réservés.',
        contactEmail: '',
        phone: '',
        address: '',
        socialLinks: { facebook: '', instagram: '', twitter: '', linkedin: '' }
      });
    }
    const data = rows[0];
    res.json({
      siteName: data.siteName,
      footerText: data.footerText,
      contactEmail: data.contactEmail,
      phone: data.phone,
      address: data.address,
      logoUrl: data.logoUrl,
      socialLinks: {
        facebook: data.facebook,
        instagram: data.instagram,
        twitter: data.twitter,
        linkedin: data.linkedin
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error fetching settings' });
  }
});

// POST route with upload.fields and logging
router.post('/', uploadLogo, async (req, res) => {
  try {

    const [rows] = await pool.query('SELECT * FROM settings LIMIT 1');
    const existing = rows.length ? rows[0] : null;

    // Champ absent → on garde l'ancienne valeur ; champ envoyé vide → on l'efface (NULL).
    // Seul le nom du site ne peut pas être vidé.
    const pick = (key) => {
      const v = req.body[key];
      if (v === undefined) return existing ? existing[key] : null;
      const trimmed = String(v).trim();
      return trimmed === '' ? null : trimmed;
    };

    const siteName = pick('siteName') || existing?.siteName || 'EZZA';
    const footerText = pick('footerText');
    const contactEmail = pick('contactEmail');
    const phone = pick('phone');
    const address = pick('address');
    const facebook = pick('facebook');
    const instagram = pick('instagram');
    const twitter = pick('twitter');
    const linkedin = pick('linkedin');


    let logoUrl = existing ? existing.logoUrl : null;
    if (req.files && req.files.logo && req.files.logo.length > 0) {
      logoUrl = `/uploads/${req.files.logo[0].filename}`;
    }

    if (existing) {
      // Update the existing settings row
      await pool.query(`
        UPDATE settings SET
          siteName = ?,
          footerText = ?,
          contactEmail = ?,
          phone = ?,
          address = ?,
          logoUrl = ?,
          facebook = ?,
          instagram = ?,
          twitter = ?,
          linkedin = ?
        WHERE id = ?
      `, [siteName, footerText, contactEmail, phone, address, logoUrl, facebook, instagram, twitter, linkedin, existing.id]);
    } else {
      // Insert new row if none exists
      await pool.query(`
        INSERT INTO settings
          (siteName, footerText, contactEmail, phone, address, logoUrl, facebook, instagram, twitter, linkedin)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [siteName, footerText, contactEmail, phone, address, logoUrl, facebook, instagram, twitter, linkedin]);
    }

    const [updatedRows] = await pool.query('SELECT * FROM settings LIMIT 1');
    res.json(updatedRows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error saving settings' });
  }
});

export default router;

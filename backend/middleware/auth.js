import jwt from 'jsonwebtoken';

import { JWT_SECRET } from '../config/jwt.js';

// Vérifie le JWT envoyé dans l'en-tête "Authorization: Bearer <token>".
// 401 = pas authentifié (token absent, invalide ou expiré).
export function authenticateToken(req, res, next) {
  const token = req.headers['authorization']?.split(' ')[1];

  if (!token) return res.status(401).json({ message: 'Token required' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(401).json({ message: 'Invalid or expired token' });
    req.user = user;
    next();
  });
}

// À placer après authenticateToken. 403 = authentifié mais rôle non autorisé.
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    next();
  };
}

// Lecture (GET) publique, écriture réservée aux rôles donnés.
export function protectWrites(...roles) {
  const checkRole = requireRole(...roles);
  return (req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD') return next();
    authenticateToken(req, res, () => checkRole(req, res, next));
  };
}

// Lecture pour tout utilisateur connecté, écriture réservée aux rôles donnés.
// À placer après authenticateToken.
export function restrictWrites(...roles) {
  const checkRole = requireRole(...roles);
  return (req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD') return next();
    checkRole(req, res, next);
  };
}

import 'dotenv/config';

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET manquant : définissez-le dans backend/.env (voir .env.example)');
}

export const JWT_SECRET = process.env.JWT_SECRET;

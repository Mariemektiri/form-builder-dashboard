# Form Builder Dashboard

Application web de création de formulaires dynamiques avec tableau de bord multi-rôles, réalisée pendant mon stage chez EZZA Group (juillet–août 2025), avec quelques contributions d'un collègue.

Un super-administrateur construit des formulaires par glisser-déposer (sections, champs, options, logique conditionnelle), les utilisateurs les remplissent, et les réponses sont consultables et exportables en PDF.

## Après le stage

Le projet a été livré à EZZA Group à la fin du stage. Ce dépôt est ma copie personnelle : en décembre 2026, je l'ai repris pour sécuriser l'API, ajouter Docker Compose, des tests backend et une CI GitHub Actions, et refaire l'export PDF et l'interface.

## Fonctionnalités

- Éditeur de formulaires (sections, champs, options, champs conditionnels) avec glisser-déposer
- Authentification en deux étapes : mot de passe puis code OTP envoyé par e-mail, session JWT
- Gestion des utilisateurs et des rôles (super-admin, etc.)
- Gestion des clients et des réponses aux formulaires
- Génération de rapports PDF
- Tableau de bord analytique : indicateurs clés, soumissions par jour (7/30/90 jours), répartition par statut, formulaires et clients les plus actifs
- Personnalisation (logo, paramètres) et formulaire de support par e-mail
- Assistant de première configuration (création du super-admin)

## Captures d'écran

> Données de démonstration fictives.

### Éditeur de formulaires (glisser-déposer)

![Éditeur de formulaires](docs/screenshots/form-builder.png)

### Tableau de bord analytique

![Tableau de bord analytique](docs/screenshots/analytics.png)

### Bibliothèque de formulaires et remplissage

| Formulaires (super-admin) | Remplissage pour un client (commercial) |
| --- | --- |
| ![Bibliothèque de formulaires](docs/screenshots/forms-library.png) | ![Remplissage d'un formulaire](docs/screenshots/fill-form.png) |

### Soumissions et revue

| Toutes les soumissions | Détail et changement de statut (assistance) |
| --- | --- |
| ![Liste des soumissions](docs/screenshots/responses.png) | ![Détail d'une soumission](docs/screenshots/response-detail.png) |

### Export PDF

<img src="docs/screenshots/pdf-export.png" alt="Bon de commande exporté en PDF" width="600">

### Clients, utilisateurs et connexion

| Clients | Utilisateurs et rôles |
| --- | --- |
| ![Clients](docs/screenshots/clients.png) | ![Gestion des utilisateurs](docs/screenshots/users.png) |

| Connexion (mot de passe puis code OTP) |
| --- |
| ![Connexion](docs/screenshots/login.png) |

## Stack technique

| Couche | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS, @hello-pangea/dnd, jsPDF, Recharts |
| Backend | Node.js, Express 5, JWT, bcrypt, Multer, Nodemailer, PDFKit |
| Base de données | MySQL 8 (10 tables, schéma dans `backend/database/schema.sql`) |
| DevOps | Docker, Docker Compose, GitHub Actions |

## Démarrage rapide (Docker)

```bash
cp backend/.env.example backend/.env   # puis renseigner JWT_SECRET, EMAIL_USER, EMAIL_PASS, DB_PASSWORD
docker compose up --build              # MySQL + API sur http://localhost:3001
npm install && npm run dev             # frontend sur http://localhost:3000
```

## Démarrage manuel

1. Créer la base MySQL et importer `backend/database/schema.sql`.
2. `cd backend && cp .env.example .env`, renseigner les variables, puis `npm install && npm start`.
3. À la racine : `npm install && npm run dev`.

## Sécurité

- Aucun secret dans le dépôt : configuration par variables d'environnement (`backend/.env.example`).
- Le serveur refuse de démarrer sans `JWT_SECRET`.
- Toutes les routes `/api/*` exigent un JWT valide (401 sinon), sauf la connexion, la vérification OTP, le formulaire de support et la lecture des paramètres.
- Contrôle des rôles (403 sinon) : gestion des utilisateurs et création/modification/suppression de formulaires réservées au super-admin ; modification des paramètres réservée au super-admin et à l'assistance.
- Côté frontend, `src/lib/api.ts` ajoute le token à chaque requête et renvoie vers `/login` quand la session expire. L'URL de l'API se configure avec `NEXT_PUBLIC_API_URL` (voir `.env.example`).
- Codes OTP générés avec `crypto.randomInt`, stockés hachés (SHA-256), expiration de 5 minutes, usage unique et 5 tentatives maximum.

## Tests et CI

```bash
cd backend && npm test
```

Le pipeline GitHub Actions exécute les tests backend à chaque push et pull request ; le typage et le lint du frontend sont remontés à titre informatif (quelques erreurs TypeScript restent à corriger).

## Limites connues

- Les codes OTP sont stockés en mémoire : ils sont perdus au redémarrage du serveur et ne fonctionnent pas avec plusieurs instances. Un stockage dans Redis avec expiration réglerait le problème.

## Structure

```
backend/   API Express (routes, middleware, config, schéma SQL, tests)
src/       Application Next.js (pages, composants, hooks)
```

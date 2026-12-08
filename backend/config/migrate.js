// Ajoute au démarrage les colonnes absentes des bases créées avec un ancien schema.sql.
// Idempotent : ne fait rien si la colonne existe déjà.
const COLUMNS = [
  ['users', 'isProtected', 'BOOLEAN DEFAULT FALSE'],
  ['sections', 'position', 'INT NOT NULL DEFAULT 0'],
  ['fields', 'position', 'INT NOT NULL DEFAULT 0'],
];

export async function ensureSchema(pool) {
  for (const [table, column, definition] of COLUMNS) {
    const [rows] = await pool.query(
      `SELECT 1 FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [table, column]
    );
    if (rows.length === 0) {
      await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
      console.log(`🛠️  Added column ${table}.${column}`);
    }
  }
}

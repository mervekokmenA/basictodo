/**
 * Stops one paid consumable being shared around. The same install may retry
 * freely; one extra install is allowed for a reinstall mid-purchase.
 */
export const MAX_INSTALLS = 2;

export function memoryLedger() {
  const rows = new Map();
  return {
    async claim({ tokenHash, installId }) {
      const installs = rows.get(tokenHash) ?? new Set();
      if (!installs.has(installId) && installs.size >= MAX_INSTALLS) return false;
      rows.set(tokenHash, installs.add(installId));
      return true;
    },
  };
}

export function postgresLedger(pool) {
  return {
    async claim({ tokenHash, installId, platform, appId, productId }) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [tokenHash]);
        const { rows } = await client.query('SELECT install_id FROM purchase_claims WHERE token_hash = $1', [tokenHash]);
        const known = rows.some((r) => r.install_id === installId);
        if (!known && rows.length < MAX_INSTALLS)
          await client.query(
            'INSERT INTO purchase_claims (token_hash, install_id, platform, app_id, product_id) VALUES ($1,$2,$3,$4,$5)',
            [tokenHash, installId, platform, appId, productId],
          );
        await client.query('COMMIT');
        return known || rows.length < MAX_INSTALLS;
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },
  };
}

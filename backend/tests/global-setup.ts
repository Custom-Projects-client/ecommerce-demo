import { execSync } from 'node:child_process';
import { config } from 'dotenv';

/** Migrates and seeds the test database once before the whole suite. */
export default function setup() {
  const env = { ...process.env, ...(config({ path: '.env.test', override: true }).parsed ?? {}) };
  if (!env.DATABASE_URL?.includes('_test')) {
    throw new Error(`Refusing to run tests against a non-test database: ${env.DATABASE_URL}`);
  }
  execSync('npx prisma migrate deploy', { env, stdio: 'pipe' });
  execSync('npx tsx prisma/seed/index.ts', { env, stdio: 'pipe' });
}

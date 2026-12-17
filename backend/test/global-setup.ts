import { execSync } from 'node:child_process';

// Prepare the test database: apply any pending migrations (non-destructive),
// then run the seed, which clears and refills the demo data. Guarded so it can
// only ever run against a database whose name ends in _test.
export default function setup() {
  const url = process.env.DATABASE_URL ?? '';
  if (!/_test(\?|$)/.test(url)) {
    throw new Error(`Refusing to seed a non-test database: ${url.replace(/\/\/[^@]*@/, '//***@')}`);
  }
  const opts = { stdio: 'inherit' as const, env: process.env };
  execSync('npx prisma migrate deploy', opts);
  execSync('npx tsx prisma/seed.ts', opts);
}

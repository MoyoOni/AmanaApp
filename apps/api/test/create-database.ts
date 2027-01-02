import { execFileSync } from 'child_process';

import { PrismaClient } from '@prisma/client';

import './environment';

// Always the same database, which nothing else uses, so that a run never touches real data
export default async function createDatabase() {
  const url = new URL(process.env.DATABASE_URL ?? '');
  url.pathname = '/postgres';
  const server = new PrismaClient({ datasourceUrl: url.toString() });
  await server.$executeRaw`DROP DATABASE IF EXISTS amana_e2e WITH (FORCE)`;
  await server.$executeRaw`CREATE DATABASE amana_e2e`;
  await server.$disconnect();
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], { env: process.env, stdio: 'pipe' });
}

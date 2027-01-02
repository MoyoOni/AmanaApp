// Set before the API loads its .env file, which does not replace values that are already there
const server = process.env.E2E_DATABASE_SERVER ?? 'postgresql://postgres:postgres@localhost:5432';

Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: `${server}/amana_e2e`,
  REDIS_URL: process.env.E2E_REDIS_URL ?? 'redis://localhost:6379/15',
  JWT_SECRET: 'only-for-the-end-to-end-test-and-never-deployed',
  JWT_REFRESH_SECRET: 'also-only-for-the-end-to-end-test-and-never-deployed',
  PAYSTACK_SECRET_KEY: 'sk_test_end_to_end',
  ALLOWED_ORIGINS: 'http://localhost:3000',
});

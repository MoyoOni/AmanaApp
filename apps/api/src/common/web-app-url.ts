// The first allowed origin is the buyer app
export const webAppUrl = () => (process.env.ALLOWED_ORIGINS?.split(',')[0]?.trim() || 'http://localhost:3000').replace(/\/$/, '');

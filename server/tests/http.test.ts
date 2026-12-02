import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createLogger } from '../src/utils/logger.js';
import { testConfig } from './helpers/config.js';

const config = testConfig();
const logger = createLogger(config);
const healthy = { mongo: async () => true, redis: async () => 'unused' as const, schedulerMode: () => 'in_process' as const };

describe('HTTP foundation', () => {
  it('reports dependency state and scheduler mode', async () => {
    const response = await request(createApp(config, healthy, logger)).get('/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', mongo: 'up', redis: 'unused', schedulerMode: 'in_process' });
    expect(response.headers['x-request-id']).toMatch(/^[a-f0-9-]{36}$/);
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });

  it('reports a degraded database with 503', async () => {
    const app = createApp(config, { ...healthy, mongo: async () => false }, logger);
    const response = await request(app).get('/health');
    expect(response.status).toBe(503);
    expect(response.body.mongo).toBe('down');
  });

  it('returns stable error envelopes for missing route and malformed JSON', async () => {
    const app = createApp(config, healthy, logger);
    const missing = await request(app).get('/missing');
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Resource not found.' }, requestId: missing.headers['x-request-id'] });
    const malformed = await request(app).post('/missing').set('Content-Type', 'application/json').send('{');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('allows configured CORS origin and rejects another origin', async () => {
    const app = createApp(config, healthy, logger);
    const allowed = await request(app).get('/health').set('Origin', 'http://localhost:5173');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    const denied = await request(app).get('/health').set('Origin', 'http://evil.example');
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe('FORBIDDEN');
  });
});

import { describe, expect, it } from 'vitest';
import { parseEnv } from '../src/config/env.js';
import { testConfig } from './helpers/config.js';

describe('environment configuration', () => {
  it('parses defaults and an exact CORS allow-list', () => {
    const config = testConfig();
    expect(config.SLOT_WINDOW_DAYS).toBe(14);
    expect(config.CORS_ORIGINS).toEqual(['http://localhost:5173']);
    expect(config.REDIS_URL).toBeUndefined();
  });

  it('rejects missing secret, invalid Mongo URI and wildcard CORS origin', () => {
    const valid = {
      NODE_ENV: 'test', MONGO_DB_ATLAS: 'mongodb://localhost:27017/test',
      JWT_ACCESS_SECRET: 'test-secret-is-at-least-thirty-two-bytes-long', CORS_ORIGINS: 'http://localhost:5173'
    };
    expect(() => parseEnv({ ...valid, JWT_ACCESS_SECRET: undefined })).toThrow();
    expect(() => parseEnv({ ...valid, MONGO_DB_ATLAS: 'https://example.com' })).toThrow();
    expect(() => parseEnv({ ...valid, CORS_ORIGINS: '*' })).toThrow();
  });
});

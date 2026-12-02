import { parseEnv } from '../../src/config/env.js';

export function testConfig() {
  return parseEnv({
    NODE_ENV: 'test',
    PORT: '4000',
    MONGO_DB_ATLAS: 'mongodb://127.0.0.1:27017/queuecare_test?replicaSet=rs0&directConnection=true',
    JWT_ACCESS_SECRET: 'test-secret-is-at-least-thirty-two-bytes-long',
    CORS_ORIGINS: 'http://localhost:5173',
    LOG_LEVEL: 'fatal'
  });
}

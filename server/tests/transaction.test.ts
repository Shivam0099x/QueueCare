import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase, withTransaction } from '../src/config/db.js';

describe('MongoDB transaction foundation', () => {
  afterAll(async () => {
    if (mongoose.connection.readyState !== 0) await disconnectDatabase();
  });

  it('commits and rolls back on the local replica set', async () => {
    const uri = process.env.TEST_MONGO_URI ?? 'mongodb://127.0.0.1:27017/queuecare_test?replicaSet=rs0&directConnection=true';
    await connectDatabase(uri);
    const collection = mongoose.connection.db!.collection(`transaction_smoke_${randomUUID().replaceAll('-', '')}`);
    try {
      await withTransaction(async session => {
        await collection.insertOne({ marker: 'committed' }, { session });
      });
      expect(await collection.countDocuments()).toBe(1);
      await expect(withTransaction(async session => {
        await collection.insertOne({ marker: 'rolled-back' }, { session });
        throw new Error('force rollback');
      })).rejects.toThrow('force rollback');
      expect(await collection.countDocuments()).toBe(1);
    } finally {
      await collection.drop();
    }
  });
});

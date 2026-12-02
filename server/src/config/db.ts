import mongoose, { type ClientSession } from 'mongoose';

export async function connectDatabase(uri: string): Promise<void> {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  const hello = await mongoose.connection.db!.admin().command({ hello: 1 });
  if (typeof hello.setName !== 'string') {
    await mongoose.disconnect();
    throw new Error('MongoDB replica set is required for transactions');
  }
  await Promise.all(mongoose.modelNames().map(name => mongoose.model(name).init()));
}

export async function pingDatabase(): Promise<boolean> {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) return false;
  try {
    await mongoose.connection.db.admin().ping();
    return true;
  } catch {
    return false;
  }
}

export async function withTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => work(session));
  } finally {
    await session.endSession();
  }
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}

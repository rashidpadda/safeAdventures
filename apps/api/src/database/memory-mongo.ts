import { MongoMemoryReplSet } from 'mongodb-memory-server';

let replSet: MongoMemoryReplSet | undefined;

export async function startMemoryMongo(): Promise<string> {
  if (!replSet) {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
    });
  }
  return replSet.getUri('safeadventures');
}

export async function stopMemoryMongo(): Promise<void> {
  await replSet?.stop();
  replSet = undefined;
}

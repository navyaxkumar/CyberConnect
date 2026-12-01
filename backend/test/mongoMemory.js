import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";

export const startIsolatedMongo = async () => {
  const mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri(), {
    serverSelectionTimeoutMS: 10000,
  });
  return mongo;
};

export const stopIsolatedMongo = async (mongo) => {
  if (mongoose.connection.readyState) await mongoose.disconnect();
  if (mongo) await mongo.stop();
};

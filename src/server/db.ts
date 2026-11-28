import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";
import { getBindings } from "./env";
import * as schema from "./schema";

export type Db = DrizzleD1Database<typeof schema>;

let cachedDb: Db | undefined;

export async function getDb(): Promise<Db> {
  cachedDb ??= drizzle((await getBindings()).DB, { schema });
  return cachedDb;
}

export async function getR2(): Promise<R2Bucket> {
  return (await getBindings()).R2;
}

// Audit log untuk semua aksi finansial & approval (docs/06 §8, docs/04).
// Append-only: tidak ada update/delete di seluruh aplikasi.

import { auditLog } from "./schema";
import type { Db } from "./db";

export async function catatAudit(
  db: Db,
  input: {
    userId?: string | null;
    aksi: string;
    entitas: string;
    entitasId?: string | null;
    payload?: Record<string, unknown>;
    ip?: string | null;
  },
): Promise<void> {
  await db.insert(auditLog).values({
    userId: input.userId ?? null,
    aksi: input.aksi,
    entitas: input.entitas,
    entitasId: input.entitasId ?? null,
    payload: input.payload ?? null,
    ip: input.ip ?? null,
  });
}

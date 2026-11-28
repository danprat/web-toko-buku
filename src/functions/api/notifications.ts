// Notifikasi in-app: tandai dibaca.

import { createServerFn } from "@tanstack/react-start";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../../server/db";
import { requireUser } from "../../server/auth";
import { notifikasi } from "../../server/schema";

export const markNotificationRead = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ id: z.string() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    const user = await requireUser();
    const db = await getDb();
    await db
      .update(notifikasi)
      .set({ dibacaAt: Date.now(), updatedAt: Date.now() })
      .where(
        and(
          eq(notifikasi.id, data.id),
          eq(notifikasi.userId, user.id),
          isNull(notifikasi.dibacaAt),
        ),
      );
    return { ok: true };
  });

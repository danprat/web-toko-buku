// Route SSR penukaran tiket sesi → cookie HttpOnly.
// Set-Cookie di TanStack Start 1.168 hanya tergabung ke respons non-ok
// (mergeEventResponseHeaders), jadi cookie di-set via beforeLoad SSR route ini
// dan ter-flush pada respons redirect 302.
import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { applySessionCookie, consumeSessionTicket } from "@/functions/api/auth-fns";

export const Route = createFileRoute("/sesi")({
  validateSearch: z.object({
    ticket: z.string().optional(),
    // TanStack mem-parse "1" menjadi number 1 — terima kedua bentuk.
    keluar: z.union([z.string(), z.number(), z.boolean()]).optional(),
    rd: z.string().optional(),
  }),
  beforeLoad: async ({ search }) => {
    const rd = search.rd && search.rd.startsWith("/") ? search.rd : "/";
    if (search.keluar != null) {
      await applySessionCookie({ data: { token: null } });
      throw redirect({ href: rd });
    }
    if (!search.ticket) throw redirect({ href: rd });
    const result = await consumeSessionTicket({ data: { ticket: search.ticket } });
    if (!result.ok || !result.token) throw redirect({ href: "/login" });
    await applySessionCookie({ data: { token: result.token } });
    throw redirect({ href: rd });
  },
});

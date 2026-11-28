// Route redirect aman pasca-autentikasi (validasi internal path via sanitizeRedirectPath).
import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { sanitizeRedirectPath } from "@/lib/domain/state-machine";

export const Route = createFileRoute("/sesi")({
  validateSearch: z.object({
    rd: z.string().optional(),
  }),
  beforeLoad: ({ search }) => {
    throw redirect({ href: sanitizeRedirectPath(search.rd) });
  },
});

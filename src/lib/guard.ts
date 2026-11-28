// Guard route: dipanggil dari beforeLoad — server memeriksa session cookie.
import { redirect } from "@tanstack/react-router";
import { getSessionUser } from "@/functions/api/auth-fns";

export async function requireLogin(pathname: string) {
  const user = await getSessionUser();
  if (!user) {
    throw redirect({ to: "/login", search: { redirect: pathname } });
  }
  return user;
}

export async function requireAdminUser(pathname: string) {
  const user = await requireLogin(pathname);
  if (!user.isAdmin) {
    throw redirect({ to: "/" });
  }
  return user;
}

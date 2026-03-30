import type { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { getAdminSession } from "@/src/application/auth/get-admin-session";
import { AppError } from "@/src/application/errors";
import { getApplicationContext } from "@/src/lib/container";
import { env } from "@/src/lib/env";

function readCookieValue(cookieHeader: string | null, name: string) {
  if (!cookieHeader) {
    return null;
  }

  const entries = cookieHeader.split(";").map((chunk) => chunk.trim());
  const raw = entries.find((entry) => entry.startsWith(`${name}=`));

  if (!raw) {
    return null;
  }

  return decodeURIComponent(raw.slice(name.length + 1));
}

export function getAdminSessionCookie() {
  return getAdminSessionCookieWithTtlHours(env.adminSessionTtlHours);
}

export function getAdminSessionCookieWithTtlHours(ttlHours: number) {
  return {
    name: env.adminSessionCookieName,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: ttlHours * 60 * 60,
  };
}

export function setAdminSessionCookie(
  response: NextResponse,
  sessionToken: string,
  ttlHours = env.adminSessionTtlHours,
) {
  const cookie = getAdminSessionCookieWithTtlHours(ttlHours);
  response.cookies.set(cookie.name, sessionToken, cookie);
}

export function clearAdminSessionCookie(response: NextResponse) {
  const cookie = getAdminSessionCookie();
  response.cookies.set(cookie.name, "", {
    ...cookie,
    maxAge: 0,
  });
}

export function readAdminSessionTokenFromRequest(request: Request) {
  return readCookieValue(request.headers.get("cookie"), env.adminSessionCookieName);
}

export async function requireAdminApiAccess(request: Request) {
  const sessionToken = readAdminSessionTokenFromRequest(request);

  if (!sessionToken) {
    throw new AppError("UNAUTHORIZED", "Necesitás iniciar sesión para usar el panel admin.", 401);
  }

  return getAdminSession(getApplicationContext(), sessionToken);
}

export async function getOptionalAdminPageSession() {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(env.adminSessionCookieName)?.value;

  if (!sessionToken) {
    return null;
  }

  try {
    return await getAdminSession(getApplicationContext(), sessionToken);
  } catch {
    return null;
  }
}

export async function requireAdminPageAccess() {
  const session = await getOptionalAdminPageSession();

  if (!session) {
    redirect("/admin/login");
  }

  return session;
}

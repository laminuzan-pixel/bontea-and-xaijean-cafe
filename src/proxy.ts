import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, verifySession } from "@/lib/session";

// Optimistic gate for the Admin (Staff sessions fail it); pages and actions still call requireOwner().
export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/admin/sign-in") return NextResponse.next();
  if (verifySession(request.cookies.get(COOKIE.owner)?.value, "owner", new Date()) !== null) return NextResponse.next();
  return NextResponse.redirect(new URL("/admin/sign-in", request.url));
}

export const config = { matcher: ["/admin", "/admin/:path*"] };

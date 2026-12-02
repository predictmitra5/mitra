import { NextResponse, type NextRequest } from "next/server";
import { PLAY } from "@/modules/play/config";

/*
 * A referral link (DECISIONS.md 2026-12-01): remembers who invited the visitor
 * for 30 days, then opens sign-up. The handle is only a name to look up later;
 * nothing is written until the visitor finishes their profile.
 */
export function GET(request: NextRequest, { params }: { params: Promise<{ handle: string }> }) {
  return params.then(({ handle }) => {
    const response = NextResponse.redirect(new URL("/sign-up", request.url));
    const clean = handle.toLowerCase();
    if (/^[a-z0-9_]{3,24}$/.test(clean))
      response.cookies.set(PLAY.referral.cookie, clean, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: PLAY.referral.cookieDays * 86_400,
        secure: request.nextUrl.protocol === "https:",
      });
    return response;
  });
}

import { NextResponse, type NextRequest } from "next/server";
import { STAFF_COOKIE, verifySession } from "@/server/auth/jwt";

export async function middleware(req: NextRequest) {
  const session = await verifySession(req.cookies.get(STAFF_COOKIE)?.value);
  if (!session || session.typ !== "staff") {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", req.nextUrl.pathname);
    const res = NextResponse.redirect(url);
    if (req.cookies.get(STAFF_COOKIE)) res.cookies.delete(STAFF_COOKIE);
    return res;
  }
  return NextResponse.next();
}

export const config = { matcher: ["/panel/:path*"] };

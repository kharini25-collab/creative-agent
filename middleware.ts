import { NextResponse, type NextRequest } from "next/server";

// One shared login, so strangers cannot spend the key.
export function middleware(req: NextRequest) {
  const { APP_USER, APP_PASSWORD } = process.env;
  if (!APP_PASSWORD) {
    // Fine on your laptop, never on a live site.
    if (process.env.NODE_ENV === "development") return NextResponse.next();
    return new NextResponse("Set APP_USER and APP_PASSWORD", { status: 503 });
  }
  if (req.headers.get("authorization") === `Basic ${btoa(`${APP_USER}:${APP_PASSWORD}`)}`) return NextResponse.next();
  return new NextResponse("Login required", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="Darkroom"' } });
}

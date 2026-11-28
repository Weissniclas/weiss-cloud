import { createServerClient } from "@supabase/ssr";
import type { Database } from "@weiss-cloud/db";
import { NextResponse, type NextRequest } from "next/server";
import { hasSupabaseEnv, supabaseEnv } from "@/lib/env";

const PUBLIC_PATHS = ["/login", "/auth", "/api/sync", "/freigabe", "/impressum", "/datenschutz", "/agb", "/datenloeschung"];

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  // Misconfigured deployment: keep legal pages reachable, explain everything else.
  if (!hasSupabaseEnv()) {
    if (isPublic && !pathname.startsWith("/auth") && pathname !== "/login") return response;
    return new NextResponse("Konfiguration fehlt: Supabase ist in Vercel nicht verbunden (NEXT_PUBLIC_SUPABASE_URL / Key).", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
  const { url, key } = supabaseEnv();

  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // Refreshes the session cookie. Do not put code between client creation and this call.
  const { data } = await supabase.auth.getClaims();
  const isLoggedIn = Boolean(data?.claims);

  if (!isLoggedIn && !isPublic) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    if (pathname !== "/") loginUrl.searchParams.set("next", pathname + request.nextUrl.search);
    return NextResponse.redirect(loginUrl);
  }
  if (isLoggedIn && pathname === "/login") {
    const home = request.nextUrl.clone();
    home.pathname = "/cockpit";
    home.search = "";
    return NextResponse.redirect(home);
  }
  return response;
}

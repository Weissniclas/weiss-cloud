import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-next";

// Handles PKCE (?code=) and token-hash (?token_hash=&type=) links. Links from the implicit flow
// (invitations) carry tokens in the URL hash, which only the browser can read: those are passed
// on to /auth/complete (browsers keep the hash across redirects).
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const next = safeNext(searchParams.get("next"));
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const target = request.nextUrl.clone();
  target.search = "";

  if (!code && !tokenHash) {
    target.pathname = "/auth/complete";
    target.searchParams.set("next", next);
    return NextResponse.redirect(target);
  }

  const supabase = await createClient();
  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : await supabase.auth.verifyOtp({ token_hash: tokenHash!, type: type ?? "email" });

  if (error) {
    target.pathname = "/login";
    target.searchParams.set("error", "link");
  } else {
    target.pathname = next;
  }
  return NextResponse.redirect(target);
}

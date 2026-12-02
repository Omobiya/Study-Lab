import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(new URL("/?auth=configuration-error", request.url));
  }

  const code = request.nextUrl.searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL("/?auth=confirmation-error", request.url));

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/?auth=confirmation-error", request.url));

  const requestedPath = request.nextUrl.searchParams.get("next");
  if (
    requestedPath?.startsWith("/") &&
    !requestedPath.startsWith("//") &&
    !requestedPath.includes("\\")
  ) {
    const target = new URL(requestedPath, request.url);
    if (target.origin === request.nextUrl.origin) return NextResponse.redirect(target);
  }
  return NextResponse.redirect(new URL("/", request.url));
}

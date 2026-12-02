import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser, createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { normalizeProfileName } from "@/lib/profile-validation";

type AuthBody = Record<string, unknown>;

async function readBody(request: NextRequest): Promise<AuthBody | null> {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) return null;
    return body as AuthBody;
  } catch {
    return null;
  }
}

function providerError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ user: null, configured: false });
  }

  const supabase = await createSupabaseServerClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ user: null, configured: true });

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle();
  if (error) {
    console.error("Could not load the signed-in user's profile.", error);
    return NextResponse.json({ error: "Could not load your profile." }, { status: 500 });
  }

  return NextResponse.json({
    user: {
      id: user.id,
      name: profile?.full_name ?? user.user_metadata.full_name ?? "Student",
      email: user.email ?? "",
    },
    configured: true,
  });
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured for this deployment." }, { status: 503 });
  }

  const body = await readBody(request);
  if (!body) return providerError("A valid JSON object is required.");
  const mode = body.mode;
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const supabase = await createSupabaseServerClient();

  if (mode === "signup") {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 128 || !name || name.length > 150) {
      return providerError("Enter a valid email, a name of up to 150 characters, and a password of at least 8 characters.");
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name },
        emailRedirectTo: new URL("/auth/callback", request.nextUrl.origin).toString(),
      },
    });
    if (error) {
      const status = error.status === 429 ? 429 : error.status && error.status >= 500 ? 503 : 400;
      return providerError("Could not create the account. Check the details or try signing in.", status);
    }

    return NextResponse.json(
      { confirmationRequired: !data.session },
      { status: data.session ? 201 : 202 },
    );
  }

  if (mode === "signin") {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length > 128) {
      return providerError("Enter a valid email and password.");
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      const status = error.status === 429 ? 429 : error.status && error.status >= 500 ? 503 : 401;
      return providerError(status === 401 ? "Invalid email or password." : "Sign-in is temporarily unavailable.", status);
    }
    return NextResponse.json({ success: true });
  }

  if (mode === "reset-password") {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return providerError("Enter a valid email address.");
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: new URL("/auth/callback?next=/reset-password", request.nextUrl.origin).toString(),
    });
    if (error) {
      const status = error.status === 429 ? 429 : error.status && error.status >= 500 ? 503 : 400;
      return providerError("Could not request a password reset.", status);
    }
    return NextResponse.json({ success: true }, { status: 202 });
  }

  if (mode === "update-password") {
    if (password.length < 8 || password.length > 128) {
      return providerError("Password must be between 8 and 128 characters.");
    }
    const user = await getAuthenticatedUser(supabase);
    if (!user) return providerError("A valid password-reset session is required.", 401);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      const status = error.status === 429 ? 429 : error.status && error.status >= 500 ? 503 : 400;
      return providerError("Could not update the password.", status);
    }
    return NextResponse.json({ success: true });
  }

  return providerError("Unsupported authentication action.");
}

export async function DELETE() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ success: true });
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error("Could not end the Supabase session.", error);
    return NextResponse.json({ error: "Could not sign out." }, { status: 500 });
  }
  return NextResponse.json({ success: true });
}

export async function PATCH(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured for this deployment." }, { status: 503 });
  }

  const supabase = await createSupabaseServerClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const body = await readBody(request);
  if (!body || Object.keys(body).length !== 1 || !("fullName" in body)) {
    return providerError("Provide only a fullName field.");
  }
  const fullName = normalizeProfileName(body.fullName);
  if (!fullName) return providerError("Name must be between 1 and 150 characters.");

  const { data, error } = await supabase
    .from("profiles")
    .update({ full_name: fullName })
    .eq("id", user.id)
    .select("full_name")
    .maybeSingle();
  if (error) {
    console.error("Could not update the signed-in user's profile.", error);
    return NextResponse.json({ error: "Could not update your profile." }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "Profile not found." }, { status: 404 });

  return NextResponse.json({ fullName: data.full_name });
}

"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BookOpen } from "lucide-react";

type AuthMode = "signin" | "signup" | "reset";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const authAction = mode === "reset" ? "reset-password" : mode;

    try {
      const response = await fetch("/api/v1/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: authAction,
          email: String(formData.get("email") ?? ""),
          ...(mode === "signup" ? { name: String(formData.get("name") ?? "") } : {}),
          ...(mode !== "reset" ? { password: String(formData.get("password") ?? "") } : {}),
        }),
      });
      const result = await response.json() as { error?: string; confirmationRequired?: boolean };
      if (!response.ok) {
        setError(result.error ?? "Could not complete your request.");
        return;
      }

      if (mode === "reset") {
        setMessage("If an account exists for this email, a password-reset link will arrive shortly.");
      } else if (result.confirmationRequired) {
        setMessage("Check your email to confirm your account, then return here to sign in.");
      } else {
        router.replace("/");
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not complete your request.");
    } finally {
      setSubmitting(false);
    }
  }

  const title = mode === "signin" ? "Welcome back" : mode === "signup" ? "Create your account" : "Reset your password";
  const description = mode === "signin"
    ? "Sign in to pick up where you left off."
    : mode === "signup"
      ? "Create an account to save and organize your study resources."
      : "Enter your email and we’ll send you a reset link.";

  return (
    <main className="flex min-h-screen flex-col bg-[#f7f7f2] text-[#18241f]">
      <header className="flex h-[76px] items-center justify-between border-b border-[#e1e5dd] bg-white/80 px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-3" aria-label="StudyHub home">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#1f5140] text-white">
            <BookOpen size={21} strokeWidth={2.2} />
          </span>
          <span className="text-xl font-bold tracking-tight">StudyHub</span>
        </Link>
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#657068] transition hover:text-[#1f5140]">
          <ArrowLeft size={16} />
          Back to StudyHub
        </Link>
      </header>

      <div className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-5 py-10 md:grid-cols-[1fr_440px] md:px-8">
        <section className="hidden max-w-xl md:block">
          <p className="mb-3 text-sm font-bold uppercase tracking-[.14em] text-[#1f8060]">Your learning space</p>
          <h1 className="text-5xl font-bold leading-tight tracking-tight">Make every study session count.</h1>
          <p className="mt-5 max-w-lg text-lg leading-8 text-[#657068]">
            Keep course materials together, find what you need quickly, and make StudyHub your own.
          </p>
          <div className="mt-8 flex items-center gap-3 rounded-2xl border border-[#e1e5dd] bg-white p-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#fff0c7] text-[#91671c]">
              <BookOpen size={20} />
            </span>
            <div>
              <p className="font-bold">Everything organized by course</p>
              <p className="mt-1 text-sm text-[#657068]">Your resources, ready when you are.</p>
            </div>
          </div>
        </section>

        <section className="w-full rounded-3xl border border-[#e7e9e2] bg-white p-6 shadow-[0_20px_60px_rgba(29,55,42,.08)] sm:p-9">
          <div className="mb-7">
            <p className="text-sm font-bold text-[#1f8060]">StudyHub account</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-[#657068]">{description}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <label className="block">
                <span className="mb-2 block text-sm font-bold text-[#657068]">Full name</span>
                <input
                  name="name"
                  type="text"
                  autoComplete="name"
                  maxLength={150}
                  required
                  placeholder="Alex Johnson"
                  className="h-12 w-full rounded-xl border border-[#dde3d9] px-4 outline-none transition focus:border-[#1f5140] focus:ring-2 focus:ring-[#1f5140]/10"
                />
              </label>
            )}
            <label className="block">
              <span className="mb-2 block text-sm font-bold text-[#657068]">Email address</span>
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="student@university.edu"
                className="h-12 w-full rounded-xl border border-[#dde3d9] px-4 outline-none transition focus:border-[#1f5140] focus:ring-2 focus:ring-[#1f5140]/10"
              />
            </label>
            {mode !== "reset" && (
              <label className="block">
                <span className="mb-2 block text-sm font-bold text-[#657068]">Password</span>
                <input
                  name="password"
                  type="password"
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  minLength={8}
                  maxLength={128}
                  required
                  placeholder={mode === "signup" ? "At least 8 characters" : "Enter your password"}
                  className="h-12 w-full rounded-xl border border-[#dde3d9] px-4 outline-none transition focus:border-[#1f5140] focus:ring-2 focus:ring-[#1f5140]/10"
                />
              </label>
            )}

            {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
            {message && <p role="status" className="rounded-xl bg-[#edf6f0] px-4 py-3 text-sm leading-6 text-[#1f5140]">{message}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="h-12 w-full rounded-xl bg-[#1f5140] text-sm font-bold text-white transition hover:bg-[#174333] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? "Please wait..."
                : mode === "signin"
                  ? "Sign in"
                  : mode === "signup"
                    ? "Create account"
                    : "Send reset link"}
            </button>
          </form>

          <div className="mt-5 space-y-3 text-center text-sm font-semibold">
            {mode === "signin" && (
              <>
                <button type="button" onClick={() => { setMode("reset"); setError(""); setMessage(""); }} className="text-[#657068] hover:text-[#1f5140]">
                  Forgot your password?
                </button>
                <p className="text-[#657068]">
                  New to StudyHub?{" "}
                  <button type="button" onClick={() => { setMode("signup"); setError(""); setMessage(""); }} className="text-[#1f5140] hover:underline">
                    Create an account
                  </button>
                </p>
              </>
            )}
            {mode !== "signin" && (
              <button type="button" onClick={() => { setMode("signin"); setError(""); setMessage(""); }} className="text-[#1f5140] hover:underline">
                Back to sign in
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

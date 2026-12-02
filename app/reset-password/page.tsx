"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";

export default function ResetPasswordPage() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") ?? "");
    const confirmation = String(formData.get("confirmation") ?? "");
    if (password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/v1/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "update-password", password }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not update the password.");
      setMessage("Your password has been updated. You can now return to StudyHub.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not update the password.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f7f2] px-4 py-10 text-[#18241f]">
      <section className="w-full max-w-md rounded-3xl bg-white p-7 shadow-xl">
        <h1 className="text-2xl font-bold">Set a new password</h1>
        <p className="mt-2 text-sm text-[#657068]">Choose a password with at least 8 characters.</p>
        <form onSubmit={updatePassword} className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-2 block text-sm font-bold text-[#657068]">New password</span>
            <input name="password" type="password" minLength={8} maxLength={128} required className="h-12 w-full rounded-xl border border-[#dde3d9] px-4 outline-none focus:border-[#1f5140]" />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-bold text-[#657068]">Confirm password</span>
            <input name="confirmation" type="password" minLength={8} maxLength={128} required className="h-12 w-full rounded-xl border border-[#dde3d9] px-4 outline-none focus:border-[#1f5140]" />
          </label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {message && <p role="status" className="text-sm text-[#1f5140]">{message}</p>}
          <button disabled={saving} className="h-12 w-full rounded-xl bg-[#1f5140] text-sm font-bold text-white disabled:opacity-60">
            {saving ? "Updating..." : "Update password"}
          </button>
        </form>
        <Link href="/" className="mt-5 block text-center text-sm font-semibold text-[#1f5140]">Return to StudyHub</Link>
      </section>
    </main>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";
import { useRouter } from "next/navigation";
import { FirebaseError } from "firebase/app";
import { firebaseClient } from "@/lib/firebase/client";
import { Button } from "@/components/ui/button";

function authMessage(error: unknown): string {
  if (!(error instanceof FirebaseError)) return "Authentication could not be completed. Check the Firebase configuration.";
  const messages: Record<string, string> = {
    "auth/email-already-in-use": "An account already uses this email address.",
    "auth/invalid-credential": "The email or password is incorrect.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/weak-password": "Use a stronger password with at least six characters.",
    "auth/too-many-requests": "Too many attempts. Wait a moment and try again.",
  };
  return messages[error.code] ?? "Authentication could not be completed. Please try again.";
}

export function AuthForm(): React.ReactElement {
  const router = useRouter();
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    try {
      const auth = firebaseClient.auth();
      if (mode === "sign-up") await createUserWithEmailAndPassword(auth, email, password);
      else await signInWithEmailAndPassword(auth, email, password);
      router.replace("/dashboard");
    } catch (caught) {
      setError(authMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-3xl border border-white/10 bg-white/[.045] p-7 shadow-2xl shadow-cyan-950/30">
      <p className="text-sm font-semibold uppercase tracking-[.18em] text-cyan-300">Private workspace</p>
      <h1 className="mt-3 text-3xl font-semibold">{mode === "sign-in" ? "Welcome back" : "Create your account"}</h1>
      <p className="mt-2 text-sm leading-6 text-slate-400">{mode === "sign-in" ? "Sign in to access your documents." : "Use email and password to create a secure workspace."}</p>
      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <label className="block text-sm font-medium">Email<input name="email" type="email" autoComplete="email" required className="mt-2 h-11 w-full rounded-xl border border-white/15 bg-slate-950/60 px-4 outline-none focus:border-cyan-300 focus:ring-2 focus:ring-cyan-300/20" /></label>
        <label className="block text-sm font-medium">Password<input name="password" type="password" minLength={6} autoComplete={mode === "sign-in" ? "current-password" : "new-password"} required className="mt-2 h-11 w-full rounded-xl border border-white/15 bg-slate-950/60 px-4 outline-none focus:border-cyan-300 focus:ring-2 focus:ring-cyan-300/20" /></label>
        {error ? <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-200">{error}</p> : null}
        <Button className="w-full" disabled={submitting}>{submitting ? "Please wait…" : mode === "sign-in" ? "Sign in" : "Create account"}</Button>
      </form>
      <button type="button" onClick={() => { setMode(mode === "sign-in" ? "sign-up" : "sign-in"); setError(null); }} className="mt-6 w-full text-sm text-slate-400 hover:text-cyan-200">
        {mode === "sign-in" ? "New here? Create an account" : "Already have an account? Sign in"}
      </button>
    </div>
  );
}

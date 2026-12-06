"use client";

import { Loader2 } from "lucide-react";

export function Spinner({ className = "" }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className}`} aria-hidden />;
}

export function FullScreenLoader() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <Spinner className="h-7 w-7 text-emerald-600" />
    </div>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-600 text-white shadow-sm shadow-emerald-600/30">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 3c3.5 2.2 5.5 5.2 5.5 9a5.5 5.5 0 0 1-11 0c0-1.6.5-3 1.4-4.2.4 1.4 1.3 2.4 2.6 2.7C10 8 10.6 5.3 12 3Z" />
        </svg>
      </span>
      <span className="text-lg font-semibold tracking-tight text-stone-900">Calorias</span>
    </div>
  );
}

export function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-rose-100">
      {message}
    </p>
  );
}

export const inputClass =
  "w-full rounded-xl border-0 bg-stone-50 px-4 py-3 text-[15px] text-stone-900 ring-1 ring-stone-200 placeholder:text-stone-400 transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500";

export const primaryButton =
  "inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3.5 text-[15px] font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60";

export const secondaryButton =
  "inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-3.5 text-[15px] font-semibold text-stone-700 ring-1 ring-stone-200 transition hover:bg-stone-50 active:scale-[0.99] disabled:opacity-60";

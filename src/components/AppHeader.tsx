"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, GraduationCap, Home, Trophy, UserRound } from "lucide-react";
import { Logo } from "./ui";

const LINKS = [
  { href: "/", label: "Hoje", icon: Home },
  { href: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { href: "/ranking", label: "Ranking", icon: Trophy },
  { href: "/treinar", label: "Treinar", icon: GraduationCap },
];

export function AppHeader({ name }: { name: string }) {
  const pathname = usePathname();
  const firstName = name.split(" ")[0];
  return (
    <header>
      <div className="flex items-center justify-between gap-3">
        <Link href="/" aria-label="Início">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-1 rounded-full bg-white p-1 ring-1 ring-stone-200 md:flex">
          {LINKS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition ${
                  active ? "bg-stone-900 text-white" : "text-stone-600 hover:bg-stone-100"
                }`}
              >
                <Icon className="h-4 w-4" /> {label}
              </Link>
            );
          })}
        </nav>
        <Link
          href="/perfil"
          className="inline-flex min-w-0 items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-3.5 text-sm font-medium text-stone-700 ring-1 ring-stone-200 transition hover:bg-stone-50"
        >
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700">
            <UserRound className="h-4 w-4" />
          </span>
          <span className="truncate">{firstName}</span>
        </Link>
      </div>

      {/* Navegação no celular */}
      <nav className="mt-4 grid grid-cols-4 rounded-2xl bg-stone-200/60 p-1 md:hidden">
        {LINKS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${
                active ? "bg-white text-stone-900 shadow-sm" : "text-stone-500"
              }`}
            >
              <Icon className="h-4 w-4" /> {label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}

/** Card padrão das telas */
export function Card({
  title,
  action,
  children,
  className = "",
}: {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-3xl bg-white p-5 ring-1 ring-stone-200/70 sm:p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-400">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

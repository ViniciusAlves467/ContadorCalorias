"use client";

import { TrendingDown, TrendingUp, Equal } from "lucide-react";
import { fmt } from "@/lib/dates";

export function CalorieRing({ consumed, target }: { consumed: number; target: number }) {
  const size = 188;
  const stroke = 14;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = target > 0 ? consumed / target : 0;
  const over = pct > 1;
  const shown = Math.min(pct, 1);
  const remaining = target - consumed;

  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#efefeb" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={over ? "#d97706" : "#059669"}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - shown)}
          style={{ transition: "stroke-dashoffset 700ms cubic-bezier(0.2,0.8,0.2,1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-4xl font-semibold tracking-tight tabular-nums">{fmt(Math.abs(remaining))}</span>
        <span className="mt-0.5 text-sm text-stone-500">{remaining >= 0 ? "kcal restantes" : "kcal acima da meta"}</span>
      </div>
    </div>
  );
}

export function BalanceBadge({ balance }: { balance: number }) {
  // balance = consumido - gasto
  const abs = Math.abs(Math.round(balance));
  if (abs < 50) {
    return (
      <Status tone="neutral" icon={<Equal className="h-4 w-4" />} title="Equilibrado" text="Você comeu praticamente o que gasta." />
    );
  }
  if (balance < 0) {
    return (
      <Status
        tone="good"
        icon={<TrendingDown className="h-4 w-4" />}
        title={`Déficit de ${fmt(abs)} kcal`}
        text="Você está gastando mais do que comeu."
      />
    );
  }
  return (
    <Status
      tone="warn"
      icon={<TrendingUp className="h-4 w-4" />}
      title={`Superávit de ${fmt(abs)} kcal`}
      text="Você comeu mais do que gasta no dia."
    />
  );
}

function Status({
  tone,
  icon,
  title,
  text,
}: {
  tone: "good" | "warn" | "neutral";
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  const styles = {
    good: "bg-emerald-50 text-emerald-800 ring-emerald-200/70",
    warn: "bg-amber-50 text-amber-800 ring-amber-200/70",
    neutral: "bg-stone-100 text-stone-700 ring-stone-200",
  }[tone];
  const iconBg = {
    good: "bg-emerald-600 text-white",
    warn: "bg-amber-500 text-white",
    neutral: "bg-stone-500 text-white",
  }[tone];
  return (
    <div className={`flex items-center gap-3 rounded-2xl px-4 py-3 ring-1 ${styles}`}>
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${iconBg}`}>{icon}</span>
      <div className="min-w-0">
        <p className="text-[15px] font-semibold">{title}</p>
        <p className="text-sm opacity-80">{text}</p>
      </div>
    </div>
  );
}

export function MacroBar({
  label,
  value,
  target,
  color,
}: {
  label: string;
  value: number;
  target: number;
  color: string;
}) {
  const pct = target > 0 ? Math.min(100, (value / target) * 100) : 0;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between text-sm">
        <span className="font-medium text-stone-700">{label}</span>
        <span className="tabular-nums text-stone-500">
          {fmt(value)}
          <span className="text-stone-400"> / {fmt(target)} g</span>
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-stone-100">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

export function WeekChart({
  days,
  tdee,
  selectedIndex,
  onSelect,
}: {
  days: { label: string; date: Date; calories: number; burned: number }[];
  tdee: number;
  selectedIndex: number;
  onSelect: (date: Date) => void;
}) {
  const max = Math.max(tdee, ...days.map((d) => Math.max(d.calories, d.burned))) * 1.12 || 1;
  const height = 140;
  const tdeeY = height - (tdee / max) * height;

  return (
    <div>
      <div className="relative" style={{ height }}>
        {/* linha de referência: gasto diário */}
        <div
          className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-stone-300"
          style={{ top: tdeeY }}
        >
          <span className="absolute -top-5 right-0 bg-white pl-1 text-[11px] font-medium text-stone-500">
            Gasto {fmt(tdee)}
          </span>
        </div>
        <div className="absolute inset-0 flex items-end gap-[2px] sm:gap-2">
          {days.map((d, i) => {
            const h = Math.max(d.calories > 0 ? 4 : 0, (d.calories / max) * height);
            const selected = i === selectedIndex;
            const diff = d.calories - d.burned;
            const extra = d.burned - tdee;
            const burnedY = height - (d.burned / max) * height;
            return (
              <button
                key={i}
                type="button"
                onClick={() => onSelect(d.date)}
                className="group relative flex h-full flex-1 items-end justify-center"
                aria-label={`${d.label}: ${fmt(d.calories)} kcal consumidas, ${fmt(d.burned)} kcal gastas`}
              >
                <span
                  className={`w-full max-w-9 rounded-t-[4px] transition-all duration-500 ${
                    selected ? "bg-emerald-600" : "bg-emerald-200 group-hover:bg-emerald-300"
                  }`}
                  style={{ height: h }}
                />
                {/* gasto do dia com exercício */}
                {extra > 0 && (
                  <span
                    className="pointer-events-none absolute left-1/2 w-[calc(100%-4px)] max-w-10 -translate-x-1/2 border-t-2 border-orange-400"
                    style={{ top: burnedY }}
                    aria-hidden
                  />
                )}
                {/* tooltip */}
                <span className="pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs text-white shadow-lg group-hover:block">
                  <span className="font-semibold">{fmt(d.calories)} kcal</span>
                  {d.calories > 0 && (
                    <span className="block text-stone-300">
                      {diff <= 0 ? `${fmt(-diff)} abaixo do gasto` : `${fmt(diff)} acima do gasto`}
                    </span>
                  )}
                  {extra > 0 && <span className="block text-orange-300">+{fmt(extra)} de exercício</span>}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-2 flex gap-[2px] border-t border-stone-200 pt-2 sm:gap-2">
        {days.map((d, i) => (
          <div key={i} className="flex-1 text-center">
            <p className={`text-xs capitalize ${i === selectedIndex ? "font-semibold text-stone-900" : "text-stone-400"}`}>
              {d.label}
            </p>
            {i === selectedIndex && (
              <p className="text-[11px] tabular-nums text-stone-500">{fmt(d.calories)}</p>
            )}
          </div>
        ))}
      </div>
      {days.some((d) => d.burned > tdee) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-stone-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-emerald-300" /> Consumido
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-stone-300" /> Gasto base
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-orange-400" /> Gasto com exercício
          </span>
        </div>
      )}
    </div>
  );
}

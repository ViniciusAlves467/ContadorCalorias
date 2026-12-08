"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Info, Lock, Trophy } from "lucide-react";
import { AppHeader, Card } from "@/components/AppHeader";
import { FullScreenLoader } from "@/components/ui";
import { useProfileGuard } from "@/components/useProfileGuard";
import {
  MEDALS,
  fetchRanking,
  monthPeriod,
  ordinal,
  rankRows,
  type RankMode,
  type RankRow,
  type RankedRow,
} from "@/lib/ranking";
import { addDays, dayLabel, fromISODate, isSameDay, monthLabel, shortDate, startOfDay, startOfMonth, toISODate } from "@/lib/dates";
import { GOAL_OPTIONS } from "@/lib/tdee";
import { STATUS_STYLE, type DayStatus } from "@/lib/score";

export default function RankingPage() {
  const { loading, session, profile } = useProfileGuard();
  const [mode, setMode] = useState<RankMode>("day");
  const [day, setDay] = useState(() => startOfDay(new Date()));
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [result, setResult] = useState<{ key: string; rows: RankRow[]; error?: string } | null>(null);

  const today = startOfDay(new Date());
  const period = mode === "day" ? { start: day, end: day } : monthPeriod(month);
  const key = `${mode}|${toISODate(period.start)}|${toISODate(period.end)}`;

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    const [, s, e] = key.split("|");
    fetchRanking(fromISODate(s), fromISODate(e))
      .then((rows) => !cancelled && setResult({ key, rows }))
      .catch((err: Error) => !cancelled && setResult({ key, rows: [], error: err.message }));
    return () => {
      cancelled = true;
    };
  }, [session, key]);

  if (loading || !session || !profile) return <FullScreenLoader />;

  const loadingRows = result?.key !== key;
  const { ranked, unranked } = rankRows(result?.rows ?? [], mode);
  const isToday = isSameDay(day, today);
  const isCurrentMonth = isSameDay(month, startOfMonth(today));
  const mPeriod = monthPeriod(month);

  return (
    <main className="mx-auto w-full max-w-3xl px-5 pb-20 pt-6">
      <AppHeader name={profile.name} />

      <div className="mt-6 flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-amber-100 text-amber-600">
          <Trophy className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Ranking da família</h1>
          <p className="text-sm text-stone-500">Quem chega mais perto da própria meta ganha.</p>
        </div>
      </div>

      {/* Dia / Mês */}
      <div className="mt-6 grid grid-cols-2 rounded-xl bg-stone-200/60 p-1 text-sm font-semibold">
        {(
          [
            ["day", "Diário"],
            ["month", "Mensal"],
          ] as [RankMode, string][]
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setMode(value)}
            className={`rounded-lg py-2.5 transition ${mode === value ? "bg-white text-stone-900 shadow-sm" : "text-stone-500"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Período */}
      <div className="mt-4 flex items-center justify-between gap-2">
        <NavButton
          label="Anterior"
          onClick={() =>
            mode === "day" ? setDay((d) => addDays(d, -1)) : setMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))
          }
        >
          <ChevronLeft className="h-5 w-5" />
        </NavButton>
        <div className="min-w-0 text-center">
          <p className="truncate text-lg font-semibold first-letter:uppercase">{mode === "day" ? dayLabel(day) : monthLabel(month)}</p>
          <p className="text-xs text-stone-400">
            {mode === "day"
              ? isToday
                ? "O dia ainda não acabou — a posição muda até a última refeição"
                : shortDate(day)
              : isCurrentMonth
                ? mPeriod.includesToday
                  ? "Conta o dia de hoje"
                  : `Média de ${shortDate(mPeriod.start)} até ontem (${shortDate(mPeriod.end)})`
                : "Mês completo"}
          </p>
        </div>
        <NavButton
          label="Próximo"
          disabled={mode === "day" ? isToday : isCurrentMonth}
          onClick={() =>
            mode === "day" ? setDay((d) => addDays(d, 1)) : setMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))
          }
        >
          <ChevronRight className="h-5 w-5" />
        </NavButton>
      </div>

      {loadingRows ? (
        <div className="mt-6 space-y-3">
          <div className="shimmer h-40 rounded-3xl" />
          <div className="shimmer h-20 rounded-2xl" />
          <div className="shimmer h-20 rounded-2xl" />
        </div>
      ) : result?.error ? (
        <p className="mt-6 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-rose-100">
          Não foi possível carregar o ranking. Tente novamente.
        </p>
      ) : (
        <>
          {ranked.length >= 2 && <Podium rows={ranked.slice(0, 3)} mode={mode} />}

          <ol className="mt-6 space-y-2.5">
            {ranked.map((r) => (
              <RankCard key={r.user_id} row={r} mode={mode} />
            ))}
          </ol>

          {ranked.length === 0 && (
            <div className="mt-6 rounded-3xl border-2 border-dashed border-stone-200 bg-white/50 px-6 py-10 text-center">
              <p className="text-[15px] font-medium text-stone-700">Ninguém registrou refeições {mode === "day" ? "neste dia" : "neste mês"}.</p>
              <p className="mt-1 text-sm text-stone-400">Registre o que comeu para entrar na disputa.</p>
            </div>
          )}

          {unranked.length > 0 && (
            <div className="mt-6">
              <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-stone-400">Sem registro</h2>
              <ul className="flex flex-wrap gap-2">
                {unranked.map((r) => (
                  <li
                    key={r.user_id}
                    className="inline-flex items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-3 text-sm text-stone-500 ring-1 ring-stone-200"
                  >
                    <Avatar name={r.name} small muted />
                    {firstName(r.name)}
                    {r.is_me && <span className="text-xs text-emerald-600">(você)</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      <Card className="mt-8" title="Como funciona">
        <ul className="space-y-3 text-sm leading-relaxed text-stone-600">
          <li className="flex gap-3">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              Cada pessoa disputa contra a <b>própria meta</b> (a meta de consumo do perfil + o que gastou em exercícios e passos no
              dia). Quem quer perder, manter ou ganhar peso compete em pé de igualdade.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="mt-0.5 w-4 shrink-0 text-center text-sm">🎯</span>
            <span>
              Comeu até <b>10% acima ou abaixo</b> da meta: <b>100 pontos</b>. Depois disso perde 2,5 pontos a cada 1%
              de diferença (20% fora = 75 pts, 30% = 50 pts, 50% = 0).
            </span>
          </li>
          <li className="flex gap-3">
            <span className="mt-0.5 w-4 shrink-0 text-center text-sm">📅</span>
            <span>
              No <b>mensal</b> vale a média de todos os dias desde que a pessoa entrou — dia sem registro conta como 0.
              Ou seja: constância ganha. Empate é decidido por quem teve mais dias na meta.
            </span>
          </li>
          <li className="flex gap-3">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
            <span>Ninguém vê o que você comeu nem suas calorias — só a pontuação e o % da meta.</span>
          </li>
        </ul>
      </Card>
    </main>
  );
}

function NavButton({
  children,
  label,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50 disabled:opacity-40"
    >
      {children}
    </button>
  );
}

const firstName = (name: string) => {
  const n = name.trim().split(/\s+/)[0] ?? name;
  return n.charAt(0).toUpperCase() + n.slice(1).toLowerCase();
};

const AVATAR_COLORS = [
  "bg-emerald-100 text-emerald-700",
  "bg-sky-100 text-sky-700",
  "bg-violet-100 text-violet-700",
  "bg-rose-100 text-rose-700",
  "bg-amber-100 text-amber-700",
  "bg-teal-100 text-teal-700",
];

function Avatar({ name, small, muted }: { name: string; small?: boolean; muted?: boolean }) {
  const idx = [...name].reduce((s, c) => s + c.charCodeAt(0), 0) % AVATAR_COLORS.length;
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full font-semibold ${
        small ? "h-6 w-6 text-xs" : "h-11 w-11 text-base"
      } ${muted ? "bg-stone-100 text-stone-400" : AVATAR_COLORS[idx]}`}
      aria-hidden
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

function statusOf(r: RankRow): DayStatus {
  if (r.avg_pct == null) return "none";
  if (Math.abs(r.avg_pct - 100) <= 10) return "on";
  return r.avg_pct > 100 ? "over" : "under";
}

function Podium({ rows, mode }: { rows: RankedRow[]; mode: RankMode }) {
  // ordem visual: 2º, 1º, 3º
  const order = [rows[1], rows[0], rows[2]].filter(Boolean) as RankedRow[];
  const height = (p: number) => (p === 1 ? "h-24" : p === 2 ? "h-16" : "h-11");
  return (
    <div className="mt-6 rounded-3xl bg-gradient-to-b from-amber-50 to-white px-3 pb-0 pt-6 ring-1 ring-amber-100">
      <div className="flex items-end justify-center gap-2 sm:gap-4">
        {order.map((r) => (
          <div key={r.user_id} className="flex w-1/3 max-w-[9rem] flex-col items-center">
            <span className="text-3xl leading-none">{MEDALS[r.position - 1] ?? ""}</span>
            <span className="mt-2">
              <Avatar name={r.name} />
            </span>
            <span className="mt-1.5 max-w-full truncate text-sm font-semibold text-stone-800">
              {firstName(r.name)}
              {r.is_me && <span className="font-normal text-emerald-600"> (você)</span>}
            </span>
            <span className="text-xs tabular-nums text-stone-500">
              {mode === "day" ? `${Math.round(r.score)} pts` : `${r.score.toLocaleString("pt-BR")} pts`}
            </span>
            <div
              className={`mt-2 grid w-full place-items-center rounded-t-2xl text-lg font-bold ${height(r.position)} ${
                r.position === 1 ? "bg-amber-300/70 text-amber-900" : r.position === 2 ? "bg-stone-200 text-stone-600" : "bg-orange-200/70 text-orange-800"
              }`}
            >
              {ordinal(r.position)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function RankCard({ row: r, mode }: { row: RankedRow; mode: RankMode }) {
  const status = statusOf(r);
  const st = STATUS_STYLE[status];
  const goal = GOAL_OPTIONS.find((g) => g.value === r.goal)?.label;
  return (
    <li
      className={`flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 sm:gap-4 sm:p-4 ${
        r.is_me ? "ring-2 ring-emerald-400" : "ring-stone-200/70"
      }`}
    >
      <span className="w-8 shrink-0 text-center text-lg font-bold tabular-nums text-stone-400">
        {MEDALS[r.position - 1] ?? ordinal(r.position)}
      </span>
      <Avatar name={r.name} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold text-stone-900">
          {firstName(r.name)}
          {r.is_me && <span className="font-normal text-emerald-600"> (você)</span>}
        </p>
        <p className="truncate text-xs text-stone-400">{goal}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {mode === "day" ? (
            <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${st.chip}`}>
              {st.short} · {r.avg_pct}% da meta
            </span>
          ) : (
            <>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
                {r.days_on_target} {r.days_on_target === 1 ? "dia" : "dias"} na meta
              </span>
              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-500 ring-1 ring-stone-200">
                registrou {r.days_logged}/{r.days_counted}
              </span>
            </>
          )}
        </div>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-2xl font-semibold tabular-nums text-stone-900">
          {mode === "day" ? Math.round(r.score) : r.score.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}
        </p>
        <p className="text-xs text-stone-400">pontos</p>
      </div>
    </li>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, Trophy } from "lucide-react";
import { MEDALS, fetchRanking, monthPeriod, ordinal, rankRows, type RankedRow } from "@/lib/ranking";
import { startOfDay } from "@/lib/dates";

interface TeaserData {
  day: { me: RankedRow | undefined; total: number };
  month: { me: RankedRow | undefined; total: number };
}

/** Card na tela inicial com a sua posição no ranking da família */
export function RankingTeaser() {
  const [data, setData] = useState<TeaserData | null>(null);

  useEffect(() => {
    let cancelled = false;
    const today = startOfDay(new Date());
    const month = monthPeriod(today);
    Promise.all([fetchRanking(today, today), fetchRanking(month.start, month.end)])
      .then(([d, m]) => {
        if (cancelled) return;
        const day = rankRows(d, "day");
        const mon = rankRows(m, "month");
        setData({
          day: { me: day.ranked.find((r) => r.is_me), total: day.ranked.length },
          month: { me: mon.ranked.find((r) => r.is_me), total: mon.ranked.length },
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Link
      href="/ranking"
      className="mt-5 flex items-center gap-4 rounded-3xl bg-gradient-to-br from-amber-50 to-white p-4 ring-1 ring-amber-200/70 transition hover:ring-amber-300 sm:p-5"
    >
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-amber-100 text-amber-600">
        <Trophy className="h-6 w-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-stone-900">Ranking da família</span>
        <span className="mt-0.5 block text-sm text-stone-500">
          {!data ? (
            "Quem chegou mais perto da meta?"
          ) : (
            <>
              Hoje: <Pos row={data.day.me} total={data.day.total} empty="registre uma refeição" /> · Mês:{" "}
              <Pos row={data.month.me} total={data.month.total} empty="—" />
            </>
          )}
        </span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" />
    </Link>
  );
}

function Pos({ row, total, empty }: { row: RankedRow | undefined; total: number; empty: string }) {
  if (!row) return <span className="text-stone-400">{empty}</span>;
  return (
    <b className="font-semibold text-stone-800">
      {MEDALS[row.position - 1] ?? ""} {ordinal(row.position)} de {total}
    </b>
  );
}

import { supabase } from "./supabase";
import { addDays, endOfMonth, isSameDay, startOfDay, startOfMonth, toISODate, userTimeZone } from "./dates";
import type { Goal } from "./types";

export interface RankRow {
  user_id: string;
  name: string;
  is_me: boolean;
  goal: Goal;
  days_counted: number;
  days_logged: number;
  days_on_target: number;
  score: number;
  /** consumo médio em % da meta (dias com registro) */
  avg_pct: number | null;
}

export interface RankedRow extends RankRow {
  position: number;
}

export type RankMode = "day" | "month";

export async function fetchRanking(start: Date, end: Date): Promise<RankRow[]> {
  const { data, error } = await supabase.rpc("cc_family_ranking", {
    p_start: toISODate(start),
    p_end: toISODate(end),
    p_tz: userTimeZone(),
  });
  if (error) throw error;
  return ((data ?? []) as RankRow[]).map((r) => ({
    ...r,
    score: Number(r.score),
    avg_pct: r.avg_pct == null ? null : Number(r.avg_pct),
  }));
}

/**
 * Ordena pela pontuação (desempate: mais dias na meta, depois quem ficou mais perto de 100% da meta).
 * Quem não pode pontuar (sem registro no dia / entrou depois do período) fica fora das posições.
 */
export function rankRows(rows: RankRow[], mode: RankMode) {
  const eligible = rows.filter((r) => r.days_counted > 0);
  const isRanked = (r: RankRow) => (mode === "day" ? r.days_logged > 0 : r.days_logged > 0 || r.score > 0);
  const closeness = (r: RankRow) => (r.avg_pct == null ? 999 : Math.abs(r.avg_pct - 100));
  const sorted = eligible.filter(isRanked).sort(
    (a, b) =>
      b.score - a.score ||
      b.days_on_target - a.days_on_target ||
      closeness(a) - closeness(b) ||
      a.name.localeCompare(b.name),
  );
  const ranked: RankedRow[] = [];
  sorted.forEach((r, i) => {
    const prev = ranked[i - 1];
    const tie = prev && prev.score === r.score && prev.days_on_target === r.days_on_target;
    ranked.push({ ...r, position: tie ? prev.position : i + 1 });
  });
  const unranked = eligible.filter((r) => !isRanked(r)).sort((a, b) => a.name.localeCompare(b.name));
  return { ranked, unranked };
}

/**
 * Período do ranking mensal. No mês atual conta até ontem (o dia de hoje ainda não terminou);
 * no dia 1º, conta só hoje.
 */
export function monthPeriod(month: Date) {
  const today = startOfDay(new Date());
  const start = startOfMonth(month);
  const isCurrent = isSameDay(start, startOfMonth(today));
  let end = endOfMonth(month);
  let includesToday = false;
  if (isCurrent) {
    if (today.getDate() === 1) {
      end = today;
      includesToday = true;
    } else {
      end = addDays(today, -1);
    }
  }
  return { start, end, isCurrent, includesToday };
}

export const MEDALS = ["🥇", "🥈", "🥉"];

export function ordinal(n: number) {
  return `${n}º`;
}

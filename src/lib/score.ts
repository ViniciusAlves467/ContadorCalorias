// Pontuação de aderência à meta — mesma regra da função SQL cc_family_ranking.
//   até 10% de diferença da meta  -> 100 pontos ("na meta")
//   acima disso perde 2,5 pontos por ponto percentual (20% -> 75, 30% -> 50, 50% -> 0)
//   dia sem refeição registrada -> 0 pontos

export const ON_TARGET_TOLERANCE = 0.1;

export function dayScore(eaten: number, target: number): number {
  if (target <= 0) return 0;
  const dev = Math.abs(eaten / target - 1);
  return Math.max(0, Math.min(100, Math.round(100 - Math.max(0, dev - ON_TARGET_TOLERANCE) * 250)));
}

export type DayStatus = "on" | "over" | "under" | "none";

export function dayStatus(eaten: number | null, target: number): DayStatus {
  if (eaten == null) return "none";
  const r = eaten / target;
  if (Math.abs(r - 1) <= ON_TARGET_TOLERANCE) return "on";
  return r > 1 ? "over" : "under";
}

export const STATUS_STYLE: Record<DayStatus, { label: string; short: string; color: string; chip: string }> = {
  on: { label: "Na meta", short: "Na meta", color: "#059669", chip: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  over: { label: "Acima da meta", short: "Acima", color: "#f59e0b", chip: "bg-amber-50 text-amber-700 ring-amber-200" },
  under: { label: "Abaixo da meta", short: "Abaixo", color: "#38bdf8", chip: "bg-sky-50 text-sky-700 ring-sky-200" },
  none: { label: "Sem registro", short: "Sem registro", color: "#d6d3d1", chip: "bg-stone-100 text-stone-500 ring-stone-200" },
};

// Atividades físicas com valores de MET por intensidade
// (baseados no Compendium of Physical Activities).
// Gasto estimado = (MET − 1) × peso (kg) × horas
// Usamos "MET − 1" (gasto líquido) porque o gasto em repouso já está no gasto diário.

export type Intensity = "light" | "moderate" | "vigorous";

export interface Activity {
  key: string;
  name: string;
  emoji: string;
  group: "Academia" | "Cardio" | "Esportes" | "Outros";
  met: Record<Intensity, number>;
}

export const ACTIVITIES: Activity[] = [
  // Academia
  { key: "weights", name: "Musculação", emoji: "🏋️", group: "Academia", met: { light: 3.5, moderate: 5, vigorous: 6 } },
  { key: "functional", name: "Funcional / CrossFit", emoji: "🤸", group: "Academia", met: { light: 5, moderate: 6.5, vigorous: 8 } },
  { key: "hiit", name: "HIIT / Circuito", emoji: "🔥", group: "Academia", met: { light: 6, moderate: 8, vigorous: 9 } },
  { key: "spinning", name: "Bike ergométrica / Spinning", emoji: "🚲", group: "Academia", met: { light: 5, moderate: 7, vigorous: 8.5 } },
  { key: "elliptical", name: "Elíptico", emoji: "⚙️", group: "Academia", met: { light: 4, moderate: 5, vigorous: 6.5 } },
  { key: "rowing", name: "Remo (aparelho)", emoji: "🚣", group: "Academia", met: { light: 4.8, moderate: 7, vigorous: 8.5 } },
  { key: "stairs", name: "Escada / Step", emoji: "🪜", group: "Academia", met: { light: 4, moderate: 6, vigorous: 8.8 } },
  { key: "pilates", name: "Pilates", emoji: "🧘‍♀️", group: "Academia", met: { light: 2.8, moderate: 3.5, vigorous: 4.5 } },
  { key: "yoga", name: "Yoga", emoji: "🧘", group: "Academia", met: { light: 2.3, moderate: 3, vigorous: 4 } },
  { key: "dance", name: "Dança / Zumba", emoji: "💃", group: "Academia", met: { light: 4.5, moderate: 6, vigorous: 7.3 } },
  { key: "fight", name: "Lutas (boxe, muay thai, jiu-jitsu)", emoji: "🥊", group: "Academia", met: { light: 5.5, moderate: 7.8, vigorous: 10.3 } },
  { key: "water_aerobics", name: "Hidroginástica", emoji: "💦", group: "Academia", met: { light: 3.5, moderate: 5.3, vigorous: 6.5 } },

  // Cardio
  { key: "walk", name: "Caminhada", emoji: "🚶", group: "Cardio", met: { light: 2.8, moderate: 3.5, vigorous: 5 } },
  { key: "run", name: "Corrida", emoji: "🏃", group: "Cardio", met: { light: 7, moderate: 9.8, vigorous: 11.5 } },
  { key: "bike", name: "Ciclismo (rua)", emoji: "🚴", group: "Cardio", met: { light: 5.8, moderate: 8, vigorous: 10 } },
  { key: "swim", name: "Natação", emoji: "🏊", group: "Cardio", met: { light: 6, moderate: 8.3, vigorous: 10 } },
  { key: "jump_rope", name: "Pular corda", emoji: "🪢", group: "Cardio", met: { light: 8.8, moderate: 11.8, vigorous: 12.3 } },
  { key: "hike", name: "Trilha", emoji: "🥾", group: "Cardio", met: { light: 5.3, moderate: 6, vigorous: 7.8 } },
  { key: "skate", name: "Skate / Patins", emoji: "🛼", group: "Cardio", met: { light: 5, moderate: 7, vigorous: 9 } },

  // Esportes
  { key: "soccer", name: "Futebol", emoji: "⚽", group: "Esportes", met: { light: 5, moderate: 7, vigorous: 10 } },
  { key: "futsal", name: "Futsal / Society", emoji: "🥅", group: "Esportes", met: { light: 6, moderate: 8, vigorous: 10 } },
  { key: "volleyball", name: "Vôlei", emoji: "🏐", group: "Esportes", met: { light: 3, moderate: 4, vigorous: 6 } },
  { key: "beach_volley", name: "Vôlei de praia", emoji: "🏖️", group: "Esportes", met: { light: 5, moderate: 7, vigorous: 8 } },
  { key: "footvolley", name: "Futevôlei", emoji: "🦶", group: "Esportes", met: { light: 5, moderate: 7, vigorous: 8 } },
  { key: "beach_tennis", name: "Beach tennis", emoji: "🎾", group: "Esportes", met: { light: 5, moderate: 6.5, vigorous: 8 } },
  { key: "tennis", name: "Tênis", emoji: "🎾", group: "Esportes", met: { light: 5, moderate: 7.3, vigorous: 8 } },
  { key: "padel", name: "Padel", emoji: "🏓", group: "Esportes", met: { light: 5, moderate: 6, vigorous: 7.5 } },
  { key: "basketball", name: "Basquete", emoji: "🏀", group: "Esportes", met: { light: 4.5, moderate: 6.5, vigorous: 8 } },
  { key: "handball", name: "Handebol", emoji: "🤾", group: "Esportes", met: { light: 6, moderate: 8, vigorous: 12 } },
  { key: "surf", name: "Surfe", emoji: "🏄", group: "Esportes", met: { light: 3, moderate: 5, vigorous: 7 } },

  // Outros
  { key: "stretching", name: "Alongamento", emoji: "🙆", group: "Outros", met: { light: 2, moderate: 2.3, vigorous: 2.8 } },
  { key: "housework", name: "Faxina pesada / jardinagem", emoji: "🧹", group: "Outros", met: { light: 3, moderate: 3.5, vigorous: 4.5 } },
  { key: "play_kids", name: "Brincar com crianças (ativo)", emoji: "🧒", group: "Outros", met: { light: 2.8, moderate: 4, vigorous: 5.8 } },
];

export const INTENSITY_OPTIONS: { value: Intensity; label: string; description: string }[] = [
  { value: "light", label: "Leve", description: "Dá para conversar normalmente" },
  { value: "moderate", label: "Moderada", description: "Respiração acelerada, fala frases curtas" },
  { value: "vigorous", label: "Intensa", description: "Muito ofegante, difícil falar" },
];

export const INTENSITY_LABEL: Record<Intensity, string> = {
  light: "Leve",
  moderate: "Moderada",
  vigorous: "Intensa",
};

export const DURATION_PRESETS = [15, 30, 45, 60, 90];

export function findActivity(key: string) {
  return ACTIVITIES.find((a) => a.key === key);
}

/** Gasto líquido estimado do exercício */
export function exerciseCalories(met: number, weightKg: number, minutes: number) {
  return Math.max(0, Math.round((met - 1) * weightKg * (minutes / 60)));
}

export function formatDuration(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}

// Entende o texto lido (OCR) de uma tabela nutricional brasileira.
// Funciona com o modelo novo (RDC 429/2020: colunas "100 g | porção | %VD")
// e com o antigo ("Quantidade por porção | %VD", ex.: "120 kcal = 504 kJ").
// O OCR erra às vezes: o resultado é sempre conferido pela pessoa.

export interface LabelValues {
  kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
}

export interface ParsedLabel {
  /** tamanho da porção do rótulo (ex.: 30 g) */
  portion: number | null;
  unit: "g" | "ml";
  /** valores de UMA porção */
  perPortion: LabelValues;
  /** quantos dos 4 valores foram encontrados */
  found: number;
}

const NUM = String.raw`\d+(?:[.,]\d+)?`;

function clean(text: string) {
  return (
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      // confusões comuns do OCR dentro de números: 1O → 10, 0,O → 0,0
      .replace(/(\d)[o](?=\d|\b)/g, "$10")
      .replace(/([.,])o\b/g, "$10")
      .replace(/\bo([.,]\d)/g, "0$1")
      // "4 0 0" não acontece muito; "1 ,5" sim
      .replace(/(\d)\s+([.,])\s*(\d)/g, "$1$2$3")
  );
}

function toNumber(s: string) {
  let t = s.replace(",", ".");
  // Rótulos usam no máximo 1 casa decimal. Casas a mais quase sempre são o "g"
  // lido como 9 ou 0 ("6,2 g" → "6,29"); senão, corta o que sobrar.
  while (/\.\d{2,}$/.test(t) && /[09]$/.test(t)) t = t.slice(0, -1);
  const m = /^(\d+\.\d)\d+$/.exec(t);
  if (m) t = m[1];
  return Number(t);
}

/** Números da linha que são valores (ignora %VD com "%" e kJ). */
function lineNumbers(line: string): number[] {
  // tira unidades do cabeçalho entre parênteses: "(kcal)", "(g)" — às vezes lidas como "(9)", "(O)"
  const l = line.replace(/\([^()\d]{0,5}\)|\(\s*\d\s*\)/g, " ");
  const out: number[] = [];
  const re = new RegExp(`(${NUM})\\s*(kj|%|kcal|mg|mcg|g|ml)?`, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(l))) {
    const unit = m[2];
    if (unit === "kj" || unit === "%" || unit === "mg" || unit === "mcg") continue;
    out.push(toNumber(m[1]));
  }
  return out;
}

function findLine(lines: string[], test: (l: string) => boolean) {
  return lines.find(test) ?? null;
}

export function parseNutritionLabel(text: string): ParsedLabel {
  const lines = clean(text)
    .split(/\n+/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const all = lines.join("\n");

  // Porção: "porção: 30 g (2 colheres)", "porcao de 200 ml", "porção 30g"
  let portion: number | null = null;
  let unit: "g" | "ml" = "g";
  // o "g" às vezes vira "9": "170 9 (1 pote)"
  const pm = new RegExp(`porc[ao]o?[^0-9\\n]{0,20}(${NUM})\\s*(g|ml|9(?=\\s*[(\\n]|\\s*$))`).exec(all);
  if (pm) {
    portion = toNumber(pm[1]);
    unit = pm[2] === "ml" ? "ml" : "g";
  }

  // Coluna de 100 g / 100 ml (modelo novo)
  const header = lines.find((l) => new RegExp(`\\b100\\s*(g|ml)\\b`).test(l) && !/energ|carbo|prote|gord/.test(l));
  // Modelo novo também se reconhece pela linha de energia: 2+ números sem "kcal"
  // grudado ("400 120 6"), enquanto o antigo traz "120 kcal = 504 kj".
  const energyLine = lines.find((l) => /energ/.test(l)) ?? "";
  const energyNums = lineNumbers(energyLine.replace(/^[^0-9(]*/, ""));
  const newByEnergy = energyNums.length >= 2 && !new RegExp(`${NUM}\\s*kcal`).test(energyLine);
  const has100 = !!header || newByEnergy || /\b100\s*(g|ml)\b.*\b\d+\s*(g|ml)\b/.test(all);
  if (header && portion === null) {
    // "100 g 30 g %vd" → a porção é o outro número com g/ml
    const hm = [...header.matchAll(new RegExp(`(${NUM})\\s*(g|ml)\\b`, "g"))]
      .map((m) => ({ n: toNumber(m[1]), u: m[2] as "g" | "ml" }))
      .filter((x) => x.n !== 100);
    if (hm.length) {
      portion = hm[0].n;
      unit = hm[0].u;
    }
  }
  if (header && /\bml\b/.test(header)) unit = "ml";

  const pick = (line: string | null): number | null => {
    if (!line) return null;
    // tira o nome do nutriente e a unidade do cabeçalho
    const nums = lineNumbers(line.replace(/^[^0-9(]*/, ""));
    if (!nums.length) return null;
    if (has100) {
      const per100 = nums[0];
      const perPortion = nums.length >= 2 ? nums[1] : null;
      if (perPortion !== null && portion) {
        // Confere se a coluna da porção bate com a de 100 g. O OCR às vezes perde
        // a vírgula ("7,0" → "70"), então também testa ÷10 e ÷100.
        for (const a of [per100, per100 / 10, per100 / 100]) {
          for (const b of [perPortion, perPortion / 10]) {
            const expected = (a * portion) / 100;
            if (expected === 0 && b === 0) return 0;
            if (expected > 0 && Math.abs(b - expected) / expected <= 0.15) return round1(b);
          }
        }
        // não bate: a 2ª coluna provavelmente foi o %VD ou lixo; usa a de 100 g
        return round1((per100 * portion) / 100);
      }
      if (perPortion !== null) return perPortion;
      return portion ? round1((per100 * portion) / 100) : per100;
    }
    return nums[0];
  };

  const kcalLine = findLine(lines, (l) => /energ/.test(l));
  let kcal = pick(kcalLine);
  if (kcalLine && !has100) {
    // modelo antigo: "120 kcal = 504 kj" — pega o número junto de kcal
    const km = new RegExp(`(${NUM})\\s*kcal`).exec(kcalLine);
    if (km) kcal = toNumber(km[1]);
  }
  const carbs = pick(findLine(lines, (l) => /carbo?id?rat/.test(l)));
  const protein = pick(findLine(lines, (l) => /prote[il1]n/.test(l)));
  const fat = pick(
    findLine(lines, (l) => /gordura/.test(l) && !/satur|trans|mono|poli/.test(l)),
  );

  const perPortion: LabelValues = {
    kcal: sane(kcal, 0, 3000),
    protein_g: sane(protein, 0, 200),
    carbs_g: sane(carbs, 0, 500),
    fat_g: sane(fat, 0, 300),
  };
  fixMissingCommas(perPortion);
  const found = Object.values(perPortion).filter((v) => v !== null).length;
  if (portion !== null && (portion <= 0 || portion > 5000)) portion = null;
  // sem porção, mas com a coluna de 100 g: os valores são de 100 g
  if (portion === null && has100) portion = 100;
  return { portion, unit, perPortion, found };
}

/**
 * Calorias ≈ 4×carboidratos + 4×proteínas + 9×gorduras. Se não bater, tenta
 * dividir algum macro por 10 (vírgula que o OCR perdeu: "2,1" → "21").
 */
function fixMissingCommas(v: LabelValues) {
  const { kcal, protein_g: p, carbs_g: c, fat_g: f } = v;
  if (kcal === null || p === null || c === null || f === null || kcal < 20) return;
  const err = (pp: number, cc: number, ff: number) => Math.abs(4 * pp + 4 * cc + 9 * ff - kcal) / kcal;
  if (err(p, c, f) <= 0.2) return;
  let best = { e: err(p, c, f), p, c, f };
  for (const dp of [1, 10]) for (const dc of [1, 10]) for (const df of [1, 10]) {
    const e = err(p / dp, c / dc, f / df);
    if (e < best.e) best = { e, p: p / dp, c: c / dc, f: f / df };
  }
  if (best.e <= 0.15) {
    v.protein_g = round1(best.p);
    v.carbs_g = round1(best.c);
    v.fat_g = round1(best.f);
  }
}

function round1(n: number) {
  return Math.round(n * 10) / 10;
}

function sane(n: number | null, min: number, max: number) {
  return n === null || !Number.isFinite(n) || n < min || n > max ? null : n;
}

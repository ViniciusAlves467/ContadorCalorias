// Tabela de alimentos comuns no Brasil (valores aproximados por 100 g/ml,
// baseados na TACO/Unicamp e USDA). Usada no modo manual, sem IA.

export interface Food {
  name: string;
  portion: string; // descrição da porção caseira
  grams: number; // gramas (ou ml) da porção
  kcal: number; // por 100 g
  p: number; // proteína por 100 g
  c: number; // carboidrato por 100 g
  f: number; // gordura por 100 g
  tags?: string;
}

export const FOODS: Food[] = [
  // Arroz, feijão e acompanhamentos
  { name: "Arroz branco", portion: "colher de servir", grams: 45, kcal: 128, p: 2.5, c: 28.1, f: 0.2 },
  { name: "Arroz integral", portion: "colher de servir", grams: 45, kcal: 124, p: 2.6, c: 25.8, f: 1 },
  { name: "Feijão carioca", portion: "concha", grams: 86, kcal: 76, p: 4.8, c: 13.6, f: 0.5 },
  { name: "Feijão preto", portion: "concha", grams: 86, kcal: 77, p: 4.5, c: 14, f: 0.5 },
  { name: "Feijoada", portion: "concha", grams: 150, kcal: 117, p: 8.7, c: 11.6, f: 6.5 },
  { name: "Macarrão cozido", portion: "pegador", grams: 110, kcal: 158, p: 5.8, c: 30.9, f: 0.9, tags: "massa espaguete" },
  { name: "Lasanha", portion: "pedaço", grams: 250, kcal: 162, p: 9, c: 14, f: 8, tags: "massa" },
  { name: "Farofa", portion: "colher de sopa", grams: 15, kcal: 406, p: 2.1, c: 80, f: 9 },
  { name: "Batata cozida", portion: "unidade média", grams: 130, kcal: 52, p: 1.2, c: 11.9, f: 0.1 },
  { name: "Batata frita", portion: "porção pequena", grams: 100, kcal: 267, p: 5, c: 35.6, f: 13.1 },
  { name: "Purê de batata", portion: "colher de servir", grams: 80, kcal: 90, p: 1.9, c: 14, f: 3 },
  { name: "Mandioca cozida", portion: "pedaço", grams: 100, kcal: 125, p: 0.6, c: 30.1, f: 0.3, tags: "aipim macaxeira" },
  { name: "Cuscuz de milho", portion: "fatia", grams: 100, kcal: 113, p: 2.2, c: 25.3, f: 0.7 },
  { name: "Polenta", portion: "pedaço", grams: 100, kcal: 70, p: 1.5, c: 15, f: 0.3 },

  // Carnes, ovos e peixes
  { name: "Frango grelhado (peito)", portion: "filé", grams: 120, kcal: 159, p: 32, c: 0, f: 2.5 },
  { name: "Coxa de frango assada", portion: "unidade", grams: 100, kcal: 215, p: 28.5, c: 0, f: 10.4 },
  { name: "Frango à milanesa", portion: "filé", grams: 120, kcal: 260, p: 22, c: 12, f: 14, tags: "empanado" },
  { name: "Strogonoff de frango", portion: "concha", grams: 120, kcal: 157, p: 17, c: 3, f: 8.5 },
  { name: "Bife grelhado (patinho)", portion: "bife", grams: 100, kcal: 219, p: 35.9, c: 0, f: 7.3, tags: "carne boi" },
  { name: "Carne moída refogada", portion: "colher de servir", grams: 60, kcal: 212, p: 26.7, c: 0, f: 10.9, tags: "boi" },
  { name: "Picanha", portion: "fatia", grams: 100, kcal: 289, p: 26.4, c: 0, f: 19.5, tags: "churrasco carne" },
  { name: "Linguiça grelhada", portion: "gomo", grams: 80, kcal: 296, p: 23.2, c: 0, f: 21.3, tags: "churrasco" },
  { name: "Carne de porco (lombo)", portion: "fatia", grams: 100, kcal: 210, p: 32, c: 0, f: 8.8 },
  { name: "Tilápia grelhada", portion: "filé", grams: 120, kcal: 128, p: 26, c: 0, f: 2.7, tags: "peixe" },
  { name: "Atum em lata (água)", portion: "lata escorrida", grams: 120, kcal: 116, p: 25.5, c: 0, f: 0.8, tags: "peixe" },
  { name: "Ovo cozido", portion: "unidade", grams: 50, kcal: 146, p: 13.3, c: 0.6, f: 9.5 },
  { name: "Ovo frito", portion: "unidade", grams: 50, kcal: 240, p: 15.6, c: 1.2, f: 18.6 },
  { name: "Ovo mexido", portion: "1 ovo", grams: 60, kcal: 200, p: 12, c: 1.5, f: 16 },
  { name: "Presunto", portion: "fatia", grams: 15, kcal: 94, p: 14.3, c: 2.1, f: 2.7 },

  // Pães, cafés da manhã e lanches
  { name: "Pão francês", portion: "unidade", grams: 50, kcal: 300, p: 8, c: 58.6, f: 3.1, tags: "pão de sal" },
  { name: "Pão de forma", portion: "fatia", grams: 25, kcal: 253, p: 12, c: 44, f: 3 },
  { name: "Pão integral", portion: "fatia", grams: 25, kcal: 253, p: 9.4, c: 49.9, f: 3.7 },
  { name: "Pão de queijo", portion: "unidade média", grams: 40, kcal: 363, p: 5.1, c: 34.2, f: 24.6 },
  { name: "Tapioca", portion: "unidade (só a massa)", grams: 70, kcal: 240, p: 0, c: 60, f: 0 },
  { name: "Bolo caseiro", portion: "fatia", grams: 60, kcal: 340, p: 6, c: 55, f: 11 },
  { name: "Biscoito recheado", portion: "unidade", grams: 13, kcal: 472, p: 6.4, c: 70.5, f: 19.6, tags: "bolacha" },
  { name: "Biscoito cream cracker", portion: "unidade", grams: 6, kcal: 432, p: 10, c: 68, f: 14, tags: "bolacha água e sal" },
  { name: "Aveia em flocos", portion: "colher de sopa", grams: 15, kcal: 394, p: 13.9, c: 66.6, f: 8.5 },
  { name: "Granola", portion: "colher de sopa", grams: 15, kcal: 421, p: 10, c: 66, f: 13 },
  { name: "Queijo muçarela", portion: "fatia", grams: 20, kcal: 330, p: 22.6, c: 3, f: 25.2, tags: "mussarela" },
  { name: "Queijo minas frescal", portion: "fatia", grams: 30, kcal: 264, p: 17.4, c: 3.2, f: 20.2 },
  { name: "Requeijão", portion: "colher de sopa", grams: 30, kcal: 257, p: 9.6, c: 2.4, f: 23.4 },
  { name: "Manteiga", portion: "colher de chá", grams: 5, kcal: 726, p: 0.4, c: 0.1, f: 82.4 },
  { name: "Margarina", portion: "colher de chá", grams: 5, kcal: 596, p: 0, c: 0, f: 67 },
  { name: "Azeite / óleo", portion: "colher de sopa", grams: 13, kcal: 884, p: 0, c: 0, f: 100 },
  { name: "Pasta de amendoim", portion: "colher de sopa", grams: 15, kcal: 588, p: 25, c: 20, f: 50 },
  { name: "Whey protein", portion: "dose", grams: 30, kcal: 400, p: 80, c: 8, f: 6 },

  // Salgados e fast food
  { name: "Coxinha", portion: "unidade", grams: 80, kcal: 283, p: 9.6, c: 34.5, f: 11.8, tags: "salgado" },
  { name: "Pastel de carne", portion: "unidade", grams: 80, kcal: 388, p: 10.1, c: 43.8, f: 20.1, tags: "salgado" },
  { name: "Esfirra de carne", portion: "unidade", grams: 70, kcal: 270, p: 11, c: 35, f: 9, tags: "salgado" },
  { name: "Pizza de muçarela", portion: "fatia", grams: 110, kcal: 280, p: 12, c: 30, f: 12, tags: "mussarela" },
  { name: "Hambúrguer (sanduíche)", portion: "unidade", grams: 200, kcal: 250, p: 13, c: 28, f: 10, tags: "lanche x-burguer" },
  { name: "Cachorro-quente", portion: "unidade", grams: 150, kcal: 260, p: 9, c: 28, f: 12, tags: "lanche" },
  { name: "Misto quente", portion: "unidade", grams: 100, kcal: 290, p: 14, c: 30, f: 12, tags: "lanche" },

  // Frutas
  { name: "Banana", portion: "unidade", grams: 70, kcal: 98, p: 1.3, c: 26, f: 0.1 },
  { name: "Maçã", portion: "unidade", grams: 130, kcal: 56, p: 0.3, c: 15.2, f: 0 },
  { name: "Laranja", portion: "unidade", grams: 180, kcal: 37, p: 1, c: 8.9, f: 0.1 },
  { name: "Mamão", portion: "fatia", grams: 160, kcal: 40, p: 0.5, c: 10.4, f: 0.1 },
  { name: "Manga", portion: "unidade", grams: 200, kcal: 64, p: 0.4, c: 16.7, f: 0.3 },
  { name: "Melancia", portion: "fatia", grams: 200, kcal: 33, p: 0.9, c: 8.1, f: 0 },
  { name: "Uva", portion: "cacho pequeno", grams: 100, kcal: 53, p: 0.7, c: 13.6, f: 0.2 },
  { name: "Morango", portion: "10 unidades", grams: 100, kcal: 30, p: 0.9, c: 6.8, f: 0.3 },
  { name: "Abacate", portion: "colher de sopa", grams: 45, kcal: 96, p: 1.2, c: 6, f: 8.4 },
  { name: "Açaí na tigela", portion: "tigela média", grams: 300, kcal: 110, p: 0.7, c: 21.5, f: 3.7 },

  // Verduras e legumes
  { name: "Salada de folhas e tomate", portion: "prato de sobremesa", grams: 100, kcal: 15, p: 1, c: 3, f: 0.2, tags: "alface" },
  { name: "Brócolis cozido", portion: "porção", grams: 60, kcal: 25, p: 2.1, c: 4.4, f: 0.5 },
  { name: "Cenoura", portion: "porção", grams: 50, kcal: 34, p: 1.3, c: 7.7, f: 0.2 },
  { name: "Legumes refogados", portion: "colher de servir", grams: 80, kcal: 50, p: 1.5, c: 6, f: 2.5 },
  { name: "Sopa de legumes", portion: "prato fundo", grams: 300, kcal: 40, p: 1.5, c: 6, f: 1 },

  // Doces
  { name: "Chocolate ao leite", portion: "tablete", grams: 25, kcal: 540, p: 7.2, c: 59.6, f: 30.3 },
  { name: "Brigadeiro", portion: "unidade", grams: 20, kcal: 410, p: 3, c: 60, f: 16, tags: "doce" },
  { name: "Sorvete", portion: "bola", grams: 60, kcal: 200, p: 3.5, c: 24, f: 10 },
  { name: "Pudim", portion: "fatia", grams: 100, kcal: 250, p: 6, c: 40, f: 7, tags: "doce" },
  { name: "Açúcar", portion: "colher de chá", grams: 5, kcal: 387, p: 0, c: 99.5, f: 0 },

  // Bebidas
  { name: "Café sem açúcar", portion: "xícara", grams: 50, kcal: 2, p: 0.1, c: 0.3, f: 0 },
  { name: "Café com açúcar", portion: "xícara", grams: 50, kcal: 50, p: 0.1, c: 12, f: 0 },
  { name: "Leite integral", portion: "copo", grams: 200, kcal: 61, p: 3.2, c: 4.7, f: 3.3 },
  { name: "Leite desnatado", portion: "copo", grams: 200, kcal: 35, p: 3.4, c: 4.9, f: 0.1 },
  { name: "Café com leite", portion: "xícara grande", grams: 200, kcal: 45, p: 2, c: 5, f: 1.7 },
  { name: "Iogurte natural", portion: "pote", grams: 170, kcal: 51, p: 4.1, c: 1.9, f: 3 },
  { name: "Iogurte de frutas", portion: "pote", grams: 170, kcal: 85, p: 3, c: 13, f: 2.3 },
  { name: "Suco de laranja natural", portion: "copo", grams: 250, kcal: 45, p: 0.7, c: 10, f: 0.2 },
  { name: "Suco de caixinha", portion: "copo", grams: 200, kcal: 50, p: 0, c: 12, f: 0, tags: "néctar" },
  { name: "Refrigerante", portion: "lata", grams: 350, kcal: 42, p: 0, c: 10.5, f: 0, tags: "coca guaraná" },
  { name: "Refrigerante zero", portion: "lata", grams: 350, kcal: 0, p: 0, c: 0, f: 0, tags: "coca guaraná diet" },
  { name: "Cerveja", portion: "lata", grams: 350, kcal: 41, p: 0.3, c: 3.6, f: 0 },
  { name: "Vinho tinto", portion: "taça", grams: 150, kcal: 85, p: 0.1, c: 2.6, f: 0 },
  { name: "Água de coco", portion: "copo", grams: 300, kcal: 22, p: 0, c: 5.3, f: 0 },
];

export function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

export function searchFoods(query: string, limit = 30): Food[] {
  const q = normalize(query.trim());
  if (!q) return FOODS.slice(0, limit);
  const words = q.split(/\s+/);
  return FOODS.filter((f) => {
    const hay = normalize(`${f.name} ${f.tags ?? ""}`);
    return words.every((w) => hay.includes(w));
  }).slice(0, limit);
}

/** Nutrientes de `qty` porções do alimento */
export function nutrients(food: Food, qty: number) {
  const g = food.grams * qty;
  return {
    grams: g,
    calories: Math.round((food.kcal * g) / 100),
    protein_g: Math.round((food.p * g) / 10) / 10,
    carbs_g: Math.round((food.c * g) / 10) / 10,
    fat_g: Math.round((food.f * g) / 10) / 10,
  };
}

export function formatQty(qty: number) {
  return qty.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
}

# Calorias da Família

App web (só para a família) para:

1. **Cadastrar** sexo, nascimento, altura, peso, nível de atividade e objetivo → calcula o
   **gasto calórico diário** (Mifflin-St Jeor × fator de atividade) e uma meta de consumo.
2. **Registrar refeições por foto com reconhecimento gratuito** → um modelo de visão
   (MediaPipe / MobileNetV3 Large, ~11 MB, baixado uma vez) roda **no próprio celular** e transforma a foto numa
   “impressão digital” (vetor de 1280 números). O app compara com os pratos que a família já
   ensinou (pgvector no Supabase) e sugere “Parece com…”, com alimentos e porções; a pessoa
   escolhe a porção (metade, igual, 1,5×, 2×) e salva. Prato desconhecido → escolhe os alimentos
   uma vez e o app aprende. Toda refeição salva com foto vira um novo exemplo.
3. **Registrar exercícios** (academia, cardio, esportes…) com intensidade e duração → o gasto
   é estimado por MET: `(MET − 1) × peso (kg) × horas` e somado ao gasto e à meta do dia.
   **Passos do dia (opcional):** quem quiser anota o total de passos (do app Saúde, Google Fit,
   relógio…). Os primeiros 3.000 já estão no gasto diário; o que passar disso vira distância
   (passo ≈ 41% da altura) e gasto extra de `0,5 × peso (kg) × km` — ex.: 8.000 passos,
   82 kg, 1,78 m ≈ 151 kcal. Soma ao gasto, à meta e ao ranking, como um exercício.
4. Ver o **saldo do dia** (déficit ou superávit), macros e o gráfico dos últimos 7 dias.
5. **Ranking da família** (`/ranking`, diário e mensal): cada pessoa compete contra a própria meta.
   Até 10% da meta = 100 pts; depois perde 2,5 pts por ponto percentual; dia sem registro = 0.
   Calculado no banco pela função `cc_family_ranking` — ninguém vê o que o outro comeu.
6. **Dashboard** (`/dashboard`) filtrável por datas: médias, saldo do período, pontuação, gráfico
   consumo × meta, macros, refeições, dia da semana, alimentos frequentes, exercícios, passos e peso.
7. **Rótulo como 2ª foto:** para produtos embalados, fotografe a tabela nutricional. O texto é lido
   **no celular** (Tesseract OCR em português, gratuito; ~5 MB baixados só na primeira vez), os valores
   por porção são preenchidos e conferidos (calorias ≈ 4×carbo + 4×proteína + 9×gordura corrige
   vírgulas perdidas), e a pessoa diz quanto comeu (½, 1, 2 porções ou em gramas). Dá para usar
   só o rótulo, ou somar um item pelo rótulo a um prato reconhecido. A foto do rótulo também não é guardada.
8. **Treinar** (`/treinar`): ensinar um prato com 3–5 fotos, testar o reconhecimento e ver/apagar
   os pratos que o app conhece. O que uma pessoa ensina vale para a família toda.
9. **Tutorial em `/instalar`** para colocar o app na tela inicial (iPhone ou Android).

As fotos nunca saem do celular e não são guardadas — só a impressão digital, o nome do prato e
os alimentos (tabela `cc_food_samples`).

## Stack

- **Next.js** (App Router, TypeScript, Tailwind) — hospedado na **Vercel**
- **Supabase** — login, banco Postgres (com RLS) e Edge Functions
- **MediaPipe Tasks Vision** (gratuito, no navegador) — embeddings das fotos; o modelo fica em
  `public/models/food-embedder-large.tflite` e o wasm é copiado para `public/mediapipe` no `dev`/`build`
  (`scripts/copy-assets.mjs`)
- **Tesseract.js** (gratuito, no navegador) — leitura do rótulo; arquivos copiados para
  `public/tesseract` no `dev`/`build`
- **pgvector** — busca dos pratos parecidos (`cc_match_food`)
- **Claude API** (opcional, desligado) — análise por IA paga numa Edge Function

```
src/app/            páginas: / (hoje), /dashboard, /ranking, /treinar, /entrar, /perfil, /instalar
src/components/     telas e componentes
src/lib/            TDEE, exercícios (METs), alimentos, cliente Supabase, imagem,
                    embedder.ts (modelo de visão), foodlib.ts (biblioteca de pratos),
                    ocr.ts + nutritionLabel.ts (leitura do rótulo), steps.ts (passos)
supabase/migrations SQL do banco (tabelas cc_*, RLS)
supabase/functions  cc-analyze-meal (IA) e cc-family-signup (cadastro com código da família)
```

## Configuração

### Supabase
1. Rode os arquivos de `supabase/migrations/` em ordem no projeto.
2. Publique as funções `cc-analyze-meal` (verify JWT **ligado**) e `cc-family-signup` (verify JWT **desligado**).
3. **Código da família:** fica na tabela `cc_config` (só as Edge Functions leem). Para trocar:
   `update public.cc_config set value = 'NOVO-CODIGO' where key = 'family_code';`
4. **Reconhecimento:** as migrações `0006_food_samples.sql` e `0007_food_embedder_large.sql` ligam a extensão `vector` (schema
   `extensions`) e cria `cc_food_samples` + `cc_match_food`. Não precisa de chave nem custa nada.
   Quando não há sugestão, a pessoa escolhe os alimentos numa tabela de alimentos brasileiros
   comuns (valores TACO/USDA) ou digita as calorias do rótulo.
   **IA paga (opcional):** para voltar a usar o Claude, crie o secret `ANTHROPIC_API_KEY` em
   Edge Functions → Secrets e defina `NEXT_PUBLIC_CLAUDE_AI=on` na Vercel.
5. **Passos:** a migração `0008_steps.sql` cria `cc_steps` (um registro por pessoa por dia) e
   atualiza `cc_family_ranking` para somar o gasto extra dos passos à meta do dia.
6. **As fotos não são guardadas** (para não encher o armazenamento): servem só na hora do
   registro. Fica salvo apenas o nome, os alimentos e as calorias.
7. O acesso é controlado pela tabela `cc_members`: só quem entrou com o código da família
   consegue ver/gravar dados. Tudo usa o prefixo `cc_`, então o app convive com outro app
   no mesmo projeto.

### Vercel
Importe o repositório. As variáveis abaixo são opcionais (o código já tem os valores
públicos do projeto como padrão):

| Variável | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | chave pública (anon / publishable) |
| `NEXT_PUBLIC_CLAUDE_AI` | `on` para usar a IA paga (Claude) além do reconhecimento gratuito |

## Rodar localmente

```bash
npm install
cp .env.example .env.local   # preencha os valores
npm run dev
```

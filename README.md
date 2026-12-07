# Calorias da Família

App web (só para a família) para:

1. **Cadastrar** sexo, nascimento, altura, peso, nível de atividade e objetivo → calcula o
   **gasto calórico diário** (Mifflin-St Jeor × fator de atividade) e uma meta de consumo.
2. **Registrar refeições por foto** → a IA (Claude) identifica os alimentos e estima
   calorias, proteínas, carboidratos e gorduras. Dá para revisar/ajustar antes de salvar.
3. **Registrar exercícios** (academia, cardio, esportes…) com intensidade e duração → o gasto
   é estimado por MET: `(MET − 1) × peso (kg) × horas` e somado ao gasto e à meta do dia.
4. Ver o **saldo do dia** (déficit ou superávit), macros e o gráfico dos últimos 7 dias.
5. **Ranking da família** (`/ranking`, diário e mensal): cada pessoa compete contra a própria meta.
   Até 10% da meta = 100 pts; depois perde 2,5 pts por ponto percentual; dia sem registro = 0.
   Calculado no banco pela função `cc_family_ranking` — ninguém vê o que o outro comeu.
6. **Dashboard** (`/dashboard`) filtrável por datas: médias, saldo do período, pontuação, gráfico
   consumo × meta, macros, refeições, dia da semana, alimentos frequentes, exercícios e peso.
7. **Tutorial em `/instalar`** para colocar o app na tela inicial (iPhone ou Android).

As fotos são só analisadas e descartadas — nada é guardado no Storage.

## Stack

- **Next.js** (App Router, TypeScript, Tailwind) — hospedado na **Vercel**
- **Supabase** — login, banco Postgres (com RLS) e Edge Functions
- **Claude API** — análise das fotos (roda numa Edge Function, a chave nunca vai para o navegador)

```
src/app/            páginas: / (hoje), /dashboard, /ranking, /entrar, /perfil, /instalar
src/components/     telas e componentes
src/lib/            TDEE, exercícios (METs), alimentos, cliente Supabase, imagem
supabase/migrations SQL do banco (tabelas cc_*, RLS)
supabase/functions  cc-analyze-meal (IA) e cc-family-signup (cadastro com código da família)
```

## Configuração

### Supabase
1. Rode os arquivos de `supabase/migrations/` em ordem no projeto.
2. Publique as funções `cc-analyze-meal` (verify JWT **ligado**) e `cc-family-signup` (verify JWT **desligado**).
3. **Código da família:** fica na tabela `cc_config` (só as Edge Functions leem). Para trocar:
   `update public.cc_config set value = 'NOVO-CODIGO' where key = 'family_code';`
4. **Análise por foto com IA (opcional):** crie o secret `ANTHROPIC_API_KEY` em
   Edge Functions → Secrets. Sem ele, o app funciona no **modo manual**: a pessoa tira a foto
   (usada só como referência) e escolhe os alimentos e quantidades numa tabela de alimentos brasileiros
   comuns (valores TACO/USDA), ou digita as calorias do rótulo.
5. **As fotos não são guardadas** (para não encher o armazenamento): servem só na hora do
   registro. Fica salvo apenas o nome, os alimentos e as calorias.
6. O acesso é controlado pela tabela `cc_members`: só quem entrou com o código da família
   consegue ver/gravar dados. Tudo usa o prefixo `cc_`, então o app convive com outro app
   no mesmo projeto.

### Vercel
Importe o repositório. As variáveis abaixo são opcionais (o código já tem os valores
públicos do projeto como padrão):

| Variável | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | chave pública (anon / publishable) |

## Rodar localmente

```bash
npm install
cp .env.example .env.local   # preencha os valores
npm run dev
```

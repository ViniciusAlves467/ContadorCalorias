# Calorias da Família

App web (só para a família) para:

1. **Cadastrar** sexo, nascimento, altura, peso, nível de atividade e objetivo → calcula o
   **gasto calórico diário** (Mifflin-St Jeor × fator de atividade) e uma meta de consumo.
2. **Registrar refeições por foto** → a IA (Claude) identifica os alimentos e estima
   calorias, proteínas, carboidratos e gorduras. Dá para revisar/ajustar antes de salvar.
3. Ver o **saldo do dia** (déficit ou superávit), macros e o gráfico dos últimos 7 dias.

## Stack

- **Next.js** (App Router, TypeScript, Tailwind) — hospedado na **Vercel**
- **Supabase** — login, banco Postgres (com RLS), Storage (fotos) e Edge Functions
- **Claude API** — análise das fotos (roda numa Edge Function, a chave nunca vai para o navegador)

```
src/app/            páginas: / (painel), /entrar, /perfil
src/components/     telas e componentes
src/lib/            cálculo de TDEE, cliente Supabase, compressão de imagem
supabase/migrations SQL do banco (tabelas, RLS, bucket de fotos)
supabase/functions  cc-analyze-meal (IA) e cc-family-signup (cadastro com código da família)
```

## Configuração

### Supabase
1. Rode `supabase/migrations/0001_init.sql` no projeto.
2. Publique as funções `cc-analyze-meal` (verify JWT **ligado**) e `cc-family-signup` (verify JWT **desligado**).
3. Em **Edge Functions → Secrets**, crie:
   - `ANTHROPIC_API_KEY` — sua chave da API da Anthropic (console.anthropic.com)
   - `FAMILY_CODE` — o código que a família usa para criar conta
4. O acesso é controlado pela tabela `cc_members`: só quem entrou com o código da família
   (pela função `cc-family-signup`) consegue ver/gravar dados. Todas as tabelas, funções e o
   bucket usam o prefixo `cc_`, então o app pode conviver com outro app no mesmo projeto.

### Vercel
Importe o repositório e defina as variáveis:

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

# Iguassu Eco Hostel — Painel da Recepção

Aplicação web em tempo real para a recepção do **Iguassu Eco Hostel** centralizar a rotina diária: gestão dos **27 quartos** (com destaque para a **Casinha da Vovó**, quartos `15`, `16` e `17`), **Checklist de Saídas & Chegadas**, **Planilha de Limpeza em PDF (A4)**, **Transfers** (com agenda do dia, calendário mensal e cálculo de comissões) e **Notas** (simples e com check).

## Funcionalidades

- **Sincronização em Tempo Real (Supabase Realtime):** qualquer alteração feita em um computador da recepção aparece instantaneamente nos outros computadores sem atualizar a página.
- **27 Quartos + Casinha da Vovó (15–17):** agrupamento visual tanto no painel da recepção (Grade e Tabela) quanto na planilha PDF, mantendo o controle individual de status, toalhas, hóspedes e observações.
- **Seletor de Data & Virada de Dia ("Copiar dia anterior"):** mantém quartos em `Hóspede` como `Hóspede`, promove automaticamente quartos com `Chegada` ontem (`Vago → Check-in hoje` ou `Rotatividade`) para `Hóspede` hoje e preserva quartos `Bloqueados`.
- **PDF A4 da Governança (`jspdf` + `jspdf-autotable`):** geração client-side de alto contraste, otimizada para caber em 1 folha A4 com barra de resumo, mapeamento estrito de `Status` e `Previsão de Check-in`, destaque da Casinha da Vovó e caixas de check vetoriais (`☐`).
- **Bloqueio Leve por PIN (`VITE_APP_PIN`):** proteção simples compartilhada para os computadores da recepção.

---

## 1. Configuração do Supabase

1. Crie um projeto gratuito em [supabase.com](https://supabase.com).
2. Abra o **SQL Editor**, cole o conteúdo completo de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**.
   - Isso cria e pré-popula `rooms` (`01` a `27`, com `15–17` marcados como `Casinha da Vovó`), cria `daily_status`, ativa **Supabase Realtime** e aplica as políticas **RLS**.
3. Em **Project Settings → API**, copie:
   - **Project URL** (`VITE_SUPABASE_URL`)
   - **anon public key** (`VITE_SUPABASE_ANON_KEY`)

---

## 2. Rodando Localmente

```bash
cp .env.example .env
# Edite o arquivo .env com suas credenciais do Supabase e o PIN desejado

npm install
npm run dev
```

> **Dica:** Caso as variáveis do Supabase ainda não estejam preenchidas no `.env`, o app entra automaticamente em **Modo Local** (usando `localStorage`) para você testar toda a interface, virada de dia e geração de PDF imediatamente.

### Scripts disponíveis

- `npm run dev` — servidor de desenvolvimento Vite
- `npm test` — executa os testes unitários das regras de PDF, resumo e virada de dia
- `npm run build` — checagem TypeScript + build de produção (`dist/`)

---

## 3. Deploy Rápido na Vercel (SPA)

1. Suba esta pasta para um repositório no GitHub, GitLab ou Bitbucket.
2. Acesse [vercel.com/new](https://vercel.com/new) e importe o repositório.
3. Confirme as configurações de build (detectadas automaticamente pelo Vite):
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Em **Environment Variables**, adicione:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_APP_PIN` (PIN compartilhado da recepção)
5. Clique em **Deploy**. O arquivo [`vercel.json`](vercel.json) já garante o roteamento SPA corretamente.

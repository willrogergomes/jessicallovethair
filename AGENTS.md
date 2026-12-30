# Regras do projeto Jéssica Llovet Hair

- PWA em React 19 + TypeScript + Vite, com Supabase e Cloudflare Workers.
- Uso exclusivo da Jéssica, em português do Brasil. Código, comentários e textos em português.
- Parta sempre da `main` atualizada e crie uma branch por tarefa. Nunca faça commit ou push na `main`.
- Pull requests sempre com base `main`. Não use as branches `claude/...`.
- Telas em `src/pages`; tipos, regras e consultas em `src/lib`; estilo em `src/index.css`.
- Reaproveite as funções de `datas.ts`, `dinheiro.ts` e `formatos.ts`. Datas são texto AAAA-MM-DD.
- Use as variáveis de cor e as classes existentes. Não adicione bibliotecas sem pedir.
- Toda tela deve funcionar no celular (até 520 px) e no computador.
- Nunca edite migrations existentes. Tabela nova precisa de owner_id, RLS, política e GRANT.
- Não altere cláusulas, multas ou prazos do contrato sem aprovação do Willian.
- Nunca coloque chaves secretas ou dados reais de clientes no código, em testes ou em commits.
- Não rode deploy, `supabase db push` ou comandos destrutivos em produção.
- Antes de concluir, rode `npm run build` e `npm run lint` e diga o que foi testado.

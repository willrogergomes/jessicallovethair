# Jessica Llovet Hair

PWA de gestão para a Jessica (penteados de noivas, eventos e cursos). Funciona no celular e no computador e pode ser instalado na tela inicial.

**Stack:** React + Vite (PWA) · Supabase (banco e login) · Cloudflare Pages (hospedagem)

## Etapa 1 (pronta)
- Login da Jessica (e-mail e senha do Supabase)
- Cadastro único de pessoas: noivas, madrinhas, debutantes, formandas, alunas e outros
  - CPF (com validação), RG, nascimento, telefone, e-mail, Instagram
  - Endereço com preenchimento automático pelo CEP (ViaCEP)
- Busca por nome, CPF ou telefone e filtro por tipo
- Visual branco e rosa chá com logo genérica (trocar em `public/logo.svg` e nos PNGs de `public/`)

Próximas etapas: financeiro e cursos, agenda, cronograma em PDF, calculadora de deslocamento, contrato.

## Configurar o Supabase (uma vez)
1. Crie um projeto em https://supabase.com (plano Free).
2. No **SQL Editor**, rode o conteúdo de `supabase/migrations/0001_pessoas.sql`.
3. Em **Authentication > Users**, clique em *Add user* e crie o usuário da Jessica (e-mail e senha).
4. Em **Authentication > Sign In / Providers**, desative *Allow new users to sign up*, para ninguém mais criar conta.
5. Em **Project Settings > API**, copie a *Project URL* e a chave *anon public*.

> Os dados são protegidos por RLS: cada usuária só vê os próprios cadastros.
> O plano Free pausa o projeto após 7 dias sem uso; basta reativar no painel.

## Rodar localmente
```bash
cp .env.example .env.local   # preencha com a URL e a chave anon
npm install
npm run dev
```

## Publicar na Cloudflare Pages
1. Cloudflare > Workers & Pages > Create > Pages > *Connect to Git* e escolha este repositório.
2. Framework preset: **Vite** · Build command: `npm run build` · Output: `dist`.
3. Em *Environment variables*, adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
4. Deploy. O arquivo `public/_redirects` já faz as rotas do app funcionarem ao recarregar a página.

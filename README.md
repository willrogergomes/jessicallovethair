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

## Etapa 2 (pronta)
- **Cursos:** cadastro com valor por aluna, custo de material, vagas e carga horária, com cálculo de lucro por aluna e da turma cheia
- **Financeiro:** lançamentos com valor acertado, desconto, sinal e parcelas (Pix, dinheiro, cartão, transferência, boleto)
  - "Parcelar mensalmente até o evento" sugere o nº de parcelas e nenhuma vence depois da data do evento
  - Parcelas editáveis uma a uma; o app só salva quando a soma bate com o total
  - Resumo do mês (recebido, a receber, em atraso) e marcação de parcela paga com um toque
- **Agenda:** calendário do mês e lista do dia, com penteados, prévias, aulas e outros; status agendado, concluído ou cancelado
- **Início:** próximos 7 dias e parcelas a receber

Próximas etapas: cronograma em PDF, calculadora de deslocamento e contrato.

## Configurar o Supabase (uma vez)
As tabelas ficam em `supabase/migrations/` e são aplicadas pela integração do Supabase com o GitHub:

1. No painel do Supabase: **Project Settings > Integrations > GitHub**.
   - Working directory: `.`
   - Production branch: `main`
   - Ative **Deploy to production**.
2. A cada merge na `main`, as migrations novas são aplicadas no banco.
   (Alternativa manual: colar o arquivo `.sql` no **SQL Editor** e rodar.)
3. Em **Authentication > Users**, clique em *Add user* e crie o usuário da Jessica (e-mail e senha).
4. Em **Authentication > Sign In / Providers**, desative *Allow new users to sign up*, para ninguém mais criar conta.
   (A integração não aplica configurações de Auth, por isso esses dois passos são feitos no painel.)
5. Em **Project Settings > API**, copie a *Project URL* e a chave *anon public* para o `.env.local` e para a Cloudflare.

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

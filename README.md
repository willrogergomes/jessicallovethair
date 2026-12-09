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

## Etapa 3 (pronta)
- **Cronogramas:** horários do dia da noiva ou do evento (com sugestão pronta para editar), observações e PDF com logo e cores da marca; botão "Enviar no WhatsApp" (no celular compartilha o PDF; no computador abre o WhatsApp da cliente com o cronograma em texto e baixa o PDF)
- **Deslocamento:** consumo do carro, preço do combustível e endereço de saída ficam salvos; a calculadora soma combustível (ida e volta, várias viagens), pedágios e estacionamento, e abre a rota no Google Maps para ver a distância

Próxima etapa: contrato em PDF (aguardando o modelo da Jessica).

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

## Publicar na Cloudflare (Workers)
1. Cloudflare > Workers & Pages > Create > *Import a repository* e escolha este repositório.
2. **Production branch: `main`** · Build command: `npm run build` · Deploy command: `npx wrangler deploy` (usa o `wrangler.jsonc`).
   Só os pushes na `main` publicam o app. Se o painel apontar para outra branch, os merges não sobem.
   O Git precisa estar conectado em **Settings > Build > Git repository**. Um merge feito com o Git desconectado não gera build: depois de reconectar, faça um novo push na `main`.
3. Em **Settings > Build > Variables and secrets** (variáveis de *build*, não de runtime), adicione:
   - `VITE_SUPABASE_URL` = Project URL do Supabase
   - `VITE_SUPABASE_ANON_KEY` = chave *anon public* do Supabase
4. Deploy. As rotas do app funcionam ao recarregar graças ao `not_found_handling` do `wrangler.jsonc`.

## Local do evento e km automático
- A ficha da cliente (exceto alunas) tem **Local do evento** (nome do local, CEP e endereço), que pode ser atualizado se ela fechar outro evento. A ficha também lista os **cronogramas** dela e terá os **contratos**.
- No **Deslocamento**, escolher a cliente puxa o local do evento (ou a casa dela) e o botão **Calcular km** busca a distância de carro sozinho, de graça e sem chave:
  - [ViaCEP](https://viacep.com.br) para CEP, [Nominatim/OpenStreetMap](https://nominatim.org) para achar o endereço no mapa (máx. 1 consulta/s) e o servidor público do [OSRM](https://project-osrm.org) para a rota.
  - São serviços comunitários sem garantia. Se falharem, os km podem ser digitados à mão ou conferidos no Google Maps.

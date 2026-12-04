# Espaço Plural · Sistema de gestão

Sistema web para a agenda, as salas e os profissionais do Espaço Plural. Funciona pelo navegador, tanto no computador quanto no celular: basta abrir o endereço do sistema e entrar com e-mail e senha. Não é preciso instalar nada nem baixar aplicativo.

**Etapa 1 (pronta):** cadastro de salas, cadastro de profissionais e agenda.
Próximas etapas: financeiro, clientes e orçamentos, relatórios, segurança e backup.

## O que já funciona

- **Salas:** nome, descrição, cor na agenda, ativa/inativa e profissionais autorizados.
- **Profissionais:** nome, telefone, especialidade, serviços, dias e horários de disponibilidade, salas que pode usar, modelo de locação (hora, turno, diária, mensal ou percentual), valor combinado, forma de cobrança, início da parceria e observações.
- **Consulta por profissional:** utilizações e horas no mês, turnos, realizados/faltas/cancelados, estimativa da locação do mês conforme o modelo e histórico de utilização.
- **Agenda:** visão por dia (uma coluna por sala), semana e mês; situação (aguardando confirmação, confirmado, realizado, cancelado, não compareceu); dia da semana e período (manhã/tarde/noite) automáticos.
- **Bloqueio de conflito:** o sistema não deixa marcar duas vezes a mesma sala no mesmo horário. A trava existe na tela e também no banco de dados.
- **Avisos:** profissional fora da disponibilidade, sala não autorizada para o profissional ou profissional já ocupado no horário.
- **Histórico:** cada agendamento guarda quem alterou o quê e quando; a tela Consulta busca atendimentos por cliente, telefone, profissional, sala, situação e período, e mostra o registro de alterações.
- **WhatsApp:** botão que abre a conversa com o cliente ou o profissional.

### Regra de cálculo da locação (ajustável)

| Modelo | Como é calculado no mês |
|---|---|
| Por hora | horas reservadas (não canceladas) × valor |
| Por turno | turnos distintos usados (dia + manhã/tarde/noite) × valor |
| Diária | dias distintos usados × valor |
| Mensal | valor fixo |
| Percentual | % sobre o valor dos atendimentos realizados |

A regra está em `src/lib/util.ts` (função `estimarLocacao`) e pode ser mudada quando quiserem.

## Testar agora (modo demonstração)

Sem configurar nada, o sistema abre em **modo demonstração**, com dados de exemplo guardados apenas no navegador.

Requer o [Node.js](https://nodejs.org) (versão 20 ou mais nova) instalado no computador.

```bash
npm install
npm run dev
```

Depois abra o endereço que aparecer (normalmente http://localhost:5173).

## Colocar no ar de verdade (grátis)

### 1. Banco de dados e login (Supabase)

1. Crie uma conta em https://supabase.com e um projeto novo (região: São Paulo).
2. No menu **SQL Editor**, clique em **New query**, cole todo o conteúdo do arquivo `supabase/01_etapa1.sql` e clique em **Run**.
3. Em **Authentication > Sign In / Providers**, desligue **Allow new users to sign up** (assim ninguém de fora consegue criar conta).
4. Em **Authentication > Users > Add user > Create new user**, crie os dois acessos: Angela e recepcionista (e-mail e senha, marcando **Auto Confirm User**).
5. Em **Project Settings > API**, copie a **Project URL** e a chave **anon public**.

### 2. Site (Vercel)

1. Crie uma conta em https://vercel.com usando o GitHub.
2. Clique em **Add New > Project** e escolha o repositório `espaco-plural`.
3. Em **Environment Variables**, adicione:
   - `VITE_SUPABASE_URL` = a Project URL
   - `VITE_SUPABASE_ANON_KEY` = a chave anon public
4. Clique em **Deploy**. Ao terminar, a Vercel mostra o endereço do sistema.

Para rodar no computador já ligado ao Supabase, copie `.env.example` para `.env` e preencha os mesmos dois valores.

### 3. Usar no celular

Abra o endereço do sistema no navegador do celular (Chrome, Safari etc.) e entre com e-mail e senha. As telas se ajustam ao tamanho do celular.

Opcional: para abrir mais rápido, dá para criar um atalho na tela inicial (Chrome: menu ⋮ > **Adicionar à tela inicial**; Safari: **Compartilhar** > **Adicionar à Tela de Início**). É só um atalho para o mesmo site.

### Atenção ao plano grátis do Supabase

- O projeto **pausa depois de 7 dias sem nenhum acesso**. Com uso diário isso não acontece; se pausar, basta entrar no painel do Supabase e clicar em **Restore**.
- O plano grátis **não faz backup automático**. O backup próprio está previsto na etapa 5.

## Estrutura

```
supabase/01_etapa1.sql   banco: tabelas, bloqueio de conflito, histórico e segurança
src/lib/                 tipos, regras (util.ts) e acesso aos dados (Supabase ou demonstração)
src/pages/               telas: Agenda, Profissionais, Salas, Consulta, Login
src/components/          formulários, visões dia/semana/mês e histórico
```

Tecnologias: React, TypeScript, Vite e Supabase. O vite-plugin-pwa só permite o atalho opcional na tela inicial e carregamento mais rápido; o sistema continua sendo um site.

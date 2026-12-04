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

## Testar agora (modo demonstração)

Sem configurar nada, o sistema abre em **modo demonstração**, com dados de exemplo guardados apenas no navegador.

Requer o [Node.js](https://nodejs.org) (versão 20 ou mais nova) instalado no computador.

```bash
npm install
npm run dev
```


Para rodar no computador já ligado ao Supabase, copie `.env.example` para `.env` e preencha os mesmos dois valores.

### 3. Usar no celular

Abra o endereço do sistema no navegador do celular (Chrome, Safari etc.) e entre com e-mail e senha.

Opcional: para abrir mais rápido, dá para criar um atalho na tela inicial (Chrome: menu ⋮ > **Adicionar à tela inicial**; Safari: **Compartilhar** > **Adicionar à Tela de Início**). É só um atalho para o mesmo site.

Stack: React, TypeScript, Vite e Supabase. O vite-plugin-pwa só permite o atalho opcional na tela inicial e carregamento mais rápido; o sistema continua sendo um site.

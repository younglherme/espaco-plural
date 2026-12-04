-- =====================================================================
-- Espaço Plural - Etapa 1: salas, profissionais, agenda e histórico
-- Rode este arquivo inteiro no Supabase: SQL Editor > New query > Run.
-- =====================================================================

create extension if not exists btree_gist;

-- ---------- Tipos ----------
do $$ begin
  create type status_agendamento as enum
    ('aguardando', 'confirmado', 'realizado', 'cancelado', 'nao_compareceu');
exception when duplicate_object then null; end $$;

do $$ begin
  create type modelo_locacao as enum
    ('hora', 'turno', 'diaria', 'mensal', 'percentual');
exception when duplicate_object then null; end $$;

-- ---------- Salas ----------
create table if not exists salas (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null unique,
  descricao   text,
  cor         text not null default '#7c9a92',
  ativa       boolean not null default true,
  criado_em   timestamptz not null default now()
);

-- ---------- Profissionais ----------
-- disponibilidade: lista de {"dia": 0-6 (0 = domingo), "inicio": "08:00", "fim": "12:00"}
create table if not exists profissionais (
  id               uuid primary key default gen_random_uuid(),
  nome             text not null,
  telefone         text,
  especialidade    text,
  servicos         text[] not null default '{}',
  disponibilidade  jsonb  not null default '[]',
  modelo_locacao   modelo_locacao not null default 'hora',
  valor_combinado  numeric(10,2),
  percentual       numeric(5,2) check (percentual is null or (percentual >= 0 and percentual <= 100)),
  forma_cobranca   text,
  data_inicio      date,
  observacoes      text,
  ativo            boolean not null default true,
  criado_em        timestamptz not null default now()
);

-- Salas que cada profissional pode usar
create table if not exists profissional_salas (
  profissional_id uuid not null references profissionais(id) on delete cascade,
  sala_id         uuid not null references salas(id) on delete cascade,
  primary key (profissional_id, sala_id)
);

-- ---------- Agendamentos ----------
create table if not exists agendamentos (
  id               uuid primary key default gen_random_uuid(),
  data             date not null,
  hora_inicio      time not null,
  hora_fim         time not null,
  sala_id          uuid not null references salas(id),
  profissional_id  uuid not null references profissionais(id),
  cliente_nome     text not null,
  cliente_telefone text,
  servico          text,
  valor            numeric(10,2),
  forma_pagamento  text,
  observacoes      text,
  status           status_agendamento not null default 'aguardando',
  periodo_tempo    tsrange generated always as (tsrange(data + hora_inicio, data + hora_fim, '[)')) stored,
  criado_em        timestamptz not null default now(),
  atualizado_em    timestamptz not null default now(),
  constraint horario_valido check (hora_fim > hora_inicio),
  -- Bloqueio de conflito: a mesma sala não pode ter dois agendamentos
  -- ativos (não cancelados) com horários que se sobrepõem.
  constraint sala_sem_conflito exclude using gist
    (sala_id with =, periodo_tempo with &&) where (status <> 'cancelado')
);

create index if not exists agendamentos_data_idx on agendamentos (data);
create index if not exists agendamentos_prof_idx on agendamentos (profissional_id, data);
create index if not exists agendamentos_cliente_idx on agendamentos (lower(cliente_nome));

create or replace function tocar_atualizado_em() returns trigger
language plpgsql as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

drop trigger if exists agendamentos_atualizado_em on agendamentos;
create trigger agendamentos_atualizado_em before update on agendamentos
  for each row execute function tocar_atualizado_em();

-- ---------- Histórico de alterações ----------
create table if not exists historico (
  id            bigint generated always as identity primary key,
  tabela        text not null,
  registro_id   uuid not null,
  acao          text not null,            -- criado | alterado | excluido
  antes         jsonb,
  depois        jsonb,
  usuario_id    uuid,
  usuario_email text,
  criado_em     timestamptz not null default now()
);
create index if not exists historico_registro_idx on historico (tabela, registro_id, criado_em desc);

create or replace function registrar_historico() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_claims jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  v_uid    uuid  := (v_claims ->> 'sub')::uuid;
  v_email  text  := v_claims ->> 'email';
begin
  if tg_op = 'INSERT' then
    insert into historico (tabela, registro_id, acao, depois, usuario_id, usuario_email)
    values (tg_table_name, new.id, 'criado', to_jsonb(new), v_uid, v_email);
    return new;
  elsif tg_op = 'UPDATE' then
    if to_jsonb(old) - 'atualizado_em' = to_jsonb(new) - 'atualizado_em' then
      return new;
    end if;
    insert into historico (tabela, registro_id, acao, antes, depois, usuario_id, usuario_email)
    values (tg_table_name, new.id, 'alterado', to_jsonb(old), to_jsonb(new), v_uid, v_email);
    return new;
  else
    insert into historico (tabela, registro_id, acao, antes, usuario_id, usuario_email)
    values (tg_table_name, old.id, 'excluido', to_jsonb(old), v_uid, v_email);
    return old;
  end if;
end $$;

drop trigger if exists hist_agendamentos on agendamentos;
create trigger hist_agendamentos after insert or update or delete on agendamentos
  for each row execute function registrar_historico();
drop trigger if exists hist_profissionais on profissionais;
create trigger hist_profissionais after insert or update or delete on profissionais
  for each row execute function registrar_historico();
drop trigger if exists hist_salas on salas;
create trigger hist_salas after insert or update or delete on salas
  for each row execute function registrar_historico();

-- ---------- Segurança (RLS) ----------
-- Somente usuárias logadas (Angela e recepcionista) acessam os dados.
alter table salas              enable row level security;
alter table profissionais      enable row level security;
alter table profissional_salas enable row level security;
alter table agendamentos       enable row level security;
alter table historico          enable row level security;

do $$
declare t text;
begin
  foreach t in array array['salas','profissionais','profissional_salas','agendamentos'] loop
    execute format('drop policy if exists "usuarias logadas" on %I', t);
    execute format('create policy "usuarias logadas" on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- histórico: só leitura pelo app (quem escreve é o gatilho)
drop policy if exists "usuarias leem historico" on historico;
create policy "usuarias leem historico" on historico for select to authenticated using (true);

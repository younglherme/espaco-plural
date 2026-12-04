import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { ConflitoError, type Agendamento, type FiltroBusca, type HistoricoItem, type Novo, type Profissional, type Repo, type Sala } from './types'
import { hhmm } from './util'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null

function falha(error: { code?: string; message: string } | null): never {
  if (error?.code === '23P01') {
    throw new ConflitoError('Esta sala já está ocupada nesse horário. Escolha outro horário ou outra sala.')
  }
  if (error?.code === '23505') throw new Error('Já existe um cadastro com esse nome.')
  throw new Error(error?.message ?? 'Erro desconhecido')
}

const num = (v: unknown) => (v == null ? null : Number(v))

const normAg = (r: Record<string, unknown>): Agendamento =>
  ({
    ...(r as unknown as Agendamento),
    hora_inicio: hhmm(r.hora_inicio as string),
    hora_fim: hhmm(r.hora_fim as string),
    valor: num(r.valor),
  })

const normProf = (r: Record<string, unknown>): Profissional => {
  const { profissional_salas, ...resto } = r as { profissional_salas?: { sala_id: string }[] }
  return {
    ...(resto as unknown as Profissional),
    valor_combinado: num(r.valor_combinado),
    percentual: num(r.percentual),
    salas: (profissional_salas ?? []).map((x) => x.sala_id),
  }
}

const CAMPOS_AG = 'id,data,hora_inicio,hora_fim,sala_id,profissional_id,cliente_nome,cliente_telefone,servico,valor,forma_pagamento,observacoes,status,criado_em,atualizado_em'

export function criarSupabaseRepo(sb: SupabaseClient): Repo {
  return {
    modo: 'supabase',

    async listSalas() {
      const { data, error } = await sb.from('salas').select('*').order('nome')
      if (error) falha(error)
      return data as Sala[]
    },

    async saveSala(s) {
      const { id, ...campos } = s
      const q = id ? sb.from('salas').update(campos).eq('id', id) : sb.from('salas').insert(campos)
      const { data, error } = await q.select().single()
      if (error) falha(error)
      return data as Sala
    },

    async listProfissionais() {
      const { data, error } = await sb.from('profissionais').select('*, profissional_salas(sala_id)').order('nome')
      if (error) falha(error)
      return (data ?? []).map(normProf)
    },

    async saveProfissional(p: Novo<Profissional>) {
      const { id, salas, ...campos } = p
      const q = id ? sb.from('profissionais').update(campos).eq('id', id) : sb.from('profissionais').insert(campos)
      const { data, error } = await q.select().single()
      if (error) falha(error)
      const pid = (data as Profissional).id
      const del = await sb.from('profissional_salas').delete().eq('profissional_id', pid)
      if (del.error) falha(del.error)
      if (salas.length) {
        const ins = await sb.from('profissional_salas').insert(salas.map((sala_id) => ({ profissional_id: pid, sala_id })))
        if (ins.error) falha(ins.error)
      }
      return normProf({ ...data, profissional_salas: salas.map((sala_id) => ({ sala_id })) })
    },

    async listAgendamentos(de, ate) {
      const { data, error } = await sb.from('agendamentos').select(CAMPOS_AG).gte('data', de).lte('data', ate).order('data').order('hora_inicio')
      if (error) falha(error)
      return (data ?? []).map(normAg)
    },

    async buscarAgendamentos(f: FiltroBusca) {
      let q = sb.from('agendamentos').select(CAMPOS_AG)
      if (f.texto?.trim()) {
        const t = f.texto.trim().replace(/[%,()]/g, ' ')
        q = q.or(`cliente_nome.ilike.%${t}%,cliente_telefone.ilike.%${t}%,servico.ilike.%${t}%`)
      }
      if (f.profissional_id) q = q.eq('profissional_id', f.profissional_id)
      if (f.sala_id) q = q.eq('sala_id', f.sala_id)
      if (f.status) q = q.eq('status', f.status)
      if (f.de) q = q.gte('data', f.de)
      if (f.ate) q = q.lte('data', f.ate)
      const { data, error } = await q.order('data', { ascending: false }).order('hora_inicio', { ascending: false }).limit(300)
      if (error) falha(error)
      return (data ?? []).map(normAg)
    },

    async saveAgendamento(a) {
      const { id, criado_em: _c, atualizado_em: _u, ...campos } = a
      const q = id ? sb.from('agendamentos').update(campos).eq('id', id) : sb.from('agendamentos').insert(campos)
      const { data, error } = await q.select(CAMPOS_AG).single()
      if (error) falha(error)
      return normAg(data)
    },

    async historico(tabela, id) {
      const { data, error } = await sb.from('historico').select('*').eq('tabela', tabela).eq('registro_id', id).order('criado_em', { ascending: false })
      if (error) falha(error)
      return data as HistoricoItem[]
    },

    async historicoRecente(limite) {
      const { data, error } = await sb.from('historico').select('*').order('criado_em', { ascending: false }).limit(limite)
      if (error) falha(error)
      return data as HistoricoItem[]
    },
  }
}

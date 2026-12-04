export type Status = 'aguardando' | 'confirmado' | 'realizado' | 'cancelado' | 'nao_compareceu'
export type Modelo = 'hora' | 'turno' | 'diaria' | 'mensal' | 'percentual'

export interface Sala {
  id: string
  nome: string
  descricao: string | null
  cor: string
  ativa: boolean
}

export interface Disponibilidade {
  dia: number // 0 = domingo ... 6 = sábado
  inicio: string // HH:MM
  fim: string
}

export interface Profissional {
  id: string
  nome: string
  telefone: string | null
  especialidade: string | null
  servicos: string[]
  disponibilidade: Disponibilidade[]
  modelo_locacao: Modelo
  valor_combinado: number | null
  percentual: number | null
  forma_cobranca: string | null
  data_inicio: string | null
  observacoes: string | null
  ativo: boolean
  salas: string[] // ids das salas autorizadas
}

export interface Agendamento {
  id: string
  data: string // yyyy-MM-dd
  hora_inicio: string // HH:MM
  hora_fim: string
  sala_id: string
  profissional_id: string
  cliente_nome: string
  cliente_telefone: string | null
  servico: string | null
  valor: number | null
  forma_pagamento: string | null
  observacoes: string | null
  status: Status
  criado_em?: string
  atualizado_em?: string
}

export interface HistoricoItem {
  id: number | string
  tabela: string
  registro_id: string
  acao: 'criado' | 'alterado' | 'excluido'
  antes: Record<string, unknown> | null
  depois: Record<string, unknown> | null
  usuario_email: string | null
  criado_em: string
}

export interface FiltroBusca {
  texto?: string
  profissional_id?: string
  sala_id?: string
  status?: Status | ''
  de?: string
  ate?: string
}

export type Novo<T extends { id: string }> = Omit<T, 'id'> & { id?: string }

export interface Repo {
  modo: 'supabase' | 'demo'
  listSalas(): Promise<Sala[]>
  saveSala(s: Novo<Sala>): Promise<Sala>
  listProfissionais(): Promise<Profissional[]>
  saveProfissional(p: Novo<Profissional>): Promise<Profissional>
  listAgendamentos(de: string, ate: string): Promise<Agendamento[]>
  buscarAgendamentos(f: FiltroBusca): Promise<Agendamento[]>
  saveAgendamento(a: Novo<Agendamento>): Promise<Agendamento>
  historico(tabela: string, id: string): Promise<HistoricoItem[]>
  historicoRecente(limite: number): Promise<HistoricoItem[]>
}

export class ConflitoError extends Error {}

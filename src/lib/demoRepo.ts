import { addDays, startOfWeek } from 'date-fns'
import { ConflitoError, type Agendamento, type HistoricoItem, type Profissional, type Repo, type Sala } from './types'
import { conflitosDeSala, iso } from './util'

// Modo demonstração: os dados ficam somente neste navegador (localStorage).
const CHAVE = 'espaco-plural-demo-v1'

interface Banco {
  salas: Sala[]
  profissionais: Profissional[]
  agendamentos: Agendamento[]
  historico: HistoricoItem[]
}

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))
const agora = () => new Date().toISOString()

function semente(): Banco {
  const salas: Sala[] = [
    { id: uid(), nome: 'Sala 1', descricao: 'Consultório com maca', cor: '#7c9a92', ativa: true },
    { id: uid(), nome: 'Sala 2', descricao: 'Atendimento individual', cor: '#c48b6c', ativa: true },
    { id: uid(), nome: 'Sala 3', descricao: 'Sala ampla para grupos', cor: '#8a7fb5', ativa: true },
  ]
  const util = [1, 2, 3, 4, 5]
  const profissionais: Profissional[] = [
    { id: uid(), nome: 'Mariana Souza', telefone: '(11) 98888-1111', especialidade: 'Psicologia', servicos: ['Psicoterapia', 'Avaliação'], disponibilidade: util.map((dia) => ({ dia, inicio: '08:00', fim: '12:00' })), modelo_locacao: 'hora', valor_combinado: 35, percentual: null, forma_cobranca: 'Mensal, até o dia 10', data_inicio: '2025-03-01', observacoes: null, ativo: true, salas: [salas[0].id, salas[1].id] },
    { id: uid(), nome: 'Carlos Lima', telefone: '(11) 97777-2222', especialidade: 'Fisioterapia', servicos: ['Fisioterapia', 'Pilates'], disponibilidade: [2, 4].map((dia) => ({ dia, inicio: '13:00', fim: '19:00' })), modelo_locacao: 'turno', valor_combinado: 120, percentual: null, forma_cobranca: 'Semanal', data_inicio: '2025-06-15', observacoes: null, ativo: true, salas: [salas[0].id, salas[2].id] },
    { id: uid(), nome: 'Fernanda Alves', telefone: '(11) 96666-3333', especialidade: 'Nutrição', servicos: ['Consulta nutricional'], disponibilidade: [1, 3, 5].map((dia) => ({ dia, inicio: '09:00', fim: '18:00' })), modelo_locacao: 'percentual', valor_combinado: null, percentual: 30, forma_cobranca: 'Repasse mensal', data_inicio: '2026-01-10', observacoes: null, ativo: true, salas: [salas[1].id] },
  ]
  const seg = startOfWeek(new Date(), { weekStartsOn: 1 })
  const [m, c, f] = profissionais
  const ag = (dia: number, ini: string, fim: string, sala: Sala, p: Profissional, cliente: string, servico: string, valor: number, status: Agendamento['status']): Agendamento => ({
    id: uid(), data: iso(addDays(seg, dia)), hora_inicio: ini, hora_fim: fim, sala_id: sala.id, profissional_id: p.id,
    cliente_nome: cliente, cliente_telefone: '(11) 90000-0000', servico, valor, forma_pagamento: 'Pix', observacoes: null, status, criado_em: agora(), atualizado_em: agora(),
  })
  const agendamentos = [
    ag(0, '08:00', '09:00', salas[0], m, 'Paula R.', 'Psicoterapia', 180, 'realizado'),
    ag(0, '09:00', '10:00', salas[0], m, 'João P.', 'Psicoterapia', 180, 'realizado'),
    ag(0, '10:00', '11:00', salas[1], f, 'Luciana M.', 'Consulta nutricional', 250, 'nao_compareceu'),
    ag(1, '14:00', '15:00', salas[2], c, 'Roberto S.', 'Pilates', 120, 'confirmado'),
    ag(1, '15:00', '16:00', salas[2], c, 'Ana C.', 'Fisioterapia', 150, 'confirmado'),
    ag(2, '08:00', '09:00', salas[0], m, 'Paula R.', 'Psicoterapia', 180, 'confirmado'),
    ag(2, '09:30', '10:30', salas[1], f, 'Marcos T.', 'Consulta nutricional', 250, 'aguardando'),
    ag(3, '13:00', '14:00', salas[0], c, 'Helena B.', 'Fisioterapia', 150, 'aguardando'),
    ag(3, '10:00', '11:00', salas[1], m, 'João P.', 'Psicoterapia', 180, 'cancelado'),
    ag(4, '11:00', '12:00', salas[1], f, 'Sofia N.', 'Consulta nutricional', 250, 'aguardando'),
  ]
  const historico: HistoricoItem[] = agendamentos.map((a, i) => ({ id: i + 1, tabela: 'agendamentos', registro_id: a.id, acao: 'criado', antes: null, depois: a as unknown as Record<string, unknown>, usuario_email: 'demonstracao', criado_em: agora() }))
  return { salas, profissionais, agendamentos, historico }
}

function ler(): Banco {
  try {
    const raw = localStorage.getItem(CHAVE)
    if (raw) return JSON.parse(raw) as Banco
  } catch { /* sem armazenamento: usa dados novos */ }
  const b = semente()
  gravar(b)
  return b
}
function gravar(b: Banco) {
  try { localStorage.setItem(CHAVE, JSON.stringify(b)) } catch { /* ignora */ }
}

const copia = <T,>(x: T): T => JSON.parse(JSON.stringify(x))

function registrar(b: Banco, tabela: string, antes: object | undefined, depois: { id: string }) {
  b.historico.push({
    id: b.historico.length + 1, tabela, registro_id: depois.id, acao: antes ? 'alterado' : 'criado',
    antes: (antes ?? null) as Record<string, unknown> | null, depois: copia(depois) as unknown as Record<string, unknown>,
    usuario_email: 'demonstracao', criado_em: agora(),
  })
}

function salvar<T extends { id: string }>(b: Banco, tabela: 'salas' | 'profissionais' | 'agendamentos', item: Omit<T, 'id'> & { id?: string }): T {
  const lista = b[tabela] as unknown as T[]
  const idx = item.id ? lista.findIndex((x) => x.id === item.id) : -1
  const novo = { ...item, id: item.id ?? uid() } as T
  if (idx >= 0) {
    const antes = copia(lista[idx])
    lista[idx] = novo
    registrar(b, tabela, antes, novo)
  } else {
    lista.push(novo)
    registrar(b, tabela, undefined, novo)
  }
  gravar(b)
  return copia(novo)
}

export function criarDemoRepo(): Repo {
  const ordenar = (a: Agendamento, b: Agendamento) => (a.data + a.hora_inicio).localeCompare(b.data + b.hora_inicio)
  return {
    modo: 'demo',
    async listSalas() { return copia(ler().salas).sort((a, b) => a.nome.localeCompare(b.nome)) },
    async saveSala(s) {
      const b = ler()
      if (b.salas.some((x) => x.nome.trim().toLowerCase() === s.nome.trim().toLowerCase() && x.id !== s.id)) throw new Error('Já existe uma sala com esse nome.')
      return salvar<Sala>(b, 'salas', s)
    },
    async listProfissionais() { return copia(ler().profissionais).sort((a, b) => a.nome.localeCompare(b.nome)) },
    async saveProfissional(p) { return salvar<Profissional>(ler(), 'profissionais', p) },
    async listAgendamentos(de, ate) { return copia(ler().agendamentos.filter((a) => a.data >= de && a.data <= ate)).sort(ordenar) },
    async buscarAgendamentos(f) {
      const t = f.texto?.trim().toLowerCase()
      return copia(ler().agendamentos.filter((a) =>
        (!t || [a.cliente_nome, a.cliente_telefone, a.servico].some((v) => v?.toLowerCase().includes(t))) &&
        (!f.profissional_id || a.profissional_id === f.profissional_id) &&
        (!f.sala_id || a.sala_id === f.sala_id) &&
        (!f.status || a.status === f.status) &&
        (!f.de || a.data >= f.de) && (!f.ate || a.data <= f.ate),
      )).sort((a, b) => ordenar(b, a)).slice(0, 300)
    },
    async saveAgendamento(a) {
      const b = ler()
      if (a.hora_fim <= a.hora_inicio) throw new Error('O horário de término deve ser depois do início.')
      if (conflitosDeSala(a, b.agendamentos).length) throw new ConflitoError('Esta sala já está ocupada nesse horário. Escolha outro horário ou outra sala.')
      return salvar<Agendamento>(b, 'agendamentos', { ...a, criado_em: a.criado_em ?? agora(), atualizado_em: agora() })
    },
    async historico(tabela, id) { return copia(ler().historico.filter((h) => h.tabela === tabela && h.registro_id === id)).reverse() },
    async historicoRecente(limite) { return copia(ler().historico).reverse().slice(0, limite) },
  }
}

export function apagarDemo() {
  try { localStorage.removeItem(CHAVE) } catch { /* ignora */ }
}

import { format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import type { Agendamento, Modelo, Profissional, Status } from './types'

export const HORA_ABRE = 7
export const HORA_FECHA = 22

export const STATUS: Record<Status, { label: string; cor: string }> = {
  aguardando: { label: 'Aguardando confirmação', cor: '#d9a441' },
  confirmado: { label: 'Confirmado', cor: '#4f86c6' },
  realizado: { label: 'Realizado', cor: '#4c9a6a' },
  cancelado: { label: 'Cancelado', cor: '#9b9b9b' },
  nao_compareceu: { label: 'Não compareceu', cor: '#c4574f' },
}
export const STATUS_LISTA = Object.keys(STATUS) as Status[]

export const MODELOS: Record<Modelo, string> = {
  hora: 'Por hora',
  turno: 'Por turno',
  diaria: 'Diária',
  mensal: 'Mensal',
  percentual: 'Percentual',
}

export const FORMAS_PAGAMENTO = ['Pix', 'Dinheiro', 'Débito', 'Crédito', 'Transferência']
export const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
export const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

export const paraMin = (h: string) => {
  const [hh, mm] = h.split(':').map(Number)
  return hh * 60 + (mm || 0)
}
export const deMin = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
export const hhmm = (t: string) => t.slice(0, 5)

export function periodoDoDia(hora: string): 'Manhã' | 'Tarde' | 'Noite' {
  const m = paraMin(hora)
  if (m < 12 * 60) return 'Manhã'
  if (m < 18 * 60) return 'Tarde'
  return 'Noite'
}

export const iso = (d: Date) => format(d, 'yyyy-MM-dd')
export const dataLonga = (d: string) => format(parseISO(d), "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR })
export const dataCurta = (d: string) => format(parseISO(d), 'dd/MM/yyyy')
export const diaSemana = (d: string) => DIAS_SEMANA[parseISO(d).getDay()]
export const fmt = (d: Date, f: string) => format(d, f, { locale: ptBR })

export const dinheiro = (v: number | null | undefined) =>
  v == null ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export const ativo = (a: Agendamento) => a.status !== 'cancelado'

export const sobrepoe = (a: Pick<Agendamento, 'data' | 'hora_inicio' | 'hora_fim'>, b: Pick<Agendamento, 'data' | 'hora_inicio' | 'hora_fim'>) =>
  a.data === b.data && paraMin(a.hora_inicio) < paraMin(b.hora_fim) && paraMin(b.hora_inicio) < paraMin(a.hora_fim)

/** Agendamentos ativos na mesma sala que se sobrepõem ao horário informado. */
export function conflitosDeSala(a: Pick<Agendamento, 'data' | 'hora_inicio' | 'hora_fim' | 'sala_id' | 'status'> & { id?: string }, lista: Agendamento[]) {
  if (a.status === 'cancelado') return []
  return lista.filter((b) => b.id !== a.id && ativo(b) && b.sala_id === a.sala_id && sobrepoe(a, b))
}

export const duracaoHoras = (a: Agendamento) => (paraMin(a.hora_fim) - paraMin(a.hora_inicio)) / 60

export function linkWhatsApp(telefone: string | null | undefined, texto?: string) {
  if (!telefone) return null
  let n = telefone.replace(/\D/g, '')
  if (n.length < 10) return null
  if (!n.startsWith('55')) n = '55' + n
  return `https://wa.me/${n}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`
}

/**
 * Estimativa do valor de locação devido ao Espaço no período.
 * Regra inicial (pode ser ajustada):
 *  - hora: horas reservadas (não canceladas) × valor
 *  - turno: nº de turnos distintos (dia + manhã/tarde/noite) × valor
 *  - diária: nº de dias distintos × valor
 *  - mensal: valor fixo
 *  - percentual: % sobre o valor dos atendimentos realizados
 */
export function estimarLocacao(p: Profissional, ags: Agendamento[]) {
  const usados = ags.filter(ativo)
  const valor = p.valor_combinado ?? 0
  switch (p.modelo_locacao) {
    case 'hora': {
      const h = usados.reduce((s, a) => s + duracaoHoras(a), 0)
      return { valor: h * valor, base: `${h.toLocaleString('pt-BR')} h × ${dinheiro(valor)}` }
    }
    case 'turno': {
      const n = new Set(usados.map((a) => a.data + periodoDoDia(a.hora_inicio))).size
      return { valor: n * valor, base: `${n} turno(s) × ${dinheiro(valor)}` }
    }
    case 'diaria': {
      const n = new Set(usados.map((a) => a.data)).size
      return { valor: n * valor, base: `${n} diária(s) × ${dinheiro(valor)}` }
    }
    case 'mensal':
      return { valor, base: 'valor mensal fixo' }
    case 'percentual': {
      const pct = p.percentual ?? 0
      const total = ags.filter((a) => a.status === 'realizado').reduce((s, a) => s + (a.valor ?? 0), 0)
      return { valor: (total * pct) / 100, base: `${pct}% de ${dinheiro(total)} em atendimentos realizados` }
    }
  }
}

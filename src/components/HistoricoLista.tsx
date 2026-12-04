import { format, parseISO } from 'date-fns'
import { useDados } from '../lib/dados'
import type { HistoricoItem } from '../lib/types'
import { STATUS, dataCurta, dinheiro } from '../lib/util'

const ROTULOS: Record<string, string> = {
  data: 'Data', hora_inicio: 'Início', hora_fim: 'Término', sala_id: 'Sala', profissional_id: 'Profissional',
  cliente_nome: 'Cliente', cliente_telefone: 'Telefone', servico: 'Serviço', valor: 'Valor', forma_pagamento: 'Forma de pagamento',
  observacoes: 'Observações', status: 'Situação', nome: 'Nome', descricao: 'Descrição', ativa: 'Ativa', ativo: 'Ativo', cor: 'Cor',
  telefone: 'Telefone', especialidade: 'Especialidade', servicos: 'Serviços', disponibilidade: 'Disponibilidade', modelo_locacao: 'Modelo de locação',
  valor_combinado: 'Valor combinado', percentual: 'Percentual', forma_cobranca: 'Forma de cobrança', data_inicio: 'Início da parceria',
}
const IGNORAR = new Set(['id', 'criado_em', 'atualizado_em', 'periodo_tempo', 'salas'])

export function useFormatarValor() {
  const { sala, prof } = useDados()
  return (campo: string, v: unknown): string => {
    if (v == null || v === '') return '—'
    if (campo === 'sala_id') return sala(String(v))?.nome ?? '?'
    if (campo === 'profissional_id') return prof(String(v))?.nome ?? '?'
    if (campo === 'status') return STATUS[v as keyof typeof STATUS]?.label ?? String(v)
    if (campo === 'valor' || campo === 'valor_combinado') return dinheiro(Number(v))
    if (campo === 'data' || campo === 'data_inicio') return dataCurta(String(v))
    if (campo === 'hora_inicio' || campo === 'hora_fim') return String(v).slice(0, 5)
    if (typeof v === 'boolean') return v ? 'sim' : 'não'
    if (Array.isArray(v)) return v.length ? (typeof v[0] === 'object' ? `${v.length} item(ns)` : v.join(', ')) : '—'
    return String(v)
  }
}

export function mudancas(h: HistoricoItem) {
  if (h.acao !== 'alterado' || !h.antes || !h.depois) return []
  return Object.keys(h.depois)
    .filter((k) => !IGNORAR.has(k) && JSON.stringify(h.antes![k]) !== JSON.stringify(h.depois![k]))
    .map((k) => ({ campo: k, rotulo: ROTULOS[k] ?? k, antes: h.antes![k], depois: h.depois![k] }))
}

export const quando = (h: HistoricoItem) => format(parseISO(h.criado_em), "dd/MM/yyyy 'às' HH:mm")

export default function HistoricoLista({ itens }: { itens: HistoricoItem[] }) {
  const f = useFormatarValor()
  if (!itens.length) return <p className="pequeno suave">Sem registros.</p>
  return (
    <ul className="historico">
      {itens.map((h) => (
        <li key={h.id}>
          <div className="pequeno suave">{quando(h)}{h.usuario_email ? ` · ${h.usuario_email}` : ''}</div>
          {h.acao === 'criado' && <div>Registro criado</div>}
          {h.acao === 'excluido' && <div>Registro excluído</div>}
          {mudancas(h).map((m) => (
            <div key={m.campo}><strong>{m.rotulo}:</strong> {f(m.campo, m.antes)} → {f(m.campo, m.depois)}</div>
          ))}
        </li>
      ))}
    </ul>
  )
}

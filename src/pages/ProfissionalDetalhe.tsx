import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { addMonths, endOfMonth, parseISO, startOfMonth } from 'date-fns'
import AgendamentoForm from '../components/AgendamentoForm'
import ProfissionalForm from '../components/ProfissionalForm'
import { useDados } from '../lib/dados'
import { repo } from '../lib/repo'
import type { Agendamento, Novo } from '../lib/types'
import { STATUS, ativo, dataCurta, dinheiro, duracaoHoras, estimarLocacao, fmt, iso, linkWhatsApp, periodoDoDia } from '../lib/util'
import { resumoDisponibilidade, resumoModelo } from './Profissionais'

export default function ProfissionalDetalhe() {
  const { id } = useParams()
  const { prof, sala, recarregar } = useDados()
  const p = prof(id ?? '')
  const [mes, setMes] = useState(iso(startOfMonth(new Date())))
  const [ags, setAgs] = useState<Agendamento[]>([])
  const [editando, setEditando] = useState(false)
  const [aberto, setAberto] = useState<Novo<Agendamento> | null>(null)
  const [versao, setVersao] = useState(0)

  useEffect(() => {
    if (!p) return
    repo.buscarAgendamentos({ profissional_id: p.id, de: mes, ate: iso(endOfMonth(parseISO(mes))) })
      .then((l) => setAgs(l.reverse())).catch(() => setAgs([]))
  }, [p?.id, mes, versao])

  if (!p) return <p className="vazio">Profissional não encontrado. <Link to="/profissionais">Voltar</Link></p>

  const usados = ags.filter(ativo)
  const horas = usados.reduce((s, a) => s + duracaoHoras(a), 0)
  const turnos = new Set(usados.map((a) => a.data + periodoDoDia(a.hora_inicio))).size
  const conta = (st: Agendamento['status']) => ags.filter((a) => a.status === st).length
  const loc = estimarLocacao(p, ags)
  const zap = linkWhatsApp(p.telefone)

  return (
    <section>
      <p><Link to="/profissionais">‹ Profissionais</Link></p>
      <div className="cabecalho">
        <div>
          <h1>{p.nome}</h1>
          <p className="suave">{p.especialidade}{p.telefone ? ` · ${p.telefone}` : ''} {zap && <a href={zap} target="_blank" rel="noreferrer">WhatsApp</a>}</p>
        </div>
        <button className="btn" onClick={() => setEditando(true)}>Editar cadastro</button>
      </div>

      <div className="cartao info-grade">
        <div><small>Serviços</small><span>{p.servicos.join(', ') || '—'}</span></div>
        <div><small>Locação</small><span>{resumoModelo(p)}</span></div>
        <div><small>Forma de cobrança</small><span>{p.forma_cobranca || '—'}</span></div>
        <div><small>Início da parceria</small><span>{p.data_inicio ? dataCurta(p.data_inicio) : '—'}</span></div>
        <div><small>Salas</small><span>{p.salas.map((s) => sala(s)?.nome).filter(Boolean).join(', ') || '—'}</span></div>
        <div><small>Disponibilidade</small><span>{resumoDisponibilidade(p)}</span></div>
        {p.observacoes && <div className="inteira"><small>Observações contratuais</small><span>{p.observacoes}</span></div>}
      </div>

      <div className="barra-mes">
        <button className="btn" onClick={() => setMes(iso(addMonths(parseISO(mes), -1)))} aria-label="Mês anterior">‹</button>
        <h2>{fmt(parseISO(mes), 'MMMM yyyy')}</h2>
        <button className="btn" onClick={() => setMes(iso(addMonths(parseISO(mes), 1)))} aria-label="Próximo mês">›</button>
      </div>

      <div className="numeros">
        <div className="cartao num"><small>Utilizações no mês</small><strong>{usados.length}</strong></div>
        <div className="cartao num"><small>Horas utilizadas</small><strong>{horas.toLocaleString('pt-BR')} h</strong></div>
        <div className="cartao num"><small>Turnos utilizados</small><strong>{turnos}</strong></div>
        <div className="cartao num"><small>Realizados / faltas / cancelados</small><strong>{conta('realizado')} / {conta('nao_compareceu')} / {conta('cancelado')}</strong></div>
        <div className="cartao num destaque"><small>Locação estimada no mês</small><strong>{dinheiro(loc.valor)}</strong><small>{loc.base}</small></div>
      </div>
      <p className="pequeno suave">Valor pago e saldo pendente aparecem quando o módulo financeiro (etapa 2) estiver pronto.</p>

      <h2>Histórico de utilização</h2>
      {ags.length === 0 ? <p className="vazio">Nenhum agendamento neste mês.</p> : (
        <div className="tabela-rolagem">
          <table className="tabela">
            <thead><tr><th>Data</th><th>Horário</th><th>Sala</th><th>Cliente</th><th>Serviço</th><th>Valor</th><th>Situação</th></tr></thead>
            <tbody>
              {ags.map((a) => (
                <tr key={a.id} onClick={() => setAberto(a)} className="clicavel">
                  <td>{dataCurta(a.data)}</td><td>{a.hora_inicio}–{a.hora_fim}</td><td>{sala(a.sala_id)?.nome}</td>
                  <td>{a.cliente_nome}</td><td>{a.servico ?? '—'}</td><td>{dinheiro(a.valor)}</td>
                  <td><span className="pilula" style={{ background: STATUS[a.status].cor }}>{STATUS[a.status].label}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editando && <ProfissionalForm profissional={p} aoFechar={() => setEditando(false)} aoSalvar={async () => { await recarregar(); setEditando(false) }} />}
      {aberto && <AgendamentoForm inicial={aberto} aoFechar={() => setAberto(null)} aoSalvar={() => { setAberto(null); setVersao((v) => v + 1) }} />}
    </section>
  )
}

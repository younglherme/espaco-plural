import { useEffect, useState, type FormEvent } from 'react'
import AgendamentoForm from '../components/AgendamentoForm'
import { mudancas, quando, useFormatarValor } from '../components/HistoricoLista'
import { useDados } from '../lib/dados'
import { repo } from '../lib/repo'
import type { Agendamento, FiltroBusca, HistoricoItem, Novo, Status } from '../lib/types'
import { STATUS, STATUS_LISTA, dataCurta, dinheiro, diaSemana } from '../lib/util'

export default function Consulta() {
  const [aba, setAba] = useState<'atendimentos' | 'alteracoes'>('atendimentos')
  return (
    <section>
      <div className="cabecalho">
        <h1>Consulta</h1>
        <div className="seg">
          <button className={aba === 'atendimentos' ? 'ativo' : ''} onClick={() => setAba('atendimentos')}>Atendimentos</button>
          <button className={aba === 'alteracoes' ? 'ativo' : ''} onClick={() => setAba('alteracoes')}>Registro de alterações</button>
        </div>
      </div>
      {aba === 'atendimentos' ? <Atendimentos /> : <Alteracoes />}
    </section>
  )
}

function Atendimentos() {
  const { salas, profissionais, sala, prof } = useDados()
  const [f, setF] = useState<FiltroBusca>({ texto: '', profissional_id: '', sala_id: '', status: '', de: '', ate: '' })
  const [res, setRes] = useState<Agendamento[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [aberto, setAberto] = useState<Novo<Agendamento> | null>(null)

  async function buscar(e?: FormEvent) {
    e?.preventDefault()
    try { setRes(await repo.buscarAgendamentos(f)); setErro(null) } catch (err) { setErro((err as Error).message) }
  }
  useEffect(() => { void buscar() }, [])

  return (
    <>
      <form className="filtros busca" onSubmit={buscar}>
        <input type="search" placeholder="Cliente, telefone ou serviço" value={f.texto} onChange={(e) => setF({ ...f, texto: e.target.value })} />
        <select value={f.profissional_id} onChange={(e) => setF({ ...f, profissional_id: e.target.value })} aria-label="Profissional">
          <option value="">Todos os profissionais</option>
          {profissionais.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
        <select value={f.sala_id} onChange={(e) => setF({ ...f, sala_id: e.target.value })} aria-label="Sala">
          <option value="">Todas as salas</option>
          {salas.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
        </select>
        <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as Status | '' })} aria-label="Situação">
          <option value="">Todas as situações</option>
          {STATUS_LISTA.map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
        </select>
        <label className="inline">De <input type="date" value={f.de} onChange={(e) => setF({ ...f, de: e.target.value })} /></label>
        <label className="inline">Até <input type="date" value={f.ate} onChange={(e) => setF({ ...f, ate: e.target.value })} /></label>
        <button className="btn primario">Buscar</button>
      </form>
      {erro && <p className="erro">{erro}</p>}
      {res && (res.length === 0 ? <p className="vazio">Nenhum atendimento encontrado.</p> : (
        <>
          <p className="pequeno suave">{res.length === 300 ? 'Mostrando os 300 mais recentes. Use os filtros para refinar.' : `${res.length} atendimento(s)`}</p>
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead><tr><th>Data</th><th>Horário</th><th>Cliente</th><th>Telefone</th><th>Profissional</th><th>Sala</th><th>Serviço</th><th>Valor</th><th>Situação</th></tr></thead>
              <tbody>
                {res.map((a) => (
                  <tr key={a.id} className="clicavel" onClick={() => setAberto(a)}>
                    <td>{dataCurta(a.data)} <small className="suave">{diaSemana(a.data).slice(0, 3)}</small></td>
                    <td>{a.hora_inicio}–{a.hora_fim}</td><td>{a.cliente_nome}</td><td>{a.cliente_telefone ?? '—'}</td>
                    <td>{prof(a.profissional_id)?.nome}</td><td>{sala(a.sala_id)?.nome}</td><td>{a.servico ?? '—'}</td><td>{dinheiro(a.valor)}</td>
                    <td><span className="pilula" style={{ background: STATUS[a.status].cor }}>{STATUS[a.status].label}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ))}
      {aberto && <AgendamentoForm inicial={aberto} aoFechar={() => setAberto(null)} aoSalvar={() => { setAberto(null); void buscar() }} />}
    </>
  )
}

const TABELAS: Record<string, string> = { agendamentos: 'Agendamento', profissionais: 'Profissional', salas: 'Sala' }
const ACOES: Record<string, string> = { criado: 'Novo cadastro', alterado: 'Alteração', excluido: 'Exclusão' }

function Alteracoes() {
  const [itens, setItens] = useState<HistoricoItem[] | null>(null)
  const formatar = useFormatarValor()
  useEffect(() => { repo.historicoRecente(150).then(setItens).catch(() => setItens([])) }, [])
  if (!itens) return <p className="suave">Carregando…</p>
  if (!itens.length) return <p className="vazio">Nenhuma alteração registrada.</p>
  const nome = (h: HistoricoItem) => {
    const r = (h.depois ?? h.antes ?? {}) as Record<string, unknown>
    if (h.tabela === 'agendamentos') return `${r.cliente_nome} em ${dataCurta(String(r.data))} ${String(r.hora_inicio).slice(0, 5)}`
    return String(r.nome ?? '')
  }
  return (
    <ul className="historico cartao">
      {itens.map((h) => (
        <li key={h.id}>
          <div className="pequeno suave">{quando(h)}{h.usuario_email ? ` · ${h.usuario_email}` : ''}</div>
          <div><strong>{ACOES[h.acao]} · {TABELAS[h.tabela] ?? h.tabela}:</strong> {nome(h)}</div>
          {mudancas(h).map((m) => <div key={m.campo} className="pequeno">{m.rotulo}: {formatar(m.campo, m.antes)} → {formatar(m.campo, m.depois)}</div>)}
        </li>
      ))}
    </ul>
  )
}

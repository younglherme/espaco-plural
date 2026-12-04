import { useEffect, useMemo, useState, type FormEvent } from 'react'
import Modal from './Modal'
import HistoricoLista from './HistoricoLista'
import { useDados } from '../lib/dados'
import { repo } from '../lib/repo'
import type { Agendamento, HistoricoItem, Novo, Status } from '../lib/types'
import { FORMAS_PAGAMENTO, STATUS, STATUS_LISTA, ativo, conflitosDeSala, dataCurta, diaSemana, linkWhatsApp, paraMin, periodoDoDia, sobrepoe } from '../lib/util'

export const agendamentoVazio = (data: string, inicio = '09:00', sala_id = ''): Novo<Agendamento> => {
  const fim = Math.min(paraMin(inicio) + 60, 23 * 60 + 59)
  return {
    data, hora_inicio: inicio, hora_fim: `${String(Math.floor(fim / 60)).padStart(2, '0')}:${String(fim % 60).padStart(2, '0')}`,
    sala_id, profissional_id: '', cliente_nome: '', cliente_telefone: '', servico: '', valor: null, forma_pagamento: '', observacoes: '', status: 'aguardando',
  }
}

export default function AgendamentoForm({ inicial, aoFechar, aoSalvar }: { inicial: Novo<Agendamento>; aoFechar: () => void; aoSalvar: () => void }) {
  const { salas, profissionais, sala, prof } = useDados()
  const [atual, setA] = useState(inicial)
  const a = atual
  const [doDia, setDoDia] = useState<Agendamento[]>([])
  const [hist, setHist] = useState<HistoricoItem[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const set = <K extends keyof Novo<Agendamento>>(k: K, v: Novo<Agendamento>[K]) => setA((x) => ({ ...x, [k]: v }))

  useEffect(() => {
    if (!a.data) return
    let vivo = true
    repo.listAgendamentos(a.data, a.data).then((l) => vivo && setDoDia(l)).catch(() => {})
    return () => { vivo = false }
  }, [a.data])

  useEffect(() => {
    if (inicial.id) repo.historico('agendamentos', inicial.id).then(setHist).catch(() => setHist([]))
  }, [inicial.id])

  const horarioOk = !!a.hora_inicio && !!a.hora_fim && a.hora_fim > a.hora_inicio
  const p = a.profissional_id ? prof(a.profissional_id) : undefined

  // Situação de cada sala no horário escolhido
  const ocupacao = useMemo(() => salas.filter((s) => s.ativa || s.id === a.sala_id).map((s) => ({
    sala: s,
    conflitos: horarioOk ? conflitosDeSala({ ...a, sala_id: s.id, status: 'confirmado' }, doDia) : [],
  })), [salas, doDia, a, horarioOk])

  const conflitoSala = a.status !== 'cancelado' ? ocupacao.find((o) => o.sala.id === a.sala_id)?.conflitos ?? [] : []

  const avisos: string[] = []
  if (p && a.sala_id && p.salas.length && !p.salas.includes(a.sala_id)) avisos.push(`${p.nome} não está autorizado(a) a usar ${sala(a.sala_id)?.nome}.`)
  if (p && horarioOk && a.data && p.disponibilidade.length) {
    const dia = new Date(a.data + 'T12:00').getDay()
    const cabe = p.disponibilidade.some((d) => d.dia === dia && d.inicio <= a.hora_inicio && d.fim >= a.hora_fim)
    if (!cabe) avisos.push(`Fora da disponibilidade cadastrada de ${p.nome}.`)
  }
  if (p && horarioOk && a.status !== 'cancelado') {
    const outro = doDia.find((b) => b.id !== a.id && ativo(b) && b.profissional_id === p.id && sobrepoe(a, b))
    if (outro) avisos.push(`${p.nome} já tem atendimento das ${outro.hora_inicio} às ${outro.hora_fim} (${sala(outro.sala_id)?.nome}).`)
  }

  async function enviar(e?: FormEvent, extra?: Partial<Agendamento>) {
    e?.preventDefault()
    setErro(null)
    const a = { ...atual, ...extra }
    if (!horarioOk) { setErro('O horário de término deve ser depois do início.'); return }
    if (!a.sala_id || !a.profissional_id) { setErro('Escolha a sala e o profissional.'); return }
    if (a.status !== 'cancelado' && conflitoSala.length) { setErro('Esta sala já está ocupada nesse horário.'); return }
    setSalvando(true)
    try {
      const vazio = (s: string | null) => (s?.trim() ? s.trim() : null)
      await repo.saveAgendamento({
        ...a, cliente_nome: a.cliente_nome.trim(), cliente_telefone: vazio(a.cliente_telefone), servico: vazio(a.servico),
        forma_pagamento: vazio(a.forma_pagamento), observacoes: vazio(a.observacoes),
      })
      aoSalvar()
    } catch (err) {
      setErro((err as Error).message)
      setSalvando(false)
    }
  }

  const zap = linkWhatsApp(a.cliente_telefone)
  const profsVisiveis = profissionais.filter((x) => x.ativo || x.id === a.profissional_id)
  const servicosSugeridos = p?.servicos ?? []

  return (
    <Modal titulo={inicial.id ? 'Agendamento' : 'Novo agendamento'} aoFechar={aoFechar} largo>
      <form onSubmit={enviar} className="form">
        <div className="tres">
          <label>Data*<input type="date" value={a.data} onChange={(e) => set('data', e.target.value)} required /></label>
          <label>Início*<input type="time" value={a.hora_inicio} onChange={(e) => set('hora_inicio', e.target.value)} required /></label>
          <label>Término*<input type="time" value={a.hora_fim} onChange={(e) => set('hora_fim', e.target.value)} required /></label>
        </div>
        {a.data && horarioOk && <p className="pequeno suave">{diaSemana(a.data)}, {dataCurta(a.data)} · Período: {periodoDoDia(a.hora_inicio)}</p>}

        <div className="campo">
          <span>Sala*</span>
          <div className="salas-escolha">
            {ocupacao.map(({ sala: s, conflitos }) => {
              const livre = conflitos.length === 0
              return (
                <button type="button" key={s.id} className={'sala-op' + (a.sala_id === s.id ? ' sel' : '') + (livre ? ' livre' : ' ocupada')}
                  style={{ borderLeftColor: s.cor }} onClick={() => set('sala_id', s.id)}>
                  <strong>{s.nome}</strong>
                  <small>{!horarioOk ? '' : livre ? 'Livre' : `Ocupada ${conflitos.map((c) => `${c.hora_inicio}–${c.hora_fim}`).join(', ')}`}</small>
                </button>
              )
            })}
            {ocupacao.length === 0 && <span className="pequeno suave">Cadastre as salas primeiro.</span>}
          </div>
        </div>
        {conflitoSala.length > 0 && <p className="erro">Conflito: {sala(a.sala_id)?.nome} já está reservada das {conflitoSala[0].hora_inicio} às {conflitoSala[0].hora_fim} ({conflitoSala[0].cliente_nome}).</p>}

        <div className="duas">
          <label>Profissional responsável*
            <select value={a.profissional_id} onChange={(e) => set('profissional_id', e.target.value)} required>
              <option value="">Escolha…</option>
              {profsVisiveis.map((x) => <option key={x.id} value={x.id}>{x.nome}{x.especialidade ? ` (${x.especialidade})` : ''}</option>)}
            </select>
          </label>
          <label>Serviço / procedimento
            <input list="servicos-sugeridos" value={a.servico ?? ''} onChange={(e) => set('servico', e.target.value)} />
            <datalist id="servicos-sugeridos">{servicosSugeridos.map((s) => <option key={s} value={s} />)}</datalist>
          </label>
        </div>
        {avisos.map((t) => <p key={t} className="alerta">⚠ {t}</p>)}

        <div className="duas">
          <label>Nome do cliente*<input value={a.cliente_nome} onChange={(e) => set('cliente_nome', e.target.value)} required /></label>
          <label>Telefone / WhatsApp
            <div className="com-botao">
              <input type="tel" value={a.cliente_telefone ?? ''} onChange={(e) => set('cliente_telefone', e.target.value)} placeholder="(11) 99999-9999" />
              {zap && <a className="btn" href={zap} target="_blank" rel="noreferrer">WhatsApp</a>}
            </div>
          </label>
        </div>

        <div className="tres">
          <label>Valor do atendimento (R$)<input type="number" min={0} step="0.01" value={a.valor ?? ''} onChange={(e) => set('valor', e.target.value === '' ? null : Number(e.target.value))} /></label>
          <label>Forma de pagamento
            <select value={a.forma_pagamento ?? ''} onChange={(e) => set('forma_pagamento', e.target.value)}>
              <option value="">—</option>
              {FORMAS_PAGAMENTO.map((f) => <option key={f}>{f}</option>)}
            </select>
          </label>
          <label>Situação
            <select value={a.status} onChange={(e) => set('status', e.target.value as Status)}>
              {STATUS_LISTA.map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
            </select>
          </label>
        </div>
        <label>Observações<textarea rows={2} value={a.observacoes ?? ''} onChange={(e) => set('observacoes', e.target.value)} /></label>

        {erro && <p className="erro">{erro}</p>}
        <div className="acoes">
          {inicial.id && inicial.status !== 'cancelado' && (
            <button type="button" className="btn perigo" disabled={salvando} onClick={() => { if (confirm('Cancelar este agendamento? O horário da sala ficará livre.')) void enviar(undefined, { status: 'cancelado' }) }}>Cancelar agendamento</button>
          )}
          <span className="espaco" />
          <button type="button" className="btn" onClick={aoFechar}>Fechar</button>
          <button className="btn primario" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
        </div>

        {inicial.id && (
          <details className="bloco-hist">
            <summary>Histórico de alterações</summary>
            {hist ? <HistoricoLista itens={hist} /> : <p className="pequeno suave">Carregando…</p>}
          </details>
        )}
      </form>
    </Modal>
  )
}

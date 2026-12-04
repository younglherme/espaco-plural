import { useCallback, useEffect, useMemo, useState } from 'react'
import { addDays, addMonths, endOfMonth, endOfWeek, parseISO, startOfMonth, startOfWeek } from 'date-fns'
import AgendamentoForm, { agendamentoVazio } from '../components/AgendamentoForm'
import { VisaoDia, VisaoMes, VisaoSemana } from '../components/Visoes'
import { useDados } from '../lib/dados'
import { repo } from '../lib/repo'
import type { Agendamento, Novo } from '../lib/types'
import { STATUS, STATUS_LISTA, fmt, iso } from '../lib/util'

export type Visao = 'dia' | 'semana' | 'mes'

const lerPref = (k: string, padrao: string) => { try { return localStorage.getItem(k) ?? padrao } catch { return padrao } }
const gravarPref = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* ignora */ } }

export default function Agenda() {
  const { salas, profissionais, carregando } = useDados()
  const [visao, setVisaoState] = useState<Visao>(() => lerPref('ep-visao', window.innerWidth < 700 ? 'dia' : 'semana') as Visao)
  const [dia, setDia] = useState(iso(new Date()))
  const [fSala, setFSala] = useState('')
  const [fProf, setFProf] = useState('')
  const [verCancelados, setVerCancelados] = useState(false)
  const [lista, setLista] = useState<Agendamento[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [aberto, setAberto] = useState<Novo<Agendamento> | null>(null)

  const setVisao = (v: Visao) => { setVisaoState(v); gravarPref('ep-visao', v) }

  const d = parseISO(dia)
  const [de, ate] = useMemo(() => {
    if (visao === 'dia') return [dia, dia]
    if (visao === 'semana') return [iso(startOfWeek(d, { weekStartsOn: 1 })), iso(endOfWeek(d, { weekStartsOn: 1 }))]
    return [iso(startOfWeek(startOfMonth(d), { weekStartsOn: 1 })), iso(endOfWeek(endOfMonth(d), { weekStartsOn: 1 }))]
  }, [visao, dia])

  const carregar = useCallback(async () => {
    try { setLista(await repo.listAgendamentos(de, ate)); setErro(null) } catch (e) { setErro((e as Error).message) }
  }, [de, ate])
  useEffect(() => { void carregar() }, [carregar])

  const visiveis = lista.filter((a) => (verCancelados || a.status !== 'cancelado') && (!fSala || a.sala_id === fSala) && (!fProf || a.profissional_id === fProf))
  const salasVisiveis = salas.filter((s) => s.ativa && (!fSala || s.id === fSala))

  function mover(n: number) {
    if (visao === 'dia') setDia(iso(addDays(d, n)))
    else if (visao === 'semana') setDia(iso(addDays(d, 7 * n)))
    else setDia(iso(addMonths(d, n)))
  }

  const titulo = visao === 'dia' ? fmt(d, "EEEE, d 'de' MMMM")
    : visao === 'semana' ? `${fmt(parseISO(de), "d MMM")} – ${fmt(parseISO(ate), "d MMM yyyy")}`
    : fmt(d, 'MMMM yyyy')

  const novo = (data: string, hora?: string, sala_id?: string) => setAberto(agendamentoVazio(data, hora, sala_id ?? fSala))

  if (!carregando && (salas.length === 0 || profissionais.length === 0)) {
    return (
      <section className="cartao boas-vindas">
        <h1>Bem-vinda!</h1>
        <p>Para começar a usar a agenda, cadastre primeiro:</p>
        <ol>
          <li className={salas.length ? 'feito' : ''}><a href="#/salas">as salas do Espaço</a></li>
          <li className={profissionais.length ? 'feito' : ''}><a href="#/profissionais">os profissionais</a></li>
        </ol>
      </section>
    )
  }

  return (
    <section>
      <div className="barra-agenda">
        <div className="nav-datas">
          <button className="btn" onClick={() => mover(-1)} aria-label="Anterior">‹</button>
          <button className="btn" onClick={() => setDia(iso(new Date()))}>Hoje</button>
          <button className="btn" onClick={() => mover(1)} aria-label="Próximo">›</button>
          <input type="date" value={dia} onChange={(e) => e.target.value && setDia(e.target.value)} aria-label="Ir para data" />
        </div>
        <h1 className="titulo-agenda">{titulo}</h1>
        <div className="seg">
          {(['dia', 'semana', 'mes'] as Visao[]).map((v) => (
            <button key={v} className={visao === v ? 'ativo' : ''} onClick={() => setVisao(v)}>{v === 'dia' ? 'Dia' : v === 'semana' ? 'Semana' : 'Mês'}</button>
          ))}
        </div>
        <button className="btn primario" onClick={() => novo(dia)}>+ Agendamento</button>
      </div>

      <div className="filtros">
        <select value={fSala} onChange={(e) => setFSala(e.target.value)} aria-label="Filtrar sala">
          <option value="">Todas as salas</option>
          {salas.filter((s) => s.ativa).map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
        </select>
        <select value={fProf} onChange={(e) => setFProf(e.target.value)} aria-label="Filtrar profissional">
          <option value="">Todos os profissionais</option>
          {profissionais.filter((p) => p.ativo).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
        <label className="check"><input type="checkbox" checked={verCancelados} onChange={(e) => setVerCancelados(e.target.checked)} /> Mostrar cancelados</label>
      </div>

      <div className="legenda">
        {STATUS_LISTA.map((s) => <span key={s}><i style={{ background: STATUS[s].cor }} />{STATUS[s].label}</span>)}
      </div>

      {erro && <p className="erro">{erro}</p>}

      {visao === 'dia' && <VisaoDia data={dia} salas={salasVisiveis} ags={visiveis} todos={lista} abrir={setAberto} novo={novo} />}
      {visao === 'semana' && <VisaoSemana inicio={de} ags={visiveis} abrir={setAberto} novo={novo} irDia={(x) => { setDia(x); setVisao('dia') }} />}
      {visao === 'mes' && <VisaoMes mes={dia} inicio={de} fim={ate} ags={visiveis} irDia={(x) => { setDia(x); setVisao('dia') }} />}

      {aberto && <AgendamentoForm inicial={aberto} aoFechar={() => setAberto(null)} aoSalvar={() => { setAberto(null); void carregar() }} />}
    </section>
  )
}

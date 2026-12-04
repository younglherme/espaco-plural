import type { MouseEvent } from 'react'
import { addDays, isSameMonth, parseISO } from 'date-fns'
import { useDados } from '../lib/dados'
import type { Agendamento, Novo, Sala } from '../lib/types'
import { DIAS_CURTOS, HORA_ABRE, HORA_FECHA, STATUS, deMin, fmt, iso, paraMin } from '../lib/util'

const PX = 1.2 // pixels por minuto
const PASSO = 30 // minutos por faixa clicável

function faixa(ags: Agendamento[]) {
  let ini = HORA_ABRE * 60
  let fim = HORA_FECHA * 60
  for (const a of ags) {
    ini = Math.min(ini, Math.floor(paraMin(a.hora_inicio) / 60) * 60)
    fim = Math.max(fim, Math.ceil(paraMin(a.hora_fim) / 60) * 60)
  }
  return [ini, fim] as const
}

function minutoDoClique(e: MouseEvent<HTMLDivElement>, ini: number) {
  const y = e.clientY - e.currentTarget.getBoundingClientRect().top
  return ini + Math.floor(y / PX / PASSO) * PASSO
}

function ColunaHoras({ ini, fim }: { ini: number; fim: number }) {
  const horas = []
  for (let m = ini; m < fim; m += 60) horas.push(m)
  return (
    <div className="col-horas" style={{ height: (fim - ini) * PX }}>
      {horas.map((m) => <div key={m} className="rotulo-hora" style={{ top: (m - ini) * PX }}>{deMin(m)}</div>)}
    </div>
  )
}

function Linhas({ ini, fim }: { ini: number; fim: number }) {
  const l = []
  for (let m = ini; m < fim; m += PASSO) l.push(m)
  return <>{l.map((m) => <div key={m} className={'linha-grade' + (m % 60 ? ' meia' : '')} style={{ top: (m - ini) * PX }} />)}</>
}

function Bloco({ a, ini, mostrarSala, abrir, esq = 0, larg = 1 }: { a: Agendamento; ini: number; mostrarSala?: boolean; abrir: (a: Agendamento) => void; esq?: number; larg?: number }) {
  const { sala, prof } = useDados()
  const s = sala(a.sala_id)
  const top = (paraMin(a.hora_inicio) - ini) * PX
  const h = Math.max((paraMin(a.hora_fim) - paraMin(a.hora_inicio)) * PX - 2, 18)
  return (
    <button className={'bloco st-' + a.status} title={`${a.hora_inicio}–${a.hora_fim} · ${a.cliente_nome} · ${prof(a.profissional_id)?.nome ?? ''} · ${s?.nome ?? ''} · ${STATUS[a.status].label}`}
      style={{ top, height: h, left: `calc(${esq * 100}% + 2px)`, width: `calc(${larg * 100}% - 4px)`, borderLeftColor: s?.cor, ['--st' as string]: STATUS[a.status].cor }}
      onClick={(e) => { e.stopPropagation(); abrir(a) }}>
      <span className="b-hora"><i className="pt" />{a.hora_inicio}–{a.hora_fim}</span>
      <span className="b-cli">{a.cliente_nome}</span>
      {h > 50 && <span className="b-info">{prof(a.profissional_id)?.nome}{mostrarSala && s ? ` · ${s.nome}` : ''}</span>}
    </button>
  )
}

interface PropsDia {
  data: string
  salas: Sala[]
  ags: Agendamento[]
  todos: Agendamento[]
  abrir: (a: Novo<Agendamento>) => void
  novo: (data: string, hora?: string, sala?: string) => void
}

export function VisaoDia({ data, salas, ags, todos, abrir, novo }: PropsDia) {
  const doDia = ags.filter((a) => a.data === data)
  const [ini, fim] = faixa(doDia)
  const ativosDia = todos.filter((a) => a.data === data && a.status !== 'cancelado')
  const ocupadoMin = (sid: string) => ativosDia.filter((a) => a.sala_id === sid).reduce((s, a) => s + paraMin(a.hora_fim) - paraMin(a.hora_inicio), 0)
  if (!salas.length) return <p className="vazio">Nenhuma sala ativa.</p>
  return (
    <div className="grade-rolagem">
      <div className="grade" style={{ gridTemplateColumns: `52px repeat(${salas.length}, minmax(140px, 1fr))` }}>
        <div className="cab-col canto" />
        {salas.map((s) => {
          const h = ocupadoMin(s.id) / 60
          return (
            <div key={s.id} className="cab-col" style={{ borderBottomColor: s.cor }}>
              <strong>{s.nome}</strong>
              <small>{h ? `${h.toLocaleString('pt-BR')} h ocupada(s)` : 'Livre o dia todo'}</small>
            </div>
          )
        })}
        <ColunaHoras ini={ini} fim={fim} />
        {salas.map((s) => (
          <div key={s.id} className="col-dia" style={{ height: (fim - ini) * PX }} onClick={(e) => novo(data, deMin(minutoDoClique(e, ini)), s.id)} title="Clique num horário livre para agendar">
            <Linhas ini={ini} fim={fim} />
            {doDia.filter((a) => a.sala_id === s.id).map((a) => <Bloco key={a.id} a={a} ini={ini} abrir={abrir} />)}
          </div>
        ))}
      </div>
    </div>
  )
}

/** Distribui agendamentos sobrepostos lado a lado. */
function emFaixas(ags: Agendamento[]) {
  const ord = [...ags].sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio) || b.hora_fim.localeCompare(a.hora_fim))
  const res: { a: Agendamento; faixa: number; total: number }[] = []
  let grupo: { a: Agendamento; faixa: number; total: number }[] = []
  let fimGrupo = ''
  let fins: string[] = []
  const fecha = () => { const t = fins.length; grupo.forEach((g) => (g.total = t)); res.push(...grupo); grupo = []; fins = [] }
  for (const a of ord) {
    if (grupo.length && a.hora_inicio >= fimGrupo) fecha()
    let f = fins.findIndex((x) => x <= a.hora_inicio)
    if (f < 0) { f = fins.length; fins.push(a.hora_fim) } else fins[f] = a.hora_fim
    grupo.push({ a, faixa: f, total: 0 })
    fimGrupo = grupo.length === 1 ? a.hora_fim : (a.hora_fim > fimGrupo ? a.hora_fim : fimGrupo)
  }
  if (grupo.length) fecha()
  return res
}

export function VisaoSemana({ inicio, ags, abrir, novo, irDia }: { inicio: string; ags: Agendamento[]; abrir: (a: Novo<Agendamento>) => void; novo: PropsDia['novo']; irDia: (d: string) => void }) {
  const dias = Array.from({ length: 7 }, (_, i) => iso(addDays(parseISO(inicio), i)))
  const [ini, fim] = faixa(ags)
  const hoje = iso(new Date())
  return (
    <div className="grade-rolagem">
      <div className="grade" style={{ gridTemplateColumns: '52px repeat(7, minmax(110px, 1fr))' }}>
        <div className="cab-col canto" />
        {dias.map((d) => {
          const n = ags.filter((a) => a.data === d && a.status !== 'cancelado').length
          return (
            <button key={d} className={'cab-col cab-dia' + (d === hoje ? ' hoje' : '')} onClick={() => irDia(d)}>
              <strong>{DIAS_CURTOS[parseISO(d).getDay()]} {fmt(parseISO(d), 'dd/MM')}</strong>
              <small>{n ? `${n} agendamento(s)` : 'Sem agendamentos'}</small>
            </button>
          )
        })}
        <ColunaHoras ini={ini} fim={fim} />
        {dias.map((d) => (
          <div key={d} className={'col-dia' + (d === hoje ? ' hoje' : '')} style={{ height: (fim - ini) * PX }} onClick={(e) => novo(d, deMin(minutoDoClique(e, ini)))}>
            <Linhas ini={ini} fim={fim} />
            {emFaixas(ags.filter((a) => a.data === d)).map(({ a, faixa, total }) => (
              <Bloco key={a.id} a={a} ini={ini} abrir={abrir} mostrarSala esq={faixa / total} larg={1 / total} />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

export function VisaoMes({ mes, inicio, fim, ags, irDia }: { mes: string; inicio: string; fim: string; ags: Agendamento[]; irDia: (d: string) => void }) {
  const { sala } = useDados()
  const dias: string[] = []
  for (let d = parseISO(inicio); iso(d) <= fim; d = addDays(d, 1)) dias.push(iso(d))
  const hoje = iso(new Date())
  const ref = parseISO(mes)
  return (
    <div className="mes">
      {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((n) => <div key={n} className="mes-cab">{n}</div>)}
      {dias.map((d) => {
        const doDia = ags.filter((a) => a.data === d)
        const fora = !isSameMonth(parseISO(d), ref)
        return (
          <button key={d} className={'mes-dia' + (fora ? ' fora' : '') + (d === hoje ? ' hoje' : '')} onClick={() => irDia(d)}>
            <span className="mes-num">{parseISO(d).getDate()}</span>
            {doDia.slice(0, 3).map((a) => (
              <span key={a.id} className={'mes-item st-' + a.status} style={{ borderLeftColor: sala(a.sala_id)?.cor }}>
                {a.hora_inicio} {a.cliente_nome}
              </span>
            ))}
            {doDia.length > 3 && <span className="mes-mais">+{doDia.length - 3} mais</span>}
          </button>
        )
      })}
    </div>
  )
}

import { useState, type FormEvent } from 'react'
import Modal from '../components/Modal'
import { useDados } from '../lib/dados'
import { repo } from '../lib/repo'
import type { Novo, Sala } from '../lib/types'

const CORES = ['#7c9a92', '#c48b6c', '#8a7fb5', '#5f8fb8', '#c4a24f', '#b56f8a', '#6aa36f', '#8c8c8c']

export default function Salas() {
  const { salas, profissionais, recarregar } = useDados()
  const [editando, setEditando] = useState<Novo<Sala> | null>(null)

  return (
    <section>
      <div className="cabecalho">
        <h1>Salas</h1>
        <button className="btn primario" onClick={() => setEditando({ nome: '', descricao: '', cor: CORES[salas.length % CORES.length], ativa: true })}>+ Nova sala</button>
      </div>
      {salas.length === 0 && <p className="vazio">Nenhuma sala cadastrada ainda.</p>}
      <div className="grade-cartoes">
        {salas.map((s) => {
          const autorizados = profissionais.filter((p) => p.ativo && p.salas.includes(s.id))
          return (
            <div key={s.id} className={'cartao sala-cartao' + (s.ativa ? '' : ' inativo')} style={{ borderTopColor: s.cor }}>
              <div className="linha-entre">
                <h3>{s.nome}</h3>
                {!s.ativa && <span className="etiqueta">Inativa</span>}
              </div>
              {s.descricao && <p className="suave">{s.descricao}</p>}
              <p className="pequeno"><strong>Profissionais autorizados:</strong> {autorizados.length ? autorizados.map((p) => p.nome).join(', ') : 'nenhum'}</p>
              <button className="btn" onClick={() => setEditando(s)}>Editar</button>
            </div>
          )
        })}
      </div>
      <p className="pequeno suave">Os profissionais autorizados de cada sala são escolhidos no cadastro do profissional.</p>
      {editando && <SalaForm sala={editando} aoFechar={() => setEditando(null)} aoSalvar={async () => { await recarregar(); setEditando(null) }} />}
    </section>
  )
}

function SalaForm({ sala, aoFechar, aoSalvar }: { sala: Novo<Sala>; aoFechar: () => void; aoSalvar: () => Promise<void> }) {
  const [s, setS] = useState(sala)
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setSalvando(true)
    try {
      await repo.saveSala({ ...s, nome: s.nome.trim(), descricao: s.descricao?.trim() || null })
      await aoSalvar()
    } catch (err) {
      setErro((err as Error).message)
      setSalvando(false)
    }
  }

  return (
    <Modal titulo={sala.id ? 'Editar sala' : 'Nova sala'} aoFechar={aoFechar}>
      <form onSubmit={enviar} className="form">
        <label>Nome / identificação*<input value={s.nome} onChange={(e) => setS({ ...s, nome: e.target.value })} required autoFocus /></label>
        <label>Descrição<input value={s.descricao ?? ''} onChange={(e) => setS({ ...s, descricao: e.target.value })} placeholder="Ex.: consultório com maca" /></label>
        <div className="campo">
          <span>Cor na agenda</span>
          <div className="cores">
            {CORES.map((c) => (
              <button type="button" key={c} className={'cor' + (s.cor === c ? ' sel' : '')} style={{ background: c }} onClick={() => setS({ ...s, cor: c })} aria-label={`Cor ${c}`} />
            ))}
          </div>
        </div>
        <label className="check"><input type="checkbox" checked={s.ativa} onChange={(e) => setS({ ...s, ativa: e.target.checked })} /> Sala ativa (aparece na agenda)</label>
        {erro && <p className="erro">{erro}</p>}
        <div className="acoes">
          <button type="button" className="btn" onClick={aoFechar}>Cancelar</button>
          <button className="btn primario" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
        </div>
      </form>
    </Modal>
  )
}

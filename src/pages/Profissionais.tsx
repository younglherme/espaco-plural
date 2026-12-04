import { useState } from 'react'
import { Link } from 'react-router-dom'
import ProfissionalForm, { profissionalVazio } from '../components/ProfissionalForm'
import { useDados } from '../lib/dados'
import type { Novo, Profissional } from '../lib/types'
import { DIAS_CURTOS, MODELOS, dinheiro } from '../lib/util'

export function resumoModelo(p: Profissional) {
  if (p.modelo_locacao === 'percentual') return `${MODELOS.percentual}: ${p.percentual ?? 0}%`
  return `${MODELOS[p.modelo_locacao]}: ${dinheiro(p.valor_combinado)}`
}

export function resumoDisponibilidade(p: Profissional) {
  if (!p.disponibilidade.length) return 'não informada'
  return [...p.disponibilidade].sort((a, b) => a.dia - b.dia || a.inicio.localeCompare(b.inicio))
    .map((d) => `${DIAS_CURTOS[d.dia]} ${d.inicio}–${d.fim}`).join(' · ')
}

export default function Profissionais() {
  const { profissionais, sala, recarregar } = useDados()
  const [editando, setEditando] = useState<Novo<Profissional> | null>(null)
  const [busca, setBusca] = useState('')
  const [mostrarInativos, setMostrarInativos] = useState(false)

  const t = busca.trim().toLowerCase()
  const lista = profissionais.filter((p) =>
    (mostrarInativos || p.ativo) &&
    (!t || [p.nome, p.especialidade, p.telefone, ...p.servicos].some((v) => v?.toLowerCase().includes(t))))

  return (
    <section>
      <div className="cabecalho">
        <h1>Profissionais</h1>
        <button className="btn primario" onClick={() => setEditando(profissionalVazio())}>+ Novo profissional</button>
      </div>
      <div className="filtros">
        <input type="search" placeholder="Buscar por nome, especialidade ou serviço" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <label className="check"><input type="checkbox" checked={mostrarInativos} onChange={(e) => setMostrarInativos(e.target.checked)} /> Mostrar inativos</label>
      </div>
      {lista.length === 0 && <p className="vazio">Nenhum profissional encontrado.</p>}
      <div className="grade-cartoes">
        {lista.map((p) => (
          <div key={p.id} className={'cartao' + (p.ativo ? '' : ' inativo')}>
            <div className="linha-entre">
              <h3><Link to={`/profissionais/${p.id}`}>{p.nome}</Link></h3>
              {!p.ativo && <span className="etiqueta">Inativo</span>}
            </div>
            <p className="suave">{p.especialidade || 'Sem especialidade'}{p.telefone ? ` · ${p.telefone}` : ''}</p>
            {p.servicos.length > 0 && <p className="pequeno">{p.servicos.join(', ')}</p>}
            <p className="pequeno"><strong>Locação:</strong> {resumoModelo(p)}</p>
            <p className="pequeno"><strong>Salas:</strong> {p.salas.map((id) => sala(id)?.nome).filter(Boolean).join(', ') || 'nenhuma'}</p>
            <p className="pequeno"><strong>Disponibilidade:</strong> {resumoDisponibilidade(p)}</p>
            <div className="acoes-esq">
              <Link className="btn" to={`/profissionais/${p.id}`}>Ver utilização</Link>
              <button className="btn" onClick={() => setEditando(p)}>Editar</button>
            </div>
          </div>
        ))}
      </div>
      {editando && <ProfissionalForm profissional={editando} aoFechar={() => setEditando(null)} aoSalvar={async () => { await recarregar(); setEditando(null) }} />}
    </section>
  )
}

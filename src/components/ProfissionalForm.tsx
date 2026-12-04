import { useState, type FormEvent } from 'react'
import Modal from './Modal'
import { useDados } from '../lib/dados'
import { repo } from '../lib/repo'
import type { Disponibilidade, Modelo, Novo, Profissional } from '../lib/types'
import { DIAS_SEMANA, MODELOS } from '../lib/util'

export const profissionalVazio = (): Novo<Profissional> => ({
  nome: '', telefone: '', especialidade: '', servicos: [], disponibilidade: [], modelo_locacao: 'hora',
  valor_combinado: null, percentual: null, forma_cobranca: '', data_inicio: null, observacoes: '', ativo: true, salas: [],
})

export default function ProfissionalForm({ profissional, aoFechar, aoSalvar }: { profissional: Novo<Profissional>; aoFechar: () => void; aoSalvar: () => Promise<void> }) {
  const { salas } = useDados()
  const [p, setP] = useState(profissional)
  const [servicosTxt, setServicosTxt] = useState(profissional.servicos.join(', '))
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const set = <K extends keyof Novo<Profissional>>(k: K, v: Novo<Profissional>[K]) => setP((x) => ({ ...x, [k]: v }))

  const setDisp = (i: number, d: Partial<Disponibilidade>) => set('disponibilidade', p.disponibilidade.map((x, j) => (j === i ? { ...x, ...d } : x)))

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (p.disponibilidade.some((d) => d.fim <= d.inicio)) { setErro('Na disponibilidade, o horário final deve ser depois do inicial.'); return }
    setSalvando(true)
    try {
      const vazio = (s: string | null) => (s?.trim() ? s.trim() : null)
      await repo.saveProfissional({
        ...p,
        nome: p.nome.trim(),
        telefone: vazio(p.telefone), especialidade: vazio(p.especialidade), forma_cobranca: vazio(p.forma_cobranca), observacoes: vazio(p.observacoes),
        data_inicio: p.data_inicio || null,
        servicos: servicosTxt.split(',').map((s) => s.trim()).filter(Boolean),
        valor_combinado: p.modelo_locacao === 'percentual' ? null : p.valor_combinado,
        percentual: p.modelo_locacao === 'percentual' ? p.percentual : null,
      })
      await aoSalvar()
    } catch (err) {
      setErro((err as Error).message)
      setSalvando(false)
    }
  }

  const salasAtivas = salas.filter((s) => s.ativa || p.salas.includes(s.id))

  return (
    <Modal titulo={profissional.id ? 'Editar profissional' : 'Novo profissional'} aoFechar={aoFechar} largo>
      <form onSubmit={enviar} className="form">
        <fieldset>
          <legend>Dados cadastrais</legend>
          <label>Nome completo*<input value={p.nome} onChange={(e) => set('nome', e.target.value)} required autoFocus /></label>
          <div className="duas">
            <label>Telefone / WhatsApp<input type="tel" value={p.telefone ?? ''} onChange={(e) => set('telefone', e.target.value)} placeholder="(11) 99999-9999" /></label>
            <label>Especialidade<input value={p.especialidade ?? ''} onChange={(e) => set('especialidade', e.target.value)} placeholder="Ex.: Psicologia" /></label>
          </div>
          <label>Serviços realizados<input value={servicosTxt} onChange={(e) => setServicosTxt(e.target.value)} placeholder="Separe por vírgula. Ex.: Psicoterapia, Avaliação" /></label>
        </fieldset>

        <fieldset>
          <legend>Disponibilidade</legend>
          {p.disponibilidade.length === 0 && <p className="pequeno suave">Nenhum horário informado.</p>}
          {p.disponibilidade.map((d, i) => (
            <div className="linha-disp" key={i}>
              <select value={d.dia} onChange={(e) => setDisp(i, { dia: Number(e.target.value) })} aria-label="Dia da semana">
                {DIAS_SEMANA.map((n, k) => <option key={k} value={k}>{n}</option>)}
              </select>
              <input type="time" value={d.inicio} onChange={(e) => setDisp(i, { inicio: e.target.value })} aria-label="Início" required />
              <span>às</span>
              <input type="time" value={d.fim} onChange={(e) => setDisp(i, { fim: e.target.value })} aria-label="Fim" required />
              <button type="button" className="btn icone" onClick={() => set('disponibilidade', p.disponibilidade.filter((_, j) => j !== i))} aria-label="Remover">✕</button>
            </div>
          ))}
          <button type="button" className="btn" onClick={() => set('disponibilidade', [...p.disponibilidade, { dia: 1, inicio: '08:00', fim: '12:00' }])}>+ Adicionar horário</button>

          <div className="campo">
            <span>Salas que pode utilizar</span>
            <div className="opcoes">
              {salasAtivas.length === 0 && <span className="pequeno suave">Cadastre as salas primeiro.</span>}
              {salasAtivas.map((s) => (
                <label key={s.id} className="check">
                  <input type="checkbox" checked={p.salas.includes(s.id)} onChange={(e) => set('salas', e.target.checked ? [...p.salas, s.id] : p.salas.filter((x) => x !== s.id))} />
                  <span className="bolinha" style={{ background: s.cor }} /> {s.nome}
                </label>
              ))}
            </div>
          </div>
        </fieldset>

        <fieldset>
          <legend>Locação / parceria</legend>
          <div className="duas">
            <label>Modelo de locação
              <select value={p.modelo_locacao} onChange={(e) => set('modelo_locacao', e.target.value as Modelo)}>
                {Object.entries(MODELOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            {p.modelo_locacao === 'percentual' ? (
              <label>Percentual do Espaço (%)<input type="number" min={0} max={100} step="0.1" value={p.percentual ?? ''} onChange={(e) => set('percentual', e.target.value === '' ? null : Number(e.target.value))} /></label>
            ) : (
              <label>Valor combinado (R$){p.modelo_locacao !== 'mensal' && <small> por {p.modelo_locacao === 'hora' ? 'hora' : p.modelo_locacao === 'turno' ? 'turno' : 'dia'}</small>}
                <input type="number" min={0} step="0.01" value={p.valor_combinado ?? ''} onChange={(e) => set('valor_combinado', e.target.value === '' ? null : Number(e.target.value))} />
              </label>
            )}
          </div>
          <div className="duas">
            <label>Forma de cobrança<input value={p.forma_cobranca ?? ''} onChange={(e) => set('forma_cobranca', e.target.value)} placeholder="Ex.: mensal, até o dia 10, via Pix" /></label>
            <label>Início da parceria<input type="date" value={p.data_inicio ?? ''} onChange={(e) => set('data_inicio', e.target.value)} /></label>
          </div>
          <label>Observações contratuais<textarea rows={3} value={p.observacoes ?? ''} onChange={(e) => set('observacoes', e.target.value)} /></label>
          <label className="check"><input type="checkbox" checked={p.ativo} onChange={(e) => set('ativo', e.target.checked)} /> Profissional ativo</label>
        </fieldset>

        {erro && <p className="erro">{erro}</p>}
        <div className="acoes">
          <button type="button" className="btn" onClick={aoFechar}>Cancelar</button>
          <button className="btn primario" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
        </div>
      </form>
    </Modal>
  )
}

import { useEffect, useState } from 'react'
import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabaseRepo'
import { DadosProvider, useDados } from './lib/dados'
import { apagarDemo } from './lib/demoRepo'
import Login from './pages/Login'
import Agenda from './pages/Agenda'
import Profissionais from './pages/Profissionais'
import ProfissionalDetalhe from './pages/ProfissionalDetalhe'
import Salas from './pages/Salas'
import Consulta from './pages/Consulta'

export default function App() {
  const [sessao, setSessao] = useState<Session | null | undefined>(supabase ? undefined : null)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSessao(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSessao(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (sessao === undefined) return <div className="centro">Carregando…</div>
  if (supabase && !sessao) return <Login />

  return (
    <HashRouter>
      <DadosProvider>
        <Casca email={sessao?.user.email ?? null} />
      </DadosProvider>
    </HashRouter>
  )
}

function Casca({ email }: { email: string | null }) {
  const { erro } = useDados()
  return (
    <div className="app">
      <header className="topo">
        <div className="marca">
          <img src="./icon.svg" alt="" width={28} height={28} />
          <span>Espaço Plural</span>
        </div>
        <nav className="menu">
          <NavLink to="/agenda">Agenda</NavLink>
          <NavLink to="/profissionais">Profissionais</NavLink>
          <NavLink to="/salas">Salas</NavLink>
          <NavLink to="/consulta">Consulta</NavLink>
        </nav>
        <div className="usuario">
          {supabase ? (
            <>
              <span className="email">{email}</span>
              <button className="btn link" onClick={() => supabase!.auth.signOut()}>Sair</button>
            </>
          ) : (
            <button className="btn link" title="Apaga os dados de teste e recomeça" onClick={() => { if (confirm('Apagar os dados de demonstração e recomeçar?')) { apagarDemo(); location.reload() } }}>Reiniciar demo</button>
          )}
        </div>
      </header>
      {!supabase && (
        <div className="aviso-demo">
          Modo demonstração: os dados ficam somente neste navegador. Para usar de verdade, conecte o Supabase (veja o LEIA-ME).
        </div>
      )}
      {erro && <div className="erro-geral">Erro ao carregar dados: {erro}</div>}
      <main className="conteudo">
        <Routes>
          <Route path="/agenda" element={<Agenda />} />
          <Route path="/profissionais" element={<Profissionais />} />
          <Route path="/profissionais/:id" element={<ProfissionalDetalhe />} />
          <Route path="/salas" element={<Salas />} />
          <Route path="/consulta" element={<Consulta />} />
          <Route path="*" element={<Navigate to="/agenda" replace />} />
        </Routes>
      </main>
    </div>
  )
}

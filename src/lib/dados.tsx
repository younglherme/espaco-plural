import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { repo } from './repo'
import type { Profissional, Sala } from './types'

interface Dados {
  salas: Sala[]
  profissionais: Profissional[]
  carregando: boolean
  erro: string | null
  recarregar: () => Promise<void>
  sala: (id: string) => Sala | undefined
  prof: (id: string) => Profissional | undefined
}

const Ctx = createContext<Dados | null>(null)

export function DadosProvider({ children }: { children: ReactNode }) {
  const [salas, setSalas] = useState<Sala[]>([])
  const [profissionais, setProfs] = useState<Profissional[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  const recarregar = useCallback(async () => {
    try {
      const [s, p] = await Promise.all([repo.listSalas(), repo.listProfissionais()])
      setSalas(s)
      setProfs(p)
      setErro(null)
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => { void recarregar() }, [recarregar])

  return (
    <Ctx.Provider value={{
      salas, profissionais, carregando, erro, recarregar,
      sala: (id) => salas.find((s) => s.id === id),
      prof: (id) => profissionais.find((p) => p.id === id),
    }}>
      {children}
    </Ctx.Provider>
  )
}

export function useDados() {
  const c = useContext(Ctx)
  if (!c) throw new Error('DadosProvider ausente')
  return c
}

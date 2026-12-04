import { criarDemoRepo } from './demoRepo'
import { criarSupabaseRepo, supabase } from './supabaseRepo'

export const repo = supabase ? criarSupabaseRepo(supabase) : criarDemoRepo()

import { DemoAuth, DemoProvider } from './demoProvider'
import type { AuthApi, DataProvider } from './provider'
import { SupabaseAuth, SupabaseProvider, supabaseConfigured } from './supabaseProvider'

// Dev/testing escape hatch: run `localStorage.setItem('alya-force-demo','1')` in the
// console (and reload) to preview the app against local demo data even when
// Supabase is configured. `removeItem` to go back. Demo data never leaves the browser.
const forceDemo = ((): boolean => {
  try {
    return localStorage.getItem('alya-force-demo') === '1'
  } catch {
    return false
  }
})()

const useSupabase = supabaseConfigured() && !forceDemo

export const dataProvider: DataProvider = useSupabase ? new SupabaseProvider() : new DemoProvider()
export const authApi: AuthApi = useSupabase ? new SupabaseAuth() : new DemoAuth()
export const backendMode = useSupabase ? ('supabase' as const) : ('demo' as const)

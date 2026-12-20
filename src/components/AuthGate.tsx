import { useEffect, useState, FormEvent, ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Briefcase } from 'lucide-react'
import { supabase } from '../lib/supabase'

/** Affiche l'écran de connexion tant qu'aucune session Supabase n'est ouverte */
export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (!ready) return <div className="min-h-screen bg-[#0d1117]" />
  if (!session) return <LoginScreen />
  return <>{children}</>
}

function LoginScreen() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setError('Identifiants incorrects.')
    setBusy(false)
  }

  const input =
    'w-full px-3 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-sm text-[#e6edf3] placeholder-[#7d8590] focus:outline-none focus:border-[#ff6b6b]/60'

  return (
    <div className="min-h-screen bg-[#0d1117] flex items-center justify-center p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm bg-[#161b22] border border-[#30363d] rounded-2xl p-6 space-y-4"
      >
        <div className="flex items-center gap-2.5 mb-2">
          <div className="p-2 rounded-xl bg-[#ff6b6b]/15 border border-[#ff6b6b]/20">
            <Briefcase size={16} className="text-[#ff6b6b]" />
          </div>
          <h1 className="text-lg font-extrabold text-[#e6edf3]" style={{ fontFamily: 'Syne, sans-serif' }}>
            JobTracker
          </h1>
        </div>
        <input
          type="email"
          required
          autoComplete="email"
          placeholder="Email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          className={input}
        />
        <input
          type="password"
          required
          autoComplete="current-password"
          placeholder="Mot de passe"
          value={password}
          onChange={e => setPassword(e.target.value)}
          className={input}
        />
        {error && <p className="text-xs text-red-400">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="w-full py-2.5 rounded-lg text-sm font-semibold bg-[#ff6b6b] hover:bg-[#ff5252] text-white disabled:opacity-60 transition-colors"
        >
          {busy ? 'Connexion…' : 'Se connecter'}
        </button>
      </form>
    </div>
  )
}

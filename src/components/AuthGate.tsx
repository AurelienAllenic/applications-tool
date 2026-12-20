import { useEffect, useState, FormEvent, ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Briefcase, Eye, EyeOff } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { ModeContext, GUEST_KEY } from '../lib/mode'

const readGuest = () => {
  try {
    return localStorage.getItem(GUEST_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * Connecté → candidatures de ton compte (Supabase).
 * « Sans compte » → l'app fonctionne comme avant, données gardées dans ce navigateur uniquement,
 * sans aucun accès aux candidatures du compte.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [guest, setGuest] = useState(readGuest)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const enterGuest = () => {
    try { localStorage.setItem(GUEST_KEY, '1') } catch {}
    setGuest(true)
  }
  const leaveGuest = () => {
    try { localStorage.removeItem(GUEST_KEY) } catch {}
    setGuest(false)
  }

  if (!ready) return <div className="min-h-screen bg-[#0d1117]" />

  if (session) {
    return (
      <ModeContext.Provider key="cloud" value={{ mode: 'cloud', leave: () => supabase.auth.signOut() }}>
        {children}
      </ModeContext.Provider>
    )
  }
  if (guest) {
    return (
      <ModeContext.Provider key="local" value={{ mode: 'local', leave: leaveGuest }}>
        {children}
      </ModeContext.Provider>
    )
  }
  return <LoginScreen onGuest={enterGuest} />
}

function LoginScreen({ onGuest }: { onGuest: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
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
        <div className="relative">
          <input
            type={showPassword ? 'text' : 'password'}
            required
            autoComplete="current-password"
            placeholder="Mot de passe"
            value={password}
            onChange={e => setPassword(e.target.value)}
            className={`${input} pr-10`}
          />
          <button
            type="button"
            onClick={() => setShowPassword(v => !v)}
            className="absolute inset-y-0 right-0 px-3 flex items-center text-[#7d8590] hover:text-[#e6edf3] transition-colors"
            aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            title={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          >
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        {error && <p className="text-xs text-red-400">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="w-full py-2.5 rounded-lg text-sm font-semibold bg-[#ff6b6b] hover:bg-[#ff5252] text-white disabled:opacity-60 transition-colors"
        >
          {busy ? 'Connexion…' : 'Se connecter'}
        </button>
        <button
          type="button"
          onClick={onGuest}
          className="w-full py-2.5 rounded-lg text-sm font-medium text-[#7d8590] hover:text-[#e6edf3] border border-[#30363d] hover:bg-white/5 transition-colors"
        >
          Utiliser sans compte
        </button>
        <p className="text-[11px] text-[#7d8590] leading-relaxed">
          Sans compte, tes candidatures restent uniquement dans ce navigateur.
        </p>
      </form>
    </div>
  )
}

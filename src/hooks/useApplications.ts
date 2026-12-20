import { useState, useEffect, useCallback, useRef } from 'react'
import { Application, Status } from '../types'
import { supabase, rowToApp, appToRow, ApplicationRow } from '../lib/supabase'
import { useMode } from '../lib/mode'

/** Mode sans compte : même clé que l'ancienne version, données propres à ce navigateur */
const LOCAL_KEY = 'jobtracker_applications'
function loadLocal(): Application[] {
  try {
    const raw = localStorage.getItem(LOCAL_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}
function saveLocal(apps: Application[]) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(apps))
  } catch {}
}

export type ImportResult =
  | { ok: true; count: number }
  | { ok: false; reason: string }

/**
 * Mode connecté : candidatures stockées dans Supabase (table public.applications).
 * Mode sans compte : candidatures dans le localStorage du navigateur, aucun appel à Supabase.
 * Les modifs sont appliquées tout de suite à l'écran, puis envoyées à la base ;
 * en cas d'erreur on recharge depuis la base et on prévient via onError.
 */
export function useApplications(onError?: (message: string) => void) {
  const { mode } = useMode()
  const local = mode === 'local'
  const [applications, setApplications] = useState<Application[]>(() => (local ? loadLocal() : []))
  const [loading, setLoading] = useState(!local)
  const onErrorRef = useRef(onError)
  onErrorRef.current = onError

  const reload = useCallback(async () => {
    if (local) {
      setApplications(loadLocal())
      setLoading(false)
      return
    }
    const { data, error } = await supabase
      .from('applications')
      .select('*')
      .order('created_at', { ascending: false })
    if (error) {
      onErrorRef.current?.(error.message)
    } else {
      setApplications((data as ApplicationRow[]).map(rowToApp))
    }
    setLoading(false)
  }, [local])

  useEffect(() => {
    reload()
  }, [reload])

  // Sans compte : chaque changement est sauvegardé dans le navigateur
  useEffect(() => {
    if (local && !loading) saveLocal(applications)
  }, [local, loading, applications])

  /** Lance une requête ; si elle échoue, on resynchronise avec la base */
  /** Exécute une requête Supabase (fabriquée à la demande, jamais appelée sans compte) */
  const run = useCallback(
    async (makeQuery: () => PromiseLike<{ error: { message: string } | null }>) => {
      if (local) return
      const { error } = await makeQuery()
      if (error) {
        onErrorRef.current?.(error.message)
        reload()
      }
    },
    [reload, local]
  )

  const addApplication = useCallback((data: Omit<Application, 'id' | 'createdAt'>) => {
    const newApp: Application = {
      ...data,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    }
    setApplications(prev => [newApp, ...prev])
    run(() => supabase.from('applications').insert(appToRow(newApp)))
  }, [run])

  const updateApplication = useCallback((id: string, data: Partial<Application>) => {
    setApplications(prev => prev.map(app => (app.id === id ? { ...app, ...data } : app)))
    const { id: _id, createdAt: _c, ...rest } = data
    run(() => supabase.from('applications').update(appToRow(rest)).eq('id', id))
  }, [run])

  const updateStatus = useCallback((id: string, statut: Status) => {
    setApplications(prev => prev.map(app => (app.id === id ? { ...app, statut } : app)))
    run(() => supabase.from('applications').update({ statut }).eq('id', id))
  }, [run])

  const deleteApplication = useCallback((id: string) => {
    setApplications(prev => prev.filter(app => app.id !== id))
    run(() => supabase.from('applications').delete().eq('id', id))
  }, [run])

  const clearAll = useCallback(() => {
    setApplications([])
    // RLS : ne supprime que les candidatures de l'utilisateur connecté
    run(() => supabase.from('applications').delete().not('id', 'is', null))
  }, [run])

  const exportData = useCallback((): number => {
    const blob = new Blob([JSON.stringify(applications, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `jobtracker_${new Date().toISOString().split('T')[0]}.json`
    a.click()
    URL.revokeObjectURL(url)
    return applications.length
  }, [applications])

  /** Import d'un export JSON : ajoute ou met à jour (par id), ne supprime rien */
  const importData = useCallback(async (file: File): Promise<ImportResult> => {
    let data: unknown
    try {
      data = JSON.parse(await file.text())
    } catch {
      return { ok: false, reason: 'Fichier JSON illisible ou corrompu.' }
    }
    if (!Array.isArray(data)) {
      return { ok: false, reason: 'Le fichier ne contient pas un tableau de candidatures.' }
    }
    const valid = data.every(
      (item: unknown) =>
        typeof item === 'object' && item !== null && 'id' in item && 'entreprise' in item
    )
    if (!valid) return { ok: false, reason: 'Le format des données est invalide.' }

    if (local) {
      // Sans compte : on fusionne par id avec ce qui existe déjà dans le navigateur
      const incoming = data as Application[]
      setApplications(prev => {
        const byId = new Map(prev.map(a => [a.id, a]))
        incoming.forEach(a => byId.set(a.id, a))
        return [...byId.values()]
      })
      return { ok: true, count: incoming.length }
    }

    const rows = (data as Application[]).map(appToRow)
    const { error } = await supabase.from('applications').upsert(rows, { onConflict: 'id' })
    if (error) return { ok: false, reason: error.message }
    await reload()
    return { ok: true, count: rows.length }
  }, [reload, local])

  return {
    mode,
    applications,
    loading,
    addApplication,
    updateApplication,
    updateStatus,
    deleteApplication,
    clearAll,
    exportData,
    importData,
  }
}

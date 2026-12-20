import { useState, useEffect, useCallback, useRef } from 'react'
import { Application, Status } from '../types'
import { supabase, rowToApp, appToRow, ApplicationRow } from '../lib/supabase'

export type ImportResult =
  | { ok: true; count: number }
  | { ok: false; reason: string }

/**
 * Candidatures stockées dans Supabase (table public.applications).
 * Les modifs sont appliquées tout de suite à l'écran, puis envoyées à la base ;
 * en cas d'erreur on recharge depuis la base et on prévient via onError.
 */
export function useApplications(onError?: (message: string) => void) {
  const [applications, setApplications] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)
  const onErrorRef = useRef(onError)
  onErrorRef.current = onError

  const reload = useCallback(async () => {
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
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  /** Lance une requête ; si elle échoue, on resynchronise avec la base */
  const run = useCallback(
    async (query: PromiseLike<{ error: { message: string } | null }>) => {
      const { error } = await query
      if (error) {
        onErrorRef.current?.(error.message)
        reload()
      }
    },
    [reload]
  )

  const addApplication = useCallback((data: Omit<Application, 'id' | 'createdAt'>) => {
    const newApp: Application = {
      ...data,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    }
    setApplications(prev => [newApp, ...prev])
    run(supabase.from('applications').insert(appToRow(newApp)))
  }, [run])

  const updateApplication = useCallback((id: string, data: Partial<Application>) => {
    setApplications(prev => prev.map(app => (app.id === id ? { ...app, ...data } : app)))
    const { id: _id, createdAt: _c, ...rest } = data
    run(supabase.from('applications').update(appToRow(rest)).eq('id', id))
  }, [run])

  const updateStatus = useCallback((id: string, statut: Status) => {
    setApplications(prev => prev.map(app => (app.id === id ? { ...app, statut } : app)))
    run(supabase.from('applications').update({ statut }).eq('id', id))
  }, [run])

  const deleteApplication = useCallback((id: string) => {
    setApplications(prev => prev.filter(app => app.id !== id))
    run(supabase.from('applications').delete().eq('id', id))
  }, [run])

  const clearAll = useCallback(() => {
    setApplications([])
    // RLS : ne supprime que les candidatures de l'utilisateur connecté
    run(supabase.from('applications').delete().not('id', 'is', null))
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

    const rows = (data as Application[]).map(appToRow)
    const { error } = await supabase.from('applications').upsert(rows, { onConflict: 'id' })
    if (error) return { ok: false, reason: error.message }
    await reload()
    return { ok: true, count: rows.length }
  }, [reload])

  return {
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

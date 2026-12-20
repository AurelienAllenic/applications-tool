import { createClient } from '@supabase/supabase-js'
import { Application, Status } from '../types'

const url = import.meta.env.VITE_SUPABASE_URL as string
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string

if (!url || !key) {
  throw new Error('VITE_SUPABASE_URL ou VITE_SUPABASE_PUBLISHABLE_KEY manquant dans le .env')
}

export const supabase = createClient(url, key)

/** Ligne telle que stockée dans la table public.applications */
export interface ApplicationRow {
  id: string
  user_id?: string
  entreprise: string
  poste: string
  localisation: string
  date_envoi: string | null
  lien_offre: string
  contact: string
  salaire: string
  statut: Status
  date_relance: string | null
  commentaires: string
  created_at: string
  updated_at?: string
}

const orNull = (v: string | undefined) => (v && v.trim() ? v : null)

export function rowToApp(r: ApplicationRow): Application {
  return {
    id: r.id,
    entreprise: r.entreprise,
    poste: r.poste,
    localisation: r.localisation,
    dateEnvoi: r.date_envoi ?? '',
    lienOffre: r.lien_offre,
    contact: r.contact,
    salaire: r.salaire,
    statut: r.statut,
    dateRelance: r.date_relance ?? '',
    commentaires: r.commentaires,
    createdAt: r.created_at,
  }
}

/** Convertit un objet Application (complet ou partiel) en colonnes SQL */
export function appToRow(a: Partial<Application>): Partial<ApplicationRow> {
  const row: Partial<ApplicationRow> = {}
  if (a.id !== undefined) row.id = a.id
  if (a.entreprise !== undefined) row.entreprise = a.entreprise.trim()
  if (a.poste !== undefined) row.poste = a.poste
  if (a.localisation !== undefined) row.localisation = a.localisation
  if (a.dateEnvoi !== undefined) row.date_envoi = orNull(a.dateEnvoi)
  if (a.lienOffre !== undefined) row.lien_offre = a.lienOffre
  if (a.contact !== undefined) row.contact = a.contact
  if (a.salaire !== undefined) row.salaire = a.salaire
  if (a.statut !== undefined) row.statut = a.statut
  if (a.dateRelance !== undefined) row.date_relance = orNull(a.dateRelance)
  if (a.commentaires !== undefined) row.commentaires = a.commentaires
  if (a.createdAt !== undefined) row.created_at = a.createdAt
  return row
}

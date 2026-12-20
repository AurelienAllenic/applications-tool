// Import ponctuel d'un export JSON du dashboard (ancien localStorage) vers Supabase.
// Usage : npm run import:json            (prend le dernier export dans Téléchargements)
//      ou npm run import:json -- "chemin\vers\fichier.json"
// Lit VITE_SUPABASE_URL, SUPABASE_SECRET_KEY et OWNER_USER_ID dans le .env.
// Upsert par id : relancer le script ne crée pas de doublons.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createClient } from '@supabase/supabase-js'

const { VITE_SUPABASE_URL, SUPABASE_SECRET_KEY, OWNER_USER_ID } = process.env
if (!VITE_SUPABASE_URL || !SUPABASE_SECRET_KEY || !OWNER_USER_ID) {
  console.error('Il manque VITE_SUPABASE_URL, SUPABASE_SECRET_KEY ou OWNER_USER_ID dans le .env')
  process.exit(1)
}
// Sans argument : prend le jobtracker_*.json le plus récent du dossier Téléchargements
function latestExport() {
  const dir = join(homedir(), 'Downloads')
  const files = readdirSync(dir)
    .filter(f => /^jobtracker_.*\.json$/.test(f))
    .map(f => join(dir, f))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
  return files[0]
}
const file = process.argv[2] ?? latestExport()
if (!file) {
  console.error('Aucun jobtracker_*.json trouvé dans Téléchargements : donne le chemin en argument.')
  process.exit(1)
}
console.log(`Fichier importé : ${file}`)

const apps = JSON.parse(readFileSync(file, 'utf8'))
const orNull = v => (v && String(v).trim() ? v : null)
const rows = apps.map(a => ({
  id: a.id,
  user_id: OWNER_USER_ID,
  entreprise: a.entreprise.trim(),
  poste: a.poste ?? '',
  localisation: a.localisation ?? '',
  date_envoi: orNull(a.dateEnvoi),
  lien_offre: a.lienOffre ?? '',
  contact: a.contact ?? '',
  salaire: a.salaire ?? '',
  statut: a.statut,
  date_relance: orNull(a.dateRelance),
  commentaires: a.commentaires ?? '',
  created_at: a.createdAt,
}))

const supabase = createClient(VITE_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
})
const { error } = await supabase.from('applications').upsert(rows, { onConflict: 'id' })
if (error) {
  console.error('Erreur Supabase :', error.message)
  process.exitCode = 1
} else {
  const { count } = await supabase
    .from('applications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', OWNER_USER_ID)
  console.log(`${rows.length} candidatures envoyées · ${count} en base pour ton compte.`)
}

import { createContext, useContext } from 'react'

/**
 * 'cloud' : connecté, candidatures dans Supabase (ton compte)
 * 'local' : sans compte, candidatures stockées seulement dans ce navigateur
 */
export type StorageMode = 'cloud' | 'local'

export const GUEST_KEY = 'jobtracker_guest'

export const ModeContext = createContext<{ mode: StorageMode; leave: () => void }>({
  mode: 'local',
  leave: () => {},
})

export const useMode = () => useContext(ModeContext)

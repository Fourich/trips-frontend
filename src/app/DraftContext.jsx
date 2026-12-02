import { createContext, useContext, useEffect, useState } from 'react'
import { createDraft, localDate, validCriteria } from '../features/draft'

const DraftContext = createContext(null)
const storageKey = 'trips.draft.v1'

function loadDraft() {
  const fallback = createDraft()
  try {
    const saved = JSON.parse(window.localStorage.getItem(storageKey) ?? 'null')
    if (!saved || !validCriteria(saved) || saved.departureDate < localDate()) return fallback
    return { ...fallback, ...saved, filters: { ...fallback.filters, ...saved.filters } }
  } catch {
    return fallback
  }
}

export function DraftProvider({ children }) {
  const [draft, setDraft] = useState(loadDraft)
  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(draft))
    } catch {
      // The draft is still available in this tab.
    }
  }, [draft])

  return <DraftContext.Provider value={{ draft, setDraft }}>{children}</DraftContext.Provider>
}

export function useDraft() {
  return useContext(DraftContext)
}

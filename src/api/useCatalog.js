import { useEffect, useState } from 'react'

export function useCatalog(fetcher, query, enabled = true) {
  const key = enabled ? JSON.stringify(query) : null
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({})
  const matching = result.key === key && result.attempt === attempt

  useEffect(() => {
    if (key === null) return undefined
    const controller = new AbortController()
    const parameters = JSON.parse(key)
    fetcher(parameters, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setResult({ key, attempt, data })
      })
      .catch(error => {
        if (!controller.signal.aborted) setResult({ key, attempt, error })
      })
    return () => controller.abort()
  }, [attempt, fetcher, key])

  return {
    data: matching ? result.data : undefined,
    error: matching ? result.error : undefined,
    loading: key !== null && !matching,
    retry: () => setAttempt(value => value + 1),
  }
}

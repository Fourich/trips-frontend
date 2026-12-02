import { useEffect, useRef, useState } from 'react'
import { makeIdempotencyKey } from '../features/pendingBooking'

export function useOrderMutation(order, refresh) {
  const [busy, setBusy] = useState(false)
  const [issue, setIssue] = useState(null)
  const requestInProgress = useRef(false)
  const active = useRef(false)
  const actionKeys = useRef(new Map())
  const acknowledged = issue?.applied(order) ?? false

  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])

  useEffect(() => {
    if (!acknowledged) return
    actionKeys.current.delete(issue.signature)
    setIssue(null)
    issue.onSuccess(order)
  }, [acknowledged, issue, order])

  async function mutate(signature, apply, applied, onSuccess) {
    if (requestInProgress.current) return
    requestInProgress.current = true
    setBusy(true)
    setIssue(null)
    const keys = actionKeys.current
    try {
      if (!keys.has(signature)) keys.set(signature, makeIdempotencyKey())
      const snapshot = await apply(keys.get(signature))
      keys.delete(signature)
      if (active.current) onSuccess(snapshot)
    } catch (error) {
      if (!active.current) return
      if ([400, 404, 409, 422].includes(error.status)) keys.delete(signature)
      const message = error.status === 409 ? 'Состояние заказа изменилось. Проверяем актуальные данные.'
        : error.status === 400 || error.status === 422 ? 'Этот вариант больше не доступен. Выберите другой.'
          : 'Не удалось получить ответ. Проверьте соединение и повторите действие.'
      setIssue({ signature, message, applied, onSuccess })
      refresh()
    } finally {
      requestInProgress.current = false
      if (active.current) setBusy(false)
    }
  }

  return { busy, error: acknowledged ? null : issue?.message, mutate, clearError: () => setIssue(null) }
}

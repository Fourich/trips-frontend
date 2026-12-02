import { useEffect, useRef, useState } from 'react'
import { hotelReplacementApplied } from '../features/orderReplacement'
import { makeIdempotencyKey } from '../features/pendingBooking'
import { tripsApi } from './trips'

export function useOrderMutation(order, refresh) {
  const [busy, setBusy] = useState(false)
  const [issue, setIssue] = useState(null)
  const requestInProgress = useRef(false)
  const active = useRef(false)
  const actionKeys = useRef(new Map())
  const acknowledged = Boolean(order && issue?.applied(order))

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
    let snapshot
    try {
      if (!keys.has(signature)) keys.set(signature, makeIdempotencyKey())
      snapshot = await apply(keys.get(signature))
      keys.delete(signature)
    } catch (error) {
      if (!active.current) return
      if ([400, 404, 409, 422].includes(error.status)) keys.delete(signature)
      const message = error.status === 409 ? 'Состояние заказа изменилось. Проверяем актуальные данные.'
        : error.status === 400 || error.status === 422 ? 'Этот вариант больше не доступен. Выберите другой.'
          : 'Не удалось получить ответ. Проверьте соединение и повторите действие.'
      setIssue({ signature, message, applied, onSuccess })
      refresh()
      return
    } finally {
      requestInProgress.current = false
      if (active.current) setBusy(false)
    }
    if (active.current) onSuccess(snapshot)
  }

  function replaceFlight(direction, flightId, onSuccess) {
    return mutate('flight:' + direction + ':' + flightId,
      key => tripsApi.replaceFlight(order.id, direction, flightId, key),
      next => next.updatedAt !== order.updatedAt
        && next.flights.some(flight => flight.direction === direction && flight.id === flightId),
      onSuccess)
  }

  function replaceHotel(hotelId, onSuccess) {
    return mutate('hotel:' + hotelId, key => tripsApi.replaceHotel(order.id, hotelId, key),
      next => hotelReplacementApplied(order, next, hotelId), onSuccess)
  }

  function cancelTrip(onSuccess) {
    return mutate('cancel', key => tripsApi.cancel(order.id, key),
      next => ['COMPENSATING', 'CANCELLED', 'COMPENSATION_FAILED'].includes(next.status), onSuccess)
  }

  return { busy, error: acknowledged ? null : issue?.message, clearError: () => setIssue(null), replaceFlight, replaceHotel, cancelTrip }
}

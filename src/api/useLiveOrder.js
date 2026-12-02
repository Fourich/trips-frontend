import { useEffect, useMemo, useRef, useState } from 'react'
import { tripsApi } from './trips'
import { newestOrderSnapshot, shouldPollOrder } from '../features/orderStatus'

const cacheKey = 'trips.order.v1'
const lastOrderKey = 'trips.last-order.v1'
const refreshEvents = ['online', 'pageshow', 'focus']

export function lastKnownOrder(id) {
  try {
    const order = JSON.parse(window.sessionStorage.getItem(cacheKey) || 'null')
    return id === order?.id ? order : null
  } catch {
    return null
  }
}

export function lastOrderId() {
  try {
    return window.localStorage.getItem(lastOrderKey)
  } catch {
    return null
  }
}

function forgetOrder(id) {
  try {
    if (lastOrderId() === id) window.localStorage.removeItem(lastOrderKey)
    if (lastKnownOrder(id)) window.sessionStorage.removeItem(cacheKey)
  } catch {
    // Storage may be unavailable.
  }
}

function rememberOrder(order) {
  try {
    window.sessionStorage.setItem(cacheKey, JSON.stringify(order))
    window.localStorage.setItem(lastOrderKey, order.id)
  } catch {
    // The open page still keeps the latest response in memory.
  }
}

export function useLiveOrder(id, initialOrder) {
  const initial = useMemo(() => ({ id, order: newestOrderSnapshot(id, initialOrder, lastKnownOrder(id)) }), [id, initialOrder])
  const [result, setResult] = useState(initial)
  const controls = useRef(null)

  useEffect(() => {
    let { order } = initial
    if (order) rememberOrder(order)
    let controller
    let timer
    let active = true
    setResult(initial)

    function save(snapshot) {
      order = snapshot
      rememberOrder(order)
      setResult({ id, order, checked: true })
    }

    async function refresh(force = false) {
      if (!active || (controller && !force)) return
      clearTimeout(timer)
      controller?.abort()
      controller = new AbortController()
      const { signal } = controller
      let failure
      try {
        const snapshot = await tripsApi.getTrip(id, signal)
        if (!signal.aborted) save(snapshot)
      } catch (error) {
        failure = error
        if (!signal.aborted) {
          if (error.status === 404) {
            order = null
            forgetOrder(id)
          }
          setResult({ id, order, error, checked: true })
        }
      } finally {
        if (!signal.aborted) {
          controller = null
          if (shouldPollOrder(order, failure)) timer = setTimeout(refresh, 2000)
        }
      }
    }

    function updateFromMutation(snapshot) {
      if (!active) return
      if (snapshot?.id === id && newestOrderSnapshot(id, order, snapshot) === snapshot) save(snapshot)
      refresh(true)
    }

    function stop() {
      active = false
      clearTimeout(timer)
      controller?.abort()
    }

    controls.current = { refresh: () => refresh(true), updateFromMutation, stop }
    const subscriptions = new AbortController()
    refresh()
    for (const event of refreshEvents) {
      window.addEventListener(event, () => refresh(), { signal: subscriptions.signal })
    }
    return () => {
      stop()
      subscriptions.abort()
      controls.current = null
    }
  }, [id, initial])

  const current = result.id === id ? result : initial
  return {
    order: current.order,
    checking: !current.checked,
    error: current.error,
    refresh: () => controls.current?.refresh(),
    updateFromMutation: snapshot => controls.current?.updateFromMutation(snapshot),
    dismiss: () => {
      controls.current?.stop()
      forgetOrder(id)
    },
  }
}

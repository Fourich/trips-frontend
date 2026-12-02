import { useEffect, useRef, useState } from 'react'
import { tripsApi } from './trips'
import { newestOrderSnapshot, shouldPollOrder } from '../features/orderStatus'

const cacheKey = 'trips.order.v1'
const lastOrderKey = 'trips.last-order.v1'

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
  const initial = newestOrderSnapshot(id, initialOrder, lastKnownOrder(id))
  const [result, setResult] = useState(() => ({ id, order: initial }))
  const controls = useRef(null)

  useEffect(() => {
    let order = newestOrderSnapshot(id, initialOrder, lastKnownOrder(id))
    if (order) rememberOrder(order)
    let controller
    let timer
    let active = true
    setResult({ id, order })

    function save(snapshot) {
      order = snapshot
      rememberOrder(order)
      setResult({ id, order })
    }

    async function refresh() {
      if (!active) return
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
        if (!signal.aborted) setResult({ id, order, error })
      } finally {
        if (!signal.aborted && shouldPollOrder(order, failure)) timer = setTimeout(refresh, 2000)
      }
    }

    function updateFromMutation(snapshot) {
      if (!active) return
      if (snapshot?.id === id && newestOrderSnapshot(id, order, snapshot) === snapshot) save(snapshot)
      refresh()
    }

    function stop() {
      active = false
      clearTimeout(timer)
      controller?.abort()
    }

    controls.current = { refresh, updateFromMutation, stop }
    refresh()
    window.addEventListener('online', refresh)
    window.addEventListener('pageshow', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      stop()
      window.removeEventListener('online', refresh)
      window.removeEventListener('pageshow', refresh)
      window.removeEventListener('focus', refresh)
      controls.current = null
    }
  }, [id, initialOrder])

  const current = result.id === id ? result : { order: initial }
  return {
    order: current.order,
    error: current.error,
    refresh: () => controls.current?.refresh(),
    updateFromMutation: snapshot => controls.current?.updateFromMutation(snapshot),
    dismiss: () => {
      controls.current?.stop()
      forgetOrder(id)
    },
  }
}

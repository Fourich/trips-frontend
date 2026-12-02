import { tripsApi } from '../api/trips.js'

const storageKey = 'trips.pending-booking.v1'

export function readPendingBooking(storage) {
  try {
    const pending = JSON.parse((storage ?? window.localStorage).getItem(storageKey) || 'null')
    return pending?.key && pending.body ? pending : null
  } catch {
    return null
  }
}

export function clearPendingBooking(key, storage) {
  try {
    const target = storage ?? window.localStorage
    if (readPendingBooking(target)?.key === key) target.removeItem(storageKey)
  } catch {
    // Storage may be unavailable.
  }
}

export function makeIdempotencyKey() {
  return crypto.randomUUID()
}

export async function completeBooking(body, {
  storage = window.localStorage,
  api = tripsApi,
  makeKey = makeIdempotencyKey,
} = {}) {
  const pending = readPendingBooking(storage)
  if (pending) {
    try {
      return await api.findByKey(pending.key)
    } catch (error) {
      if (error.status !== 404) throw error
    }
    return api.createTrip(pending.body, pending.key)
  }

  const booking = { key: makeKey(), body }
  storage.setItem(storageKey, JSON.stringify(booking))
  return api.createTrip(booking.body, booking.key)
}

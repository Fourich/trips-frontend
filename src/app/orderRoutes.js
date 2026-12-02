import { OUTBOUND, RETURN } from '../features/draft.js'

export function orderPath(id) {
  return '/orders/' + encodeURIComponent(id)
}

export function replacementPath(id, direction) {
  const params = new URLSearchParams({ order: id })
  if (direction) params.set('direction', direction.toLowerCase())
  return (direction ? '/flights?' : '/hotels?') + params
}

export function readFlightDirection(params) {
  const direction = (params.get('direction') ?? OUTBOUND).toUpperCase()
  return direction === OUTBOUND || direction === RETURN ? direction : null
}

export function readReplacement(search) {
  const params = new URLSearchParams(search)
  const id = params.get('order')
  return id ? { id, direction: readFlightDirection(params) } : null
}

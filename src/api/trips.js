export const TRIPS_API_PATH = '/api/v2'

async function request(path, { method = 'GET', body, key, signal } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (key) headers['Idempotency-Key'] = key
  const response = await fetch(TRIPS_API_PATH + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
    cache: 'no-store',
  })

  const contentType = response.headers.get('Content-Type') ?? ''
  const data = contentType.includes('json') ? await response.json().catch(error => {
    if (signal?.aborted || error.name === 'AbortError') throw error
    return null
  }) : null
  if (response.ok && data !== null) return data

  const error = new Error(response.ok
    ? 'API поездок вернул некорректный ответ'
    : data?.message || data?.detail || 'Запрос не выполнен')
  error.status = response.ok ? 502 : response.status
  error.method = method
  throw error
}

function catalogPath(kind, parameters) {
  return '/catalog/' + kind + '?' + new URLSearchParams(parameters).toString()
}

export const tripsApi = {
  flights: (query, signal) => request(catalogPath('flights', query), { signal }),
  hotels: (query, signal) => request(catalogPath('hotels', query), { signal }),
  extras: signal => request('/catalog/extras', { signal }),
  createTrip: (body, key) => request('/trips', { method: 'POST', body, key }),
  findByKey: (key, signal) => request('/trips/by-key/' + encodeURIComponent(key), { signal }),
  getTrip: (id, signal) => request('/trips/' + encodeURIComponent(id), { signal }),
  replaceFlight: (id, direction, flightId, key) => request(
    '/trips/' + encodeURIComponent(id) + '/flights/' + encodeURIComponent(direction),
    { method: 'PUT', body: { flightId }, key },
  ),
  replaceHotel: (id, hotelId, key) => request(
    '/trips/' + encodeURIComponent(id) + '/hotel',
    { method: 'PUT', body: { hotelId }, key },
  ),
  cancel: (id, key) => request('/trips/' + encodeURIComponent(id) + '/cancel', { method: 'POST', key }),
}

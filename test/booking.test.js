import assert from 'node:assert/strict'
import { test } from 'node:test'
import { tripsApi } from '../src/api/trips.js'
import { orderPath, readReplacement, replacementPath } from '../src/app/orderRoutes.js'
import {
  applyCriteria, createDraft, getHotelStay, selectFlight, selectHotel, toTripRequest, validCriteria,
} from '../src/features/draft.js'
import { formatCompactDate, lengthOfStay } from '../src/features/format.js'
import { flightAlternatives, hotelAlternatives } from '../src/features/orderReplacement.js'
import { clearPendingBooking, completeBooking, readPendingBooking } from '../src/features/pendingBooking.js'
import { getOrderNotice, newestOrderSnapshot, shouldPollOrder } from '../src/features/orderStatus.js'

const outbound = { id: 'out', date: '2026-12-12', arrivalDate: '2026-12-13' }
const inbound = { id: 'back', date: '2026-12-15', arrivalDate: '2026-12-15' }
const hotel = { id: 'hotel' }

test('replacement links preserve the order and recognize only supported flight directions', () => {
  const url = new URL(replacementPath('trip/123', 'RETURN'), 'http://localhost')
  assert.equal(url.pathname, '/flights')
  assert.deepEqual(readReplacement(url.search), { id: 'trip/123', direction: 'RETURN' })
  assert.deepEqual(readReplacement('?order=trip&direction=wrong'), { id: 'trip', direction: null })
  assert.equal(orderPath('trip/123'), '/orders/trip%2F123')
  assert.equal(replacementPath('trip'), '/hotels?order=trip')
})

test('flight replacement excludes the failed offer and keeps the existing stay and confirmed return feasible', () => {
  const failed = { ...outbound, direction: 'OUTBOUND', status: 'FAILED', arrivalTime: '10:00' }
  const confirmedReturn = { ...inbound, direction: 'RETURN', status: 'SUCCESS', departureTime: '08:00' }
  const order = { flights: [failed, confirmedReturn], hotelStay: { checkInDate: '2026-12-13' } }
  const compatible = { ...failed, id: 'earlier' }
  const missesStay = { ...failed, id: 'late', arrivalDate: '2026-12-14' }

  assert.deepEqual(flightAlternatives(order, 'OUTBOUND', [failed, missesStay, compatible], []), [compatible])
  assert.deepEqual(flightAlternatives(order, 'OUTBOUND', [failed], []), [])
})

test('hotel replacement excludes the current hotel and the last rejected replacement', () => {
  const current = { ...hotel, price: 6000 }
  const rejected = { id: 'rejected', price: 6200 }
  const nearby = { id: 'nearby', price: 6400 }
  const cheap = { id: 'cheap', price: 4500 }
  const order = { hotel: current, hotelChange: { hotelId: rejected.id, status: 'FAILED' } }

  assert.deepEqual(hotelAlternatives(order, [current, rejected, cheap, nearby]), [nearby, cheap])
})

test('flight date labels show the abbreviated month and weekday', () => {
  assert.equal(formatCompactDate('2027-01-01'), '1 янв, пт')
  assert.equal(formatCompactDate('2027-01-07'), '7 янв, чт')
  assert.equal(formatCompactDate('2038-09-30'), '30 сент, чт')
})

test('search accepts whole groups from one to twelve participants', () => {
  const draft = createDraft('2026-12-02')
  for (const guests of [1, 9, 12]) assert.equal(validCriteria({ ...draft, guests }), true)
  for (const guests of [0, 13, 1.5]) assert.equal(validCriteria({ ...draft, guests }), false)
})

test('changing the return date preserves the outbound flight and invalidates its dependents', () => {
  let draft = createDraft('2026-12-02')
  draft = selectFlight(draft, 'OUTBOUND', outbound)
  draft = selectFlight(draft, 'RETURN', inbound)
  draft = { ...selectHotel(draft, hotel), withTransfer: true, withInsurance: true, flightConfirmationShown: true }
  assert.equal(applyCriteria(draft, { returnDate: draft.returnDate }).flightConfirmationShown, true)
  draft = applyCriteria(draft, { returnDate: '2026-12-16' })
  assert.equal(draft.outboundFlight.id, 'out')
  assert.equal(draft.returnFlight, null)
  assert.equal(draft.hotel, null)
  assert.equal(draft.withTransfer, false)
  assert.equal(draft.withInsurance, true)
  assert.equal(draft.flightConfirmationShown, false)
})

test('one-way hotel starts on arrival and defaults to one night', () => {
  let draft = applyCriteria(createDraft('2026-12-02'), { tripType: 'ONE_WAY' })
  draft = selectFlight(draft, 'OUTBOUND', outbound)
  assert.deepEqual(getHotelStay(draft), { checkInDate: '2026-12-13', checkOutDate: '2026-12-14' })
  assert.equal(lengthOfStay(getHotelStay(draft)), 1)
  draft = selectHotel(draft, null)
  assert.equal(toTripRequest(draft).returnDate, null)
  assert.equal(toTripRequest(draft).hotel, null)
  assert.equal(lengthOfStay(toTripRequest(draft).hotel), 0)
  assert.equal(toTripRequest({ ...draft, withTransfer: true }).withTransfer, false)
})

test('an uncertain POST stays recoverable and retries the exact saved key and body', async () => {
  const values = new Map()
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) }
  const sent = []
  const suppliedBody = { origin: 'OMS' }
  const api = {
    async findByKey() { throw Object.assign(new Error(), { status: 404 }) },
    async createTrip(body, key) {
      sent.push({ body, key })
      assert.deepEqual(readPendingBooking(storage), { key, body })
      if (sent.length === 1) throw new Error('connection lost')
      return { id: 'order' }
    },
  }
  const options = { storage, api, makeKey: () => 'saved-key' }
  await assert.rejects(completeBooking(suppliedBody, options), /connection lost/)
  const trip = await completeBooking({ origin: 'MOW' }, options)
  assert.equal(trip.id, 'order')
  assert.deepEqual(sent, Array(2).fill({ body: suppliedBody, key: 'saved-key' }))
})

test('unavailable browser storage does not break reading or clearing pending bookings', t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window')
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'window', original)
    else delete globalThis.window
  })
  const denied = new DOMException('Storage denied', 'SecurityError')
  Object.defineProperty(globalThis, 'window', {
    configurable: true, value: { get localStorage() { throw denied } },
  })

  assert.equal(readPendingBooking(), null)
  assert.doesNotThrow(() => clearPendingBooking('key'))
  assert.doesNotThrow(() => clearPendingBooking('key', {
    getItem: () => JSON.stringify({ key: 'key', body: {} }),
    removeItem() { throw denied },
  }))
})

test('status copy explains a provider timeout and identifies a failed replacement transfer', () => {
  assert.deepEqual(
    getOrderNotice({ status: 'WAITING_FOR_FLIGHT', failureReason: 'FLIGHT provider timed out' }),
    ['warning', 'Нужен другой рейс', 'Авиакомпания не ответила вовремя. Выберите другой рейс или отмените поездку.'],
  )
  assert.deepEqual(getOrderNotice({
    status: 'WAITING_FOR_FLIGHT',
    flights: [{ status: 'FAILED' }, { status: 'FAILED' }],
  }), ['warning', 'Нужны другие рейсы', 'Оба рейса не подтверждены. Замените их в любом порядке или отмените поездку.'])
  assert.deepEqual(getOrderNotice({
    status: 'COMPLETED',
    hotel: { id: 'confirmed' },
    hotelChange: { status: 'FAILED', failureReason: 'Transfer provider unavailable' },
  }), ['warning', 'Не удалось изменить отель', 'Не удалось оформить трансфер к новому отелю. Прежняя бронь сохранена.'])
})

test('polling resumes after a transient failure and stops for a missing or finished order', () => {
  assert.equal(shouldPollOrder(null, new Error('network down')), true)
  assert.equal(shouldPollOrder({ status: 'COMPLETED' }, { status: 503 }), true)
  assert.equal(shouldPollOrder({ status: 'IN_PROGRESS' }, { status: 404 }), false)
  assert.equal(shouldPollOrder({ status: 'WAITING_FOR_HOTEL' }), false)
  assert.equal(shouldPollOrder({ status: 'COMPLETED', hotelChange: { status: 'IN_PROGRESS' } }), true)
  assert.equal(shouldPollOrder({ status: 'COMPLETED', hotelChange: { status: 'SUCCEEDED' } }), false)
})

test('returning to a tracked order keeps the freshest snapshot for that order', () => {
  const accepted = { id: 'trip', updatedAt: '2026-12-02T06:00:00Z', status: 'IN_PROGRESS' }
  const completed = { id: 'trip', updatedAt: '2026-12-02T06:00:02Z', status: 'COMPLETED' }
  assert.equal(newestOrderSnapshot('trip', accepted, completed), completed)
  assert.equal(newestOrderSnapshot('trip', completed, accepted), completed)
  assert.equal(newestOrderSnapshot('trip', completed, { ...accepted, id: 'other' }), completed)
  assert.equal(newestOrderSnapshot('other', accepted, completed), null)
})

test('all trips requests match the backend routes, methods and idempotency headers', async t => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (path, request) => {
    calls.push({
      method: request.method,
      path,
      key: request.headers['Idempotency-Key'],
      body: request.body === undefined ? undefined : JSON.parse(request.body),
    })
    return Response.json({})
  })

  await tripsApi.flights({ origin: 'OMS', destination: 'MOW', date: '2027-01-15', guests: 2 })
  await tripsApi.hotels({ destination: 'MOW', checkInDate: '2027-01-15', checkOutDate: '2027-01-18', guests: 2 })
  await tripsApi.extras()
  await tripsApi.createTrip({ tripType: 'ONE_WAY' }, 'create-key')
  await tripsApi.getTrip('order')
  await tripsApi.findByKey('create-key')
  await tripsApi.replaceFlight('order', 'RETURN', 'new-flight', 'flight-key')
  await tripsApi.replaceHotel('order', null, 'hotel-key')
  await tripsApi.cancel('order', 'cancel-key')

  assert.deepEqual(calls.map(({ method, path, key, body }) => [method, path, key, body]), [
    ['GET', '/api/v2/catalog/flights?origin=OMS&destination=MOW&date=2027-01-15&guests=2', undefined, undefined],
    ['GET', '/api/v2/catalog/hotels?destination=MOW&checkInDate=2027-01-15&checkOutDate=2027-01-18&guests=2', undefined, undefined],
    ['GET', '/api/v2/catalog/extras', undefined, undefined],
    ['POST', '/api/v2/trips', 'create-key', { tripType: 'ONE_WAY' }],
    ['GET', '/api/v2/trips/order', undefined, undefined],
    ['GET', '/api/v2/trips/by-key/create-key', undefined, undefined],
    ['PUT', '/api/v2/trips/order/flights/RETURN', 'flight-key', { flightId: 'new-flight' }],
    ['PUT', '/api/v2/trips/order/hotel', 'hotel-key', { hotelId: null }],
    ['POST', '/api/v2/trips/order/cancel', 'cancel-key', undefined],
  ])
})

test('an HTML response from the wrong upstream is reported as an API error', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('<html></html>', {
    headers: { 'Content-Type': 'text/html' },
  }))

  await assert.rejects(tripsApi.extras(), { status: 502, method: 'GET' })
})

test('malformed API JSON preserves failure statuses and reports malformed success as an upstream error', async t => {
  t.mock.method(globalThis, 'fetch', async (path, request) => new Response('{', {
    status: request.method === 'POST' ? 400 : path.endsWith('/missing') ? 404 : 200,
    headers: { 'Content-Type': 'application/json' },
  }))

  await assert.rejects(tripsApi.createTrip({}, 'key'), { status: 400, method: 'POST' })
  await assert.rejects(tripsApi.getTrip('missing'), { status: 404, method: 'GET' })
  await assert.rejects(tripsApi.extras(), { status: 502, method: 'GET' })
})

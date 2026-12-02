import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  applyCriteria, createDraft, getHotelStay, selectFlight, selectHotel, toTripRequest, validCriteria,
} from '../src/features/draft.js'
import { formatCompactDate, lengthOfStay } from '../src/features/format.js'
import { completeBooking, readPendingBooking } from '../src/features/pendingBooking.js'
import { getOrderNotice, newestOrderSnapshot, shouldPollOrder } from '../src/features/orderStatus.js'

const outbound = { id: 'out', date: '2026-12-12', arrivalDate: '2026-12-13' }
const inbound = { id: 'back', date: '2026-12-15', arrivalDate: '2026-12-15' }
const hotel = { id: 'hotel' }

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

test('status copy explains a provider timeout and identifies a failed replacement transfer', () => {
  assert.deepEqual(
    getOrderNotice({ status: 'WAITING_FOR_FLIGHT', failureReason: 'FLIGHT provider timed out' }),
    ['warning', 'Нужен другой рейс', 'Авиакомпания не ответила вовремя. Выберите другой рейс или отмените поездку.'],
  )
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

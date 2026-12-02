export const cities = {
  OMS: 'Омск', MOW: 'Москва', LED: 'Санкт-Петербург',
  KZN: 'Казань', SVX: 'Екатеринбург', AER: 'Сочи',
}

export const cityOptions = Object.entries(cities).map(([code, label]) => ({ value: code, label, detail: code }))

export const OUTBOUND = 'OUTBOUND'
export const RETURN = 'RETURN'
export const ONE_WAY = 'ONE_WAY'
export const ROUND_TRIP = 'ROUND_TRIP'
export const MAX_GUESTS = 12

export function localDate(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return [date.getFullYear(), month, day].join('-')
}

export function addDays(value, amount) {
  const date = new Date(value + 'T12:00:00')
  date.setDate(date.getDate() + amount)
  return localDate(date)
}

export function createDraft(today = localDate()) {
  return {
    tripType: ROUND_TRIP,
    origin: 'OMS',
    destination: 'MOW',
    departureDate: addDays(today, 10),
    returnDate: addDays(today, 13),
    guests: 1,
    searchStarted: false,
    flightsConfirmed: false,
    flightConfirmationShown: false,
    outboundFlight: null,
    returnFlight: null,
    filters: { [OUTBOUND]: {}, [RETURN]: {}, hotel: {} },
    hotel: null,
    hotelDecision: null,
    stay: null,
    withInsurance: false,
    withTransfer: false,
  }
}

export function resetDraft({ tripType, origin, destination, departureDate, returnDate, guests }) {
  return {
    ...createDraft(),
    tripType,
    origin,
    destination,
    departureDate,
    returnDate,
    guests,
  }
}

function getDefaultStay(draft) {
  const checkInDate = draft.outboundFlight?.arrivalDate || draft.departureDate
  return {
    checkInDate,
    checkOutDate: draft.tripType === ROUND_TRIP ? draft.returnDate : addDays(checkInDate, 1),
  }
}

export function getHotelStay(draft) {
  return draft.stay ?? getDefaultStay(draft)
}

function clearHotel(draft) {
  return {
    ...draft,
    hotel: null,
    hotelDecision: draft.hotelDecision === 'skipped' ? 'skipped' : null,
    withTransfer: false,
  }
}

export function applyCriteria(draft, updates) {
  const next = { ...draft, ...updates, filters: { ...draft.filters } }
  if (next.tripType === ONE_WAY) {
    next.returnDate = null
  } else if (!next.returnDate || next.returnDate < next.departureDate) {
    next.returnDate = addDays(next.departureDate, 3)
  }

  const routeChanged = next.origin !== draft.origin || next.destination !== draft.destination
  const guestsChanged = next.guests !== draft.guests
  const departureChanged = next.departureDate !== draft.departureDate
  const returnChanged = next.returnDate !== draft.returnDate
  if (routeChanged || guestsChanged || departureChanged || returnChanged) next.flightConfirmationShown = false
  if (routeChanged || guestsChanged || departureChanged) {
    next.outboundFlight = null
    next.filters[OUTBOUND] = {}
  }
  if (routeChanged || guestsChanged || returnChanged) {
    next.returnFlight = null
    next.filters[RETURN] = {}
  }
  if (!hasFlights(next)) next.flightsConfirmed = false
  if (routeChanged || departureChanged || returnChanged) next.stay = null
  if (next.destination !== draft.destination || guestsChanged) next.filters.hotel = {}

  const previousStay = getHotelStay(draft)
  const nextStay = getHotelStay(next)
  if (next.destination !== draft.destination || guestsChanged
    || previousStay.checkInDate !== nextStay.checkInDate
    || previousStay.checkOutDate !== nextStay.checkOutDate) {
    return clearHotel(next)
  }
  return next
}

export function selectFlight(draft, direction, flight) {
  if (direction === RETURN) return { ...draft, returnFlight: flight }

  const next = { ...draft, outboundFlight: flight }
  if (!flightsConnect(flight, next.returnFlight)) next.returnFlight = null
  const arrivalChanged = getDefaultStay(next).checkInDate !== getDefaultStay(draft).checkInDate
  return arrivalChanged ? clearHotel({ ...next, stay: null }) : next
}

export function flightsConnect(outbound, inbound) {
  if (!outbound?.arrivalDate || !outbound?.arrivalTime || !inbound?.date || !inbound?.departureTime) return true
  const arrival = outbound.arrivalDate + 'T' + outbound.arrivalTime
  const departure = inbound.date + 'T' + inbound.departureTime
  return departure > arrival
}

export function selectHotel(draft, hotel) {
  return {
    ...draft,
    hotel,
    hotelDecision: hotel ? 'selected' : 'skipped',
    withTransfer: hotel ? draft.withTransfer : false,
  }
}

export function setHotelStay(draft, stay) {
  const previousStay = getHotelStay(draft)
  if (stay.checkInDate === previousStay.checkInDate && stay.checkOutDate === previousStay.checkOutDate) {
    return draft
  }
  return clearHotel({ ...draft, stay })
}

export function updateFilters(draft, section, filters) {
  return { ...draft, filters: { ...draft.filters, [section]: filters } }
}

export function hasFlights(draft) {
  return Boolean(draft.outboundFlight && (draft.tripType === ONE_WAY || draft.returnFlight))
}

export function toTripRequest(draft) {
  return {
    tripType: draft.tripType,
    origin: draft.origin,
    destination: draft.destination,
    departureDate: draft.departureDate,
    returnDate: draft.returnDate,
    guests: draft.guests,
    outboundFlightId: draft.outboundFlight.id,
    returnFlightId: draft.returnFlight?.id ?? null,
    hotel: draft.hotel ? { hotelId: draft.hotel.id, ...getHotelStay(draft) } : null,
    withInsurance: draft.withInsurance,
    withTransfer: Boolean(draft.hotel && draft.withTransfer),
  }
}

export function getFlightQuery(draft, direction) {
  return direction === RETURN
    ? { origin: draft.destination, destination: draft.origin, date: draft.returnDate, guests: draft.guests }
    : { origin: draft.origin, destination: draft.destination, date: draft.departureDate, guests: draft.guests }
}

export function getHotelQuery(trip, stay) {
  return { destination: trip.destination, ...stay, guests: trip.guests }
}

export function validCriteria(draft) {
  return Boolean(cities[draft.origin] && cities[draft.destination]
    && draft.origin !== draft.destination && draft.departureDate
    && Number.isInteger(draft.guests) && draft.guests >= 1 && draft.guests <= MAX_GUESTS
    && (draft.tripType === ONE_WAY || (draft.returnDate && draft.returnDate >= draft.departureDate)))
}

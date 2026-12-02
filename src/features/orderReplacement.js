import { flightsConnect, RETURN } from './draft.js'

export function canReplaceFlight(order, direction) {
  return order.status === 'WAITING_FOR_FLIGHT'
    && order.flights.some(flight => flight.direction === direction && flight.status === 'FAILED')
}

export function companionFlight(order, direction) {
  return order.flights.find(flight => flight.direction !== direction)
}

export function canReplaceHotel(order) {
  return Boolean(order.hotelStay)
    && (order.status === 'WAITING_FOR_HOTEL' || order.status === 'COMPLETED')
    && !['IN_PROGRESS', 'NEEDS_REVIEW'].includes(order.hotelChange?.status)
}

export function hotelAlternatives(order, hotels) {
  const currentHotel = order.hotel
  const failedHotelId = order.hotelChange?.status === 'FAILED' ? order.hotelChange.hotelId : null
  return hotels.filter(hotel => hotel.id !== currentHotel?.id && hotel.id !== failedHotelId)
    .sort((first, second) => currentHotel?.price == null ? first.price - second.price
      : Math.abs(first.price - currentHotel.price) - Math.abs(second.price - currentHotel.price))
}

export function hotelReplacementApplied(previous, next, hotelId) {
  if (previous.status === 'WAITING_FOR_HOTEL') {
    return (next.hotel?.id ?? null) === hotelId && next.updatedAt !== previous.updatedAt
  }
  return next.hotelChange?.hotelId === hotelId && next.hotelChange.id !== previous.hotelChange?.id
}

export function flightAlternatives(order, direction, flights, otherFlights) {
  const current = order.flights.find(flight => flight.direction === direction)
  const other = companionFlight(order, direction)
  const otherOptions = other?.status === 'SUCCESS' ? [other] : otherFlights.filter(flight => flight.id !== other?.id)
  const fitsStay = flight => !order.hotelStay || flight.arrivalDate <= order.hotelStay.checkInDate

  return flights.filter(flight => {
    if (flight.id === current?.id) return false
    if (direction === RETURN) {
      return otherOptions.some(outbound => fitsStay(outbound) && flightsConnect(outbound, flight))
    }
    return fitsStay(flight) && (!other || otherOptions.some(inbound => flightsConnect(flight, inbound)))
  })
}

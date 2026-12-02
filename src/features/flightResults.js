function arrival(flight) {
  return (flight.arrivalDate ?? flight.date) + 'T' + flight.arrivalTime
}

export const flightSortOptions = [
  { value: 'cheapest', label: 'Дешевле', compare: (a, b) => a.price - b.price },
  { value: 'expensive', label: 'Дороже', compare: (a, b) => b.price - a.price },
  { value: 'fastest', label: 'Быстрее', compare: (a, b) => a.durationMinutes - b.durationMinutes },
  { value: 'earliest', label: 'Вылет раньше', compare: (a, b) => a.departureTime.localeCompare(b.departureTime) },
  { value: 'latest', label: 'Вылет позже', compare: (a, b) => b.departureTime.localeCompare(a.departureTime) },
  { value: 'earliestArrival', label: 'Прилет раньше', compare: (a, b) => arrival(a).localeCompare(arrival(b)) },
  { value: 'latestArrival', label: 'Прилет позже', compare: (a, b) => arrival(b).localeCompare(arrival(a)) },
]

export function flightResults(flights, filters) {
  const [from, to] = (filters.period || '0-24').split('-').map(Number)
  const sort = flightSortOptions.find(option => option.value === filters.sort) ?? flightSortOptions[0]
  return flights.filter(flight => {
    const hour = Number(flight.departureTime.slice(0, 2))
    return (!filters.maxPrice || flight.price <= Number(filters.maxPrice))
      && hour >= from && hour < to
  }).sort(sort.compare)
}

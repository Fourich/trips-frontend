import { cities } from './draft.js'

const amount = new Intl.NumberFormat('ru-RU')
const shortDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' })
const longDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', weekday: 'long' })
const compactDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', weekday: 'short' })
const plural = new Intl.PluralRules('ru-RU')

export const cityName = code => cities[code] ?? code
export const formatRoute = (from, to) => cityName(from) + ' – ' + cityName(to)
export const rubles = value => amount.format(value ?? 0) + ' ₽'
export const time = value => value?.slice(0, 5) ?? '—'

function asDate(value) {
  return new Date(value + 'T12:00:00')
}

export function formatDate(value, includeWeekday = false) {
  if (!value) return '—'
  const date = asDate(value)
  return includeWeekday
    ? shortDate.format(date) + ', ' + longDate.formatToParts(date).find(part => part.type === 'weekday').value
    : shortDate.format(date)
}

export function formatRange(start, end) {
  if (!end || start === end) return formatDate(start)
  return shortDate.formatRange(asDate(start), asDate(end))
}

export function formatCompactDate(value) {
  if (!value) return '—'
  const parts = Object.fromEntries(compactDate.formatToParts(asDate(value)).map(part => [part.type, part.value]))
  return parts.day + ' ' + parts.month.replace(/\.$/, '') + ', ' + parts.weekday
}

function formatCount(value, one, few, many) {
  const names = { one, few, many }
  return value + ' ' + (names[plural.select(value)] ?? many)
}

export const passengers = value => formatCount(value, 'пассажир', 'пассажира', 'пассажиров')
export const travelers = value => formatCount(value, 'путешественник', 'путешественника', 'путешественников')
export const nights = value => formatCount(value, 'ночь', 'ночи', 'ночей')
export const reviews = value => formatCount(value, 'отзыв', 'отзыва', 'отзывов')

export function lengthOfStay(stay) {
  const { checkInDate, checkOutDate } = stay ?? {}
  const start = Date.parse(checkInDate)
  const end = Date.parse(checkOutDate)
  return Math.max(0, Math.round((end - start) / 86400000) || 0)
}

export function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  return [hours > 0 ? hours + ' ч' : '', remainder || !hours ? remainder + ' мин' : ''].filter(Boolean).join(' ')
}

export function formatDistance(meters) {
  return meters < 1000 ? amount.format(meters) + ' м' : amount.format(meters / 1000) + ' км'
}

import { Hotel as HotelIcon } from 'lucide-react'
import { Button } from '../ui/Button'
import { RETURN } from './draft'
import { formatDate, formatDistance, formatDuration, formatRoute, nights, reviews, rubles, time } from './format'
import styles from './Cards.module.css'

const photos = {
  'hotel-1': '/images/hotel-emerald.jpg',
  'hotel-2': '/images/hotel-city.png',
  'hotel-3': '/images/hotel-emerald.jpg',
  'hotel-4': '/images/hotel-city.png',
}

export function PlaneIcon({ direction, className = '' }) {
  return <img src="/icons/flight.svg" alt="" width="33" height="33"
    className={[styles.plane, direction === RETURN ? styles.inboundPlane : '', className].join(' ')} />
}

function Airline({ flight }) {
  const s7 = /s7/i.test(flight.airline)
  return (
    <div className={styles.airline}>
      {s7 ? <img src="/icons/s7.svg" alt="" width="24" height="24" />
        : <span className={styles.airlineMark} aria-hidden="true">{flight.airline?.slice(0, 1)}</span>}
      <span>{flight.airline}</span>
      <span className={styles.airlineNumber}>{flight.flightNumber}</span>
    </div>
  )
}

export function FlightCard({
  flight, direction, compact = false, selected = false, blurDetails = false,
  onSelect, action = 'Выбрать', disabled, status,
}) {
  const route = formatRoute(flight.origin, flight.destination)
  const classes = [styles.flight, compact && styles.compact, selected && styles.selected, blurDetails && styles.blurredDetails]
  return (
    <article className={classes.filter(Boolean).join(' ')}>
      <div className={styles.flightDetails}>
        <div className={styles.times}>
          <div className={styles.time}>
            <strong>{time(flight.departureTime)}</strong><small>{flight.departureAirport}</small>
          </div>
          <span className={styles.timeline} aria-hidden="true" />
          <div className={styles.time}>
            <strong>{time(flight.arrivalTime)}
              {flight.arrivalDate && flight.arrivalDate > flight.date && <sup title={'Прилёт ' + formatDate(flight.arrivalDate)}>+1</sup>}
            </strong>
            <small>{flight.arrivalAirport}</small>
          </div>
        </div>
        <span className={styles.duration}>В пути {formatDuration(flight.durationMinutes)}</span>
      </div>
      <Airline flight={flight} />
      <strong className={styles.flightPrice}>{rubles(flight.price)}</strong>
      {compact && (
        <div className={styles.flightRoute}>
          <PlaneIcon direction={direction} />
          <div>
            <div className={styles.flightRouteText}>
              <strong>{route}</strong>
              <small>{formatDate(flight.date, true)}</small>
            </div>
            {status && <div className={styles.flightStatus}>{status}</div>}
          </div>
        </div>
      )}
      {onSelect && (
        <Button variant={selected ? 'outline' : compact ? 'primary' : 'secondary'} className={styles.flightAction}
          onClick={onSelect} disabled={disabled}>{selected ? 'Выбрано' : action}</Button>
      )}
    </article>
  )
}

export function HotelCard({ hotel, stayNights, compact = false, selected = false, onSelect, action = 'Выбрать', disabled, status }) {
  const photo = photos[hotel.photoKey] ?? (hotel.name?.includes('Сити') ? photos['hotel-2'] : photos['hotel-1'])
  return (
    <article className={[styles.hotel, compact ? styles.hotelCompact : '', selected ? styles.selected : ''].join(' ')}>
      <img className={styles.hotelPicture} src={photo} alt="" width="280" height="213" loading="lazy" />
      <div className={styles.hotelContent}>
        <div className={styles.hotelInfo}>
          <h3>{hotel.name}</h3>
          <div className={styles.hotelRating}>
            {hotel.rating && <span className={styles.rating}>{hotel.rating}</span>}
            {Number.isFinite(hotel.reviews) && <span>{reviews(hotel.reviews)}</span>}
            <span>Отель</span>
          </div>
          <div className={styles.hotelLocation}>
            <span>{hotel.location}</span>
            {Number.isFinite(hotel.distanceMeters) && <span>{formatDistance(hotel.distanceMeters)} до центра</span>}
          </div>
        </div>
        <div className={styles.hotelAction}>
          <div>
            <strong>{rubles(hotel.price)}</strong>
            {stayNights > 0 && <small>за {nights(stayNights)}</small>}
          </div>
          {onSelect && (
            <Button variant={selected ? 'outline' : 'secondary'} onClick={onSelect} disabled={disabled}>
              {selected ? 'Выбрано' : action}
            </Button>
          )}
          {status}
        </div>
      </div>
    </article>
  )
}

export function EmptyHotel({ children }) {
  return <div className={styles.emptyHotel}><HotelIcon size={23} aria-hidden="true" /><span>{children}</span></div>
}

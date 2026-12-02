import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { tripsApi } from '../api/trips'
import { useCatalog } from '../api/useCatalog'
import { useDraft } from '../app/DraftContext'
import { getHotelStay, OUTBOUND, ROUND_TRIP, selectHotel, setHotelStay, updateFilters } from '../features/draft'
import { cityName, lengthOfStay, nights } from '../features/format'
import { hotelAlternatives } from '../features/orderReplacement'
import { HotelCard } from '../features/Cards'
import { Button } from '../ui/Button'
import { DatePicker } from '../ui/DatePicker'
import { TextField } from '../ui/Fields'
import { FilterField, FilterPanel } from '../ui/FilterPanel'
import { LoadError, Loading, Notice } from '../ui/Feedback'
import styles from './HotelsPage.module.css'

function HotelSelection({
  trip, stay, arrivalDate, filters, selected, onChangeStay, onChangeFilters, onSelect, onSkip,
  replacement, busy, error,
}) {
  const roundTrip = trip.tripType === ROUND_TRIP
  const stayNights = lengthOfStay(stay)
  const validStay = stayNights > 0
  const catalog = useCatalog(tripsApi.hotels, {
    destination: trip.destination, ...stay, guests: trip.guests,
  }, validStay)
  const offers = catalog.data ?? []
  const options = replacement ? hotelAlternatives(trip, offers) : offers
  const hotels = options.filter(hotel =>
    (!filters.rating || hotel.rating >= Number(filters.rating))
    && (!filters.maxPrice || hotel.price <= Number(filters.maxPrice)),
  )

  return (
    <div className={styles.page}>
      <h1 className={styles.assistive}>{replacement ? 'Выберите другой отель' : 'Выберите отель'}</h1>
      <div className={styles.toolbar}>
        <form className={styles.searchRow} onSubmit={event => { event.preventDefault(); catalog.retry() }}>
          <Button type="submit" size="large" className={styles.searchButton} aria-label="Найти отели" disabled={!validStay}>
            <img src="/icons/search.svg" alt="" width="24" height="24" />
          </Button>
          <div className={styles.searchFields}>
            <TextField label="Где" className={styles.destination}>{cityName(trip.destination)}</TextField>
            <DatePicker label="Насколько" className={styles.period} start={stay.checkInDate} end={stay.checkOutDate}
              min={arrivalDate} max={roundTrip ? trip.returnDate : undefined} minNights={1}
              displayValue={validStay ? undefined : 'Без ночёвки'} disabled={!validStay || !onChangeStay} onChange={onChangeStay} />
            <TextField label="Участники" className={styles.guests}>{trip.guests} чел.</TextField>
          </div>
        </form>
        <div className={styles.toolbarActions}>
          <div className={styles.controls}>
            <FilterPanel count={[filters.rating, filters.maxPrice].filter(Boolean).length} onReset={() => onChangeFilters({})}>
              <FilterField label="Рейтинг">
                <select value={filters.rating ?? ''} onChange={event => onChangeFilters({ ...filters, rating: event.target.value })}>
                  <option value="">Любой рейтинг</option><option value="8">От 8</option>
                  <option value="8.5">От 8,5</option><option value="9">От 9</option>
                </select>
              </FilterField>
              <FilterField label="Бюджет за всё проживание, ₽">
                <input type="number" min="0" step="1" value={filters.maxPrice ?? ''} placeholder="Любая цена"
                  onChange={event => onChangeFilters({ ...filters, maxPrice: event.target.value })} />
              </FilterField>
            </FilterPanel>
          </div>
          {onSkip && <Button variant="outline" className={styles.skipHotel} onClick={onSkip}>
            Продолжить без отеля <ArrowRight size={16} aria-hidden="true" />
          </Button>}
        </div>
      </div>

      {error && <Notice tone="danger" title={error} role="alert" />}
      {!validStay && <Notice tone="warning" title="По этим датам нет ночёвки">Вы можете продолжить без отеля.</Notice>}
      {catalog.loading && <Loading>Ищем отели…</Loading>}
      {catalog.error && <LoadError title="Не удалось загрузить отели" onRetry={catalog.retry} />}
      {catalog.data && hotels.length === 0 && (
        <Notice tone="neutral" title={options.length ? 'Отели не подходят под фильтры' : 'Свободных отелей нет'}>
          {options.length ? 'Измените рейтинг или бюджет.'
            : replacement ? 'Можно вернуться к заказу.' : 'Попробуйте выбрать другой вариант перелёта.'}
        </Notice>
      )}
      <section className={styles.results} aria-label={validStay ? 'Отели на ' + nights(stayNights) : 'Отели'}>
        {hotels.map(hotel => <HotelCard key={hotel.id} hotel={hotel} stayNights={stayNights}
          onSelect={() => onSelect(hotel)} selected={selected?.id === hotel.id} disabled={busy} />)}
      </section>
    </div>
  )
}

export function HotelsPage() {
  const { draft, setDraft } = useDraft()
  const navigate = useNavigate()

  function continueWith(hotel) {
    setDraft(previous => selectHotel(previous, hotel))
    navigate('/checkout')
  }

  return <HotelSelection trip={draft} stay={getHotelStay(draft)} filters={draft.filters.hotel} selected={draft.hotel}
    arrivalDate={draft.outboundFlight?.arrivalDate || draft.departureDate}
    onChangeStay={({ start, end }) => setDraft(previous => setHotelStay(previous, { checkInDate: start, checkOutDate: end }))}
    onChangeFilters={next => setDraft(previous => updateFilters(previous, 'hotel', next))}
    onSelect={continueWith} onSkip={() => continueWith(null)} />
}

export function ReplacementHotelsPage({ order, onSelect, busy, error }) {
  const [filters, setFilters] = useState({})
  return <HotelSelection trip={order} stay={order.hotelStay}
    arrivalDate={order.flights.find(flight => flight.direction === OUTBOUND)?.arrivalDate || order.departureDate}
    filters={filters} onChangeFilters={setFilters} onSelect={onSelect} busy={busy} error={error} replacement />
}

import { ArrowRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { tripsApi } from '../api/trips'
import { useCatalog } from '../api/useCatalog'
import { useDraft } from '../app/DraftContext'
import { getHotelStay, ROUND_TRIP, selectHotel, setHotelStay, updateFilters } from '../features/draft'
import { cityName, lengthOfStay, nights } from '../features/format'
import { HotelCard } from '../features/Cards'
import { Button } from '../ui/Button'
import { DatePicker } from '../ui/DatePicker'
import { TextField } from '../ui/Fields'
import { FilterField, FilterPanel } from '../ui/FilterPanel'
import { LoadError, Loading, Notice } from '../ui/Feedback'
import styles from './HotelsPage.module.css'

export function HotelsPage() {
  const { draft, setDraft } = useDraft()
  const navigate = useNavigate()
  const stay = getHotelStay(draft)
  const roundTrip = draft.tripType === ROUND_TRIP
  const arrivalDate = draft.outboundFlight?.arrivalDate || draft.departureDate
  const stayNights = lengthOfStay(stay)
  const validStay = stayNights > 0
  const catalog = useCatalog(tripsApi.hotels, {
    destination: draft.destination, ...stay, guests: draft.guests,
  }, validStay)
  const filters = draft.filters.hotel
  const hotels = (catalog.data ?? []).filter(hotel =>
    (!filters.rating || hotel.rating >= Number(filters.rating))
    && (!filters.maxPrice || hotel.price <= Number(filters.maxPrice)),
  )

  function changeStay({ start, end }) {
    setDraft(previous => setHotelStay(previous, { checkInDate: start, checkOutDate: end }))
  }

  function changeFilters(next) {
    setDraft(previous => updateFilters(previous, 'hotel', next))
  }

  function continueWith(hotel) {
    setDraft(previous => selectHotel(previous, hotel))
    navigate('/checkout')
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.assistive}>Выберите отель</h1>
      <div className={styles.toolbar}>
        <form className={styles.searchRow} onSubmit={event => { event.preventDefault(); catalog.retry() }}>
          <Button type="submit" size="large" className={styles.searchButton} aria-label="Найти отели" disabled={!validStay}>
            <img src="/icons/search.svg" alt="" width="24" height="24" />
          </Button>
          <div className={styles.searchFields}>
            <TextField label="Где" className={styles.destination}>{cityName(draft.destination)}</TextField>
            <DatePicker label="Насколько" className={styles.period} start={stay.checkInDate} end={stay.checkOutDate}
              min={arrivalDate} max={roundTrip ? draft.returnDate : undefined} minNights={1}
              displayValue={validStay ? undefined : 'Без ночёвки'} disabled={!validStay} onChange={changeStay} />
            <TextField label="Участники" className={styles.guests}>{draft.guests} чел.</TextField>
          </div>
        </form>
        <div className={styles.toolbarActions}>
          <Button variant="outline" className={styles.skipHotel} onClick={() => continueWith(null)}>
            Продолжить без отеля <ArrowRight size={16} aria-hidden="true" />
          </Button>
          <div className={styles.controls}>
            <FilterPanel count={[filters.rating, filters.maxPrice].filter(Boolean).length} onReset={() => changeFilters({})}>
              <FilterField label="Рейтинг">
                <select value={filters.rating ?? ''} onChange={event => changeFilters({ ...filters, rating: event.target.value })}>
                  <option value="">Любой рейтинг</option><option value="8">От 8</option>
                  <option value="8.5">От 8,5</option><option value="9">От 9</option>
                </select>
              </FilterField>
              <FilterField label="Бюджет за всё проживание, ₽">
                <input type="number" min="0" step="1" value={filters.maxPrice ?? ''} placeholder="Любая цена"
                  onChange={event => changeFilters({ ...filters, maxPrice: event.target.value })} />
              </FilterField>
            </FilterPanel>
          </div>
        </div>
      </div>

      {!validStay && <Notice tone="warning" title="По этим датам нет ночёвки">Вы можете продолжить без отеля.</Notice>}
      {catalog.loading && <Loading>Ищем отели…</Loading>}
      {catalog.error && <LoadError title="Не удалось загрузить отели" onRetry={catalog.retry} />}
      {catalog.data && hotels.length === 0 && (
        <Notice tone="neutral" title={catalog.data.length ? 'Отели не подходят под фильтры' : 'Свободных отелей нет'}>
          {catalog.data.length ? 'Измените рейтинг или бюджет.' : 'Попробуйте выбрать другой вариант перелёта.'}
        </Notice>
      )}
      <section className={styles.results} aria-label={validStay ? 'Отели на ' + nights(stayNights) : 'Отели'}>
        {hotels.map(hotel => <HotelCard key={hotel.id} hotel={hotel} stayNights={stayNights}
          onSelect={() => continueWith(hotel)} selected={draft.hotel?.id === hotel.id} />)}
      </section>
    </div>
  )
}

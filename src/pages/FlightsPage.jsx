import { useId, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { tripsApi } from '../api/trips'
import { useCatalog } from '../api/useCatalog'
import { useDraft } from '../app/DraftContext'
import { flightsConnect, getFlightQuery, hasFlights, OUTBOUND, RETURN, ROUND_TRIP, selectFlight, updateFilters } from '../features/draft'
import { flightResults, flightSortOptions } from '../features/flightResults'
import { flightAlternatives } from '../features/orderReplacement'
import { formatDate, formatRange, formatRoute, passengers, rubles } from '../features/format'
import { FlightCard, PlaneIcon } from '../features/Cards'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { FilterField, FilterPanel } from '../ui/FilterPanel'
import { LoadError, Loading, Notice } from '../ui/Feedback'
import { SelectMenu } from '../ui/SelectMenu'
import styles from './FlightsPage.module.css'

function FlightFilters({ filters, onChange }) {
  const count = [filters.maxPrice, filters.period].filter(Boolean).length
  return (
    <FilterPanel count={count} onReset={() => onChange(filters.sort ? { sort: filters.sort } : {})}>
      <FilterField label="Время вылета">
        <select value={filters.period ?? ''} onChange={event => onChange({ ...filters, period: event.target.value })}>
          <option value="">Весь день</option><option value="0-6">Ночь · 00:00–06:00</option>
          <option value="6-12">Утро · 06:00–12:00</option><option value="12-18">День · 12:00–18:00</option>
          <option value="18-24">Вечер · 18:00–00:00</option>
        </select>
      </FilterField>
      <FilterField label="Максимальная цена, ₽">
        <input type="number" min="0" step="1" value={filters.maxPrice ?? ''} placeholder="Любая"
          onChange={event => onChange({ ...filters, maxPrice: event.target.value })} />
      </FilterField>
    </FilterPanel>
  )
}

function DirectionHeading({ query, direction, active, id }) {
  return (
    <div className={styles.directionHeading}>
      <PlaneIcon direction={direction} />
      <div>
        {active
          ? <h1 id={id}>{formatRoute(query.origin, query.destination)}</h1>
          : <h2 id={id}>{formatRoute(query.origin, query.destination)}</h2>}
        <small>{formatDate(query.date, true)}</small>
      </div>
    </div>
  )
}

function FlightDirection({
  query, direction, catalog, candidates, filters, selected, active = true, listRef, position,
  onActivate, onChangeFilters, onSelect, busy, replacement, error,
}) {
  const headingId = useId()
  const selectedCard = useRef(null)
  const focusList = useRef(false)
  const returning = direction === RETURN
  const directionLabel = returning ? 'обратно' : 'туда'
  const flights = flightResults(candidates, filters)

  useLayoutEffect(() => {
    const viewport = listRef.current
    if (active) {
      viewport.scrollTop = 0
      if (focusList.current) {
        viewport.focus({ preventScroll: true })
        focusList.current = false
      }
      return undefined
    }

    viewport.scrollTop = position.preview
    const card = selectedCard.current
    if (!card) return undefined

    function alignSelectedCard() {
      if (!viewport.clientHeight) return
      const top = viewport.getBoundingClientRect().top
      const selectedBounds = card.getBoundingClientRect()
      const above = selectedBounds.top - top
      const below = selectedBounds.bottom - (top + viewport.clientHeight)
      if (above < 0) viewport.scrollTop += Math.floor(above)
      else if (below > 0) viewport.scrollTop += Math.ceil(below)
      position.preview = viewport.scrollTop
    }

    alignSelectedCard()
    const observer = new ResizeObserver(alignSelectedCard)
    observer.observe(viewport)
    observer.observe(card)
    return () => observer.disconnect()
  }, [active, catalog.data, listRef, position, selected?.id])

  function activate(event) {
    focusList.current = event.detail === 0
    onActivate(direction)
  }

  return (
    <section className={[styles.results, returning && !replacement ? styles.returnColumn : '', active ? '' : styles.inactive].join(' ')}
      aria-labelledby={headingId}>
      <div className={styles.directionContent}>
        <div className={styles.directionBar}>
          <DirectionHeading query={query} direction={direction} active={active} id={headingId} />
          {active ? (
            <SelectMenu label="Сортировка рейсов" options={flightSortOptions} value={filters.sort ?? 'cheapest'}
              onChange={sort => onChangeFilters(direction, { ...filters, sort })} />
          ) : (
            <button type="button" className={styles.activate} aria-label={'Переключиться на рейсы ' + directionLabel}
              onClick={activate} />
          )}
        </div>
        <div className={styles.resultsBody} aria-hidden={active ? undefined : true}>
          {error && <Notice tone="danger" title={error} role="alert" />}
          {active && catalog.loading && <Loading>Ищем рейсы…</Loading>}
          {active && catalog.error && <LoadError title="Не удалось загрузить рейсы" onRetry={catalog.retry} />}
          {active && !catalog.loading && !catalog.error && flights.length === 0 && (
            <Notice tone="neutral" title={candidates.length ? 'Рейсы не подходят под фильтры' : 'Рейсы не найдены'}>
              {candidates.length ? 'Измените параметры фильтра.'
                : replacement ? 'Подходящих вариантов для замены нет. Можно вернуться к заказу.'
                  : 'Попробуйте выбрать другую дату или направление.'}
            </Notice>
          )}
          <div className={styles.resultsList} ref={listRef} role="region" aria-label={'Рейсы ' + directionLabel}
            tabIndex={active ? 0 : undefined}>
            {flights.map(flight => {
              const isSelected = selected?.id === flight.id
              return (
                <div key={flight.id} ref={isSelected ? selectedCard : undefined}
                  className={isSelected ? undefined : styles.unselected}>
                  <FlightCard flight={flight} direction={direction} selected={isSelected}
                    onSelect={() => onSelect(direction, flight)} disabled={!active || busy} />
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}

function FlightToolbar({ trip, toolbarRef, direction, filters, onChangeFilters, children }) {
  return (
    <div className={styles.toolbar} ref={toolbarRef}>
      <p><img src="/icons/calendar.svg" alt="" width="16" height="16" /> {formatRange(trip.departureDate, trip.returnDate)} <span>·</span> {passengers(trip.guests)}</p>
      <div className={styles.toolbarActions}>
        {children}
        <FlightFilters key={direction} filters={filters} onChange={value => onChangeFilters(direction, value)} />
      </div>
    </div>
  )
}

function FlightConfirmation({ draft, onClose, onConfirm }) {
  const roundTrip = draft.tripType === ROUND_TRIP
  const price = draft.outboundFlight.price + (draft.returnFlight?.price ?? 0)
  return (
    <Dialog title={roundTrip ? 'Ваши рейсы' : 'Ваш рейс'} onClose={onClose}>
      <div className={styles.confirmCards}>
        <FlightCard flight={draft.outboundFlight} direction={OUTBOUND} compact />
        {roundTrip && <FlightCard flight={draft.returnFlight} direction={RETURN} compact />}
      </div>
      <div className={styles.confirmTotal}>
        <div><strong>{roundTrip ? 'Перелёт туда и обратно' : 'Перелёт в одну сторону'}</strong><small>{passengers(draft.guests)}</small></div>
        <strong>{rubles(price)}</strong>
      </div>
      <div className={styles.confirmActions}>
        <Button variant="text" onClick={onClose}>{roundTrip ? 'Изменить рейсы' : 'Изменить рейс'}</Button>
        <Button onClick={onConfirm}>Подтвердить</Button>
      </div>
    </Dialog>
  )
}

export function FlightsPage() {
  const { draft, setDraft } = useDraft()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [confirming, setConfirming] = useState(false)
  const toolbar = useRef(null)
  const directions = useRef(null)
  const outboundList = useRef(null)
  const returnList = useRef(null)
  const scrollPositions = useRef({
    [OUTBOUND]: { page: null, preview: 0 },
    [RETURN]: { page: null, preview: 0 },
  })
  const pendingScroll = useRef(null)
  const roundTrip = draft.tripType === ROUND_TRIP
  const outboundQuery = getFlightQuery(draft, OUTBOUND)
  const returnQuery = getFlightQuery(draft, RETURN)
  const outbound = useCatalog(tripsApi.flights, outboundQuery)
  const inbound = useCatalog(tripsApi.flights, returnQuery, roundTrip)
  const returnFlights = (inbound.data ?? []).filter(flight => flightsConnect(draft.outboundFlight, flight))
  const choosingReturn = roundTrip && params.get('direction') === 'return'
  const direction = choosingReturn ? RETURN : OUTBOUND
  const filters = draft.filters[direction] ?? {}
  const canConfirm = hasFlights(draft)

  useLayoutEffect(() => {
    if (pendingScroll.current?.direction !== direction) return
    const { top } = pendingScroll.current
    pendingScroll.current = null
    window.scrollTo(0, top)
  }, [direction])

  function changeFilters(target, next) {
    setDraft(previous => updateFilters(previous, target, next))
  }

  function activate(target) {
    if (target === direction) return
    const previous = scrollPositions.current[direction]
    const currentList = direction === RETURN ? returnList.current : outboundList.current
    const toolbarBounds = toolbar.current.getBoundingClientRect()
    const pageOffset = window.scrollY
    previous.page = pageOffset
    previous.preview = Math.max(0, toolbarBounds.bottom - currentList.getBoundingClientRect().top)

    const resultsStart = directions.current.getBoundingClientRect().top + pageOffset - toolbarBounds.height
    pendingScroll.current = {
      direction: target,
      top: scrollPositions.current[target].page ?? Math.min(pageOffset, Math.max(0, resultsStart)),
    }

    const next = new URLSearchParams(params)
    if (target === RETURN) next.set('direction', 'return')
    else next.delete('direction')
    setParams(next, { replace: true, preventScrollReset: true })
  }

  function choose(target, flight) {
    const selected = target === RETURN ? draft.returnFlight : draft.outboundFlight
    const next = selectFlight(draft, target, flight)
    const selectionComplete = hasFlights(next)
    const confirmationShown = draft.flightConfirmationShown || canConfirm
    setDraft({
      ...next,
      flightsConfirmed: selected?.id === flight.id && draft.flightsConfirmed,
      flightConfirmationShown: confirmationShown || selectionComplete,
    })
    if (selectionComplete && !confirmationShown) setConfirming(true)
    if (!selectionComplete && roundTrip && target === OUTBOUND) activate(RETURN)
  }

  function confirm() {
    setDraft(previous => ({ ...previous, flightsConfirmed: true }))
    navigate('/hotels')
  }

  return (
    <div className={styles.page}>
      <FlightToolbar trip={draft} toolbarRef={toolbar} direction={direction} filters={filters} onChangeFilters={changeFilters}>
        {canConfirm && <Button variant="text" onClick={() => setConfirming(true)}>Подтвердить рейсы</Button>}
      </FlightToolbar>
      <div ref={directions} className={[styles.directions, choosingReturn ? styles.choosingReturn : '', roundTrip ? '' : styles.oneWay].join(' ')}>
        <FlightDirection query={outboundQuery} direction={OUTBOUND} catalog={outbound}
          candidates={outbound.data ?? []} filters={draft.filters[OUTBOUND] ?? {}} selected={draft.outboundFlight}
          listRef={outboundList} position={scrollPositions.current[OUTBOUND]}
          active={!choosingReturn} onActivate={activate} onChangeFilters={changeFilters} onSelect={choose} />
        {roundTrip && <FlightDirection query={returnQuery} direction={RETURN} catalog={inbound}
          candidates={returnFlights} filters={draft.filters[RETURN] ?? {}} selected={draft.returnFlight}
          listRef={returnList} position={scrollPositions.current[RETURN]}
          active={choosingReturn} onActivate={activate} onChangeFilters={changeFilters} onSelect={choose} />}
      </div>
      {confirming && canConfirm && <FlightConfirmation draft={draft} onClose={() => setConfirming(false)} onConfirm={confirm} />}
    </div>
  )
}

export function ReplacementFlightsPage({ order, direction, onSelect, busy, error }) {
  const [filters, setFilters] = useState({})
  const listRef = useRef(null)
  const query = getFlightQuery(order, direction)
  const catalog = useCatalog(tripsApi.flights, query)
  const other = order.flights.find(flight => flight.direction !== direction)
  const otherCatalog = useCatalog(tripsApi.flights, getFlightQuery(order, other?.direction),
    Boolean(other) && other.status !== 'SUCCESS')
  const combinedCatalog = {
    data: catalog.data,
    loading: catalog.loading || otherCatalog.loading,
    error: catalog.error || otherCatalog.error,
    retry: catalog.error ? catalog.retry : otherCatalog.retry,
  }
  const options = flightAlternatives(order, direction, catalog.data ?? [], otherCatalog.data ?? [])
  const changeFilters = (_direction, next) => setFilters(next)

  return (
    <div className={styles.page}>
      <FlightToolbar trip={order} direction={direction} filters={filters} onChangeFilters={changeFilters} />
      <div className={styles.directions + ' ' + styles.oneWay}>
        <FlightDirection query={query} direction={direction} catalog={combinedCatalog}
          candidates={options} filters={filters} listRef={listRef} onChangeFilters={changeFilters}
          onSelect={(_direction, flight) => onSelect(flight)} busy={busy} error={error} replacement />
      </div>
    </div>
  )
}

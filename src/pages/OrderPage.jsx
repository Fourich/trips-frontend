import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useDraft } from '../app/DraftContext'
import { tripsApi } from '../api/trips'
import { useCatalog } from '../api/useCatalog'
import { useLiveOrder } from '../api/useLiveOrder'
import { getFlightQuery, flightsConnect, hasFlights, resetDraft, toTripRequest, OUTBOUND, RETURN } from '../features/draft'
import { FlightCard, HotelCard, EmptyHotel } from '../features/Cards'
import { lengthOfStay } from '../features/format'
import { getOrderNotice, includedPrice, isConnectionError } from '../features/orderStatus'
import { clearPendingBooking, makeIdempotencyKey, readPendingBooking } from '../features/pendingBooking'
import { ExtraRow, ExtraRows, TripReview, TripSection, TripSummary } from '../features/TripReview'
import { Button, ButtonLink } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Badge, LoadError, Loading, Notice } from '../ui/Feedback'
import styles from './OrderPage.module.css'

const stepLabels = {
  PENDING: ['info', 'Ждём подтверждения'],
  SUCCESS: ['success', 'Подтверждён'],
  FAILED: ['danger', 'Не удалось забронировать'],
  CANCELLED: ['neutral', 'Отменён'],
  NOT_REQUESTED: ['neutral', 'Не выбрано'],
}

function StepBadge({ status }) {
  const value = stepLabels[status]
  return value ? <Badge tone={value[0]}>{value[1]}</Badge> : null
}

function bookingReference(item) {
  return item?.status === 'SUCCESS' && item.bookingId ? 'Бронь ' + item.bookingId : undefined
}

function ReservationStatus({ item }) {
  const reference = bookingReference(item)
  return (
    <div className={styles.reservation}>
      <StepBadge status={item.status} />
      {reference && <small className={styles.bookingReference}>{reference}</small>}
    </div>
  )
}

function cancellationItems(order, entireTrip) {
  const rooms = [['Трансфер', order.transfer], [order.hotel?.name ?? 'Отель', order.hotel]]
  const flights = order.flights.map(flight => [
    flight.direction === RETURN ? 'Обратный рейс' : 'Рейс туда', flight,
  ])
  const items = entireTrip ? [...flights, ...rooms, ['Страховка', order.insurance]] : rooms
  return items.filter(([, item]) => ['PENDING', 'SUCCESS'].includes(item?.status))
}

function ReplacementFlights({ order, onClose, onSelect, busy, error }) {
  const direction = order.waitingDirection
  const query = getFlightQuery(order, direction)
  const catalog = useCatalog(tripsApi.flights, query)
  const failedFlight = order.flights.find(flight => flight.direction === direction)
  const otherFlight = order.flights.find(flight => flight.direction !== direction)
  const confirmedOther = otherFlight?.status === 'SUCCESS' ? otherFlight : null
  const needsReturnCatalog = direction === OUTBOUND && Boolean(otherFlight) && !confirmedOther
  const returns = useCatalog(tripsApi.flights, getFlightQuery(order, RETURN), needsReturnCatalog)
  const loading = catalog.loading || returns.loading
  const catalogError = catalog.error || returns.error
  const compatible = (catalog.data ?? []).filter(flight => {
    if (direction === RETURN) return flightsConnect(confirmedOther, flight)
    if (order.hotelStay && flight.arrivalDate > order.hotelStay.checkInDate) return false
    if (needsReturnCatalog) return returns.data?.some(candidate => flightsConnect(flight, candidate))
    return flightsConnect(flight, confirmedOther)
  })
  const alternatives = compatible.filter(flight => flight.id !== failedFlight?.id)
  const options = alternatives.length ? alternatives.sort((first, second) => first.price - second.price) : compatible
  return (
    <Dialog title={direction === RETURN ? 'Выберите обратный рейс' : 'Выберите рейс туда'} onClose={onClose} size="large">
      <div className={styles.dialogItems}>
        {error}
        {loading && <Loading>Ищем рейсы…</Loading>}
        {catalogError && <LoadError title="Не удалось загрузить рейсы"
          onRetry={catalog.error ? catalog.retry : returns.retry} />}
        {!loading && !catalogError && !options.length && <Notice tone="warning" title="Подходящих рейсов нет">Поездку можно отменить на странице заказа.</Notice>}
        {options.map(flight => <FlightCard key={flight.id} flight={flight} direction={direction}
          onSelect={() => onSelect(flight.id)} disabled={busy}
          action={flight.id === failedFlight?.id ? 'Попробовать ещё раз' : 'Выбрать'} />)}
      </div>
    </Dialog>
  )
}

function ReplacementHotels({ catalog, alternatives, stayNights, onClose, onSelect, busy, error }) {
  return (
    <Dialog title="Выберите другой отель" onClose={onClose} size="large">
      <div className={styles.dialogItems}>
        {error}
        {catalog.loading && <Loading>Ищем отели…</Loading>}
        {catalog.error && <LoadError title="Не удалось загрузить отели" onRetry={catalog.retry} />}
        {catalog.data && !alternatives.length && <Notice tone="warning" title="Подходящих отелей нет" />}
        {alternatives.map(hotel => <HotelCard key={hotel.id} hotel={hotel} compact stayNights={stayNights}
          onSelect={() => onSelect(hotel.id)} disabled={busy} action="Выбрать этот отель" />)}
      </div>
    </Dialog>
  )
}

function ConfirmAction({ kind, order, onClose, onConfirm, busy, error }) {
  const cancel = kind === 'cancel'
  const items = cancellationItems(order, cancel)
  return (
    <Dialog title={cancel ? 'Отменить всю поездку?' : 'Отказаться от отеля?'} onClose={onClose} size="small">
      <div className={styles.dialogItems}>
        <p>{cancel ? 'Отмена затронет весь заказ.' : 'Перелёт и страховка сохранятся.'}</p>
        {items.length > 0 && (
          <ul className={styles.cancellationList} aria-label="Затронутые брони">
            {items.map(([name, item]) => (
              <li key={name}>
                <span>{name}</span>
                <small>{bookingReference(item) ?? 'Ждём подтверждения'}</small>
              </li>
            ))}
          </ul>
        )}
        {error}
        <div className={styles.dialogActions}>
          <Button variant="outline" disabled={busy} onClick={onClose}>{cancel ? 'Оставить поездку' : 'Оставить отель'}</Button>
          <Button variant="danger" disabled={busy} onClick={onConfirm}>{busy ? 'Отправляем…'
            : cancel ? 'Отменить поездку' : 'Отказаться от отеля'}</Button>
        </div>
      </div>
    </Dialog>
  )
}

function OrderView({ order, refresh, updateFromMutation, loadError, onReset }) {
  const [dialog, setDialog] = useState(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState(null)
  const requestInProgress = useRef(false)
  const actionKeys = useRef(new Map())
  const review = order.status === 'COMPENSATION_FAILED' || order.hotelChange?.status === 'NEEDS_REVIEW'
  const changingHotel = order.hotelChange?.status === 'IN_PROGRESS'
  const awaitingFlight = order.status === 'WAITING_FOR_FLIGHT' && Boolean(order.waitingDirection)
  const waitingHotel = order.status === 'WAITING_FOR_HOTEL'
  const canChangeHotel = !review && !changingHotel && Boolean(order.hotelStay)
    && (waitingHotel || order.status === 'COMPLETED')
  const canDeclineHotel = canChangeHotel && Boolean(order.hotel)
  const canCancel = !review && !changingHotel
    && ['IN_PROGRESS', 'WAITING_FOR_FLIGHT', 'WAITING_FOR_HOTEL', 'COMPLETED'].includes(order.status)
  const hotelCatalog = useCatalog(tripsApi.hotels,
    { destination: order.destination, ...order.hotelStay, guests: order.guests },
    canChangeHotel && (waitingHotel || dialog === 'hotel'))
  const originalPrice = order.hotel?.price
  const alternatives = (hotelCatalog.data ?? []).filter(hotel => hotel.id !== order.hotel?.id)
    .sort((first, second) => originalPrice == null ? first.price - second.price
      : Math.abs(first.price - originalPrice) - Math.abs(second.price - originalPrice))
  const suggestedHotel = waitingHotel ? alternatives[0] : null
  const stayNights = lengthOfStay(order.hotelStay ?? order.hotel)
  const acknowledged = actionError?.applied(order) ?? false

  useEffect(() => {
    if (!acknowledged) return
    actionKeys.current.delete(actionError.signature)
    setActionError(null)
    setDialog(null)
  }, [acknowledged, actionError])

  function showDialog(name) {
    setActionError(null)
    setDialog(name)
  }

  async function mutate(signature, apply, applied) {
    if (requestInProgress.current) return
    requestInProgress.current = true
    setBusy(true)
    setActionError(null)
    try {
      const keys = actionKeys.current
      if (!keys.has(signature)) keys.set(signature, makeIdempotencyKey())
      const snapshot = await apply(keys.get(signature))
      keys.delete(signature)
      setDialog(null)
      updateFromMutation(snapshot)
    } catch (error) {
      if ([400, 404, 409, 422].includes(error.status)) actionKeys.current.delete(signature)
      const message = error.status === 409 ? 'Состояние заказа изменилось. Проверяем актуальные данные.'
        : error.status === 400 || error.status === 422 ? 'Этот вариант больше не доступен. Выберите другой.'
          : 'Не удалось получить ответ. Проверьте соединение и повторите действие.'
      setActionError({ signature, message, applied })
      refresh()
    } finally {
      requestInProgress.current = false
      setBusy(false)
    }
  }

  function changeHotel(hotelId) {
    return mutate('hotel:' + hotelId, key => tripsApi.replaceHotel(order.id, hotelId, key), next => {
      if (waitingHotel) return (next.hotel?.id ?? null) === hotelId && next.updatedAt !== order.updatedAt
      return next.hotelChange?.hotelId === hotelId && next.hotelChange.id !== order.hotelChange?.id
    })
  }

  function changeFlight(flightId) {
    const direction = order.waitingDirection
    return mutate('flight:' + direction + ':' + flightId,
      key => tripsApi.replaceFlight(order.id, direction, flightId, key),
      next => next.updatedAt !== order.updatedAt
        && next.flights.some(flight => flight.direction === direction && flight.id === flightId))
  }

  function cancelTrip() {
    return mutate('cancel', key => tripsApi.cancel(order.id, key),
      next => ['COMPENSATING', 'CANCELLED', 'COMPENSATION_FAILED'].includes(next.status))
  }

  const [tone, title, description] = getOrderNotice(order)
  const actionIssue = actionError && !acknowledged && <Notice tone="danger" title={actionError.message} role="alert" />
  const notice = (
    <Notice tone={tone} title={title} role="status">
      {description}
    </Notice>
  )
  const flightPrice = order.flights.reduce((total, flight) => total + (includedPrice(flight) ?? 0), 0)
  const visibleDialog = !acknowledged && (dialog === 'flight' && awaitingFlight
    || dialog === 'hotel' && canChangeHotel || dialog === 'decline' && canDeclineHotel || dialog === 'cancel' && canCancel)

  return (
    <TripReview summary={(
      <TripSummary title={'Заказ № ' + order.id.slice(0, 8).toUpperCase()} trip={order}
        flights={flightPrice} hotel={includedPrice(order.hotel)} stay={order.hotelStay}
        transfer={includedPrice(order.transfer)} insurance={includedPrice(order.insurance)} totalPrice={order.totalPrice}
        notice={notice}>
        {loadError && (isConnectionError(loadError)
          ? <Notice tone="warning" title="Восстанавливаем связь" role="status">
            Показываем последнее состояние заказа. Оно обновится автоматически.
          </Notice>
          : <LoadError title="Не удалось обновить заказ" onRetry={refresh} />)}
        {canCancel && <Button variant="outline" disabled={busy} onClick={() => showDialog('cancel')}>Отменить поездку</Button>}
      </TripSummary>
    )} summaryAction={onReset && <Button variant="outline" onClick={onReset}>Сбросить заказ</Button>}>
      <TripSection title="Перелёт" first>
        {order.flights.map(flight => {
          const selectable = awaitingFlight && flight.direction === order.waitingDirection
          return (
            <div className={selectable ? styles.failedService : undefined} key={flight.direction}>
              <div className={selectable ? styles.blurredService : undefined}>
                <FlightCard flight={flight} direction={flight.direction}
                  compact status={<ReservationStatus item={flight} />} />
              </div>
              {selectable && (
                <div className={styles.replacementAction}>
                  <Button disabled={busy} onClick={() => showDialog('flight')}>Выбрать другой рейс</Button>
                </div>
              )}
            </div>
          )
        })}
      </TripSection>
      <TripSection title="Отель" action={canChangeHotel && !waitingHotel && (
        <Button variant="text" disabled={busy} onClick={() => showDialog('hotel')}>
          {order.hotel ? 'Изменить отель' : 'Выбрать другой отель'}
        </Button>
      )}>
        {order.hotel && (
          <div className={waitingHotel ? styles.failedService : undefined}>
            <div className={waitingHotel ? styles.blurredService : undefined}>
              <HotelCard hotel={order.hotel} stayNights={stayNights} compact status={<ReservationStatus item={order.hotel} />} />
            </div>
            {waitingHotel && (
              <div className={styles.replacementAction}>
                <Button disabled={busy} onClick={() => showDialog('hotel')}>Выбрать другой отель</Button>
              </div>
            )}
          </div>
        )}
        {!order.hotel && <EmptyHotel>Поездка без отеля</EmptyHotel>}
        {waitingHotel && !visibleDialog && actionIssue}
        {suggestedHotel && (
          <div className={styles.hotelSuggestion}>
            <p>Похожий отель на те же даты</p>
            <HotelCard hotel={suggestedHotel} stayNights={stayNights} compact action="Выбрать этот отель"
              onSelect={() => changeHotel(suggestedHotel.id)} disabled={busy} />
          </div>
        )}
        {canDeclineHotel && <Button className={styles.decline} variant="text" disabled={busy}
          onClick={() => showDialog('decline')}>Отказаться от отеля</Button>}
      </TripSection>
      <TripSection title="Дополнительные услуги">
        <ExtraRows>
          <ExtraRow label="Трансфер" value={includedPrice(order.transfer)} hint={bookingReference(order.transfer)}
            status={<StepBadge status={order.transfer?.status} />} />
          <ExtraRow label="Страховка" value={includedPrice(order.insurance)} hint={bookingReference(order.insurance)}
            status={<StepBadge status={order.insurance?.status} />} />
        </ExtraRows>
      </TripSection>
      {visibleDialog && dialog === 'flight' && <ReplacementFlights order={order} onClose={() => setDialog(null)}
        onSelect={changeFlight} busy={busy} error={actionIssue} />}
      {visibleDialog && dialog === 'hotel' && <ReplacementHotels catalog={hotelCatalog}
        alternatives={alternatives} stayNights={stayNights} onClose={() => setDialog(null)}
        onSelect={changeHotel} busy={busy} error={actionIssue} />}
      {visibleDialog && (dialog === 'cancel' || dialog === 'decline') && <ConfirmAction kind={dialog} order={order} onClose={() => setDialog(null)}
        onConfirm={dialog === 'cancel' ? cancelTrip : () => changeHotel(null)} busy={busy} error={actionIssue} />}
    </TripReview>
  )
}

export function OrderPage() {
  const { id } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const { setDraft } = useDraft()
  const { order, error, refresh, updateFromMutation, dismiss } = useLiveOrder(id, state?.order)
  const acceptedKey = order?.idempotencyKey
  useEffect(() => {
    const pending = readPendingBooking()
    if (!pending || pending.key !== acceptedKey) return
    clearPendingBooking(acceptedKey)
    setDraft(current => {
      if (!hasFlights(current) || JSON.stringify(toTripRequest(current)) !== JSON.stringify(pending.body)) return current
      return { ...current, searchStarted: false, flightsConfirmed: false, hotelDecision: null }
    })
  }, [acceptedKey, setDraft])

  function resetOrder() {
    dismiss()
    if (!readPendingBooking()) {
      setDraft(current => current.searchStarted ? current : resetDraft(current))
    }
    navigate('/', { replace: true })
  }

  if (!order) {
    return (
      <div className={styles.empty}>
        <h1>Заказ</h1>
        {isConnectionError(error)
          ? <Notice tone="warning" title="Восстанавливаем связь" role="status">Загрузим заказ, когда сервис ответит.</Notice>
          : error ? <LoadError title={error.status === 404 ? 'Заказ не найден' : 'Не удалось загрузить заказ'}
            onRetry={refresh} /> : <Loading>Загружаем заказ…</Loading>}
        {error && <ButtonLink variant="text" to="/">На главную</ButtonLink>}
      </div>
    )
  }

  return <OrderView key={id} order={order} loadError={error} refresh={refresh} updateFromMutation={updateFromMutation}
    onReset={order.status === 'CANCELLED' ? resetOrder : undefined} />
}

import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useDraft } from '../app/DraftContext'
import { tripsApi } from '../api/trips'
import { useCatalog } from '../api/useCatalog'
import { useLiveOrder } from '../api/useLiveOrder'
import { useOrderMutation } from '../api/useOrderMutation'
import { hasFlights, resetDraft, toTripRequest, RETURN } from '../features/draft'
import { FlightCard, HotelCard, EmptyHotel } from '../features/Cards'
import { lengthOfStay } from '../features/format'
import { getOrderNotice, includedPrice, isConnectionError } from '../features/orderStatus'
import { canReplaceHotel, hotelAlternatives, hotelReplacementApplied } from '../features/orderReplacement'
import { clearPendingBooking, readPendingBooking } from '../features/pendingBooking'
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
  const navigate = useNavigate()
  const [dialog, setDialog] = useState(null)
  const { busy, error: actionError, mutate, clearError } = useOrderMutation(order, refresh)
  const review = order.status === 'COMPENSATION_FAILED' || order.hotelChange?.status === 'NEEDS_REVIEW'
  const changingHotel = order.hotelChange?.status === 'IN_PROGRESS'
  const awaitingFlight = order.status === 'WAITING_FOR_FLIGHT'
  const waitingHotel = order.status === 'WAITING_FOR_HOTEL'
  const canChangeHotel = canReplaceHotel(order)
  const canDeclineHotel = canChangeHotel && Boolean(order.hotel)
  const canCancel = !review && !changingHotel
    && ['IN_PROGRESS', 'WAITING_FOR_FLIGHT', 'WAITING_FOR_HOTEL', 'COMPLETED'].includes(order.status)
  const hotelCatalog = useCatalog(tripsApi.hotels,
    { destination: order.destination, ...order.hotelStay, guests: order.guests },
    canChangeHotel && waitingHotel)
  const suggestedHotel = waitingHotel ? hotelAlternatives(order, hotelCatalog.data ?? [])[0] : null
  const stayNights = lengthOfStay(order.hotelStay ?? order.hotel)

  function applySnapshot(snapshot) {
    setDialog(null)
    updateFromMutation(snapshot)
  }

  function showDialog(name) {
    clearError()
    setDialog(name)
  }

  function openReplacement(section, parameters = {}) {
    const query = new URLSearchParams({ order: order.id, ...parameters })
    navigate(section + '?' + query, { state: { order } })
  }

  function changeHotel(hotelId) {
    return mutate('hotel:' + hotelId, key => tripsApi.replaceHotel(order.id, hotelId, key),
      next => hotelReplacementApplied(order, next, hotelId), applySnapshot)
  }

  function cancelTrip() {
    return mutate('cancel', key => tripsApi.cancel(order.id, key),
      next => ['COMPENSATING', 'CANCELLED', 'COMPENSATION_FAILED'].includes(next.status), applySnapshot)
  }

  const [tone, title, description] = getOrderNotice(order)
  const actionIssue = actionError && <Notice tone="danger" title={actionError} role="alert" />
  const notice = (
    <Notice tone={tone} title={title} role="status">
      {description}
    </Notice>
  )
  const flightPrice = order.flights.reduce((total, flight) => total + (includedPrice(flight) ?? 0), 0)
  const visibleDialog = dialog === 'decline' && canDeclineHotel || dialog === 'cancel' && canCancel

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
          const selectable = awaitingFlight && flight.status === 'FAILED'
          return (
            <FlightCard key={flight.direction} flight={flight} direction={flight.direction}
              compact blurDetails={flight.status === 'FAILED'} status={<ReservationStatus item={flight} />}
              onSelect={selectable ? () => openReplacement('/flights', { direction: flight.direction.toLowerCase() }) : undefined}
              action="Выбрать другой рейс" disabled={busy} />
          )
        })}
      </TripSection>
      <TripSection title="Отель" action={canChangeHotel && !waitingHotel && (
        <Button variant="text" disabled={busy} onClick={() => openReplacement('/hotels')}>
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
                <Button disabled={busy} onClick={() => openReplacement('/hotels')}>Выбрать другой отель</Button>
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
      {visibleDialog && <ConfirmAction kind={dialog} order={order} onClose={() => setDialog(null)}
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

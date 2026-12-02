import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { tripsApi } from '../api/trips'
import { useCatalog } from '../api/useCatalog'
import { useDraft, useResetDraft } from '../app/DraftContext'
import { orderPath } from '../app/orderRoutes'
import { getHotelStay, OUTBOUND, RETURN, toTripRequest } from '../features/draft'
import { FlightCard, EmptyHotel, HotelCard } from '../features/Cards'
import { lengthOfStay } from '../features/format'
import { clearPendingBooking, completeBooking, readPendingBooking } from '../features/pendingBooking'
import { ExtraRow, ExtraRows, TripReview, TripSection, TripSummary } from '../features/TripReview'
import { Button, ButtonLink } from '../ui/Button'
import { LoadError, Loading, Notice } from '../ui/Feedback'

function loadExtras(_query, signal) {
  return tripsApi.extras(signal)
}

export function CheckoutPage() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const { draft, setDraft } = useDraft()
  const resetDraft = useResetDraft()
  const extras = useCatalog(loadExtras, {})
  const [pending, setPending] = useState(readPendingBooking)
  const [sending, setSending] = useState(false)
  const [recovering, setRecovering] = useState(Boolean(pending))
  const [error, setError] = useState('')
  const [resetAttempt, setResetAttempt] = useState(0)
  const initialPendingKey = useRef(pending?.key)
  const activeRequest = useRef(false)
  const pendingKey = pending?.key
  const requestReset = Boolean(state?.requestReset || resetAttempt)

  useEffect(() => {
    if (!pendingKey) return undefined
    let controller
    async function recover() {
      if (activeRequest.current) return
      controller?.abort()
      controller = new AbortController()
      const { signal } = controller
      setRecovering(true)
      try {
        const order = await tripsApi.findByKey(pendingKey, signal)
        if (!signal.aborted) navigate(orderPath(order.id), { replace: true, state: { order, requestReset } })
      } catch (failure) {
        if (signal.aborted) return
        setError(requestReset && failure.status === 404
          ? 'Заказ пока не найден. Повторите оформление с сохранённым запросом, чтобы проверить результат и при необходимости отменить заказ.'
          : failure.status === 404
          ? 'Запрос сохранён. Повторите оформление, чтобы продолжить.'
          : 'Не удалось проверить состояние запроса. Проверьте соединение и повторите.')
      } finally {
        if (!signal.aborted) setRecovering(false)
      }
    }

    if (initialPendingKey.current === pendingKey || requestReset) recover()
    window.addEventListener('online', recover)
    return () => { controller?.abort(); window.removeEventListener('online', recover) }
  }, [navigate, pendingKey, requestReset, resetAttempt])

  async function submit() {
    if (activeRequest.current || recovering) return
    activeRequest.current = true
    setSending(true)
    setError('')
    try {
      const body = pending?.body ?? toTripRequest(draft)
      const order = await completeBooking(body)
      navigate(orderPath(order.id), { replace: true, state: { order, requestReset } })
    } catch (failure) {
      const stored = readPendingBooking()
      if (stored && failure.method === 'POST' && (failure.status === 400 || failure.status === 422)) {
        clearPendingBooking(stored.key)
        setPending(null)
        setError('Проверьте даты, рейсы и услуги перед повторным оформлением.')
      } else {
        setPending(stored)
        setError(stored ? 'Не удалось получить ответ. Запрос сохранён, и его можно повторить.'
          : 'Не удалось сохранить запрос в браузере. Проверьте настройки хранения и попробуйте ещё раз.')
      }
    } finally {
      activeRequest.current = false
      setSending(false)
    }
  }

  function resetOrder() {
    if (activeRequest.current || recovering) return
    const stored = readPendingBooking()
    if (!stored) {
      resetDraft()
      return
    }
    setPending(stored)
    setRecovering(true)
    setResetAttempt(value => value + 1)
  }

  const locked = Boolean(pending || sending)
  const resetButton = <Button variant="outline" onClick={resetOrder} disabled={sending || recovering}>Сбросить заказ</Button>
  const issue = error && <Notice tone="danger" title={error} role="alert" />
  const submitButton = (
    <Button onClick={submit} disabled={recovering || sending
      || (!pending && (draft.withTransfer || draft.withInsurance) && !extras.data)}>
      {recovering ? 'Проверяем запрос…' : sending ? 'Оформляем…' : pending ? 'Повторить оформление' : 'Оформить поездку'}
    </Button>
  )

  if (pending) {
    return (
      <TripReview summary={<TripSummary title="Восстановление заказа" trip={pending.body} totalPrice={null} flights={null}>
        {issue}{submitButton}
      </TripSummary>} summaryAction={resetButton}>
        <TripSection title="Восстановление заказа" first>
          {recovering ? <Loading>Проверяем оформление…</Loading>
            : <Notice title="Запрос на поездку сохранён">Можно повторить оформление с теми же данными.</Notice>}
        </TripSection>
      </TripReview>
    )
  }

  const flightPrice = draft.outboundFlight.price + (draft.returnFlight?.price ?? 0)
  const stay = getHotelStay(draft)
  const transfer = draft.withTransfer && draft.hotel ? extras.data?.transfer : null
  const insurance = draft.withInsurance ? extras.data?.insurance : null
  const total = flightPrice + (draft.hotel?.price ?? 0) + (insurance ?? 0) + (transfer ?? 0)

  return (
    <TripReview summary={(
      <TripSummary title="Ваш заказ" trip={draft} flights={flightPrice} hotel={draft.hotel?.price}
        stay={stay} transfer={transfer} insurance={insurance} totalPrice={total}
        notice={<Notice title="Проверьте поездку">Сверьте данные и услуги перед бронированием.</Notice>}>
        {issue}
        {submitButton}
      </TripSummary>
    )} summaryAction={resetButton}>
      <TripSection title="Перелёт" first action={!locked && <ButtonLink variant="text" size="small" to="/flights">Изменить</ButtonLink>}>
        <FlightCard flight={draft.outboundFlight} direction={OUTBOUND} compact />
        {draft.returnFlight && <FlightCard flight={draft.returnFlight} direction={RETURN} compact />}
      </TripSection>
      <TripSection title="Отель" action={!locked && <ButtonLink variant="text" size="small" to="/hotels">Изменить</ButtonLink>}>
        {draft.hotel ? <HotelCard hotel={draft.hotel} stayNights={lengthOfStay(stay)} compact />
          : <EmptyHotel>Поездка без отеля</EmptyHotel>}
      </TripSection>
      <TripSection title="Дополнительные услуги">
        {extras.error && <LoadError title="Не удалось загрузить цены дополнительных услуг" onRetry={extras.retry} />}
        <ExtraRows>
          <ExtraRow label="Трансфер" value={extras.data?.transfer} checked={draft.withTransfer && Boolean(draft.hotel)}
            onChange={event => setDraft(previous => ({ ...previous, withTransfer: event.target.checked }))}
            disabled={!draft.hotel || locked || !extras.data} hint={draft.hotel ? undefined : 'Доступен при выборе отеля'} />
          <ExtraRow label="Страховка" value={extras.data?.insurance} checked={draft.withInsurance}
            onChange={event => setDraft(previous => ({ ...previous, withInsurance: event.target.checked }))}
            disabled={locked || !extras.data} />
        </ExtraRows>
      </TripSection>
    </TripReview>
  )
}

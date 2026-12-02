import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { tripsApi } from '../api/trips'
import { useLiveOrder } from '../api/useLiveOrder'
import { useOrderMutation } from '../api/useOrderMutation'
import { canReplaceHotel, hotelReplacementApplied } from '../features/orderReplacement'
import { ButtonLink } from '../ui/Button'
import { LoadError, Loading } from '../ui/Feedback'
import { ReplacementFlightsPage } from './FlightsPage'
import { ReplacementHotelsPage } from './HotelsPage'
import styles from './OrderPage.module.css'

export function OrderReplacementPage({ orderId, stage, direction }) {
  const { state } = useLocation()
  const navigate = useNavigate()
  const orderPath = '/orders/' + encodeURIComponent(orderId)
  const { order, error: loadError, refresh } = useLiveOrder(orderId, state?.order)
  const { busy, error, mutate } = useOrderMutation(order, refresh)

  function returnToOrder(snapshot) {
    navigate(orderPath, { replace: true, state: { order: snapshot } })
  }

  function chooseFlight(flight) {
    return mutate('flight:' + direction + ':' + flight.id,
      key => tripsApi.replaceFlight(orderId, direction, flight.id, key),
      next => next.updatedAt !== order.updatedAt
        && next.flights.some(item => item.direction === direction && item.id === flight.id),
      returnToOrder)
  }

  function chooseHotel(hotel) {
    return mutate('hotel:' + hotel.id, key => tripsApi.replaceHotel(orderId, hotel.id, key),
      next => hotelReplacementApplied(order, next, hotel.id), returnToOrder)
  }

  if (!order) {
    return (
      <div className={styles.empty}>
        {loadError ? <LoadError title="Не удалось загрузить заказ" onRetry={refresh} /> : <Loading>Загружаем заказ…</Loading>}
        <ButtonLink variant="text" to={orderPath}>К заказу</ButtonLink>
      </div>
    )
  }

  if (stage === 'flight' && order.status === 'WAITING_FOR_FLIGHT'
    && order.flights.some(flight => flight.direction === direction && flight.status === 'FAILED')) {
    return <ReplacementFlightsPage order={order} direction={direction} onSelect={chooseFlight} busy={busy} error={error} />
  }
  if (stage === 'hotel' && canReplaceHotel(order)) {
    return <ReplacementHotelsPage order={order} onSelect={chooseHotel} busy={busy} error={error} />
  }
  return <Navigate to={orderPath} replace state={{ order }} />
}

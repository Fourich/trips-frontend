import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useLiveOrder } from '../api/useLiveOrder'
import { useOrderMutation } from '../api/useOrderMutation'
import { orderPath } from '../app/orderRoutes'
import { canReplaceFlight, canReplaceHotel } from '../features/orderReplacement'
import { OrderLoadFeedback } from '../features/OrderLoadFeedback'
import { ButtonLink } from '../ui/Button'
import { Notice } from '../ui/Feedback'
import { ReplacementFlightsPage } from './FlightsPage'
import { ReplacementHotelsPage } from './HotelsPage'
import styles from './OrderPage.module.css'

export function OrderReplacementPage({ orderId, stage, direction }) {
  const { state } = useLocation()
  const navigate = useNavigate()
  const backToOrder = orderPath(orderId)
  const { order, error: loadError, checking, refresh } = useLiveOrder(orderId, state?.order)
  const { busy, error, replaceFlight, replaceHotel } = useOrderMutation(order, refresh)

  function returnToOrder(snapshot) {
    navigate(backToOrder, { replace: true, state: { order: snapshot } })
  }

  const canReplace = order && (stage === 'flight' ? canReplaceFlight(order, direction) : canReplaceHotel(order))
  if (!canReplace) {
    if (order && !checking && !loadError) return <Navigate to={backToOrder} replace state={{ order }} />

    return (
      <div className={styles.empty}>
        <OrderLoadFeedback error={loadError} onRetry={refresh} />
        <ButtonLink variant="text" to={backToOrder}>К заказу</ButtonLink>
      </div>
    )
  }

  const feedback = (
    <>
      <OrderLoadFeedback order={order} error={loadError} onRetry={refresh} />
      {error && <Notice tone="danger" title={error} role="alert" />}
    </>
  )
  const selectionDisabled = checking || busy || Boolean(loadError)
  if (stage === 'flight') {
    return <ReplacementFlightsPage order={order} direction={direction} busy={selectionDisabled} feedback={feedback}
      onSelect={flight => replaceFlight(direction, flight.id, returnToOrder)} />
  }
  return <ReplacementHotelsPage order={order} busy={selectionDisabled} feedback={feedback}
    onSelect={hotel => replaceHotel(hotel.id, returnToOrder)} />
}

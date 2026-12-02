import { useState } from 'react'
import { useLocation, useMatch } from 'react-router-dom'
import { tripsApi } from '../api/trips'
import { useCatalog } from '../api/useCatalog'
import { lastKnownOrder } from '../api/useLiveOrder'
import { readPendingBooking } from '../features/pendingBooking'
import { useDraft } from './DraftContext'
import { SimulationPanel } from '../features/SimulationPanel'
import styles from './Footer.module.css'

const serviceLabels = [
  'Правила сервиса',
  'Обмен и возврат авиабилетов',
  'Условия акций',
  'В помощь туристам',
  'Как получить кэшбэк от Т‑Банк Путешествий',
  'Условия рассрочки и кредита',
  'Документы для партнеров',
]

const legalLabels = [
  'Условия акции «Промокоды на покупку Авиабилетов»',
  'Условия проведения маркетинговых акций Т‑Банк Путешествий',
  'Политика обработки персональных данных Т‑Банк Путешествий',
]

export function Footer({ replacementId }) {
  const [showSimulation, setShowSimulation] = useState(false)
  const { draft } = useDraft()
  const { pathname, state } = useLocation()
  const orderMatch = useMatch('/orders/:id')
  const orderId = orderMatch?.params.id ?? replacementId
  const knownType = orderId
    ? (state?.order?.id === orderId ? state.order : lastKnownOrder(orderId))?.tripType
    : (pathname === '/checkout' ? readPendingBooking()?.body.tripType : null) ?? draft.tripType
  const order = useCatalog(tripsApi.getTrip, orderId, showSimulation && Boolean(orderId) && !knownType)
  const tripType = knownType ?? order.data?.tripType

  return (
    <>
      <footer className={styles.footer} onClick={() => setShowSimulation(true)}>
        <div className={styles.inner}>
          <div className={styles.intro}>
            <div className={styles.top}>
              <ul className={styles.services}>
                {serviceLabels.map(label => <li key={label}>{label}</li>)}
              </ul>
              <div className={styles.contacts}>
                <div>
                  <p>8 800 700-11-66</p>
                  <small>Из-за рубежа: 7 499<br />605-01-21</small>
                </div>
                <div>
                  <p>999</p>
                  <small>Короткий номер</small>
                </div>
              </div>
            </div>
            <ul className={styles.legal}>
              {legalLabels.map(label => <li key={label}>{label}</li>)}
            </ul>
          </div>
          <div className={styles.company}>
            <p>Сервис предоставляется ООО «Т-Путешествия», ОГРН 1227700720158</p>
            <p>Адрес местонахождения: Российская Федерация, 125212, г. Москва, Головинское ш., дом 5, корп. 1, помещ. 158</p>
            <div className={styles.bottom}>
              <p>© 2006—2026 ООО «Т-Путешествия»</p>
              <button type="button" className={styles.simulation} aria-haspopup="dialog">Симуляция сбоев</button>
            </div>
          </div>
        </div>
      </footer>
      <SimulationPanel open={showSimulation} tripType={tripType} orderError={order.error}
        retryOrder={order.retry} onClose={() => setShowSimulation(false)} />
    </>
  )
}

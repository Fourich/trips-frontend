import { useEffect } from 'react'
import { Link, Navigate, Outlet, Route, Routes, useLocation, useSearchParams } from 'react-router-dom'
import { DraftProvider, useDraft } from './DraftContext'
import { Footer } from './Footer'
import { hasFlights, OUTBOUND, RETURN, validCriteria } from '../features/draft'
import { readPendingBooking } from '../features/pendingBooking'
import { lastOrderId } from '../api/useLiveOrder'
import { Breadcrumbs } from '../ui/Breadcrumbs'
import { ButtonLink } from '../ui/Button'
import { SearchPage } from '../pages/SearchPage'
import { FlightsPage } from '../pages/FlightsPage'
import { HotelsPage } from '../pages/HotelsPage'
import { CheckoutPage } from '../pages/CheckoutPage'
import { OrderPage } from '../pages/OrderPage'
import { OrderReplacementPage } from '../pages/OrderReplacementPage'
import { UIKitPage } from '../pages/UIKitPage'
import styles from './App.module.css'

function currentStep(path) {
  if (path === '/flights') return 'flight'
  if (path === '/hotels') return 'hotel'
  if (path === '/checkout' || path.startsWith('/orders/')) return 'order'
  return path === '/' ? 'home' : undefined
}

function availableSteps(draft) {
  const flightsReady = hasFlights(draft) && draft.flightsConfirmed
  return {
    home: '/',
    flight: draft.searchStarted && validCriteria(draft) ? '/flights' : undefined,
    hotel: flightsReady ? '/hotels' : undefined,
    order: readPendingBooking() || (flightsReady && draft.hotelDecision) ? '/checkout' : undefined,
  }
}

function Brand() {
  return (
    <Link className={styles.brand} to="/" aria-label="Т-Путешествия, главная">
      <img src="/icons/shield.svg" alt="" width="29" height="34" />
      <span>Т-Путешествия</span>
    </Link>
  )
}

function Layout() {
  const { pathname, search } = useLocation()
  const { draft } = useDraft()
  const activeStep = currentStep(pathname)
  const replacementId = activeStep === 'flight' || activeStep === 'hotel' ? new URLSearchParams(search).get('order') : null
  const available = replacementId
    ? { home: '/', order: '/orders/' + encodeURIComponent(replacementId) }
    : availableSteps(draft)
  const savedOrderId = pathname === '/' ? lastOrderId() : null
  const resumeOrder = pathname === '/' && readPendingBooking() ? '/checkout'
    : savedOrderId ? '/orders/' + encodeURIComponent(savedOrderId) : null

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className={styles.app}>
      <a className={styles.skip} href="#main-content">К содержанию</a>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Brand />
          {activeStep && <Breadcrumbs current={activeStep} available={available} />}
          {resumeOrder && <Link className={styles.resumeOrder} to={resumeOrder}>Вернуться к заказу</Link>}
        </div>
      </header>
      <main id="main-content" className={styles.main}><Outlet /></main>
      <Footer replacementId={replacementId} />
    </div>
  )
}

function RequireStage({ stage, children }) {
  const { draft } = useDraft()
  const available = availableSteps(draft)
  if (available[stage]) return children
  if (stage === 'order' && available.hotel) return <Navigate replace to="/hotels" />
  return <Navigate replace to={available.flight || '/'} />
}

function SelectionRoute({ stage, children }) {
  const [params] = useSearchParams()
  const orderId = params.get('order')
  if (!orderId) return <RequireStage stage={stage}>{children}</RequireStage>

  const direction = params.get('direction') === 'return' ? RETURN : OUTBOUND
  return <OrderReplacementPage key={orderId + ':' + stage + ':' + direction}
    orderId={orderId} stage={stage} direction={direction} />
}

function NotFound() {
  return (
    <div className={styles.empty}>
      <h1>Страница не найдена</h1>
      <ButtonLink to="/">На главную</ButtonLink>
    </div>
  )
}

export function App() {
  return (
    <DraftProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<SearchPage />} />
          <Route path="flights" element={<SelectionRoute stage="flight"><FlightsPage /></SelectionRoute>} />
          <Route path="hotels" element={<SelectionRoute stage="hotel"><HotelsPage /></SelectionRoute>} />
          <Route path="checkout" element={<RequireStage stage="order"><CheckoutPage /></RequireStage>} />
          <Route path="orders/:id" element={<OrderPage />} />
          {import.meta.env.DEV && <Route path="ui-kit" element={<UIKitPage />} />}
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </DraftProvider>
  )
}

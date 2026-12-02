import { useEffect } from 'react'
import { Link, matchPath, Navigate, Outlet, Route, Routes, useLocation, useOutletContext } from 'react-router-dom'
import { DraftProvider, useDraft, useResetDraft } from './DraftContext'
import { Footer } from './Footer'
import { hasFlights, validCriteria } from '../features/draft'
import { readPendingBooking } from '../features/pendingBooking'
import { lastOrderId } from '../api/useLiveOrder'
import { Breadcrumbs } from '../ui/Breadcrumbs'
import { Button, ButtonLink } from '../ui/Button'
import { SearchPage } from '../pages/SearchPage'
import { FlightsPage } from '../pages/FlightsPage'
import { HotelsPage } from '../pages/HotelsPage'
import { CheckoutPage } from '../pages/CheckoutPage'
import { OrderPage } from '../pages/OrderPage'
import { OrderReplacementPage } from '../pages/OrderReplacementPage'
import { UIKitPage } from '../pages/UIKitPage'
import { orderPath, readReplacement } from './orderRoutes'
import styles from './App.module.css'

function currentStep(path) {
  if (matchPath('/flights', path)) return 'flight'
  if (matchPath('/hotels', path)) return 'hotel'
  if (matchPath('/checkout', path) || matchPath('/orders/:id', path)) return 'order'
  return path === '/' ? 'home' : undefined
}

function availableSteps(draft, pending) {
  const flightsReady = hasFlights(draft) && draft.flightsConfirmed
  return {
    home: '/',
    flight: draft.searchStarted && validCriteria(draft) ? '/flights' : undefined,
    hotel: flightsReady ? '/hotels' : undefined,
    order: pending || (flightsReady && draft.hotelDecision) ? '/checkout' : undefined,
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
  const resetDraft = useResetDraft()
  const activeStep = currentStep(pathname)
  const replacement = activeStep === 'flight' || activeStep === 'hotel' ? readReplacement(search) : null
  const pending = replacement ? null : readPendingBooking()
  const available = replacement
    ? { home: '/', order: orderPath(replacement.id) }
    : availableSteps(draft, pending)
  const savedOrderId = pathname === '/' ? lastOrderId() : null
  const resumeOrder = pathname === '/' && pending ? '/checkout'
    : savedOrderId ? orderPath(savedOrderId) : null
  const resetTarget = replacement ? orderPath(replacement.id) : pending ? '/checkout'
    : draft.searchStarted ? null : resumeOrder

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
          {activeStep && activeStep !== 'order' && (
            <div className={styles.headerActions}>
              {resumeOrder && <Link className={styles.resumeOrder} to={resumeOrder}>Вернуться к заказу</Link>}
              {resetTarget
                ? <ButtonLink variant="outline" size="small" to={resetTarget} state={{ requestReset: true }}>Сбросить заказ</ButtonLink>
                : <Button variant="outline" size="small" onClick={() => resetDraft()}>Сбросить заказ</Button>}
            </div>
          )}
        </div>
      </header>
      <main id="main-content" className={styles.main}><Outlet context={{ available, replacement }} /></main>
      <Footer replacementId={replacement?.id} />
    </div>
  )
}

function BookingRoute({ stage, children }) {
  const { available, replacement } = useOutletContext()
  if (replacement) {
    const { id, direction } = replacement
    if (stage === 'flight' && !direction) return <Navigate to={orderPath(id)} replace />
    return <OrderReplacementPage key={id + ':' + stage + ':' + direction} orderId={id} stage={stage} direction={direction} />
  }
  if (available[stage]) return children
  if (stage === 'order' && available.hotel) return <Navigate replace to="/hotels" />
  return <Navigate replace to={available.flight || '/'} />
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
          <Route path="flights" element={<BookingRoute stage="flight"><FlightsPage /></BookingRoute>} />
          <Route path="hotels" element={<BookingRoute stage="hotel"><HotelsPage /></BookingRoute>} />
          <Route path="checkout" element={<BookingRoute stage="order"><CheckoutPage /></BookingRoute>} />
          <Route path="orders/:id" element={<OrderPage />} />
          {import.meta.env.DEV && <Route path="ui-kit" element={<UIKitPage />} />}
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </DraftProvider>
  )
}

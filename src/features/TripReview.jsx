import { formatRange, formatRoute, lengthOfStay, nights, rubles, travelers } from './format'
import { ROUND_TRIP } from './draft'
import { Check } from '../ui/Fields'
import styles from './TripReview.module.css'

export function TripReview({ children, summary, summaryAction }) {
  return (
    <div className={styles.page}>
      <div className={styles.details}>{children}</div>
      <div className={styles.sidebar}>
        {summary}
        {summaryAction && <div className={styles.summaryAction}>{summaryAction}</div>}
      </div>
    </div>
  )
}

export function TripSection({ title, children, action, first = false }) {
  const Heading = first ? 'h1' : 'h2'
  return (
    <section className={styles.section}>
      <header className={styles.sectionHeader}><Heading>{title}</Heading>{action}</header>
      <div className={styles.sectionContents}>{children}</div>
    </section>
  )
}

export function TripSummary({ title, trip, flights, hotel, stay, insurance, transfer, totalPrice, notice, children }) {
  const nightCount = stay ? lengthOfStay(stay) : 0
  const rows = [
    [trip.tripType === ROUND_TRIP ? 'Перелёт туда и обратно' : 'Перелёт в одну сторону', flights],
    ...(hotel == null ? [] : [['Отель' + (nightCount ? ' · ' + nights(nightCount) : ''), hotel]]),
    ...(transfer == null ? [] : [['Трансфер', transfer]]),
    ...(insurance == null ? [] : [['Страховка', insurance]]),
  ]

  return (
    <aside className={styles.summary} aria-label={title}>
      <h2>{title}</h2>
      {notice}
      <div className={styles.summaryRoute}>
        <strong>{formatRoute(trip.origin, trip.destination)}</strong>
        <small>{formatRange(trip.departureDate, trip.returnDate)} · {travelers(trip.guests)}</small>
      </div>
      <dl className={styles.prices}>
        {rows.map(([label, price]) => <div key={label}><dt>{label}</dt><dd>{price == null ? '—' : rubles(price)}</dd></div>)}
      </dl>
      <div className={styles.total}><strong>Итого</strong><strong>{totalPrice == null ? '—' : rubles(totalPrice)}</strong></div>
      {children && <div className={styles.summaryActions}>{children}</div>}
    </aside>
  )
}

export function ExtraRows({ children }) {
  return <div className={styles.extras}>{children}</div>
}

export function ExtraRow({ label, value, checked, onChange, disabled, hint, status }) {
  return (
    <div className={styles.extra}>
      <div>
        {onChange ? <Check checked={checked} onChange={onChange} disabled={disabled}>{label}</Check> : <span>{label}</span>}
        {hint && <small className={styles.extraHint}>{hint}</small>}
      </div>
      <div className={styles.extraValue}>{status}<strong>{value != null ? rubles(value) : '—'}</strong></div>
    </div>
  )
}

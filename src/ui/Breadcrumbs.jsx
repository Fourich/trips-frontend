import { Link } from 'react-router-dom'
import styles from './Breadcrumbs.module.css'

const tripSteps = [
  { id: 'home', label: 'Главная' },
  { id: 'flight', label: 'Авиабилеты', inactiveIcon: 'flight-inactive' },
  { id: 'hotel', label: 'Отели', inactiveIcon: 'hotel-inactive' },
  { id: 'order', label: 'Заказ', activeIcon: 'order-active' },
]

export function Breadcrumbs({ current, available = {} }) {
  return (
    <nav className={styles.nav} aria-label="Этапы поездки">
      <ol className={styles.list}>
        {tripSteps.map((step, index) => {
          const active = step.id === current
          const path = available[step.id]
          const colored = active || Boolean(path)
          const icon = (colored ? step.activeIcon : step.inactiveIcon) ?? step.id
          const className = [
            styles.step, active ? styles.current : path ? styles.available : styles.disabled,
          ].join(' ')
          const content = (
            <>
              <img src={'/icons/' + icon + '.svg'} alt="" width="24" height="24" />
              <span>{step.label}</span>
            </>
          )
          return (
            <li key={step.id} className={styles.item}>
              {index > 0 && <span className={styles.separator} aria-hidden="true">›</span>}
              {path && !active
                ? <Link className={className} data-step={step.id} to={path}>{content}</Link>
                : <span className={className} data-step={step.id} aria-current={active ? 'step' : undefined}>{content}</span>}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

import { AlertCircle, CheckCircle2, Info, TriangleAlert } from 'lucide-react'
import { Button } from './Button'
import styles from './Feedback.module.css'

const toneIcons = { info: Info, success: CheckCircle2, warning: TriangleAlert, danger: AlertCircle, neutral: Info }

export function Notice({ tone = 'info', title, children, role }) {
  const Icon = toneIcons[tone]
  return (
    <div className={styles.notice + ' ' + styles[tone]} role={role}>
      <Icon size={17} aria-hidden="true" />
      <div>
        {title && <strong>{title}</strong>}
        {children && <div className={styles.detail}>{children}</div>}
      </div>
    </div>
  )
}

export function Badge({ tone = 'neutral', children }) {
  return <span className={styles.badge + ' ' + styles[tone]}>{children}</span>
}

export function Loading({ children = 'Загружаем…' }) {
  return <div className={styles.loading} role="status"><span aria-hidden="true" />{children}</div>
}

export function LoadError({ title = 'Не удалось загрузить данные', onRetry, children }) {
  return (
    <div className={styles.loadError}>
      <Notice tone="danger" title={title} role="alert">{children}</Notice>
      {onRetry && <Button variant="secondary" onClick={onRetry}>Повторить</Button>}
    </div>
  )
}

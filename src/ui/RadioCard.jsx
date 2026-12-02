import { useId } from 'react'
import styles from './RadioCard.module.css'

export function RadioCard({ title, subtitle, ...props }) {
  const labelId = useId()
  const subtitleId = subtitle ? labelId + '-subtitle' : undefined

  return (
    <label className={styles.card}>
      <input type="radio" className={styles.radio} aria-labelledby={labelId} aria-describedby={subtitleId} {...props} />
      <span className={styles.description}>
        <span id={labelId}>{title}</span>
        {subtitle && <span id={subtitleId} className={styles.subtitle}>{subtitle}</span>}
      </span>
    </label>
  )
}

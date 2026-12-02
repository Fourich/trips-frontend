import styles from './Fields.module.css'

export function Field({ label, suffix, children, className = '' }) {
  return (
    <label className={styles.field + ' ' + className}>
      <span className={styles.fieldMain}>
        <span className={styles.label}>{label}</span>
        {children}
      </span>
      {suffix !== undefined && <span className={styles.suffix} aria-hidden="true">{suffix}</span>}
    </label>
  )
}

export function TextField({ label, className, children }) {
  return (
    <div className={styles.field + ' ' + (className ?? '')}>
      <div className={styles.fieldMain}>
        <span className={styles.label}>{label}</span>
        <span className={styles.value}>{children}</span>
      </div>
    </div>
  )
}

export function Check({ children, ...props }) {
  return (
    <label className={styles.check}>
      <input type="checkbox" {...props} />
      <span>{children}</span>
    </label>
  )
}

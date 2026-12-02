import { useEffect, useRef } from 'react'
import { Button } from './Button'
import styles from './FilterPanel.module.css'

export function FilterPanel({ children, count = 0, onReset }) {
  const details = useRef(null)
  useEffect(() => {
    const root = details.current
    const listeners = new AbortController()
    const options = { signal: listeners.signal }

    function closeOutside(event) {
      if (root.open && !root.contains(event.target)) root.open = false
    }

    document.addEventListener('pointerdown', closeOutside, options)
    document.addEventListener('focusin', closeOutside, options)
    return () => listeners.abort()
  }, [])

  function closeOnEscape(event) {
    if (event.key === 'Escape' && event.currentTarget.open) {
      event.currentTarget.open = false
      event.currentTarget.querySelector('summary').focus()
    }
  }

  return (
    <details className={styles.filters} ref={details} onKeyDown={closeOnEscape}>
      <summary className={styles.trigger}>
        <img src="/icons/filter.svg" alt="" width="14" height="12" />
        <span>Фильтры{count ? ' · ' + count : ''}</span>
        <img src="/icons/chevron.svg" alt="" width="12" height="7" className={styles.chevron} />
      </summary>
      <div className={styles.panel}>
        {children}
        {onReset && <Button variant="text" size="small" onClick={onReset}>Сбросить фильтры</Button>}
      </div>
    </details>
  )
}

export function FilterField({ label, children }) {
  return <label className={styles.field}><span>{label}</span>{children}</label>
}

export function PriceFilter({ label, placeholder, value, onChange }) {
  return (
    <FilterField label={label}>
      <input type="number" min="0" step="1" value={value ?? ''} placeholder={placeholder}
        onChange={event => {
          if (event.currentTarget.validity.valid) onChange(event.currentTarget.value)
        }} />
    </FilterField>
  )
}

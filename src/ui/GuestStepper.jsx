import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { MAX_GUESTS } from '../features/draft'
import field from './Fields.module.css'
import styles from './GuestStepper.module.css'

export function GuestStepper({ value, onChange, className = '' }) {
  const [empty, setEmpty] = useState(false)

  function changeCount(count) {
    setEmpty(false)
    const next = Math.min(MAX_GUESTS, Math.max(1, count))
    if (next !== value) onChange(next)
  }

  function handleInput(event) {
    const digits = event.target.value.replace(/\D/g, '')
    if (digits) changeCount(Number(digits))
    else setEmpty(true)
  }

  function handleKey(event) {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    event.preventDefault()
    changeCount(value + (event.key === 'ArrowUp' ? 1 : -1))
  }

  return (
    <div className={field.field + ' ' + styles.stepper + ' ' + className} role="group" aria-label="Участники">
      <button type="button" aria-label="Уменьшить число участников" disabled={value <= 1}
        onClick={() => changeCount(value - 1)}>
        <ChevronLeft size={18} aria-hidden="true" />
      </button>
      <label className={styles.count}>
        <span className={field.label}>Участники</span>
        <input type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="off" required
          role="spinbutton" aria-valuemin={1} aria-valuemax={MAX_GUESTS} aria-valuenow={value}
          value={empty ? '' : value} onChange={handleInput} onKeyDown={handleKey}
          onFocus={event => event.currentTarget.select()} onBlur={() => setEmpty(false)} />
      </label>
      <button type="button" aria-label="Увеличить число участников" disabled={value >= MAX_GUESTS}
        onClick={() => changeCount(value + 1)}>
        <ChevronRight size={18} aria-hidden="true" />
      </button>
    </div>
  )
}

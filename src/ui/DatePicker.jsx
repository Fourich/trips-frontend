import { useEffect, useId, useRef, useState } from 'react'
import { addDays, localDate } from '../features/draft'
import { formatCompactDate, formatRange } from '../features/format'
import field from './Fields.module.css'
import styles from './DatePicker.module.css'

const monthLabel = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' })
const dayLabel = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
const weekdays = ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС']

const asDate = value => new Date(value + 'T12:00:00')
const monthStart = value => value.slice(0, 8) + '01'

function shiftMonth(value, amount) {
  const date = asDate(value)
  date.setMonth(date.getMonth() + amount, 1)
  return localDate(date)
}

function Month({ month, start, end, min, max, onSelect }) {
  const date = asDate(month)
  const offset = (date.getDay() + 6) % 7
  const lastDay = asDate(addDays(shiftMonth(month, 1), -1)).getDate()
  const heading = monthLabel.format(date).replace(/\s*г\.$/, '')

  return (
    <section className={styles.month} aria-label={heading}>
      <h3 className={styles.monthTitle}>{heading}</h3>
      <div className={styles.weekdays} aria-hidden="true">
        {weekdays.map(day => <span key={day}>{day}</span>)}
      </div>
      <div className={styles.days}>
        {Array.from({ length: offset }, (_, index) => <span key={'blank-' + index} />)}
        {Array.from({ length: lastDay }, (_, index) => {
          const value = addDays(month, index)
          const selected = value === start || value === end
          const inRange = end && value >= start && value <= end
          const className = [
            styles.day,
            inRange && styles.inRange,
            value === start && styles.rangeStart,
            value === end && styles.rangeEnd,
            selected && styles.selected,
          ].filter(Boolean).join(' ')
          return (
            <button key={value} type="button" className={className}
              aria-label={dayLabel.format(asDate(value))} aria-pressed={selected}
              disabled={value < min || Boolean(max && value > max)}
              data-day={value} onClick={() => onSelect(value)}>
              <span>{index + 1}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

export function DatePicker({
  label, start, end, min = localDate(), max, single = false, allowOneWay = false,
  minNights = 0, disabled = false, displayValue, className = '', onChange,
}) {
  const id = useId()
  const trigger = useRef(null)
  const panel = useRef(null)
  const [selection, setSelection] = useState(null)
  const [month, setMonth] = useState('')
  const [choosingEnd, setChoosingEnd] = useState(false)
  const open = selection !== null

  function close(restoreFocus = false) {
    setSelection(null)
    if (restoreFocus) trigger.current?.focus()
  }

  useEffect(() => {
    if (!open) return undefined
    const firstControl = allowOneWay
      ? panel.current?.querySelector('[aria-pressed="true"]')
      : panel.current?.querySelector('[data-day][aria-pressed="true"]:not(:disabled)')
    firstControl?.focus({ preventScroll: true })

    function outside(event) {
      if (!panel.current?.contains(event.target) && !trigger.current?.contains(event.target)) {
        setSelection(null)
      }
    }
    function escape(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setSelection(null)
        trigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [allowOneWay, open])

  function toggle() {
    if (open) {
      close()
      return
    }
    const first = start && start >= min ? start : min
    setMonth(monthStart(first))
    setChoosingEnd(false)
    setSelection({ start: first, end, single })
  }

  function changeTripType(nextSingle) {
    if (selection.single === nextSingle) return
    const endDate = selection.end || addDays(selection.start, 3)
    const next = { ...selection, end: endDate, single: nextSingle }
    setSelection(next)
    setChoosingEnd(false)
    onChange({ ...next, end: nextSingle ? null : next.end })
  }

  function chooseDay(value) {
    if (selection.single) {
      onChange({ start: value, end: null, single: true })
    } else if (!choosingEnd || value < addDays(selection.start, minNights)) {
      if (max && addDays(value, minNights) > max) return
      setSelection({ ...selection, start: value, end: null })
      setChoosingEnd(true)
      return
    } else {
      onChange({ start: selection.start, end: value, single: false })
    }
    close(true)
  }

  const nextMonth = open ? shiftMonth(month, 1) : null
  const endDate = single ? null : end
  const showWeekdays = allowOneWay && displayValue == null

  return (
    <div className={styles.picker + ' ' + className}>
      <button ref={trigger} type="button" className={field.field + ' ' + styles.trigger}
        aria-expanded={open} aria-haspopup="dialog" aria-controls={open ? id : undefined}
        disabled={disabled} onClick={toggle}>
        <span className={field.fieldMain}>
          <span className={field.label}>{label}</span>
          <span className={showWeekdays ? field.value + ' ' + styles.tripDates : field.value}>
            {showWeekdays ? (
              <>
                <span>{formatCompactDate(start)}</span>
                {endDate && endDate !== start && <span>– {formatCompactDate(endDate)}</span>}
              </>
            ) : displayValue ?? formatRange(start, endDate)}
          </span>
        </span>
      </button>

      {open && (
        <div className={styles.panel} ref={panel} id={id} role="dialog"
          aria-label={allowOneWay ? 'Даты поездки' : 'Даты проживания'}>
          {allowOneWay && (
            <div className={styles.modes} role="group" aria-label="Тип поездки">
              <button type="button" aria-pressed={!selection.single} onClick={() => changeTripType(false)}>Туда-обратно</button>
              <button type="button" aria-pressed={selection.single} onClick={() => changeTripType(true)}>В одну сторону</button>
            </div>
          )}
          <span className={styles.assistive} role="status">
            {allowOneWay
              ? (choosingEnd ? 'Выберите дату возвращения' : 'Выберите дату вылета')
              : (choosingEnd ? 'Выберите дату выезда' : 'Выберите дату заезда')}
          </span>
          <div className={styles.calendar}>
            <button type="button" className={styles.previous} aria-label="Предыдущий месяц"
              disabled={month <= monthStart(min)} onClick={() => setMonth(shiftMonth(month, -1))}>
              <img src="/icons/previous-month.svg" alt="" width="24" height="24" />
            </button>
            <button type="button" className={styles.next} aria-label="Следующий месяц"
              disabled={Boolean(max && month >= monthStart(max))} onClick={() => setMonth(nextMonth)}>
              <img src="/icons/next-month.svg" alt="" width="24" height="24" />
            </button>
            {[month, nextMonth].map(item => (
              <Month key={item} month={item} start={selection.start} end={selection.single ? null : selection.end}
                min={min} max={max && !choosingEnd ? addDays(max, -minNights) : max} onSelect={chooseDay} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDraft } from '../app/DraftContext'
import { applyCriteria, cityOptions, localDate, ONE_WAY, ROUND_TRIP, validCriteria } from '../features/draft'
import { Button } from '../ui/Button'
import { ComboboxField } from '../ui/ComboboxField'
import { DatePicker } from '../ui/DatePicker'
import { GuestStepper } from '../ui/GuestStepper'
import { Notice } from '../ui/Feedback'
import styles from './SearchPage.module.css'

export function SearchPage() {
  const navigate = useNavigate()
  const { draft, setDraft } = useDraft()
  const [error, setError] = useState('')

  function change(updates) {
    setError('')
    setDraft(previous => applyCriteria(previous, updates))
  }

  function search(event) {
    event.preventDefault()
    if (!validCriteria(draft)) {
      setError(draft.origin === draft.destination
        ? 'Выберите разные города отправления и назначения.'
        : 'Проверьте даты и число участников.')
      return
    }
    setDraft(previous => ({ ...previous, searchStarted: true }))
    navigate('/flights')
  }

  return (
    <div className={styles.page}>
      <div className={styles.hero}><h1>Куда отправимся?</h1></div>
      <form className={styles.form} onSubmit={search}>
        <div className={styles.fields}>
          <div className={styles.cities}>
            <ComboboxField label="Откуда" value={draft.origin} options={cityOptions}
              onChange={origin => change({ origin })} emptyMessage="Города не найдены" />
            <button type="button" className={styles.swap} aria-label="Поменять города местами"
              onClick={() => change({ origin: draft.destination, destination: draft.origin })}>
              <img src="/icons/swap.svg" alt="" width="16" height="16" />
            </button>
            <ComboboxField label="Куда" value={draft.destination} options={cityOptions}
              onChange={destination => change({ destination })} emptyMessage="Города не найдены" />
          </div>

          <DatePicker label="Когда" start={draft.departureDate} end={draft.returnDate} min={localDate()}
            single={draft.tripType === ONE_WAY} allowOneWay
            onChange={({ start, end, single }) => change({
              tripType: single ? ONE_WAY : ROUND_TRIP, departureDate: start, returnDate: end,
            })} />
          <GuestStepper value={draft.guests} onChange={guests => change({ guests })} />
          <Button size="large" type="submit" className={styles.submit}>Подтвердить</Button>
        </div>
        {error && <Notice title={error} tone="danger" role="alert" />}
      </form>
    </div>
  )
}

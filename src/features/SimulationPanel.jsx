import { useId, useState } from 'react'
import { activateSimulation } from '../api/simulations'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Notice } from '../ui/Feedback'
import { Field } from '../ui/Fields'
import { RadioCard } from '../ui/RadioCard'
import { SelectMenu } from '../ui/SelectMenu'
import styles from './SimulationPanel.module.css'

const providers = [
  { value: 'flight', label: 'Рейс' },
  { value: 'hotel', label: 'Отель' },
  { value: 'insurance', label: 'Страховка' },
  { value: 'transfer', label: 'Трансфер' },
]

const directions = [
  { value: '', label: 'Любое направление' },
  { value: 'OUTBOUND', label: 'Туда' },
  { value: 'RETURN', label: 'Обратно' },
]

const actions = [
  { value: 'book', title: 'Отказ в бронировании', subtitle: 'Мок отклонит следующую бронь' },
  { value: 'hang', title: 'Без ответа', subtitle: 'Мок пропустит ответ на бронирование' },
  { value: 'cancel', title: 'Отказ в отмене', subtitle: 'Мок отклонит запрос на отмену брони' },
]

export function SimulationPanel({ open, onClose }) {
  const radioGroup = useId()
  const [provider, setProvider] = useState('flight')
  const [action, setAction] = useState('book')
  const [direction, setDirection] = useState('')
  const [count, setCount] = useState('1')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const showDirection = provider === 'flight' && action === 'book'

  function change(setter, value) {
    setter(value)
    setResult(null)
  }

  async function submit(event) {
    event.preventDefault()
    if (busy) return

    setResult(null)
    setBusy(true)
    try {
      await activateSimulation({ provider, action, direction, count })
      const serviceLabel = providers.find(option => option.value === provider).label
      const actionLabel = actions.find(option => option.value === action).title
      setResult({ message: serviceLabel + ' · ' + actionLabel })
    } catch (error) {
      const connectionFailed = error.name === 'TimeoutError' || error instanceof TypeError
      setResult({
        error: connectionFailed ? 'Не получили подтверждение от мок-провайдера.' : error.message,
      })
    } finally {
      setBusy(false)
    }
  }

  if (!open) return null

  return (
    <Dialog title="Симуляция сбоев" size="small" onClose={onClose}>
      <form className={styles.form} onSubmit={submit} aria-busy={busy}>
        <fieldset className={styles.controls} disabled={busy}>
          <div className={styles.filters}>
            <div className={styles.select}>
              <span>Поставщик</span>
              <SelectMenu label="Поставщик" value={provider} options={providers}
                onChange={value => change(setProvider, value)} />
            </div>
            {showDirection && (
              <div className={styles.select}>
                <span>Направление рейса</span>
                <SelectMenu label="Направление рейса" value={direction} options={directions}
                  onChange={value => change(setDirection, value)} />
              </div>
            )}
          </div>
          <fieldset className={styles.choices}>
            <legend>Тип сбоя</legend>
            {actions.map(option => (
              <RadioCard key={option.value} name={radioGroup} value={option.value} checked={action === option.value}
                title={option.title} subtitle={option.subtitle} onChange={() => change(setAction, option.value)} />
            ))}
          </fieldset>
          {action !== 'book' && (
            <Field label="Число попыток" className={styles.count}>
              <input type="number" min="1" max="2147483647" step="1" required value={count}
                onChange={event => change(setCount, event.target.value)} />
            </Field>
          )}
        </fieldset>
        {result && (result.error
          ? <Notice tone="danger" title="Симуляция не подтверждена" role="alert">{result.error}</Notice>
          : <Notice tone="success" title="Симуляция включена" role="status">{result.message}</Notice>)}
        <Button type="submit" disabled={busy}>{busy ? 'Включаем…' : 'Включить симуляцию'}</Button>
      </form>
    </Dialog>
  )
}

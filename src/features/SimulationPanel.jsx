import { useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { activateSimulation, deactivateSimulation, getSimulationStatus } from '../api/simulations'
import { useCatalog } from '../api/useCatalog'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { LoadError, Loading, Notice } from '../ui/Feedback'
import { Field } from '../ui/Fields'
import { RadioCard } from '../ui/RadioCard'
import { OUTBOUND, RETURN, ROUND_TRIP } from './draft'
import styles from './SimulationPanel.module.css'

const outbound = { provider: 'flight', direction: OUTBOUND, title: 'Рейс туда' }
const inbound = { provider: 'flight', direction: RETURN, title: 'Рейс обратно' }

const providers = [
  { provider: 'hotel', title: 'Отель' },
  { provider: 'transfer', title: 'Трансфер' },
  { provider: 'insurance', title: 'Страховка' },
]

const actions = [
  { value: 'book', title: 'Отказ в бронировании', subtitle: 'Мок отклонит бронирование' },
  { value: 'hang', title: 'Без ответа', subtitle: 'Мок пропустит ответ на бронирование' },
  { value: 'cancel', title: 'Отказ в отмене', subtitle: 'Мок отклонит запрос на отмену брони' },
]

function SimulationBlock({ target, group, initiallyOpen }) {
  const radioGroup = useId()
  const [open, setOpen] = useState(initiallyOpen)
  const [action, setAction] = useState('book')
  const [count, setCount] = useState('1')
  const [busy, setBusy] = useState(false)
  const [commandError, setCommandError] = useState(null)
  const scope = { provider: target.provider, direction: target.direction }
  const { data: active, error: statusError, loading, retry } = useCatalog(getSimulationStatus, scope, open)

  function toggle(event) {
    const expanded = event.currentTarget.open
    if (expanded && !open) retry()
    setOpen(expanded)
  }

  async function submit(event) {
    event.preventDefault()
    if (busy || loading || statusError) return

    setCommandError(null)
    setBusy(true)
    try {
      if (active) {
        await deactivateSimulation(scope)
      } else {
        await activateSimulation({ ...scope, action, count })
      }
    } catch (error) {
      const connectionFailed = error.name === 'TimeoutError' || error instanceof TypeError
      setCommandError({
        expectedActive: !active,
        title: active ? 'Не удалось отменить симуляцию' : 'Не удалось включить симуляцию',
        detail: connectionFailed ? 'Не удалось связаться с мок-провайдером.' : error.message,
      })
    } finally {
      retry()
      setBusy(false)
    }
  }

  const actionLabel = active ? 'Отменить симуляцию' : 'Включить симуляцию'
  const pendingLabel = active ? 'Отменяем…' : 'Включаем…'
  const buttonLabel = loading ? 'Проверяем…' : (busy ? pendingLabel : actionLabel)
  const settingsDisabled = active || busy
  const showCommandError = commandError && !loading && active !== commandError.expectedActive

  return (
    <details className={styles.block} name={group} open={initiallyOpen} onToggle={toggle}>
      <summary className={styles.heading}>
        <span>{target.title}</span>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <form className={styles.form} aria-label={target.title} onSubmit={submit} aria-busy={busy || loading}>
        <fieldset className={styles.choices} disabled={settingsDisabled}>
          <legend>Тип сбоя</legend>
          {actions.map(option => (
            <RadioCard key={option.value} name={radioGroup} value={option.value} checked={action === option.value}
              title={option.title} subtitle={option.subtitle} onChange={() => setAction(option.value)} />
          ))}
        </fieldset>
        <div className={styles.actions}>
          <Field label="Число попыток" className={styles.count}>
            <input type="number" min="1" max="2147483647" step="1" required value={count} disabled={settingsDisabled}
              onChange={event => setCount(event.target.value)} />
          </Field>
          {statusError
            ? <Button variant="secondary" onClick={retry}>Повторить</Button>
            : <Button type="submit" variant={active ? 'outline' : 'primary'} disabled={busy || loading}>
              {buttonLabel}
            </Button>}
        </div>
        {statusError
          ? <Notice tone="danger" title="Не удалось проверить симуляцию" role="alert" />
          : showCommandError && (
            <Notice tone="danger" title={commandError.title} role="alert">{commandError.detail}</Notice>
          )}
      </form>
    </details>
  )
}

export function SimulationPanel({ open, onClose, tripType, orderError, retryOrder }) {
  const group = useId()

  if (!open) return null

  const flights = tripType === ROUND_TRIP ? [outbound, inbound] : tripType ? [outbound] : []
  const targets = [...flights, ...providers]

  return (
    <Dialog title="Симуляция сбоев" size="small" onClose={onClose}>
      {!tripType && (orderError
        ? <LoadError title="Не удалось загрузить рейсы заказа" onRetry={retryOrder} />
        : <Loading>Определяем тип поездки…</Loading>)}
      {targets.map(target => (
        <SimulationBlock key={target.direction ?? target.provider} target={target} group={group}
          initiallyOpen={target === outbound} />
      ))}
    </Dialog>
  )
}

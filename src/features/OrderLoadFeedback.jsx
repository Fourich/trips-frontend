import { LoadError, Loading, Notice } from '../ui/Feedback'
import { isConnectionError } from './orderStatus'

export function OrderLoadFeedback({ order, error, onRetry }) {
  if (isConnectionError(error)) {
    return (
      <Notice tone="warning" title="Восстанавливаем связь" role="status">
        {order ? 'Показываем последнее состояние заказа. Оно обновится автоматически.'
          : 'Загрузим заказ, когда сервис ответит.'}
      </Notice>
    )
  }
  if (error?.status === 404) return <LoadError title="Заказ не найден" onRetry={onRetry} />
  if (error) return <LoadError title={order ? 'Не удалось обновить заказ' : 'Не удалось загрузить заказ'} onRetry={onRetry} />
  return order ? null : <Loading>Загружаем заказ…</Loading>
}

const orderStatuses = {
  IN_PROGRESS: ['info', 'Оформляем поездку', 'Запрос получен. Ждём подтверждения бронирований.'],
  COMPLETED: ['success', 'Поездка подтверждена', 'Забронированные услуги указаны в составе заказа.'],
  COMPENSATING: ['info', 'Отменяем брони', 'Проверяем отмену у поставщиков.'],
  COMPENSATION_FAILED: ['danger', 'Требуется проверка', 'Подтверждение отмены получено не по всем бронированиям.'],
  FAILED: ['danger', 'Не удалось оформить поездку', 'Состояние услуг указано в составе заказа.'],
  CANCELLED: ['neutral', 'Поездка отменена', 'Бронирования по заказу больше не действуют.'],
}

const hotelPhases = {
  BOOKING_NEW_HOTEL: 'Ждём подтверждения нового отеля.',
  BOOKING_NEW_TRANSFER: 'Подтверждаем трансфер к новому отелю.',
  CANCELLING_NEW_TRANSFER: 'Отменяем трансфер к новому отелю.',
  CANCELLING_NEW_HOTEL: 'Отменяем бронь нового отеля.',
  CANCELLING_OLD_TRANSFER: 'Отменяем трансфер к прежнему отелю.',
  CANCELLING_OLD_HOTEL: 'Отменяем бронь прежнего отеля.',
}

const isTimeout = reason => /timed out|timeout/i.test(reason ?? '')

export function getOrderNotice(order) {
  const change = order.hotelChange
  if (change?.status === 'NEEDS_REVIEW') {
    return ['danger', 'Требуется проверка', 'Проверим брони, связанные со сменой отеля. Сохраните номер заказа.']
  }
  if (order.status === 'WAITING_FOR_FLIGHT') {
    if (order.flights?.filter(flight => flight.status === 'FAILED').length > 1) {
      return ['warning', 'Нужны другие рейсы', 'Оба рейса не подтверждены. Замените их в любом порядке или отмените поездку.']
    }
    const reason = isTimeout(order.failureReason) ? 'Авиакомпания не ответила вовремя.' : 'Авиакомпания не подтвердила рейс.'
    return ['warning', 'Нужен другой рейс', reason + ' Выберите другой рейс или отмените поездку.']
  }
  if (order.status === 'WAITING_FOR_HOTEL') {
    const reason = isTimeout(order.failureReason) ? 'Отель не ответил вовремя.' : 'Отель не подтвердил бронь на эти даты.'
    return ['warning', 'Нужен другой отель', reason + ' Выберите другой отель или продолжите без проживания.']
  }
  if (order.insurance?.status === 'FAILED') {
    if (order.status === 'COMPENSATING') {
      return ['info', 'Отменяем брони', 'Страховку оформить не удалось. Отменяем подтверждённые брони.']
    }
    if (order.status === 'FAILED') {
      return ['danger', 'Не удалось оформить поездку', 'Страховку оформить не удалось. Подтверждённые брони отменены.']
    }
  }
  if (order.status === 'COMPLETED') {
    if (change?.status === 'IN_PROGRESS') {
      return ['info', change.hotelId ? 'Меняем отель' : 'Отменяем отель',
        hotelPhases[change.phase] ?? 'Обновляем состав заказа.']
    }
    if (change?.status === 'FAILED') {
      const reason = /transfer/i.test(change.failureReason ?? '')
        ? 'Не удалось оформить трансфер к новому отелю.'
        : 'Новый отель не подтвердил бронь.'
      const outcome = order.hotel ? 'Прежняя бронь сохранена.' : 'Заказ пока остаётся без отеля.'
      return ['warning', 'Не удалось изменить отель', reason + ' ' + outcome]
    }
    if (change?.status === 'SUCCEEDED') {
      return ['success', order.hotel ? 'Отель изменён' : 'Поездка без отеля', 'Состав заказа обновлён.']
    }
    if (order.transfer?.status === 'FAILED') {
      return ['warning', 'Поездка без трансфера', 'Трансфер до отеля не подтвердился. Остальные брони действуют.']
    }
  }
  return orderStatuses[order.status] ?? ['neutral', 'Состояние заказа']
}

export function isConnectionError(error) {
  return Boolean(error && (!error.status || error.status === 429 || error.status >= 500))
}

export function shouldPollOrder(order, error) {
  if (error) return isConnectionError(error)
  return Boolean(order && (
    order.status === 'IN_PROGRESS' || order.status === 'COMPENSATING'
    || order.hotelChange?.status === 'IN_PROGRESS'
  ))
}

export function newestOrderSnapshot(id, first, second) {
  if (first?.id !== id) return second?.id === id ? second : null
  if (second?.id !== id) return first
  return Date.parse(first.updatedAt) > Date.parse(second.updatedAt) ? first : second
}

export function includedPrice(item) {
  return item?.status === 'SUCCESS' || item?.status === 'PENDING' ? item.price : null
}

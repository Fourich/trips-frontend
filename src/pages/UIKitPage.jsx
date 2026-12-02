import { useState } from 'react'
import { Breadcrumbs } from '../ui/Breadcrumbs'
import { Button } from '../ui/Button'
import { ComboboxField } from '../ui/ComboboxField'
import { Check } from '../ui/Fields'
import { RadioCard } from '../ui/RadioCard'
import { SelectMenu } from '../ui/SelectMenu'
import { DatePicker } from '../ui/DatePicker'
import { GuestStepper } from '../ui/GuestStepper'
import { Badge, LoadError, Loading, Notice } from '../ui/Feedback'
import { Dialog } from '../ui/Dialog'
import { FilterPanel, FilterField } from '../ui/FilterPanel'
import { cityOptions, createDraft } from '../features/draft'
import styles from './UIKitPage.module.css'

export function UIKitPage() {
  const [showDialog, setShowDialog] = useState(false)
  const [dates, setDates] = useState(() => {
    const draft = createDraft()
    return { start: draft.departureDate, end: draft.returnDate, single: false }
  })
  const [guests, setGuests] = useState(1)
  const [city, setCity] = useState('OMS')
  const [rating, setRating] = useState('')
  const [period, setPeriod] = useState('morning')
  const [example, setExample] = useState('first')
  return (
    <div className={styles.page}>
      <h1>Компоненты Т-Путешествий</h1>
      <section>
        <h2>Кнопки</h2>
        <div className={styles.row}>
          <Button onClick={() => setShowDialog(true)}>Подтвердить</Button>
          <Button variant="secondary" onClick={() => setShowDialog(true)}>Выбрать</Button>
          <Button variant="outline" onClick={() => setShowDialog(true)}>К заказу</Button>
          <Button variant="text" onClick={() => setShowDialog(true)}>Изменить</Button>
          <Button variant="danger" onClick={() => setShowDialog(true)}>Отменить</Button>
          <Button disabled>Сохраняем…</Button>
        </div>
      </section>
      <section>
        <h2>Поля и фильтры</h2>
        <div className={styles.row}>
          <ComboboxField label="Откуда" value={city} options={cityOptions} onChange={setCity} emptyMessage="Города не найдены" />
          <DatePicker label="Когда" {...dates} allowOneWay onChange={setDates} />
          <GuestStepper value={guests} onChange={setGuests} />
          <Check>Страховка</Check>
          <SelectMenu label="Время вылета" value={period} onChange={setPeriod}
            options={[{ value: 'morning', label: 'Утром' }, { value: 'evening', label: 'Вечером' }]} />
          <FilterPanel count={rating ? 1 : 0} onReset={() => setRating('')}>
            <FilterField label="Рейтинг">
              <select value={rating} onChange={event => setRating(event.target.value)}>
                <option value="">Любой</option><option value="9">От 9</option>
              </select>
            </FilterField>
          </FilterPanel>
        </div>
        <div className={styles.row} role="group" aria-label="Радиокарточки">
          <RadioCard name="ui-kit-radio" value="first" title="Первый вариант" subtitle="Описание первого варианта"
            checked={example === 'first'} onChange={() => setExample('first')} />
          <RadioCard name="ui-kit-radio" value="second" title="Второй вариант" subtitle="Описание второго варианта"
            checked={example === 'second'} onChange={() => setExample('second')} />
        </div>
      </section>
      <section>
        <h2>Навигация</h2>
        <Breadcrumbs current="flight" available={{ home: '/' }} />
      </section>
      <section>
        <h2>Статусы</h2>
        <div className={styles.row}>
          <Badge tone="info">Ждём подтверждения</Badge><Badge tone="success">Подтверждён</Badge>
          <Badge tone="warning">Нужен другой отель</Badge><Badge tone="danger">Требуется проверка</Badge>
          <Badge>Отменён</Badge>
        </div>
        <div className={styles.samples}>
          <Notice title="Оформляем поездку">Запрос получен. Ждём ответа поставщиков.</Notice>
          <Notice tone="success" title="Поездка подтверждена" />
          <Notice tone="warning" title="Нужен другой отель">Выберите отель из доступных вариантов.</Notice>
          <LoadError title="Не удалось загрузить рейсы" onRetry={() => setShowDialog(true)} />
          <Loading>Ищем рейсы…</Loading>
        </div>
      </section>
      {showDialog && <Dialog title="Подтвердить выбор" size="small" onClose={() => setShowDialog(false)}>
        <Button onClick={() => setShowDialog(false)}>Подтвердить</Button>
      </Dialog>}
    </div>
  )
}

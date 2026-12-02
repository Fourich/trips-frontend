import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Field } from './Fields'
import { nextOption, OptionList, optionId } from './OptionList'
import styles from './Fields.module.css'

function normalized(text) {
  return text.toLocaleLowerCase('ru-RU').replaceAll('ё', 'е').trim()
}

export function ComboboxField({ label, value, options, onChange, emptyMessage }) {
  const anchor = useRef(null)
  const input = useRef(null)
  const listId = useId()
  const [query, setQuery] = useState(null)
  const [open, setOpen] = useState(false)
  const [highlighted, setHighlighted] = useState(-1)
  const selected = options.find(option => option.value === value)
  const search = normalized(query ?? '')
  const matches = search ? options.filter(option => normalized(option.label).includes(search)
    || normalized(option.detail ?? '').includes(search)) : options
  const active = matches[highlighted]

  useEffect(() => {
    setQuery(null)
  }, [value])

  useLayoutEffect(() => {
    input.current.setCustomValidity(query === null ? '' : 'Выберите город из списка.')
  }, [query])

  function choose(option) {
    if (!option) return
    input.current.setCustomValidity('')
    setQuery(null)
    setOpen(false)
    setHighlighted(-1)
    if (option.value !== value) onChange(option.value)
  }

  function close() {
    setOpen(false)
    setHighlighted(-1)
    if (query === null) return
    const exact = matches.find(option => normalized(option.label) === search
      || (option.detail && normalized(option.detail) === search))
    choose(exact)
  }

  function handleKey(event) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      setHighlighted(index => nextOption(index, matches.length, event.key === 'ArrowDown' ? 1 : -1))
    } else if (event.key === 'Escape' && open) {
      event.preventDefault()
      setQuery(null)
      setHighlighted(-1)
      setOpen(false)
    } else if (event.key === 'Enter' && open) {
      event.preventDefault()
      choose(active ?? (query === null ? selected : matches[0]))
    }
  }

  return (
    <div ref={anchor}>
      <Field label={label} suffix={query === null ? selected?.detail : undefined}>
        <input ref={input} className={styles.input} role="combobox" aria-autocomplete="list" aria-expanded={open}
          aria-controls={open ? listId : undefined} aria-activedescendant={open && active ? optionId(listId, highlighted) : undefined}
          aria-invalid={query !== null && !open ? true : undefined}
          type="text" autoComplete="off" spellCheck={false} required
          value={query ?? selected?.label ?? ''}
          onFocus={event => {
            setOpen(true)
            if (query === null) event.currentTarget.select()
          }}
          onClick={() => setOpen(true)}
          onBlur={close}
          onChange={event => {
            setQuery(event.target.value)
            setHighlighted(-1)
            setOpen(true)
          }}
          onKeyDown={handleKey} />
      </Field>
      {open && <OptionList id={listId} label={label} options={matches} value={value}
        activeIndex={highlighted} onSelect={choose} anchor={anchor} matchWidth emptyMessage={emptyMessage} />}
    </div>
  )
}

import { useId, useRef, useState } from 'react'
import { nextOption, OptionList, optionId } from './OptionList'
import styles from './SelectMenu.module.css'

export function SelectMenu({ label, value, options, onChange }) {
  const trigger = useRef(null)
  const listId = useId()
  const selectedIndex = Math.max(0, options.findIndex(option => option.value === value))
  const selected = options[selectedIndex]
  const [open, setOpen] = useState(false)
  const [highlighted, setHighlighted] = useState(-1)

  function show(index = -1) {
    trigger.current.focus({ preventScroll: true })
    setOpen(true)
    setHighlighted(index)
  }

  function choose(option) {
    setOpen(false)
    if (option.value !== selected.value) onChange(option.value)
  }

  function handleKey(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const direction = event.key === 'ArrowDown' ? 1 : -1
      if (open) setHighlighted(index => nextOption(index < 0 ? selectedIndex : index, options.length, direction))
      else show(selectedIndex)
    } else if (open) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        choose(options[highlighted] ?? selected)
      } else if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault()
        setHighlighted(event.key === 'Home' ? 0 : options.length - 1)
      }
    }
  }

  return (
    <>
      <button ref={trigger} className={styles.trigger} type="button" role="combobox" aria-label={label}
        aria-expanded={open} aria-controls={open ? listId : undefined}
        aria-activedescendant={open && highlighted >= 0 ? optionId(listId, highlighted) : undefined}
        onBlur={() => setOpen(false)} onClick={() => open ? setOpen(false) : show()} onKeyDown={handleKey}>
        <span>{selected.label}</span>
        <img src="/icons/chevron.svg" alt="" width="10" height="6" />
      </button>
      {open && <OptionList id={listId} label={label} options={options} value={selected.value}
        activeIndex={highlighted} onSelect={choose} anchor={trigger} align="end" />}
    </>
  )
}

import { useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Check } from 'lucide-react'
import styles from './OptionList.module.css'

const menuWidth = 164
const menuGap = 8

export function optionId(listId, index) {
  return listId + '-' + index
}

export function nextOption(index, count, direction) {
  if (!count) return -1
  if (index < 0) return direction > 0 ? 0 : count - 1
  return (index + direction + count) % count
}

export function OptionList({ id, label, options, value, activeIndex, anchor, onSelect, align = 'start', matchWidth, emptyMessage }) {
  const panel = useRef(null)

  useLayoutEffect(() => {
    const element = panel.current
    const viewport = window.visualViewport

    function position() {
      const bounds = anchor.current.getBoundingClientRect()
      const left = (viewport?.offsetLeft ?? 0) + menuGap
      const top = (viewport?.offsetTop ?? 0) + menuGap
      const right = left + (viewport?.width ?? document.documentElement.clientWidth) - menuGap * 2
      const bottom = top + (viewport?.height ?? window.innerHeight) - menuGap * 2
      const below = bottom - bounds.bottom - menuGap
      const above = bounds.top - top - menuGap
      const availableWidth = right - left
      const preferredWidth = matchWidth ? Math.max(menuWidth, bounds.width) : menuWidth

      element.style.maxWidth = availableWidth + 'px'
      element.style.minWidth = Math.min(availableWidth, preferredWidth) + 'px'
      const aboveAnchor = element.scrollHeight > below && above > below
      element.style.maxHeight = Math.max(0, aboveAnchor ? above : below) + 'px'
      const x = align === 'end' ? bounds.right - element.offsetWidth : bounds.left
      element.style.left = Math.max(left, Math.min(x, right - element.offsetWidth)) + 'px'
      element.style.top = (aboveAnchor ? bounds.top - menuGap - element.offsetHeight : bounds.bottom + menuGap) + 'px'
      element.style.visibility = bounds.bottom < top || bounds.top > bottom ? 'hidden' : 'visible'
    }

    position()
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    viewport?.addEventListener('resize', position)
    viewport?.addEventListener('scroll', position)
    return () => {
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
      viewport?.removeEventListener('resize', position)
      viewport?.removeEventListener('scroll', position)
    }
  }, [align, anchor, matchWidth, options, value])

  useLayoutEffect(() => {
    panel.current.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  return createPortal(
    <div className={styles.panel} ref={panel}>
      <ul role="listbox" aria-label={label} id={id} className={styles.options}>
        {options.map((option, index) => (
          <li key={option.value} id={optionId(id, index)} className={styles.option} role="option"
            aria-selected={value === option.value} data-active={index === activeIndex}
            onMouseDown={event => event.preventDefault()} onClick={() => onSelect(option)}>
            <span className={styles.label}>{option.label}</span>
            {option.detail && <small className={styles.detail}>{option.detail}</small>}
            {(option.detail || value === option.value) && (
              <span className={styles.marker} aria-hidden="true">
                {value === option.value && <Check size={16} strokeWidth={3.5} />}
              </span>
            )}
          </li>
        ))}
      </ul>
      {options.length === 0 && <div className={styles.empty} role="status">{emptyMessage}</div>}
    </div>,
    anchor.current?.closest('dialog[open]') ?? document.body,
  )
}

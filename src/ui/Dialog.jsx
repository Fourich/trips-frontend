import { useEffect, useId, useRef } from 'react'
import { Button } from './Button'
import styles from './Dialog.module.css'

export function Dialog({ title, onClose, children, size = 'medium' }) {
  const headingId = useId()
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog + ' ' + styles[size]}
      aria-labelledby={headingId}
      onCancel={event => { event.preventDefault(); onClose() }}
      onClick={event => {
        if (event.target !== event.currentTarget) return
        const rect = event.currentTarget.getBoundingClientRect()
        if (event.clientX < rect.left || event.clientX > rect.right
          || event.clientY < rect.top || event.clientY > rect.bottom) onClose()
      }}
    >
      <header className={styles.header}>
        <h2 id={headingId}>{title}</h2>
        <Button variant="text" size="small" onClick={onClose}>Закрыть</Button>
      </header>
      {children}
    </dialog>
  )
}

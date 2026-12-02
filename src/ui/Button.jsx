import { Link } from 'react-router-dom'
import styles from './Button.module.css'

function classes(variant, size, className) {
  return [styles.button, styles[variant], styles[size], className].filter(Boolean).join(' ')
}

export function Button({ variant = 'primary', size = 'medium', className, type = 'button', ...props }) {
  return <button type={type} className={classes(variant, size, className)} {...props} />
}

export function ButtonLink({ variant = 'primary', size = 'medium', className, ...props }) {
  return <Link className={classes(variant, size, className)} {...props} />
}

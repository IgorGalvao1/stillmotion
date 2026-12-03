import type { KeyboardEvent } from 'react'

export function containTab(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== 'Tab') return
  const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not([disabled])')
  const first = buttons[0], last = buttons[buttons.length - 1]
  if (!first) return
  if (event.shiftKey && (document.activeElement === first || document.activeElement === event.currentTarget)) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

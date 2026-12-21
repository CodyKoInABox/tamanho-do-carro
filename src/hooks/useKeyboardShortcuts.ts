import { useEffect, useEffectEvent } from 'react'

export interface KeyboardShortcutHandlers {
  onViewSide: () => void
  onViewFront: () => void
  onViewRear: () => void
  onViewTop: () => void
  onSwap: () => void
  onToggleOverlay: () => void
  onRandom: () => void
  onOpenCarA: () => void
  onOpenCarB: () => void
  onToggleHelp: () => void
  onCloseHelp: () => void
}

export interface UseKeyboardShortcutsOptions {
  /** When false, the listener stays idle. */
  enabled?: boolean
  /** Shortcuts help modal visibility. */
  helpOpen: boolean
  /**
   * True when another modal (picker, calibration, etc.) is open.
   * All shortcuts are ignored except Escape / `?` while the help modal is open.
   */
  otherModalOpen?: boolean
  handlers: KeyboardShortcutHandlers
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false

  const el =
    target instanceof HTMLElement
      ? target
      : target.closest('input, textarea, select, [contenteditable]')
  if (!el) return false

  if (el instanceof HTMLInputElement) {
    // Ignore typing surfaces; allow buttons/checkboxes/radios through.
    const type = (el.type || 'text').toLowerCase()
    if (
      type === 'button' ||
      type === 'submit' ||
      type === 'reset' ||
      type === 'checkbox' ||
      type === 'radio' ||
      type === 'file' ||
      type === 'range' ||
      type === 'color' ||
      type === 'hidden'
    ) {
      return false
    }
    return true
  }
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
    return true
  }
  if (el instanceof HTMLElement && el.isContentEditable) return true
  if (el.closest('[contenteditable=""], [contenteditable="true"]')) return true
  return false
}

/**
 * Global comparison keyboard shortcuts. Ignores events from form fields and
 * when Ctrl/Cmd/Alt are held. While any modal is open, shortcuts are blocked
 * except Escape (and `?`) to close the help overlay.
 */
export function useKeyboardShortcuts({
  enabled = true,
  helpOpen,
  otherModalOpen = false,
  handlers,
}: UseKeyboardShortcutsOptions): void {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (isEditableTarget(event.target)) return

    const key = event.key

    if (helpOpen || otherModalOpen) {
      if (helpOpen && (key === 'Escape' || key === 'Esc')) {
        event.preventDefault()
        handlers.onCloseHelp()
        return
      }
      // Allow `?` to toggle the help modal closed even while it is open.
      if (helpOpen && key === '?') {
        event.preventDefault()
        handlers.onToggleHelp()
      }
      return
    }

    switch (key) {
      case '1':
        event.preventDefault()
        handlers.onViewSide()
        break
      case '2':
        event.preventDefault()
        handlers.onViewFront()
        break
      case '3':
        event.preventDefault()
        handlers.onViewRear()
        break
      case '4':
        event.preventDefault()
        handlers.onViewTop()
        break
      case 's':
      case 'S':
        event.preventDefault()
        handlers.onSwap()
        break
      case 'o':
      case 'O':
        event.preventDefault()
        handlers.onToggleOverlay()
        break
      case 'r':
      case 'R':
        event.preventDefault()
        handlers.onRandom()
        break
      case 'a':
      case 'A':
        event.preventDefault()
        handlers.onOpenCarA()
        break
      case 'b':
      case 'B':
        event.preventDefault()
        handlers.onOpenCarB()
        break
      case '?':
        event.preventDefault()
        handlers.onToggleHelp()
        break
      default:
        break
    }
  })

  useEffect(() => {
    if (!enabled) return
    const listener = (event: KeyboardEvent) => onKeyDown(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [enabled])
}

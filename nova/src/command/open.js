export const OPEN_EVENT = 'nova:command-palette'

/** Lets any button open the palette without sharing state with it. */
export const openCommandPalette = () => window.dispatchEvent(new Event(OPEN_EVENT))

const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
export const shortcutLabel = () => (isMac() ? '⌘K' : 'Ctrl K')

import '@fontsource-variable/roboto-flex/wght.css'

/** Material 3 Expressive reference typeface (Roboto Flex), bundled so it never depends on the network. */
const FLEX = "'Roboto Flex Variable', 'Roboto Flex', Roboto, system-ui, 'Segoe UI', sans-serif"
/** Native UI font of the OS (Segoe UI Variable on Windows 11). */
const SYSTEM = "system-ui, 'Segoe UI Variable Text', 'Segoe UI', -apple-system, Roboto, sans-serif"

export const fontStack = (system: boolean) => (system ? SYSTEM : FLEX)

import { createStore } from './store'

/** Layout state that should survive restarts: editor side panel and settings navigation. */
export const uiStore = createStore<{ panel: boolean; nav: boolean }>('ms2.ui', { panel: true, nav: true })

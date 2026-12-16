import { t } from './i18n';
import { useSettings } from '../store/settings';

/** Which command line "Open in PowerShell" starts: Auto = PowerShell 7 when installed, otherwise Windows PowerShell. */
export const SHELL_APPS = ['auto', 'pwsh', 'winps', 'terminal', 'cmd'] as const;
export type ShellApp = (typeof SHELL_APPS)[number];
const TOOL: Record<ShellApp, string> = { auto: 'powershell', pwsh: 'pwsh', winps: 'winps', terminal: 'terminal', cmd: 'cmd' };
export const shellTool = () => TOOL[useSettings.getState().shellApp] ?? 'powershell';
/** text of the menu item: it names the command line that will open */
export const shellLabel = () => { const s = useSettings.getState().shellApp; return s === 'terminal' ? t('cmd.openTerminal') : s === 'cmd' ? t('cmd.openCmd') : t('cmd.openPowerShell'); };

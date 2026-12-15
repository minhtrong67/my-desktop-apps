import { memo } from 'react';
import { useSettings } from '../store/settings';
import { pk } from '../lib/paths';
import { UI_ICONS } from '../lib/uiIcons.generated';
import { onColor, validHexColor, type FolderDesign } from '../lib/folderDesign';

const FOLDER = UI_ICONS.Folder[1]; // Material Symbols "folder", filled

/** Folder icon: the Material Symbols folder in the Material You primary colour (or the colour chosen for that folder), optionally with a
 *  Material Symbol on its front. Drawn inline, so it follows the colour scheme and light / dark mode at once. */
export const FolderIcon = memo(function FolderIcon({ path, size = 20, design, className = '' }: { path?: string; size?: number; design?: FolderDesign; className?: string }) {
  const styles = useSettings((s) => s.folderStyles);
  const d = design ?? (path ? styles[pk(path)] : undefined);
  const custom = d?.color && validHexColor(d.color) ? d.color : undefined;
  const ink = custom ? onColor(custom) : 'var(--on-primary)';
  const v = d?.vec; const glyph = v && size >= 16;
  const gs = size < 32 ? 400 : 340;
  return (
    <svg viewBox="0 -960 960 960" width={size} height={size} aria-hidden focusable="false" className={`inline-block flex-none ${className}`} style={{ color: custom ?? 'var(--primary)' }}>
      <path d={FOLDER} fill="currentColor" />
      {glyph && <svg x={480 - gs / 2} y={-410 - gs / 2} width={gs} height={gs} viewBox={`0 ${v.o ?? 0} ${v.w} ${v.h}`}><path d={v.p} fill={ink} /></svg>}
    </svg>
  );
});

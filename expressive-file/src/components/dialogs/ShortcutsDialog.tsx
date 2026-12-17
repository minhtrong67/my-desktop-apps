import { closeModal, useUI } from '../../store/ui';
import { useSettings } from '../../store/settings';
import { useT } from '../../lib/i18n';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Buttons';
import { Check } from '../../lib/icons';

type Row = [en: string, vi: string, keys: string];
export const GROUPS: { en: string; vi: string; rows: Row[] }[] = [
  { en: 'Navigate', vi: 'Điều hướng', rows: [
    ['Back / forward / up', 'Lùi / tiến / lên', 'Alt+← / → / ↑'], ['Home page', 'Trang chủ', 'Alt+Home'], ['Address bar', 'Thanh địa chỉ', 'Ctrl+L'],
    ['Refresh', 'Làm mới', 'F5 / Ctrl+R'], ['Command palette', 'Bảng lệnh', 'Ctrl+K'], ['Search in this folder', 'Tìm trong thư mục này', 'Ctrl+F'], ['Advanced search', 'Tìm nâng cao', 'Ctrl+Shift+F'] ] },
  { en: 'Tabs and windows', vi: 'Thẻ và cửa sổ', rows: [
    ['New tab', 'Thẻ mới', 'Ctrl+T'], ['Close tab', 'Đóng thẻ', 'Ctrl+W'], ['Next / previous tab', 'Thẻ kế / thẻ trước', 'Ctrl+Tab / Ctrl+Shift+Tab'], ['New window', 'Cửa sổ mới', 'Ctrl+N'],
    ['Dual pane', 'Hai ngăn', 'F9'], ['Sidebar', 'Thanh bên', 'Ctrl+B'], ['Details pane', 'Ngăn chi tiết', 'Alt+P'], ['Settings', 'Cài đặt', 'Ctrl+,'], ['Drop Dock', 'Drop Dock', 'Ctrl+Shift+D'] ] },
  { en: 'Files', vi: 'Tệp', rows: [
    ['Open', 'Mở', 'Enter'], ['Go back', 'Quay lại', 'Backspace'], ['Quick look', 'Xem nhanh', 'Space'], ['Rename', 'Đổi tên', 'F2'], ['New folder', 'Thư mục mới', 'Ctrl+Shift+N'],
    ['Cut / copy / paste', 'Cắt / sao chép / dán', 'Ctrl+X / C / V'], ['Undo', 'Hoàn tác', 'Ctrl+Z'], ['Delete (Recycle Bin)', 'Xoá (vào Thùng rác)', 'Delete'], ['Delete permanently', 'Xoá vĩnh viễn', 'Shift+Delete'],
    ['Copy path', 'Sao chép đường dẫn', 'Ctrl+Shift+C'], ['Properties', 'Thuộc tính', 'Alt+Enter'], ['Open terminal here', 'Mở terminal tại đây', 'Ctrl+Alt+T'] ] },
  { en: 'Select and view', vi: 'Chọn và xem', rows: [
    ['Select all', 'Chọn tất cả', 'Ctrl+A'], ['Extend selection', 'Mở rộng vùng chọn', 'Shift+↑ / ↓'], ['First / last item', 'Mục đầu / cuối', 'Home / End'], ['Jump to a name', 'Nhảy tới tên', 'Type its first letters'],
    ['Details view', 'Kiểu chi tiết', 'Ctrl+1'], ['Icon view', 'Kiểu biểu tượng', 'Ctrl+2'], ['Move 10 items', 'Di chuyển 10 mục', 'Page Up / Page Down'], ['Clear selection or search', 'Bỏ chọn hoặc xoá tìm kiếm', 'Esc'] ] },
  { en: 'Picture and video viewer', vi: 'Trình xem ảnh và video', rows: [
    ['Close the viewer', 'Đóng trình xem', 'Esc'], ['Previous / next item', 'Mục trước / sau', 'Page Up / Page Down'], ['Previous / next picture', 'Ảnh trước / sau', '← / →'], ['Zoom', 'Phóng to / thu nhỏ', 'Mouse wheel'],
    ['Play / pause', 'Phát / tạm dừng', 'Space / K'], ['Seek 5 seconds', 'Tua 5 giây', '← / →'], ['Volume', 'Âm lượng', '↑ / ↓'], ['Mute', 'Tắt tiếng', 'M'], ['Full screen', 'Toàn màn hình', 'F'], ['Loop', 'Lặp lại', 'L'] ] },
];

/** every shortcut, grouped; used by the Shortcuts window and the Shortcuts page of Settings */
export function ShortcutList({ vi, cols = true }: { vi: boolean; cols?: boolean }) {
  return (
    <div className={`grid gap-x-8 gap-y-5 ${cols ? 'sm:grid-cols-2' : ''}`}>
      {GROUPS.map((g) => (
        <section key={g.en} data-sec>
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-on-surface-variant uppercase">{vi ? g.vi : g.en}</h3>
          <ul className="divide-y divide-outline-variant rounded-2xl bg-surface">
            {g.rows.map(([en, v, keys]) => (
              <li key={en} data-setting className="flex items-center justify-between gap-3 px-4 py-2.5"><span className="min-w-0">{vi ? v : en}</span>
                <span className="flex flex-none flex-wrap justify-end gap-1">{keys.split(' / ').map((k) => <kbd key={k} className="rounded-md bg-on-surface/8 px-2 py-0.5 text-xs whitespace-nowrap">{k}</kbd>)}</span></li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** the list of every keyboard shortcut of the app */
export function ShortcutsDialog() {
  const t = useT(); const open = !!useUI((s) => s.modals.shortcuts); const vi = useSettings((s) => s.lang) === 'vi';
  return (
    <Modal open={open} onClose={() => closeModal('shortcuts')} title={t('kb.title')} width={760} footer={<Button tone="filled" icon={Check} label={t('common.close')} onClick={() => closeModal('shortcuts')} data-autofocus />}>
      <div className="max-h-[min(34rem,calc(100vh-13rem))] overflow-y-auto px-6 pb-4"><ShortcutList vi={vi} /></div>
    </Modal>
  );
}

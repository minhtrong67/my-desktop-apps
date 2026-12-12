/** English + Vietnamese UI strings. Vietnamese must define every English key (checked by TypeScript). */
export const en = {
  // window / chrome
  minimize: 'Minimize', maximize: 'Maximize', restore: 'Restore', close: 'Close', ready: 'Ready',
  // toolbar
  open: 'Open image', paste: 'Paste', capture: 'Capture', captureMore: 'More capture options', capFull: 'Full screen', capRegion: 'Select region', capRegionHint: 'then crop',
  crop: 'Crop', undo: 'Undo', redo: 'Redo', copy: 'Copy', save: 'Save', saveMore: 'More save options', savePng: 'Save as PNG', saveJpg: 'Save as JPEG', saveWebp: 'Save as WebP', saveAs: 'Save as…',
  compare: 'Compare', compareHint: 'Show original', settings: 'Settings', about: 'About', options: 'Options', shortcuts: 'Keyboard shortcuts',
  // empty / drop
  emptyT: 'Make your screenshots look great', emptyH: 'Capture, paste, drop or open an image to start.', sample: 'Try a sample image',
  tipDrop: 'or drop files here', dropHere: 'Drop images here', recent: 'Recent files',
  // zoom / status
  zoom: 'Zoom', pan: 'Pan', zoomIn: 'Zoom in', zoomOut: 'Zoom out', zoomFit: 'Fit to window', zoomActual: 'Actual size (100%)', fitActual: 'Fit / 100%', original: 'Show original',
  // crop
  cropHint: 'Drag on the image to select the area to keep', apply: 'Apply', reset: 'Reset', cancel: 'Cancel',
  // panel tabs
  tabLooks: 'Styles', tabBg: 'Background', tabLayout: 'Layout', tabFrame: 'Frame', tabText: 'Text', tabAnnotate: 'Annotate', tabExport: 'Export',
  // looks
  resetStyle: 'Reset style', myStyles: 'My styles', noPresets: 'Save a style to reuse it in one click.', saveStyle: 'Save current style', styleName: 'Style name',
  deleteStyle: 'Delete style', deleteStyleMsg: 'Delete "{name}"? This cannot be undone.', delete: 'Delete',
  importExport: 'Import / export', copyAll: 'Copy all styles', import: 'Import', importFail: 'Not a valid style list', ioHint: 'Copy your styles to back them up, or paste a list to import.',
  // background
  bgGradient: 'Gradient', bgMesh: 'Mesh', bgSolid: 'Solid', bgImage: 'Image', bgNone: 'Transparent', angle: 'Angle', color: 'Color', color1: 'Color 1', color2: 'Color 2', color3: 'Color 3', use3: 'Use 3 colors',
  pickBg: 'Choose background image…', blur: 'Blur', autoBg: 'Auto colors from image', overlay: 'Texture', ovNone: 'None', ovDots: 'Dots', ovGrid: 'Grid', ovGrain: 'Grain', opacity: 'Opacity',
  // layout
  secLayout: 'Layout', pad: 'Padding', radius: 'Corner radius', ratio: 'Aspect ratio', auto: 'Auto', custom: 'Custom', width: 'Width (px)', height: 'Height (px)',
  shadow: 'Shadow', shBlur: 'Softness', shY: 'Vertical offset', border: 'Border', bdColor: 'Border color', tilt: 'Tilt', rotate: 'Rotate', skew: 'Skew',
  // frame
  fNone: 'None', fWin: 'Windows', fMac: 'macOS', fBrowser: 'Browser', fGlass: 'Glass', fPhone: 'Phone', fTablet: 'Tablet', fLaptop: 'Laptop', fLight: 'Light', fDark: 'Dark', fTitle: 'Frame title',
  // text
  secCap: 'Caption', capText: 'Text', capTop: 'Top', capBottom: 'Bottom', size: 'Size', secWm: 'Watermark', wmText: 'Text', wmLogo: 'Logo', pickLogo: 'Choose logo…', position: 'Position',
  posTL: 'Top left', posTR: 'Top right', posBL: 'Bottom left', posBR: 'Bottom right', posC: 'Center',
  // annotate
  toolSelect: 'Select', toolRect: 'Rectangle', toolEllipse: 'Ellipse', toolArrow: 'Arrow', toolLine: 'Line', toolText: 'Text', toolStep: 'Step number', toolHl: 'Highlight', toolBlur: 'Pixelate', toolSpot: 'Spotlight',
  annHint: 'Pick a tool, then drag on the image. Use Select to move or resize; Delete removes.', stroke: 'Stroke width', pixel: 'Pixel size', textBg: 'Text background', deleteSel: 'Delete selected', clearAnn: 'Clear all',
  // export
  secExp: 'Export', quality: 'Quality', scale: 'Export scale', outSize: 'Output size', socialPack: 'Social media sizes', socialHint: 'Export one design in several sizes at once.',
  exportSelected: 'Export {n} size(s)', packDone: 'Exported {n} image(s)', soc_og: 'Open Graph', soc_x: 'X / Twitter', soc_linkedin: 'LinkedIn', soc_igsq: 'Instagram', soc_igst: 'Story', soc_ph: 'Product Hunt', soc_yt: 'YouTube',
  batch: 'Batch export', batchOpen: 'Choose images…', batchHint: 'Apply the current style to many images at once.', batchEmpty: 'No images yet', addImages: 'Add images', startBatch: 'Start export',
  batchDone: 'Exported {n} image(s)', batchPartial: 'Exported {n} of {m} images', batchSaveTo: 'Saving to',
  // messages
  copied: 'Image copied', copyFail: 'Could not copy the image', savedTo: 'Saved to', saveFail: 'Could not save the image', pasteFail: 'Clipboard unavailable. Press Ctrl+V', noClipImage: 'No image in the clipboard',
  readFail: 'Could not read the image', notImage: 'Only PNG, JPG, WebP, GIF and BMP are supported', noImage: 'Open or paste an image first', limited: 'Scale reduced for this large image',
  captureFail: 'Could not capture the screen', captureDesktop: 'Capture works in the desktop app', hotkeyFail: 'Ctrl+Alt+S is already in use',
  // settings
  sTheme: 'Mode', system: 'System', light: 'Light', dark: 'Dark', sColor: 'Theme color', customColor: 'Custom color', sVariant: 'Color style', vTonal: 'Balanced', vVibrant: 'Vibrant',
  sContrast: 'Contrast', cStd: 'Standard', cMed: 'Medium', cHigh: 'High', fsSm: 'Small', fsMd: 'Medium', fsLg: 'Large', 
  sLang: 'Language', sWin: 'On startup', winRemember: 'Remember window size', winRememberD: 'Reopen at the last size', winMax: 'Open maximized', winMaxD: 'Always start maximized',
  sSave: 'Save location', savePath: 'Save folder', browse: 'Browse…', openFolder: 'Open folder', changeFolder: 'Change folder', saveCustomHint: 'Images are saved here. The folder is created if missing.', saveDefaultHint: 'Using the Downloads folder.', desktopOnly: 'Desktop app only', saveDefault: 'Downloads (default)', resetFolder: 'Use Downloads', askSave: 'Ask where to save',
  sCapture: 'Screen capture', hotkey: 'Global shortcut', hotkeyHint: 'Press Ctrl + Alt + S anywhere to capture', delay: 'Capture delay', noDelay: 'None',
  reduceMotion: 'Reduce animations', resetAll: 'Reset settings', resetAllMsg: 'Restore all settings to default? Saved styles are kept.', done: 'Done',
  author: 'Author', tagline: 'Turn plain screenshots into polished images.', license: 'License', 
  scrollTop: 'Scroll to top',
  c_red: 'Red', c_pink: 'Pink', c_purple: 'Purple', c_dpurple: 'Deep purple', c_indigo: 'Indigo', c_blue: 'Blue', c_lblue: 'Light blue', c_cyan: 'Cyan', c_teal: 'Teal', c_green: 'Green',
  c_lgreen: 'Light green', c_lime: 'Lime', c_yellow: 'Yellow', c_amber: 'Amber', c_orange: 'Orange', c_dorange: 'Deep orange', c_brown: 'Brown', c_grey: 'Blue grey',
  tabAppearance: 'Appearance', tabGeneral: 'General', tabSave: 'Save & capture', tabAbout: 'About', autoColor: 'Material You', autoColorHint: 'Follow the Windows accent color', currentColor: 'Current color', sysFont: 'System font', sysFontHint: 'Use the system font instead of Roboto Flex', reduceMotionHint: 'Fewer, shorter animations', loading: 'Loading…', busyCapture: 'Capturing…', busySave: 'Saving…', busyExport: 'Exporting…', busyOpen: 'Opening…', showFile: 'Show', builtWith: 'Built with', version: 'Version', langEn: 'English', langVi: 'Tiếng Việt', sTextSize: 'Text size', sOther: 'Accessibility', sLangT: 'Language',
  glass: 'Frosted glass', glassHint: 'Translucent blur on menus and dialogs', hidePanel: 'Hide panel', showPanel: 'Show panel', togglePanel: 'Show / hide panel', collapseNav: 'Collapse menu', expandNav: 'Expand menu',
} as const

export type K = keyof typeof en

const vi: Record<K, string> = {
  minimize: 'Thu nhỏ', maximize: 'Phóng to', restore: 'Khôi phục', close: 'Đóng', ready: 'Sẵn sàng',
  open: 'Mở ảnh', paste: 'Dán', capture: 'Chụp màn hình', captureMore: 'Thêm tùy chọn chụp', capFull: 'Toàn màn hình', capRegion: 'Chọn vùng', capRegionHint: 'rồi cắt',
  crop: 'Cắt', undo: 'Hoàn tác', redo: 'Làm lại', copy: 'Sao chép', save: 'Lưu', saveMore: 'Thêm tùy chọn lưu', savePng: 'Lưu dạng PNG', saveJpg: 'Lưu dạng JPEG', saveWebp: 'Lưu dạng WebP', saveAs: 'Lưu thành…',
  compare: 'So sánh', compareHint: 'Xem ảnh gốc', settings: 'Cài đặt', about: 'Giới thiệu', options: 'Tùy chọn', shortcuts: 'Phím tắt',
  emptyT: 'Làm đẹp ảnh chụp màn hình', emptyH: 'Chụp, dán, kéo thả hoặc mở ảnh để bắt đầu.', sample: 'Dùng thử với ảnh mẫu',
  tipDrop: 'hoặc kéo thả tệp vào đây', dropHere: 'Thả ảnh vào đây', recent: 'Tệp gần đây',
  zoom: 'Thu phóng', pan: 'Kéo ảnh', zoomIn: 'Phóng to', zoomOut: 'Thu nhỏ', zoomFit: 'Vừa khung nhìn', zoomActual: 'Kích thước thật (100%)', fitActual: 'Vừa khung / 100%', original: 'Xem ảnh gốc',
  cropHint: 'Kéo trên ảnh để chọn vùng cần giữ', apply: 'Áp dụng', reset: 'Đặt lại', cancel: 'Hủy',
  tabLooks: 'Kiểu có sẵn', tabBg: 'Nền', tabLayout: 'Bố cục', tabFrame: 'Khung', tabText: 'Chữ', tabAnnotate: 'Chú thích', tabExport: 'Xuất ảnh',
  resetStyle: 'Đặt lại kiểu', myStyles: 'Kiểu của tôi', noPresets: 'Lưu một kiểu để dùng lại chỉ với một cú nhấp.', saveStyle: 'Lưu kiểu hiện tại', styleName: 'Tên kiểu',
  deleteStyle: 'Xóa kiểu', deleteStyleMsg: 'Xóa "{name}"? Không thể hoàn tác.', delete: 'Xóa',
  importExport: 'Nhập / xuất', copyAll: 'Sao chép tất cả kiểu', import: 'Nhập', importFail: 'Danh sách kiểu không hợp lệ', ioHint: 'Sao chép các kiểu để sao lưu, hoặc dán danh sách để nhập.',
  bgGradient: 'Gradient', bgMesh: 'Lưới màu', bgSolid: 'Màu đặc', bgImage: 'Ảnh', bgNone: 'Trong suốt', angle: 'Góc', color: 'Màu', color1: 'Màu 1', color2: 'Màu 2', color3: 'Màu 3', use3: 'Dùng 3 màu',
  pickBg: 'Chọn ảnh nền…', blur: 'Làm mờ', autoBg: 'Tự lấy màu từ ảnh', overlay: 'Họa tiết', ovNone: 'Không', ovDots: 'Chấm', ovGrid: 'Lưới', ovGrain: 'Hạt', opacity: 'Độ đậm',
  secLayout: 'Bố cục', pad: 'Khoảng đệm', radius: 'Bo góc', ratio: 'Tỉ lệ khung', auto: 'Tự động', custom: 'Tùy chỉnh', width: 'Rộng (px)', height: 'Cao (px)',
  shadow: 'Đổ bóng', shBlur: 'Độ nhòe', shY: 'Lệch dọc', border: 'Viền', bdColor: 'Màu viền', tilt: 'Nghiêng', rotate: 'Xoay', skew: 'Vát',
  fNone: 'Không', fWin: 'Windows', fMac: 'macOS', fBrowser: 'Trình duyệt', fGlass: 'Kính', fPhone: 'Điện thoại', fTablet: 'Máy tính bảng', fLaptop: 'Laptop', fLight: 'Sáng', fDark: 'Tối', fTitle: 'Tiêu đề khung',
  secCap: 'Chú thích chữ', capText: 'Nội dung', capTop: 'Trên', capBottom: 'Dưới', size: 'Cỡ chữ', secWm: 'Watermark', wmText: 'Chữ', wmLogo: 'Logo', pickLogo: 'Chọn logo…', position: 'Vị trí',
  posTL: 'Trên trái', posTR: 'Trên phải', posBL: 'Dưới trái', posBR: 'Dưới phải', posC: 'Giữa',
  toolSelect: 'Chọn', toolRect: 'Hình chữ nhật', toolEllipse: 'Hình elip', toolArrow: 'Mũi tên', toolLine: 'Đường thẳng', toolText: 'Chữ', toolStep: 'Số thứ tự', toolHl: 'Tô sáng', toolBlur: 'Làm mờ ô vuông', toolSpot: 'Tiêu điểm',
  annHint: 'Chọn công cụ rồi kéo trên ảnh. Dùng Chọn để di chuyển hoặc đổi cỡ; Delete để xóa.', stroke: 'Độ dày nét', pixel: 'Cỡ điểm ảnh', textBg: 'Nền cho chữ', deleteSel: 'Xóa mục đã chọn', clearAnn: 'Xóa tất cả',
  secExp: 'Xuất ảnh', quality: 'Chất lượng', scale: 'Tỉ lệ xuất', outSize: 'Kích thước ảnh xuất', socialPack: 'Kích thước mạng xã hội', socialHint: 'Xuất một thiết kế ở nhiều kích thước cùng lúc.',
  exportSelected: 'Xuất {n} kích thước', packDone: 'Đã xuất {n} ảnh', soc_og: 'Open Graph', soc_x: 'X / Twitter', soc_linkedin: 'LinkedIn', soc_igsq: 'Instagram', soc_igst: 'Story', soc_ph: 'Product Hunt', soc_yt: 'YouTube',
  batch: 'Xuất hàng loạt', batchOpen: 'Chọn nhiều ảnh…', batchHint: 'Áp dụng kiểu hiện tại cho nhiều ảnh cùng lúc.', batchEmpty: 'Chưa có ảnh nào', addImages: 'Thêm ảnh', startBatch: 'Bắt đầu xuất',
  batchDone: 'Đã xuất {n} ảnh', batchPartial: 'Đã xuất {n} trên {m} ảnh', batchSaveTo: 'Lưu vào',
  copied: 'Đã sao chép ảnh', copyFail: 'Không sao chép được ảnh', savedTo: 'Đã lưu vào', saveFail: 'Không lưu được ảnh', pasteFail: 'Không đọc được clipboard. Nhấn Ctrl+V', noClipImage: 'Clipboard không có ảnh',
  readFail: 'Không đọc được ảnh', notImage: 'Chỉ hỗ trợ PNG, JPG, WebP, GIF và BMP', noImage: 'Hãy mở hoặc dán ảnh trước', limited: 'Đã giảm tỉ lệ xuất cho ảnh lớn',
  captureFail: 'Không chụp được màn hình', captureDesktop: 'Chụp màn hình có trong bản desktop', hotkeyFail: 'Ctrl+Alt+S đang bị chiếm dụng',
  sTheme: 'Chế độ', system: 'Hệ thống', light: 'Sáng', dark: 'Tối', sColor: 'Màu chủ đề', customColor: 'Màu tùy chỉnh', sVariant: 'Kiểu màu', vTonal: 'Cân bằng', vVibrant: 'Rực rỡ',
  sContrast: 'Độ tương phản', cStd: 'Chuẩn', cMed: 'Vừa', cHigh: 'Cao', fsSm: 'Nhỏ', fsMd: 'Vừa', fsLg: 'Lớn', 
  sLang: 'Ngôn ngữ', sWin: 'Khi khởi động', winRemember: 'Ghi nhớ kích thước cửa sổ', winRememberD: 'Mở lại đúng kích thước lần trước', winMax: 'Mở phóng to', winMaxD: 'Luôn khởi động ở chế độ phóng to',
  sSave: 'Vị trí lưu', savePath: 'Thư mục lưu', browse: 'Duyệt…', openFolder: 'Mở thư mục', changeFolder: 'Đổi thư mục', saveCustomHint: 'Ảnh được lưu tại đây. Thư mục tự tạo nếu chưa có.', saveDefaultHint: 'Đang dùng thư mục Downloads.', desktopOnly: 'Chỉ có trong bản desktop', saveDefault: 'Downloads (mặc định)', resetFolder: 'Dùng Downloads', askSave: 'Hỏi nơi lưu',
  sCapture: 'Chụp màn hình', hotkey: 'Phím tắt toàn cục', hotkeyHint: 'Nhấn Ctrl + Alt + S ở bất kỳ đâu để chụp', delay: 'Độ trễ khi chụp', noDelay: 'Không',
  reduceMotion: 'Giảm hiệu ứng', resetAll: 'Đặt lại cài đặt', resetAllMsg: 'Khôi phục mọi cài đặt về mặc định? Các kiểu đã lưu vẫn được giữ.', done: 'Xong',
  author: 'Tác giả', tagline: 'Biến ảnh chụp màn hình thành hình ảnh đẹp mắt.', license: 'Giấy phép', 
  scrollTop: 'Cuộn lên đầu',
  c_red: 'Đỏ', c_pink: 'Hồng', c_purple: 'Tím', c_dpurple: 'Tím đậm', c_indigo: 'Chàm', c_blue: 'Xanh dương', c_lblue: 'Xanh da trời', c_cyan: 'Lơ', c_teal: 'Xanh mòng két', c_green: 'Xanh lá',
  c_lgreen: 'Xanh lá nhạt', c_lime: 'Chanh', c_yellow: 'Vàng', c_amber: 'Hổ phách', c_orange: 'Cam', c_dorange: 'Cam đậm', c_brown: 'Nâu', c_grey: 'Xám xanh',
  tabAppearance: 'Giao diện', tabGeneral: 'Chung', tabSave: 'Lưu & chụp', tabAbout: 'Giới thiệu', autoColor: 'Material You', autoColorHint: 'Theo màu nhấn của Windows', currentColor: 'Màu hiện tại', sysFont: 'Phông chữ hệ thống', sysFontHint: 'Dùng phông hệ thống thay cho Roboto Flex', reduceMotionHint: 'Ít hiệu ứng, ngắn hơn', loading: 'Đang tải…', busyCapture: 'Đang chụp…', busySave: 'Đang lưu…', busyExport: 'Đang xuất…', busyOpen: 'Đang mở…', showFile: 'Hiện', builtWith: 'Xây dựng với', version: 'Phiên bản', langEn: 'English', langVi: 'Tiếng Việt', sTextSize: 'Cỡ chữ', sOther: 'Trợ năng', sLangT: 'Ngôn ngữ',  glass: 'Kính mờ', glassHint: 'Làm mờ trong suốt cho menu và hộp thoại', hidePanel: 'Ẩn bảng tùy chọn', showPanel: 'Hiện bảng tùy chọn', togglePanel: 'Ẩn / hiện bảng tùy chọn', collapseNav: 'Thu gọn menu', expandNav: 'Mở rộng menu',

}

export const dict: Record<'en' | 'vi', Record<K, string>> = { en, vi }

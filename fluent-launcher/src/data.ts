export type Item={title:string;sub:string;kind:string;target:string;recent?:boolean;meta?:string};
const it=(title:string,target:string,sub:string,kind="open"):Item=>({title,sub,kind,target});
export const system:Item[]=[["Khóa máy (Lock)","lock"],["Ngủ (Sleep)","sleep"],["Đăng xuất (Sign out)","logoff"],["Khởi động lại (Restart)","restart"],["Tắt máy (Shutdown)","shutdown"]].map(([t,a])=>it(t,a,"Lệnh hệ thống","sys"));
export const settings:Item[]=[["Display / Màn hình","ms-settings:display"],["Sound / Âm thanh","ms-settings:sound"],["Bluetooth","ms-settings:bluetooth"],["Wi-Fi / Mạng","ms-settings:network"],["Apps / Ứng dụng","ms-settings:appsfeatures"],["Personalization / Cá nhân hóa","ms-settings:personalization"],["Windows Update","ms-settings:windowsupdate"],["Power / Pin","ms-settings:powersleep"],["Storage / Bộ nhớ","ms-settings:storagesense"],["Startup apps","ms-settings:startupapps"],["Control Panel","control"],["Device Manager","devmgmt.msc"],["Programs and Features","appwiz.cpl"],["Network Connections","ncpa.cpl"]].map(([t,u])=>it(t,u,"Cài đặt Windows"));
export const tools:Item[]=[["Task Manager","taskmgr"],["File Explorer","explorer"],["Registry Editor","regedit"],["Services","services.msc"],["Disk Management","diskmgmt.msc"],["Event Viewer","eventvwr.msc"],["Resource Monitor","resmon"],["Command Prompt","cmd"],["Windows PowerShell","powershell"],["Snipping Tool","ms-screenclip:"]].map(([t,u])=>it(t,u,"Tiện ích Windows"));
export const engines:Record<string,[string,string]>={g:["Google","https://www.google.com/search?q="],b:["Bing","https://www.bing.com/search?q="],ddg:["DuckDuckGo","https://duckduckgo.com/?q="],yt:["YouTube","https://www.youtube.com/results?search_query="]};
export const shortcuts=[["Alt + Space","Mở/ẩn (dự phòng: Ctrl + Space)"],["↑ ↓ / Enter","Chọn / mở"],["Alt + 1…9","Mở nhanh kết quả"],["Ctrl + Shift + Enter","Chạy với quyền quản trị"],["Ctrl + Shift + C","Sao chép đường dẫn"],["app / set / sys + từ khóa","Lọc theo loại"],[".pdf tên","Lọc file theo đuôi"],["Esc","Xóa hoặc ẩn"],["Ctrl + ,","Cài đặt"],["g b ddg yt + từ khóa","Tìm web"],["f tên","Tìm file, thư mục"],["in: chữ","Tìm trong nội dung file"],["bm tên","Dấu trang"],["cb chữ","Lịch sử clipboard"],["> lệnh","CMD"],["ps lệnh","PowerShell"],["= 2*(3+4)","Máy tính"]];
export function calc(s:string):number|null{
 const t=s.replace(/\s/g,"").match(/\d*\.?\d+|[-+*/%^()]|./g)??[];let i=0;
 const atom=():number=>{const x=t[i++];if(x==="-")return -pow();if(x==="("){const v=add();if(t[i++]!==")")throw 0;return v}const n=Number(x);if(Number.isNaN(n))throw 0;return n};
 const pow=():number=>{const a=atom();return t[i]==="^"?(i++,a**pow()):a};
 const mul=():number=>{let a=pow();while(["*","/","%"].includes(t[i])){const o=t[i++],b=pow();a=o==="*"?a*b:o==="/"?a/b:a%b}return a};
 const add=():number=>{let a=mul();while(t[i]==="+"||t[i]==="-")a=t[i++]==="+"?a+mul():a-mul();return a};
 try{const v=add();return i===t.length&&Number.isFinite(v)?v:null}catch{return null}
}

import {useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {AppWindow,Check,ChevronDown,Info,ArrowLeft,Keyboard,Palette,Search,Sparkles} from "lucide-react";
import {engines,shortcuts} from "./data";
import {t as tr} from "./i18n";
import {getVersion} from "@tauri-apps/api/app";
import logo from "./logo.png";
const base={mode:"system",accent:"#0078d4",lightBg:"#f3f3f3",darkBg:"#202020",width:640,height:460,effect:"mica",opacity:80,radius:6,rowH:52,barH:60,fontFamily:"Segoe UI Variable Text",clock:true,hotkey:"Alt+Space",autostart:false,providers:"",commands:"",lang:"system",auto:true,timeFmt:"24",dateFmt:"none",center:false,history:true,font:14,motion:"slide",speed:180,max:20,glow:false,web:true,files:true,footer:true,groups:true,icons:true,hints:true,placeholder:"Tìm ứng dụng, file, lệnh…",sound:false,engine:"g",folders:"",themes:{} as Record<string,string[]>};
export type Config=Omit<typeof base,"mode">&{mode:"system"|"light"|"dark"};
export const load=():Config=>{try{const c={...base,...JSON.parse(localStorage.getItem("cfg")??"{}")};if(c.width===720)c.width=640;return c}catch{return {...base} as Config}};
const mix=(a:string,b:string,t:number)=>"#"+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*t+parseInt(b.slice(i,i+2),16)*(1-t)).toString(16).padStart(2,"0")).join("");
const colors="Yellow ffb900,Gold ff8c00,Orange f7630c,Rust da3b01,Brick d13438,Red e81123,Crimson ea005e,Pink e3008c,Magenta c239b3,Grape 881798,Purple 744da9,Orchid 8764b8,Iris 6b69d6,Navy 0063b1,Sky 0099bc,Teal 00b7c3,Seafoam 00b294,Mint 018574,Green 107c10,Lime 498205,Moss 486860,Steel 68768a,Brown 8e562e,Graphite 7a7574";
const presets:Record<string,string[]>={"Fluent Blue":["#0078d4","#f3f3f3","#202020"],...Object.fromEntries(colors.split(",").map(c=>{const [n,h]=c.split(" "),a="#"+h;return [n,[a,mix(a,"#f5f5f5",.06),mix(a,"#1c1c1c",.1)]]}))};
let fontsP:Promise<string[]>|undefined;
export const loadFonts=()=>fontsP??=invoke<string[]>("fonts");
function Select({value,options,onChange,font}:{value:string|number;options:[string|number,string][];onChange:(v:string)=>void;font?:boolean}){
 const [open,setOpen]=useState(false),[at,setAt]=useState(0),[box,setBox]=useState({x:0,y:0,w:200,up:false}),btn=useRef<HTMLButtonElement>(null);
 const cur=options.find(o=>o[0]===value);
 const show=()=>{const r=btn.current!.getBoundingClientRect(),up=innerHeight-r.bottom<270&&r.top>270;setBox({x:r.right-Math.max(r.width,220),y:up?innerHeight-r.top:r.bottom,w:Math.max(r.width,220),up});setAt(Math.max(0,options.findIndex(o=>o[0]===value)));setOpen(true)};
 useEffect(()=>{if(!open)return;const off=(e:MouseEvent)=>{const t=e.target as Element;if(!t.closest("[data-pop]")&&!btn.current?.contains(t))setOpen(false)};addEventListener("mousedown",off);return()=>removeEventListener("mousedown",off)},[open]);
 useEffect(()=>{if(open)document.querySelector("[data-pop] [data-at=true]")?.scrollIntoView({block:"nearest"})},[open,at]);
 const pick=(i:number)=>{onChange(String(options[i][0]));setOpen(false);btn.current?.focus()};
 const key=(e:React.KeyboardEvent)=>{
  if(e.key==="Escape"&&open){e.stopPropagation();setOpen(false);return}
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();if(!open)return show();setAt(a=>Math.min(options.length-1,Math.max(0,a+(e.key==="ArrowDown"?1:-1))))}
  if(open&&(e.key==="Enter"||e.key===" ")){e.preventDefault();pick(at)}
 };
 return <>
  <button ref={btn} className="btn flex items-center justify-between gap-3 min-w-48" aria-haspopup="listbox" aria-expanded={open} onClick={()=>open?setOpen(false):show()} onKeyDown={key}>
   <span className="truncate" style={font?{fontFamily:`"${cur?.[1]}"`}:undefined}>{font?cur?.[1]:tr(cur?.[1]??"")}</span><ChevronDown className={"size-4 shrink-0 transition-transform "+(open?"rotate-180":"")}/></button>
  {open&&<ul data-pop role="listbox" className="pop" style={{left:box.x,width:box.w,...(box.up?{bottom:box.y+4}:{top:box.y+4})}}>
   {options.map(([v,t],i)=><li key={v} role="option" aria-selected={v===value} data-at={i===at} onMouseEnter={()=>setAt(i)} onClick={()=>pick(i)} style={font?{fontFamily:`"${t}"`}:undefined}><span className="truncate">{font?t:tr(t)}</span>{v===value&&<Check className="size-4 shrink-0 text-(--accent)"/>}</li>)}
  </ul>}
 </>;
}
const Area=({label,value,onChange,ph=""}:{label:string;value:string;onChange:(v:string)=>void;ph?:string})=><div className="card"><p className="mb-2">{tr(label)}</p><textarea className="w-full font-mono text-xs" rows={3} spellCheck={false} placeholder={ph} value={value} onChange={e=>onChange(e.target.value)}/></div>;
const tabs=[["Giao diện",Palette],["Cửa sổ",AppWindow],["Hiệu ứng",Sparkles],["Tìm kiếm",Search],["Phím tắt",Keyboard],["Giới thiệu",Info]] as const;
const Row=({label,children}:{label:string;children:React.ReactNode})=><div className="card flex flex-wrap justify-between items-center gap-3 min-h-14"><span>{tr(label)}</span>{children}</div>;
type Key<T>={[K in keyof Config]:Config[K] extends T?K:never}[keyof Config];
export default function Settings({cfg,set,clear,back}:{cfg:Config;set:(c:Config)=>void;clear:()=>void;back:()=>void}){
 const [ex,setEx]=useState(""),[roots,setRoots]=useState(""),saveRoots=useRef(0),[ver,setVer]=useState(""),saveEx=useRef(0),[tab,setTab]=useState(0),[name,setName]=useState(""),[fonts,setFonts]=useState<string[]>([]);
 useEffect(()=>{loadFonts().then(setFonts);getVersion().then(setVer);invoke<string[]>("get_exclude",{reset:false}).then(l=>setEx(l.join("\n")));invoke<string[]>("get_roots").then(l=>setRoots(l.join("\n")))},[]);
 const up=(p:Partial<Config>)=>set({...cfg,...p});
 const toggle=(k:Key<boolean>,label:string)=><Row label={label}><input type="checkbox" aria-label={label} className="switch" checked={cfg[k]} onChange={e=>up({[k]:e.target.checked})}/></Row>;
 const seg=(k:Key<string|number>,label:string,opts:[string|number,string][])=><Row label={label}><Select value={cfg[k]} options={opts} onChange={v=>up({[k]:typeof cfg[k]==="number"?+v:v})}/></Row>;
 return <>
  <header className="flex items-center gap-2 px-3 h-14 shrink-0 cursor-move border-b border-(--line)">
   <button autoFocus aria-label={tr("Quay lại")} title={tr("Quay lại (Esc)")} onClick={back} className="icon-btn"><ArrowLeft className="size-5"/></button>
   <h1 className="text-lg font-semibold">{tr("Cài đặt")}</h1>
  </header>
  <div className="flex flex-1 min-h-0">
   <nav className="w-48 shrink-0 p-2 space-y-1">{tabs.map(([t,G],n)=><button key={t} onClick={()=>setTab(n)} className={"pill flex items-center gap-3 w-full text-left px-3 py-2 rounded-md "+(n===tab?"on":"")}><G className="size-4"/>{tr(t)}</button>)}</nav>
   <section key={tab} className="tab-in flex-1 min-w-0 overflow-auto p-4 space-y-2">
   {tab===0&&<>
    <Row label="Ngôn ngữ"><Select value={cfg.lang} options={[["system","Theo hệ thống"],["vi","Tiếng Việt"],["en","English"]]} onChange={v=>up({lang:v})}/></Row>
    {toggle("auto","Tự động lấy màu hệ thống")}
    {seg("mode","Chế độ",[["system","Hệ thống"],["light","Sáng"],["dark","Tối"]])}
    {seg("effect","Vật liệu cửa sổ",[["mica","Mica"],["micaAlt","Mica Alt"],["acrylic","Acrylic"],["frosted","Frosted"],["liquid","Liquid"],["none","Đặc"]])}
    {seg("opacity","Độ đậm nền",[[40,"40%"],[60,"60%"],[80,"80%"],[100,"100%"]])}
    <Row label="Font chữ"><Select font value={cfg.fontFamily} options={[...new Set([cfg.fontFamily,...fonts])].map(f=>[f,f] as [string,string])} onChange={v=>up({fontFamily:v})}/></Row>
    {seg("font","Cỡ chữ",[[12,"Nhỏ"],[14,"Vừa"],[16,"Lớn"],[18,"Rất lớn"]])}
    <div className="card"><p className="mb-2">{tr("Bảng màu")}</p><div className="flex flex-wrap gap-2">{Object.entries({...presets,...cfg.themes}).map(([n,[accent,lightBg,darkBg]])=><button key={n} title={n} aria-label={n} onClick={()=>up({accent,lightBg,darkBg,auto:false})} className="size-8 rounded-full" style={{background:accent,boxShadow:cfg.accent===accent&&cfg.darkBg===darkBg?"0 0 0 2px rgb(var(--bg)), 0 0 0 4px var(--fg)":undefined}}/>)}</div></div>
    {([["accent","Màu nhấn"],["lightBg","Nền sáng"],["darkBg","Nền tối"]] as const).map(([k,l])=><Row key={k} label={l}><input type="color" value={cfg[k]} onChange={e=>up({[k]:e.target.value,...(k==="accent"?{auto:false}:{})})}/></Row>)}
    <div className="flex gap-2"><input className="flex-1 min-w-0" value={name} placeholder={tr("Tên theme mới")} onChange={e=>setName(e.target.value)}/>
     <button className="btn" disabled={!name.trim()} onClick={()=>{up({themes:{...cfg.themes,[name.trim()]:[cfg.accent,cfg.lightBg,cfg.darkBg]}});setName("")}}>{tr("Lưu theme")}</button></div></>}
   {tab===1&&<>{seg("hotkey","Phím tắt mở launcher",[["Alt+Space","Alt + Space"],["Ctrl+Space","Ctrl + Space"],["Ctrl+Alt+Space","Ctrl + Alt + Space"],["Shift+Alt+Space","Shift + Alt + Space"],["Ctrl+Shift+Space","Ctrl + Shift + Space"]])}{toggle("autostart","Khởi động cùng Windows")}{seg("width","Chiều rộng",[[560,"Hẹp"],[640,"Vừa"],[760,"Rộng"],[900,"Rất rộng"]])}{seg("height","Chiều cao tối đa",[[400,"Thấp"],[460,"Vừa"],[560,"Cao"],[660,"Rất cao"]])}{seg("barH","Thanh tìm kiếm",[[52,"Gọn"],[60,"Vừa"],[72,"Lớn"]])}{seg("rowH","Mật độ dòng",[[44,"Gọn"],[52,"Vừa"],[62,"Thoáng"]])}{seg("radius","Bo góc",[[0,"Vuông"],[6,"Vừa"],[14,"Tròn"]])}
    {toggle("center","Luôn mở giữa màn hình")}{toggle("clock","Đồng hồ")}{seg("timeFmt","Định dạng giờ",[["24","24 giờ"],["12","12 giờ (AM/PM)"]])}{seg("dateFmt","Hiển thị ngày",[["none","Không hiển thị"],["short","Ngắn"],["weekday","Có thứ"],["long","Đầy đủ"]])}{toggle("footer","Thanh gợi ý phím")}{toggle("groups","Tiêu đề nhóm")}{toggle("icons","Icon kết quả")}{toggle("hints","Nhãn Alt + số")}
    <Row label="Chữ gợi ý"><input value={cfg.placeholder} onChange={e=>up({placeholder:e.target.value})}/></Row>
    <Row label="Vị trí cửa sổ (kéo thanh tìm kiếm để di chuyển)"><button className="btn" onClick={()=>invoke("reset_pos")}>{tr("Đặt lại")}</button></Row></>}
   {tab===2&&<>{seg("motion","Hiệu ứng mở",[["slide","Trượt"],["fade","Mờ"],["zoom","Phóng"],["spring","Nảy"],["none","Tắt"]])}{seg("speed","Tốc độ",[[100,"Nhanh"],[180,"Vừa"],[320,"Chậm"]])}{toggle("glow","Viền sáng màu nhấn")}{toggle("sound","Âm thanh khi mở")}</>}
   {tab===3&&<>{toggle("files","Tìm file trên mọi ổ đĩa")}{toggle("web","Tìm trên web")}{toggle("history","Lưu mục đã mở gần đây")}{seg("max","Số kết quả mỗi loại",[[10,"10"],[20,"20"],[40,"40"]])}
    <Row label="Tìm web mặc định"><Select value={cfg.engine} options={Object.entries(engines).map(([k,[n]])=>[k,n] as [string,string])} onChange={v=>up({engine:v})}/></Row>
    <div className="card"><p className="mb-2">{tr("Thư mục truy cập nhanh (mỗi dòng một đường dẫn)")}</p><textarea className="w-full" rows={4} value={cfg.folders} placeholder="D:\Projects" onChange={e=>up({folders:e.target.value})}/></div>
    <Area label="Công cụ tìm kiếm tùy chỉnh (từ khóa, tên, URL chứa %s)" ph="yt|YouTube|https://www.youtube.com/results?search_query=%s" value={cfg.providers} onChange={v=>up({providers:v})}/>
    <Area label="Lệnh tùy chỉnh (tên, đường dẫn hoặc URL)" ph="Notepad|notepad.exe" value={cfg.commands} onChange={v=>up({commands:v})}/>
    <Area label="Vị trí lập chỉ mục (mỗi dòng một ổ đĩa hoặc thư mục, để trống = tất cả ổ)" ph="D:\" value={roots} onChange={v=>{setRoots(v);clearTimeout(saveRoots.current);saveRoots.current=window.setTimeout(()=>invoke("set_roots",{list:v.split("\n")}),800)}}/>
    <div className="card"><p className="mb-2">{tr("Loại trừ khi tìm kiếm (mỗi dòng một tên, *.đuôi cho phần mở rộng)")}</p>
     <textarea className="w-full font-mono text-xs" rows={7} spellCheck={false} value={ex} onChange={e=>{const v=e.target.value;setEx(v);clearTimeout(saveEx.current);saveEx.current=window.setTimeout(()=>invoke("set_exclude",{list:v.split("\n")}),800)}}/>
     <div className="flex flex-wrap items-center gap-2 mt-2"><button className="btn" onClick={()=>invoke("reindex")}>{tr("Quét lại ngay")}</button>
      <button className="btn" onClick={()=>invoke<string[]>("get_exclude",{reset:true}).then(l=>{setEx(l.join("\n"));invoke("set_exclude",{list:l})})}>{tr("Khôi phục mặc định")}</button>
      <span className="text-xs text-(--mut)">{tr("Áp dụng sau lần quét lại (vài phút).")}</span></div></div>
    <Row label="Dữ liệu"><div className="flex gap-2"><button className="btn" onClick={()=>{localStorage.removeItem("usage");location.reload()}}>{tr("Xóa lịch sử sử dụng")}</button><button className="btn" onClick={()=>{localStorage.removeItem("cfg");location.reload()}}>{tr("Đặt lại toàn bộ cài đặt")}</button></div></Row>
    <Row label="Lịch sử đã mở"><button className="btn" onClick={()=>localStorage.removeItem("recent")}>{tr("Xóa")}</button></Row>
    <Row label="Lịch sử clipboard"><button className="btn" onClick={clear}>{tr("Xóa")}</button></Row></>}
   {tab===5&&<div className="flex flex-col items-center gap-2 pt-4">
    <img src={logo} alt="Fluent Launcher" width={96} height={96} draggable={false}/>
    <h2 className="text-2xl font-semibold">Fluent Launcher</h2>
    <p className="text-(--mut)">{tr("Phiên bản")} {ver}</p>
    <p className="max-w-md text-center text-(--mut)">{tr("Trình khởi chạy nhanh theo phong cách Fluent Design: tìm ứng dụng, file, lệnh, dấu trang và hơn thế nữa chỉ với Alt + Space.")}</p>
    <div className="w-full max-w-md space-y-2 pt-3">{[["Tác giả","minhtrong67"],["Hỗ trợ AI","Claude Sonnet 5.5"],["Công nghệ","Tauri · React · Rust"]].map(([k,v])=><div key={k} className="card flex justify-between gap-4"><span className="text-(--mut)">{tr(k)}</span><span>{v}</span></div>)}</div></div>}
   {tab===4&&shortcuts.map(([k,d])=><div key={k} className="card flex justify-between gap-4"><span>{tr(d)}</span><kbd>{k}</kbd></div>)}
   </section>
  </div></>
}

import {useEffect,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {AppWindow,ArrowLeft,Keyboard,Palette,Search,Sparkles,Type} from "lucide-react";
import {engines,shortcuts} from "./data";
const base={mode:"system",accent:"#0078d4",lightBg:"#f3f3f3",darkBg:"#202020",width:640,height:460,effect:"mica",opacity:80,radius:6,rowH:52,barH:60,fontFamily:"Segoe UI Variable Text",clock:true,history:true,font:14,motion:"slide",speed:180,max:20,glow:false,web:true,files:true,footer:true,groups:true,icons:true,hints:true,placeholder:"Tìm ứng dụng, file, lệnh…",sound:false,engine:"g",folders:"",themes:{} as Record<string,string[]>};
export type Config=Omit<typeof base,"mode">&{mode:"system"|"light"|"dark"};
export const load=():Config=>{try{const c={...base,...JSON.parse(localStorage.getItem("cfg")??"{}")};if(c.width===720)c.width=640;return c}catch{return {...base} as Config}};
const presets:Record<string,string[]>={"Fluent Blue":["#0078d4","#f3f3f3","#202020"],"Forest":["#107c10","#f1f6f0","#17231a"],"Orchid":["#8764b8","#f6f3fa","#221d2b"],"Sunset":["#ca5010","#faf4ef","#2a1f19"],"Rose":["#e3008c","#fdf1f7","#2a1722"],"Ocean":["#00b7c3","#eefafb","#0f2427"],"Graphite":["#8a8886","#f5f5f5","#161616"]};
const tabs=[["Giao diện",Palette],["Phông chữ",Type],["Cửa sổ",AppWindow],["Hiệu ứng",Sparkles],["Tìm kiếm",Search],["Phím tắt",Keyboard]] as const;
const Row=({label,children}:{label:string;children:React.ReactNode})=><div className="card flex flex-wrap justify-between items-center gap-3 min-h-14"><span>{label}</span>{children}</div>;
type Key<T>={[K in keyof Config]:Config[K] extends T?K:never}[keyof Config];
export default function Settings({cfg,set,clear,back}:{cfg:Config;set:(c:Config)=>void;clear:()=>void;back:()=>void}){
 const [tab,setTab]=useState(0),[name,setName]=useState(""),[fonts,setFonts]=useState<string[]>([]),[find,setFind]=useState("");
 useEffect(()=>{invoke<string[]>("fonts").then(setFonts)},[]);
 const up=(p:Partial<Config>)=>set({...cfg,...p});
 const toggle=(k:Key<boolean>,label:string)=><Row label={label}><input type="checkbox" aria-label={label} className="switch" checked={cfg[k]} onChange={e=>up({[k]:e.target.checked})}/></Row>;
 const seg=(k:Key<string|number>,label:string,opts:[string|number,string][])=><Row label={label}><div className="seg">{opts.map(([v,t])=><button key={v} aria-pressed={cfg[k]===v} onClick={()=>up({[k]:v})}>{t}</button>)}</div></Row>;
 return <>
  <header className="flex items-center gap-2 px-3 h-14 shrink-0 cursor-move border-b border-(--line)">
   <button autoFocus aria-label="Quay lại" title="Quay lại (Esc)" onClick={back} className="icon-btn"><ArrowLeft className="size-5"/></button>
   <h1 className="text-lg font-semibold">Cài đặt</h1>
  </header>
  <div className="flex flex-1 min-h-0">
   <nav className="w-48 shrink-0 p-2 space-y-1">{tabs.map(([t,G],n)=><button key={t} onClick={()=>setTab(n)} className={"pill flex items-center gap-3 w-full text-left px-3 py-2 rounded-md "+(n===tab?"on":"")}><G className="size-4"/>{t}</button>)}</nav>
   <section className="flex-1 min-w-0 overflow-auto p-4 space-y-2">
   {tab===0&&<>
    {seg("mode","Chế độ",[["system","Hệ thống"],["light","Sáng"],["dark","Tối"]])}
    {seg("effect","Vật liệu cửa sổ",[["mica","Mica"],["micaAlt","Mica Alt"],["acrylic","Acrylic"],["frosted","Frosted"],["liquid","Liquid"],["none","Đặc"]])}
    {seg("opacity","Độ đậm nền",[[40,"40%"],[60,"60%"],[80,"80%"],[100,"100%"]])}
    <div className="grid grid-cols-4 gap-2">{Object.entries({...presets,...cfg.themes}).map(([n,[accent,lightBg,darkBg]])=><button key={n} onClick={()=>up({accent,lightBg,darkBg})} className="card text-left" style={cfg.accent===accent&&cfg.darkBg===darkBg?{borderColor:accent,borderWidth:2}:undefined}>
     <div className="flex h-8 rounded overflow-hidden mb-1">{[lightBg,darkBg,accent].map((c,i)=><i key={i} className="flex-1" style={{background:c}}/>)}</div>{n}</button>)}</div>
    {([["accent","Màu nhấn"],["lightBg","Nền sáng"],["darkBg","Nền tối"]] as const).map(([k,l])=><Row key={k} label={l}><input type="color" value={cfg[k]} onChange={e=>up({[k]:e.target.value})}/></Row>)}
    <div className="flex gap-2"><input className="flex-1 min-w-0" value={name} placeholder="Tên theme mới" onChange={e=>setName(e.target.value)}/>
     <button className="btn" disabled={!name.trim()} onClick={()=>{up({themes:{...cfg.themes,[name.trim()]:[cfg.accent,cfg.lightBg,cfg.darkBg]}});setName("")}}>Lưu theme</button></div></>}
   {tab===1&&<>
    {seg("font","Cỡ chữ",[[12,"Nhỏ"],[14,"Vừa"],[16,"Lớn"],[18,"Rất lớn"]])}
    <input className="w-full" value={find} placeholder={`Tìm trong ${fonts.length} font trên máy (đang dùng: ${cfg.fontFamily})`} onChange={e=>setFind(e.target.value)}/>
    <div className="grid grid-cols-2 gap-2">{fonts.filter(f=>f.toLowerCase().includes(find.toLowerCase())).slice(0,60).map(f=><button key={f} aria-pressed={f===cfg.fontFamily} onClick={()=>up({fontFamily:f})} className="card text-left truncate aria-pressed:!border-(--accent)" style={{fontFamily:`"${f}"`}}>{f}</button>)}</div></>}
   {tab===2&&<>{seg("width","Chiều rộng",[[560,"Hẹp"],[640,"Vừa"],[760,"Rộng"],[900,"Rất rộng"]])}{seg("height","Chiều cao tối đa",[[400,"Thấp"],[460,"Vừa"],[560,"Cao"],[660,"Rất cao"]])}{seg("barH","Thanh tìm kiếm",[[52,"Gọn"],[60,"Vừa"],[72,"Lớn"]])}{seg("rowH","Mật độ dòng",[[44,"Gọn"],[52,"Vừa"],[62,"Thoáng"]])}{seg("radius","Bo góc",[[0,"Vuông"],[6,"Vừa"],[14,"Tròn"]])}
    {toggle("clock","Đồng hồ")}{toggle("footer","Thanh gợi ý phím")}{toggle("groups","Tiêu đề nhóm")}{toggle("icons","Icon kết quả")}{toggle("hints","Nhãn Alt + số")}
    <Row label="Chữ gợi ý"><input value={cfg.placeholder} onChange={e=>up({placeholder:e.target.value})}/></Row>
    <Row label="Vị trí cửa sổ (kéo thanh tìm kiếm để di chuyển)"><button className="btn" onClick={()=>invoke("reset_pos")}>Đặt lại</button></Row></>}
   {tab===3&&<>{seg("motion","Hiệu ứng mở",[["slide","Trượt"],["fade","Mờ"],["zoom","Phóng"],["spring","Nảy"],["none","Tắt"]])}{seg("speed","Tốc độ",[[100,"Nhanh"],[180,"Vừa"],[320,"Chậm"]])}{toggle("glow","Viền sáng màu nhấn")}{toggle("sound","Âm thanh khi mở")}</>}
   {tab===4&&<>{toggle("files","Tìm file trên mọi ổ đĩa")}{toggle("web","Tìm trên web")}{toggle("history","Lưu lịch sử tìm kiếm")}{seg("max","Số kết quả mỗi loại",[[10,"10"],[20,"20"],[40,"40"]])}
    <Row label="Tìm web mặc định"><select value={cfg.engine} onChange={e=>up({engine:e.target.value})}>{Object.entries(engines).map(([k,[n]])=><option key={k} value={k}>{n}</option>)}</select></Row>
    <div className="card"><p className="mb-2">Thư mục truy cập nhanh (mỗi dòng một đường dẫn)</p><textarea className="w-full" rows={4} value={cfg.folders} placeholder="D:\Projects" onChange={e=>up({folders:e.target.value})}/></div>
    <Row label="Lịch sử tìm kiếm"><button className="btn" onClick={()=>localStorage.removeItem("hist")}>Xóa</button></Row>
    <Row label="Lịch sử clipboard"><button className="btn" onClick={clear}>Xóa</button></Row></>}
   {tab===5&&shortcuts.map(([k,d])=><div key={k} className="card flex justify-between gap-4"><span>{d}</span><kbd>{k}</kbd></div>)}
   </section>
  </div></>
}

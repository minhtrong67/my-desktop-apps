import {useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import {createRoot} from "react-dom/client";
import {invoke} from "@tauri-apps/api/core";
import {listen} from "@tauri-apps/api/event";
import {getCurrentWindow,LogicalSize,Effect} from "@tauri-apps/api/window";
import {Item,system,settings,tools,engines,calc} from "./data";
import Settings,{load,Config,loadFonts} from "./Settings";
import Icon from "./Icon";
import {t,en,lang,setLang} from "./i18n";
import {GripVertical,Search,Settings as Gear,X} from "lucide-react";
import "./index.css";
const win=getCurrentWindow();
const norm=(s:string)=>s.normalize("NFD").replace(/\p{M}/gu,"").replace(/đ/g,"d").toLowerCase();
function score(title:string,q:string){const t=norm(title);if(t.startsWith(q))return 3;if(t.includes(q))return 2;let i=0;for(const c of t)if(c===q[i])i++;return i===q.length?1:0}
function beep(){const a=new AudioContext(),o=a.createOscillator(),g=a.createGain();g.gain.value=.04;o.frequency.value=660;o.connect(g).connect(a.destination);o.start();o.stop(a.currentTime+.05);o.onended=()=>void a.close()}
function group(i:Item){
 if(i.recent)return "Gần đây";
 if(i.kind==="query")return i.sub==="Đã tìm gần đây"?"Gần đây":"Gợi ý";
 if(i.kind==="bm")return "Dấu trang";
 if(i.kind==="sys")return "Hệ thống";
 if(i.kind==="copy")return i.sub.includes("Kết quả")?"Máy tính":"Bộ nhớ tạm";
 if(i.kind==="cmd"||i.kind==="ps")return "Lệnh";
 if(i.target.startsWith("http"))return "Tìm trên web";
 if(i.sub==="Cài đặt Windows")return "Cài đặt Windows";
 if(i.sub==="Tiện ích Windows")return "Tiện ích";
 return i.sub==="Ứng dụng"?"Ứng dụng":"Tệp và thư mục";
}
const readHist=():Item[]=>{try{return JSON.parse(localStorage.getItem("recent")??"[]")}catch{return []}};
async function applyFx(name:string){
 const e=({mica:Effect.Mica,micaAlt:Effect.Tabbed,acrylic:Effect.Acrylic,frosted:Effect.Acrylic,liquid:Effect.Acrylic} as Record<string,Effect>)[name];
 await win.clearEffects();if(e)await win.setEffects({effects:[e]});
}
// Vật liệu trong suốt dễ vỡ hình khi kéo: tạm dùng nền đặc, dừng kéo thì bật lại.
let moving=0,inSettings=false,fxTimer=0,lastScan=0;
function settle(name:string){clearTimeout(moving);moving=window.setTimeout(async()=>{moving=0;await applyFx(name);setTimeout(()=>{delete document.documentElement.dataset.moving},80);if(!inSettings)invoke("save_pos")},350)}
function drag(name:string){document.documentElement.dataset.moving="1";clearTimeout(fxTimer);fxTimer=window.setTimeout(()=>win.clearEffects(),200);settle(name);win.startDragging()}
const su=(u:string,s:string)=>u.includes("%s")?u.replace("%s",encodeURIComponent(s)):u+encodeURIComponent(s);
function Mark({text,q}:{text:string;q:string}){
 const at=q?text.toLowerCase().indexOf(q.toLowerCase()):-1;
 if(at<0)return <>{text}</>;
 return <>{text.slice(0,at)}<b className="font-semibold text-(--accent)">{text.slice(at,at+q.length)}</b>{text.slice(at+q.length)}</>;
}
function App(){
 const [cfg,setCfg]=useState<Config>(load),[q,setQ]=useState(""),[sel,setSel]=useState(0),[page,setPage]=useState(false),[armed,setArmed]=useState("");
 const [index,setIndex]=useState<Item[]>([]),[files,setFiles]=useState<Item[]>([]),[clips,setClips]=useState<string[]>([]),[shown,setShown]=useState(0);
 const input=useRef<HTMLInputElement>(null);
 setLang(cfg.lang);
 useEffect(()=>{const id=setTimeout(loadFonts,2500);return()=>clearTimeout(id)},[]);
 const [sys,setSys]=useState("");
 const usage=useRef<Record<string,number>>((()=>{try{return JSON.parse(localStorage.getItem("usage")??"{}")}catch{return {}}})());
 const [hist,setHist]=useState(readHist),[now,setNow]=useState(new Date());
 useEffect(()=>{setNow(new Date());const t=setInterval(()=>setNow(new Date()),10000);return()=>clearInterval(t)},[shown]);
 useEffect(()=>{if(!page)setHist(readHist())},[page]);
 useEffect(()=>{const scan=(force=false)=>{invoke<string|null>("accent").then(a=>{if(a)setSys(a)});invoke<string[]>("clips").then(setClips);if(force||Date.now()-lastScan>60000){lastScan=Date.now();invoke<Item[]>("scan").then(setIndex)}};scan(true);
  const un=listen("shown",()=>{setQ("");setPage(false);setArmed("");setShown(n=>n+1);lastSize.current="";scan();requestAnimationFrame(()=>requestAnimationFrame(()=>{delete document.documentElement.dataset.swap}))});
  return()=>{un.then(f=>f())}},[]);
 useEffect(()=>{localStorage.setItem("cfg",JSON.stringify(cfg));
  const media=matchMedia("(prefers-color-scheme: dark)");
  const apply=()=>{const dark=cfg.mode==="dark"||(cfg.mode==="system"&&media.matches),r=document.documentElement;
   r.classList.toggle("dark",dark);Object.assign(r.dataset,{motion:cfg.motion,effect:cfg.effect,glow:String(cfg.glow)});for(const [k,v] of [["--speed",cfg.speed+"ms"],["--radius",cfg.radius+"px"],["--alpha",String(cfg.opacity/100*((({mica:.3,micaAlt:.45,acrylic:.6,frosted:.7,liquid:.35,none:1}) as Record<string,number>)[cfg.effect]??1))]])r.style.setProperty(k,v);document.body.style.fontSize=cfg.font+"px";document.body.style.fontFamily=`"${cfg.fontFamily}","Segoe UI",sans-serif`;r.style.setProperty("--accent",cfg.auto&&sys||cfg.accent);
   const hex=dark?cfg.darkBg:cfg.lightBg;r.style.setProperty("--bg",[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(" "))};
  apply();media.addEventListener("change",apply);win.setTheme(cfg.mode==="system"?null:cfg.mode);
  return()=>media.removeEventListener("change",apply)},[cfg,sys]);
 const body=useRef<HTMLDivElement>(null),lastSize=useRef("");
 useEffect(()=>{const un=win.onFocusChanged(({payload})=>{if(!payload&&!inSettings)document.documentElement.dataset.swap="1"});return()=>{un.then(f=>f())}},[]);
 const fx=useRef(cfg.effect);fx.current=cfg.effect;
 useEffect(()=>{applyFx(cfg.effect)},[cfg.effect,cfg.mode]);
 useEffect(()=>{const un=win.onMoved(()=>{if(moving)settle(fx.current)});return()=>{un.then(f=>f())}},[]);
 useEffect(()=>{invoke("set_layout",{on:cfg.center,height:cfg.height,width:cfg.width,bar:cfg.barH})},[cfg.center,cfg.height,cfg.width,cfg.barH]);
 useEffect(()=>{invoke("set_hotkey",{key:cfg.hotkey}).catch(()=>setCfg(c=>c.hotkey==="Alt+Space"?c:{...c,hotkey:"Alt+Space"}))},[cfg.hotkey]);
 useEffect(()=>{invoke("set_autostart",{on:cfg.autostart})},[cfg.autostart]);
 useEffect(()=>{invoke("pin",{on:page})},[page]);
 useEffect(()=>{const m=q.match(/^(f |in:|file:|folder:)?\s*(.{2,})/);if(!m||(!m[1]&&(!cfg.files||/^([>=]|(ps|bm|cb|g|b|ddg|yt) )/.test(q)))){setFiles([]);return}let live=true;
  const t=setTimeout(()=>invoke<Item[]>("files",{q:m[2],content:m[1]==="in:",only:m[1]==="file:"?"file":m[1]==="folder:"?"folder":""}).then(r=>{if(live)setFiles(r)}),60);
  return()=>{live=false;clearTimeout(t)}},[q,cfg.files]);
 const parse=(s:string)=>s.split("\n").map(l=>l.split("|").map(x=>x.trim()));
 const custom=useMemo<Item[]>(()=>parse(cfg.commands).filter(p=>p.length>=2&&p[0]&&p[1]).map(([title,target])=>({title,sub:target,kind:"open",target})),[cfg.commands]);
 const eng=useMemo<Record<string,[string,string]>>(()=>({...engines,...Object.fromEntries(parse(cfg.providers).filter(p=>p.length>=3&&p[0]&&p[2]).map(([k,n,u])=>[k,[n,u] as [string,string]]))}),[cfg.providers]);
 const results=useMemo<Item[]>(()=>{
  const s=q.trim();
  if(!s)return [{title:"Tìm file",sub:"file: tên cần tìm",kind:"query",target:"file:"},{title:"Tìm thư mục",sub:"folder: tên cần tìm",kind:"query",target:"folder:"},...(cfg.history?hist:[])];
  const [head,...rest]=s.split(" "),arg=rest.join(" ");
  const item=(title:string,sub:string,kind:string,target:string):Item=>({title,sub,kind,target});
  if(s[0]===">")return [item(s.slice(1).trim(),"Chạy bằng CMD","cmd",s.slice(1).trim())];
  if(head==="ps"&&arg)return [item(arg,"Chạy bằng PowerShell","ps",arg)];
  if(cfg.web&&eng[head]&&arg)return [item(arg,"Tìm trên "+eng[head][0],"open",su(eng[head][1],arg))];
  if(head==="cb")return clips.filter(c=>norm(c).includes(norm(arg))).map(c=>item(c.slice(0,100),"Enter để sao chép","copy",c));
  if(/^(f |in:|file:|folder:)/.test(s))return files;
  const n=calc(s.replace(/^=/,""));
  if(n!==null&&(s[0]==="="||/\d\s*[-+*/%^]/.test(s))){const v=String(+n.toPrecision(12));return [item(v,"Kết quả · Enter để sao chép","copy",v)]}
  const mode=["bm","app","set","sys"].includes(head)?head:"",bm=!!mode,key=norm(bm?arg:s);
  const folders=cfg.folders.split("\n").filter(Boolean).map(p=>item(p.split(/[\\/]/).filter(Boolean).pop()??p,p,"open",p));
  const pool=bm?[...index,...settings,...system,...custom].filter(mode==="bm"?(i:Item)=>i.kind==="bm":mode==="app"?(i:Item)=>i.sub==="Ứng dụng":mode==="set"?(i:Item)=>i.sub==="Cài đặt Windows":(i:Item)=>i.kind==="sys"):[...index,...folders,...custom,...tools,...settings,...system];
  const found=pool.map(i=>{const b=Math.max(score(i.title,key),score(en(i.title),key));return [b?b+Math.min(usage.current[i.target]??0,10)*.15:0,i] as const}).filter(x=>x[0]).sort((a,b)=>b[0]-a[0]).slice(0,30).map(x=>x[1]);
  const order=[...new Set(found.map(group))];
  found.sort((a,b)=>order.indexOf(group(a))-order.indexOf(group(b)));
  const [name,url]=eng[cfg.engine]??engines.g;
  return bm?found:[...found.slice(0,cfg.max),...files.slice(0,cfg.max),...(cfg.web?[item(s,"Tìm trên "+name,"open",su(url,s))]:[])];
 },[q,index,files,clips,cfg.folders,cfg.engine,cfg.web,cfg.max,cfg.history,hist,eng,custom]);
 const open=!!q||results.length>0;
 useLayoutEffect(()=>{if(page)return;const h=page?560:open?Math.min(cfg.height,cfg.barH+(cfg.footer?36:0)+(body.current?.offsetHeight??0)+2):cfg.barH;
  {const k=cfg.width+"x"+h;if(lastSize.current===k)return;lastSize.current=k;win.setSize(new LogicalSize(cfg.width,h))}},[page,open,results,cfg,shown]);
 useEffect(()=>{inSettings=page;invoke("place_cmd",{w:page?Math.max(cfg.width,880):cfg.width,h:page?560:cfg.barH,settings:page})},[page,shown,cfg.width,cfg.center,cfg.barH,cfg.height]);
 useEffect(()=>setSel(0),[q]);
 useEffect(()=>{document.querySelector("[data-sel=true]")?.scrollIntoView({block:"nearest"})},[sel]);
 const saveHist=(h:Item[])=>{saveHist(h)};
 const forget=(r:Item)=>saveHist(hist.filter(x=>x.target!==r.target));
 function fill(v:string){setQ(v);input.current?.focus()}
 function run(i?:Item){if(!i)return;
  if(i.kind==="query"){fill(i.target);return}
  if(cfg.history&&(i.kind==="open"||i.kind==="bm")){const h=[{...i,recent:true},...hist.filter(x=>x.target!==i.target)].slice(0,8);setHist(h);localStorage.setItem("recent",JSON.stringify(h))}
  if(i.kind==="sys"&&i.target!=="lock"&&armed!==i.target){setArmed(i.target);return}
  if(cfg.sound)beep();setArmed("");
  usage.current[i.target]=(usage.current[i.target]??0)+1;localStorage.setItem("usage",JSON.stringify(usage.current));
  invoke("run",{kind:i.kind==="bm"?"open":i.kind,target:i.target}).then(()=>win.hide()).catch(e=>alert(String(e)))}
 function key(e:React.KeyboardEvent){
  if(e.ctrlKey&&e.key===","){if(page)setPage(false);else openSettings();return}
  if(e.key==="Escape"){if(page)closeSettings();else if(q)setQ("");else win.hide();return}
  if(page)return;
  const cur=results[sel];
  if(e.key==="Delete"&&!q&&cur?.recent){forget(cur);return}
  if(e.key==="Tab"){e.preventDefault();if(cur?.kind==="query")fill(cur.target);return}
  if(e.key==="Enter"&&e.ctrlKey&&e.shiftKey&&cur&&/^[a-z]:/i.test(cur.target)){invoke("run",{kind:"admin",target:cur.target}).then(()=>win.hide());return}
  if(e.key.toLowerCase()==="c"&&e.ctrlKey&&e.shiftKey&&cur&&/^[a-z]:/i.test(cur.target)){e.preventDefault();invoke("run",{kind:"copy",target:cur.target});return}
  if(e.key==="Enter"&&e.ctrlKey&&cur&&/^[a-z]:/i.test(cur.target)){invoke("run",{kind:"reveal",target:cur.target}).then(()=>win.hide());return}
  if(e.altKey&&/^[1-9]$/.test(e.key)){e.preventDefault();run(results[+e.key-1]);return}
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();setArmed("");setSel(v=>(v+(e.key==="ArrowDown"?1:-1)+results.length)%(results.length||1))}
  if(e.key==="Enter"&&!e.nativeEvent.isComposing)run(results[sel])}
 const mark=q.trim().replace(/^(f |in:|file:|folder:|bm |cb )/,"");
 const loc=lang==="vi"?"vi-VN":"en-US";
 const fmtTime=now.toLocaleTimeString(loc,{hour:"2-digit",minute:"2-digit",hour12:cfg.timeFmt==="12"});
 const dopt:Record<string,Intl.DateTimeFormatOptions>={short:{day:"2-digit",month:"2-digit",year:"numeric"},weekday:{weekday:"short",day:"2-digit",month:"2-digit",year:"numeric"},long:{weekday:"long",day:"numeric",month:"long",year:"numeric"}};
 const fmtDate=dopt[cfg.dateFmt]?now.toLocaleDateString(loc,dopt[cfg.dateFmt]):"";
 const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
 // Ẩn nội dung trong lúc đổi cỡ cửa sổ để không thấy khung hình dở dang.
 const swap=async(opening:boolean)=>{const r=document.documentElement;lastSize.current="";r.dataset.swap="1";await sleep(90);
  if(opening){await invoke("place_cmd",{w:Math.max(cfg.width,880),h:560,settings:true});await sleep(40);setPage(true)}else setPage(false);
  await sleep(opening?30:120);delete r.dataset.swap};
 const openSettings=()=>swap(true),closeSettings=()=>swap(false);
 const rowOf=(r:Item,n:number)=><div key={n} data-sel={n===sel} style={{height:cfg.rowH,animationDelay:Math.min(n,8)*18+"ms"}} onMouseMove={e=>{setSel(n);e.currentTarget.style.setProperty("--x",e.nativeEvent.offsetX+"px")}} onClick={()=>run(r)} className={"pill group row-in flex items-center gap-3 px-3 rounded-(--radius) "+(n===sel?"on":"")}>
  {cfg.icons&&<Icon item={r}/>}
  <div className="min-w-0 flex-1"><div className="truncate"><Mark text={t(r.title)} q={mark}/></div>
   <div className={"truncate text-xs "+(armed===r.target&&n===sel?"text-red-500":"text-(--mut)")}>{armed===r.target&&n===sel?t("Nhấn Enter để xác nhận"):t(r.sub)}</div></div>
  {r.meta&&<span className="whitespace-nowrap text-xs text-(--mut)">{r.meta}</span>}
  {r.recent&&<button aria-label={t("Xóa khỏi lịch sử")} title={t("Xóa (Delete)")} onClick={e=>{e.stopPropagation();forget(r)}} className="icon-btn !size-7 opacity-0 group-hover:opacity-100"><X className="size-4"/></button>}
  {cfg.hints&&n<9&&<kbd className="text-(--mut)">Alt+{n+1}</kbd>}
 </div>;
 return <div key={shown} onMouseDown={e=>{const t=e.target as Element;if(e.button===0&&t.closest("header,footer")&&!t.closest("input,button"))drag(cfg.effect)}} tabIndex={-1} onKeyDown={key} className="shell h-full flex flex-col outline-none">
  {page?<Settings cfg={cfg} set={setCfg} back={closeSettings} clear={()=>invoke("clear_clips").then(()=>setClips([]))}/>:<>
  <header data-tauri-drag-region style={{height:cfg.barH}} className="flex items-center gap-3 px-5 shrink-0 border-b border-(--line)">
   <GripVertical className="size-4 -mx-2 shrink-0 cursor-move text-(--mut)"/><Search className="size-6 shrink-0 cursor-move text-(--mut)"/>
   <input ref={input} autoFocus spellCheck={false} value={q} placeholder={t(cfg.placeholder)} onChange={e=>{setQ(e.target.value);setArmed("")}} className="flex-1 min-w-0 text-xl !bg-transparent !border-0"/>
   {q&&<button aria-label={t("Xóa nội dung")} title={t("Xóa (Esc)")} onClick={()=>fill("")} className="icon-btn"><X className="size-4"/></button>}
   {cfg.clock&&<time className="cursor-move text-right leading-tight text-(--mut) tabular-nums"><div className="text-lg">{fmtTime}</div>{fmtDate&&<div className="text-xs">{fmtDate}</div>}</time>}
   <button aria-label={t("Cài đặt")} title={t("Cài đặt (Ctrl + ,)")} onClick={openSettings} className="icon-btn"><Gear className="size-5"/></button>
  </header>
  {open&&<main className="flex-1 min-h-0 overflow-auto"><div ref={body} className="p-2">
   {results.map((r,n)=>{const first=n===0||group(r)!==group(results[n-1]);
    if(r.recent){if(!first)return null;
     return <div key="recent"><h2 className="flex items-center justify-between px-3 pt-2 pb-1 text-xs font-semibold text-(--mut)">{t("Gần đây")}<button className="rounded px-2 py-0.5 hover:bg-(--hover)" onClick={()=>saveHist([])}>{t("Xóa tất cả")}</button></h2>
      <div className="overflow-auto" style={{maxHeight:cfg.rowH*3}}>{results.map((x,i)=>x.recent?rowOf(x,i):null)}</div></div>}
    return <div key={n}>{cfg.groups&&first&&<h2 className="px-3 pt-2 pb-1 text-xs font-semibold text-(--mut)">{t(group(r))}</h2>}{rowOf(r,n)}</div>})}
   {q&&!results.length&&<p className="p-6 text-center text-(--mut)">{/^(f |in:)/.test(q)?t("Không tìm thấy. Gõ ít nhất 2 ký tự."):t("Không có kết quả.")}</p>}
  </div></main>}
  {open&&cfg.footer&&<footer className="flex gap-4 px-4 h-9 shrink-0 items-center justify-end text-xs text-(--mut) border-t border-(--line)">
   <span className="mr-auto">Fluent Launcher</span><span><kbd>↑↓</kbd> {t("Chọn")}</span><span><kbd>Enter</kbd> {t("Mở")}</span><span><kbd>Ctrl Enter</kbd> {t("Mở thư mục")}</span><span><kbd>Esc</kbd> {t("Đóng")}</span>
  </footer>}</>}
 </div>
}
createRoot(document.getElementById("root")!).render(<App/>);

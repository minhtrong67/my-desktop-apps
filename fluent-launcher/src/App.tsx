import {useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import {createRoot} from "react-dom/client";
import {invoke} from "@tauri-apps/api/core";
import {listen} from "@tauri-apps/api/event";
import {getCurrentWindow,LogicalSize,Effect} from "@tauri-apps/api/window";
import {Item,system,settings,engines,calc} from "./data";
import Settings,{load,Config} from "./Settings";
import Icon from "./Icon";
import {GripVertical,Search,Settings as Gear,X} from "lucide-react";
import "./index.css";
const win=getCurrentWindow();
const norm=(s:string)=>s.normalize("NFD").replace(/\p{M}/gu,"").replace(/đ/g,"d").toLowerCase();
function score(title:string,q:string){const t=norm(title);if(t.startsWith(q))return 3;if(t.includes(q))return 2;let i=0;for(const c of t)if(c===q[i])i++;return i===q.length?1:0}
function beep(){const a=new AudioContext(),o=a.createOscillator(),g=a.createGain();g.gain.value=.04;o.frequency.value=660;o.connect(g).connect(a.destination);o.start();o.stop(a.currentTime+.05);o.onended=()=>void a.close()}
function group(i:Item){
 if(i.kind==="query")return i.sub==="Đã tìm gần đây"?"Gần đây":"Gợi ý";
 if(i.kind==="bm")return "Dấu trang";
 if(i.kind==="sys")return "Hệ thống";
 if(i.kind==="copy")return i.sub.includes("kết quả")?"Máy tính":"Clipboard";
 if(i.kind==="cmd"||i.kind==="ps")return "Lệnh";
 if(i.target.startsWith("http"))return "Tìm trên web";
 if(i.sub==="Cài đặt Windows")return "Cài đặt Windows";
 return i.sub==="Ứng dụng"?"Ứng dụng":"Tệp và thư mục";
}
const readHist=():string[]=>{try{return JSON.parse(localStorage.getItem("hist")??"[]")}catch{return []}};
function Mark({text,q}:{text:string;q:string}){
 const at=q?text.toLowerCase().indexOf(q.toLowerCase()):-1;
 if(at<0)return <>{text}</>;
 return <>{text.slice(0,at)}<b className="font-semibold text-(--accent)">{text.slice(at,at+q.length)}</b>{text.slice(at+q.length)}</>;
}
function App(){
 const [cfg,setCfg]=useState<Config>(load),[q,setQ]=useState(""),[sel,setSel]=useState(0),[page,setPage]=useState(false),[armed,setArmed]=useState("");
 const [index,setIndex]=useState<Item[]>([]),[files,setFiles]=useState<Item[]>([]),[clips,setClips]=useState<string[]>([]),[shown,setShown]=useState(0);
 const input=useRef<HTMLInputElement>(null);
 const [hist,setHist]=useState(readHist),[now,setNow]=useState(new Date());
 useEffect(()=>{setNow(new Date());const t=setInterval(()=>setNow(new Date()),10000);return()=>clearInterval(t)},[shown]);
 useEffect(()=>{if(!page)setHist(readHist())},[page]);
 useEffect(()=>{const scan=()=>{invoke<Item[]>("scan").then(setIndex);invoke<string[]>("clips").then(setClips)};scan();
  const un=listen("shown",()=>{setQ("");setPage(false);setArmed("");setShown(n=>n+1);scan()});
  return()=>{un.then(f=>f())}},[]);
 useEffect(()=>{localStorage.setItem("cfg",JSON.stringify(cfg));
  const media=matchMedia("(prefers-color-scheme: dark)");
  const apply=()=>{const dark=cfg.mode==="dark"||(cfg.mode==="system"&&media.matches),r=document.documentElement;
   r.classList.toggle("dark",dark);Object.assign(r.dataset,{motion:cfg.motion,effect:cfg.effect,glow:String(cfg.glow)});for(const [k,v] of [["--speed",cfg.speed+"ms"],["--radius",cfg.radius+"px"],["--alpha",String(cfg.opacity/100)]])r.style.setProperty(k,v);document.body.style.fontSize=cfg.font+"px";document.body.style.fontFamily=`"${cfg.fontFamily}","Segoe UI",sans-serif`;r.style.setProperty("--accent",cfg.accent);
   const hex=dark?cfg.darkBg:cfg.lightBg;r.style.setProperty("--bg",[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(" "))};
  apply();media.addEventListener("change",apply);win.setTheme(cfg.mode==="system"?null:cfg.mode);
  return()=>media.removeEventListener("change",apply)},[cfg]);
 const body=useRef<HTMLDivElement>(null);
 useEffect(()=>{const map:Record<string,Effect>={mica:Effect.Mica,micaAlt:Effect.Tabbed,acrylic:Effect.Acrylic,frosted:Effect.Blur,liquid:Effect.Acrylic},e=map[cfg.effect];
  win.clearEffects().then(()=>{if(e)return win.setEffects({effects:[e]})})},[cfg.effect,cfg.mode]);
 useEffect(()=>{invoke("pin",{on:page})},[page]);
 useEffect(()=>{const m=q.match(/^(f |in:|file:|folder:)?\s*(.{2,})/);setFiles([]);if(!m||(!m[1]&&(!cfg.files||/^([>=]|(ps|bm|cb|g|b|ddg|yt) )/.test(q))))return;let live=true;
  const t=setTimeout(()=>invoke<Item[]>("files",{q:m[2],content:m[1]==="in:",only:m[1]==="file:"?"file":m[1]==="folder:"?"folder":""}).then(r=>{if(live)setFiles(r)}),250);
  return()=>{live=false;clearTimeout(t)}},[q,cfg.files]);
 const results=useMemo<Item[]>(()=>{
  const s=q.trim();
  if(!s)return [{title:"file:",sub:"Chỉ tìm file",kind:"query",target:"file:"},{title:"folder:",sub:"Chỉ tìm thư mục",kind:"query",target:"folder:"},...(cfg.history?hist.slice(0,4).map(h=>({title:h,sub:"Đã tìm gần đây",kind:"query",target:h})):[])];
  const [head,...rest]=s.split(" "),arg=rest.join(" ");
  const item=(title:string,sub:string,kind:string,target:string):Item=>({title,sub,kind,target});
  if(s[0]===">")return [item(s.slice(1).trim(),"Chạy bằng CMD","cmd",s.slice(1).trim())];
  if(head==="ps"&&arg)return [item(arg,"Chạy bằng PowerShell","ps",arg)];
  if(cfg.web&&engines[head]&&arg)return [item(arg,"Tìm trên "+engines[head][0],"open",engines[head][1]+encodeURIComponent(arg))];
  if(head==="cb")return clips.filter(c=>norm(c).includes(norm(arg))).map(c=>item(c.slice(0,100),"Enter để sao chép lại","copy",c));
  if(/^(f |in:|file:|folder:)/.test(s))return files;
  const n=calc(s.replace(/^=/,""));
  if(n!==null&&(s[0]==="="||/\d\s*[-+*/%^]/.test(s))){const v=String(+n.toPrecision(12));return [item(v,"Enter để sao chép kết quả","copy",v)]}
  const bm=head==="bm",key=norm(bm?arg:s);
  const folders=cfg.folders.split("\n").filter(Boolean).map(p=>item(p.split(/[\\/]/).filter(Boolean).pop()??p,p,"open",p));
  const pool=bm?index.filter(i=>i.kind==="bm"):[...index,...folders,...settings,...system];
  const found=pool.map(i=>[score(i.title,key),i] as const).filter(x=>x[0]).sort((a,b)=>b[0]-a[0]).slice(0,30).map(x=>x[1]);
  const order=[...new Set(found.map(group))];
  found.sort((a,b)=>order.indexOf(group(a))-order.indexOf(group(b)));
  const [name,url]=engines[cfg.engine];
  return bm?found:[...found.slice(0,cfg.max),...files.slice(0,cfg.max),...(cfg.web?[item(s,"Tìm trên "+name,"open",url+encodeURIComponent(s))]:[])];
 },[q,index,files,clips,cfg.folders,cfg.engine,cfg.web,cfg.max,cfg.history,hist]);
 const open=!!q||results.length>0;
 useLayoutEffect(()=>{const h=page?560:open?Math.min(cfg.height,cfg.barH+(cfg.footer?36:0)+(body.current?.offsetHeight??0)+2):cfg.barH;
  win.setSize(new LogicalSize(page?Math.max(cfg.width,880):cfg.width,h))},[page,open,results,cfg,shown]);
 useEffect(()=>setSel(0),[q]);
 useEffect(()=>{document.querySelector("[data-sel=true]")?.scrollIntoView({block:"nearest"})},[sel]);
 function fill(v:string){setQ(v);input.current?.focus()}
 function run(i?:Item){if(!i)return;
  if(i.kind==="query"){fill(i.target);return}
  const t=q.trim();if(t&&cfg.history){const h=[t,...hist.filter(x=>x!==t)].slice(0,20);setHist(h);localStorage.setItem("hist",JSON.stringify(h))}
  if(i.kind==="sys"&&i.target!=="lock"&&armed!==i.target){setArmed(i.target);return}
  if(cfg.sound)beep();setArmed("");
  invoke("run",{kind:i.kind==="bm"?"open":i.kind,target:i.target}).then(()=>win.hide()).catch(e=>alert(String(e)))}
 function key(e:React.KeyboardEvent){
  if(e.ctrlKey&&e.key===","){setPage(p=>!p);return}
  if(e.key==="Escape"){if(page)setPage(false);else if(q)setQ("");else win.hide();return}
  if(page)return;
  const cur=results[sel];
  if(e.key==="Tab"){e.preventDefault();if(cur?.kind==="query")fill(cur.target);return}
  if(e.key==="Enter"&&e.ctrlKey&&cur&&/^[a-z]:/i.test(cur.target)){invoke("run",{kind:"reveal",target:cur.target}).then(()=>win.hide());return}
  if(e.altKey&&/^[1-9]$/.test(e.key)){e.preventDefault();run(results[+e.key-1]);return}
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();setArmed("");setSel(v=>(v+(e.key==="ArrowDown"?1:-1)+results.length)%(results.length||1))}
  if(e.key==="Enter"&&!e.nativeEvent.isComposing)run(results[sel])}
 const mark=q.trim().replace(/^(f |in:|file:|folder:|bm |cb )/,"");
 return <div key={shown} onMouseDown={e=>{const t=e.target as Element;if(e.button===0&&t.closest("header,footer")&&!t.closest("input,button"))win.startDragging()}} tabIndex={-1} onKeyDown={key} className="shell h-full flex flex-col outline-none">
  {page?<Settings cfg={cfg} set={setCfg} back={()=>setPage(false)} clear={()=>invoke("clear_clips").then(()=>setClips([]))}/>:<>
  <header data-tauri-drag-region style={{height:cfg.barH}} className="flex items-center gap-3 px-5 shrink-0 border-b border-(--line)">
   <GripVertical className="size-4 -mx-2 shrink-0 cursor-move text-(--mut)"/><Search className="size-6 shrink-0 cursor-move text-(--accent)"/>
   <input ref={input} autoFocus spellCheck={false} value={q} placeholder={cfg.placeholder} onChange={e=>{setQ(e.target.value);setArmed("")}} className="flex-1 min-w-0 text-xl !bg-transparent !border-0"/>
   {q&&<button aria-label="Xóa nội dung" title="Xóa (Esc)" onClick={()=>fill("")} className="icon-btn"><X className="size-4"/></button>}
   {cfg.clock&&<time className="cursor-move text-lg text-(--mut) tabular-nums">{now.toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"})}</time>}
   <button aria-label="Cài đặt" title="Cài đặt (Ctrl + ,)" onClick={()=>setPage(true)} className="icon-btn"><Gear className="size-5"/></button>
  </header>
  {open&&<main className="flex-1 min-h-0 overflow-auto"><div ref={body} className="p-2">
   {results.map((r,n)=><div key={n}>
    {cfg.groups&&(n===0||group(r)!==group(results[n-1]))&&<h2 className="px-3 pt-2 pb-1 text-xs font-semibold text-(--mut)">{group(r)}</h2>}
    <div data-sel={n===sel} style={{height:cfg.rowH,animationDelay:Math.min(n,8)*18+"ms"}} onMouseMove={e=>{setSel(n);e.currentTarget.style.setProperty("--x",e.nativeEvent.offsetX+"px")}} onClick={()=>run(r)} className={"pill row-in flex items-center gap-3 px-3 rounded-(--radius) "+(n===sel?"on":"")}>
     {cfg.icons&&<Icon item={r}/>}
     <div className="min-w-0 flex-1"><div className="truncate"><Mark text={r.title} q={mark}/></div>
      <div className={"truncate text-xs "+(armed===r.target&&n===sel?"text-red-500":"text-(--mut)")}>{armed===r.target&&n===sel?"Nhấn Enter lần nữa để xác nhận":r.sub}</div></div>
     {cfg.hints&&n<9&&<kbd className="text-(--mut)">Alt+{n+1}</kbd>}
    </div></div>)}
   {q&&!results.length&&<p className="p-6 text-center text-(--mut)">{/^(f |in:)/.test(q)?"Đang tìm hoặc không có file phù hợp. Gõ ít nhất 2 ký tự.":"Không có kết quả. Hãy thử từ khóa khác."}</p>}
  </div></main>}
  {open&&cfg.footer&&<footer className="flex gap-4 px-4 h-9 shrink-0 items-center justify-end text-xs text-(--mut) border-t border-(--line)">
   <span className="mr-auto">Fluent Launcher</span><span><kbd>↑↓</kbd> Chọn</span><span><kbd>Enter</kbd> Mở</span><span><kbd>Ctrl Enter</kbd> Mở thư mục chứa</span><span><kbd>Esc</kbd> Đóng</span>
  </footer>}</>}
 </div>
}
createRoot(document.getElementById("root")!).render(<App/>);

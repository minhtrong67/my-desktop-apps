import {Calculator,Copy,File,Folder,Globe,History,Power,Settings,SquareTerminal,Star,Wrench} from "lucide-react";
import {useEffect,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import type {Item} from "./data";
const cache=new Map<string,Promise<string|null>>();
function shellIcon(path:string){
 let p=cache.get(path);
 if(!p){if(cache.size>120)cache.clear();p=invoke<string|null>("icon",{path}).then(r=>{if(!r)cache.delete(path);return r});cache.set(path,p)}
 return p;
}
function glyph(i:Item){
 if(i.kind==="query")return i.sub==="Đã tìm gần đây"?History:i.target==="folder:"?Folder:File;
 if(i.kind==="bm")return Star;
 if(i.kind==="copy")return i.sub.includes("Kết quả")?Calculator:Copy;
 if(i.kind==="cmd"||i.kind==="ps")return SquareTerminal;
 if(i.kind==="sys")return Power;
 if(i.target.startsWith("http"))return Globe;
 if(i.kind==="open"&&/^[a-z]:[\\/]/i.test(i.target))return /[\\/][^\\/.]+$/.test(i.target)?Folder:File;
 return i.sub==="Cài đặt Windows"?Settings:i.sub==="Tiện ích Windows"?Wrench:File;
}
export default function Icon({item}:{item:Item}){
 const isPath=item.kind==="open"&&/^[a-z]:[\\/]|^\\\\/i.test(item.target);
 const sp=item.kind==="query"?({"file:":"@file","folder:":"@folder"} as Record<string,string>)[item.target]:isPath?item.target:undefined;
 const [img,setImg]=useState<{path:string;src:string}|null>(null);
 useEffect(()=>{if(!sp)return;let live=true;
  const go=(n:number)=>shellIcon(sp).then(src=>{if(!live)return;if(src)setImg({path:sp,src});else if(n<2)setTimeout(()=>go(n+1),400)});go(0);
  return()=>{live=false}},[sp]);
 if(sp&&img?.path===sp)return <img src={img.src} alt="" className="icon-in size-8 shrink-0"/>;
 const G=glyph(item);
 const col:Record<string,object>={"file:":{fill:"#8ec5ff",stroke:"#2b6fd4"},"folder:":{fill:"#ffd666",stroke:"#c98a12"}};
 return <G aria-hidden className="size-8 shrink-0 p-1" strokeWidth={1.6} {...(item.kind==="query"?col[item.target]:{})}/>;
}

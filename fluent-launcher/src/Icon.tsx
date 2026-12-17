import {Calculator,Copy,File,Folder,Globe,History,Power,Settings,SquareTerminal,Star} from "lucide-react";
import {useEffect,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import type {Item} from "./data";
const cache=new Map<string,Promise<string|null>>();
function shellIcon(path:string){
 let p=cache.get(path);
 if(!p){if(cache.size>300)cache.clear();p=invoke<string|null>("icon",{path});cache.set(path,p)}
 return p;
}
function glyph(i:Item){
 if(i.kind==="query")return i.sub==="Đã tìm gần đây"?History:i.target==="folder:"?Folder:File;
 if(i.kind==="bm")return Star;
 if(i.kind==="copy")return i.sub.includes("kết quả")?Calculator:Copy;
 if(i.kind==="cmd"||i.kind==="ps")return SquareTerminal;
 if(i.kind==="sys")return Power;
 if(i.target.startsWith("http"))return Globe;
 return i.sub==="Cài đặt Windows"?Settings:File;
}
export default function Icon({item}:{item:Item}){
 const isPath=item.kind==="open"&&/^[a-z]:[\\/]|^\\\\/i.test(item.target);
 const [img,setImg]=useState<{path:string;src:string}|null>(null);
 useEffect(()=>{if(!isPath)return;let live=true;
  shellIcon(item.target).then(src=>{if(live&&src)setImg({path:item.target,src})});
  return()=>{live=false}},[item.target,isPath]);
 if(isPath&&img?.path===item.target)return <img src={img.src} alt="" className="size-8 shrink-0"/>;
 const G=glyph(item);
 return <G aria-hidden className="size-8 shrink-0 p-1 text-(--accent)" strokeWidth={1.6}/>;
}

// CSS của app theo Microsoft Fluent Design (WinUI 3 / Windows 11): Mica, lớp (layer), góc bo 4/8px, accent xanh Windows
export default `
:root{
  --tb:32px;--fs:14px;--fs-c:12px;--fs-h:20px;--fs-l:16px;
  --ease:cubic-bezier(0,0,0,1);--ease-in:cubic-bezier(.7,0,1,.5);
  --font:"Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,sans-serif;
  --font-d:"Segoe UI Variable Display","Segoe UI",system-ui,-apple-system,sans-serif;
}
:root[data-fs=s]{--fs:13px;--fs-c:12px;--fs-h:18px;--fs-l:15px}
:root[data-fs=l]{--fs:16px;--fs-c:14px;--fs-h:24px;--fs-l:18px}
:root,:root[data-theme=light]{
  color-scheme:light;
  --solid:#f3f3f3;--card:rgba(255,255,255,.7);--card-stroke:rgba(0,0,0,.0578);
  --ctl:rgba(255,255,255,.7);--ctl-hover:rgba(249,249,249,.5);--ctl-press:rgba(249,249,249,.3);
  --ctl-stroke:rgba(0,0,0,.0578);--ctl-stroke-b:rgba(0,0,0,.1622);
  --subtle:rgba(0,0,0,.0373);--subtle-press:rgba(0,0,0,.0241);--divider:rgba(0,0,0,.0803);
  --fg:#1a1a1a;--fg2:rgba(0,0,0,.6063);--fg3:rgba(0,0,0,.4458);--fgdis:rgba(0,0,0,.3614);
  --accent:#005fb8;--on-accent:#fff;--accent-text:#003e92;--acc-dis-bg:rgba(0,0,0,.2169);--acc-dis-fg:#fff;
  --flyout:#fcfcfc;--flyout-stroke:rgba(0,0,0,.0578);--scrim:rgba(0,0,0,.3);--dlg-foot:rgba(243,243,243,.9);
  --ok:#0f7b0f;--ok-bg:#dff6dd;--err:#c42b1c;--err-bg:#fde7e9;--warn:#9d5d00;--warn-bg:#fff4ce;
  --info-bg:rgba(0,95,184,.08);--ai-fg:#5c2e91;--ai-bg:rgba(135,100,184,.16);--focus:#000;
  --t0-bg:#cfe4fa;--t0-fg:#0f548c;--t1-bg:#cdeeee;--t1-fg:#0b6a6a;--t2-bg:#e6dcf5;--t2-fg:#5c2e91;
  --foot:rgba(243,243,243,.72);--cap-hover:rgba(0,0,0,.06);--tip-bg:#fff;
  --shadow-fly:0 8px 16px rgba(0,0,0,.14),0 0 2px rgba(0,0,0,.12);
  --shadow-dlg:0 32px 64px rgba(0,0,0,.19),0 2px 21px rgba(0,0,0,.15);
}
:root[data-theme=dark]{
  color-scheme:dark;
  --solid:#202020;--card:rgba(255,255,255,.0512);--card-stroke:rgba(255,255,255,.0698);
  --ctl:rgba(255,255,255,.0605);--ctl-hover:rgba(255,255,255,.0837);--ctl-press:rgba(255,255,255,.0326);
  --ctl-stroke:rgba(255,255,255,.0698);--ctl-stroke-b:rgba(255,255,255,.0698);
  --subtle:rgba(255,255,255,.0605);--subtle-press:rgba(255,255,255,.0419);--divider:rgba(255,255,255,.0837);
  --fg:#fff;--fg2:rgba(255,255,255,.7849);--fg3:rgba(255,255,255,.5442);--fgdis:rgba(255,255,255,.3628);
  --accent:#60cdff;--on-accent:#000;--accent-text:#99ebff;--acc-dis-bg:rgba(255,255,255,.1581);--acc-dis-fg:rgba(255,255,255,.5302);
  --flyout:#2c2c2c;--flyout-stroke:rgba(255,255,255,.0837);--scrim:rgba(0,0,0,.5);--dlg-foot:rgba(32,32,32,.9);
  --ok:#6ccb5f;--ok-bg:#393d1b;--err:#ff99a4;--err-bg:#442726;--warn:#fce100;--warn-bg:#433519;
  --info-bg:rgba(96,205,255,.1);--ai-fg:#cdb8f5;--ai-bg:rgba(180,150,230,.18);--focus:#fff;
  --t0-bg:#0f3a5f;--t0-fg:#9fd5ff;--t1-bg:#0d4a4a;--t1-fg:#8fe0e0;--t2-bg:#3a2a5a;--t2-fg:#cdb8f5;
  --foot:rgba(32,32,32,.72);--cap-hover:rgba(255,255,255,.07);--tip-bg:#2c2c2c;
  --shadow-fly:0 8px 16px rgba(0,0,0,.37),0 0 2px rgba(0,0,0,.3);
  --shadow-dlg:0 32px 64px rgba(0,0,0,.37),0 2px 21px rgba(0,0,0,.3);
}

*{box-sizing:border-box;margin:0}
html,body,#root{height:100%}
html{background:transparent}
body{background:var(--solid);color:var(--fg);font:400 var(--fs)/1.4286 var(--font);-webkit-font-smoothing:antialiased;overflow:hidden;user-select:none;-webkit-user-select:none}
:root[data-fx=mica] body,:root[data-fx=tabbed] body,:root[data-fx=acrylic] body{background:transparent}
:root[data-fx=smoke] body{background:rgba(0,0,0,.62)}
input{user-select:text;-webkit-user-select:text}
button,input{font:inherit;color:inherit}
button{cursor:pointer;background:none;border:0;padding:0;-webkit-tap-highlight-color:transparent}
button:disabled{cursor:default}
:focus-visible{outline:2px solid var(--focus);outline-offset:1px;border-radius:4px}
html.theme-anim *{transition:background-color .25s,color .25s,border-color .25s!important}
::-webkit-scrollbar{width:8px}
::-webkit-scrollbar-thumb{background:var(--fg3);border-radius:4px;border:2px solid transparent;background-clip:content-box}

/* ---- Nút ---- */
.btn{height:32px;min-width:80px;padding:0 12px;border-radius:4px;display:inline-flex;align-items:center;justify-content:center;gap:8px;white-space:nowrap;background:var(--ctl);border:1px solid var(--ctl-stroke);border-bottom-color:var(--ctl-stroke-b);transition:background-color .083s linear}
.btn:hover:not(:disabled){background:var(--ctl-hover)}
.btn:active:not(:disabled){background:var(--ctl-press);color:var(--fg2)}
.btn.sm{height:28px;min-width:0;padding:0 10px}
.btn.accent{background:var(--accent);color:var(--on-accent);border-color:rgba(255,255,255,.08);border-bottom-color:rgba(0,0,0,.4)}
.btn.accent:hover:not(:disabled){background:color-mix(in srgb,var(--accent) 90%,transparent)}
.btn.accent:active:not(:disabled){background:color-mix(in srgb,var(--accent) 80%,transparent);color:var(--on-accent)}
.btn.danger{color:var(--err)}
.btn:disabled{color:var(--fgdis);background:var(--subtle-press);border-color:transparent}
.btn.accent:disabled{background:var(--acc-dis-bg);color:var(--acc-dis-fg)}
.ib{width:32px;height:32px;flex:none;border-radius:4px;display:grid;place-items:center;color:var(--fg2);transition:background-color .083s linear}
.ib:hover:not(:disabled){background:var(--subtle);color:var(--fg)}
.ib:active:not(:disabled){background:var(--subtle-press)}
.ib:disabled{color:var(--fgdis)}

/* ---- Bố cục ---- */
.app{height:100%;display:flex;flex-direction:column;position:relative;overflow:hidden}
main{flex:1;min-height:0;width:100%;display:flex;flex-direction:column;max-width:800px;margin:0 auto;padding:8px 24px 0}
.grow{flex:1;min-width:0}
.tag{display:inline-block;padding:0 6px;border-radius:4px;font-weight:600}
.tag.author{background:var(--info-bg);color:var(--accent-text)}
.tag.ai{background:var(--ai-bg);color:var(--ai-fg)}

/* ---- Thanh tiêu đề ---- */
.tb{flex:none;height:var(--tb);display:flex;align-items:stretch;font-size:12px;line-height:16px}
:root[data-fx=tabbed] .tb{background:var(--subtle)}
.tb-app{display:flex;align-items:center;gap:8px;padding-left:12px;pointer-events:none}
.tb-app span{white-space:nowrap}
.tb.idle .tb-app span{color:var(--fg3)}
.tb-fill{flex:1;min-width:24px}
.tb-gear{width:40px;display:grid;place-items:center;color:var(--fg2);transition:background-color .083s linear}
.tb-gear:hover,.tb-gear.on{background:var(--cap-hover);color:var(--fg)}
.tb-gear svg{transition:transform .3s var(--ease)}
.tb-gear.on svg{transform:rotate(90deg)}
.caps{display:flex}
.cap{width:46px;display:grid;place-items:center;color:var(--fg);transition:background-color .083s linear}
.cap:hover{background:var(--cap-hover)}
.cap:active{background:var(--subtle-press);color:var(--fg2)}
.cap.close:hover{background:#c42b1c;color:#fff}
.cap.close:active{background:#b22a1b;color:rgba(255,255,255,.7)}
.tb.idle .cap{color:var(--fg3)}
.cap svg{pointer-events:none}

/* ---- Thẻ (Card) ---- */
.sub{color:var(--fg2)}
.card{margin-top:8px;padding:16px;border-radius:8px;background:var(--card);border:1px solid var(--card-stroke)}
.card-h{display:flex;align-items:flex-start;gap:12px;margin-bottom:12px}
.cico{width:32px;height:32px;flex:none;display:grid;place-items:center;border-radius:4px;background:var(--info-bg);color:var(--accent-text)}
.card-h h2{font:600 var(--fs)/1.4286 var(--font)}
.card-h p{margin-top:2px;color:var(--fg2);font-size:var(--fs-c);line-height:1.33}
.badge{flex:none;min-height:20px;padding:0 8px;border-radius:10px;font-size:var(--fs-c);line-height:20px;font-weight:600;font-variant-numeric:tabular-nums;background:var(--subtle);color:var(--fg2)}

/* ---- Ô chọn nhiều trang ---- */
.picker{position:relative}
.pick{min-height:36px;display:flex;align-items:center;flex-wrap:wrap;gap:4px;padding:3px 3px 3px 8px;border-radius:4px;background:var(--ctl);border:1px solid var(--ctl-stroke);border-bottom-color:var(--ctl-stroke-b);cursor:text;transition:background-color .083s linear}
.pick:hover{background:var(--ctl-hover)}
.pick:focus-within{border-bottom-color:var(--accent);box-shadow:inset 0 -1px 0 var(--accent);background:var(--flyout)}
.pick.bad,.pick.bad:focus-within{border-bottom-color:var(--err);box-shadow:inset 0 -1px 0 var(--err)}
.pick input{flex:1;min-width:140px;height:28px;background:none;border:0;outline:0;padding:0 4px}
.pick input::placeholder{color:var(--fg2)}
.tok{min-height:26px;max-width:210px;display:inline-flex;align-items:center;gap:6px;padding:0 2px 0 4px;border-radius:4px;background:var(--subtle);border:1px solid var(--divider);animation:fade .2s var(--ease)}
.tl{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tx{width:20px;height:20px;border-radius:3px;display:grid;place-items:center;color:var(--fg2);flex:none}
.tx:hover{background:var(--subtle);color:var(--fg)}
.cv{width:28px;height:28px;border-radius:4px;display:grid;place-items:center;color:var(--fg2);flex:none}
.cv:hover{background:var(--subtle)}
.pnote{margin-top:6px;font-size:var(--fs-c);line-height:1.33;color:var(--fg2);animation:fade .2s}
.pnote.err{color:var(--err)}

.drop{list-style:none;position:fixed;z-index:60;padding:4px;max-height:320px;overflow:auto;background:var(--flyout);border:1px solid var(--flyout-stroke);border-radius:8px;box-shadow:var(--shadow-fly);transform-origin:top;animation:menu .167s var(--ease)}
.dh{display:flex;justify-content:space-between;padding:6px 10px 4px;font-size:var(--fs-c);line-height:1.33;color:var(--fg2);font-weight:600}
.cnt{font-variant-numeric:tabular-nums}
.dempty{padding:12px 10px;color:var(--fg2)}
.site{position:relative;display:flex;align-items:center;gap:10px;min-height:48px;padding:4px 6px 4px 10px;margin:2px 0;border-radius:4px;cursor:pointer}
.site.hi{background:var(--subtle)}
.site[aria-selected=true]{background:var(--subtle-press)}
.site[aria-selected=true].hi{background:var(--subtle)}
.site[aria-disabled=true]{opacity:.45;cursor:default}
.si{flex:1;min-width:0;display:flex;flex-direction:column}
.si b{font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.si small{color:var(--fg2);font-size:var(--fs-c);line-height:1.33;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.site .x{width:28px;height:28px;border-radius:4px;display:grid;place-items:center;color:var(--fg2);opacity:0;transition:opacity .1s}
.site:hover .x,.site.hi .x{opacity:1}
.site .x:hover{color:var(--err);background:var(--subtle)}
.plus{width:20px;height:20px;display:grid;place-items:center;color:var(--accent-text)}
.site.add .si b{color:var(--accent-text)}

.fav,.av{display:grid;place-items:center;flex:none;font-weight:600}
.fav{border-radius:4px}
.t0{background:var(--t0-bg);color:var(--t0-fg)}
.t1{background:var(--t1-bg);color:var(--t1-fg)}
.t2{background:var(--t2-bg);color:var(--t2-fg)}

/* ---- CheckBox ---- */
.cb{width:20px;height:20px;flex:none;border-radius:4px;display:grid;place-items:center;border:1px solid var(--fg2);color:transparent;transition:background-color .083s linear,border-color .083s linear}
.cb svg{transform:scale(.4);transition:transform .167s var(--ease)}
[aria-checked=true]>.cb,[aria-selected=true]>.cb{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}
[aria-checked=true]>.cb svg,[aria-selected=true]>.cb svg{transform:none}
button:hover:not(:disabled)>.cb:not(:is([aria-checked=true]>.cb)){background:var(--subtle)}

/* ---- Pivot (chọn trình duyệt) ---- */
.pivot{display:flex;gap:2px;margin-top:16px;overflow-x:auto;scrollbar-width:none}
.pivot::-webkit-scrollbar{display:none}
.pivot button{position:relative;height:36px;padding:0 12px;border-radius:4px;color:var(--fg2);white-space:nowrap;transition:background-color .083s linear,color .083s linear}
.pivot button:hover{background:var(--subtle);color:var(--fg)}
.pivot button[aria-selected=true]{color:var(--fg);font-weight:600}
.pivot button::after{content:"";position:absolute;left:12px;right:12px;bottom:1px;height:3px;border-radius:2px;background:var(--accent);transform:scaleX(0);transition:transform .2s var(--ease)}
.pivot button[aria-selected=true]::after{transform:scaleX(1)}

.infobar{display:flex;align-items:flex-start;gap:10px;margin-top:8px;padding:10px 12px;border-radius:4px;background:var(--info-bg);border:1px solid var(--card-stroke);font-size:var(--fs-c);line-height:1.33;color:var(--fg2);animation:fade .2s}
.infobar svg{flex:none;color:var(--accent-text);margin-top:-1px}

/* ---- Tìm kiếm ---- */
.bar{display:flex;align-items:center;gap:8px;margin:8px 0}
.search{flex:1;min-width:0;height:32px;display:flex;align-items:center;gap:8px;padding:0 10px 0 12px;border-radius:4px;background:var(--ctl);border:1px solid var(--ctl-stroke);border-bottom-color:var(--ctl-stroke-b);color:var(--fg2);cursor:text}
.search:hover{background:var(--ctl-hover)}
.search:focus-within{background:var(--flyout);border-bottom-color:var(--accent);box-shadow:inset 0 -1px 0 var(--accent)}
.search input{flex:1;min-width:0;background:none;border:0;outline:0;color:var(--fg)}
.search input::placeholder{color:var(--fg2)}

/* ---- Danh sách profile (ListView) ---- */
.list{list-style:none;padding:0 4px 12px;margin:0 -4px;flex:1;overflow:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:2px}
.list li{position:relative;display:flex;align-items:center;gap:4px;flex:none;padding-right:8px;border-radius:4px;animation:rise .3s var(--ease) both;animation-delay:calc(var(--i)*30ms)}
.list li:hover{background:var(--subtle)}
.list li.sel{background:var(--subtle-press)}
.list li.sel:hover{background:var(--subtle)}
.list li.sel::before{content:"";position:absolute;left:0;top:50%;width:3px;height:16px;margin-top:-8px;border-radius:2px;background:var(--accent)}
.rchk{width:40px;height:48px;flex:none;display:grid;place-items:center}
.row{flex:1;min-width:0;display:flex;align-items:center;gap:12px;padding:6px 8px 6px 0;border-radius:4px;text-align:left}
.avw{position:relative;flex:none}
.av{position:relative;overflow:hidden;width:40px;height:40px;border-radius:50%;font-size:16px;line-height:1}
.av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;animation:fade .3s}
.meta{flex:1;min-width:0;display:flex;flex-direction:column}
.meta b{font-weight:600}
.meta small{color:var(--fg2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.go{color:var(--accent-text);font-weight:600;opacity:0;transform:translateX(-4px);transition:opacity .15s,transform .2s var(--ease)}
.row:hover .go,.row:focus-visible .go{opacity:1;transform:none}
.dot{position:absolute;right:-2px;bottom:-2px;width:12px;height:12px;border-radius:50%;border:2px solid var(--solid);background:var(--ok)}
.dot.wait{background:var(--warn);animation:blink 1s ease-in-out infinite}
.pill{min-height:20px;padding:0 8px;display:inline-flex;align-items:center;border-radius:10px;font-size:var(--fs-c);white-space:nowrap;font-weight:600;animation:fade .2s}
.pill.live{background:var(--ok-bg);color:var(--ok)}
.pill.wait{background:var(--warn-bg);color:var(--warn)}
.cslot{flex:none;min-width:64px;display:flex;justify-content:flex-end}
.sitesbtn{height:28px;padding:0 8px;display:inline-flex;align-items:center;gap:6px;border-radius:4px;border:1px solid var(--divider);color:var(--fg2);font-variant-numeric:tabular-nums;transition:background-color .083s linear}
.sitesbtn:hover{background:var(--subtle);color:var(--fg)}
.sitesbtn.custom{background:var(--info-bg);color:var(--accent-text);border-color:transparent}

.sk{height:48px;margin:2px 0;border-radius:4px;background:linear-gradient(90deg,var(--subtle) 25%,var(--ctl-hover) 50%,var(--subtle) 75%);background-size:200% 100%;animation:shimmer 1.4s linear infinite}
.empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;padding-bottom:80px;animation:fade .3s}
.empty p{font:600 var(--fs)/1.4286 var(--font)}
.empty small{color:var(--fg2);max-width:46ch;word-break:break-word}
.empty .btn{margin-top:8px}

/* ---- Thanh lệnh dưới (CommandBar) ---- */
footer{flex:none;padding:10px 24px;background:var(--foot);border-top:1px solid var(--divider)}
footer>div{max-width:752px;margin:0 auto;display:flex;align-items:center;justify-content:flex-end;gap:8px}
.count{flex:1;min-width:0;color:var(--fg2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

/* ---- Thông báo (Toast) ---- */
.toastwrap{position:absolute;left:0;right:0;bottom:72px;z-index:90;display:flex;justify-content:center;padding:0 16px;pointer-events:none}
.toast{pointer-events:auto;cursor:pointer;display:flex;align-items:center;gap:10px;min-height:40px;max-width:min(460px,100%);padding:8px 16px 8px 12px;border-radius:6px;background:var(--flyout);border:1px solid var(--flyout-stroke);box-shadow:var(--shadow-fly);animation:snack .25s var(--ease) both;transition:opacity .18s linear,transform .18s var(--ease-in)}
.toast.out{opacity:0;transform:translateY(8px)}
.toast.err{background:var(--err-bg)}
.ticon{flex:none;display:grid;color:var(--ok)}
.toast.err .ticon{color:var(--err)}
.ttext{overflow:hidden;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;word-break:break-word}

/* ---- Tooltip ---- */
.tip{position:fixed;z-index:300;max-width:280px;padding:5px 10px;border-radius:4px;background:var(--tip-bg);border:1px solid var(--flyout-stroke);box-shadow:var(--shadow-fly);font-size:var(--fs-c);line-height:1.33;pointer-events:none;word-break:break-word;animation:fade .1s linear}

/* ---- Cài đặt (Flyout) ---- */
.panel{position:absolute;right:8px;top:var(--tb);bottom:8px;z-index:50;width:min(420px,calc(100% - 16px));display:flex;flex-direction:column;border-radius:8px;background:var(--flyout);border:1px solid var(--flyout-stroke);box-shadow:var(--shadow-fly);transform-origin:top right;outline:0;animation:pop .167s var(--ease)}
.ph{flex:none;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 12px 4px 16px}
.ph h2{font:600 var(--fs-h)/1.3 var(--font-d)}
.pb{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;padding:8px 16px 16px}
.grp+.grp{margin-top:20px}
.lbl{display:block;font-weight:600;margin-bottom:6px}
.note{margin-top:6px;color:var(--fg2);font-size:var(--fs-c);line-height:1.33}
.note.top{margin:-2px 0 8px}
.grp.line{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:16px;border-top:1px solid var(--divider)}
.grp.line.first{padding-top:0;border-top:0;margin-bottom:12px}
.grp.line .lbl{margin:0}
.chip{flex:none;width:20px;height:20px;border-radius:50%;border:1px solid var(--ctl-stroke-b)}

.seg{display:flex;gap:2px;padding:2px;border-radius:6px;background:var(--subtle);border:1px solid var(--divider)}
.seg button{position:relative;flex:1;min-height:30px;display:flex;align-items:center;justify-content:center;padding:0 10px;border-radius:4px;color:var(--fg2);white-space:nowrap;transition:background-color .083s linear}
.seg button:hover{background:var(--subtle)}
.seg button[aria-checked=true]{background:var(--flyout);color:var(--fg);box-shadow:0 1px 2px rgba(0,0,0,.12);border:1px solid var(--ctl-stroke)}
.seg button::after{content:"";position:absolute;left:50%;bottom:1px;width:16px;height:3px;margin-left:-8px;border-radius:2px;background:var(--accent);transform:scaleX(0);transition:transform .2s var(--ease)}
.seg button[aria-checked=true]::after{transform:scaleX(1)}

.switch{flex:none;position:relative;width:40px;height:20px;border-radius:10px;border:1px solid var(--fg2);background:transparent;transition:background-color .15s linear,border-color .15s linear}
.switch i{position:absolute;left:4px;top:50%;width:12px;height:12px;margin-top:-6px;border-radius:50%;background:var(--fg2);transition:transform .2s var(--ease),background-color .15s linear,width .1s,height .1s}
.switch:hover:not(:disabled) i{width:14px;height:14px;margin-top:-7px;left:3px}
.switch[aria-checked=true]{background:var(--accent);border-color:var(--accent)}
.switch[aria-checked=true] i{background:var(--on-accent);transform:translateX(20px)}
.switch[aria-checked=true]:hover i{transform:translateX(19px)}

.swatches{display:grid;grid-template-columns:repeat(8,1fr);gap:4px;transition:opacity .15s}
.swatches.off{opacity:.4}
.sw{aspect-ratio:1;min-width:0;border-radius:4px;display:grid;place-items:center;border:1px solid rgba(128,128,128,.25);transition:transform .1s var(--ease)}
.sw:hover:not(:disabled){transform:scale(1.1)}
.sw[aria-checked=true]{outline:2px solid var(--fg);outline-offset:1px}

.fxs{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.fx{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:6px;padding:8px;border-radius:8px;text-align:left;background:var(--card);border:1px solid var(--card-stroke);transition:background-color .083s linear,border-color .083s linear}
.fx:hover:not(:disabled){background:var(--subtle)}
.fx[aria-checked=true]{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
.fx:disabled{opacity:.5;cursor:default}
.fxt{display:flex;align-items:center;flex-wrap:wrap;gap:6px}
.fxt b{font-weight:600}
.fxt em{font-style:normal;font-size:var(--fs-c);font-weight:600;line-height:1.33;padding:0 8px;border-radius:10px;background:var(--info-bg);color:var(--accent-text)}
.fxt em.warn{background:var(--warn-bg);color:var(--warn)}
.fx small{color:var(--fg2);font-size:var(--fs-c);line-height:1.33}
.fxchk{position:absolute;right:14px;top:14px;width:20px;height:20px;border-radius:50%;display:grid;place-items:center;background:var(--accent);color:var(--on-accent);animation:fade .15s}
.fxp{position:relative;display:block;width:100%;height:76px;border-radius:4px;overflow:hidden;background:linear-gradient(115deg,#2f6fe0 0%,#7b4cc2 52%,#f0775a 100%)}
.fxw{position:absolute;left:14%;right:0;top:20%;bottom:0;border-radius:5px 0 0 0;display:block;padding:8px 0 0 10px}
.fxbar{position:absolute;left:0;right:0;top:0;height:7px;background:rgba(0,0,0,.18)}
.fxl{display:block;height:4px;border-radius:2px;background:rgba(255,255,255,.28);margin-top:6px}
.fxl.l1{width:60%;margin-top:10px}.fxl.l2{width:40%}.fxl.l3{width:50%}
.fxp-mica .fxw{background:rgba(58,46,48,.84)}
.fxp-tabbed .fxw{background:rgba(48,44,96,.7)}
.fxp-tabbed .fxbar{background:rgba(0,0,0,.3)}
.fxp-acrylic .fxw{background:rgba(120,96,200,.32);backdrop-filter:blur(6px)}
.fxp-acrylic .fxbar{background:rgba(255,255,255,.12)}
.fxp-smoke{background:linear-gradient(115deg,#1e3c7a 0%,#4a2b6e 52%,#7a3a2c 100%)}
.fxp-smoke::before{content:"";position:absolute;inset:0;background:rgba(0,0,0,.55)}
.fxp-smoke .fxw{left:16%;right:16%;top:22%;bottom:auto;height:46px;padding-top:6px;border-radius:5px;background:#2b2b2b;box-shadow:0 6px 14px rgba(0,0,0,.5)}
.fxp-smoke .fxbar{display:none}
.fxp-smoke .fxl{margin-top:5px}.fxp-smoke .fxl.l1{margin-top:4px}.fxp-smoke .fxl.l3{display:none}
.orb{position:absolute;display:block;border-radius:50%;filter:blur(7px)}
.orb.o1{width:30px;height:30px;left:26%;top:40%;background:#e8b923}
.orb.o2{width:26px;height:26px;right:14%;top:52%;background:#13b97a}
.orb.o3{width:34px;height:34px;left:24%;top:46%;background:rgba(180,120,100,.55)}
.orb.o4{width:30px;height:30px;right:12%;top:36%;background:rgba(90,130,120,.5)}

.opts{display:grid;gap:2px}
.opt{display:flex;gap:12px;align-items:flex-start;text-align:left;padding:8px 10px;border-radius:4px;transition:background-color .083s linear}
.opt:hover{background:var(--subtle)}
.opt b{display:block;font-weight:400}
.opt small{color:var(--fg2);font-size:var(--fs-c);line-height:1.33}
.radio{width:20px;height:20px;flex:none;margin-top:0;position:relative;border-radius:50%;border:1px solid var(--fg2);transition:border-color .1s,background-color .1s}
.radio::after{content:"";position:absolute;inset:4px;border-radius:50%;background:var(--on-accent);transform:scale(0);transition:transform .167s var(--ease)}
.opt[aria-checked=true] .radio{background:var(--accent);border-color:var(--accent)}
.opt[aria-checked=true] .radio::after{transform:scale(1)}

.about{margin-top:20px;padding-top:16px;border-top:1px solid var(--divider)}
.aboutcard{display:flex;align-items:center;gap:12px;margin-bottom:8px}
.aboutcard b{display:block;font-weight:600;font-size:var(--fs-l)}
.aboutcard small{color:var(--fg2);font-size:var(--fs-c)}
.facts{margin:0}
.facts div{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:36px;border-top:1px solid var(--divider)}
.facts dt{color:var(--fg2)}
.facts dd{margin:0;text-align:right}

/* ---- Hộp thoại (ContentDialog) ---- */
.scrim{position:absolute;inset:var(--tb) 0 0 0;z-index:40;display:grid;place-items:center;padding:24px;background:var(--scrim);animation:fade .167s linear}
.modal{width:min(520px,100%);max-height:100%;display:flex;flex-direction:column;background:var(--flyout);border:1px solid var(--flyout-stroke);border-radius:8px;box-shadow:var(--shadow-dlg);outline:0;animation:dlg .25s var(--ease)}
.mh{padding:24px 24px 8px}
.mh h2{font:600 var(--fs-h)/1.3 var(--font-d)}
.mb{padding:8px 24px 24px;overflow:auto;min-height:0}
.mb .mt{margin-top:16px}
.mf{display:flex;justify-content:flex-end;gap:8px;padding:24px;background:var(--dlg-foot);border-top:1px solid var(--divider);border-radius:0 0 8px 8px}
.mf .btn{min-width:120px}

@keyframes fade{from{opacity:0}}
@keyframes rise{from{opacity:0;transform:translateY(8px)}}
@keyframes pop{from{opacity:0;transform:scale(.97) translateY(-6px)}}
@keyframes menu{from{opacity:0;transform:scaleY(.94)}}
@keyframes dlg{from{opacity:0;transform:scale(1.04)}}
@keyframes snack{from{opacity:0;transform:translateY(12px)}}
@keyframes shimmer{to{background-position:-200% 0}}
@keyframes blink{50%{opacity:.4}}

@media (max-width:640px){main{padding:8px 12px 0}footer{padding:10px 12px}.count,.pill,.go{display:none}.cslot{min-width:0}.btn{min-width:0}}
@media (prefers-reduced-motion:reduce){*,::before,::after{animation-duration:.01ms!important;animation-delay:0ms!important;transition-duration:.01ms!important}}
`;

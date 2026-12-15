const { chromium } = require('playwright');
const pages=['index','student','quest-intro','quest-process','quest-evaluation','quest-conclusion','results','teacher','builder','journal'];
(async()=>{
 const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1366,height:900}});
 await p.route(/^https?:\/\//,r=>r.abort());
 const out={};
 for(const n of pages){
  await p.goto('file://'+require('path').resolve(__dirname,'../docs')+'/'+n+'.html'); await p.waitForTimeout(200);
  const contrast=await p.evaluate(()=>{
   function rgb(s){const m=s.match(/rgba?\(([^)]+)\)/);if(!m)return null;const a=m[1].split(',').map(x=>parseFloat(x));return {r:a[0],g:a[1],b:a[2],a:a.length>3?a[3]:1}}
   function lum(c){const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b)}
   function bg(el){let layers=[];while(el){const cs=getComputedStyle(el);if(cs.backgroundImage&&cs.backgroundImage!=='none')return {unknown:true};const c=rgb(cs.backgroundColor);if(c&&c.a>0){layers.push(c);if(c.a>=1)break}el=el.parentElement}
     let res={r:255,g:255,b:255};for(let i=layers.length-1;i>=0;i--){const c=layers[i];res={r:c.r*c.a+res.r*(1-c.a),g:c.g*c.a+res.g*(1-c.a),b:c.b*c.a+res.b*(1-c.a)}}return res}
   const fails=[];let checked=0,unknown=0;
   const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let t;const seen=new Set();
   while(t=w.nextNode()){const s=t.textContent.trim();if(!s)continue;const el=t.parentElement;if(seen.has(el))continue;seen.add(el);
     const cs=getComputedStyle(el);if(cs.visibility==='hidden'||cs.display==='none'||el.offsetParent===null&&cs.position!=='fixed')continue;
     if(el.closest('#demo-toast'))continue;
     const r=el.getBoundingClientRect();if(r.width===0||r.height===0)continue;
     const fg=rgb(cs.color);const B=bg(el);if(B.unknown){unknown++;continue}
     let F=fg;if(fg.a<1)F={r:fg.r*fg.a+B.r*(1-fg.a),g:fg.g*fg.a+B.g*(1-fg.a),b:fg.b*fg.a+B.b*(1-fg.a)};
     const L1=lum(F),L2=lum(B);const ratio=(Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05);
     const size=parseFloat(cs.fontSize),bold=parseInt(cs.fontWeight)>=700;const large=size>=24||(bold&&size>=18.66);
     const need=large?3:4.5;checked++;
     if(ratio<need)fails.push({text:s.slice(0,40),ratio:+ratio.toFixed(2),need,size,cls:el.className.toString().slice(0,30)});}
   return {checked,unknown,fails};
  });
  // keyboard
  const inter=await p.evaluate(()=>{const els=[...document.querySelectorAll('a[href],button,input,select,textarea,[tabindex],[onclick],[data-stars] *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden'});
    return {total:els.length,neg:els.filter(e=>e.tabIndex<0).map(e=>e.outerHTML.slice(0,80))}});
  let focused=0,noVisible=[];const seen=new Set();
  for(let i=0;i<120;i++){await p.keyboard.press('Tab');
   const info=await p.evaluate(()=>{const e=document.activeElement;if(!e||e===document.body)return null;const cs=getComputedStyle(e);
     const sib=e.nextElementSibling?getComputedStyle(e.nextElementSibling):null;const vis=(cs.outlineStyle!=='none'&&parseFloat(cs.outlineWidth)>0)||cs.boxShadow!=='none'||(sib&&sib.outlineStyle!=='none'&&parseFloat(sib.outlineWidth)>0);return {id:e.outerHTML.slice(0,70),vis}});
   if(!info)continue; if(seen.has(info.id))break; seen.add(info.id); focused++; if(!info.vis)noVisible.push(info.id);}
  out[n]={contrast,inter,focused,noVisible:noVisible.slice(0,8),noVisibleCount:noVisible.length};
 }
 console.log(JSON.stringify(out,null,1)); await b.close();})();

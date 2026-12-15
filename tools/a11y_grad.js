const { chromium } = require('playwright');
const sharp=require('sharp');
(async()=>{
 const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1366,height:900}});
 await p.route(/^https?:\/\//,r=>r.abort());
 const res=[];
 for(const n of ['index','student','teacher','quest-intro','quest-process','quest-evaluation','quest-conclusion']){
  await p.goto('file://'+require('path').resolve(__dirname,'../docs')+'/'+n+'.html'); await p.waitForTimeout(200);
  const items=await p.evaluate(()=>{
    function hasImg(el){while(el){const cs=getComputedStyle(el);if(cs.backgroundImage!=='none')return true;const m=cs.backgroundColor.match(/rgba?\(([^)]+)\)/);if(m){const a=m[1].split(',');if(a.length<4||parseFloat(a[3])>=1)return false}el=el.parentElement}return false}
    const out=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let t;const seen=new Set();
    while(t=w.nextNode()){const s=t.textContent.trim();if(!s)continue;const el=t.parentElement;if(seen.has(el))continue;seen.add(el);
      const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;if(!hasImg(el))continue;const cs=getComputedStyle(el);
      out.push({s:s.slice(0,30),x:r.x+scrollX,y:r.y+scrollY,w:r.width,h:r.height,color:cs.color,size:parseFloat(cs.fontSize),wt:parseInt(cs.fontWeight)});}
    return out});
  await p.addStyleTag({content:'*{color:transparent!important;text-shadow:none!important} svg,img{visibility:hidden!important}'});
  const buf=await p.screenshot({fullPage:true});
  const img=sharp(buf); const meta=await img.metadata(); const raw=await img.raw().toBuffer();
  const L=(r,g,b)=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b)};
  for(const it of items){const m=it.color.match(/[\d.]+/g).map(Number);const lf=L(m[0],m[1],m[2]);let arr=[];
    for(let yy=Math.floor(it.y);yy<it.y+it.h;yy+=2)for(let xx=Math.floor(it.x);xx<it.x+it.w;xx+=2){const i=(yy*meta.width+xx)*meta.channels;if(i<0||i>=raw.length)continue;const lb=L(raw[i],raw[i+1],raw[i+2]);const cr=(Math.max(lf,lb)+.05)/(Math.min(lf,lb)+.05);arr.push(cr)}
    arr.sort((a,b)=>a-b);const worst=arr[Math.floor(arr.length*0.1)]||99;
    const large=it.size>=24||(it.wt>=700&&it.size>=18.66);res.push({page:n,text:it.s,ratio:+worst.toFixed(2),need:large?3:4.5});}
 }
 console.log(JSON.stringify(res.filter(r=>r.ratio<r.need),null,0)); console.log('total',res.length,'fails',res.filter(r=>r.ratio<r.need).length);
 await b.close();})();

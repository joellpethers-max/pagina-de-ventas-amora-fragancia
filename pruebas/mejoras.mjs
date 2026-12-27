// Actualizar recortes: cambia solo la foto, respeta precio y datos, y no toca un perfume al que ya le cambiaron la foto. Uso: node mejoras.mjs [puerto]
import {createRequire} from 'module';import fs from 'fs';const {chromium}=createRequire(import.meta.url)('playwright');fs.mkdirSync('shots',{recursive:true});
const pu=process.argv[2]||'8123',ck=(n,c)=>{console.log(c?'ok   ':'FALLA',n);if(!c)process.exitCode=1},b=await chromium.launch(),c=await b.newContext({reducedMotion:'reduce',viewport:{width:390,height:800}}),p=await c.newPage(),errs=[];p.setDefaultTimeout(15000);p.on('pageerror',e=>errs.push(e.message));
await p.route(/fonts\./,r=>r.abort());await p.route('**/js/config.js',r=>r.fulfill({contentType:'text/javascript',body:'export const CONFIG={firebase:null,admins:[]}'}));
const M=JSON.parse(fs.readFileSync(new URL('../carga/mejoras.json',import.meta.url))),de=x=>fs.statSync(new URL('../carga/'+x,import.meta.url)).size;
ck(M.length+' recortes con sus archivos, sin repetir',new Set(M.map(m=>m.id)).size===M.length&&M.every(m=>m.de&&(de(m.archivo+'.webp')+de(m.archivo+'.png'))*4/3<900000));
let falsa=[];await p.route('**/carga/mejoras.json',r=>r.fulfill({json:falsa}));
const ir=async()=>{await p.goto(`http://localhost:${pu}/`);await p.waitForSelector('.colec')},panel=async()=>{await p.evaluate(()=>document.querySelector('#btn-admin').click());await p.click('[data-tab=productos]');await p.waitForSelector('#regs .reg')},tienda=f=>p.evaluate(f=>{const k=Object.keys(localStorage).find(k=>/tienda/.test(k)),t=JSON.parse(localStorage[k]);if(f){const v=t.productos.filter(x=>/^V/.test(x.id));v.forEach((x,i)=>{x.precio=1000*(i+1)});localStorage[k]=JSON.stringify(t)}return t.productos.filter(x=>/^V/.test(x.id))},f);
await ir();await panel();await p.click('[data-cargar]');await p.click('[data-todos]');for(const i of[0,1,2])await p.locator('.carga input').nth(i).check();await p.click('[data-ok]');await p.waitForSelector('dialog[open]',{state:'detached'});
const a=await tienda(true);ck('hay 3 cargados',a.length===3);falsa=a.map((x,i)=>({id:x.id,de:i<2?x.hd:'OTRAFOTO',archivo:M[i].archivo}));
await ir();await panel();await p.waitForSelector('[data-pulir]');ck('ofrece solo los que siguen con la misma foto',/Hay 2 recortes nuevos/.test(await p.textContent('#cargas')));
await p.click('[data-pulir]');await p.waitForSelector('.carga');await p.waitForTimeout(800);for(const w of[320,390,1280]){await p.setViewportSize({width:w,height:800});ck(w+' entra',await p.evaluate(()=>{const d=document.querySelector('dialog[open]');return d.scrollWidth<=d.clientWidth+1}))}await p.setViewportSize({width:390,height:800});await p.screenshot({path:'shots/mej.png'});
await p.click('[data-ok]');await p.waitForSelector('dialog[open]',{state:'detached'});const z=await tienda();
ck('cambia la foto de esos 2',[0,1].every(i=>z[i].hd!==a[i].hd&&z[i].foto!==a[i].foto));ck('no toca el que tiene otra foto',z[2].hd===a[2].hd);
ck('precio y datos iguales',a.every((x,i)=>JSON.stringify({...x,foto:0,hd:0})===JSON.stringify({...z[i],foto:0,hd:0})));
ck('no lo vuelve a ofrecer',!(await p.locator('[data-pulir]').count()));ck('sin errores '+errs.join(' | '),!errs.length);await b.close();

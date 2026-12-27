// Carga de los perfumes preparados en carga/: se eligen, se suben con foto y ficha, y se ven con “Consultar precio”. Uso: node carga.mjs [puerto]
import {createRequire} from 'module';import fs from 'fs';const {chromium}=createRequire(import.meta.url)('playwright');fs.mkdirSync('shots',{recursive:true});
const pu=process.argv[2]||'8123',ck=(n,c)=>{console.log(c?'ok   ':'FALLA',n);if(!c)process.exitCode=1},b=await chromium.launch(),c=await b.newContext({reducedMotion:'reduce',viewport:{width:390,height:800}}),p=await c.newPage(),errs=[];p.setDefaultTimeout(15000);p.on('pageerror',e=>errs.push(e.message));
await p.route(/fonts\./,r=>r.abort());await p.route('**/js/config.js',r=>r.fulfill({contentType:'text/javascript',body:'export const CONFIG={firebase:null,admins:[]}'}));
const L=JSON.parse(fs.readFileSync(new URL('../carga/perfumes.json',import.meta.url))),de=x=>fs.statSync(new URL('../carga/'+x,import.meta.url)).size;
ck(L.length+' fichas completas, sin repetir',L.every(x=>x.nombre&&x.marca&&x.salida&&x.corazon&&x.siente&&x.momento&&x.genero)&&new Set(L.map(x=>x.id)).size===L.length);
ck('las fotos entran en la base',L.every(x=>(de(x.archivo+'.webp')+de(x.archivo+'.png'))*4/3<900000));
const ir=async()=>{await p.goto(`http://localhost:${pu}/`);await p.waitForSelector('.colec')},panel=async()=>{await p.evaluate(()=>document.querySelector('#btn-admin').click());await p.click('[data-tab=productos]');await p.waitForSelector('#regs .reg')},n=()=>p.locator('#regs .reg').count();
await ir();await panel();const antes=await n();await p.click('[data-cargar]');await p.waitForSelector('.carga');const q=await p.locator('.carga input').count();ck('ofrece los '+q,q>40);
await p.waitForTimeout(800);for(const w of[320,390,1280]){await p.setViewportSize({width:w,height:800});ck(w+' entra',await p.evaluate(()=>{const d=document.querySelector('dialog[open]');return d.scrollWidth<=d.clientWidth+1}));await p.waitForTimeout(300);await p.screenshot({path:`shots/cg${w}.png`})}
await p.setViewportSize({width:390,height:800});await p.click('[data-todos]');ck('sin elegir no carga',await p.isDisabled('[data-ok]'));
for(const i of[0,1])await p.locator('.carga input').nth(i).check();await p.click('[data-ok]');await p.waitForSelector('dialog[open]',{state:'detached'});ck('carga solo los elegidos',await n()===antes+2);
await p.evaluate(()=>localStorage.removeItem('amora.carga.1'));await ir();await panel();await p.waitForSelector('[data-cargar]');ck('no los vuelve a ofrecer',(await p.textContent('#cargas')).includes(`Hay ${q-2} perfumes listos`));
await p.click('[data-cargar]');await p.click('[data-ok]');await p.waitForSelector('dialog[open]',{state:'detached',timeout:60000});ck('carga el resto',await n()===antes+q&&!(await p.locator('[data-cargar]').count()));
await p.evaluate(()=>localStorage.setItem('amora.carga.1','1'));await p.evaluate(()=>{const k=Object.keys(localStorage).find(k=>/tienda/.test(k)),t=JSON.parse(localStorage[k]);t.productos=t.productos.filter(x=>x.id!=='VSANTAL33'&&x.id!=='VAFEEF');localStorage[k]=JSON.stringify(t)});await ir();await panel();await p.waitForSelector('[data-cargar]');ck('quien ya cargó ve solo la tanda nueva',/Hay 1 perfume listo/.test(await p.textContent('#cargas')));
await ir();const t=p.locator('.colec .prod',{hasText:L[0].nombre}).first();
for(const w of[320,390,1280]){await p.setViewportSize({width:w,height:800});ck(w+' tienda sin desborde',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}
await p.setViewportSize({width:1280,height:900});await p.locator('.colec').scrollIntoViewIfNeeded();await p.waitForTimeout(2500);await p.screenshot({path:'shots/cgt.png'});
await p.locator('#col-mas').click();await p.waitForTimeout(400);
ck('se ve con consultar precio',await t.count()>0&&/Consultar precio/.test(await t.textContent()));
await p.evaluate(()=>{window.open=u=>{window.__u=u}});await t.locator('.suma').click();ck('consulta por WhatsApp a Paraguay',/595976461032/.test(await p.evaluate(()=>window.__u))&&/precio/.test(decodeURIComponent(await p.evaluate(()=>window.__u))));
await t.locator('[data-ver]').first().click();await p.waitForSelector('.compra');await p.waitForTimeout(2500);ck('la ficha tambien',/Consultar precio/.test(await p.textContent('.compra')));await p.screenshot({path:'shots/cgf.png'});
ck('sin errores '+errs.join(' | '),!errs.length);await b.close();

const fs = require('fs'), vm = require('vm'), assert = require('assert');
class Element {
 constructor(){ this.hidden=false; this.children=[]; this.dataset={}; this.attributes={}; this.listeners={}; this.value=''; this.validity={valid:true}; this.classList={toggle(){}}; }
 append(...children){this.children.push(...children);}
 appendChild(el){this.children.push(el);}
 replaceChildren(){this.children=[];}
 setAttribute(k,v){this.attributes[k]=v;}
 removeAttribute(k){delete this.attributes[k];}
 addEventListener(k,v){this.listeners[k]=v;}
 focus(){}
 querySelectorAll(s){return s==='input'?inputs:s==='.error'?errFields:[];}
 querySelector(s){return inputs.find(e=>e.attributes['aria-invalid']==='true')||null;}
 reset(){inputs.forEach(e=>e.value='');}
}
const html=fs.readFileSync('index.html','utf8');
const ids=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
const inputs=['student-name','student-id','email','project-title'].map(id=>ids[id]);
const errFields=['name-error','id-error','email-error','title-error'].map(id=>ids[id]);
const steps=[1,2,3,4].map(n=>{const el=new Element();el.dataset.step=String(n);return el;});
const store={};
const context=vm.createContext({console,document:{getElementById:id=>ids[id],querySelectorAll:()=>steps,createElement:()=>new Element()},window:{addEventListener(){}},localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v}});
vm.runInContext(fs.readFileSync('script.js','utf8'),context);
const run=s=>vm.runInContext(s,context);
const clickCard=n=>ids.choices.children[n].children[3].listeners.click();
const check=(name,fn)=>{fn();console.log('PASS',name)};
check('initial course cards',()=>assert.equal(ids.choices.children.length,3));
clickCard(0);
check('filtered lecturers',()=>{assert.equal(ids.choices.children.length,2);assert.match(ids.choices.children[1].children[1].textContent,/سارة/)});
clickCard(0);
check('specific days',()=>assert.equal(ids.choices.children.length,2));
clickCard(0);
check('18 periods and correct break',()=>{assert.equal(run('generateSlots().length'),18);assert.equal(ids.slots.children.length,19);assert.equal(run("generateSlots().some(s=>s.start==='11:00')"),false);assert.equal(run("generateSlots().some(s=>s.start==='12:00')"),true)});
ids.slots.children[0].listeners.click();
check('selection shows form',()=>assert.equal(ids['booking-form'].hidden,false));
function submit(){ids['booking-form'].listeners.submit({preventDefault(){}})}
check('blank and invalid fields rejected',()=>{submit();assert.equal(inputs.filter(e=>e.attributes['aria-invalid']==='true').length,4);assert.equal(run('loadBookings().length'),0);inputs[0].value='Name 1';inputs[1].value='12345678';inputs[2].value='bad@email';inputs[3].value='    ';submit();assert.equal(inputs.filter(e=>e.attributes['aria-invalid']==='true').length,4);assert.equal(run('loadBookings().length'),0)});
function valid(){['أحمد محمد علي','1320000000','student@example.com','نظام إدارة المكتبة'].forEach((v,i)=>inputs[i].value=v)}
check('valid booking, JSON stored, disabled slot',()=>{valid();submit();assert.equal(run('loadBookings().length'),1);assert.equal(ids.success.hidden,false);assert.equal(ids.slots.children[0].disabled,true)});
check('persistent storage through state reset',()=>{run('showStep(1)');clickCard(0);clickCard(0);clickCard(0);assert.equal(ids.slots.children[0].disabled,true)});
check('same lecturer different course conflict',()=>{run('showStep(1)');clickCard(2);clickCard(0);clickCard(0);assert.equal(ids.slots.children[0].disabled,true)});
check('different dates independent',()=>{run('showStep(3)');clickCard(1);assert.equal(ids.slots.children[0].disabled,false)});
check('different lecturers independent',()=>{run('showStep(1)');clickCard(0);clickCard(1);clickCard(0);assert.equal(ids.slots.children[0].disabled,false)});
check('duplicate detected at submission',()=>{ids.slots.children[0].listeners.click();valid();run("let b=loadBookings(); b.push({lecturerId:selectedLecturer.id,day:selectedDay,start:'08:00',end:'08:20'});localStorage.setItem(storageKey,JSON.stringify(b));");submit();assert.equal(run('loadBookings().length'),2);assert.match(ids.message.textContent,/مسبقاً/)});
check('changed break avoids overlaps',()=>{assert(run("settings.breakStart='11:10';settings.breakEnd='11:50';generateSlots().every(s=>toMinutes(s.end)<=670||toMinutes(s.start)>=710)"));});
console.log('RESULT: 11/11 checks passed. DOM/storage simulated; no browser render or layout verified.');

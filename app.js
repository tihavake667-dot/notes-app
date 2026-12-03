(function(){
'use strict';
const KEY='notes-v1', $=s=>document.querySelector(s);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
let db;
try{db=JSON.parse(localStorage.getItem(KEY))}catch(e){}
if(!db||!db.pages){
  const a=uid();
  db={pages:{},theme:null,current:a};
  db.pages[a]={id:a,parent:null,title:'مرحباً 👋',tags:['بداية'],open:true,body:'<h2>أهلاً بك في ملاحظاتي</h2><p>صفحات متداخلة، وسوم، بحث سريع، وتعمل بدون إنترنت.</p><div class="todo"><input type="checkbox"><span class="t">جرّب مهمة جديدة</span></div><ul><li>قائمة نقطية</li></ul>',updated:Date.now()};
}
let activeTag=null,saveTimer=null;
const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(db));setStatus('محفوظ')}catch(e){setStatus('تعذر الحفظ!')}};
const setStatus=t=>$('#status').textContent=t;
const plain=h=>{const d=document.createElement('div');d.innerHTML=h;return d.textContent.replace(/\s+/g,' ').trim()};
// ---- search index ----
let index=null;
const norm=s=>s.toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[إأآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه');
function buildIndex(){index={};for(const p of Object.values(db.pages))indexPage(p)}
function indexPage(p){p._t=norm(p.title+' '+p.tags.join(' ')+' '+plain(p.body))}
function reindex(p){indexPage(p)}
function search(q){
  const ws=norm(q).split(/\s+/).filter(Boolean);
  return Object.values(db.pages).filter(p=>{if(!p._t)indexPage(p);return ws.every(w=>p._t.includes(w))}).sort((a,b)=>b.updated-a.updated).slice(0,50);
}
// ---- tree ----
const kids=id=>Object.values(db.pages).filter(p=>p.parent===id).sort((a,b)=>(a.order||0)-(b.order||0)||a.updated-b.updated);
function renderTree(){
  const t=$('#tree');t.innerHTML='';
  const walk=(pid,depth)=>{
    for(const p of kids(pid)){
      if(activeTag&&!p.tags.includes(activeTag)&&!descHas(p,activeTag))continue;
      const k=kids(p.id),n=document.createElement('div');
      n.className='node'+(p.id===db.current?' sel':'');n.style.paddingInlineStart=(depth*16+4)+'px';
      n.innerHTML='<button class="tog"></button><span class="name"></span><button class="add" title="صفحة فرعية">＋</button>';
      const tog=n.querySelector('.tog');tog.textContent=k.length?(p.open?'▾':'◂'):'•';
      tog.onclick=e=>{e.stopPropagation();p.open=!p.open;persist();renderTree()};
      n.querySelector('.name').textContent=p.title||'بدون عنوان';
      n.querySelector('.add').onclick=e=>{e.stopPropagation();newPage(p.id)};
      n.onclick=()=>{openPage(p.id);closeSide()};
      t.appendChild(n);
      if(p.open||activeTag)walk(p.id,depth+1);
    }
  };
  walk(null,0);
}
function descHas(p,tag){return kids(p.id).some(c=>c.tags.includes(tag)||descHas(c,tag))}
function renderTagFilter(){
  const all=[...new Set(Object.values(db.pages).flatMap(p=>p.tags))].sort();
  const f=$('#tagFilter');f.innerHTML='';
  all.forEach(tg=>{const s=document.createElement('span');s.className='tag'+(tg===activeTag?' on':'');s.textContent='#'+tg;s.onclick=()=>{activeTag=activeTag===tg?null:tg;renderTagFilter();renderTree()};f.appendChild(s)});
}
// ---- pages ----
function newPage(parent){
  const id=uid();db.pages[id]={id,parent:parent||null,title:'',tags:[],open:true,body:'',updated:Date.now()};
  if(parent)db.pages[parent].open=true;
  persist();openPage(id);$('#title').focus();closeSide();
}
function openPage(id){
  if(!db.pages[id]){db.current=null}else db.current=id;
  const p=db.pages[db.current];
  $('#pageView').hidden=!p;$('#empty').hidden=!!p;
  if(p){
    $('#title').value=p.title;$('#editor').innerHTML=p.body;
    renderTags(p);
    const c=[];let x=p;while(x){c.unshift(x.title||'بدون عنوان');x=x.parent?db.pages[x.parent]:null}
    $('#crumbs').textContent=c.join(' ‹ ');
  }else $('#crumbs').textContent='';
  persist();renderTree();renderTagFilter();
}
function renderTags(p){
  const w=$('#tags');w.innerHTML='';
  p.tags.forEach(tg=>{const s=document.createElement('span');s.className='tag';s.textContent='#'+tg;const x=document.createElement('span');x.className='x';x.textContent='✕';x.onclick=()=>{p.tags=p.tags.filter(t=>t!==tg);touch(p);renderTags(p);renderTagFilter()};s.appendChild(x);w.appendChild(s)});
}
function touch(p){p.updated=Date.now();reindex(p);setStatus('جارٍ الحفظ…');clearTimeout(saveTimer);saveTimer=setTimeout(persist,400)}
function cur(){return db.pages[db.current]}
function delPage(id){
  const ids=[];const go=i=>{ids.push(i);kids(i).forEach(k=>go(k.id))};go(id);
  if(!confirm('حذف هذه الصفحة وصفحاتها الفرعية ('+ids.length+')؟'))return;
  const par=db.pages[id].parent;ids.forEach(i=>delete db.pages[i]);
  openPage(par&&db.pages[par]?par:(Object.keys(db.pages)[0]||null));
}
// ---- editor ----
const ed=$('#editor');
ed.addEventListener('input',()=>{const p=cur();if(!p)return;p.body=ed.innerHTML;touch(p)});
ed.addEventListener('change',e=>{
  if(e.target.matches('.todo input')){
    const t=e.target;t.checked?t.setAttribute('checked',''):t.removeAttribute('checked');
    t.parentElement.classList.toggle('done',t.checked);
    const p=cur();p.body=ed.innerHTML;touch(p);
  }
});
ed.addEventListener('keydown',e=>{
  if(e.key==='Enter'){
    const sel=getSelection();let n=sel.anchorNode;
    const td=n&&(n.nodeType===1?n:n.parentElement).closest('.todo');
    if(td){
      e.preventDefault();
      if(!td.textContent.trim()){const d=document.createElement('div');d.innerHTML='<br>';td.replaceWith(d);setCaret(d);}
      else{const nt=mkTodo('');td.after(nt);setCaret(nt.querySelector('.t'))}
      const p=cur();p.body=ed.innerHTML;touch(p);
    }
  }
});
function mkTodo(txt){const d=document.createElement('div');d.className='todo';d.innerHTML='<input type="checkbox"><span class="t"></span>';d.querySelector('.t').innerHTML=txt||'<br>';return d}
function setCaret(el){const r=document.createRange();r.selectNodeContents(el);r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r);el.focus&&el.focus()}
function blockOf(){let n=getSelection().anchorNode;if(!n)return null;n=n.nodeType===1?n:n.parentElement;while(n&&n.parentElement!==ed)n=n.parentElement;return n}
function run(cmd){
  const p=cur();if(!p&&cmd!=='addchild')return;
  if(cmd==='addchild')return p?newPage(p.id):newPage(null);
  if(cmd==='delete')return delPage(p.id);
  ed.focus();
  if(cmd==='bold')document.execCommand('bold');
  else if(cmd==='italic')document.execCommand('italic');
  else if(cmd==='ul')document.execCommand('insertUnorderedList');
  else if(cmd==='ol')document.execCommand('insertOrderedList');
  else if(cmd==='h1'||cmd==='h2'||cmd==='p')document.execCommand('formatBlock',false,cmd==='p'?'p':cmd);
  else if(cmd==='todo'){
    const b=blockOf();const t=mkTodo(b&&b.textContent.trim()?b.innerHTML:'');
    if(b&&b.parentElement===ed&&!b.classList.contains('todo'))b.replaceWith(t);
    else if(b&&b.classList.contains('todo')){const d=document.createElement('p');d.innerHTML=b.querySelector('.t').innerHTML;b.replaceWith(d);}
    else ed.appendChild(t);
    setCaret(t.querySelector('.t')||t);
  }
  p.body=ed.innerHTML;touch(p);
}
$('#toolbar').addEventListener('mousedown',e=>e.preventDefault());
$('#toolbar').addEventListener('click',e=>{const b=e.target.closest('button');if(b)run(b.dataset.cmd)});
// ---- title / tags ----
$('#title').addEventListener('input',e=>{const p=cur();p.title=e.target.value;touch(p);renderTree()});
$('#tagInput').addEventListener('keydown',e=>{
  if(e.key==='Enter'||e.key===','||e.key==='،'){
    e.preventDefault();const v=e.target.value.trim().replace(/^#/,'');
    const p=cur();if(v&&p&&!p.tags.includes(v)){p.tags.push(v);touch(p);renderTags(p);renderTagFilter()}
    e.target.value='';
  }
});
// ---- search ----
function esc(s){return s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
$('#search').addEventListener('input',e=>{
  const q=e.target.value.trim(),r=$('#results');
  if(!q){r.hidden=true;$('#tree').hidden=false;return}
  r.hidden=false;$('#tree').hidden=true;r.innerHTML='';
  const res=search(q);
  if(!res.length)r.innerHTML='<div class="res"><small>لا توجد نتائج</small></div>';
  const w=q.split(/\s+/)[0];
  res.forEach(p=>{
    const txt=plain(p.body),i=txt.toLowerCase().indexOf(w.toLowerCase());
    const sn=i<0?txt.slice(0,80):txt.slice(Math.max(0,i-30),i+60);
    const d=document.createElement('div');d.className='res';
    d.innerHTML='<b>'+esc(p.title||'بدون عنوان')+'</b><small>'+esc(sn).replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi'),m=>'<mark>'+m+'</mark>')+'</small>';
    d.onclick=()=>{openPage(p.id);closeSide()};r.appendChild(d);
  });
});
// ---- ui ----
function closeSide(){$('#sidebar').classList.remove('open');$('#backdrop').classList.remove('show')}
$('#menuBtn').onclick=()=>{$('#sidebar').classList.add('open');$('#backdrop').classList.add('show')};
$('#backdrop').onclick=closeSide;
$('#newRoot').onclick=()=>newPage(null);
function applyTheme(){
  const t=db.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');
  document.documentElement.dataset.theme=t;
  document.querySelector('meta[name=theme-color]').content=t==='dark'?'#16181d':'#2f6fed';
}
$('#themeBtn').onclick=()=>{db.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';applyTheme();persist()};
addEventListener('beforeunload',()=>{clearTimeout(saveTimer);persist()});
applyTheme();buildIndex();
openPage(db.pages[db.current]?db.current:(Object.keys(db.pages)[0]||null));
if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js'));
})();

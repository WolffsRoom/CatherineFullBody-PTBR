'use strict';
/* Revisão PT-BR · Catherine: Full Body (PS Vita)
   Leitura: qualquer pessoa vê a revisão publicada em docs/revisao/revisao.json.
   Edição: quem informar um token do GitHub com escrita no repositório grava as marcações como commits. */
const REPO={dono:'WolffsRoom',nome:'CatherineFullBody-PTBR',ramo:'main',arq:'docs/revisao/revisao.json'};
const API=`https://api.github.com/repos/${REPO.dono}/${REPO.nome}`;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const FL={igual_en:'igual ao EN',ingles:'inglês no PT',japones:'japonês',larga:'linha larga',codigos:'códigos'};
const OR={switch:'do Switch',nova:'nova/editada',en:'igual EN'};
const ST={ok:'OK',corrigir:'Corrigir',duvida:'Dúvida'};
const K_TOKEN='cfb_token',K_PEND='cfb_pendentes_v2',K_ANTIGA='cfb_revisao_v1';

let IDX=null,GRUPO=null,DADOS=[],FILTRADOS=[],MOSTRADOS=0,FILTRO='todos',BUSCA='';
let REMOTO={versao:1,itens:{}},SHA=null,TOKEN=null,USUARIO=null,SYNCANDO=false,tSync=null;
let PEND=lerJSON(K_PEND,{});
const cache={};

/* ---------- utilitários ---------- */
function lerJSON(k,d){try{return JSON.parse(localStorage.getItem(k))??d;}catch{return d;}}
function esc(s){return String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
function b64dec(c){const b=atob(c.replace(/\s/g,''));const u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new TextDecoder().decode(u);}
function b64enc(s){const u=new TextEncoder().encode(s);let b='';for(let i=0;i<u.length;i+=0x8000)b+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(b);}
function quando(iso){if(!iso)return '';const d=new Date(iso);return d.toLocaleDateString('pt-BR')+' '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});}
function aviso(msg,tipo='info',ms=6000){const a=$('#aviso');a.innerHTML=msg;a.className='aviso '+tipo;a.hidden=false;clearTimeout(a._t);if(ms)a._t=setTimeout(()=>a.hidden=true,ms);}
function editor(){return !!(TOKEN&&USUARIO);}
function nPend(){return Object.keys(PEND).length;}
function salvarPend(){localStorage.setItem(K_PEND,JSON.stringify(PEND));estadoConta();progresso();}

/* revisão efetiva = pendente local (editor) sobre a publicada */
function rv(id){if(editor()&&id in PEND)return PEND[id].del?{}:PEND[id];return REMOTO.itens[id]||{};}
function marcar(id,g,muda){
  const atual={...rv(id)};Object.assign(atual,muda);
  if(!atual.st&&!(atual.s||'').trim()){PEND[id]={del:true};}
  else{atual.g=g;atual.por=USUARIO;atual.em=new Date().toISOString();PEND[id]=atual;}
  const r=REMOTO.itens[id];
  if(PEND[id].del&&!r)delete PEND[id];
  salvarPend();agendarSync();
}

/* ---------- GitHub ---------- */
function cab(extra={}){const h={Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...extra};if(TOKEN)h.Authorization='Bearer '+TOKEN;return h;}
async function lerRemoto(){
  const url=`${API}/contents/${REPO.arq}?ref=${REPO.ramo}&t=${Date.now()}`;
  const r=await fetch(url,{headers:cab(),cache:'no-store'});
  if(r.status===404)return {dados:{versao:1,itens:{}},sha:null};
  if(!r.ok)throw new Error('HTTP '+r.status);
  const j=await r.json();let txt;
  if(j.content)txt=b64dec(j.content);
  else{const rr=await fetch(url,{headers:cab({Accept:'application/vnd.github.raw'}),cache:'no-store'});if(!rr.ok)throw new Error('HTTP '+rr.status);txt=await rr.text();}
  const d=JSON.parse(txt);d.itens=d.itens||{};return {dados:d,sha:j.sha};
}
async function carregarRevisao(){
  try{const {dados,sha}=await lerRemoto();REMOTO=dados;SHA=sha;}
  catch(e){ // limite da API sem token: usa a cópia publicada no Pages
    try{const r=await fetch('revisao/revisao.json?t='+Date.now(),{cache:'no-store'});if(r.ok){REMOTO=await r.json();REMOTO.itens=REMOTO.itens||{};}}catch{}
  }
}
function serializar(d){ // uma página por linha, ordenada: diffs legíveis no GitHub
  const ids=Object.keys(d.itens).sort();
  const cabec=JSON.stringify({versao:1,atualizado:d.atualizado,por:d.por,total:ids.length});
  return cabec.slice(0,-1)+',"itens":{\n'+ids.map(id=>JSON.stringify(id)+':'+JSON.stringify(d.itens[id])).join(',\n')+'\n}}\n';
}
function agendarSync(){clearTimeout(tSync);if(editor())tSync=setTimeout(sincronizar,6000);}
async function sincronizar(){
  if(SYNCANDO||!editor()||!nPend())return;
  SYNCANDO=true;estadoConta();
  const foto=JSON.parse(JSON.stringify(PEND));const n=Object.keys(foto).length;
  try{
    for(let t=0;t<4;t++){
      const {dados,sha}=await lerRemoto();
      for(const [id,v] of Object.entries(foto)){if(v.del)delete dados.itens[id];else dados.itens[id]=v;}
      dados.atualizado=new Date().toISOString();dados.por=USUARIO;
      const corpo={message:`Revisão: ${n} página${n>1?'s':''} (${USUARIO})`,content:b64enc(serializar(dados)),branch:REPO.ramo};
      if(sha)corpo.sha=sha;
      const r=await fetch(`${API}/contents/${REPO.arq}`,{method:'PUT',headers:cab({'Content-Type':'application/json'}),body:JSON.stringify(corpo)});
      if(r.ok){const j=await r.json();REMOTO=dados;SHA=j.content.sha;
        for(const [id,v] of Object.entries(foto))if(JSON.stringify(PEND[id])===JSON.stringify(v))delete PEND[id];
        salvarPend();aviso(`✓ ${n} alteraç${n>1?'ões':'ão'} enviada${n>1?'s':''} ao GitHub.`,'ok',3500);return;}
      if(r.status===409||r.status===422){await new Promise(z=>setTimeout(z,800*(t+1)));continue;}
      if(r.status===401){sair();aviso('Token inválido ou expirado. Entre novamente.','erro',0);return;}
      if(r.status===403||r.status===404){aviso('O token não tem permissão de escrita (Contents: Read and write) neste repositório.','erro',0);return;}
      throw new Error('HTTP '+r.status);
    }
    aviso('Não foi possível sincronizar (conflito). Tente de novo.','erro');
  }catch(e){aviso('Falha ao sincronizar: '+esc(e.message)+'. As alterações continuam salvas neste navegador.','erro');}
  finally{SYNCANDO=false;estadoConta();}
}
async function entrar(tok,lembrar){
  const h={Accept:'application/vnd.github+json',Authorization:'Bearer '+tok};
  const [ru,rr]=await Promise.all([fetch('https://api.github.com/user',{headers:h}),fetch(API,{headers:h})]);
  if(ru.status===401)throw new Error('Token inválido.');
  if(!rr.ok)throw new Error('O token não tem acesso a '+REPO.dono+'/'+REPO.nome+'.');
  const u=await ru.json(),repo=await rr.json();
  if(repo.permissions&&!repo.permissions.push)throw new Error('Sua conta não tem permissão de escrita neste repositório.');
  TOKEN=tok;USUARIO=u.login;
  sessionStorage.setItem(K_TOKEN,tok);if(lembrar)localStorage.setItem(K_TOKEN,tok);else localStorage.removeItem(K_TOKEN);
  await carregarRevisao();aplicarModo();
  const ant=lerJSON(K_ANTIGA,null);
  if(ant&&Object.keys(ant).length)aviso(`Há ${Object.keys(ant).length} marcações antigas salvas só neste navegador. <button id="imp-antiga">Enviar para o repositório</button>`,'info',0);
}
function sair(){TOKEN=null;USUARIO=null;sessionStorage.removeItem(K_TOKEN);localStorage.removeItem(K_TOKEN);aplicarModo();}

/* ---------- interface: conta ---------- */
function estadoConta(){
  const m=$('#modo'),s=$('#sync'),e=$('#entrar');
  if(editor()){m.textContent='Editor: '+USUARIO;m.className='modo editor';e.textContent='Sair';
    const n=nPend();s.hidden=false;s.disabled=SYNCANDO||!n;s.className='sync'+(n?' pendente':'');
    s.textContent=SYNCANDO?'Sincronizando…':n?`Sincronizar (${n})`:'Sincronizado ✓';}
  else{m.textContent='Somente leitura';m.className='modo leitura';e.textContent='Entrar';s.hidden=true;}
}
function aplicarModo(){
  document.body.classList.toggle('modo-editor',editor());
  $$('.so-editor').forEach(x=>x.hidden=!editor());
  estadoConta();progresso();if(GRUPO)redesenhar();if($('#aba-graficos').classList.contains('ativa'))graficos();
}

/* ---------- textos ---------- */
function fmt(t,cod){
  if(!t)return '';
  let fal='';
  t=t.replace(/\{D828\}(.*?)\{D829\}\n?/g,(m,n)=>{fal=n.replace(/_/g,' ');return '';});
  t=t.replace(/\{D829\}\{D828\}([^\n]*)\n/,(m,n)=>{fal=n;return '';});
  let h=esc(t).replace(/_/g,' ').replace(/　/g,' ');
  h=cod?h.replace(/\{[^}]*\}/g,m=>`<span class="cod">${m}</span>`):h.replace(/\{[^}]*\}/g,'');
  h=h.replace(/^\n+|\n+$/g,'');
  return (fal?`<span class="fal">${esc(fal)}</span>`:'')+h;
}
function limpo(t){return (t||'').replace(/\{[^}]*\}/g,'').replace(/[_　]/g,' ').replace(/\s+/g,' ').trim();}
function diff(base,novo){
  const set=new Set(limpo(base).split(' ').map(w=>w.toLowerCase()));
  return novo.split(/(\s+)/).map(w=>/\S/.test(w)&&!set.has(w.toLowerCase().replace(/[<>&]/g,''))&&!w.startsWith('<')?`<ins>${w}</ins>`:w).join('');
}
async function carregar(g){if(!cache[g])cache[g]=await (await fetch(`data/${g}.json`)).json();return cache[g];}
function cols(){return {j:$('#col-j').checked,s:$('#col-s').checked,e:$('#col-e').checked};}
function grid(){const c=cols();return `repeat(${1+c.j+c.s+c.e},minmax(0,1fr))`;}
function cabecalho(){const c=cols(),h=[];if(c.j)h.push('Vita JPN');if(c.s)h.push('Switch PT-BR');if(c.e)h.push('PS4 English');h.push('Vita PT-BR');
  $('#cab-colunas').style.gridTemplateColumns=grid();$('#cab-colunas').innerHTML=h.map(x=>`<div>${x}</div>`).join('');}
function blocoRev(id,v){
  if(editor()){
    return `<div class="rev">${Object.entries(ST).map(([k,n])=>`<button class="b-st b-${k} ${v.st===k?'on':''}" data-st="${k}">${n}</button>`).join('')}
      <textarea placeholder="Sugestão ou comentário (opcional)">${esc(v.s||'')}</textarea>
      ${v.por?`<span class="quem">${esc(v.por)} · ${quando(v.em)}</span>`:''}${id in PEND?'<span class="pend" title="Ainda não enviado">●</span>':''}</div>`;
  }
  if(!v.st&&!v.s)return '';
  return `<div class="rev leitura">${v.st?`<span class="selo s-${v.st}">${ST[v.st]}</span>`:''}${v.s?`<div class="sug">${esc(v.s)}</div>`:''}<span class="quem">${esc(v.por||'')}${v.em?' · '+quando(v.em):''}</span></div>`;
}
function cartao(r){
  const c=cols(),cod=$('#mostrar-cod').checked,v=rv(r.id);
  const tags=r.f.map(f=>`<span class="tag f-${f}">${FL[f]}</span>`).join('')+(r.o?`<span class="tag o-${r.o}">${OR[r.o]}</span>`:'');
  let pt=fmt(r.t,cod);
  if(r.o==='nova'&&r.s&&!cod){const m=pt.match(/^(<span class="fal">.*?<\/span>)?([\s\S]*)$/);pt=(m[1]||'')+diff(r.s,m[2]);}
  const cel=(t,cls='')=>`<div class="col ${cls}${t?'':' vazio-c'}">${t||'—'}</div>`;
  let h=`<article class="cartao ${v.st?'st-'+v.st:''}" data-id="${esc(r.id)}"><div class="meta"><code class="id" title="Copiar identificador">${esc(r.a)}</code><span>${esc(r.l)} · pág ${r.p}</span>${tags}</div>`;
  h+=`<div class="cols" style="grid-template-columns:${grid()}">`;
  if(c.j)h+=cel(fmt(r.j,cod));if(c.s)h+=cel(fmt(r.s,cod));if(c.e)h+=cel(fmt(r.e,cod));
  return h+cel(pt,'pt')+'</div>'+blocoRev(r.id,v)+'</article>';
}
function passa(r){
  const v=rv(r.id);
  if(FILTRO!=='todos'){
    if(FILTRO.startsWith('o:')){if(r.o!==FILTRO.slice(2))return false;}
    else if(FILTRO==='m:sem'){if(v.st)return false;}
    else if(FILTRO==='m:sug'){if(!(v.s||'').trim())return false;}
    else if(FILTRO.startsWith('m:')){if(v.st!==FILTRO.slice(2))return false;}
    else if(FILTRO==='alerta'){if(!r.f.length)return false;}
    else if(!r.f.includes(FILTRO))return false;
  }
  if(BUSCA){const q=BUSCA.toLowerCase();const t=(limpo(r.j)+' '+limpo(r.s)+' '+limpo(r.e)+' '+limpo(r.t)+' '+r.a+' '+r.l+' '+(v.s||'')).toLowerCase();if(!t.includes(q))return false;}
  return true;
}
function aplicarFiltro(){FILTRADOS=DADOS.filter(passa);MOSTRADOS=0;$('#lista').innerHTML='';mostrar();
  $('#contador').textContent=`${FILTRADOS.length.toLocaleString('pt-BR')} de ${DADOS.length.toLocaleString('pt-BR')} páginas`;}
function redesenhar(){const n=Math.max(MOSTRADOS,80);FILTRADOS=DADOS.filter(passa);MOSTRADOS=0;$('#lista').innerHTML='';
  const fatia=FILTRADOS.slice(0,n);MOSTRADOS=fatia.length;$('#lista').innerHTML=fatia.map(cartao).join('');fimLista();chips();}
function mostrar(){const fatia=FILTRADOS.slice(MOSTRADOS,MOSTRADOS+80);MOSTRADOS+=fatia.length;
  $('#lista').insertAdjacentHTML('beforeend',fatia.map(cartao).join(''));fimLista();}
function fimLista(){$('#mais').hidden=MOSTRADOS>=FILTRADOS.length;$('#vazio').hidden=FILTRADOS.length>0;
  $('#mais').textContent=`Carregar mais (${(FILTRADOS.length-MOSTRADOS).toLocaleString('pt-BR')} restantes)`;}
function chips(){
  const fc={},oc={},sc={ok:0,corrigir:0,duvida:0};let sem=0,sug=0;
  DADOS.forEach(r=>{r.f.forEach(f=>fc[f]=(fc[f]||0)+1);if(r.o)oc[r.o]=(oc[r.o]||0)+1;const v=rv(r.id);if(v.st)sc[v.st]++;else sem++;if((v.s||'').trim())sug++;});
  const L=[['todos','Todos',DADOS.length],['alerta','Com alerta',DADOS.filter(r=>r.f.length).length]]
    .concat(Object.keys(FL).filter(f=>fc[f]).map(f=>[f,FL[f],fc[f]]))
    .concat(Object.keys(OR).filter(o=>oc[o]).map(o=>['o:'+o,OR[o],oc[o]]))
    .concat([['m:sem','Sem revisão',sem],['m:ok','OK',sc.ok],['m:corrigir','Corrigir',sc.corrigir],['m:duvida','Dúvida',sc.duvida],['m:sug','Com sugestão',sug]]);
  $('#filtros').innerHTML=L.map(([k,n,c],i)=>`${k==='m:sem'?'<span class="sep"></span>':''}<span class="chip ${k===FILTRO?'ativo':''} ${k.startsWith('m:')?'c-'+k.slice(2):''}" data-f="${k}">${n}<span class="c">${c.toLocaleString('pt-BR')}</span></span>`).join('');
}
async function abrir(g){
  GRUPO=g;$$('#grupos li').forEach(li=>li.classList.toggle('ativo',li.dataset.g===g));
  $('#lista').innerHTML='<div class="carregando"><img src="assets/logo.png" alt=""><span>Carregando…</span></div>';
  DADOS=await carregar(g);FILTRO='todos';chips();cabecalho();aplicarFiltro();
  history.replaceState(null,'','#'+g);document.body.classList.remove('menu-aberto');
}
function progresso(){
  if(!IDX)return;
  const tot=IDX.grupos.reduce((a,g)=>a+g.n,0);const porG={};let ok=0,cor=0,duv=0;
  const ids=new Set([...Object.keys(REMOTO.itens),...(editor()?Object.keys(PEND):[])]);
  for(const id of ids){const v=rv(id);if(!v.st||id.startsWith('g:'))continue;porG[v.g]=(porG[v.g]||0)+1;if(v.st==='ok')ok++;else if(v.st==='corrigir')cor++;else duv++;}
  const feitos=ok+cor+duv,pc=tot?100*feitos/tot:0;
  $('#progresso').innerHTML=`<div class="pl"><span>Revisadas <b>${feitos.toLocaleString('pt-BR')}</b> / ${tot.toLocaleString('pt-BR')}</span><span>${pc.toFixed(1)}%</span></div>
    <div class="bar"><i class="b-ok" style="width:${100*ok/tot}%"></i><i class="b-corrigir" style="width:${100*cor/tot}%"></i><i class="b-duvida" style="width:${100*duv/tot}%"></i></div>
    <div class="pl mini"><span class="t-ok">OK ${ok}</span><span class="t-corrigir">Corrigir ${cor}</span><span class="t-duvida">Dúvida ${duv}</span></div>`;
  $$('#grupos li').forEach(li=>{const g=IDX.grupos.find(x=>x.g===li.dataset.g);const f=porG[g.g]||0;li.querySelector('.gb i').style.width=(100*f/g.n)+'%';li.title=`${f} de ${g.n} revisadas`;});
  $('#nota-rev').innerHTML=REMOTO.atualizado?`Última atualização no repositório: ${quando(REMOTO.atualizado)}${REMOTO.por?' por '+esc(REMOTO.por):''}.`:'Nenhuma revisão publicada ainda.';
}
function csv(v){return '"'+String(v??'').replace(/"/g,'""')+'"';}
async function exportar(tipo){
  const todos={...REMOTO.itens};if(editor())for(const [id,v] of Object.entries(PEND)){if(v.del)delete todos[id];else todos[id]=v;}
  if(tipo==='json')return baixar('revisao_ptbr.json',JSON.stringify(todos,null,1),'application/json');
  const linhas=[['id','grupo','arquivo','rotulo','pagina','status','sugestao','por','em','en','vita_ptbr'].map(csv).join(',')];
  for(const g of IDX.grupos){const D=await carregar(g.g);for(const r of D){const v=todos[r.id];if(!v)continue;
    linhas.push([r.id,g.g,r.a,r.l,r.p,v.st||'',v.s||'',v.por||'',v.em||'',limpo(r.e),limpo(r.t)].map(csv).join(','));}}
  for(const [id,v] of Object.entries(todos))if(id.startsWith('g:'))linhas.push([id,'graficos',id.slice(2),'','',v.st||'',v.s||'',v.por||'',v.em||'','',''].map(csv).join(','));
  baixar('revisao_ptbr.csv','﻿'+linhas.join('\n'),'text/csv');
}
function baixar(n,t,tp){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:tp}));a.download=n;a.click();}

/* ---------- gráficos ---------- */
let FG='todos';
function graficos(){
  const G=IDX.graficos,cats=[...new Set(G.map(g=>g.categoria))];
  const conta=k=>G.filter(g=>k==='todos'||g.status===k||g.categoria===k).length;
  $('#filtros-g').innerHTML=[['todos','Todos'],['feito','Feitos'],['pendente','Pendentes']].concat(cats.map(c=>[c,c.replace(/^\d+_/,'').replace(/_/g,' ')]))
    .map(([k,n])=>`<span class="chip ${k===FG?'ativo':''}" data-f="${k}">${esc(n)}<span class="c">${conta(k)}</span></span>`).join('');
  $('#grade-g').innerHTML=G.filter(g=>FG==='todos'||g.status===FG||g.categoria===FG).map(g=>{
    const id='g:'+g.alvo_ptbr,v=rv(id);
    return `<article class="cg ${v.st?'st-'+v.st:''}" data-id="${esc(id)}"><div class="imgs">
      <figure><span class="rot">EN</span><a href="graficos/${g.categoria}/${g.imagem_en}" target="_blank"><img loading="lazy" src="graficos/${g.categoria}/${g.imagem_en}" alt=""></a></figure>
      <figure><span class="rot pt">PT-BR</span>${g.status==='feito'?`<a href="graficos/${g.categoria}/${g.alvo_ptbr}" target="_blank"><img loading="lazy" src="graficos/${g.categoria}/${g.alvo_ptbr}" alt=""></a>`:'<span class="st-pendente">pendente</span>'}</figure></div>
      <div class="inf"><b>${esc(g.descricao)}</b><span class="st-${g.status}">${g.status}</span><br>${esc(g.cpk)} · <code>${esc(g.caminho)}</code><br>${esc(g.dentro_de)} · ${esc(g.tamanho)} · ${esc(g.formato)}</div>
      ${g.status==='feito'?blocoRev(id,v):''}</article>`;}).join('');
}

/* ---------- eventos ---------- */
function ligarRev(cont,grupoDe){
  cont.addEventListener('click',e=>{
    const b=e.target.closest('.b-st');if(!b||!editor())return;const c=b.closest('[data-id]');const id=c.dataset.id;
    const st=rv(id).st===b.dataset.st?'':b.dataset.st;marcar(id,grupoDe(),{st});
    c.classList.remove('st-ok','st-corrigir','st-duvida');if(st)c.classList.add('st-'+st);
    c.querySelectorAll('.b-st').forEach(x=>x.classList.toggle('on',x.dataset.st===st));
    if(!c.querySelector('.pend'))c.querySelector('.rev').insertAdjacentHTML('beforeend','<span class="pend" title="Ainda não enviado">●</span>');
    if(cont.id==='lista')chips();
  });
  let t={};cont.addEventListener('input',e=>{if(e.target.tagName!=='TEXTAREA'||!editor())return;const c=e.target.closest('[data-id]'),id=c.dataset.id;
    clearTimeout(t[id]);t[id]=setTimeout(()=>{marcar(id,grupoDe(),{s:e.target.value});if(!c.querySelector('.pend'))c.querySelector('.rev').insertAdjacentHTML('beforeend','<span class="pend">●</span>');},500);});
}
async function init(){
  const tk=sessionStorage.getItem(K_TOKEN)||localStorage.getItem(K_TOKEN);
  const [idx]=await Promise.all([fetch('data/index.json').then(r=>r.json()),carregarRevisao()]);IDX=idx;
  $('#grupos').innerHTML=IDX.grupos.map(g=>{const a=Object.values(g.flags).reduce((x,y)=>x+y,0);
    return `<li data-g="${g.g}"><div class="gl"><span>${esc(g.nome)}</span><span class="n">${g.n.toLocaleString('pt-BR')}${a?` <span class="mini" title="páginas com alerta">⚠${a}</span>`:''}</span></div><div class="gb"><i></i></div></li>`;}).join('');
  $('#grupos').onclick=e=>{const li=e.target.closest('li');if(li)abrir(li.dataset.g);};
  $('#filtros').onclick=e=>{const c=e.target.closest('.chip');if(c){FILTRO=c.dataset.f;chips();aplicarFiltro();}};
  $('#filtros-g').onclick=e=>{const c=e.target.closest('.chip');if(c){FG=c.dataset.f;graficos();}};
  let t;$('#busca').oninput=e=>{clearTimeout(t);t=setTimeout(()=>{BUSCA=e.target.value.trim();aplicarFiltro();},200);};
  $('#fonte-jogo').checked=localStorage.getItem('cfb_fonte')!=='0';document.body.classList.toggle('fonte-jogo',$('#fonte-jogo').checked);
  $('#fonte-jogo').onchange=e=>{document.body.classList.toggle('fonte-jogo',e.target.checked);localStorage.setItem('cfb_fonte',e.target.checked?'1':'0');};
  ['#col-j','#col-s','#col-e','#mostrar-cod'].forEach(s=>$(s).onchange=()=>{cabecalho();redesenhar();});
  $('#mais').onclick=mostrar;
  $('#lista').addEventListener('click',e=>{const id=e.target.closest('.id');if(id){navigator.clipboard?.writeText(id.closest('[data-id]').dataset.id);aviso('Identificador copiado.','ok',1500);}});
  ligarRev($('#lista'),()=>GRUPO);ligarRev($('#grade-g'),()=>'graficos');
  $('#exportar').onclick=()=>exportar('csv');$('#exportar-json').onclick=()=>exportar('json');
  $('#importar').onchange=async e=>{const f=e.target.files[0];if(!f||!editor())return;const d=JSON.parse(await f.text());importar(d);e.target.value='';};
  $('#menu').onclick=()=>document.body.classList.toggle('menu-aberto');
  $$('.abas button').forEach(b=>b.onclick=()=>{$$('.abas button').forEach(x=>x.classList.toggle('ativa',x===b));$$('.aba').forEach(a=>a.classList.toggle('ativa',a.id==='aba-'+b.dataset.aba));if(b.dataset.aba==='graficos')graficos();});
  $('#ver-ajuda').onclick=e=>{e.preventDefault();$('#dlg-token').close();$('[data-aba="ajuda"]').click();};
  $('#entrar').onclick=()=>{if(editor()){if(nPend()&&!confirm(`Há ${nPend()} alteração(ões) não enviada(s). Sair mesmo assim? Elas continuam guardadas neste navegador.`))return;sair();return;}
    $('#erro-token').textContent='';$('#token').value='';$('#dlg-token').showModal();};
  $('#confirmar-token').onclick=async e=>{e.preventDefault();const tok=$('#token').value.trim();if(!tok)return;
    $('#confirmar-token').disabled=true;$('#erro-token').textContent='Verificando…';
    try{await entrar(tok,$('#lembrar').checked);$('#dlg-token').close();aviso(`Entrou como <b>${esc(USUARIO)}</b>. As marcações serão enviadas ao repositório.`,'ok');}
    catch(err){$('#erro-token').textContent=err.message;}finally{$('#confirmar-token').disabled=false;}};
  $('#sync').onclick=()=>{clearTimeout(tSync);sincronizar();};
  document.addEventListener('click',e=>{if(e.target.id==='imp-antiga'){const ant=lerJSON(K_ANTIGA,{});
    const conv={};for(const [id,v] of Object.entries(ant))conv[id]={st:v.st==='revisar'?'corrigir':v.st,s:v.s};importar(conv);localStorage.removeItem(K_ANTIGA);$('#aviso').hidden=true;}});
  window.addEventListener('beforeunload',e=>{if(editor()&&nPend()){e.preventDefault();e.returnValue='';}});
  if(tk){try{await entrar(tk,!!localStorage.getItem(K_TOKEN));}catch{sair();aviso('O token salvo não é mais válido. Entre novamente.','erro');}}
  aplicarModo();
  const h=location.hash.slice(1);abrir(IDX.grupos.some(g=>g.g===h)?h:IDX.grupos[0].g);
}
function importar(d){let n=0;
  for(const [id,v] of Object.entries(d)){if(!v||(!v.st&&!v.s))continue;const st=v.st==='revisar'?'corrigir':v.st;
    PEND[id]={...v,st:ST[st]?st:'',g:v.g||'',por:v.por||USUARIO,em:v.em||new Date().toISOString()};n++;}
  salvarPend();redesenhar();aviso(`${n} marcações importadas. Enviando…`,'info');sincronizar();}
init();

'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const FL={igual_en:'igual ao EN',ingles:'inglês no PT',japones:'japonês',larga:'linha larga',codigos:'códigos'};
const OR={switch:'do Switch',nova:'nova/editada',en:'igual EN'};
const CHAVE='cfb_revisao_v1';
let IDX=null,GRUPO=null,DADOS=[],FILTRADOS=[],MOSTRADOS=0,FILTRO='todos',BUSCA='';
let REV=JSON.parse(localStorage.getItem(CHAVE)||'{}');
const cache={};
function salvar(){localStorage.setItem(CHAVE,JSON.stringify(REV));progresso();}
function esc(s){return (s||'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));}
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
function diff(base,novo){ // destaca palavras novas em relação ao Switch
  const a=limpo(base).split(' '),b=novo.split(/(\s+)/);
  const set=new Set(a.map(w=>w.toLowerCase()));
  return b.map(w=>/\S/.test(w)&&!set.has(w.toLowerCase().replace(/[<>&]/g,''))&&!w.startsWith('<')?`<ins>${w}</ins>`:w).join('');
}
async function carregar(g){
  if(!cache[g]){cache[g]=await (await fetch(`data/${g}.json`)).json();}
  return cache[g];
}
function cols(){return {j:$('#col-j').checked,s:$('#col-s').checked,e:$('#col-e').checked};}
function grid(){const c=cols();const n=1+(c.j?1:0)+(c.s?1:0)+(c.e?1:0);return `repeat(${n},minmax(0,1fr))`;}
function cabecalho(){const c=cols();const h=[];if(c.j)h.push('Vita JPN');if(c.s)h.push('Switch PT-BR');if(c.e)h.push('PS4 English');h.push('Vita PT-BR');
  $('#cab-colunas').style.gridTemplateColumns=grid();$('#cab-colunas').innerHTML=h.map(x=>`<div>${x}</div>`).join('');}
function cartao(r){
  const c=cols(),cod=$('#mostrar-cod').checked,rv=REV[r.id]||{};
  const tags=r.f.map(f=>`<span class="tag f-${f}">${FL[f]}</span>`).join('')+(r.o?`<span class="tag o-${r.o}">${OR[r.o]}</span>`:'');
  let pt=fmt(r.t,cod);
  if(r.o==='nova'&&r.s&&!cod){const m=pt.match(/^(<span class="fal">.*?<\/span>)?([\s\S]*)$/);pt=(m[1]||'')+diff(r.s,m[2]);}
  const cel=(t,cls='')=>`<div class="col ${cls}${t?'':' vazio-c'}">${t||'—'}</div>`;
  let h=`<div class="cartao ${rv.st||''}" data-id="${esc(r.id)}"><div class="meta"><code>${esc(r.a)}</code> · ${esc(r.l)} · pág ${r.p} ${tags}</div>`;
  h+=`<div class="cols" style="grid-template-columns:${grid()}">`;
  if(c.j)h+=cel(fmt(r.j,cod));if(c.s)h+=cel(fmt(r.s,cod));if(c.e)h+=cel(fmt(r.e,cod));h+=cel(pt,'pt')+'</div>';
  h+=`<div class="rev"><button class="b-ok ${rv.st==='ok'?'on-ok':''}">✓ OK</button><button class="b-rev ${rv.st==='revisar'?'on-rev':''}">⚑ Revisar</button><textarea placeholder="Sugestão / comentário (opcional)">${esc(rv.s||'')}</textarea></div></div>`;
  return h;
}
function aplicarFiltro(){
  const q=BUSCA.toLowerCase();
  FILTRADOS=DADOS.filter(r=>{
    if(FILTRO!=='todos'){
      if(FILTRO.startsWith('o:')){if(r.o!==FILTRO.slice(2))return false;}
      else if(FILTRO==='m:ok'){if((REV[r.id]||{}).st!=='ok')return false;}
      else if(FILTRO==='m:revisar'){if((REV[r.id]||{}).st!=='revisar')return false;}
      else if(FILTRO==='m:sem'){if((REV[r.id]||{}).st)return false;}
      else if(FILTRO==='alerta'){if(!r.f.length)return false;}
      else if(!r.f.includes(FILTRO))return false;
    }
    if(q){const t=(limpo(r.j)+' '+limpo(r.s)+' '+limpo(r.e)+' '+limpo(r.t)+' '+r.a+' '+r.l).toLowerCase();if(!t.includes(q))return false;}
    return true;});
  MOSTRADOS=0;$('#lista').innerHTML='';mostrar();
}
function mostrar(){
  const fatia=FILTRADOS.slice(MOSTRADOS,MOSTRADOS+80);MOSTRADOS+=fatia.length;
  $('#lista').insertAdjacentHTML('beforeend',fatia.map(cartao).join(''));
  $('#mais').hidden=MOSTRADOS>=FILTRADOS.length;$('#vazio').hidden=FILTRADOS.length>0;
  $('#mais').textContent=`Carregar mais (${FILTRADOS.length-MOSTRADOS} restantes)`;
}
function chips(){
  const fc={},oc={};DADOS.forEach(r=>{r.f.forEach(f=>fc[f]=(fc[f]||0)+1);oc[r.o]=(oc[r.o]||0)+1;});
  const alerta=DADOS.filter(r=>r.f.length).length;
  const L=[['todos','Todos',DADOS.length],['alerta','Com alerta',alerta]].concat(Object.keys(FL).filter(f=>fc[f]).map(f=>[f,FL[f],fc[f]]))
    .concat(Object.keys(OR).filter(o=>oc[o]).map(o=>['o:'+o,OR[o],oc[o]])).concat([['m:sem','Não revisados'],['m:revisar','Marcados p/ revisar'],['m:ok','Marcados OK']]);
  $('#filtros').innerHTML=L.map(([k,n,c])=>`<span class="chip ${k===FILTRO?'ativo':''}" data-f="${k}">${n}${c!==undefined?`<span class="c">${c}</span>`:''}</span>`).join('');
}
async function abrir(g){
  GRUPO=g;$$('#grupos li').forEach(li=>li.classList.toggle('ativo',li.dataset.g===g));
  DADOS=await carregar(g);FILTRO='todos';chips();cabecalho();aplicarFiltro();
  history.replaceState(null,'','#'+g);
}
function progresso(){
  if(!IDX)return;const tot=IDX.grupos.reduce((a,g)=>a+g.n,0);const vals=Object.values(REV);
  const ok=vals.filter(v=>v.st==='ok').length,rv=vals.filter(v=>v.st==='revisar').length;
  $('#progresso').innerHTML=`Revisados: <b>${ok+rv}</b> de ${tot} · ✓ ${ok} · ⚑ ${rv}<div class="bar"><i style="width:${(100*(ok+rv)/tot).toFixed(2)}%"></i></div>`;
  $('#nota-rev').textContent='Salvo neste navegador. Exporte para enviar.';
}
function csv(v){return '"'+String(v??'').replace(/"/g,'""')+'"';}
async function exportar(){
  const linhas=[['id','arquivo','rotulo','pagina','status','sugestao','en','vita_ptbr'].map(csv).join(',')];
  for(const g of IDX.grupos){const D=await carregar(g.g);for(const r of D){const v=REV[r.id];if(!v||(!v.st&&!v.s))continue;
    linhas.push([r.id,r.a,r.l,r.p,v.st||'',v.s||'',limpo(r.e),limpo(r.t)].map(csv).join(','));}}
  baixar('revisao_ptbr.csv','﻿'+linhas.join('\n'),'text/csv');
}
function baixar(n,t,tp){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:tp}));a.download=n;a.click();}
function graficos(){
  const G=IDX.graficos;let f='todos';
  const cats=[...new Set(G.map(g=>g.categoria))];
  const desenha=()=>{
    $('#filtros-g').innerHTML=[['todos','Todos'],['pendente','Pendentes'],['feito','Feitos']].concat(cats.map(c=>[c,c.replace(/^\d+_/,'').replace(/_/g,' ')]))
      .map(([k,n])=>`<span class="chip ${k===f?'ativo':''}" data-f="${k}">${n} <span class="c">${G.filter(g=>k==='todos'||g.status===k||g.categoria===k).length}</span></span>`).join('');
    $('#grade-g').innerHTML=G.filter(g=>f==='todos'||g.status===f||g.categoria===f).map(g=>`<div class="cg"><div class="imgs">
      <div><span class="rot">EN</span><img loading="lazy" src="graficos/${g.categoria}/${g.imagem_en}"></div>
      <div><span class="rot">PT-BR</span>${g.status==='feito'?`<img loading="lazy" src="graficos/${g.categoria}/${g.alvo_ptbr}">`:'<span class="st-pendente">pendente</span>'}</div></div>
      <div class="inf"><b>${esc(g.descricao)}</b><br>${g.cpk} · <code>${esc(g.caminho)}</code><br>${esc(g.dentro_de)} · ${g.tamanho} · ${g.formato}<br>Alvo: <code>${esc(g.alvo_ptbr)}</code> · <span class="st-${g.status}">${g.status}</span></div></div>`).join('');
  };
  $('#filtros-g').onclick=e=>{const c=e.target.closest('.chip');if(c){f=c.dataset.f;desenha();}};desenha();
}
async function init(){
  IDX=await (await fetch('data/index.json')).json();
  $('#grupos').innerHTML=IDX.grupos.map(g=>{const a=Object.values(g.flags).reduce((x,y)=>x+y,0);
    return `<li data-g="${g.g}"><span>${esc(g.nome)}</span><span class="n">${g.n}${a?` <span class="mini">⚠${a}</span>`:''}</span></li>`;}).join('');
  $('#grupos').onclick=e=>{const li=e.target.closest('li');if(li)abrir(li.dataset.g);};
  $('#filtros').onclick=e=>{const c=e.target.closest('.chip');if(c){FILTRO=c.dataset.f;chips();aplicarFiltro();}};
  let t;$('#busca').oninput=e=>{clearTimeout(t);t=setTimeout(()=>{BUSCA=e.target.value.trim();aplicarFiltro();},200);};
  ['#col-j','#col-s','#col-e','#mostrar-cod'].forEach(s=>$(s).onchange=()=>{cabecalho();MOSTRADOS=0;$('#lista').innerHTML='';mostrar();});
  $('#mais').onclick=mostrar;
  $('#lista').addEventListener('click',e=>{const c=e.target.closest('.cartao');if(!c)return;const id=c.dataset.id;const v=REV[id]||(REV[id]={});
    if(e.target.classList.contains('b-ok'))v.st=v.st==='ok'?'':'ok';else if(e.target.classList.contains('b-rev'))v.st=v.st==='revisar'?'':'revisar';else return;
    c.className='cartao '+(v.st||'');c.querySelector('.b-ok').classList.toggle('on-ok',v.st==='ok');c.querySelector('.b-rev').classList.toggle('on-rev',v.st==='revisar');salvar();});
  $('#lista').addEventListener('input',e=>{if(e.target.tagName!=='TEXTAREA')return;const id=e.target.closest('.cartao').dataset.id;(REV[id]||(REV[id]={})).s=e.target.value;salvar();});
  $('#exportar').onclick=exportar;$('#exportar-json').onclick=()=>baixar('revisao_ptbr.json',JSON.stringify(REV),'application/json');
  $('#importar').onchange=async e=>{const f=e.target.files[0];if(!f)return;const d=JSON.parse(await f.text());Object.assign(REV,d);salvar();if(GRUPO)abrir(GRUPO);};
  $$('.abas button').forEach(b=>b.onclick=()=>{$$('.abas button').forEach(x=>x.classList.toggle('ativa',x===b));$$('.aba').forEach(a=>a.classList.toggle('ativa',a.id==='aba-'+b.dataset.aba));if(b.dataset.aba==='graficos')graficos();});
  progresso();abrir(location.hash.slice(1)&&IDX.grupos.some(g=>g.g===location.hash.slice(1))?location.hash.slice(1):IDX.grupos[0].g);
}
init();

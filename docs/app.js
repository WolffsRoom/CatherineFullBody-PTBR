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
const APELIDO={WolffsRoom:'Wolff'};const nome=p=>APELIDO[p]||p;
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
  const atual={...rv(id)};delete atual.auto;Object.assign(atual,muda);
  if(!atual.st&&!(atual.s||'').trim()&&!atual.final&&!atual.sug){PEND[id]={del:true};}
  else{atual.g=g;atual.por=nome(USUARIO);atual.em=new Date().toISOString();PEND[id]=atual;}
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
      dados.atualizado=new Date().toISOString();dados.por=nome(USUARIO);
      const corpo={message:`Revisão: ${n} página${n>1?'s':''} (${nome(USUARIO)})`,content:b64enc(serializar(dados)),branch:REPO.ramo};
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
  if(editor()){m.textContent='Editor: '+nome(USUARIO);m.className='modo editor';e.textContent='Sair';
    const n=nPend();s.hidden=false;s.disabled=SYNCANDO||!n;s.className='sync'+(n?' pendente':'');
    s.textContent=SYNCANDO?'Sincronizando…':n?`Sincronizar (${n})`:'Sincronizado ✓';}
  else{m.textContent='Somente leitura';m.className='modo leitura';e.textContent='Entrar';s.hidden=true;}
}
function aplicarModo(){
  document.body.classList.toggle('modo-editor',editor());
  $$('.so-editor').forEach(x=>x.hidden=!editor());
  estadoConta();progresso();if(GRUPO)redesenhar();if(IDX&&$('#aba-inicio').classList.contains('ativa'))painel();if($('#aba-graficos').classList.contains('ativa'))graficos();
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
function editavel(t){t=(t||'').replace(/\{D828\}.*?\{D829\}\n?/g,'').replace(/\{D829\}\{D828\}[^\n]*\n/,'');return t.replace(/\{[^}]*\}/g,'').replace(/_/g,' ').replace(/　/g,' ').replace(/^\n+|\n+$/g,'');}
function limpo(t){return (t||'').replace(/\{[^}]*\}/g,'').replace(/[_　]/g,' ').replace(/\s+/g,' ').trim();}
function diff(base,novo){
  const set=new Set(limpo(base).split(' ').map(w=>w.toLowerCase()));
  return novo.split(/(\s+)/).map(w=>/\S/.test(w)&&!set.has(w.toLowerCase().replace(/[<>&]/g,''))&&!w.startsWith('<')?`<ins>${w}</ins>`:w).join('');
}
async function carregar(g){if(!cache[g])cache[g]=await (await fetch(`data/${g}.json`)).json();return cache[g];}
function cols(){return {j:$('#col-j').checked,s:$('#col-s').checked,e:$('#col-e').checked,p:$('#col-p').checked};}
function grid(){const c=cols();return `repeat(${1+c.j+c.s+c.e+c.p},minmax(0,1fr))`;}
function cabecalho(){const c=cols(),h=[];if(c.j)h.push('Vita JPN');if(c.s)h.push('Switch PT-BR');if(c.e)h.push('PS4 English');if(c.p)h.push('PC PT-BR (ref.)');h.push('Vita PT-BR');
  $('#cab-colunas').style.gridTemplateColumns=grid();$('#cab-colunas').innerHTML=h.map(x=>`<div>${x}</div>`).join('');}
function blocoRev(id,v,pt){
  const quem=v.auto?'<span class="quem auto" title="Marcação feita pela pré-revisão automática; confirme ou altere">pré-revisão automática</span>'
    :v.por?`<span class="quem">${v.ret?`<span class="ret">${esc(v.ret)}</span> · `:''}${esc(nome(v.por))} · ${quando(v.em)}</span>`:'';
  const notas=(v.mot?`<div class="mot"><b>Motivo:</b> ${esc(v.mot)}</div>`:'')+(v.s?`<div class="mot"><b>Nota:</b> ${esc(v.s)}</div>`:'');
  if(editor()){
    const bts=Object.entries(ST).map(([k,n])=>`<button class="b-st b-${k} ${v.st===k?'on':''}" data-st="${k}">${n}</button>`).join('');
    const pend=id in PEND?'<span class="pend" title="Ainda não enviado">●</span>':'';
    if(pt===null) return `<div class="rev">${bts}<textarea class="com" placeholder="Comentário (opcional)">${esc(v.s||'')}</textarea>${quem}${pend}</div>`;
    const val=v.final??v.sug??pt, n=Math.max(2,val.split('\n').length);
    const est=v.final?'<span class="estado ok">✓ texto revisado salvo</span>':v.sug?'<span class="estado sug">sugestão carregada: revise e salve</span>':'';
    return `<div class="rev"><div class="rev-topo">${bts}${est}${quem}${pend}</div>
      <div class="edit"><textarea class="tx" rows="${n}" spellcheck="true" data-orig="${esc(pt)}">${esc(val)}</textarea>
      <div class="edit-acoes"><button class="salvar">Salvar no Vita PT-BR</button>${v.final?'<button class="desfazer">Voltar ao texto da build</button>':''}<span class="dica">Ctrl+Enter salva</span></div></div>${notas}</div>`;
  }
  if(!v.st&&!v.s&&!v.sug&&!v.final)return '';
  const txt=v.final?`<div class="sug"><span class="rot-sug">Texto revisado</span>${esc(v.final)}</div>`:v.sug?`<div class="sug"><span class="rot-sug">Sugestão</span>${esc(v.sug)}</div>`:'';
  return `<div class="rev leitura"><div class="rev-topo">${v.st?`<span class="selo s-${v.st}">${ST[v.st]}</span>`:''}${quem}</div>${txt}${notas}</div>`;
}
function cartao(r){
  const c=cols(),cod=$('#mostrar-cod').checked,v=rv(r.id);
  const tags=r.f.map(f=>`<span class="tag f-${f}">${FL[f]}</span>`).join('')+(r.o?`<span class="tag o-${r.o}">${OR[r.o]}</span>`:'');
  let pt=fmt(r.t,cod);
  if(v.final&&!cod){const m=pt.match(/^(<span class="fal">.*?<\/span>)?/);pt=(m[1]||'')+esc(v.final)+'<span class="tag-rev" title="Texto revisado salvo; a build atual ainda tem o texto antigo">revisado</span>';}
  else if(r.o==='nova'&&r.s&&!cod){const m=pt.match(/^(<span class="fal">.*?<\/span>)?([\s\S]*)$/);pt=(m[1]||'')+diff(r.s,m[2]);}
  const cel=(t,cls='')=>`<div class="col ${cls}${t?'':' vazio-c'}">${t||'—'}</div>`;
  let h=`<article class="cartao ${v.st?'st-'+v.st:''}" data-id="${esc(r.id)}"><div class="meta"><code class="id" title="Copiar identificador">${esc(r.a)}</code><span>${esc(r.l)} · pág ${r.p}</span>${tags}</div>`;
  h+=`<div class="cols" style="grid-template-columns:${grid()}">`;
  if(c.j)h+=cel(fmt(r.j,cod));if(c.s)h+=cel(fmt(r.s,cod));if(c.e)h+=cel(fmt(r.e,cod));if(c.p)h+=cel(fmt(r.pc,cod),'ref');
  return h+cel(pt,'pt'+(v.final?' editado':''))+'</div>'+blocoRev(r.id,v,editavel(r.t))+'</article>';
}
function passa(r){
  const v=rv(r.id);
  if(FILTRO!=='todos'){
    if(FILTRO.startsWith('o:')){if(r.o!==FILTRO.slice(2))return false;}
    else if(FILTRO==='m:sem'){if(v.st)return false;}
    else if(FILTRO==='m:sug'){if(!(v.s||'').trim()&&!v.sug)return false;}
    else if(FILTRO==='m:auto'){if(!v.auto)return false;}
    else if(FILTRO==='m:final'){if(!v.final)return false;}
    else if(FILTRO==='m:humano'){if(!v.st||v.auto)return false;}
    else if(FILTRO.startsWith('m:')){if(v.st!==FILTRO.slice(2))return false;}
    else if(FILTRO==='alerta'){if(!r.f.length)return false;}
    else if(!r.f.includes(FILTRO))return false;
  }
  if(BUSCA){const q=BUSCA.toLowerCase();const t=(limpo(r.j)+' '+limpo(r.s)+' '+limpo(r.e)+' '+limpo(r.pc)+' '+limpo(r.t)+' '+r.a+' '+r.l+' '+(v.s||'')+' '+(v.sug||'')+' '+(v.final||'')).toLowerCase();if(!t.includes(q))return false;}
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
  const fc={},oc={},sc={ok:0,corrigir:0,duvida:0};let sem=0,sug=0,au=0,hu=0,fi=0;
  DADOS.forEach(r=>{r.f.forEach(f=>fc[f]=(fc[f]||0)+1);if(r.o)oc[r.o]=(oc[r.o]||0)+1;const v=rv(r.id);if(v.st)sc[v.st]++;else sem++;if((v.s||'').trim()||v.sug)sug++;if(v.final)fi++;if(v.auto)au++;else if(v.st)hu++;});
  const L=[['todos','Todos',DADOS.length],['alerta','Com alerta',DADOS.filter(r=>r.f.length).length]]
    .concat(Object.keys(FL).filter(f=>fc[f]).map(f=>[f,FL[f],fc[f]]))
    .concat(Object.keys(OR).filter(o=>oc[o]).map(o=>['o:'+o,OR[o],oc[o]]))
    .concat([['m:sem','Sem revisão',sem],['m:ok','OK',sc.ok],['m:corrigir','Corrigir',sc.corrigir],['m:duvida','Dúvida',sc.duvida],['m:sug','Com sugestão',sug],['m:final','Texto revisado salvo',fi],['m:humano','Revisado por pessoa',hu],['m:auto','Pré-revisão automática',au]]);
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
  $('#nota-rev').innerHTML=REMOTO.atualizado?`Última atualização no repositório: ${quando(REMOTO.atualizado)}${REMOTO.por?' por '+esc(nome(REMOTO.por)):''}.`:'Nenhuma revisão publicada ainda.';
}
function csv(v){return '"'+String(v??'').replace(/"/g,'""')+'"';}
async function exportar(tipo){
  const todos={...REMOTO.itens};if(editor())for(const [id,v] of Object.entries(PEND)){if(v.del)delete todos[id];else todos[id]=v;}
  if(tipo==='json')return baixar('revisao_ptbr.json',JSON.stringify(todos,null,1),'application/json');
  const linhas=[['id','grupo','arquivo','rotulo','pagina','status','texto_revisado','sugestao','motivo','nota','por','em','en','vita_ptbr'].map(csv).join(',')];
  for(const g of IDX.grupos){const D=await carregar(g.g);for(const r of D){const v=todos[r.id];if(!v)continue;
    linhas.push([r.id,g.g,r.a,r.l,r.p,v.st||'',v.final||'',v.sug||'',v.mot||'',v.s||'',v.por||'',v.em||'',limpo(r.e),limpo(r.t)].map(csv).join(','));}}
  for(const [id,v] of Object.entries(todos))if(id.startsWith('g:'))linhas.push([id,'graficos',id.slice(2),'','',v.st||'','','',v.mot||'',v.s||'',v.por||'',v.em||'','',''].map(csv).join(','));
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
  LISTA_G=G.filter(g=>FG==='todos'||g.status===FG||g.categoria===FG);
  $('#grade-g').innerHTML=LISTA_G.map((g,i)=>{
    const id='g:'+g.alvo_ptbr,v=rv(id);
    return `<article class="cg ${v.st?'st-'+v.st:''}" data-id="${esc(id)}"><div class="imgs" data-i="${i}" title="Abrir preview">
      <figure><span class="rot">EN</span><img loading="lazy" src="graficos/${g.categoria}/${g.imagem_en}" alt=""></figure>
      <figure><span class="rot pt">PT-BR</span>${g.status==='feito'?`<img loading="lazy" src="graficos/${g.categoria}/${g.alvo_ptbr}" alt="">`:'<span class="st-pendente">pendente</span>'}</figure><span class="lupa">⤢</span></div>
      <div class="inf"><b>${esc(g.descricao)}</b><span class="st-${g.status}">${g.status}</span><br>${esc(g.cpk)} · <code>${esc(g.caminho)}</code><br>${esc(g.dentro_de)} · ${esc(g.tamanho)} · ${esc(g.formato)}</div>
      ${g.status==='feito'?blocoRev(id,v,null):''}</article>`;}).join('');
}
/* ---------- preview de gráficos ---------- */
let LISTA_G=[],LB={lista:[],i:0,modo:'lado',zoom:false};
function abrirPreview(lista,i){LB.lista=lista;LB.i=i;if(LB.lista[i].status!=='feito'&&LB.modo!=='en')LB.modo='lado';$('#lb').hidden=false;document.body.classList.add('lb-aberto');lbDesenhar();}
function fecharPreview(){$('#lb').hidden=true;document.body.classList.remove('lb-aberto');}
function lbDesenhar(){
  const g=LB.lista[LB.i],feito=g.status==='feito';
  const en=`graficos/${g.categoria}/${g.imagem_en}`,pt=feito?`graficos/${g.categoria}/${g.alvo_ptbr}`:null;
  const fig=(src,rot,cls)=>`<figure class="${cls}"><span class="rot ${cls}">${rot}</span>${src?`<img src="${src}" alt="">`:'<span class="st-pendente">PT-BR pendente</span>'}</figure>`;
  let h='';
  if(LB.modo==='lado')h=fig(en,'EN','en')+fig(pt,'PT-BR','pt');else if(LB.modo==='en')h=fig(en,'EN','en');else h=fig(pt,'PT-BR','pt');
  const c=$('#lb-corpo');c.className='lb-corpo m-'+LB.modo+(LB.zoom?' real':'');c.innerHTML=h;
  $('#lb-tit').textContent=g.descricao;$('#lb-pos').textContent=`${LB.i+1} / ${LB.lista.length}`;
  $$('.lb-modos [data-m]').forEach(b=>b.classList.toggle('on',b.dataset.m===LB.modo));$('#lb-zoom').classList.toggle('on',LB.zoom);
  $('#lb-abrir').href=pt||en;
  const v=rv('g:'+g.alvo_ptbr);
  $('#lb-inf').innerHTML=`<span class="st-${g.status}">${g.status}</span> · ${esc(g.cpk)} · <code>${esc(g.caminho)}</code> · ${esc(g.dentro_de)} · ${esc(g.tamanho)} · ${esc(g.formato)}${v.st?` · <span class="selo s-${v.st}">${ST[v.st]}</span>`:''}${v.s?` <i>${esc(v.s)}</i>`:''}`;
}
function lbIr(d){LB.i=(LB.i+d+LB.lista.length)%LB.lista.length;lbDesenhar();}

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
  const redesenhaCartao=(c,id)=>{const r=DADOS.find(x=>x.id===id);if(r&&cont.id==='lista'){c.outerHTML=cartao(r);chips();}else if(cont.id!=='lista')graficos();};
  const salvar=(c)=>{const id=c.dataset.id,tx=c.querySelector('textarea.tx');if(!tx)return;
    const val=tx.value.replace(/\r/g,'').replace(/[ \t]+\n/g,'\n').trim(),orig=tx.dataset.orig;
    const v=rv(id);if(val===orig){marcar(id,grupoDe(),{final:undefined,st:v.st||'ok'});}else marcar(id,grupoDe(),{final:val,st:'ok'});
    aviso('Texto revisado salvo. Será enviado ao repositório.','ok',2000);redesenhaCartao(c,id);};
  cont.addEventListener('click',e=>{if(!editor())return;
    const s=e.target.closest('.salvar');if(s){salvar(s.closest('[data-id]'));return;}
    const d=e.target.closest('.desfazer');if(d){const c=d.closest('[data-id]');marcar(c.dataset.id,grupoDe(),{final:undefined});redesenhaCartao(c,c.dataset.id);}});
  cont.addEventListener('keydown',e=>{if(e.target.matches('textarea.tx')&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();salvar(e.target.closest('[data-id]'));}});
  let t={};cont.addEventListener('input',e=>{if(!e.target.matches('textarea.com')||!editor())return;const c=e.target.closest('[data-id]'),id=c.dataset.id;
    clearTimeout(t[id]);t[id]=setTimeout(()=>{marcar(id,grupoDe(),{s:e.target.value});},500);});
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
  ['#col-j','#col-s','#col-e','#col-p'].forEach(s=>{try{const v=localStorage.getItem('cfb_'+s.slice(1));if(v!==null)$(s).checked=v==='1';}catch(e){}});
  ['#col-j','#col-s','#col-e','#col-p','#mostrar-cod'].forEach(s=>$(s).onchange=()=>{try{localStorage.setItem('cfb_'+s.slice(1),$(s).checked?'1':'0');}catch(e){}cabecalho();redesenhar();});
  $('#mais').onclick=mostrar;
  $('#lista').addEventListener('click',e=>{const id=e.target.closest('.id');if(id){navigator.clipboard?.writeText(id.closest('[data-id]').dataset.id);aviso('Identificador copiado.','ok',1500);}});
  ligarRev($('#lista'),()=>GRUPO);ligarRev($('#grade-g'),()=>'graficos');
  $('#exportar').onclick=()=>exportar('csv');$('#exportar-json').onclick=()=>exportar('json');
  $('#importar').onchange=async e=>{const f=e.target.files[0];if(!f||!editor())return;const d=JSON.parse(await f.text());importar(d);e.target.value='';};
  $('#menu').onclick=()=>document.body.classList.toggle('menu-aberto');
  $$('.abas button').forEach(b=>b.onclick=()=>irAba(b.dataset.aba));
  $('#painel').onclick=e=>{const g=e.target.closest('[data-g]');if(g){irAba('textos');abrir(g.dataset.g);return;}const f=e.target.closest('.faixa-g figure');if(f){abrirPreview(IDX.graficos.filter(g=>g.status==='feito'),+f.dataset.i);return;}if(e.target.closest('.ver-g'))irAba('graficos');};
  $('#grade-g').addEventListener('click',e=>{const im=e.target.closest('.imgs');if(im)abrirPreview(LISTA_G,+im.dataset.i);});
  $('#lb-fechar').onclick=fecharPreview;$('.lb-nav.ant').onclick=()=>lbIr(-1);$('.lb-nav.prox').onclick=()=>lbIr(1);
  $('#lb').addEventListener('click',e=>{if(e.target.id==='lb'||e.target.id==='lb-corpo')fecharPreview();const m=e.target.closest('[data-m]');if(m){LB.modo=m.dataset.m;lbDesenhar();}});
  $('#lb-zoom').onclick=()=>{LB.zoom=!LB.zoom;lbDesenhar();};
  document.addEventListener('keydown',e=>{if($('#lb').hidden)return;const k=e.key;if(k==='Escape')fecharPreview();else if(k==='ArrowLeft')lbIr(-1);else if(k==='ArrowRight')lbIr(1);else if(k==='1'||k==='2'||k==='3'){LB.modo=['lado','en','pt'][+k-1];lbDesenhar();}else if(k==='z'||k==='Z'){LB.zoom=!LB.zoom;lbDesenhar();}});
  $('#ver-ajuda').onclick=e=>{e.preventDefault();$('#dlg-token').close();$('[data-aba="ajuda"]').click();};
  $('#entrar').onclick=()=>{if(editor()){if(nPend()&&!confirm(`Há ${nPend()} alteração(ões) não enviada(s). Sair mesmo assim? Elas continuam guardadas neste navegador.`))return;sair();return;}
    $('#erro-token').textContent='';$('#token').value='';$('#dlg-token').showModal();};
  $('#confirmar-token').onclick=async e=>{e.preventDefault();const tok=$('#token').value.trim();if(!tok)return;
    $('#confirmar-token').disabled=true;$('#erro-token').textContent='Verificando…';
    try{await entrar(tok,$('#lembrar').checked);$('#dlg-token').close();aviso(`Entrou como <b>${esc(nome(USUARIO))}</b>. As marcações serão enviadas ao repositório.`,'ok');}
    catch(err){$('#erro-token').textContent=err.message;}finally{$('#confirmar-token').disabled=false;}};
  $('#sync').onclick=()=>{clearTimeout(tSync);sincronizar();};
  document.addEventListener('click',e=>{if(e.target.id==='imp-antiga'){const ant=lerJSON(K_ANTIGA,{});
    const conv={};for(const [id,v] of Object.entries(ant))conv[id]={st:v.st==='revisar'?'corrigir':v.st,s:v.s};importar(conv);localStorage.removeItem(K_ANTIGA);$('#aviso').hidden=true;}});
  window.addEventListener('beforeunload',e=>{if(editor()&&nPend()){e.preventDefault();e.returnValue='';}});
  if(tk){try{await entrar(tk,!!localStorage.getItem(K_TOKEN));}catch{sair();aviso('O token salvo não é mais válido. Entre novamente.','erro');}}
  aplicarModo();
  const h=location.hash.slice(1);
  if(IDX.grupos.some(g=>g.g===h)){irAba('textos');abrir(h);}else{abrir(IDX.grupos[0].g).then(()=>history.replaceState(null,'',location.pathname));painel();}
}

/* ---------- painel inicial ---------- */
let STATUS=null;
const fmtN=n=>Number(n).toLocaleString('pt-BR');
function pct(a,b){return b?100*a/b:0;}
function anel(p,rot,cor,sub){const r=52,c=2*Math.PI*r,o=c*(1-Math.min(p,100)/100);
  return `<div class="anel"><svg viewBox="0 0 130 130"><circle cx="65" cy="65" r="${r}" class="trilho"/><circle cx="65" cy="65" r="${r}" class="valor" style="stroke:${cor};stroke-dasharray:${c};stroke-dashoffset:${o}"/></svg>
    <div class="anel-txt"><b>${p.toFixed(p<10&&p>0?1:0)}%</b><span>${rot}</span></div><small>${sub}</small></div>`;}
function revisaoPorGrupo(){
  const por={},st={ok:0,corrigir:0,duvida:0},rec=[],quem={};let au=0;
  for(const [id,v0] of Object.entries(REMOTO.itens)){const v=v0;if(!v.st&&!v.s)continue;
    if(v.st){st[v.st]=(st[v.st]||0)+1;if(!id.startsWith('g:'))por[v.g]=(por[v.g]||0)+1;}
    if(!v.auto){rec.push([id,v]);if(v.por)quem[nome(v.por)]=(quem[nome(v.por)]||0)+1;}else au++;}
  rec.sort((a,b)=>(b[1].em||'').localeCompare(a[1].em||''));
  return {por,st,rec:rec.slice(0,8),quem,au};
}
function irAba(n){$$('.abas button').forEach(x=>x.classList.toggle('ativa',x.dataset.aba===n));$$('.aba').forEach(a=>a.classList.toggle('ativa',a.id==='aba-'+n));
  if(n==='graficos')graficos();if(n==='inicio')painel();window.scrollTo(0,0);}
async function painel(){
  if(!STATUS){try{STATUS=await (await fetch('data/status.json?t='+Date.now())).json();}catch{STATUS={etapas:[],testes:[]};}}
  const G=IDX.grupos,tot=G.reduce((a,g)=>a+g.n,0);
  const o={switch:0,nova:0,en:0,outro:0};G.forEach(g=>{for(const [k,v] of Object.entries(g.origem||{}))o[k in o&&k?k:'outro']+=v;});
  const trad=o.switch+o.nova,R=revisaoPorGrupo(),rev=R.st.ok+R.st.corrigir+R.st.duvida-Object.keys(REMOTO.itens).filter(i=>i.startsWith('g:')&&REMOTO.itens[i].st).length;
  const GF=IDX.graficos,gfeitos=GF.filter(g=>g.status==='feito');
  const pr=pct(rev,tot),pt=pct(trad,tot),pg=pct(gfeitos.length,GF.length);
  const geral=(pt*0.5+pg*0.2+pr*0.3);
  // torre: andares de baixo (primeiro grupo) para cima
  const andares=[...G].map((g,i)=>{const r=R.por[g.g]||0,tr=(g.origem?.switch||0)+(g.origem?.nova||0);
    return `<div class="andar" data-g="${g.g}" title="${esc(g.nome)}: ${fmtN(r)} de ${fmtN(g.n)} revisadas">
      <span class="n-andar">${String(i+1).padStart(2,'0')}</span>
      <div class="blocos"><i class="b-trad" style="width:${pct(tr,g.n)}%"></i><i class="b-rev" style="width:${pct(r,g.n)}%"></i></div>
      <span class="nome-andar">${esc(g.nome)}</span><span class="pc-andar">${pct(r,g.n).toFixed(0)}%</span></div>`;}).reverse().join('');
  const altura=Math.max(4,Math.min(96,pr));
  const est={feito:'✓',andamento:'◐',pendente:'○'};
  $('#painel').innerHTML=`
  <section class="heroi">
    <div class="heroi-txt">
      <img src="assets/logo.png" alt="Catherine: Full Body" class="heroi-logo">
      <p class="heroi-sub">Tradução PT-BR para PS Vita · <b>${esc(STATUS.build||'')}</b></p>
      <div class="aneis">
        ${anel(pt,'traduzido','var(--rosa)',`${fmtN(trad)} de ${fmtN(tot)} páginas`)}
        ${anel(pr,'revisado','var(--ok)',`${fmtN(rev)} páginas${R.au?` · ${fmtN(R.au)} automáticas`:''}`)}
        ${anel(pg,'gráficos','var(--duvida)',`${gfeitos.length} de ${GF.length} imagens`)}
      </div>
      <div class="geral"><span>Progresso geral</span><div class="barra-geral"><i style="width:${geral}%"></i></div><b>${geral.toFixed(0)}%</b></div>
      <p class="nota-geral">Média ponderada: tradução 50% · revisão 30% · gráficos 20%.</p>
    </div>
  </section>

  <section class="cards">
    <div class="card"><span class="ic">♥</span><b>${fmtN(tot)}</b><span>páginas de texto</span></div>
    <div class="card c-sw"><span class="ic">⇄</span><b>${fmtN(o.switch)}</b><span>vindas do Switch</span></div>
    <div class="card c-nv"><span class="ic">✎</span><b>${fmtN(o.nova)}</b><span>novas ou ajustadas para o Vita</span></div>
    <div class="card c-en"><span class="ic">!</span><b>${fmtN(o.en)}</b><span>ainda iguais ao inglês</span></div>
    <div class="card c-au"><span class="ic">⚙</span><b>${fmtN(R.au)}</b><span>pré-revisadas automaticamente</span></div>
    <div class="card c-ok"><span class="ic">✓</span><b>${fmtN(R.st.ok)}</b><span>marcadas OK</span></div>
    <div class="card c-co"><span class="ic">✗</span><b>${fmtN(R.st.corrigir)}</b><span>para corrigir</span></div>
    <div class="card c-du"><span class="ic">?</span><b>${fmtN(R.st.duvida)}</b><span>com dúvida</span></div>
  </section>

  <div class="duas">
    <section class="quadro torre-q">
      <h2>A Torre da Revisão <small>cada andar é uma seção; suba até o topo</small></h2>
      <div class="torre">
        <div class="topo-torre">TOPO</div>
        ${andares}
        <div class="base-torre"></div>
      </div>
      <div class="leg-torre"><span><i class="b-trad"></i>traduzido</span><span><i class="b-rev"></i>revisado</span><span class="dica">Clique num andar para abrir a seção.</span></div>
    </section>

    <div class="coluna">
      <section class="quadro sessoes">
        <h2>Sessões finalizadas <small>vezes que o jogo foi zerado com a tradução</small></h2>
        <div class="sess-topo"><b class="sess-n">${(STATUS.sessoes||[]).length}</b>
          <span>${(STATUS.sessoes||[]).length?'sessões completas do início ao final':'Nenhuma ainda. A primeira sessão completa vai aparecer aqui.'}</span></div>
        ${(STATUS.sessoes||[]).length?`<ul class="sess-lista">${STATUS.sessoes.map(s=>`<li><b>${esc(s.jogador||'')}</b> · ${esc(s.build||'')} · ${esc(s.onde||'')}${s.final?` · final: ${esc(s.final)}`:''}<span>${esc(s.data?new Date(s.data+'T12:00').toLocaleDateString('pt-BR'):'')}</span></li>`).join('')}</ul>`:''}
      </section>
      <section class="quadro">
        <h2>Etapas <small>${esc(STATUS.atualizado?new Date(STATUS.atualizado+'T12:00').toLocaleDateString('pt-BR'):'')}</small></h2>
        <ul class="etapas">${(STATUS.etapas||[]).map(e=>`<li class="e-${e.estado}"><span>${est[e.estado]||'○'}</span>${esc(e.nome)}</li>`).join('')}</ul>
        <h3>Testes</h3>
        <ul class="testes">${(STATUS.testes||[]).map(t=>`<li><b>${esc(t.build)}</b> · ${esc(t.onde)}<br><span>${esc(t.resultado)}</span></li>`).join('')}</ul>
      </section>
      <section class="quadro">
        <h2>Últimas revisões</h2>
        ${R.rec.length?`<ul class="recentes">${R.rec.map(([id,v])=>`<li><span class="selo s-${v.st||'x'}">${ST[v.st]||'Nota'}</span><code>${esc(id.replace(/^g:/,'gráfico: ').split(':').slice(0,2).join(':'))}</code><span class="q">${esc(nome(v.por||''))} · ${quando(v.em)}</span>${v.s?`<div class="sug">${esc(v.s)}</div>`:''}</li>`).join('')}</ul>`
          :'<p class="vazio-p">Nenhuma revisão feita por pessoas ainda. Assim que alguém marcar páginas, elas aparecem aqui.</p>'}
        ${Object.keys(R.quem).length?`<div class="revisores">${Object.entries(R.quem).sort((a,b)=>b[1]-a[1]).map(([q,n])=>`<span>🐑 ${esc(q)} <b>${n}</b></span>`).join('')}</div>`:''}
      </section>
    </div>
  </div>

  <section class="quadro">
    <h2>Gráficos traduzidos <small>${gfeitos.length} de ${GF.length}</small></h2>
    <div class="faixa-g">${gfeitos.map((g,i)=>`<figure data-i="${i}" data-cat="${esc(g.categoria)}" title="${esc(g.descricao)}"><img loading="lazy" src="graficos/${g.categoria}/${g.alvo_ptbr}" alt=""><figcaption>${esc(g.descricao)}</figcaption></figure>`).join('')}</div>
    <button class="sec ver-g">Ver todos os gráficos →</button>
  </section>

  <section class="quadro">
    <h2>Seções</h2>
    <table class="tab-sec"><thead><tr><th>Seção</th><th>Páginas</th><th>Origem do texto</th><th>Revisão</th><th>Alertas</th></tr></thead><tbody>
    ${G.map(g=>{const og=g.origem||{},r=R.por[g.g]||0,al=Object.values(g.flags||{}).reduce((a,b)=>a+b,0);
      return `<tr data-g="${g.g}"><td>${esc(g.nome)}</td><td>${fmtN(g.n)}</td>
      <td><div class="pilha" title="Switch ${og.switch||0} · nova ${og.nova||0} · igual EN ${og.en||0}"><i class="p-sw" style="width:${pct(og.switch||0,g.n)}%"></i><i class="p-nv" style="width:${pct(og.nova||0,g.n)}%"></i><i class="p-en" style="width:${pct(og.en||0,g.n)}%"></i></div></td>
      <td><div class="pilha"><i class="p-ok" style="width:${pct(r,g.n)}%"></i></div><small>${pct(r,g.n).toFixed(0)}%</small></td><td>${al?'⚠ '+al:'—'}</td></tr>`;}).join('')}
    </tbody></table>
    <div class="leg-torre"><span><i class="p-sw"></i>do Switch</span><span><i class="p-nv"></i>nova/ajustada</span><span><i class="p-en"></i>igual ao inglês</span><span><i class="p-ok"></i>revisado</span></div>
  </section>
  <p class="rodape-painel">Projeto de fã, sem vínculo com a Atlus ou a SEGA. Arte, logo e fonte são do jogo original. <a href="https://github.com/WolffsRoom/CatherineFullBody-PTBR">Repositório</a> · Wolff's Room</p>`;
}
function importar(d){let n=0;
  for(const [id,v] of Object.entries(d)){if(!v||(!v.st&&!v.s))continue;const st=v.st==='revisar'?'corrigir':v.st;
    PEND[id]={...v,st:ST[st]?st:'',g:v.g||'',por:v.por||USUARIO,em:v.em||new Date().toISOString()};n++;}
  salvarPend();redesenhar();aviso(`${n} marcações importadas. Enviando…`,'info');sincronizar();}
init();

// Gestão: Hoje (entregas e cobranças), Clientes (histórico) e Caixa com metas
const addD=(s,n)=>{const d=new Date(s+"T12:00");d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
const difD=(a,b)=>Math.round((new Date(b+"T12:00")-new Date(a+"T12:00"))/864e5);
const totPed=v=>(+v.total||0)+(+v.frete||0);
const entregasHoje=()=>S.ven.filter(v=>(v.sp==="pronto")||(aguarda(v)&&v.previsao&&v.previsao<=hoje()));

// ---------- HOJE ----------
function cobrarHoje(id){cobrar(id);const v=gv(id);v.cobradoEm=hoje();put("ven",v);V[tab]()}
function linhaHoje(v,ent){
  const id=jsEsc(v.id),s=saldoRestantePedido(v),sp=v.sp||"fila",atr=v.previsao&&v.previsao<hoje()&&aguarda(v)?difD(v.previsao,hoje()):0;
  return `<div class="item pp-h"><div><b>${v.num?"#"+v.num+" · ":""}${esc(v.cli)}</b> <span class="tag">${SP[sp]}</span>${atr?` <span class="tag er">${atr}d de atraso</span>`:""}<div class="mu">${esc(String(v.item||"").slice(0,80))}${s>0?` · <b>saldo ${R(s)}</b>`:""}${v.cobradoEm?` · cobrado em ${fd(v.cobradoEm)}`:""}</div></div>
  <div class="row"><button class="btn s m" onclick="abrirPedido('${id}')">Abrir</button>${ent?`${sp==="pronto"?`<button class="btn w m" onclick="avisa('${id}')">Avisar</button>`:""}<button class="btn m" onclick="setSp('${id}','ent')">Entregue</button>`:""}${s>0?`<button class="btn w m" onclick="cobrarHoje('${id}')">Cobrar ${R(s)}</button><button class="btn s m" onclick="registrarPagamentoModal('${id}')">+ Pag.</button>`:""}</div></div>`;
}
V.hoje=()=>{
  const h=hoje(),ativos=S.ven.filter(aguarda),atras=ativos.filter(v=>v.previsao&&v.previsao<h&&v.sp!=="pronto"),dia=ativos.filter(v=>v.previsao===h&&v.sp!=="pronto"),prontos=S.ven.filter(v=>v.sp==="pronto"),prox=ativos.filter(v=>v.previsao>h&&v.previsao<=addD(h,3)).sort((a,b)=>a.previsao.localeCompare(b.previsao));
  const dev=S.ven.filter(v=>contaNoFaturamento(v)&&saldoRestantePedido(v)>0),venc=dev.filter(v=>v.sp==="ent").sort((a,b)=>(a.cobradoEm||"").localeCompare(b.cobradoEm||"")||(a.dataEnt||a.data).localeCompare(b.dataEnt||b.data)),naEnt=dev.filter(v=>v.sp==="pronto"||(aguarda(v)&&v.previsao&&v.previsao<=h)),soma=l=>l.reduce((a,v)=>a+saldoRestantePedido(v),0);
  const sec=(t,l,ent,vazio)=>`<div class="card"><h3>${t} <span class="mu">(${l.length})</span></h3>${l.map(v=>linhaHoje(v,ent)).join("")||`<span class="mu">${vazio}</span>`}</div>`;
  $("v").innerHTML=`<div class="pg-h"><h2>Hoje</h2><span class="mu">${new Date().toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long"})}</span></div>
  <div class="grid"><div class="kpi"><small>Entregas para hoje</small><div class="val">${atras.length+dia.length+prontos.length}</div></div><div class="kpi"><small>Cobrar agora</small><div class="val">${R(soma(venc)+soma(naEnt.filter(v=>!venc.includes(v))))}</div></div><div class="kpi"><small>Total a receber</small><div class="val">${R(soma(dev))}</div></div></div>
  <div style="height:14px"></div>
  ${sec("⚠️ Entregas atrasadas",atras,true,"Nada atrasado. 👏")}${sec("📦 Entregar hoje",dia,true,"Nenhuma entrega com prazo hoje.")}${sec("✔ Prontos aguardando retirada",prontos,true,"Nenhum pedido pronto parado.")}
  ${sec("💸 Cobranças: já entregues com saldo",venc,false,"Ninguém devendo por pedido entregue. 🎉")}${sec("🧾 Cobrar na entrega",naEnt,false,"Nenhuma cobrança de entrega pendente.")}${sec("📅 Próximos 3 dias",prox,false,"Sem entregas previstas.")}`;
};

// ---------- CLIENTES ----------
let CLI_UI={q:"",f:"todos",sel:""};
function resumoClientes(){
  const m=new Map();
  S.cli.forEach(c=>m.set(c.nome.toLowerCase(),{id:c.id,nome:c.nome,tel:c.tel||"",empresa:c.empresa||"",obs:c.obs||"",ped:[]}));
  S.ven.forEach(v=>{const k=String(v.cli||"").toLowerCase();if(!k)return;if(!m.has(k))m.set(k,{nome:v.cli,tel:v.tel||"",empresa:v.empresa||"",obs:"",ped:[]});const c=m.get(k);if(!c.tel&&v.tel)c.tel=v.tel;c.ped.push(v)});
  return[...m.values()].map(c=>{const ok=c.ped.filter(contaNoFaturamento);c.total=ok.reduce((a,v)=>a+totPed(v),0);c.aberto=ok.reduce((a,v)=>a+saldoRestantePedido(v),0);c.n=ok.length;c.ultimo=c.ped.map(v=>v.data).sort().pop()||"";c.inativo=c.ultimo&&difD(c.ultimo,hoje())>60;return c});
}
function listaCli(){
  const q=CLI_UI.q.trim().toLowerCase(),dg=q.replace(/\D/g,""),F={todos:()=>1,saldo:c=>c.aberto>0,fieis:c=>c.n>=3,inativos:c=>c.inativo};
  const l=resumoClientes().filter(c=>F[CLI_UI.f](c)&&(!q||c.nome.toLowerCase().includes(q)||(c.empresa||"").toLowerCase().includes(q)||(dg.length>=3&&c.tel.replace(/\D/g,"").includes(dg)))).sort((a,b)=>b.total-a.total);
  $("cliList").innerHTML=`<p class="mu">${l.length} cliente(s)</p>`+(l.map(c=>`<div class="card pp-h" style="cursor:pointer" onclick="abrirCliente('${jsEsc(c.nome)}')"><div><b>${esc(c.nome)}</b>${c.n>=3?' <span class="tag">⭐ Fiel</span>':""}${c.inativo?' <span class="tag">😴 +60 dias</span>':""}${c.aberto>0?` <span class="tag er">deve ${R(c.aberto)}</span>`:""}<div class="mu">${c.n} pedido(s) · ${R(c.total)}${c.ultimo?" · último "+fd(c.ultimo):""}${c.tel?" · "+esc(c.tel):""}</div></div><button class="btn w m" onclick="event.stopPropagation();wa('${jsEsc(c.tel)}','Olá, *${jsEsc(c.nome)}*! Tudo bem? 👋')">WhatsApp</button></div>`).join("")||'<div class="card mu">Nenhum cliente encontrado.</div>');
}
V.cli=()=>{
  $("v").innerHTML=`<div class="pg-h"><h2>Clientes</h2><button class="btn" onclick="novoPedido()">+ Novo pedido</button></div><div class="card"><input type="search" placeholder="🔎 Buscar por nome, empresa ou WhatsApp" value="${esc(CLI_UI.q)}" oninput="CLI_UI.q=this.value;listaCli()"><div class="row">${[["todos","Todos"],["saldo","Com saldo"],["fieis","Fiéis (3+)"],["inativos","Inativos"]].map(([k,t])=>`<button class="chip ${CLI_UI.f===k?"on":""}" onclick="CLI_UI.f='${k}';V.cli()">${t}</button>`).join("")}</div></div><div id="cliList"></div>`;
  listaCli();
};
function abrirCliente(n){CLI_UI.sel=n;tab="cliente";nav();V.cliente();scrollTo(0,0)}
function salvaCliente(){
  const n=CLI_UI.sel,c=S.cli.find(x=>x.nome.toLowerCase()===n.toLowerCase())||{id:uid(),nome:n};
  c.tel=g("clT").trim();c.empresa=g("clE").trim();c.obs=g("clO").trim();put("cli",c);toast("Cliente salvo");V.cliente();
}
V.cliente=()=>{
  const c=resumoClientes().find(x=>x.nome.toLowerCase()===CLI_UI.sel.toLowerCase());
  if(!c)return go("cli");
  const ped=[...c.ped].sort((a,b)=>b.data.localeCompare(a.data)),cont={};
  ped.filter(contaNoFaturamento).forEach(v=>prodProg(v).forEach(x=>cont[x.nome]=(cont[x.nome]||0)+x.qtd));
  const top=Object.entries(cont).sort((a,b)=>b[1]-a[1]).slice(0,4);
  $("v").innerHTML=`<div class="pg-h"><button class="btn s" onclick="go('cli')">← Clientes</button><span><button class="btn s" onclick="novoPedido();$('npC').value='${jsEsc(c.nome)}';$('npT').value='${jsEsc(c.tel)}'">+ Novo pedido</button> ${ped[0]?`<button class="btn s" onclick="repetirPedido('${jsEsc(ped[0].id)}')">⧉ Repetir último</button> `:""}<button class="btn w" onclick="wa('${jsEsc(c.tel)}','Olá, *${jsEsc(c.nome)}*! Tudo bem? 👋')">WhatsApp</button></span></div>
  <div class="card"><h2>${esc(c.nome)}</h2>${c.aberto>0?`<span class="tag er">Saldo em aberto ${R(c.aberto)}</span>`:'<span class="tag">Em dia ✅</span>'}</div>
  <div class="grid"><div class="kpi"><small>Pedidos</small><div class="val">${c.n}</div></div><div class="kpi"><small>Total comprado</small><div class="val">${R(c.total)}</div></div><div class="kpi"><small>Ticket médio</small><div class="val">${R(c.n?c.total/c.n:0)}</div></div><div class="kpi"><small>Cliente desde</small><div class="val">${ped.length?fd(ped[ped.length-1].data):"-"}</div></div></div>
  ${top.length?`<div class="card" style="margin-top:14px"><h3>Mais pedidos</h3><div class="row">${top.map(([n,q])=>`<span class="tag">${q}x ${esc(n)}</span>`).join("")}</div></div>`:""}
  <div class="card" style="margin-top:14px"><h3>Dados</h3><div class="grid"><div><label>WhatsApp</label><input id="clT" value="${esc(c.tel)}"></div><div><label>Empresa</label><input id="clE" value="${esc(c.empresa)}"></div></div><label>Anotações (gostos, endereço, apelido…)</label><textarea id="clO" rows="3">${esc(c.obs)}</textarea><div class="row"><button class="btn" onclick="salvaCliente()">Salvar</button>${c.id?`<button class="btn d" onclick="del('cli','${jsEsc(c.id)}');go('cli')">Excluir cadastro</button>`:""}</div></div>
  <h3 style="margin-top:14px">Histórico de pedidos</h3>${ped.map(v=>`<div class="card pp-h"><div><b>${v.num?"#"+v.num+" · ":""}${fd(v.data)}</b> <span class="tag">${SP[v.sp||"fila"]}</span><div class="mu">${esc(String(v.item||"").slice(0,90))}</div><div class="mu">${R(totPed(v))}${saldoRestantePedido(v)>0?` · saldo ${R(saldoRestantePedido(v))}`:""}</div></div><div class="row"><button class="btn s m" onclick="abrirPedido('${jsEsc(v.id)}')">Abrir</button><button class="btn s m" onclick="repetirPedido('${jsEsc(v.id)}')">Repetir</button></div></div>`).join("")||'<div class="card mu">Ainda sem pedidos.</div>'}`;
};

// ---------- CAIXA E METAS ----------
let CX={m:hoje().slice(0,7)};
const mesDe=(m,n)=>{const[y,k]=m.split("-").map(Number),d=new Date(y,k-1+n,1);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")};
const nomeMes=(m,l)=>new Date(m+"-15T12:00").toLocaleDateString("pt-BR",l?{month:"long",year:"numeric"}:{month:"short"});
function movMes(m){
  let ent=0,fat=0,custo=0;const lista=[];
  S.ven.forEach(v=>{
    if(!contaNoFaturamento(v))return;
    if((v.data||"").startsWith(m)){fat+=totPed(v);custo+=+v.custo||0}
    (v.pagos?.length?v.pagos:v.pago?[{valor:v.total,data:v.data,forma:"Pix"}]:[]).forEach(p=>{if((p.data||v.data||"").startsWith(m)){ent+=+p.valor||0;lista.push({data:p.data||v.data,cli:v.cli,forma:p.forma||"Pix",valor:+p.valor||0})}});
  });
  const dl=S.des.filter(d=>(d.data||"").startsWith(m)),des=dl.reduce((a,d)=>a+(+d.valor||0),0);
  return{ent,fat,custo,des,dl,lista,lucro:fat-custo-des,saldo:ent-des};
}
function setMeta(k,v){S.cfg.metas={...(S.cfg.metas||{}),[k]:Math.max(0,+v||0)};salvaManut();V.caixa()}
function barraMeta(t,val,meta,proj){
  const p=meta?Math.min(100,Math.round(val/meta*100)):0;
  return `<div class="pp"><div class="pp-h"><b>${t}</b><span>${R(val)}${meta?` de ${R(meta)} · ${p}%`:""}</span></div><div class="bar layers"><i style="width:${p}%"></i></div>${meta?`<div class="mu">${val>=meta?"🎯 Meta batida!":`Faltam ${R(meta-val)}`}${proj!=null&&val<meta?` · no ritmo atual fecha em ${R(proj)}`:""}</div>`:""}</div>`;
}
V.caixa=()=>{
  const m=CX.m,d=movMes(m),M=S.cfg.metas||{},atual=m===hoje().slice(0,7),dia=new Date().getDate(),dm=new Date(+m.slice(0,4),+m.slice(5),0).getDate();
  const ser=[...Array(6)].map((_,i)=>{const x=mesDe(m,i-5);return{x,...movMes(x)}}),mx=Math.max(1,...ser.flatMap(s=>[s.ent,s.des]));
  $("v").innerHTML=`<div class="pg-h"><h2>Caixa e metas</h2><span class="row"><button class="btn s m" onclick="CX.m=mesDe(CX.m,-1);V.caixa()">◀</button><b style="text-transform:capitalize">${nomeMes(m,1)}</b><button class="btn s m" onclick="CX.m=mesDe(CX.m,1);V.caixa()">▶</button></span></div>
  <div class="grid"><div class="kpi"><small>Recebido</small><div class="val">${R(d.ent)}</div></div><div class="kpi"><small>Despesas</small><div class="val">${R(d.des)}</div></div><div class="kpi"><small>Saldo do mês</small><div class="val" style="color:var(--${d.saldo>=0?"ok":"er"})">${R(d.saldo)}</div></div><div class="kpi"><small>Vendido no mês</small><div class="val">${R(d.fat)}</div></div></div>
  <div class="card" style="margin-top:14px"><h3>🎯 Metas do mês</h3><div class="grid"><div><label>Meta de vendas (R$)</label><input type="number" min="0" value="${M.fat||""}" onchange="setMeta('fat',this.value)"></div><div><label>Meta de lucro (R$)</label><input type="number" min="0" value="${M.lucro||""}" onchange="setMeta('lucro',this.value)"></div></div>${barraMeta("Vendas",d.fat,M.fat,atual?d.fat/dia*dm:null)}${barraMeta("Lucro (vendas − custo − despesas)",d.lucro,M.lucro,atual?d.lucro/dia*dm:null)}</div>
  <div class="card"><h3>Últimos 6 meses</h3><div class="mchart">${ser.map(s=>`<div class="mcol"><div class="mb"><i title="Recebido ${R(s.ent)}" style="height:${s.ent/mx*100}%;background:var(--ok)"></i><i title="Despesas ${R(s.des)}" style="height:${s.des/mx*100}%;background:var(--er)"></i></div><small>${nomeMes(s.x)}</small></div>`).join("")}</div><p class="mu">🟩 recebido · 🟥 despesas</p></div>
  <div class="card"><div class="pp-h"><h3>Entradas</h3><span class="mu">${d.lista.length}</span></div>${d.lista.sort((a,b)=>b.data.localeCompare(a.data)).slice(0,15).map(x=>`<div class="item pp-h"><span>${fd(x.data)} · ${esc(x.cli)} · ${esc(x.forma)}</span><b>${R(x.valor)}</b></div>`).join("")||'<span class="mu">Sem entradas neste mês.</span>'}</div>
  <div class="card"><div class="pp-h"><h3>Despesas</h3><button class="btn s m" onclick="go('des')">+ Lançar</button></div>${d.dl.sort((a,b)=>b.data.localeCompare(a.data)).slice(0,15).map(x=>`<div class="item pp-h"><span>${fd(x.data)} · ${esc(x.desc)}</span><b>${R(x.valor)}</b></div>`).join("")||'<span class="mu">Sem despesas neste mês.</span>'}</div>`;
};

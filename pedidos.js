function renderCalendarioEntregas(pedidos){
  const comPrazo=pedidos
    .filter(v=>aguarda(v)&&v.previsao)
    .sort((a,b)=>(a.previsao||"").localeCompare(b.previsao||""));
  if(!comPrazo.length){
    return `<div class="card-sub"><span class="mu">Nenhum pedido ativo com data de entrega definida no calendário.</span></div>`;
  }
  const grupos=new Map();
  comPrazo.forEach(v=>{
    const d=v.previsao;
    if(!grupos.has(d))grupos.set(d,[]);
    grupos.get(d).push(v);
  });
  const hojeStr=hoje();
  return `<div class="cal-grid">
    ${[...grupos.entries()].map(([dataStr,listaDia])=>{
      const isHoje=dataStr===hojeStr;
      const isAtrasado=dataStr<hojeStr;
      const clsDay=isHoje?"hoje":(isAtrasado?"atrasado":"");
      const badgeDia=isHoje?`<span class="tag wn">Hoje</span>`:(isAtrasado?`<span class="tag er">Atrasado</span>`:`<span class="tag ok">Agendado</span>`);
      return `<div class="cal-day ${clsDay}">
        <div class="cal-day-head">
          <b>📅 ${fd(dataStr)}</b>
          ${badgeDia}
        </div>
        ${listaDia.map(v=>{
          const imp=getImpressora(v.impressoraId);
          const coresTxt=coresDoPedido(v);
          return `<div class="cal-ped" role="button" tabindex="0" onclick="abrirPedido('${jsEsc(v.id)}')" onkeydown="if(event.key==='Enter')this.click()">
            <b>${v.num?"#"+v.num+" · ":""}${esc(v.cli)}</b> <span class="tag">${SP[v.sp||"fila"]}</span>
            <div class="mu">${esc(v.item)} (${Math.max(1,+v.qtd||1)} un)</div>
            ${coresTxt?`<div class="mu">🎨 <b>Cores:</b> ${esc(coresTxt)}</div>`:""}
            <div class="mu">${imp?`🖨️ ${esc(imp.nome)}`:""}${v.prazoManual?" · <b>(Prazo manual)</b>":""}</div>
          </div>`;
        }).join("")}
      </div>`;
    }).join("")}
  </div>`;
}

function abrirModificarPedidoModal(id){
  const v=gv(id);
  if(!v)return;
  const imps=getImpressoras();
  const coresAtual=coresDoPedido(v);
  const bg=document.createElement("div");
  bg.className="modal-bg";
  bg.innerHTML=`<div class="card" style="max-width:480px;width:100%;margin:0">
    <h2>Modificar pedido ${v.num?"#"+esc(v.num):""}</h2>
    <p class="mu">Atualize os dados do pedido mesmo após aprovação.</p>
    <div class="grid">
      <div><label>Cliente</label><input id="mpCli" value="${esc(v.cli||"")}"></div>
      <div><label>Telefone / WhatsApp</label><input id="mpTel" value="${esc(v.tel||"")}"></div>
      
      <div><label>Status do pedido</label><select id="mpSp">
        ${Object.entries(SP).map(([k,rot])=>`<option value="${k}"${(v.sp||"fila")===k?" selected":""}>${esc(rot)}</option>`).join("")}
      </select></div>
      <div><label>Valor do pedido (R$)</label><input id="mpTot" type="number" step="0.01" min="0" value="${esc(v.total||0)}"></div>
      <div><label>Frete (R$)</label><input id="mpFrete" type="number" step="0.01" min="0" value="${esc(v.frete||0)}"></div>
      <div><label>Impressora</label><select id="mpImp">
        ${imps.map(im=>`<option value="${esc(im.id)}"${(v.impressoraId||imps[0]?.id)===im.id?" selected":""}>${esc(im.nome)}</option>`).join("")}
      </select></div>
      <div><label>Data prevista de entrega</label><input id="mpPrev" type="date" value="${esc(v.previsao||"")}"></div>
    </div>
    <div style="margin-top:8px">
      <label>Produtos e quantidades</label><div id="mpItens">${prodProg(v).map(linhaMp).join("")}</div><button type="button" class="btn s m" onclick="$('mpItens').insertAdjacentHTML('beforeend',linhaMp({nome:'',qtd:1,feitas:0}))">+ produto</button>
      <label style="margin-top:8px">Item / descrição</label>
      <input id="mpItem" value="${esc(v.item||"")}">
    </div>
    <div style="margin-top:8px">
      <label>Cores / filamentos do pedido</label>
      <input id="mpCores" value="${esc(coresAtual)}" placeholder="Ex: Branco (PLA), Preto (PETG)">
    </div>
    <label class="chk" style="margin-top:10px">
      <input type="checkbox" id="mpManual" ${v.prazoManual?"checked":""}> Marcar data como <b>(Prazo manual)</b>
    </label>
    <div class="row">
      <button class="btn" id="mpSave">Salvar alterações</button>
      <button class="btn s" id="mpCancel">Cancelar</button>
    </div>
  </div>`;
  document.body.appendChild(bg);
  bg.querySelector("#mpCancel").onclick=()=>bg.remove();
  bg.onclick=ev=>{if(ev.target===bg)bg.remove()};
  bg.querySelector("#mpSave").onclick=()=>{
    v.cli=(bg.querySelector("#mpCli").value||"").trim()||v.cli;
    v.tel=(bg.querySelector("#mpTel").value||"").trim();
    const lst=[...bg.querySelectorAll(".mpL")].map(r=>{const q=Math.max(1,Math.round(+r.querySelector(".q").value||1));return{nome:r.querySelector(".n").value.trim()||"Item",qtd:q,feitas:Math.min(q,+r.dataset.f||0),unit:+r.dataset.u||0}});
    if(lst.length)salvaProg(v,lst);
    v.sp=bg.querySelector("#mpSp").value||"fila";
    v.total=Math.max(0,+bg.querySelector("#mpTot").value||0);
    v.frete=Math.max(0,+bg.querySelector("#mpFrete").value||0);
    v.impressoraId=bg.querySelector("#mpImp").value||v.impressoraId;
    v.previsao=bg.querySelector("#mpPrev").value||"";
    v.item=(bg.querySelector("#mpItem").value||"").trim()||v.item;
    v.coresResumo=(bg.querySelector("#mpCores").value||"").trim();
    v.prazoManual=!!bg.querySelector("#mpManual").checked;
    if(v.sp==="ent"&&!v.dataEnt)v.dataEnt=hoje();
    if(v.sp==="ent"||v.sp==="pronto")completa(v);
    put("ven",v);
    bg.remove();
    nav();
    V[tab]();
    toast("Pedido atualizado com sucesso!");
  };
}

const linhaMp=x=>`<div class="row mpL" style="margin:6px 0" data-f="${x.feitas}" data-u="${x.unit||0}"><input class="n" style="flex:1;width:auto" value="${esc(x.nome)}" placeholder="Produto"><input class="q" type="number" min="1" style="width:80px" value="${x.qtd}"><button type="button" class="btn d m" onclick="this.parentNode.remove()">✕</button></div>`;
function prodProg(v){
  if(v.producao?.length)return v.producao.map(x=>({...x}));
  const o=S.orc.find(x=>x.id===v.orc);
  let l=[];
  const plate=o?.plateGlobal?(o.itensPlate||[]).filter(x=>x.nome):[];
  if(plate.length)l=plate.map(x=>({nome:x.nome,qtd:+x.qtd||1}));
  else{
    const ps=v.baixaItens?.length?v.baixaItens:(o?(o.modoOpcoes?prodsOf(o).slice(0,1):prodsOf(o)):[]);
    l=ps.map(p=>({nome:p.nome||v.item,qtd:Math.max(1,+p.qtd||1),cores:coresDoProduto(p,false)}));
  }
  if(!l.length)l=[{nome:v.item,qtd:Math.max(1,+v.qtd||1)}];
  if(l.length===1)l[0].qtd=Math.max(1,+v.qtd||1);
  let r=["ent","pronto"].includes(v.sp)?1e9:+v.pecasFeitas||0;
  l.forEach(x=>{x.feitas=Math.min(x.qtd,r);r-=x.feitas});
  return l;
}
function salvaProg(v,l){v.producao=l;v.qtd=l.reduce((a,x)=>a+x.qtd,0);v.pecasFeitas=l.reduce((a,x)=>a+x.feitas,0)}
function completa(v){salvaProg(v,prodProg(v).map(x=>({...x,feitas:x.qtd})))}
function setProd(id,k,val){
  const v=gv(id),l=prodProg(v);
  l[k].feitas=Math.min(l[k].qtd,Math.max(0,Math.round(+val||0)));
  salvaProg(v,l);
  if((v.sp||"fila")==="fila"&&v.pecasFeitas>0){v.sp="imp";v.iniciadoEm=v.iniciadoEm||Date.now()}
  put("ven",v);nav();V[tab]();
}
function progresso(v){
  const s=v.sp||"fila";
  return prodProg(v).map((x,k)=>{
    const pc=Math.round(x.feitas/x.qtd*100),c=`setProd('${jsEsc(v.id)}',${k},`;
    return `<div class="pp"><div class="pp-h"><span><b>${esc(x.nome)}</b>${x.cores?` <span class="mu">· ${esc(x.cores)}</span>`:""}</span><span>${x.feitas}/${x.qtd} · ${pc}%</span></div><div class="bar layers"><i style="width:${pc}%"></i></div>${s==="imp"||s==="fila"?`<div class="row" style="margin-top:6px"><button class="btn s m" onclick="${c}${x.feitas-1})">−1</button><button class="btn s m" onclick="${c}${x.feitas+1})">+1</button><button class="btn s m" onclick="${c}${x.feitas+5})">+5</button><button class="btn s m" onclick="${c}${x.qtd})">Tudo</button><input type="number" min="0" max="${x.qtd}" value="${x.feitas}" style="width:74px;padding:5px 8px" onchange="${c}this.value)"></div>`:""}</div>`}).join("");
}
function acoes(v){
  const s=v.sp||"fila",b=(st,t,c="")=>`<button class="btn m ${c}" onclick="setSp('${jsEsc(v.id)}','${st}')">${t}</button>`;
  if(s==="fila")return b("imp","▶ Iniciar impressão");
  if(s==="imp")return b("pronto","✔ Marcar concluído","w")+b("ent","Marcar entregue","s")+b("fila","Voltar à fila","s");
  if(s==="pronto")return b("ent","📦 Marcar entregue")+b("imp","Reabrir impressão","s");
  return "";
}
function cardPed(v){
  const s=v.sp||"fila",id=jsEsc(v.id),tot=(+v.total||0)+(+v.frete||0),saldo=saldoRestantePedido(v),pz=statusPrazoBadge(v),cores=coresDoPedido(v),ok=saldo<=0&&contaNoFaturamento(v);
  return `<article class="card ped st-${s}">
  <div class="pp-h"><span><b>${v.num?"#"+v.num+" · ":""}${esc(v.cli)}</b> <span class="tag">${SP[s]}</span> ${pz?`<span class="tag ${pz.cls}">${pz.label}</span>`:""}</span><b>${R(tot)}</b></div>
  <div class="mu">${fd(v.data)}${v.tel?" · "+esc(v.tel):""}${v.previsao?" · entrega "+fd(v.previsao):""} · 🖨️ ${esc(getImpressora(v.impressoraId).nome)}</div>
  <div class="mu">${ok?"✅ Quitado":`Pago ${R(totalPagoPedido(v))} · Saldo ${R(saldo)}`} · custo ${R(v.custo)} · lucro ${R(tot-v.custo)}${v.pagos?.length?" · 💳 "+v.pagos.map(p=>`${R(p.valor)} ${esc(p.forma)} ${fd(p.data)}`).join(", "):""}</div>
  ${cores?`<div class="mu">🎨 ${esc(cores)}</div>`:""}
  ${progresso(v)}
  <div class="row">${acoes(v)}<button class="btn w m" onclick="avisa('${id}')">Avisar cliente</button><button class="btn s m" onclick="linkCliente('${id}')">🔗 Link de acompanhamento</button>${saldo>0&&contaNoFaturamento(v)?`<button class="btn s m" onclick="registrarPagamentoModal('${id}')">+ Pagamento</button>`:""}</div>
  <div class="row"><button class="btn s m" onclick="abrirPedido('${id}')">Abrir pedido →</button></div>
  <details><summary>Mais ações</summary><div class="row"><button class="btn s m" onclick="abrirModificarPedidoModal('${id}')">✏️ Modificar</button><button class="btn s m" onclick="abrirExtrato58('${id}')">🧾 Extrato 58mm</button>${saldo>0&&contaNoFaturamento(v)?`<button class="btn s m" onclick="cobrar('${id}')">Cobrar saldo</button>`:""}${s!=="cancelado"?`<button class="btn s m" onclick="setSp('${id}','cancelado')">Cancelar</button>`:""}${s!=="reembolsado"?`<button class="btn s m" onclick="setSp('${id}','reembolsado')">Reembolsar</button>`:""}<button class="btn d m" onclick="del('ven','${id}')">Excluir</button></div></details>
  </article>`;
}
function listaPed(){
  const q=(PED_UI.q||"").trim().toLowerCase(),dg=q.replace(/\D/g,""),fone=dg.length>=3&&!/[a-zà-ú]/.test(q);
  const tt=v=>(+v.total||0)+(+v.frete||0);
  const ord={prazo:(a,b)=>(a.previsao||"9999").localeCompare(b.previsao||"9999"),valor_desc:(a,b)=>tt(b)-tt(a),cliente:(a,b)=>(a.cli||"").localeCompare(b.cli||""),recentes:(a,b)=>b.id.localeCompare(a.id)};
  // com busca ativa, procura em todos os status
  const l=S.ven.filter(v=>q?(`${v.cli} ${v.empresa||""} ${v.num||""} ${v.item}`.toLowerCase().includes(q)||(fone&&String(v.tel||"").replace(/\D/g,"").includes(dg))):(PED_UI.filtroSt==="all"||(v.sp||"fila")===PED_UI.filtroSt)).sort(ord[PED_UI.ordenar]);
  $("pedList").innerHTML=`<p class="mu">${l.length} pedido(s) · total válido ${R(l.filter(contaNoFaturamento).reduce((a,v)=>a+tt(v),0))}${q?" · busca em todos os status":""}</p>`+(l.map(cardPed).join("")||'<div class="card mu">Nenhum pedido encontrado.</div>');
}
V.ven=()=>{
  const n=k=>S.ven.filter(v=>k==="all"||(v.sp||"fila")===k).length;
  $("v").innerHTML=`<div class="pg-h"><h2>Pedidos</h2><button class="btn" onclick="novoPedido()">+ Novo pedido</button></div>
  <div class="card"><input type="search" placeholder="🔎 Buscar por nome, WhatsApp ou nº do pedido" value="${esc(PED_UI.q||"")}" oninput="PED_UI.q=this.value;listaPed()">
  <div class="row">${[["all","Todos"],...Object.entries(SP)].map(([k,t])=>`<button class="chip ${PED_UI.filtroSt===k?"on":""}" onclick="PED_UI.filtroSt='${k}';V.ven()">${t} (${n(k)})</button>`).join("")}</div>
  <div class="row"><select style="width:auto" onchange="PED_UI.ordenar=this.value;listaPed()">${[["prazo","Data de entrega"],["recentes","Mais recentes"],["valor_desc","Maior valor"],["cliente","Cliente (A–Z)"]].map(([k,t])=>`<option value="${k}"${PED_UI.ordenar===k?" selected":""}>Ordenar: ${t}</option>`).join("")}</select><button class="btn s m" onclick="PED_UI.verCalendario=!PED_UI.verCalendario;V.ven()">${PED_UI.verCalendario?"Ocultar":"Ver"} calendário</button></div>
  ${PED_UI.verCalendario?renderCalendarioEntregas(S.ven):""}</div><div id="pedList"></div>`;
  listaPed();
};
function novoPedido(){
  const bg=document.createElement("div");bg.className="modal-bg";
  const linha=()=>`<div class="card-sub npL"><input class="n" placeholder="Produto"><div class="grid" style="margin-top:6px"><div><label>Quantidade</label><input class="q" type="number" min="1" value="1"></div><div><label>Valor unitário (R$)</label><input class="u" type="number" step="0.01"></div><div><label>Filamento</label><select class="f">${fopt("")}</select></div><div><label>Gramas por peça</label><input class="g" type="number" step="0.1"></div><div><label>Horas por peça</label><input class="h" type="number" step="0.1"></div></div></div>`;
  bg.innerHTML=`<div class="card" style="max-width:620px;width:100%;margin:auto"><h2>Novo pedido</h2><div class="grid"><div><label>Cliente</label><input id="npC" list="npl"><datalist id="npl">${S.cli.map(c=>`<option value="${esc(c.nome)}">`).join("")}</datalist></div><div><label>WhatsApp</label><input id="npT" inputmode="tel"></div></div><div id="npI">${linha()}</div><button class="btn s m" id="npA">+ produto</button><div class="grid" style="margin-top:8px"><div><label>Frete (R$)</label><input id="npF" type="number" step="0.01"></div><div><label>Sinal já pago (R$)</label><input id="npS" type="number" step="0.01"></div><div><label>Entrega (vazio = automática)</label><input id="npD" type="date"></div><div><label>Impressora</label><select id="npM">${getImpressoras().map(m=>`<option value="${esc(m.id)}">${esc(m.nome)}</option>`).join("")}</select></div></div><div class="row"><button class="btn" id="npOk">Criar pedido</button><button class="btn s" id="npX">Cancelar</button></div></div>`;
  document.body.appendChild(bg);
  $("npC").onchange=()=>{const c=S.cli.find(c=>c.nome.toLowerCase()===g("npC").trim().toLowerCase());if(c?.tel)$("npT").value=c.tel};
  $("npA").onclick=()=>$("npI").insertAdjacentHTML("beforeend",linha());
  $("npX").onclick=()=>bg.remove();
  $("npOk").onclick=()=>{
    const cli=g("npC").trim();
    const ls=[...bg.querySelectorAll(".npL")].map(r=>{const x=c=>r.querySelector(c).value,q=Math.max(1,Math.round(+x(".q")||1)),peso=+x(".g")||0;return{nome:x(".n").trim(),qtd:q,unit:+x(".u")||0,horas:+x(".h")||0,itens:x(".f")&&peso?[{fil:x(".f"),peso}]:[],plateUnica:false,mg:S.cfg.mg,embalagem:+S.cfg.embalagemPadrao||0}}).filter(p=>p.nome);
    if(!cli||!ls.length)return alert("Informe o cliente e ao menos um produto.");
    const falta=verificarEstoqueInsuficiente(ls);
    if(falta.length&&!confirm("Estoque insuficiente de: "+falta.map(f=>f.nome).join(", ")+". Criar mesmo assim?"))return;
    const total=ls.reduce((a,p)=>a+p.unit*p.qtd,0),horas=ls.reduce((a,p)=>a+horasProduto(p),0),imp=getImpressora(g("npM")),sinal=+g("npS")||0,frete=+g("npF")||0,tel=g("npT").trim();
    const v={id:uid(),num:novoNum(),data:hoje(),cli,tel,empresa:"",orc:"",sp:"fila",item:ls.map(p=>`${p.qtd}x ${p.nome}`).join(" + "),total,frete,custo:ls.reduce((a,p)=>a+calcP(p).custo,0),pagos:sinal?[{id:uid(),valor:sinal,forma:"Pix",data:hoje()}]:[],pago:sinal>0&&sinal>=total+frete,impressoraId:imp.id,baixaItens:ls,baixaProg:true,consumido:{},horasTotais:horas,margemUsada:imp.margemProjeto,prazoManual:!!g("npD"),previsao:g("npD")||simularPrazo(horas,imp.horasDia,S.cfg.pularDom!==false,imp.margemProjeto,imp.id).dataEntrega};
    salvaProg(v,ls.map(p=>({nome:p.nome,qtd:p.qtd,feitas:0,unit:p.unit,cores:coresDoProduto(p,false)})));
    if(!S.cli.some(c=>c.nome.toLowerCase()===cli.toLowerCase()))put("cli",{id:uid(),nome:cli,tel,empresa:""});
    put("ven",v);bg.remove();nav();V[tab]();toast("Pedido criado!");imprimirAuto(v.id);
  };
}
const ordemProd=(a,b)=>((b.sp==="imp")-(a.sp==="imp"))||((a.prio??1e9)-(b.prio??1e9))||(a.previsao||"9999").localeCompare(b.previsao||"9999");
const filaDe=m=>S.ven.filter(v=>contaNaFilaAtiva(v)&&getImpressora(v.impressoraId).id===m).sort(ordemProd);
function subir(id){const v=gv(id),l=filaDe(getImpressora(v.impressoraId).id),i=l.indexOf(v);if(i<1)return;[l[i-1],l[i]]=[l[i],l[i-1]];l.forEach((x,k)=>{x.prio=k;put("ven",x)});V.prod()}
function mudaImp(id,m){const v=gv(id);v.impressoraId=m;delete v.prio;put("ven",v);V.prod()}
V.prod=()=>{
  const ativos=S.ven.filter(contaNaFilaAtiva),ms=getImpressoras(),gr={};
  ativos.forEach(v=>(v.baixaItens||[]).forEach(p=>(p.itens||[]).forEach(i=>gr[i.fil]=(gr[i.fil]||0)+i.peso*(p.plateUnica?1:p.qtd||1))));
  const prontos=S.ven.filter(v=>v.sp==="pronto");
  $("v").innerHTML=`<div class="pg-h"><h2>Produção</h2><span><button class="btn s" onclick="go('fal')">Registrar falha</button> <button class="btn" onclick="novoPedido()">+ Novo pedido</button></span></div>
  <div class="grid"><div class="kpi"><small>Imprimindo</small><div class="val">${ativos.filter(v=>v.sp==="imp").length}</div></div><div class="kpi"><small>Peças a produzir</small><div class="val">${ativos.reduce((a,v)=>a+prodProg(v).reduce((s,x)=>s+x.qtd-x.feitas,0),0)}</div></div><div class="kpi"><small>Aguardando entrega</small><div class="val">${prontos.length}</div></div></div>
  ${Object.keys(gr).length?`<div class="card" style="margin-top:12px"><h3>Filamento dos pedidos em produção</h3><div class="row">${Object.entries(gr).map(([f,n])=>`<span class="tag ${F(f)&&!F(f).isOrcamentos&&reservado(f)>F(f).rest?"er":""}">${esc(fnome(F(f)))}: ${Math.round(n)}g${F(f)&&!F(f).isOrcamentos?` · falta imprimir ${Math.round(reservado(f))}g · estoque ${Math.round(F(f).rest)}g`:""}</span>`).join("")}</div></div>`:""}
  <div class="board">${ms.map(m=>{const l=filaDe(m.id);return `<section><h3>🖨️ ${esc(m.nome)} <span class="mu">${l.length} na fila</span></h3>${l.map((v,i)=>{const p=prodProg(v),falta=1-p.reduce((a,x)=>a+x.feitas,0)/Math.max(1,p.reduce((a,x)=>a+x.qtd,0)),id=jsEsc(v.id);return `<article class="card ped st-${v.sp||"fila"}"><div class="pp-h"><b>${i+1}º ${esc(v.cli)} ${v.num?"#"+v.num:""}</b><span class="tag">${SP[v.sp||"fila"]}</span></div><div class="mu">${v.previsao?"Entrega "+fd(v.previsao)+" · ":""}restam ~${((+v.horasTotais||0)*falta).toFixed(1)}h${v.sp==="imp"&&v.iniciadoEm?` · iniciado há ${((Date.now()-v.iniciadoEm)/36e5).toFixed(1)}h`:""}</div>${progresso(v)}<div class="row">${acoes(v)}${i?`<button class="btn s m" onclick="subir('${id}')">↑ Priorizar</button>`:""}${ms.length>1?`<select style="width:auto" onchange="mudaImp('${id}',this.value)">${ms.map(x=>`<option value="${esc(x.id)}"${x.id===m.id?" selected":""}>${esc(x.nome)}</option>`).join("")}</select>`:""}<button class="btn s m" onclick="abrirPedido('${id}')">Ver pedido</button></div></article>`}).join("")||'<div class="card mu">Impressora livre.</div>'}</section>`}).join("")}</div>
  ${prontos.length?`<h3>Concluídos, aguardando entrega</h3>${prontos.map(cardPed).join("")}`:""}`;
};
const gv=i=>S.ven.find(x=>x.id===i);

function setSp(i,s){
  const v=gv(i);
  if(!v)return;
  if(s==="pronto"||s==="ent")completa(v);
  v.sp=s;
  if(s==="imp")v.iniciadoEm=v.iniciadoEm||Date.now();
  if(s==="pronto")v.dataConc=hoje();
  if(s==="ent")v.dataEnt=hoje();
  put("ven",v);nav();V[tab]();
  if(["fila","imp","pronto","ent"].includes(s)&&confirm("Avisar o cliente pelo WhatsApp?"))avisa(i);
}

function registrarPagamentoModal(id){
  const v=gv(id);
  if(!v)return;
  const saldo=saldoRestantePedido(v);
  const bg=document.createElement("div");
  bg.className="modal-bg";
  bg.innerHTML=`<div class="card" style="max-width:400px;width:100%;margin:0">
    <h2>Registrar pagamento</h2>
    <p class="mu">Pedido ${v.num?"#"+v.num+" · ":""}<b>${esc(v.cli)}</b> · Saldo restante: <b>${R(saldo)}</b></p>
    <div style="margin-bottom:8px">
      <label>Valor recebido (R$) — sinal ou quitação</label>
      <input id="pgVal" type="number" step="0.01" min="0.01" value="${(saldo/2).toFixed(2)}">
    </div>
    <div style="margin-bottom:8px">
      <label>Forma de pagamento</label>
      <input id="pgForma" value="Pix">
    </div>
    <div style="margin-bottom:10px">
      <label>Data do recebimento (regime de caixa)</label>
      <input id="pgData" type="date" value="${hoje()}">
    </div>
    <div class="row">
      <button class="btn" id="pgConf">Salvar pagamento</button>
      <button class="btn s" id="pgQuit">Quitar saldo (${R(saldo)})</button>
      <button class="btn s" id="pgCanc">Cancelar</button>
    </div>
  </div>`;
  document.body.appendChild(bg);
  function salvarPg(valorInformado){
    const val=Math.max(0,+valorInformado||0);
    if(val<=0)return alert("Informe um valor válido.");
    if(!Array.isArray(v.pagos))v.pagos=[];
    v.pagos.push({
      id:uid(),
      valor:val,
      forma:(bg.querySelector("#pgForma").value||"Pix").trim(),
      data:bg.querySelector("#pgData").value||hoje()
    });
    v.pago=saldoRestantePedido(v)<=0.01;
    v.pg=v.pagos[v.pagos.length-1].forma;
    put("ven",v);
    bg.remove();
    V[tab]();
    toast("Pagamento registrado!");
  }
  bg.querySelector("#pgConf").onclick=()=>salvarPg(bg.querySelector("#pgVal").value);
  bg.querySelector("#pgQuit").onclick=()=>salvarPg(saldo);
  bg.querySelector("#pgCanc").onclick=()=>bg.remove();
  bg.onclick=ev=>{if(ev.target===bg)bg.remove()};
}

function stepPecas(i,d){const l=prodProg(gv(i)),k=l.findIndex(x=>x.feitas<x.qtd);if(k>=0)setProd(i,k,l[k].feitas+d)}
function avisa(i){
  const v=gv(i),s=v.sp||"fila",prevTxt=v.previsao&&contaNaFilaAtiva(v)?` Previsão de entrega: *${fd(v.previsao)}*${v.prazoManual?" *(Prazo manual)*":""}.`:"";
  const coresTxt=coresSemGramasPedido(v);
  const coresLinha=coresTxt?`\n🎨 *Cores:* ${coresTxt}`:"";
  const m={fila:"seu pedido entrou na fila de produção",imp:"seu pedido já está sendo impresso",pronto:"a impressão do seu pedido foi concluída e ele está pronto para retirada/entrega",ent:"seu pedido foi entregue",cancelado:"seu pedido foi cancelado",reembolsado:"o reembolso do seu pedido foi registrado"};
  wa(v.tel,`Olá, *${v.cli}*! Tudo bem? 👋\n\nAqui é da *${nm()}*: ${m[s]||"atualizamos seu pedido"} (*${v.item}* · Qtd: ${v.qtd||1}).${coresLinha}${prevTxt}${v.track?`\n\n📲 Acompanhe: ${urlTrack(v)}`:""}${assinaturaWa()}`);
}
function cobrar(i){
  const v=gv(i);
  const saldo=saldoRestantePedido(v);
  wa(v.tel,`Olá, *${v.cli}*! Tudo bem? 👋\n\nPassando apenas para lembrar do saldo pendente de *${R(saldo)}* (total de ${R((+v.total||0)+(+v.frete||0))}) referente a *${v.item}*.${assinaturaWa()}`);
}


function abrirPedido(id){PED_UI.sel=id;history.pushState(null,"","#pedido="+id);tab="pedido";nav();V.pedido();scrollTo(0,0)}
window.addEventListener("popstate",()=>{if(!USER)return;const m=location.hash.match(/^#pedido=(.+)/);if(m){PED_UI.sel=m[1];tab="pedido";nav();V.pedido()}else if(tab==="pedido")go("ven")});
V.pedido=()=>{
  const v=gv(PED_UI.sel);
  if(!v)return go("ven");
  const id=jsEsc(v.id),ps=v.baixaItens||[];
  const arq=ps.map(p=>(p.fotos||[]).map(f=>`<div class="thumb-box"><img src="${esc(f)}" alt="" onclick="verImagem(this.src)"></div>`).join("")+(p.projeto?`<button class="btn s m" onclick="baixarProjeto(JSON.parse(decodeURIComponent('${encodeURIComponent(JSON.stringify(p.projeto)).replace(/'/g,"%27")}')))">⬇ ${esc(p.projeto.nome)}</button>`:"")).join("");
  $("v").innerHTML=`<div class="pg-h"><button class="btn s" onclick="go('ven')">← Pedidos</button><span><button class="btn s" onclick="repetirPedido('${id}')">⧉ Repetir pedido</button> <button class="btn w" onclick="wa(gv('${id}').tel,'Olá! Tudo bem? 👋')">WhatsApp</button></span></div>
  ${cardPed(v)}
  <div class="card"><h3>Anotações internas</h3><textarea rows="4" placeholder="Nomes para personalizar, combinados, endereço…" onchange="const p=gv('${id}');p.obs=this.value;put('ven',p);toast('Anotação salva')">${esc(v.obs||"")}</textarea></div>
  ${arq?`<div class="card"><h3>Fotos e arquivos</h3><div class="thumbs">${arq}</div></div>`:""}
  ${v.pagos?.length?`<div class="card"><h3>Pagamentos</h3>${v.pagos.map((p,k)=>`<div class="item pp-h"><span>${fd(p.data)} · ${esc(p.forma)} · <b>${R(p.valor)}</b></span><button class="btn d m" onclick="rmPago('${id}',${k})">Remover</button></div>`).join("")}</div>`:""}`;
  $("v").querySelector("details").open=true;
};
function rmPago(id,k){if(!confirm("Remover este pagamento?"))return;const v=gv(id);v.pagos.splice(k,1);v.pago=v.pagos.length>0&&saldoRestantePedido(v)<=0.01;put("ven",v);V.pedido()}
function repetirPedido(id){
  if(!confirm("Criar um novo pedido igual a este, sem pagamentos?"))return;
  const v=gv(id),imp=getImpressora(v.impressoraId);
  const n={...v,id:uid(),num:novoNum(),data:hoje(),orc:"",sp:"fila",pagos:[],pago:false,pg:"",coresResumo:coresDoPedido(v),baixaProg:true,consumido:{},horasContadas:0,prazoManual:false,previsao:simularPrazo(v.horasTotais||0,imp.horasDia,S.cfg.pularDom!==false,imp.margemProjeto,imp.id).dataEntrega};
  ["track","dataEnt","dataConc","iniciadoEm","prio"].forEach(k=>delete n[k]);
  salvaProg(n,prodProg(v).map(x=>({...x,feitas:0})));
  put("ven",n);abrirPedido(n.id);
}

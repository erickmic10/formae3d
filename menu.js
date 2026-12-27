// Menu reorganizado: 6 áreas, com abas internas
const GRUPOS=[
  {t:"Painel",ic:"📊",ks:["hoje","dash"],l:{hoje:"Hoje",dash:"Visão geral"}},
  {t:"Vendas",ic:"🛒",ks:["ven","orc","sol","cli","calc"],l:{ven:"Pedidos",orc:"Orçamentos",sol:"Solicitações",cli:"Clientes",calc:"Cálculo rápido"}},
  {t:"Produção",ic:"🖨️",ks:["prod","fal","man"],l:{prod:"Fila de impressão",fal:"Falhas",man:"Manutenção"}},
  {t:"Produtos",ic:"🛍️",ks:["cat","fil"],l:{cat:"Catálogo",fil:"Filamentos"}},
  {t:"Financeiro",ic:"💰",ks:["caixa","fin","des"],l:{caixa:"Caixa e metas",fin:"Resumo",des:"Despesas"}},
  {t:"Config",ic:"⚙️",ks:["cfg"]}
];
const grpDe=k=>GRUPOS.find(g=>g.ks.includes({pedido:"ven",cliente:"cli"}[k]||k));
const ultimoTab={};
const contagem=k=>k==="sol"?S.sol.filter(x=>(x.st||"fila")==="fila").length+PUBLIC_PEDIDOS.length:k==="ven"?S.ven.filter(aguarda).length:k==="man"?vencidas().length:k==="hoje"?entregasHoje().length:0;
function irGrupo(i){go(ultimoTab[i]||GRUPOS[i].ks[0])}
function nav(){
  const el=$("nav");
  if(!USER){el.style.display="none";return}
  el.style.display="flex";el.classList.toggle("collapsed",!isMobile()&&menuCollapsed);
  const cur=grpDe(tab),b=(g,i)=>{const n=g.ks.reduce((a,k)=>a+(["sol","man","hoje"].includes(k)?contagem(k):0),0);return `<button class="${g===cur?"on":""}" onclick="irGrupo(${i})"><span>${g.ic} ${g.t}</span>${n?`<span class="nav-cnt">${n}</span>`:""}</button>`};
  el.innerHTML=GRUPOS.map(b).join("");
  $("dock").innerHTML=GRUPOS.slice(0,3).map(b).join("")+`<button onclick="toggleMenu()">☰ Menu</button>`;
}
function abas(g,at){
  const v=$("v");
  v.querySelector(":scope>.subtabs")?.remove();
  v.insertAdjacentHTML("afterbegin",`<div class="subtabs">${g.ks.map(k=>{const n=contagem(k);return `<button class="chip ${k===at?"on":""}" onclick="go('${k}')">${g.l[k]}${n?` (${n})`:""}</button>`}).join("")}</div>`);
}
GRUPOS.filter(g=>g.ks.length>1).forEach(g=>{
  g.ks.forEach(k=>{const f=V[k];V[k]=()=>{ultimoTab[GRUPOS.indexOf(g)]=k;f();abas(g,k)}});
  [["pedido","ven"],["cliente","cli"]].forEach(([k,a])=>{if(g.ks.includes(a)){const f=V[k];V[k]=()=>{f();abas(g,a)}}});
});

function alternaTema(){
  const t=document.documentElement.dataset.theme==="dark"?"light":"dark";
  document.documentElement.dataset.theme=t;
  try{localStorage.setItem("f3d_tema",t)}catch(e){}
}

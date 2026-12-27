
const SUPABASE_URL = "https://uondvxvghiweiuruqmwt.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_U0rZLXCqWPKQ3V2U6CpoYA_hXcyWDr_";
const STORAGE_BUCKET_PROJ = "formae3d-projetos-privado";
const STORAGE_BUCKET_CAT = "formae3d-catalogo";

document.addEventListener("wheel", e => {
  const el = document.activeElement;
  if (el && el.tagName === "INPUT" && el.type === "number") {
    el.blur();
  }
}, { passive: true });

const TABS=[
  ["dash","Painel"],
  ["sol","Solicitações"],
  ["orc","Orçamentos"],
  ["ven","Pedidos"],
  ["prod","Produção"],
  ["man","Manutenção"],
  ["fin","Financeiro"],
  ["des","Despesas"],
  ["fal","Falhas"],
  ["calc","Calculadora"],
  ["fil","Filamentos"],
  ["cat","Catálogo"],
  ["cli","Clientes"],
  ["cfg","Config"]
];
const COLS=["fil","cli","orc","ven","des","cat","sol","fal"];
const SP={fila:"Na fila",imp:"Imprimindo",pronto:"Concluído",ent:"Entregue",cancelado:"Cancelado",reembolsado:"Reembolsado"};
const SOL_ST={fila:"Na fila",orcado:"No orçamento",feito:"Feito",nao_quis:"Não quis"};
const EMPTY_S=()=>({
  fil:[],cli:[],orc:[],ven:[],des:[],cat:[],sol:[],fal:[],
  cfg:{
    nome:"Formaê 3D",slogan:"Transformando ideias em realidade.",wa:"",
    kwh:0.9,w:200,maq:3,mg:100,horasDia:10,margemProjeto:2,pularDom:true,logo:"",catUrl:"",
    falhasPct:5,desperdicioPct:2,operacionalPct:10,embalagemPadrao:0,
    impostoPct:0,marketplacePct:0,taxaFixa:0,roasMedio:0,
    validadeDias:7,custosFixosMensais:0,ultimoBackup:"",
    impressoras:[
      {id:"imp1",nome:"Impressora 1",horasDia:10,ativa:true,kwh:0.9,w:200,maq:3,margemProjeto:2}
    ]
  }
});

let S=EMPTY_S(), tab="dash", sb=null, USER=null, DB=false, editId=null, editCat=null, cfotos=[], carred=false, carredModo="ceil1", cusaTaxas=false, PR=[], fsp="all", fsol="fila", crows=[{fil:"",peso:""}], cdescs=[], solFotos=[];
let CALC_STATE={nome:"",filId:"",precoKg:110,peso:20,horas:1,qtd:1,embalagem:null,extras:0,mg:null,usaTaxas:false,arred:false,arredModo:"ceil1",prefillOrc:null};
var CLI={c:"",t:"",emp:"",frete:0,modoOpcoes:false,plateGlobal:false,itensPlate:[],solId:null};
let ORC_UI={sub:"form",sort:"recentes",filtroSt:"all"};
let PED_UI={filtroSt:"all",ordenar:"prazo",verCalendario:true};
let FIN_STATE={modo:"mes",regime:"competencia",mes:"",ini:"",fim:""};
let menuCollapsed=false;
let PENDING_SYNC=new Map();
let UNSYNCED_KEYS=new Set();
let PUBLIC_PEDIDOS=[];

const $=i=>document.getElementById(i), uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const R=n=>(+n||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const jsEsc=s=>String(s??"").replace(/\\/g,"\\\\").replace(/'/g,"\\'").replace(/\n/g,"\\n").replace(/\r/g,"");

function hoje(){
  const d=new Date();
  const p=n=>String(n).padStart(2,"0");
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`;
}
function mesAtual(){return hoje().slice(0,7)}
function fd(d){return (d||"").split("-").reverse().join("/");}
function g(i){return $(i).value;}
function F(f){return S.fil.find(function(x){return x.id===f;});}
function cpg(f){return f?(+f.preco||0)/Math.max(1,+f.rolo||1000):0;}
function its(o){return o.itens||[{fil:o.fil,peso:o.peso}];}
function prodsOf(o){
  return o.prods||[{
    nome:o.item,opcao:"",itens:its(o),horas:o.horas,qtd:o.qtd,
    plateUnica:false,coresResumo:"",embalagem:0,extras:o.extras,mg:o.mg,
    usaTaxas:false,arred:false,arredModo:"ceil1",fotos:[],projeto:null,catDescs:[]
  }];
}
function pronto(o){
  return o.total>0&&prodsOf(o).every(function(p){return +p.precoManual>0||p.itens.some(function(i){return i.fil;});});
}

function getImpressoras(){
  const baseKwh=+S.cfg.kwh||0.9;
  const baseW=+S.cfg.w||200;
  const baseMaq=+S.cfg.maq||3;
  const baseMargem=+(S.cfg.margemProjeto??2)||0;
  const list=Array.isArray(S.cfg.impressoras)&&S.cfg.impressoras.length
    ?S.cfg.impressoras
    :[{id:"imp1",nome:"Impressora 1",horasDia:+S.cfg.horasDia||10,ativa:true,kwh:baseKwh,w:baseW,maq:baseMaq,margemProjeto:baseMargem}];
  return list.map((im,idx)=>({
    id:im.id||("imp"+(idx+1)),
    nome:im.nome||("Impressora "+(idx+1)),
    horasDia:Math.max(1,+im.horasDia||+S.cfg.horasDia||10),
    ativa:im.ativa!==false,
    kwh:im.kwh!==undefined?Math.max(0,+im.kwh||0):baseKwh,
    w:im.w!==undefined?Math.max(0,+im.w||0):baseW,
    maq:im.maq!==undefined?Math.max(0,+im.maq||0):baseMaq,
    margemProjeto:im.margemProjeto!==undefined?Math.max(0,+im.margemProjeto||0):baseMargem
  }));
}

function getImpressora(id){
  const list=getImpressoras();
  return list.find(x=>x.id===id)||list[0];
}

function horaCusto(impressoraId=null){
  const im=impressoraId?getImpressora(impressoraId):getImpressoras()[0];
  if(im){
    return ((+im.kwh||0)*(+im.w||0)/1000)+(+im.maq||0);
  }
  return ((+S.cfg.kwh||0)*(+S.cfg.w||0)/1000)+(+S.cfg.maq||0);
}

function ensureFilamentoOrcamentos(){
  let fOrc=S.fil.find(x=>x.id==="fil_orcamentos"||(x.nome||"").toLowerCase()==="orçamentos"||(x.cor||"").toLowerCase()==="orçamentos");
  if(!fOrc){
    fOrc={
      id:"fil_orcamentos",
      marca:"Padrão",
      tipo:"PLA/PETG",
      cor:"Orçamentos",
      preco:110,
      rolo:1000,
      n:1,
      rest:1000,
      isOrcamentos:true
    };
    S.fil.unshift(fOrc);
    if(DB)syncSet("fil",fOrc.id,fOrc);
  }
  return fOrc;
}

function filamentoPadraoOrcamentoId(){
  const f=ensureFilamentoOrcamentos();
  return f?f.id:"";
}

function markupParaMargemPct(markup){
  const m=+markup||0;
  if(m<=0)return 0;
  return Math.round((m/(100+m))*1000)/10;
}

function getRolosInfo(f){
  const rolo=Math.max(1,+f.rolo||1000);
  const rest=Math.max(0,+f.rest||0);
  const rolosEquiv=(rest/rolo);
  const sobraRoloAberto=rest>0?(rest%rolo||rolo):0;
  return {rolo,rest,sobraRoloAberto,rolosEquiv};
}

function coresDoProduto(p, incluirGramas=true){
  const lista=(p.itens||[])
    .filter(i=>i.fil)
    .map(i=>{
      const f=F(i.fil);
      const nomeCor=f?(`${f.cor||f.tipo} (${f.tipo})`.trim()):"Filamento";
      if(!incluirGramas)return nomeCor;
      const gTot=p.plateUnica?(+i.peso||0):(+i.peso||0)*Math.max(1,+p.qtd||1);
      return `${nomeCor}${gTot>0?` · ${Math.round(gTot*10)/10}g`:""}`;
    });
  const base=lista.join(", ");
  const extraCor=(p.coresResumo||"").trim();
  if(base&&extraCor)return `${base} — ${extraCor}`;
  return base||extraCor;
}

function coresDoPedido(v, incluirGramas=true){
  if(v.coresResumo)return v.coresResumo;
  const orig=S.orc.find(x=>x.id===v.orc);
  if(!orig)return "";
  const partes=prodsOf(orig).map(p=>coresDoProduto(p,incluirGramas)).filter(Boolean);
  return [...new Set(partes)].join(" | ");
}

function coresSemGramasPedido(v){
  const orig=S.orc.find(x=>x.id===v.orc);
  if(orig){
    const partes=prodsOf(orig).map(p=>coresDoProduto(p,false)).filter(Boolean);
    const unicas=[...new Set(partes)].join(" | ");
    if(unicas)return unicas;
  }
  const bruta=coresDoPedido(v,false);
  return bruta.replace(/\s*·\s*[\d.,]+g/g,"");
}

function totalPagoPedido(v){
  if(Array.isArray(v.pagos)&&v.pagos.length){
    return v.pagos.reduce((a,p)=>a+(+p.valor||0),0);
  }
  return v.pago?(+v.total||0):0;
}

function saldoRestantePedido(v){
  const st=v.sp||"fila";
  if(st==="cancelado")return 0;
  const tot=(+v.total||0)+(+v.frete||0);
  if(st==="reembolsado")return 0;
  return Math.max(0,tot-totalPagoPedido(v));
}

function contaNoFaturamento(v){
  const st=v.sp||"fila";
  return st!=="cancelado"&&st!=="reembolsado";
}

function contaNaFilaAtiva(v){
  const st=v.sp||"fila";
  return st==="fila"||st==="imp";
}

const aguarda=v=>["fila","imp","pronto"].includes(v.sp||"fila");
function orcExpirado(o){
  if(!o||o.st!=="pendente")return false;
  const dias=Math.max(1,+o.validadeDias||+S.cfg.validadeDias||7);
  if(!o.data)return false;
  const [y,m,d]=o.data.split("-").map(Number);
  const dtBase=new Date(y,(m||1)-1,d||1);
  dtBase.setDate(dtBase.getDate()+dias);
  const p=n=>String(n).padStart(2,"0");
  const lim=`${dtBase.getFullYear()}-${p(dtBase.getMonth()+1)}-${p(dtBase.getDate())}`;
  return hoje()>lim;
}

function statusVisualOrc(o){
  if(o.st==="aprovado")return {label:"aprovado",cls:"ok"};
  if(o.st==="recusado")return {label:"recusado",cls:"er"};
  if(orcExpirado(o))return {label:"expirado",cls:"wn"};
  return {label:"pendente",cls:""};
}

function fmtPrevisaoPedido(v){
  if(!v.previsao)return "";
  return `Prev. ${fd(v.previsao)}${v.prazoManual?" (Prazo manual)":""}`;
}

function statusPrazoBadge(v){
  if(!v.previsao||!aguarda(v))return null;
  if(v.prazoManual)return {label:"Prazo manual",cls:"info"};
  if(v.previsao<hoje())return {label:"Prazo vencido",cls:"er"};
  if(v.previsao===hoje())return {label:"Entrega hoje",cls:"wn"};
  return {label:"No prazo",cls:"ok"};
}

function montarTextoExtrato58(pedidoObj, orcObj=null){
  const sep="--------------------------------";
  const line="================================";
  const now=new Date();
  const horaStr=now.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"});
  const imp=getImpressora(pedidoObj.impressoraId);
  const totGeral=(+pedidoObj.total||0)+(+pedidoObj.frete||0);
  const pagoVal=totalPagoPedido(pedidoObj);
  const saldoVal=saldoRestantePedido(pedidoObj);
  const linhas=[
    nm().toUpperCase(),
    ...(S.cfg.wa?[`WA: ${S.cfg.wa}`]:[]),
    `Emissao: ${fd(hoje())} ${horaStr}`,
    line,
    `PEDIDO${pedidoObj.num?" #"+pedidoObj.num:""} [${(SP[pedidoObj.sp||"fila"]||"Na fila").toUpperCase()}]`,
    `Cliente: ${pedidoObj.cli||"-"}`,
    ...(pedidoObj.empresa?[`Empresa: ${pedidoObj.empresa}`]:[]),
    ...(pedidoObj.tel?[`Tel: ${pedidoObj.tel}`]:[]),
    ...(imp?[`Maquina: ${imp.nome}`]:[]),
    ...(pedidoObj.previsao?[`Prev. entrega: ${fd(pedidoObj.previsao)}${pedidoObj.prazoManual?" (Prazo manual)":""}`]
      :(orcObj&&horasDoOrc(orcObj)>0?[`Est. impressao: ~${horasDoOrc(orcObj).toFixed(1)}h`]:[])),
    sep
  ];

  const ps=orcObj?(pedidoObj.baixaItens?.length?pedidoObj.baixaItens:prodsOf(orcObj)):null;
  if(ps&&ps.length){
    ps.forEach((p,idx)=>{
      const sub=calcP(p);
      const q=Math.max(1,+p.qtd||1);
      const unit=sub.total/q;
      const titulo=orcObj.modoOpcoes?`Opc ${idx+1}: ${p.opcao||p.nome}`:(p.nome||`Item ${idx+1}`);
      const coresP=coresDoProduto(p,false);
      linhas.push(`${titulo}`);
      linhas.push(`Qtd: ${q} x ${R(unit)} = ${R(sub.total)}`);
      if(coresP)linhas.push(`Cores: ${coresP}`);
      linhas.push(sep);
    });
  }else{
    prodProg(pedidoObj).forEach(x=>linhas.push(`${x.qtd}x ${x.nome}`));
    linhas.push(`Qtd total: ${Math.max(1,+pedidoObj.qtd||1)}`);
    const cPed=coresSemGramasPedido(pedidoObj);
    if(cPed)linhas.push(`Cores: ${cPed}`);
    linhas.push(sep);
  }

  if((+pedidoObj.frete||0)>0){
    linhas.push(`Subtotal: ${R(pedidoObj.total)}`);
    linhas.push(`Frete: ${R(pedidoObj.frete)}`);
  }
  linhas.push(`TOTAL: ${R(totGeral)}`);
  linhas.push(`Pago: ${R(pagoVal)} | Saldo: ${R(saldoVal)}`);
  linhas.push(line);
  if(sloganCfg())linhas.push(sloganCfg());
  linhas.push("Obrigado pela preferencia!");
  return linhas.join("\n");
}

function abrirExtrato58(pedidoId){
  const v=S.ven.find(x=>x.id===pedidoId||x.orc===pedidoId);
  if(!v)return alert("Pedido não encontrado para gerar extrato.");
  const orig=S.orc.find(x=>x.id===v.orc)||null;
  const texto=montarTextoExtrato58(v,orig);

  const bg=document.createElement("div");
  bg.className="modal-bg thermal-print-root";
  bg.innerHTML=`<div class="card thermal-modal-box" style="max-width:340px;width:100%;margin:0">
    <div class="row no-print" style="margin:0 0 8px;justify-content:space-between">
      <b>Extrato 58mm</b>
      <button type="button" class="btn s m" id="clsExt">Fechar</button>
    </div>
    <div class="mu no-print" style="margin-bottom:6px">Pronto para bobina térmica de 58 mm.</div>
    <div class="thermal-preview" id="extTexto">${esc(texto)}</div>
    <div class="row no-print" style="margin-top:10px">
      <button type="button" class="btn" id="btnPrintExt">🖨️ Imprimir (58mm)</button>
      <button type="button" class="btn s" id="btnCopyExt">Copiar texto</button>
    </div>
  </div>`;
  document.body.appendChild(bg);
  bg.querySelector("#clsExt").onclick=()=>bg.remove();
  bg.querySelector("#btnPrintExt").onclick=()=>imprimirTexto(texto);
  bg.querySelector("#btnCopyExt").onclick=()=>{
    try{navigator.clipboard.writeText(texto)}catch(e){
      const ta=document.createElement("textarea");
      ta.value=texto;document.body.appendChild(ta);ta.select();
      document.execCommand("copy");ta.remove();
    }
    toast("Extrato 58mm copiado");
  };
  bg.onclick=ev=>{if(ev.target===bg)bg.remove()};
}

function extrasPctCfg(){
  return (Math.max(0,+S.cfg.falhasPct||0)+Math.max(0,+S.cfg.desperdicioPct||0)+Math.max(0,+S.cfg.operacionalPct||0))/100;
}

function taxasCfg(){
  const imp=Math.max(0,+S.cfg.impostoPct||0);
  const mkt=Math.max(0,+S.cfg.marketplacePct||0);
  const roas=Math.max(0,+S.cfg.roasMedio||0);
  const ads=roas>0?(100/roas):0;
  const fixa=Math.max(0,+S.cfg.taxaFixa||0);
  return {imp,mkt,roas,ads,pctTotal:(imp+mkt+ads)/100,fixa};
}

function arredValor(val, ativo, modo="ceil1"){
  const n=+val||0;
  if(!ativo||n<=0)return Math.round(n*100)/100;
  if(modo==="round1")return Math.round(n);
  if(modo==="ceil05")return Math.ceil(n*2)/2;
  return Math.ceil(n);
}

function calcBloco({mat, maq, emb, extras, qtd, mg, usaTaxas, arred, arredModo}){
  const q=Math.max(1,+qtd||1);
  const baseProd=mat+maq;
  const outrosProd=baseProd*extrasPctCfg();
  const custo=baseProd+outrosProd+emb+extras;
  const alvoReceita=custo*(1+(+mg||0)/100);
  let bruto=alvoReceita;
  let taxasVal=0;
  if(usaTaxas){
    const tx=taxasCfg();
    const denom=Math.max(0.05,1-tx.pctTotal);
    bruto=(alvoReceita+tx.fixa*q)/denom;
    taxasVal=bruto*tx.pctTotal+tx.fixa*q;
  }
  const total=arredValor(bruto,!!arred,arredModo||"ceil1");
  if(usaTaxas){
    const tx=taxasCfg();
    taxasVal=total*tx.pctTotal+tx.fixa*q;
  }
  const lucro=total-custo-taxasVal;
  return {mat,maq,outrosProd,emb,extras,custo,taxasVal,lucro,bruto,total};
}

const cc=c=>{
  const mat=c.itens.reduce((a,i)=>a+cpg(F(i.fil))*i.peso,0);
  const maq=horaCusto()*(c.horas||0);
  const emb=+(c.embalagem??S.cfg.embalagemPadrao??0)||0;
  const extras=+(c.extras||0);
  return calcBloco({mat,maq,emb,extras,qtd:1,mg:0,usaTaxas:false}).custo;
};

const pc=c=>{
  if(c.preco>0)return arredValor(c.preco,!!c.arred,c.arredModo||"ceil1");
  const mat=c.itens.reduce((a,i)=>a+cpg(F(i.fil))*i.peso,0);
  const maq=horaCusto()*(c.horas||0);
  const emb=+(c.embalagem??S.cfg.embalagemPadrao??0)||0;
  const extras=+(c.extras||0);
  return calcBloco({mat,maq,emb,extras,qtd:1,mg:S.cfg.mg,usaTaxas:!!c.usaTaxas,arred:!!c.arred,arredModo:c.arredModo||"ceil1"}).total;
};

const fnome=f=>f?(f.isOrcamentos||f.cor==="Orçamentos"?"Orçamentos":`${f.marca} ${f.tipo} ${f.cor}`.trim()):"filamento removido";
const phone=t=>{t=String(t||"").replace(/\D/g,"");return t.length<=11?"55"+t:t};
const nm=()=>S.cfg.nome||"Formaê 3D";
const sloganCfg=()=>(S.cfg.slogan??"Transformando ideias em realidade.").trim();
const horasDiaCfg=(impressoraId=null)=>{
  if(impressoraId)return getImpressora(impressoraId).horasDia;
  const ativas=getImpressoras().filter(x=>x.ativa);
  return ativas.length?ativas[0].horasDia:Math.max(1,+S.cfg.horasDia||10);
};
const margemProjCfg=(impressoraId=null)=>{
  if(impressoraId)return getImpressora(impressoraId).margemProjeto;
  const first=getImpressoras()[0];
  return first?first.margemProjeto:Math.max(0,+(S.cfg.margemProjeto ?? 2));
};
const fmtBytes=b=>!b?"":b<1024?b+" B":b<1048576?(b/1024).toFixed(1)+" KB":(b/1048576).toFixed(2)+" MB";

function normDescs(arr){
  return (Array.isArray(arr)?arr:[])
    .map(d=>({min:Math.max(2,Math.round(+d.min||0)),tipo:d.tipo==="valor"?"valor":"pct",val:Math.max(0,+d.val||0)}))
    .filter(d=>d.min>=2&&d.val>0)
    .sort((a,b)=>a.min-b.min);
}

function precoComDesconto(baseUnit, qtd, descs){
  const q=Math.max(1,+qtd||1);
  const lista=normDescs(descs);
  let regra=null;
  for(const d of lista){if(q>=d.min)regra=d;}
  if(!regra)return {unit:baseUnit,regra:null};
  const unit=regra.tipo==="pct"?baseUnit*(1-regra.val/100):Math.max(0,baseUnit-regra.val);
  return {unit:Math.round(unit*100)/100,regra};
}

function fmtRegraDesc(d, baseUnit=0){
  const alvo=d.tipo==="pct"?`${d.val}%`:`${R(d.val)}/un`;
  if(baseUnit>0){
    const finalU=precoComDesconto(baseUnit,d.min,[d]).unit;
    return `≥ ${d.min} un: -${alvo} (${R(finalU)}/un)`;
  }
  return `≥ ${d.min} un: -${alvo}`;
}

function isMobile(){return window.innerWidth<=820}

function closeMobileMenu(){
  const navEl=$("nav"), bd=$("drawerBackdrop");
  if(navEl)navEl.classList.remove("open");
  if(bd)bd.classList.remove("open");
}

function toggleMenu(){
  if(!USER)return;
  const navEl=$("nav"), bd=$("drawerBackdrop");
  if(!navEl)return;
  if(isMobile()){
    const willOpen=!navEl.classList.contains("open");
    navEl.classList.toggle("open",willOpen);
    if(bd)bd.classList.toggle("open",willOpen);
  }else{
    menuCollapsed=!menuCollapsed;
    navEl.classList.toggle("collapsed",menuCollapsed);
  }
}

window.addEventListener("resize",()=>{
  if(!isMobile())closeMobileMenu();
});

function horasProduto(p){
  const q=Math.max(1,+p.qtd||1);
  const h=+p.horas||0;
  return p.plateUnica?h:h*q;
}

function horasDoOrc(o){
  const ps=prodsOf(o);
  if(o.modoOpcoes&&ps.length){
    return Math.max(...ps.map(p=>horasProduto(p)));
  }
  return ps.reduce((acc,p)=>acc+horasProduto(p),0);
}

function cargaComMargem(horasImpressao, margemProj){
  const h=Math.max(0,+horasImpressao||0);
  if(h<=0)return 0;
  return h+Math.max(0,+margemProj||0);
}

function horasFilaAtiva(margemProj=null, impressoraId=null){
  return S.ven
    .filter(v=>contaNaFilaAtiva(v)&&(!impressoraId||(v.impressoraId||getImpressoras()[0]?.id)===impressoraId))
    .reduce((acc,v)=>{
      let base=0;
      if(typeof v.horasTotais==="number"&&v.horasTotais>0){
        base=v.horasTotais;
      }else{
        const orig=S.orc.find(x=>x.id===v.orc);
        if(orig){
          const h=horasDoOrc(orig);
          if(h>0)base=h;
        }
        if(!base)base=(+v.qtd||1)*0.5;
      }
      const m=typeof v.margemUsada==="number"?v.margemUsada:(margemProj!==null?margemProj:margemProjCfg(v.impressoraId));
      return acc+base+m;
    },0);
}

function somarDias(isoDate, dias, pularDom){
  const [y,m,d]=isoDate.split("-").map(Number);
  const dt=new Date(y,(m||1)-1,d||1);
  let restantes=Math.max(1,+dias||1);
  while(restantes>0){
    dt.setDate(dt.getDate()+1);
    if(pularDom&&dt.getDay()===0)continue;
    restantes--;
  }
  const p=n=>String(n).padStart(2,"0");
  return `${dt.getFullYear()}-${p(dt.getMonth()+1)}-${p(dt.getDate())}`;
}

function simularPrazo(horasPedido, horasDia, pularDom, margemProj=null, impressoraId=null){
  const hDia=Math.max(1,+horasDia||10);
  const mProj=Math.max(0,+(margemProj!==null?margemProj:margemProjCfg(impressoraId))||0);
  const hFila=horasFilaAtiva(mProj,impressoraId);
  const hPedido=Math.max(0,+horasPedido||0);
  const hPedidoComMargem=cargaComMargem(hPedido,mProj);
  const hTotal=hFila+hPedidoComMargem;
  const dias=Math.max(1,Math.ceil((hTotal||0.1)/hDia));
  const dataEntrega=somarDias(hoje(),dias,!!pularDom);
  return {hFila,hPedido,mProj,hPedidoComMargem,hTotal,hDia,dias,dataEntrega};
}

function toast(m){const t=document.createElement("div");t.style.cssText="position:fixed;left:12px;right:12px;bottom:calc(16px + env(safe-area-inset-bottom,0px));background:var(--sf);color:var(--tx);border:1px solid var(--ac);padding:12px 14px;border-radius:12px;z-index:120;max-width:500px;margin:auto;box-shadow:var(--sh-lg);font-weight:500";t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),6000)}
window.alert=m=>toast(m);

function updateSyncBadge(){
  const btn=$("syncRetryBtn");
  if(!btn)return;
  if(UNSYNCED_KEYS.size>0){
    btn.style.display="inline-flex";
    btn.textContent=`↻ Pendente (${UNSYNCED_KEYS.size})`;
  }else{
    btn.style.display="none";
  }
}

function verImagem(src, titulo="Prévia da mesa de corte"){
  if(!src)return;
  const d=document.createElement("div");
  d.className="modal-bg";
  d.innerHTML=`<div class="card" style="max-width:680px;width:100%;margin:0">
    <div class="row" style="margin:0 0 10px;justify-content:space-between"><b id="imgModalTitle"></b><button class="btn s m" id="clsImg">Fechar</button></div>
    <img id="imgModalEl" alt="" style="width:100%;max-height:75vh;object-fit:contain;border-radius:10px;background:var(--sf2)">
  </div>`;
  document.body.appendChild(d);
  d.querySelector("#imgModalTitle").textContent=titulo;
  d.querySelector("#imgModalEl").src=src;
  d.querySelector("#clsImg").onclick=()=>d.remove();
  d.onclick=ev=>{if(ev.target===d)d.remove()};
}

async function baixarProjeto(proj){
  if(!proj)return;
  if(proj.path&&sb&&USER){
    const bucket=proj.bucket||STORAGE_BUCKET_PROJ;
    const {data,error}=await sb.storage.from(bucket).createSignedUrl(proj.path,120);
    if(!error&&data?.signedUrl){
      window.open(data.signedUrl,"_blank","noopener");
      return;
    }
  }
  if(proj.url){
    window.open(proj.url,"_blank","noopener");
    return;
  }
  if(proj.dataUrl){
    const a=document.createElement("a");
    a.href=proj.dataUrl;
    a.download=proj.nome||"projeto-3d.3mf";
    a.click();
    return;
  }
  alert("Arquivo de projeto sem link disponível.");
}

function wa(tel,msg){const u="https://wa.me/"+(tel?phone(tel):"")+"?text="+encodeURIComponent(msg);let w=null;try{w=window.open(u,"_blank")}catch(e){}if(w)return;const d=document.createElement("div");d.className="modal-bg";d.innerHTML=`<div class="card" style="max-width:440px;width:100%;margin:0"><h2>Enviar pelo WhatsApp</h2><p class="mu">O navegador bloqueou a abertura automática. Copie a mensagem ou toque no link.</p><textarea rows="9" readonly>${esc(msg)}</textarea><div class="row"><a class="btn w" style="text-decoration:none" href="${u}" target="_blank" rel="noopener">Abrir WhatsApp</a><button class="btn s" id="cpy">Copiar mensagem</button><button class="btn d" id="cls">Fechar</button></div></div>`;document.body.appendChild(d);d.querySelector("#cls").onclick=()=>d.remove();d.querySelector("#cpy").onclick=()=>{const t=d.querySelector("textarea");t.select();try{navigator.clipboard.writeText(msg)}catch(e){document.execCommand("copy")}toast("Mensagem copiada")}}

async function syncSet(collection, id, data){
  const key=`${collection}:${id}`;
  PENDING_SYNC.set(key,{op:"set",collection,id,data});
  if(!sb||!USER){
    UNSYNCED_KEYS.add(key);
    updateSyncBadge();
    return false;
  }
  const {error}=await sb.from("formae3d_docs").upsert({collection,id,data,owner_id:USER.id,updated_at:new Date().toISOString()},{onConflict:"collection,id"});
  if(error){
    console.error(error);
    UNSYNCED_KEYS.add(key);
    updateSyncBadge();
    toast(`Falha ao sincronizar (${collection}). Marcado como pendente — clique em Sincronizar.`);
    return false;
  }
  PENDING_SYNC.delete(key);
  UNSYNCED_KEYS.delete(key);
  updateSyncBadge();
  return true;
}

async function syncDel(collection, id){
  const key=`${collection}:${id}`;
  PENDING_SYNC.set(key,{op:"del",collection,id});
  if(!sb||!USER){
    UNSYNCED_KEYS.add(key);
    updateSyncBadge();
    return false;
  }
  const {error}=await sb.from("formae3d_docs").delete().eq("collection",collection).eq("id",id);
  if(error){
    console.error(error);
    UNSYNCED_KEYS.add(key);
    updateSyncBadge();
    toast(`Falha ao excluir no banco (${collection}). Marcado como pendente.`);
    return false;
  }
  PENDING_SYNC.delete(key);
  UNSYNCED_KEYS.delete(key);
  updateSyncBadge();
  return true;
}

async function retryPendingSync(){
  if(!sb||!USER)return alert("Faça login para sincronizar.");
  const items=[...PENDING_SYNC.entries()];
  let okCount=0;
  for(const [key,item] of items){
    const ok=item.op==="del"?await syncDel(item.collection,item.id):await syncSet(item.collection,item.id,item.data);
    if(ok)okCount++;
  }
  if(UNSYNCED_KEYS.size===0){
    toast(`Tudo sincronizado (${okCount} item/itens).`);
  }else{
    alert(`Ainda restam ${UNSYNCED_KEYS.size} item/itens não sincronizados.`);
  }
}

async function publicarCatalogoSnapshot(){
  if(!sb||!USER)return;
  const itensPub=catOrdenado().map(c=>{
    const baseP=pc(c);
    const fotosArr=Array.isArray(c.fotos)&&c.fotos.length?c.fotos:(c.foto?[c.foto]:[]);
    return {
      id:c.id,
      codigo:c.codigo||"",
      nome:c.nome||"",
      desc:c.desc||"",
      categoria:c.categoria||"Geral",
      prazo:c.prazo||"",
      minQtd:Math.max(1,+c.minQtd||1),
      preco:c.tamanhos?.length?Math.min(...c.tamanhos.map(t=>t.preco)):baseP,
      tamanhos:(c.tamanhos||[]).map(t=>({nome:t.nome,preco:t.preco})),
      descontos:normDescs(c.descontos),
      fotos:fotosArr,
      foto:fotosArr[0]||""
    };
  });
  await syncSet("cat_pub","main",{
    empresa:nm(),
    slogan:sloganCfg(),
    wa:S.cfg.wa||"",
    logo:S.cfg.logo||"",
    atualizadoEm:new Date().toISOString(),
    itens:itensPub
  });
}

const put=(k,o)=>{if(k==="ven")aoSalvarPedido(o);const i=S[k].findIndex(x=>x.id===o.id);i<0?S[k].push(o):S[k][i]=o;if(DB)syncSet(k,o.id,o)};
const rm=(k,id)=>{if(k==="ven"){const t=S.ven.find(x=>x.id===id)?.track;if(t&&DB)syncDel("track_pub",t)}S[k]=S[k].filter(x=>x.id!==id);if(DB)syncDel(k,id)};
const putCfg=()=>{
  if(DB){
    syncSet("cfg","main",S.cfg);
    publicarCatalogoSnapshot();
  }
};

function renderLogin(errMsg=""){
  closeMobileMenu();
  $("nav").style.display="none";
  $("dock").innerHTML="";
  $("menuBtn").style.display="none";
  $("logoutBtn").style.display="none";
  $("syncRetryBtn").style.display="none";
  $("bd").textContent="Acesso restrito";
  $("lg").innerHTML=`Formaê <b>3D</b>`;
  $("v").innerHTML=`
    <div class="card auth-box">
      <h2>Entrar no sistema</h2>
      <p class="mu">Use seu e-mail e senha cadastrados no Supabase para acessar a gestão.</p>
      <form onsubmit="entrar(event)">
        <div style="margin-bottom:10px">
          <label>E-mail</label>
          <input id="lemail" type="email" required autocomplete="email" placeholder="seu@email.com">
        </div>
        <div style="margin-bottom:12px">
          <label>Senha</label>
          <input id="lsenha" type="password" required autocomplete="current-password" placeholder="••••••••">
        </div>
        ${errMsg?`<p class="mu" style="color:var(--er);margin:0 0 10px">${esc(errMsg)}</p>`:""}
        <button class="btn" style="width:100%" type="submit" id="lbtn">Entrar</button>
      </form>
    </div>`;
}

async function entrar(e){
  e.preventDefault();
  if(!sb)return alert("Configure URL e chave do Supabase no código.");
  const btn=$("lbtn");
  btn.disabled=true;
  btn.textContent="Entrando...";
  const {error}=await sb.auth.signInWithPassword({
    email:g("lemail").trim(),
    password:g("lsenha")
  });
  btn.disabled=false;
  btn.textContent="Entrar";
  if(error)renderLogin("E-mail ou senha inválidos.");
}

async function sair(){
  if(!sb)return;
  await sb.auth.signOut();
  S=EMPTY_S();
  USER=null;
  DB=false;
  renderLogin();
}

function head(){
  const c=S.cfg;
  $("lg").innerHTML=(c.logo?`<img src="${esc(c.logo)}" alt="">`:"")+esc(c.nome||"Formaê 3D");
  $("bd").textContent=USER?`☁ ${USER.email}`:"Não autenticado";
  $("menuBtn").style.display=USER?"inline-flex":"none";
  $("logoutBtn").style.display=USER?"inline-block":"none";
  updateSyncBadge();
}

function go(t){
  if(t!=="pedido"&&location.hash)history.replaceState(null,"",location.pathname);
  if(!USER)return renderLogin();
  tab=t;
  closeMobileMenu();
  if(t==="sol"){solFotos=[]}
  if(t==="orc"){
    if(CALC_STATE.prefillOrc){
      PR=[CALC_STATE.prefillOrc];
      CALC_STATE.prefillOrc=null;
      CLI={c:"",t:"",emp:"",frete:0,modoOpcoes:false,plateGlobal:false,itensPlate:[],solId:null};
      ORC_UI.sub="form";
    }else if(!CLI.solId&&!editId){
      PR=[np()];
      CLI={c:"",t:"",emp:"",frete:0,modoOpcoes:false,plateGlobal:false,itensPlate:[],solId:null};
    }
  }
  if(t==="cat"){editCat=null;cfotos=[];carred=false;carredModo="ceil1";cusaTaxas=false;crows=[{fil:"",peso:""}];cdescs=[];ctam=[]}
  nav();V[t]();scrollTo(0,0);
}

const V={};

function diasDesdeBackup(){
  if(!S.cfg.ultimoBackup)return 999;
  const [y,m,d]=S.cfg.ultimoBackup.split("-").map(Number);
  const dt=new Date(y,(m||1)-1,d||1);
  return Math.floor((Date.now()-dt.getTime())/86400000);
}

V.dash=()=>{
  const pend=S.orc.filter(o=>o.st==="pendente"&&!orcExpirado(o)).length;
  const expCount=S.orc.filter(o=>orcExpirado(o)).length;
  const baixo=S.fil.filter(f=>!f.isOrcamentos&&f.rest<f.rolo*0.25);
  const nFila=S.ven.filter(v=>(v.sp||"fila")==="fila").length;
  const nImp=S.ven.filter(v=>(v.sp||"fila")==="imp").length;
  const hFila=horasFilaAtiva();
  const filaAprovados=S.ven.filter(v=>contaNaFilaAtiva(v));
  const diasBkp=diasDesdeBackup();
  const imps=getImpressoras();

  $("v").innerHTML=`
    ${diasBkp>=15?`<div class="card-sub" style="margin:0 0 12px;border-color:var(--wn)"><span class="tag wn">Lembrete de backup</span> <b>${S.cfg.ultimoBackup?`Último backup há ${diasBkp} dias (${fd(S.cfg.ultimoBackup)})`:"Nenhum backup JSON registrado ainda"}.</b> Exporte o JSON em Config para manter sua cópia segura.</div>`:""}
    ${expCount>0?`<div class="card-sub" style="margin:0 0 12px;border-color:var(--er)"><span class="tag er">Orçamentos expirados</span> <b>${expCount}</b> orçamento(s) pendente(s) ultrapassaram o prazo de validade.</div>`:""}

    <div class="grid">
      <div class="kpi"><small>Pedidos aprovados na fila</small><div class="val">${nFila+nImp}</div><span class="hint">${nFila} na fila · ${nImp} imprimindo</span></div>
      <div class="kpi"><small>Carga total na fila</small><div class="val">${hFila.toFixed(1)}h</div><span class="hint">${imps.filter(x=>x.ativa).length} impressora(s) ativa(s)</span></div>
      <div class="kpi"><small>Orçamentos pendentes</small><div class="val">${pend}</div><span class="hint">${expCount?`${expCount} expirado(s)`:"Aguardando aprovação"}</span></div>
      <div class="kpi"><small>Estoque baixo (&lt;25%)</small><div class="val">${baixo.length}</div><span class="hint">${baixo.length?"Filamentos em alerta":"Tudo dentro do limite"}</span></div>
    </div>

    <div class="card" style="margin-top:12px">
      <h2>Carga por impressora</h2>
      <div class="grid">
        ${imps.map(im=>{
          const hIm=horasFilaAtiva(im.margemProjeto,im.id);
          const diasIm=hIm>0?Math.max(1,Math.ceil(hIm/im.horasDia)):0;
          return `<div class="card-sub" style="margin:0">
            <b>${esc(im.nome)}</b> <span class="tag ${im.ativa?"ok":"er"}">${im.ativa?"Ativa":"Pausada"}</span>
            <div class="mu">${im.horasDia}h/dia · Fila: <b>${hIm.toFixed(1)}h</b>${diasIm?` (~${diasIm}d)`:""} · ${R(horaCusto(im.id))}/h</div>
          </div>`;
        }).join("")}
      </div>
    </div>

    <div class="grid" style="margin-top:12px">
      <div class="card" style="margin:0">
        <h2>Fila de pedidos aprovados (${filaAprovados.length})</h2>
        ${filaAprovados.length?filaAprovados.map((v,idx)=>{
          const s=v.sp||"fila";
          const qtdMeta=Math.max(1,+v.qtd||1);
          const feitas=Math.min(qtdMeta,Math.max(0,+v.pecasFeitas||0));
          const coresTxt=coresDoPedido(v);
          const imp=getImpressora(v.impressoraId);
          const prevTxt=fmtPrevisaoPedido(v);
          return `<div class="item">
            <b>${idx+1}º · ${v.num?"#"+v.num+" · ":""}${esc(v.cli)}</b> <span class="tag ${s==="imp"?"wn":""}">${SP[s]}</span>${imp?` <span class="tag">🖨️ ${esc(imp.nome)}</span>`:""}${prevTxt?` <span class="tag">${esc(prevTxt)}</span>`:""}
            <div class="mu">${esc(v.item)}</div>
            ${coresTxt?`<div class="mu">🎨 <b>Cores:</b> ${esc(coresTxt)}</div>`:""}
            ${s==="imp"?`<div class="mu">🧩 Fabricadas: <b>${feitas} / ${qtdMeta}</b></div>`:""}
            <div class="row" style="margin-top:6px">
              ${s==="fila"?`<button class="btn m" onclick="setSp('${v.id}','imp')">▶ Iniciar impressão</button>`:""}
              ${s==="imp"?`<button class="btn s m" onclick="stepPecas('${v.id}',1)">+1 peça</button><button class="btn m" onclick="setSp('${v.id}','pronto')">✔ Concluído</button><button class="btn m" onclick="setSp('${v.id}','ent')">✔ Entregue</button>`:""}
              <button type="button" class="btn s m" onclick="abrirExtrato58('${v.id}')">🧾 Extrato 58mm</button>
            </div>
          </div>`;
        }).join(""):`<span class="mu">Nenhum pedido aprovado na fila no momento.</span>`}
      </div>

      <div class="card" style="margin:0">
        <h2>Reposição de filamentos (&lt;25%)</h2>
        ${baixo.length?baixo.map(f=>{
          const faltam=Math.max(f.rolo,Math.round(f.rolo-f.rest));
          return `<div class="item"><b>${esc(fnome(f))}</b> <span class="tag er">${Math.round(f.rest)}g</span><div class="mu">Sugestão de compra: ~${faltam}g (${R(faltam*cpg(f))})</div></div>`;
        }).join(""):`<span class="mu">Nenhum filamento em alerta.</span>`}
      </div>
    </div>
  `;
};

function periodoAtivo(){
  if(!FIN_STATE.mes)FIN_STATE.mes=mesAtual();
  if(!FIN_STATE.ini)FIN_STATE.ini=mesAtual()+"-01";
  if(!FIN_STATE.fim)FIN_STATE.fim=hoje();
  if(FIN_STATE.modo==="custom"){
    const ini=FIN_STATE.ini||"0000-01-01";
    const fim=FIN_STATE.fim||"9999-12-31";
    const a=ini<=fim?ini:fim;
    const b=ini<=fim?fim:ini;
    return {
      ini:a,
      fim:b,
      label:`${fd(a)} até ${fd(b)}`,
      match:d=>(d||"")>=a&&(d||"")<=b
    };
  }
  const m=FIN_STATE.mes||mesAtual();
  const [y,mo]=m.split("-");
  const nomesMes=["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
  const mLabel=mo&&nomesMes[+mo-1]?`${nomesMes[+mo-1]}/${y}`:m;
  return {
    ini:m+"-01",
    fim:m+"-31",
    label:mLabel,
    match:d=>(d||"").startsWith(m)
  };
}

function ultimosMesesSeries(qtd=6){
  const now=new Date();
  const meses=["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
  const arr=[];
  for(let k=qtd-1;k>=0;k--){
    const dt=new Date(now.getFullYear(),now.getMonth()-k,1);
    const chave=`${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,"0")}`;
    const vp=S.ven.filter(v=>contaNoFaturamento(v)&&(v.data||"").startsWith(chave));
    const fat=vp.reduce((a,v)=>a+(+v.total||0)+(+v.frete||0),0);
    const custoProd=vp.reduce((a,v)=>a+(+v.custo||0),0);
    const desp=S.des.filter(d=>(d.data||"").startsWith(chave)).reduce((a,d)=>a+(+d.valor||0),0);
    const lucBruto=fat-custoProd;
    const resLiq=lucBruto-desp;
    arr.push({chave,label:`${meses[dt.getMonth()]}/${String(dt.getFullYear()).slice(2)}`,fat,lucBruto,desp,resLiq});
  }
  return arr;
}

function renderGraficoFinanceiro(series){
  const maxVal=Math.max(10,...series.flatMap(x=>[Math.max(0,x.fat),Math.max(0,x.lucBruto),Math.max(0,x.desp)]));
  const w=560,h=190,padL=10,padR=10,padT=18,padB=28;
  const plotH=h-padT-padB;
  const stepX=(w-padL-padR)/Math.max(1,series.length);
  const barW=Math.min(18,Math.max(8,stepX*0.22));

  const bars=series.map((s,i)=>{
    const cx=padL+stepX*i+stepX/2;
    const hFat=Math.round((Math.max(0,s.fat)/maxVal)*plotH);
    const hLuc=Math.round((Math.max(0,s.lucBruto)/maxVal)*plotH);
    const hDes=Math.round((Math.max(0,s.desp)/maxVal)*plotH);
    const baseY=padT+plotH;
    return `
      <g>
        <rect x="${cx-barW*1.5-2}" y="${baseY-hFat}" width="${barW}" height="${hFat}" rx="3" fill="#d95f0e"><title>${s.label} · Faturamento: ${R(s.fat)}</title></rect>
        <rect x="${cx-barW*0.5}" y="${baseY-hLuc}" width="${barW}" height="${hLuc}" rx="3" fill="#1f7a3d"><title>${s.label} · Lucro bruto: ${R(s.lucBruto)}</title></rect>
        <rect x="${cx+barW*0.5+2}" y="${baseY-hDes}" width="${barW}" height="${hDes}" rx="3" fill="#b91c1c"><title>${s.label} · Despesas: ${R(s.desp)}</title></rect>
        <text x="${cx}" y="${h-8}" text-anchor="middle" font-size="11" fill="currentColor" opacity="0.72">${esc(s.label)}</text>
      </g>`;
  }).join("");

  return `
    <div class="chart-wrap">
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;max-width:680px;height:auto;display:block">
        <line x1="${padL}" y1="${padT+plotH}" x2="${w-padR}" y2="${padT+plotH}" stroke="currentColor" stroke-opacity="0.18" stroke-width="1"/>
        ${bars}
      </svg>
    </div>
    <div class="chart-leg">
      <span><i style="background:#d95f0e"></i>Faturamento</span>
      <span><i style="background:#1f7a3d"></i>Lucro bruto</span>
      <span><i style="background:#b91c1c"></i>Despesas</span>
    </div>`;
}

function receitaCaixaNoPeriodo(per){
  let total=0;
  const eventos=[];
  S.ven.forEach(v=>{
    if(!contaNoFaturamento(v))return;
    if(Array.isArray(v.pagos)&&v.pagos.length){
      v.pagos.forEach(p=>{
        if(per.match(p.data||v.data)){
          const val=+p.valor||0;
          total+=val;
          eventos.push({data:p.data||v.data,cli:v.cli,item:v.item,forma:p.forma||"Pix",valor:val});
        }
      });
    }else if(v.pago&&per.match(v.data)){
      const val=(+v.total||0)+(+v.frete||0);
      total+=val;
      eventos.push({data:v.data,cli:v.cli,item:v.item,forma:v.pg||"Pago",valor:val});
    }
  });
  return {total,eventos};
}

V.fin=()=>{
  const per=periodoAtivo();
  const isCaixa=FIN_STATE.regime==="caixa";
  const vp=S.ven.filter(v=>contaNoFaturamento(v)&&per.match(v.data));
  const dp=S.des.filter(d=>per.match(d.data));
  const fp=S.fal.filter(f=>per.match(f.data));

  const fatCompetencia=vp.reduce((a,v)=>a+(+v.total||0)+(+v.frete||0),0);
  const caixaInfo=receitaCaixaNoPeriodo(per);
  const fat=isCaixa?caixaInfo.total:fatCompetencia;

  const custoProd=vp.reduce((a,v)=>a+(+v.custo||0),0);
  const lucBruto=fat-custoProd;
  const despTot=dp.reduce((a,d)=>a+(+d.valor||0),0);
  const fixosMensais=+S.cfg.custosFixosMensais||0;
  const resLiq=lucBruto-despTot;
  const aReceber=S.ven.filter(v=>contaNoFaturamento(v)).reduce((a,v)=>a+saldoRestantePedido(v),0);

  const custoRealFalhas=fp.reduce((a,f)=>a+(+f.custo||0),0);
  const provisaoFalhasPct=vp.reduce((a,v)=>a+((+v.custo||0)*((+S.cfg.falhasPct||0)/100)),0);

  const fatHist=S.ven.filter(v=>contaNoFaturamento(v)).reduce((a,v)=>a+(+v.total||0)+(+v.frete||0),0);
  const custoHist=S.ven.filter(v=>contaNoFaturamento(v)).reduce((a,v)=>a+(+v.custo||0),0);
  const margemContribPct=fatHist>0?Math.max(0.05,(fatHist-custoHist)/fatHist):0.4;
  const pontoEquilibrio=fixosMensais>0?(fixosMensais/margemContribPct):0;

  const series=ultimosMesesSeries(6);

  $("v").innerHTML=`
    <div class="card">
      <h2>Relatório financeiro</h2>
      <div class="row" style="margin:0 0 10px">
        <button class="chip ${FIN_STATE.modo==="mes"?"on":""}" onclick="FIN_STATE.modo='mes';V.fin()">Relatório mensal</button>
        <button class="chip ${FIN_STATE.modo==="custom"?"on":""}" onclick="FIN_STATE.modo='custom';V.fin()">Período personalizado</button>
        <button class="chip ${!isCaixa?"on":""}" onclick="FIN_STATE.regime='competencia';V.fin()">Regime de competência (data do pedido)</button>
        <button class="chip ${isCaixa?"on":""}" onclick="FIN_STATE.regime='caixa';V.fin()">Regime de caixa (data do recebimento)</button>
      </div>
      ${FIN_STATE.modo==="mes"?`
        <div class="grid" style="max-width:260px">
          <div><label>Mês de referência</label><input type="month" value="${esc(FIN_STATE.mes)}" onchange="FIN_STATE.mes=this.value;V.fin()"></div>
        </div>
      `:`
        <div class="grid">
          <div><label>Data inicial</label><input type="date" value="${esc(FIN_STATE.ini)}" onchange="FIN_STATE.ini=this.value;V.fin()"></div>
          <div><label>Data final</label><input type="date" value="${esc(FIN_STATE.fim)}" onchange="FIN_STATE.fim=this.value;V.fin()"></div>
        </div>
      `}
      <div class="mu" style="margin-top:8px">Período: <b>${esc(per.label)}</b> · Regime: <b>${isCaixa?"Caixa":"Competência"}</b> · Pedidos válidos: ${vp.length} · Despesas: ${dp.length}</div>
    </div>

    <div class="grid">
      <div class="kpi"><small>Receita / Faturamento (${isCaixa?"Caixa":"Pedido"})</small><div class="val">${R(fat)}</div><span class="hint">${isCaixa?"Valores recebidos no período":"Pedidos válidos (exclui cancelado/reembolsado)"}</span></div>
      <div class="kpi"><small>Lucro bruto</small><div class="val">${R(lucBruto)}</div><span class="hint">Receita menos custo de produção</span></div>
      <div class="kpi"><small>Despesas lançadas</small><div class="val">${R(despTot)}</div><span class="hint">No período selecionado</span></div>
      <div class="kpi"><small>Resultado líquido</small><div class="val" style="color:${resLiq>=0?"var(--ok)":"var(--er)"}">${R(resLiq)}</div><span class="hint">${resLiq>=0?"Superávit no período":"Déficit no período"}</span></div>
      <div class="kpi"><small>A receber (saldo)</small><div class="val">${R(aReceber)}</div><span class="hint">Soma dos saldos pendentes/parciais</span></div>
    </div>

    <div class="grid" style="margin-top:12px">
      <div class="card" style="margin:0">
        <h2>Ponto de equilíbrio e custos fixos</h2>
        <div class="sum" style="margin:0">
          <div><span>Custos fixos mensais configurados</span><b>${R(fixosMensais)}</b></div>
          <div><span>Margem de contribuição média</span><b>${Math.round(margemContribPct*1000)/10}%</b></div>
          <div class="tot" style="font-size:17px;margin-top:4px"><span>Ponto de equilíbrio mensal</span><span>${fixosMensais>0?R(pontoEquilibrio):"Configure em Config"}</span></div>
        </div>
      </div>

      <div class="card" style="margin:0">
        <h2>Falhas reais vs. percentual configurado</h2>
        <div class="sum" style="margin:0">
          <div><span>Falhas reais registradas no período (${fp.length})</span><b style="color:var(--er)">${R(custoRealFalhas)}</b></div>
          <div><span>Provisão estimada (${S.cfg.falhasPct||0}% s/ custo)</span><b>${R(provisaoFalhasPct)}</b></div>
          <div><span>Diferença (Real − Estimado)</span><b>${R(custoRealFalhas-provisaoFalhasPct)}</b></div>
        </div>
        <div class="row"><button class="btn s m" onclick="go('fal')">Registrar falha de impressão</button></div>
      </div>
    </div>

    <div class="card" style="margin-top:12px">
      <h2>Evolução (últimos 6 meses)</h2>
      ${renderGraficoFinanceiro(series)}
    </div>

    <div class="grid">
      <div class="card" style="margin:0">
        <h2>${isCaixa?`Recebimentos no período (${caixaInfo.eventos.length})`:`Pedidos no período (${vp.length})`}</h2>
        ${isCaixa
          ?(caixaInfo.eventos.length?caixaInfo.eventos.slice().reverse().map(ev=>`
            <div class="item">
              <b>${esc(ev.cli)}</b> · <b>${R(ev.valor)}</b> <span class="tag ok">${esc(ev.forma)}</span>
              <div class="mu">${fd(ev.data)} · ${esc(ev.item)}</div>
            </div>
          `).join(""):`<span class="mu">Nenhum recebimento no período.</span>`)
          :(vp.length?vp.slice().reverse().map(v=>`
            <div class="item">
              <b>${v.num?"#"+v.num+" · ":""}${esc(v.cli)}</b> <span class="tag ${saldoRestantePedido(v)<=0?"ok":"wn"}">${saldoRestantePedido(v)<=0?"Quitado":"Saldo "+R(saldoRestantePedido(v))}</span>
              <div class="mu">${fd(v.data)} · ${esc(v.item)}</div>
              <div><b>${R((+v.total||0)+(+v.frete||0))}</b> <span class="mu">· custo ${R(v.custo)}</span></div>
            </div>
          `).join(""):`<span class="mu">Nenhum pedido no período.</span>`)
        }
      </div>

      <div class="card" style="margin:0">
        <h2>Despesas no período (${dp.length})</h2>
        ${dp.length?dp.slice().sort((a,b)=>b.data.localeCompare(a.data)).map(d=>`
          <div class="item">
            <b>${esc(d.desc)}</b> · <b>${R(d.valor)}</b>
            <div class="mu">${fd(d.data)}</div>
          </div>
        `).join(""):`<span class="mu">Nenhuma despesa no período.</span>`}
      </div>
    </div>
  `;
};

V.des=()=>{
  const m=mesAtual();
  const totMes=S.des.filter(d=>(d.data||"").startsWith(m)).reduce((a,d)=>a+(+d.valor||0),0);
  $("v").innerHTML=`
    <div class="card">
      <h2>Nova despesa</h2>
      <div class="grid">
        <div><label>Descrição</label><input id="dd" placeholder="Energia, bico, embalagem…"></div>
        <div><label>Valor (R$)</label><input id="dv" type="number" step="0.01"></div>
        <div><label>Data</label><input id="da" type="date" value="${hoje()}"></div>
      </div>
      <div class="row"><button class="btn" onclick="addDes()">Lançar</button></div>
    </div>
    <div class="card">
      <h2>Despesas <span class="mu">· este mês ${R(totMes)}</span></h2>
      ${S.des.slice().sort((a,b)=>b.data.localeCompare(a.data)).map(d=>`<div class="item"><b>${esc(d.desc)}</b> · ${R(d.valor)}<div class="mu">${fd(d.data)}</div><button class="btn d m" onclick="del('des','${d.id}')">Excluir</button></div>`).join("")||'<span class="mu">Sem despesas.</span>'}
    </div>`;
};
function addDes(){if(!g("dd")||!+g("dv"))return alert("Preencha descrição e valor.");put("des",{id:uid(),desc:g("dd"),valor:+g("dv"),data:g("da")});V.des()}

V.fal=()=>{
  const totFal=S.fal.reduce((a,x)=>a+(+x.custo||0),0);
  const totGramas=S.fal.reduce((a,x)=>a+(+x.gramas||0),0);
  $("v").innerHTML=`
    <div class="card">
      <h2>Registrar falha de impressão</h2>
      <p class="mu">Dá baixa automática no estoque de filamento e contabiliza o custo real perdido no Financeiro.</p>
      <div class="grid">
        <div><label>Filamento</label><select id="falf">${fopt("")}</select></div>
        <div><label>Gramas perdidas (g)</label><input id="falg" type="number" step="0.1" min="0.1" placeholder="Ex: 35"></div>
        <div><label>Data</label><input id="fald" type="date" value="${hoje()}"></div>
        <div><label>Motivo</label><input id="falm" placeholder="Ex: Descolou da mesa, entupimento, queda de energia"></div>
      </div>
      <div class="row"><button class="btn" onclick="addFal()">Registrar falha e baixar estoque</button></div>
    </div>

    <div class="card">
      <h2>Histórico de falhas <span class="mu">· ${totGramas.toFixed(0)}g · ${R(totFal)}</span></h2>
      ${S.fal.slice().sort((a,b)=>b.data.localeCompare(a.data)).map(x=>`
        <div class="item">
          <b>${esc(x.filNome||fnome(F(x.fil)))}</b> · <span class="tag er">${(+x.gramas||0).toFixed(1)}g</span> · <b>${R(x.custo)}</b>
          <div class="mu">${fd(x.data)}${x.motivo?` · ${esc(x.motivo)}`:""}</div>
          <button class="btn d m" onclick="del('fal','${x.id}')">Excluir</button>
        </div>
      `).join("")||`<span class="mu">Nenhuma falha registrada até agora.</span>`}
    </div>`;
};

function addFal(){
  const filId=g("falf");
  const gramas=+g("falg")||0;
  const data=g("fald")||hoje();
  const motivo=(g("falm")||"").trim();
  if(!filId||gramas<=0)return alert("Escolha o filamento e informe as gramas perdidas.");
  const f=F(filId);
  if(!f)return alert("Filamento não encontrado.");
  if(f.rest<gramas){
    if(!confirm(`Estoque atual de ${fnome(f)} é ${Math.round(f.rest)}g (menor que ${gramas}g). Deseja zerar o estoque e registrar mesmo assim?`))return;
  }
  const custoPerdido=gramas*cpg(f);
  f.rest=Math.max(0,f.rest-gramas);
  put("fil",f);
  put("fal",{
    id:uid(),
    data,
    fil:filId,
    filNome:fnome(f),
    gramas,
    custo:custoPerdido,
    motivo
  });
  V.fal();
  toast(`Falha registrada (${gramas}g · ${R(custoPerdido)}).`);
}

function renderSolFotosPrev(){
  const box=$("solFotoPrev");
  if(!box)return;
  box.innerHTML=solFotos.map((src,idx)=>`<div class="thumb-box"><img src="${esc(src)}" alt="" onclick="verImagem(this.src,'Referência ${idx+1} da solicitação')"><button type="button" class="thumb-rm" onclick="rmSolFoto(${idx})">✕</button></div>`).join("");
  if($("solFotoInp"))$("solFotoInp").disabled=solFotos.length>=2;
}

function solFotoUp(ev){
  const files=Array.from(ev.target.files||[]);
  ev.target.value="";
  if(!files.length)return;
  const vagas=2-solFotos.length;
  if(vagas<=0)return alert("Máximo de 2 imagens por solicitação.");
  files.slice(0,vagas).forEach(f=>{
    const im=new Image();
    im.onload=()=>{
      const k=Math.min(1,720/Math.max(im.width,im.height));
      const c=document.createElement("canvas");
      c.width=Math.round(im.width*k);
      c.height=Math.round(im.height*k);
      const x=c.getContext("2d");
      x.fillStyle="#fff";
      x.fillRect(0,0,c.width,c.height);
      x.drawImage(im,0,0,c.width,c.height);
      solFotos.push(c.toDataURL("image/jpeg",0.78));
      renderSolFotosPrev();
    };
    im.src=URL.createObjectURL(f);
  });
}

function rmSolFoto(idx){
  solFotos=solFotos.filter((_,i)=>i!==idx);
  renderSolFotosPrev();
}

function addSol(){
  const cli=g("sc").trim();
  const desc=g("sd").trim();
  if(!cli||!desc)return alert("Preencha o nome do cliente e o que ele solicitou.");
  const rawLink=(g("sl")||"").trim();
  const link=rawLink&&!/^https?:\/\//i.test(rawLink)?"https://"+rawLink:rawLink;
  const fotos=solFotos.slice(0,2);
  put("sol",{
    id:uid(),
    data:hoje(),
    cli,
    empresa:(g("se")||"").trim(),
    tel:(g("st")||"").trim(),
    desc,
    qtd:Math.max(1,+g("sq")||1),
    detalhes:(g("so")||"").trim(),
    link,
    fotos,
    foto:fotos[0]||"",
    st:"fila"
  });
  solFotos=[];
  nav();
  V.sol();
  toast("Solicitação adicionada à fila!");
}

async function importarPedidoPublico(pedId){
  const ped=PUBLIC_PEDIDOS.find(x=>x.id===pedId);
  if(!ped)return;
  const itensTxt=Array.isArray(ped.itens)&&ped.itens.length
    ?ped.itens.map(it=>`${it.qtd||1}x ${it.nome}${it.preco?` (${R(it.preco)})`:""}`).join(" + ")
    :(ped.desc||"Pedido via catálogo público");
  const qtdTot=Array.isArray(ped.itens)&&ped.itens.length
    ?ped.itens.reduce((a,it)=>a+(+it.qtd||1),0)
    :(+ped.qtd||1);
  put("sol",{
    id:uid(),
    data:hoje(),
    cli:ped.cli||"Cliente Catálogo",
    empresa:"",
    tel:ped.tel||"",
    desc:itensTxt,
    qtd:Math.max(1,qtdTot),
    detalhes:[ped.obs||"",ped.totalEst?`Est. catálogo: ${R(ped.totalEst)}`:""].filter(Boolean).join(" · "),
    link:"",
    fotos:[],
    foto:"",
    st:"fila",
    origemCatalogo:true
  });
  if(sb&&USER){
    await sb.from("formae3d_docs").delete().eq("collection","ped_pub").eq("id",ped.id);
  }
  PUBLIC_PEDIDOS=PUBLIC_PEDIDOS.filter(x=>x.id!==ped.id);
  nav();
  V.sol();
  toast("Pedido do catálogo importado para Solicitações!");
}

function setSolSt(id, st){
  const s=S.sol.find(x=>x.id===id);
  if(!s)return;
  s.st=st;
  put("sol",s);
  nav();
  V.sol();
}

function lancarSolParaOrc(id){
  const s=S.sol.find(x=>x.id===id);
  if(!s)return;
  const partes=[s.detalhes,s.link?`Link: ${s.link}`:""].filter(Boolean).join(" · ");
  const descCompleta=partes?`${s.desc} (${partes})`:s.desc;
  const fotos=s.fotos&&s.fotos.length?s.fotos.slice(0,2):(s.foto?[s.foto]:[]);
  CLI={c:s.cli,t:s.tel||"",emp:s.empresa||"",frete:0,modoOpcoes:false,plateGlobal:false,itensPlate:[],solId:s.id};
  PR=[{
    nome:descCompleta,
    opcao:"",
    itens:[{fil:filamentoPadraoOrcamentoId(),peso:""}],
    horas:"",
    qtd:Math.max(1,+s.qtd||1),
    plateUnica:false,
    coresResumo:"",
    embalagem:+(S.cfg.embalagemPadrao||0),
    extras:0,
    mg:S.cfg.mg,
    usaTaxas:false,
    arred:false,
    arredModo:"ceil1",
    fotos,
    projeto:null,
    catDescs:[]
  }];
  editId=null;
  ORC_UI.sub="form";
  tab="orc";
  nav();
  V.orc();
  scrollTo(0,0);
}

V.sol=()=>{
  const nFila=S.sol.filter(x=>(x.st||"fila")==="fila").length;
  const nOrc=S.sol.filter(x=>x.st==="orcado").length;
  const nFeito=S.sol.filter(x=>x.st==="feito").length;
  const nNao=S.sol.filter(x=>x.st==="nao_quis").length;
  const lista=S.sol.filter(x=>fsol==="all"||(x.st||"fila")===fsol);

  $("v").innerHTML=`
    ${PUBLIC_PEDIDOS.length?`
      <div class="card" style="border-color:var(--ac)">
        <h2>Pedidos recebidos do catálogo público (${PUBLIC_PEDIDOS.length})</h2>
        <p class="mu">Clientes que enviaram carrinho pelo catálogo. Importe para transformar em solicitação oficial.</p>
        ${PUBLIC_PEDIDOS.map(p=>`
          <div class="item">
            <b>${esc(p.cli||"Cliente")}</b>${p.tel?` · <span class="mu">${esc(p.tel)}</span>`:""} <span class="tag wn">Novo do catálogo</span>
            <div style="margin-top:4px">${Array.isArray(p.itens)&&p.itens.length?p.itens.map(i=>`${i.qtd||1}x <b>${esc(i.nome)}</b>`).join(" + "):esc(p.desc||"")}</div>
            ${p.obs?`<div class="mu">Obs.: ${esc(p.obs)}</div>`:""}
            <div class="row">
              <button class="btn m" onclick="importarPedidoPublico('${jsEsc(p.id)}')">⬇ Importar para Solicitações</button>
            </div>
          </div>
        `).join("")}
      </div>
    `:""}

    <div class="card">
      <h2>Nova solicitação do cliente</h2>
      <p class="mu">Anote aqui o que a pessoa pediu no WhatsApp para não esquecer e puxar direto para o orçamento.</p>
      <div class="grid">
        <div><label>Cliente</label><input id="sc" placeholder="Ex: Britto Junior"></div>
        <div><label>Empresa / Ocasião (opcional)</label><input id="se" placeholder="Ex: Academia Espaço Fitness"></div>
        <div><label>WhatsApp (DDD+número)</label><input id="st" inputmode="tel" placeholder="Ex: 84999999999"></div>
        <div><label>Quantidade estimada</label><input id="sq" type="number" min="1" value="1"></div>
      </div>
      <div class="grid" style="margin-top:10px">
        <div style="grid-column:span 2"><label>O que a pessoa solicitou</label><textarea id="sd" rows="2" placeholder="Ex: Chaveiros modelo anilha 25kg personalizados em relevo (preto e branco)"></textarea></div>
        <div><label>Cor / acabamento / observação</label><input id="so" placeholder="Ex: Quer ver com e sem argola"></div>
      </div>
      <div class="grid" style="margin-top:10px">
        <div><label>Link do modelo (MakerWorld, Printables, etc.)</label><input id="sl" type="url" placeholder="https://makerworld.com/..."></div>
        <div>
          <label>Imagens de referência (até 2)</label>
          <input id="solFotoInp" type="file" accept="image/*" multiple onchange="solFotoUp(event)">
          <div id="solFotoPrev" class="thumbs"></div>
        </div>
      </div>
      <div class="row">
        <button class="btn" onclick="addSol()">Salvar na fila de solicitações</button>
      </div>
    </div>

    <div class="row" style="margin:0 0 10px">
      <button class="chip ${fsol==="fila"?"on":""}" onclick="fsol='fila';V.sol()">Na fila (${nFila})</button>
      <button class="chip ${fsol==="orcado"?"on":""}" onclick="fsol='orcado';V.sol()">No orçamento (${nOrc})</button>
      <button class="chip ${fsol==="feito"?"on":""}" onclick="fsol='feito';V.sol()">Feito (${nFeito})</button>
      <button class="chip ${fsol==="nao_quis"?"on":""}" onclick="fsol='nao_quis';V.sol()">Não quis (${nNao})</button>
      <button class="chip ${fsol==="all"?"on":""}" onclick="fsol='all';V.sol()">Todas (${S.sol.length})</button>
    </div>

    <div class="card">
      <h2>Fila de solicitações (${lista.length})</h2>
      ${lista.length?lista.map((s,idx)=>{
        const stAtual=s.st||"fila";
        const tagCls=stAtual==="feito"?"ok":stAtual==="nao_quis"?"er":stAtual==="orcado"?"wn":"";
        const imgs=s.fotos&&s.fotos.length?s.fotos:(s.foto?[s.foto]:[]);
        return `<div class="item">
          <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center">
            <div>
              <b>${idx+1}º · ${esc(s.cli)}</b>${s.empresa?` <span class="mu">(${esc(s.empresa)})</span>`:""}
              <span class="tag ${tagCls}">${SOL_ST[stAtual]||stAtual}</span>${s.origemCatalogo?` <span class="tag">Catálogo</span>`:""}
            </div>
            <span class="mu">${fd(s.data)}${s.tel?` · ${esc(s.tel)}`:""}</span>
          </div>
          <div style="margin-top:4px"><b>${s.qtd||1}x</b> · ${esc(s.desc)}</div>
          ${s.detalhes?`<div class="mu">Obs.: ${esc(s.detalhes)}</div>`:""}
          ${s.link?`<div class="mu" style="margin-top:4px">🔗 <a href="${esc(s.link)}" target="_blank" rel="noopener" style="color:var(--ac)">${esc(s.link)}</a></div>`:""}
          ${imgs.length?`<div class="thumbs">${imgs.map((src,ii)=>`<div class="thumb-box"><img src="${esc(src)}" alt="" onclick="verImagem(this.src,'Referência ${ii+1} · ${jsEsc(s.cli)}')"></div>`).join("")}</div>`:""}
          <div class="row">
            <button class="btn m" onclick="lancarSolParaOrc('${jsEsc(s.id)}')">➜ Lançar p/ Orçamento</button>
            ${s.link?`<a class="btn s m" href="${esc(s.link)}" target="_blank" rel="noopener">Abrir link</a>`:""}
            ${stAtual!=="feito"?`<button class="btn s m" onclick="setSolSt('${jsEsc(s.id)}','feito')">✔ Feito</button>`:""}
            ${stAtual!=="nao_quis"?`<button class="btn s m" onclick="setSolSt('${jsEsc(s.id)}','nao_quis')">✕ Não quis</button>`:""}
            ${stAtual!=="fila"?`<button class="btn s m" onclick="setSolSt('${jsEsc(s.id)}','fila')">Voltar p/ fila</button>`:""}
            <button class="btn d m" onclick="del('sol','${jsEsc(s.id)}')">Excluir</button>
          </div>
        </div>`;
      }).join(""):`<span class="mu">Nenhuma solicitação neste filtro.</span>`}
    </div>
  `;
  renderSolFotosPrev();
};

function calcSimData(){
  const mgAtual=CALC_STATE.mg===null?S.cfg.mg:+CALC_STATE.mg;
  const embUnit=CALC_STATE.embalagem===null?+(S.cfg.embalagemPadrao||0):+CALC_STATE.embalagem;
  const fSel=F(CALC_STATE.filId);
  const precoGrama=fSel?cpg(fSel):((+CALC_STATE.precoKg||0)/1000);
  const peso=+CALC_STATE.peso||0;
  const horas=+CALC_STATE.horas||0;
  const qtd=Math.max(1,+CALC_STATE.qtd||1);
  const extras=+CALC_STATE.extras||0;

  const mat=precoGrama*peso*qtd;
  const maq=horaCusto()*horas*qtd;
  const emb=Math.max(0,embUnit)*qtd;
  const bl=calcBloco({
    mat,maq,emb,extras,qtd,mg:mgAtual,
    usaTaxas:!!CALC_STATE.usaTaxas,
    arred:!!CALC_STATE.arred,
    arredModo:CALC_STATE.arredModo||"ceil1"
  });
  const unit=bl.total/qtd;
  const horasTotais=horas*qtd;
  const sim=horasTotais>0?simularPrazo(horasTotais,horasDiaCfg(),S.cfg.pularDom!==false,margemProjCfg()):null;

  return {mgAtual,embUnit,fSel,precoGrama,peso,horas,qtd,extras,...bl,unit,horasTotais,sim};
}

function updCalcView(){
  if(!$("calcSum"))return;
  const d=calcSimData();
  if($("ccPrecoKg"))($("ccPrecoKg").parentElement).style.display=d.fSel?"none":"block";
  const pctExtras=Math.round(extrasPctCfg()*1000)/10;
  const margReal=markupParaMargemPct(d.mgAtual);
  $("calcSum").innerHTML=`
    <div><span>Custo do filamento (${d.peso}g × ${d.qtd}un)</span><b>${R(d.mat)}</b></div>
    <div><span>Energia + desgaste (${d.horas}h × ${d.qtd}un · ${R(horaCusto())}/h)</span><b>${R(d.maq)}</b></div>
    ${pctExtras>0?`<div><span>Falhas + desperdício + operacional (${pctExtras}%)</span><b>${R(d.outrosProd)}</b></div>`:""}
    ${d.emb>0?`<div><span>Embalagem (${R(d.embUnit)} × ${d.qtd}un)</span><b>${R(d.emb)}</b></div>`:""}
    ${d.extras>0?`<div><span>Extras</span><b>${R(d.extras)}</b></div>`:""}
    <div><span>Custo total de produção</span><b>${R(d.custo)}</b></div>
    ${CALC_STATE.usaTaxas?`<div><span>Taxas marketplace + imposto + anúncios</span><b>${R(d.taxasVal)}</b></div>`:""}
    <div><span>Lucro líquido estimado (margem real ~${margReal}%)</span><b style="color:var(--ok)">${R(d.lucro)}</b></div>
    <div><span>Preço unitário${CALC_STATE.arred?" arredondado":" sugerido"}</span><b>${R(d.unit)}</b></div>
    ${d.sim?`<div><span>Tempo de impressão (${d.horasTotais.toFixed(1)}h) · Entrega estimada</span><b>${fd(d.sim.dataEntrega)} (${d.sim.dias} ${d.sim.dias===1?"dia":"dias"})</b></div>`:""}
    <div class="tot" style="margin-top:6px"><span>Preço${CALC_STATE.arred?" arredondado":" sugerido"} total</span><span>${R(d.total)}</span></div>
  `;
}

function onCalcFilChange(val){
  CALC_STATE.filId=val;
  const fSel=F(val);
  if(fSel)CALC_STATE.precoKg=Math.round(cpg(fSel)*1000*100)/100;
  updCalcView();
}

function setCalcRoi(v){
  CALC_STATE.mg=v;
  if($("ccMg"))$("ccMg").value=v;
  updCalcView();
}

function assinaturaWa(){
  const sl=sloganCfg();
  return sl?`\n\n*${nm()}* – _${sl}_`:`\n\n*${nm()}*`;
}

function enviarSimWhatsApp(){
  const d=calcSimData();
  const nomePeca=(CALC_STATE.nome||"Peça impressa em 3D").trim();
  const prazoTxt=d.sim?`\n⏱️ *Prazo estimado:* ${fd(d.sim.dataEntrega)} (~${d.horasTotais.toFixed(1)}h de impressão)`:"";
  const msg=`Olá! Tudo bem? 👋\n\nSegue uma simulação da *${nm()}*:\n\n🧩 *Produto:* ${nomePeca}\n📦 *Quantidade:* ${d.qtd} ${d.qtd===1?"unidade":"unidades"}\n- Valor unitário: ${R(d.unit)}\n- *Valor Total (${d.qtd} unid.): ${R(d.total)}*${prazoTxt}\n\nQualquer dúvida ou ajuste no modelo, estou à disposição! 🚀${assinaturaWa()}`;
  wa("",msg);
}

function jogarSimParaOrc(){
  const d=calcSimData();
  CALC_STATE.prefillOrc={
    nome:(CALC_STATE.nome||"Peça impressa em 3D").trim(),
    opcao:"",
    itens:d.fSel?[{fil:d.fSel.id,peso:d.peso||""}]:[{fil:filamentoPadraoOrcamentoId(),peso:d.peso||""}],
    horas:d.horas||"",
    qtd:d.qtd,
    plateUnica:false,
    coresResumo:"",
    embalagem:d.embUnit,
    extras:d.extras,
    mg:d.mgAtual,
    usaTaxas:!!CALC_STATE.usaTaxas,
    arred:!!CALC_STATE.arred,
    arredModo:CALC_STATE.arredModo||"ceil1",
    fotos:[],
    projeto:null,
    catDescs:[]
  };
  go("orc");
}

V.calc=()=>{
  if(CALC_STATE.mg===null)CALC_STATE.mg=S.cfg.mg;
  if(CALC_STATE.embalagem===null)CALC_STATE.embalagem=+(S.cfg.embalagemPadrao||0);
  const tx=taxasCfg();
  const temTaxaCfg=tx.pctTotal>0||tx.fixa>0;
  $("v").innerHTML=`
    <div class="card">
      <h2>Calculadora de impressão 3D</h2>
      <p class="mu">Simule o custo real (com falhas, desperdício, operacional e embalagem) e o preço sugerido.</p>
      <div class="grid">
        <div><label>Nome da peça / referência</label><input id="ccNome" value="${esc(CALC_STATE.nome)}" placeholder="Ex: Mini Jesus 5,5 cm" oninput="CALC_STATE.nome=this.value"></div>
        <div><label>Filamento do estoque (opcional)</label><select id="ccFil" onchange="onCalcFilChange(this.value)"><option value="">Usar preço/kg manual…</option>${S.fil.map(f=>`<option value="${f.id}"${f.id===CALC_STATE.filId?" selected":""}>${esc(fnome(f))}</option>`).join("")}</select></div>
        <div><label>Preço do filamento (R$/kg)</label><input id="ccPrecoKg" type="number" step="0.01" value="${esc(CALC_STATE.precoKg)}" oninput="CALC_STATE.precoKg=+this.value;updCalcView()"></div>
        <div><label>Gramas por peça</label><input id="ccPeso" type="number" step="0.1" min="0" value="${esc(CALC_STATE.peso)}" oninput="CALC_STATE.peso=+this.value;updCalcView()"></div>
        <div><label>Horas por peça</label><input id="ccHoras" type="number" step="0.1" min="0" value="${esc(CALC_STATE.horas)}" oninput="CALC_STATE.horas=+this.value;updCalcView()"></div>
        <div><label>Quantidade</label><input id="ccQtd" type="number" min="1" value="${esc(CALC_STATE.qtd)}" oninput="CALC_STATE.qtd=Math.max(1,+this.value||1);updCalcView()"></div>
        <div><label>Embalagem (R$/un)</label><input id="ccEmb" type="number" step="0.01" min="0" value="${esc(CALC_STATE.embalagem)}" oninput="CALC_STATE.embalagem=+this.value;updCalcView()"></div>
        <div><label>Extras do lote (R$)</label><input id="ccExtras" type="number" step="0.01" min="0" value="${esc(CALC_STATE.extras)}" oninput="CALC_STATE.extras=+this.value;updCalcView()"></div>
        <div><label>Markup sobre o custo (%)</label><input id="ccMg" type="number" min="0" value="${esc(CALC_STATE.mg)}" oninput="CALC_STATE.mg=+this.value;updCalcView()"></div>
      </div>

      <div class="row" style="margin-top:8px">
        <button type="button" class="chip" onclick="setCalcRoi(100)">Markup 100% (margem 50%)</button>
        <button type="button" class="chip" onclick="setCalcRoi(250)">Markup 250% (margem ~71%)</button>
        <button type="button" class="chip" onclick="setCalcRoi(500)">Markup 500% (margem ~83%)</button>
      </div>

      <div class="row" style="margin-top:10px">
        <label class="chk" style="margin:0"><input type="checkbox" ${CALC_STATE.usaTaxas?"checked":""} onchange="CALC_STATE.usaTaxas=this.checked;updCalcView()"> Embutir taxas de marketplace/imposto/anúncios ${temTaxaCfg?`(${Math.round(tx.pctTotal*1000)/10}% + ${R(tx.fixa)}/un)`:`(configure em Config)`}</label>
      </div>

      <div class="row" style="margin-top:8px">
        <label class="chk" style="margin:0"><input type="checkbox" ${CALC_STATE.arred?"checked":""} onchange="CALC_STATE.arred=this.checked;updCalcView()"> Arredondar preço</label>
        <select style="max-width:230px" onchange="CALC_STATE.arredModo=this.value;updCalcView()">
          <option value="ceil1"${CALC_STATE.arredModo==="ceil1"?" selected":""}>Para cima (R$ 1,00)</option>
          <option value="round1"${CALC_STATE.arredModo==="round1"?" selected":""}>Mais próximo (R$ 1,00)</option>
          <option value="ceil05"${CALC_STATE.arredModo==="ceil05"?" selected":""}>Para cima (R$ 0,50)</option>
        </select>
      </div>

      <div class="sum" id="calcSum"></div>
      <div class="row">
        <button class="btn" onclick="jogarSimParaOrc()">Enviar para Novo Orçamento</button>
        <button class="btn w" onclick="enviarSimWhatsApp()">Compartilhar no WhatsApp</button>
      </div>
    </div>
  `;
  updCalcView();
};

function exp(){
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:"application/json"}));
  a.download="formae3d-backup-"+hoje()+".json";
  a.click();
  S.cfg.ultimoBackup=hoje();
  putCfg();
  toast("Backup JSON exportado e data registrada.");
}
function imp(e){const r=new FileReader();r.onload=()=>{try{const d=JSON.parse(r.result);COLS.forEach(k=>(d[k]||[]).forEach(o=>put(k,o)));if(d.cfg){S.cfg={...S.cfg,...d.cfg};putCfg()}ensureFilamentoOrcamentos();head();nav();go("dash");alert("Backup restaurado com sucesso.")}catch(x){alert("Arquivo inválido")}};r.readAsText(e.target.files[0])}

V.fil=()=>{
  const fOrc=ensureFilamentoOrcamentos();
  const normais=S.fil.filter(f=>f.id!==fOrc.id);
  const tot=normais.reduce((a,f)=>a+f.rest*cpg(f),0);
  const reposicao=normais.filter(f=>f.rest<f.rolo*0.25);
  $("v").innerHTML=`
<div class="card" style="border-left:4px solid var(--ac)">
  <h2>Referência padrão "Orçamentos"</h2>
  <p class="mu">Pré-selecionado nos orçamentos quando você ainda não definiu um filamento específico. Padrão: <b>R$ 110,00</b> por 1.000 g.</p>
  <div class="grid" style="max-width:340px">
    <div><label>Valor do filamento "Orçamentos" (R$)</label><input id="fOrcVal" type="number" step="0.01" min="0" value="${esc(fOrc.preco)}"></div>
    <div style="display:flex;align-items:flex-end"><button class="btn" onclick="salvarValorFilOrc()">Salvar valor</button></div>
  </div>
</div>

<div class="card"><h2>Novo filamento</h2><div class="grid"><div><label>Marca</label><input id="fm" placeholder="Ex: Bambu Lab / Volt3D"></div><div><label>Tipo</label><select id="ft"><option>PLA</option><option>PETG</option><option>ABS</option><option>TPU</option><option>ASA</option><option>Outro</option></select></div><div><label>Cor</label><input id="fc"></div><div><label>Preço do rolo (R$)</label><input id="fp" type="number" step="0.01"></div><div><label>Peso do rolo (g)</label><input id="fr" type="number" value="1000"></div><div><label>Qtd de rolos</label><input id="fq" type="number" value="1"></div></div><div class="row"><button class="btn" onclick="addFil()">Adicionar ao estoque</button></div></div>

${reposicao.length?`<div class="card" style="border-color:var(--er)">
  <h2>Lista de compras de reposição (${reposicao.length})</h2>
  ${reposicao.map(f=>{
    const faltam=Math.max(f.rolo,Math.round(f.rolo-f.rest));
    return `<div class="item"><b>${esc(fnome(f))}</b> · Atual: <b>${Math.round(f.rest)}g</b> · Comprar ~<b>${faltam}g</b> (${R(faltam*cpg(f))})</div>`;
  }).join("")}
</div>`:""}

<div class="card"><h2>Estoque e rolos <span class="mu">· valor ${R(tot)}</span></h2>${normais.map(f=>{
  const ri=getRolosInfo(f);
  return `<div class="item"><b>${esc(f.marca)}</b> ${esc(f.tipo)} · ${esc(f.cor)}<div class="mu">${R(f.preco)} / ${f.rolo}g · ${R(cpg(f)*1000)} por kg</div><div><b>${Math.round(f.rest)}g</b> restantes · <span class="tag">${ri.rolosEquiv.toFixed(2)} rolos (rolo aberto ~${Math.round(ri.sobraRoloAberto)}g)</span></div><div class="bar"><i style="width:${Math.min(100,f.rest/f.rolo*100/Math.max(1,f.n||1))}%"></i></div><div class="row"><button class="btn s m" onclick="addRolo('${jsEsc(f.id)}')">+ rolo</button><button class="btn s m" onclick="ajuste('${jsEsc(f.id)}')">Ajustar g</button><button class="btn d m" onclick="del('fil','${jsEsc(f.id)}')">Excluir</button></div></div>`;
}).join("")||'<span class="mu">Cadastre seu primeiro filamento.</span>'}</div>`};

function salvarValorFilOrc(){
  const val=Math.max(0,+g("fOrcVal")||0);
  const fOrc=ensureFilamentoOrcamentos();
  fOrc.preco=val;
  fOrc.rolo=fOrc.rolo||1000;
  fOrc.rest=Math.max(fOrc.rest||1000,fOrc.rolo);
  put("fil",fOrc);
  V.fil();
  toast(`Filamento "Orçamentos" atualizado para ${R(val)}.`);
}

function addFil(){const n=+g("fq")||1,r=+g("fr"),p=+g("fp");if(!g("fm")||!r||!p)return alert("Informe marca, preço e peso.");put("fil",{id:uid(),marca:g("fm"),tipo:g("ft"),cor:g("fc"),preco:p,rolo:r,n,rest:r*n});V.fil()}
function addRolo(i){const f=F(i);f.rest+=f.rolo;f.n=(f.n||1)+1;put("fil",f);V.fil()}
function ajuste(i){const f=F(i),v=prompt("Gramas restantes:",Math.round(f.rest));if(v!==null&&!isNaN(v)){f.rest=+v;put("fil",f);V.fil()}}

function del(k,i){
  if(k==="ven"){
    const v=gv(i);
    if(!v)return;
    if(!confirm(`Excluir pedido${v.num?" #"+v.num:""} de ${v.cli}? O filamento será devolvido ao estoque e o orçamento voltará para pendente.`))return;
    const orig=S.orc.find(x=>x.id===v.orc);
    Object.entries(v.consumido||{}).forEach(([id,n])=>{const f=F(id);if(f){f.rest+=n;put("fil",f)}});
    const itensDev=v.baixaProg?[]:Array.isArray(v.baixaItens)&&v.baixaItens.length?v.baixaItens:(orig?prodsOf(orig):[]);
    itensDev.forEach(p=>{
      const mult=p.plateUnica?1:Math.max(1,+p.qtd||1);
      (p.itens||[]).forEach(it=>{
        const f=F(it.fil);
        if(f&&!f.isOrcamentos){
          f.rest+=(+it.peso||0)*mult;
          put("fil",f);
        }
      });
    });
    if(orig){
      orig.st="pendente";
      put("orc",orig);
    }
    rm("ven",i);
    nav();
    V[tab]();
    toast("Pedido excluído, filamento devolvido e orçamento retornado a pendente.");
    return;
  }
  if(confirm("Excluir?")){rm(k,i);nav();V[tab]()}
}

const fopt=sel=>{
  ensureFilamentoOrcamentos();
  const alvo=sel||filamentoPadraoOrcamentoId();
  return `<option value="">Escolha o filamento…</option>`+S.fil.map(f=>`<option value="${f.id}"${f.id===alvo?" selected":""}>${esc(fnome(f))}${f.isOrcamentos?` (${R(f.preco)}/rolo)`:` (${Math.round(f.rest)}g)`}</option>`).join("");
};
function st(i,s){const o=S.orc.find(x=>x.id===i);o.st=s;put("orc",o);V.orc()}
function sendOrc(i){const o=S.orc.find(x=>x.id===i);if(!pronto(o))return alert("Complete o orçamento (filamento e valor) antes de enviar.");wa(o.tel,msgOrc(o))}

const crowsHtml=()=>crows.map((r,i)=>`<div class="row" style="margin:6px 0"><div style="flex:1;min-width:150px"><select onchange="crows[${i}].fil=this.value;renderCtam()">${fopt(r.fil)}</select></div>${crows.length>1?`<button class="btn d m" onclick="crows.splice(${i},1);ctam.forEach(t=>t.pesos.splice(${i},1));renderCrows();renderCtam()">✕</button>`:""}</div>`).join("");
function renderCrows(){$("crows").innerHTML=crowsHtml();crows.forEach((r,i)=>{const e=$("crows").querySelectorAll("select")[i];r.fil=e.value})}

function renderCdescs(){
  const box=$("cdescs");
  if(!box)return;
  if(!cdescs.length){
    box.innerHTML=`<div class="mu" style="margin-bottom:6px">Nenhum desconto por quantidade configurado.</div>`;
    return;
  }
  box.innerHTML=cdescs.map((d,i)=>`
    <div class="row" style="margin:6px 0">
      <div style="flex:1;min-width:120px">
        <label>A partir de (peças)</label>
        <input type="number" min="2" step="1" placeholder="Ex: 10" value="${esc(d.min)}" oninput="cdescs[${i}].min=this.value;cv()">
      </div>
      <div style="flex:1;min-width:120px">
        <label>Tipo de desconto</label>
        <select onchange="cdescs[${i}].tipo=this.value;cv()">
          <option value="pct"${d.tipo==="pct"?" selected":""}>Por cento (%)</option>
          <option value="valor"${d.tipo==="valor"?" selected":""}>Reais por peça (R$)</option>
        </select>
      </div>
      <div style="flex:1;min-width:110px">
        <label>${d.tipo==="valor"?"Desconto (R$/un)":"Desconto (%)"}</label>
        <input type="number" min="0" step="0.01" placeholder="${d.tipo==="valor"?"Ex: 1.50":"Ex: 10"}" value="${esc(d.val)}" oninput="cdescs[${i}].val=this.value;cv()">
      </div>
      <button type="button" class="btn d m" style="margin-top:18px" onclick="cdescs.splice(${i},1);renderCdescs();cv()">✕</button>
    </div>
  `).join("");
}

function addCdesc(){
  const ultimo=cdescs[cdescs.length-1];
  const proxMin=ultimo&&+ultimo.min>=2?Math.round(+ultimo.min)*2:10;
  cdescs.push({min:proxMin,tipo:"pct",val:10});
  renderCdescs();
  cv();
}

const cdat=()=>({
  itens:crows.filter(r=>r.fil&&r.peso>0).map(r=>({fil:r.fil,peso:+r.peso})),
  horas:+g("ch")||0,
  embalagem:Math.max(0,+g("cemb")||0),
  extras:+g("ce")||0,
  descontos:normDescs(cdescs),
  usaTaxas:!!cusaTaxas,
  arred:!!carred,
  arredModo:carredModo||"ceil1",
  categoria:(g("ccat")||"Geral").trim()||"Geral",
  prazo:(g("cprazo")||"").trim(),
  minQtd:Math.max(1,+g("cmin")||1)
});

function cv(){
  if(!$("cs"))return;
  $("cs").style.display=ctam.length>1?"none":"";
  ctam.forEach((t,i)=>{const e=$("sug"+i);if(e){const b=calcTam(t);e.textContent=`Custo ${R(b.custo)} · sugerido ${R(b.total)}`}});
  const d=cdat();
  const mat=d.itens.reduce((a,i)=>a+cpg(F(i.fil))*i.peso,0);
  const maq=horaCusto()*d.horas;
  const bl=calcBloco({
    mat,maq,emb:d.embalagem,extras:d.extras,qtd:1,mg:S.cfg.mg,
    usaTaxas:d.usaTaxas,arred:d.arred,arredModo:d.arredModo
  });
  const k=bl.custo,s=bl.total,p=+g("cp")>0?arredValor(+g("cp"),d.arred,d.arredModo):s;
  const faixasHtml=d.descontos.length
    ?`<div style="flex-direction:column;gap:2px;margin-top:4px;border-top:1px dashed var(--bd);padding-top:6px"><span class="mu">Descontos gradativos:</span>${d.descontos.map(x=>`<span class="mu">• ${esc(fmtRegraDesc(x,p))} (total ${R(precoComDesconto(p,x.min,[x]).unit*x.min)} p/ ${x.min} un)</span>`).join("")}</div>`
    :"";
  $("cs").innerHTML=`
    <div><span>Custo (material + energia + falhas/op. + emb. + extras)</span><span>${R(k)}</span></div>
    ${d.usaTaxas?`<div><span>Taxas marketplace + imposto + anúncios</span><span>${R(bl.taxasVal)}</span></div>`:""}
    <div><span>Sugerido (markup ${S.cfg.mg}% · margem ~${markupParaMargemPct(S.cfg.mg)}%)</span><span>${R(s)}</span></div>
    <div class="tot"><span>Preço unitário${d.arred?" arredondado":""}</span><span>${R(p)}</span></div>
    ${faixasHtml}`;
}

function renderCatFotosPrev(){
  const box=$("cfp");
  if(!box)return;
  box.innerHTML=cfotos.map((src,idx)=>`<div class="thumb-box"><img src="${esc(src)}" alt="" onclick="verImagem(this.src,'Foto ${idx+1} do catálogo')"><button type="button" class="thumb-rm" onclick="rmCatFoto(${idx})">✕</button></div>`).join("");
}

function rmCatFoto(idx){
  cfotos=cfotos.filter((_,i)=>i!==idx);
  renderCatFotosPrev();
}

// mais novo ou mais recentemente alterado primeiro; itens antigos mantêm a ordem
const catOrdenado=()=>[...S.cat].sort((a,b)=>(b.atualizadoEm||0)-(a.atualizadoEm||0));
function proxCodigo(){
  const n=Math.max(0,...S.cat.map(x=>+String(x.codigo||"").replace(/\D/g,"")||0));
  return "P"+String(n+1).padStart(3,"0");
}
// produtos antigos recebem código automático, na ordem em que foram cadastrados
function garanteCodigos(){S.cat.filter(c=>!c.codigo).forEach(c=>{c.codigo=proxCodigo();put("cat",c)})}
V.cat=()=>{
  garanteCodigos();
  const c=editCat&&S.cat.find(x=>x.id===editCat)||{};
  const defaultUrl=location.origin+"/catalogo.html";
  const embInit=c.embalagem!==undefined?c.embalagem:(S.cfg.embalagemPadrao||0);
  const tx=taxasCfg();
  const temTaxaCfg=tx.pctTotal>0||tx.fixa>0;
  $("v").innerHTML=`<div class="card"><h2>${editCat?"Editar item":"Novo item do catálogo"}</h2>
<div class="grid">
  <div><label>Código</label><input id="ccod" value="${esc(c.codigo||"")}" placeholder="Automático (ex: P001)"></div>
  <div><label>Nome</label><input id="cn" value="${esc(c.nome||"")}"></div>
  <div><label>Categoria</label><input id="ccat" value="${esc(c.categoria||"Geral")}" placeholder="Ex: Chaveiros, Miniaturas, Decoração"></div>
  <div><label>Prazo de produção</label><input id="cprazo" value="${esc(c.prazo||"")}" placeholder="Ex: 2 a 4 dias úteis"></div>
  <div><label>Pedido mínimo (un)</label><input id="cmin" type="number" min="1" value="${esc(c.minQtd||1)}"></div>
  <input id="cp" type="hidden" value="${c.preco||""}">
</div>
<label style="margin-top:8px">Descrição</label><textarea id="cd" rows="2">${esc(c.desc||"")}</textarea>
<label style="margin-top:8px">Filamentos por peça</label><div id="crows"></div><button type="button" class="btn s m" onclick="crows.push({fil:'',peso:''});renderCrows()">+ outro filamento</button>
<div class="card-sub"><div class="pp-h"><b>Tamanho, preço, gramas e horas</b><button type="button" class="btn s m" onclick="ctam.push({nome:'',preco:'',pesos:[],horas:''});renderCtam()">+ tamanho</button></div><p class="mu">Peça de tamanho único: preencha só a primeira linha (o nome é opcional). Preço vazio usa o sugerido.</p><div id="ctam"></div></div>
<div class="grid" style="margin-top:10px">
  <input id="ch" type="hidden" value="${c.horas||""}">
  <div><label>Embalagem (R$/un)</label><input id="cemb" type="number" step="0.01" min="0" value="${esc(embInit)}" oninput="cv()"></div>
  <div><label>Extras (R$/un)</label><input id="ce" type="number" step="0.01" value="${c.extras||0}" oninput="cv()"></div>
  <div><label>Fotos do produto (até 3)</label><input type="file" accept="image/*" multiple onchange="cfotoUp(event)"><div id="cfp" class="thumbs"></div></div>
</div>

<div class="row" style="margin-top:10px">
  <label class="chk" style="margin:0"><input type="checkbox" ${cusaTaxas?"checked":""} onchange="cusaTaxas=this.checked;cv()"> Embutir taxas de marketplace/imposto/anúncios ${temTaxaCfg?`(${Math.round(tx.pctTotal*1000)/10}% + ${R(tx.fixa)}/un)`:`(configure em Config)`}</label>
</div>

<div class="row" style="margin-top:8px">
  <label class="chk" style="margin:0"><input type="checkbox" ${carred?"checked":""} onchange="carred=this.checked;cv()"> Arredondar preço</label>
  <select style="max-width:230px" onchange="carredModo=this.value;cv()">
    <option value="ceil1"${carredModo==="ceil1"?" selected":""}>Para cima (R$ 1,00)</option>
    <option value="round1"${carredModo==="round1"?" selected":""}>Mais próximo (R$ 1,00)</option>
    <option value="ceil05"${carredModo==="ceil05"?" selected":""}>Para cima (R$ 0,50)</option>
  </select>
</div>

<div class="card-sub" style="margin-top:12px">
  <div class="row" style="margin:0 0 6px;justify-content:space-between">
    <b>Descontos gradativos por quantidade</b>
    <button type="button" class="btn s m" onclick="addCdesc()">+ adicionar faixa</button>
  </div>
  <p class="mu" style="margin:0 0 6px">Defina descontos a partir de X peças (em % ou R$ por peça). Você pode adicionar várias faixas.</p>
  <div id="cdescs"></div>
</div>

<div class="sum" id="cs"></div>
<div class="row"><button class="btn" onclick="saveCat()">${editCat?"Salvar alterações":"Adicionar ao catálogo"}</button>${editCat?`<button class="btn s" onclick="go('cat')">Cancelar</button>`:""}</div></div>

<div class="card"><h2>Link público do catálogo</h2><label>URL do catálogo</label><input value="${esc(S.cfg.catUrl||defaultUrl)}" onchange="S.cfg.catUrl=this.value.trim();putCfg();V.cat()"><p class="mu">O <code>catalogo.html</code> lê apenas o snapshot público seguro (<code>cat_pub</code>) e envia pedidos para <code>ped_pub</code>.</p><div class="row"><button class="btn w m" onclick="shareCat()">Compartilhar link no WhatsApp</button><button class="btn s m" onclick="publicarCatalogoSnapshot().then(()=>toast('Catálogo público atualizado!'))">Publicar catálogo agora</button></div></div>

<div class="card"><h2>Catálogo (${S.cat.length})</h2>${catOrdenado().map(c=>{
  const baseP=pc(c);
  const descs=normDescs(c.descontos);
  const embVal=+(c.embalagem??0)||0;
  const imgs=Array.isArray(c.fotos)&&c.fotos.length?c.fotos:(c.foto?[c.foto]:[]);
  return `<div class="item" style="display:flex;gap:10px">${imgs[0]?`<img src="${esc(imgs[0])}" style="width:64px;height:64px;object-fit:cover;border-radius:8px" alt="">`:""}<div style="flex:1">${c.codigo?`<span class="tag">${esc(c.codigo)}</span> `:""}<b>${esc(c.nome)}</b> <span class="tag">${esc(c.categoria||"Geral")}</span>${c.minQtd>1?` <span class="tag">Mín. ${c.minQtd}un</span>`:""}${c.prazo?` <span class="tag">${esc(c.prazo)}</span>`:""}<div class="mu">${esc(c.desc||"")}</div><div class="mu">${c.itens.map(i=>esc(fnome(F(i.fil)))+" "+i.peso+"g").join(" + ")||"sem consumo definido"}${c.horas?" · "+c.horas+"h":""}${embVal>0?" · emb. "+R(embVal):""}</div>${c.tamanhos?.length?`<div class="row">${c.tamanhos.map(t=>`<span class="tag">${esc(t.nome)} · ${R(t.preco)}</span>`).join("")}</div>`:""}<div>Custo ${R(cc(c))} · <b>Preço ${baseP>0?R(baseP):"sob consulta"}</b></div>${descs.length?`<div class="row" style="margin-top:6px">${descs.map(d=>`<span class="tag ok">${esc(fmtRegraDesc(d,baseP))}</span>`).join("")}</div>`:""}<div class="row"><button class="btn m" onclick="catParaOrc('${jsEsc(c.id)}')">Usar em orçamento</button><button class="btn s m" onclick="editCatItem('${jsEsc(c.id)}')">Editar</button><button class="btn d m" onclick="del('cat','${jsEsc(c.id)}')">Excluir</button></div></div></div>`;
}).join("")||'<span class="mu">Cadastre os produtos que você vende.</span>'}</div>`;
  renderCrows();renderCdescs();renderCatFotosPrev();renderCtam();cv();
};

function saveCat(){
  if(ctam.length>1&&ctam.some(t=>!String(t.nome).trim()))return alert("Dê um nome a cada tamanho (ex: 8 cm).");
  syncTam();
  const d=cdat();
  if(!g("cn"))return alert("Dê um nome ao item.");
  const old=editCat&&S.cat.find(x=>x.id===editCat);
  const cod=g("ccod").trim().toUpperCase()||old?.codigo||proxCodigo();
  if(S.cat.some(x=>x.id!==old?.id&&(x.codigo||"").toUpperCase()===cod))return alert("O código "+cod+" já é de outro produto.");
  const fotosFinal=cfotos.length?cfotos.slice(0,3):(old&&Array.isArray(old.fotos)?old.fotos:(old&&old.foto?[old.foto]:[]));
  put("cat",{...(old||{}),id:old?old.id:uid(),codigo:cod,criadoEm:old?.criadoEm||Date.now(),atualizadoEm:Date.now(),nome:g("cn"),desc:g("cd"),...d,...dadosTam(),fotos:fotosFinal,foto:fotosFinal[0]||""});
  crows=[{fil:"",peso:""}];cdescs=[];ctam=[];editCat=null;cfotos=[];carred=false;carredModo="ceil1";cusaTaxas=false;
  publicarCatalogoSnapshot();
  V.cat();
}

function editCatItem(i){
  const c=S.cat.find(x=>x.id===i);
  editCat=i;
  ctam=(c.tamanhos?.length?c.tamanhos:[{nome:"",preco:c.preco||"",horas:c.horas||"",itens:c.itens}]).map(t=>({nome:t.nome,preco:t.preco||"",horas:t.horas||"",pesos:c.itens.length?c.itens.map((r,k)=>t.itens?(t.itens.find(x=>x.fil===r.fil)?.peso||""):(k?"":t.peso||"")):[t.peso||""]}));
  crows=c.itens.length?c.itens.map(r=>({fil:r.fil,peso:r.peso})):[{fil:"",peso:""}];
  cdescs=normDescs(c.descontos).map(d=>({...d}));
  cusaTaxas=!!c.usaTaxas;carred=!!c.arred;carredModo=c.arredModo||"ceil1";
  cfotos=Array.isArray(c.fotos)&&c.fotos.length?c.fotos.slice(0,3):(c.foto?[c.foto]:[]);
  V.cat();scrollTo(0,0);
}

async function uploadFotoCatalogoStorage(file){
  if(!sb||!USER)return null;
  const clean=file.name.replace(/[^\w.\-()]+/g,"_");
  const path=`${USER.id}/${Date.now()}-${uid()}-${clean}`;
  const {error}=await sb.storage.from(STORAGE_BUCKET_CAT).upload(path,file,{upsert:false});
  if(!error){
    const {data}=sb.storage.from(STORAGE_BUCKET_CAT).getPublicUrl(path);
    if(data?.publicUrl)return data.publicUrl;
  }
  return null;
}

function cfotoUp(e){
  const files=Array.from(e.target.files||[]);
  e.target.value="";
  if(!files.length)return;
  const vagas=3-cfotos.length;
  if(vagas<=0)return alert("Máximo de 3 fotos por produto.");
  files.slice(0,vagas).forEach(f=>{
    const im=new Image();
    im.onload=async()=>{
      const k=Math.min(1,640/Math.max(im.width,im.height));
      const c=document.createElement("canvas");
      c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);
      const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);
      const blob=await new Promise(res=>c.toBlob(res,"image/jpeg",0.8));
      let urlFinal="";
      if(blob&&sb&&USER){
        const upFile=new File([blob],f.name.replace(/\.\w+$/,".jpg"),{type:"image/jpeg"});
        urlFinal=await uploadFotoCatalogoStorage(upFile)||"";
      }
      cfotos.push(urlFinal||c.toDataURL("image/jpeg",0.8));
      renderCatFotosPrev();
    };
    im.src=URL.createObjectURL(f);
  });
}

function shareCat(){const u=S.cfg.catUrl||(location.origin+"/catalogo.html");wa("","Olá! Veja o catálogo da "+nm()+": "+u)}

V.cli=()=>{$("v").innerHTML=`<div class="card"><h2>Clientes</h2>${S.cli.map(c=>{const t=S.ven.filter(v=>contaNoFaturamento(v)&&v.cli.toLowerCase()===c.nome.toLowerCase()).reduce((a,v)=>a+(+v.total||0)+(+v.frete||0),0);return `<div class="item"><b>${esc(c.nome)}</b>${c.empresa?` <span class="mu">(${esc(c.empresa)})</span>`:""}<div class="mu">${esc(c.tel||"sem telefone")} · comprou ${R(t)}</div><div class="row"><button class="btn w m" onclick="wa('${jsEsc(c.tel)}','Olá, *${jsEsc(c.nome)}*! Tudo bem? 👋')">WhatsApp</button><button class="btn d m" onclick="del('cli','${jsEsc(c.id)}')">Excluir</button></div></div>`}).join("")||'<span class="mu">Clientes entram automaticamente ao salvar orçamentos.</span>'}</div>`};

function addImpressoraCfg(){
  const list=getImpressoras();
  list.push({
    id:uid(),
    nome:"Impressora "+(list.length+1),
    horasDia:10,
    ativa:true,
    kwh:+S.cfg.kwh||0.9,
    w:+S.cfg.w||200,
    maq:+S.cfg.maq||3,
    margemProjeto:+(S.cfg.margemProjeto??2)||0
  });
  S.cfg.impressoras=list;
  putCfg();
  V.cfg();
}

function rmImpressoraCfg(idx){
  const list=getImpressoras();
  if(list.length<=1)return alert("Mantenha pelo menos 1 impressora.");
  list.splice(idx,1);
  S.cfg.impressoras=list;
  putCfg();
  V.cfg();
}

V.cfg=()=>{
  const c=S.cfg;
  const imps=getImpressoras();
  $("v").innerHTML=`
<div class="card">
  <h2>Empresa</h2>
  <div class="grid">
    <div><label>Nome</label><input id="k0" value="${esc(c.nome)}"></div>
    <div><label>WhatsApp da empresa (DDD+número)</label><input id="k5" value="${esc(c.wa)}" inputmode="tel"></div>
    <div><label>Validade padrão do orçamento (dias)</label><input id="kValidade" type="number" min="1" value="${esc(c.validadeDias??7)}"></div>
  </div>
  <div style="margin-top:10px">
    <label>Slogan (assinatura no WhatsApp)</label>
    <input id="k9" value="${esc(sloganCfg())}" placeholder="Transformando ideias em realidade.">
  </div>
  <label style="margin-top:10px">Logo (aparece no sistema e no PDF)</label>
  <input type="file" accept="image/*" onchange="logo(event)">
  ${c.logo?`<div class="row"><img src="${esc(c.logo)}" style="height:50px" alt=""><button class="btn d m" onclick="S.cfg.logo='';putCfg();head();V.cfg()">Remover logo</button></div>`:""}
</div>

<div class="card">
  <div class="row" style="margin:0 0 10px;justify-content:space-between">
    <div>
      <h2 style="margin:0">Impressoras, equipamento e produção</h2>
      <div class="mu">Cada impressora reúne seus dados de fila, horas/dia, consumo e desgaste.</div>
    </div>
    <button type="button" class="btn s m" onclick="addImpressoraCfg()">+ Adicionar impressora</button>
  </div>
  ${imps.map((im,idx)=>{
    const custoH=((+im.kwh||0)*(+im.w||0)/1000)+(+im.maq||0);
    return `<div class="card-sub">
      <div class="row" style="margin:0 0 8px;justify-content:space-between">
        <b>Máquina ${idx+1} · ${esc(im.nome)}</b>
        <div class="row" style="margin:0">
          <label class="chk" style="margin:0"><input id="impAt${idx}" type="checkbox" ${im.ativa?"checked":""}> Ativa</label>
          ${imps.length>1?`<button type="button" class="btn d m" onclick="rmImpressoraCfg(${idx})">✕</button>`:""}
        </div>
      </div>
      <div class="grid">
        <div><label>Nome da impressora</label><input id="impNome${idx}" value="${esc(im.nome)}"></div>
        <div><label>Horas de uso por dia</label><input id="impH${idx}" type="number" step="0.5" min="1" value="${im.horasDia}"></div>
        <div><label>Tarifa de energia (R$/kWh)</label><input id="impKwh${idx}" type="number" step="0.01" min="0" value="${im.kwh}"></div>
        <div><label>Potência (W)</label><input id="impW${idx}" type="number" min="0" value="${im.w}"></div>
        <div><label>Depreciação / desgaste (R$/h)</label><input id="impMaq${idx}" type="number" step="0.1" min="0" value="${im.maq}"></div>
        <div><label>Margem entre projetos (h)</label><input id="impMgProj${idx}" type="number" step="0.5" min="0" value="${im.margemProjeto}"></div>
      </div>
      <div class="mu" style="margin-top:6px">Custo por hora desta impressora: <b>${R(custoH)}</b></div>
    </div>`;
  }).join("")}

  <div class="grid" style="margin-top:10px">
    <div><label>Markup padrão sobre o custo (%)</label><input id="k4" type="number" value="${c.mg}" oninput="$('k4Hint').textContent='Margem equivalente: ~'+markupParaMargemPct(this.value)+'%'"></div>
  </div>
  <p class="mu" id="k4Hint" style="margin-top:6px">Margem equivalente: ~${markupParaMargemPct(c.mg)}%</p>
  <label class="chk"><input type="checkbox" id="k7" ${c.pularDom!==false?"checked":""}> Não contar domingos no prazo de entrega</label>
</div>

<div class="card">
  <h2>Custos extras, custos fixos e produção</h2>
  <div class="grid">
    <div><label>Falhas (%)</label><input id="kFalhas" type="number" step="0.1" min="0" value="${c.falhasPct??5}"></div>
    <div><label>Desperdício (%)</label><input id="kDesp" type="number" step="0.1" min="0" value="${c.desperdicioPct??2}"></div>
    <div><label>Operacional (%)</label><input id="kOper" type="number" step="0.1" min="0" value="${c.operacionalPct??10}"></div>
    <div><label>Embalagem padrão (R$/un)</label><input id="kEmb" type="number" step="0.01" min="0" value="${c.embalagemPadrao??0}"></div>
    <div><label>Custos fixos mensais (R$)</label><input id="kFixosMes" type="number" step="0.01" min="0" value="${c.custosFixosMensais??0}"></div>
  </div>
</div>

<div class="card">
  <h2>Taxas e anúncios (marketplaces / canais)</h2>
  <div class="grid">
    <div><label>Imposto federal (%)</label><input id="kImp" type="number" step="0.1" min="0" value="${c.impostoPct??0}"></div>
    <div><label>Taxa de marketplace (%)</label><input id="kMkt" type="number" step="0.1" min="0" value="${c.marketplacePct??0}"></div>
    <div><label>Taxa fixa (R$/un)</label><input id="kFixa" type="number" step="0.01" min="0" value="${c.taxaFixa??0}"></div>
    <div><label>ROAS médio (x)</label><input id="kRoas" type="number" step="0.1" min="0" value="${c.roasMedio??0}" placeholder="Ex: 10 (0 = sem ads)"></div>
  </div>
  <div class="row" style="margin-top:14px"><button class="btn" onclick="saveCfg()">Salvar todas as configurações</button></div>
</div>

<div class="card">
  <h2>Backup e restauração</h2>
  <p class="mu">Exporte uma cópia completa em JSON para segurança (recomendado a cada 15 dias). ${c.ultimoBackup?`Último backup: <b>${fd(c.ultimoBackup)}</b>.`:""}</p>
  <div class="row">
    <button class="btn s" onclick="exp()">Exportar JSON</button>
    <button class="btn s" onclick="$('imp').click()">Restaurar JSON</button>
    <input type="file" id="imp" hidden accept=".json" onchange="imp(event)">
  </div>
</div>

<div class="card">
  <h2>Segurança e nuvem</h2>
  <p class="mu">Autenticado como <b>${esc(USER?USER.email:"")}</b>. Catálogo público usa <code>cat_pub</code> e pedidos externos entram restritos em <code>ped_pub</code>.</p>
</div>`};

function saveCfg(){
  const imps=getImpressoras().map((im,idx)=>({
    id:im.id,
    nome:($("impNome"+idx)&&$("impNome"+idx).value.trim())||im.nome,
    horasDia:Math.max(1,+($("impH"+idx)&&$("impH"+idx).value)||im.horasDia),
    ativa:$("impAt"+idx)?$("impAt"+idx).checked:im.ativa,
    kwh:Math.max(0,+($("impKwh"+idx)&&$("impKwh"+idx).value)??im.kwh),
    w:Math.max(0,+($("impW"+idx)&&$("impW"+idx).value)??im.w),
    maq:Math.max(0,+($("impMaq"+idx)&&$("impMaq"+idx).value)??im.maq),
    margemProjeto:Math.max(0,+($("impMgProj"+idx)&&$("impMgProj"+idx).value)??im.margemProjeto)
  }));
  const first=imps[0]||getImpressoras()[0];
  S.cfg={
    ...S.cfg,
    nome:g("k0")||"Formaê 3D",
    slogan:g("k9"),
    wa:g("k5"),
    validadeDias:Math.max(1,Math.round(+g("kValidade")||7)),
    kwh:first.kwh,
    w:first.w,
    maq:first.maq,
    mg:+g("k4"),
    horasDia:first.horasDia,
    margemProjeto:first.margemProjeto,
    pularDom:$("k7").checked,
    falhasPct:Math.max(0,+g("kFalhas")||0),
    desperdicioPct:Math.max(0,+g("kDesp")||0),
    operacionalPct:Math.max(0,+g("kOper")||0),
    embalagemPadrao:Math.max(0,+g("kEmb")||0),
    custosFixosMensais:Math.max(0,+g("kFixosMes")||0),
    impostoPct:Math.max(0,+g("kImp")||0),
    marketplacePct:Math.max(0,+g("kMkt")||0),
    taxaFixa:Math.max(0,+g("kFixa")||0),
    roasMedio:Math.max(0,+g("kRoas")||0),
    impressoras:imps
  };
  putCfg();head();V.cfg();alert("Configurações salvas.");
}

function logo(e){const f=e.target.files[0];if(!f)return;const im=new Image();im.onload=()=>{const k=Math.min(1,300/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=im.width*k;c.height=im.height*k;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);S.cfg.logo=c.toDataURL("image/jpeg",0.85);putCfg();head();V.cfg()};im.src=URL.createObjectURL(f)}

function np(){return{nome:"",opcao:"",itens:[{fil:filamentoPadraoOrcamentoId(),peso:""}],horas:"",qtd:1,plateUnica:false,coresResumo:"",embalagem:+(S.cfg.embalagemPadrao||0),extras:0,mg:S.cfg.mg,usaTaxas:false,arred:false,arredModo:"ceil1",fotos:[],projeto:null,catDescs:[]}}
function clean(p){return{
  nome:p.nome||"",
  opcao:p.opcao||"",
  itens:p.itens.filter(r=>r.fil&&r.peso>0).map(r=>({fil:r.fil,peso:+r.peso})),
  horas:+p.horas||0,
  qtd:Math.max(1,+p.qtd||1),
  plateUnica:!!p.plateUnica,
  coresResumo:(p.coresResumo||"").trim(),
  embalagem:Math.max(0,+p.embalagem||0),
  extras:+p.extras||0,
  mg:+p.mg||0,
  usaTaxas:!!p.usaTaxas,
  arred:!!p.arred,
  arredModo:p.arredModo||"ceil1",
  fotos:(p.fotos||[]).slice(0,2),
  projeto:p.projeto||null,
  catDescs:normDescs(p.catDescs),
  precoManual:+p.precoManual||0,
  manualModo:p.manualModo||"un"
}}
function calcP(p){
  const q=Math.max(1,+p.qtd||1);
  const mult=p.plateUnica?1:q;
  const mat=p.itens.reduce((a,i)=>a+cpg(F(i.fil))*i.peso,0)*mult;
  const maq=horaCusto()*(+p.horas||0)*mult;
  const emb=Math.max(0,+p.embalagem||0)*q;
  const extras=+p.extras||0;
  const b=calcBloco({
    mat,maq,emb,extras,qtd:q,mg:+p.mg||0,
    usaTaxas:!!p.usaTaxas,
    arred:!!p.arred,
    arredModo:p.arredModo||"ceil1"
  });
  const m=+p.precoManual||0;
  if(m>0){
    b.total=Math.round((p.manualModo==="total"?m:m*q)*100)/100;
    const tx=taxasCfg();
    b.taxasVal=p.usaTaxas?b.total*tx.pctTotal+tx.fixa*q:0;
    b.lucro=b.total-b.custo-b.taxasVal;
  }
  return b;
}
function calc(o){
  const ps=prodsOf(o);
  if(o.modoOpcoes&&ps.length){
    const first=calcP(ps[0]);
    return {...first};
  }
  const r={mat:0,maq:0,outrosProd:0,emb:0,extras:0,custo:0,taxasVal:0,lucro:0,bruto:0,total:0};
  ps.forEach(p=>{const c=calcP(p);for(const k in r)r[k]+=c[k]});
  return r;
}

function aplicarDescontoCatNaQtd(prodIdx){
  const p=PR[prodIdx];
  if(p?.tamPreco){p.precoManual=precoComDesconto(p.tamPreco,p.qtd,p.catDescs).unit;renderProds();return}
  if(!p||!p.catDescs||!p.catDescs.length)return;
  const q=Math.max(1,+p.qtd||1);
  const cl=clean({...p,qtd:q});
  const mult=cl.plateUnica?1:q;
  const baseCusto=((cl.itens.reduce((a,i)=>a+cpg(F(i.fil))*i.peso,0)*mult+horaCusto()*cl.horas*mult)*(1+extrasPctCfg())+cl.embalagem*q+cl.extras)/q;
  if(baseCusto<=0||typeof p.baseUnit!=="number"||p.baseUnit<=0)return;
  const {unit}=precoComDesconto(p.baseUnit,q,p.catDescs);
  let alvoRec=unit;
  if(cl.usaTaxas){
    const tx=taxasCfg();
    alvoRec=unit*Math.max(0.05,1-tx.pctTotal)-tx.fixa;
  }
  p.mg=Math.round((alvoRec/baseCusto-1)*10000)/100;
  const mgInp=$("pmg"+prodIdx);
  if(mgInp)mgInp.value=p.mg;
}

function addProdFotos(prodIdx, ev){
  const files=Array.from(ev.target.files||[]);
  ev.target.value="";
  if(!files.length)return;
  const p=PR[prodIdx];
  p.fotos=p.fotos||[];
  const vagas=2-p.fotos.length;
  if(vagas<=0)return alert("Máximo de 2 imagens por produto (remova uma para adicionar outra).");
  files.slice(0,vagas).forEach(f=>{
    const im=new Image();
    im.onload=()=>{
      const maxSide=720;
      const k=Math.min(1,maxSide/Math.max(im.width,im.height));
      const c=document.createElement("canvas");
      c.width=Math.round(im.width*k);
      c.height=Math.round(im.height*k);
      const x=c.getContext("2d");
      x.fillStyle="#fff";
      x.fillRect(0,0,c.width,c.height);
      x.drawImage(im,0,0,c.width,c.height);
      p.fotos.push(c.toDataURL("image/jpeg",0.78));
      renderProds();pv();
    };
    im.src=URL.createObjectURL(f);
  });
}

function rmProdFoto(prodIdx, fotoIdx){
  PR[prodIdx].fotos=(PR[prodIdx].fotos||[]).filter((_,j)=>j!==fotoIdx);
  renderProds();pv();
}

async function addProdProjeto(prodIdx, ev){
  const f=ev.target.files&&ev.target.files[0];
  ev.target.value="";
  if(!f)return;
  const cleanName=f.name.replace(/[^\w.\-()]+/g,"_");
  const path=`${USER?USER.id:"anon"}/${Date.now()}-${uid()}-${cleanName}`;

  if(sb&&USER){
    const {error}=await sb.storage.from(STORAGE_BUCKET_PROJ).upload(path,f,{upsert:false});
    if(!error){
      PR[prodIdx].projeto={nome:f.name,tamanho:f.size,path,bucket:STORAGE_BUCKET_PROJ};
      renderProds();pv();
      toast("Projeto anexado no bucket privado.");
      return;
    }
  }

  if(f.size<=1500000){
    const r=new FileReader();
    r.onload=()=>{
      PR[prodIdx].projeto={nome:f.name,tamanho:f.size,dataUrl:r.result};
      renderProds();pv();
      toast("Projeto anexado localmente.");
    };
    r.readAsDataURL(f);
  }else{
    alert("Verifique o bucket '"+STORAGE_BUCKET_PROJ+"' no Supabase Storage.");
  }
}

function rmProdProjeto(prodIdx){
  PR[prodIdx].projeto=null;
  renderProds();pv();
}

function renderItensPlateBox(){
  const box=$("plateItensBox");
  if(!box)return;
  if(!CLI.plateGlobal){box.innerHTML="";return;}
  CLI.itensPlate=Array.isArray(CLI.itensPlate)&&CLI.itensPlate.length?CLI.itensPlate:[{nome:"",qtd:1}];
  box.innerHTML=`
    <div class="card-sub" style="margin-top:12px">
      <div class="row" style="margin:0 0 6px;justify-content:space-between">
        <b>Parte 2 · Produtos e quantidades na plate (enviados no WhatsApp)</b>
        <button type="button" class="btn s m" onclick="CLI.itensPlate.push({nome:'',qtd:1});renderItensPlateBox()">+ item da plate</button>
      </div>
      <p class="mu" style="margin:0 0 8px">O cálculo de custo, estoque e valor total usa a Parte 1 (Orçamento Global). Esta lista discrimina o que vai na mensagem do WhatsApp.</p>
      ${CLI.itensPlate.map((it,idx)=>`
        <div class="row" style="margin:6px 0">
          <div style="flex:3;min-width:180px">
            <input placeholder="Ex: Chaveiro Anilha 25kg" value="${esc(it.nome||"")}" oninput="CLI.itensPlate[${idx}].nome=this.value">
          </div>
          <div style="flex:1;min-width:90px">
            <input type="number" min="1" placeholder="Qtd" value="${esc(it.qtd||1)}" oninput="CLI.itensPlate[${idx}].qtd=Math.max(1,+this.value||1);pv()">
          </div>
          ${CLI.itensPlate.length>1?`<button type="button" class="btn d m" onclick="CLI.itensPlate.splice(${idx},1);renderItensPlateBox()">✕</button>`:""}
        </div>
      `).join("")}
    </div>`;
}

function formatarItensPlateWa(o){
  const lista=(o.itensPlate||[]).filter(x=>(x.nome||"").trim());
  if(!o.plateGlobal||!lista.length)return null;
  return lista.map(x=>`- ${Math.max(1,+x.qtd||1)}x *${(x.nome||"").trim()}*`).join("\n");
}

function renderProds(){
  const opMode=!!CLI.modoOpcoes;
  const gMode=!!CLI.plateGlobal;
  const tx=taxasCfg();
  const temTaxaCfg=tx.pctTotal>0||tx.fixa>0;
  $("prods").innerHTML=PR.map((p,i)=>{
    const fotos=p.fotos||[];
    const proj=p.projeto||null;
    const descs=normDescs(p.catDescs);
    const tituloCard=gMode?"Parte 1 · Orçamento global da plate":(opMode?`Opção ${i+1}`:`Produto ${i+1}`);
    const coresAuto=coresDoProduto(p);
    const margReal=markupParaMargemPct(p.mg);
    return `<div class="prod-hero">
      <div class="row" style="margin:0 0 10px;justify-content:space-between"><b>${tituloCard}</b>${!gMode&&PR.length>1?`<button class="btn d m" onclick="PR.splice(${i},1);renderProds();pv()">Remover</button>`:""}</div>

      <div class="prod-destaque-box">
        <div class="grid">
          <div style="flex:2">${S.cat.length?`<label>Do catálogo (opcional)</label><select onchange="usarCat(this.value,${i})"><option value="">— escolher —</option>${catOrdenado().map(c=>c.tamanhos?.length?c.tamanhos.map((t,k)=>`<option value="${c.id}|${k}">${c.codigo?esc(c.codigo)+" · ":""}${esc(c.nome)} · ${esc(t.nome)} (${R(t.preco)})</option>`).join(""):`<option value="${c.id}">${c.codigo?esc(c.codigo)+" · ":""}${esc(c.nome)}</option>`).join("")}</select>`:`<div></div>`}</div>
          <div><label style="color:var(--ac)"><b>${gMode?"Qtd base da plate":"Quantidade p/ cliente"}</b></label><input type="number" min="1" value="${p.qtd}" oninput="PR[${i}].qtd=this.value;aplicarDescontoCatNaQtd(${i});pv()"></div>
        </div>
        ${descs.length?`<div class="row" style="margin-top:6px"><span class="mu">Tabela atacado:</span>${descs.map(d=>`<span class="tag ok">${esc(fmtRegraDesc(d,p.baseUnit||0))}</span>`).join("")}</div>`:""}
        ${opMode?`<div style="margin-top:8px"><label>Título da opção / acabamento</label><input value="${esc(p.opcao||"")}" placeholder="Ex: Completo (com argola e corrente metálica instalada)" oninput="PR[${i}].opcao=this.value"></div>`:""}
        <label style="margin-top:8px">${gMode?"Referência do lote/plate (para controle interno)":(opMode&&i>0?"Descrição do produto (vazio = usa o mesmo da Opção 1)":"Produto / o que o cliente quer")}</label><textarea rows="2" placeholder="Ex: Chaveiro personalizado / Peça em 3D" oninput="PR[${i}].nome=this.value">${esc(p.nome)}</textarea>
      </div>

      <label style="margin-top:8px">Filamentos / cores do projeto <span class="mu">(aparecem nas etapas seguintes)</span></label>
      ${p.itens.map((r,j)=>`<div class="row" style="margin:6px 0"><div style="flex:2;min-width:150px"><select onchange="PR[${i}].itens[${j}].fil=this.value;renderProds();pv()">${fopt(r.fil)}</select></div><div style="flex:1;min-width:110px"><input type="number" placeholder="${p.plateUnica||gMode?"g total na plate":"g por peça"}" value="${r.peso}" oninput="PR[${i}].itens[${j}].peso=+this.value;pv()"></div>${p.itens.length>1?`<button class="btn d m" onclick="PR[${i}].itens.splice(${j},1);renderProds();pv()">✕</button>`:""}</div>`).join("")}
      <div class="row" style="margin-top:4px">
        <button type="button" class="btn s m" onclick="PR[${i}].itens.push({fil:filamentoPadraoOrcamentoId(),peso:''});renderProds()">+ outro filamento/cor</button>
        <div style="flex:1;min-width:180px"><input placeholder="Detalhe opcional de cor (ex: detalhe dourado)" value="${esc(p.coresResumo||"")}" oninput="PR[${i}].coresResumo=this.value;pv()"></div>
      </div>
      ${coresAuto?`<div class="mu" style="margin-top:4px">🎨 Cores identificadas: <b>${esc(coresAuto)}</b></div>`:""}

      <label class="chk" style="margin:10px 0 4px"><input type="checkbox" ${p.plateUnica||gMode?"checked":""} onchange="PR[${i}].plateUnica=this.checked;renderProds();pv()"> Tempo e gramas informados já são do lote/plate inteira (não multiplicar por quantidade)</label>

      <div class="grid" style="margin-top:10px">
        <div><label>${p.plateUnica||gMode?"Horas da plate inteira":"Horas por peça"}</label><input type="number" step="0.1" value="${p.horas}" oninput="PR[${i}].horas=this.value;pv()"></div>
        <div><label>Embalagem (R$/un)</label><input type="number" step="0.01" min="0" value="${p.embalagem??0}" oninput="PR[${i}].embalagem=this.value;pv()"></div>
        <div><label>Extras do lote (R$)</label><input type="number" step="0.01" value="${p.extras}" oninput="PR[${i}].extras=this.value;pv()"></div>
        <div><label>Markup sobre o custo (%) <span id="pmgMarg${i}">· marg. ~${margReal}%</span></label><input id="pmg${i}" type="number" step="0.1" value="${p.mg}" oninput="PR[${i}].mg=this.value;if($('pmgMarg${i}'))$('pmgMarg${i}').textContent='· marg. ~'+markupParaMargemPct(this.value)+'%';pv()"></div>
      </div>

      <div class="row" style="margin-top:10px">
        <label class="chk" style="margin:0"><input type="checkbox" ${p.usaTaxas?"checked":""} onchange="PR[${i}].usaTaxas=this.checked;pv()"> Embutir taxas de marketplace/imposto/anúncios ${temTaxaCfg?`(${Math.round(tx.pctTotal*1000)/10}% + ${R(tx.fixa)}/un)`:``}</label>
      </div>

      <div class="row" style="margin-top:8px">
        <label class="chk" style="margin:0"><input type="checkbox" ${p.arred?"checked":""} onchange="PR[${i}].arred=this.checked;pv()"> Arredondar preço</label>
        <select style="max-width:220px" onchange="PR[${i}].arredModo=this.value;pv()">
          <option value="ceil1"${(p.arredModo||"ceil1")==="ceil1"?" selected":""}>Para cima (R$ 1,00)</option>
          <option value="round1"${p.arredModo==="round1"?" selected":""}>Mais próximo (R$ 1,00)</option>
          <option value="ceil05"${p.arredModo==="ceil05"?" selected":""}>Para cima (R$ 0,50)</option>
        </select>
      </div>

      <div class="grid" style="margin-top:10px">
        <div>
          <label>Imagens da mesa de corte (até 2)</label>
          <input type="file" accept="image/*" multiple ${fotos.length>=2?"disabled":""} onchange="addProdFotos(${i},event)">
          ${fotos.length?`<div class="thumbs">${fotos.map((src,fi)=>`<div class="thumb-box"><img src="${esc(src)}" alt="" onclick="verImagem(this.src,'Mesa de corte · ${jsEsc(p.nome||tituloCard)}')"><button type="button" class="thumb-rm" onclick="rmProdFoto(${i},${fi})">✕</button></div>`).join("")}</div>`:`<div class="mu" style="margin-top:4px">Nenhuma imagem anexada.</div>`}
        </div>
        <div>
          <label>Projeto pronto (.3mf, .stl, .zip…)</label>
          <input type="file" accept=".3mf,.stl,.obj,.step,.stp,.zip,.rar,.7z" onchange="addProdProjeto(${i},event)">
          ${proj?`<div class="proj-chip"><span>📄 <b>${esc(proj.nome)}</b>${proj.tamanho?` <span class="mu">(${fmtBytes(proj.tamanho)})</span>`:""}</span><button type="button" class="btn d m" onclick="rmProdProjeto(${i})">✕</button></div>`:`<div class="mu" style="margin-top:4px">Nenhum arquivo de projeto anexado.</div>`}
        </div>
      </div>

      <div class="prod-destaque-box" style="margin:12px 0 0"><div class="grid">
        <div><label>💲 Preço manual (R$) · vazio = calculado</label><input type="number" step="0.01" min="0" value="${p.precoManual||""}" oninput="PR[${i}].precoManual=this.value;pv()"></div>
        <div><label>O valor digitado é</label><select onchange="PR[${i}].manualModo=this.value;pv()"><option value="un">por unidade</option><option value="total"${p.manualModo==="total"?" selected":""}>total deste produto</option></select></div>
      </div></div>
      <div class="mu" style="margin-top:10px">Subtotal: <b id="sub${i}"></b></div>
    </div>`;
  }).join("");
  renderItensPlateBox();
}

function pv(){
  if(!$("pv"))return;
  const opMode=!!CLI.modoOpcoes;
  const freteVal=Math.max(0,+CLI.frete||0);
  if(opMode){
    const linhas=PR.map((p,i)=>{
      const cl=clean(p);
      const c=calcP(cl);
      const e=$("sub"+i);
      const ativa=p.catDescs&&p.catDescs.length?precoComDesconto(p.baseUnit||0,cl.qtd,p.catDescs).regra:null;
      const badgeDesc=ativa?` · desc. ≥${ativa.min}un aplicado`:"";
      if(e)e.textContent=`${R(c.total)} (${R(c.total/Math.max(1,cl.qtd))}/un${badgeDesc})`;
      const rotulo=cl.opcao||`Opção ${i+1}`;
      return `<div><span><b>Opção ${i+1}:</b> ${esc(rotulo)} (${cl.qtd} un · ${R(c.total/Math.max(1,cl.qtd))}/un)</span><b>${R(c.total+freteVal)}</b></div>`;
    }).join("");
    $("pv").innerHTML=`${linhas}${freteVal>0?`<div><span>Frete/entrega</span><b>${R(freteVal)}</b></div>`:""}<div class="mu" style="margin-top:6px">No modo de opções, o cliente escolhe uma das alternativas acima.</div>`;
    return;
  }
  const t={mat:0,maq:0,outrosProd:0,emb:0,extras:0,custo:0,taxasVal:0,lucro:0,bruto:0,total:0};
  PR.forEach((p,i)=>{
    const cl=clean(p);
    const c=calcP(cl);
    for(const k in t)t[k]+=c[k];
    const e=$("sub"+i);
    const ativa=p.catDescs&&p.catDescs.length?precoComDesconto(p.baseUnit||0,cl.qtd,p.catDescs).regra:null;
    const badgeDesc=ativa?` · desc. ≥${ativa.min}un aplicado`:"";
    if(e)e.textContent=`${R(c.total)} (${cl.qtd} un · ${R(c.total/Math.max(1,cl.qtd))}/un${badgeDesc})`;
  });
  const qtdDisc=CLI.plateGlobal?(CLI.itensPlate||[]).reduce((a,x)=>a+Math.max(1,+x.qtd||1),0):0;
  $("pv").innerHTML=`
    <div><span>Material</span><span>${R(t.mat)}</span></div>
    <div><span>Energia + máquina</span><span>${R(t.maq)}</span></div>
    ${t.outrosProd>0?`<div><span>Falhas + desperdício + operacional</span><span>${R(t.outrosProd)}</span></div>`:""}
    ${t.emb>0?`<div><span>Embalagem</span><span>${R(t.emb)}</span></div>`:""}
    <div><span>Custo total de produção</span><span>${R(t.custo)}</span></div>
    ${t.taxasVal>0?`<div><span>Taxas marketplace + imposto + anúncios</span><span>${R(t.taxasVal)}</span></div>`:""}
    ${freteVal>0?`<div><span>Frete/entrega</span><span>${R(freteVal)}</span></div>`:""}
    ${CLI.plateGlobal&&qtdDisc>0?`<div><span>Peças discriminadas p/ WhatsApp</span><b>${qtdDisc} un</b></div>`:""}
    <div><span>Lucro líquido estimado</span><b style="color:var(--ok)">${R(t.lucro)}</b></div>
    <div class="tot"><span>Total (${CLI.plateGlobal?"Plate global":PR.length+(PR.length>1?" produtos":" produto")})</span><span>${R(t.total+freteVal)}</span></div>`;
}

function preencherDadosClientePorNome(nomeDigitado){
  CLI.c=nomeDigitado;
  const limpo=(nomeDigitado||"").trim().toLowerCase();
  if(!limpo)return;
  const achado=S.cli.find(x=>(x.nome||"").trim().toLowerCase()===limpo);
  if(achado){
    if(achado.tel){
      CLI.t=achado.tel;
      if($("ot"))$("ot").value=achado.tel;
    }
    if(achado.empresa){
      CLI.emp=achado.empresa;
      if($("oemp"))$("oemp").value=achado.empresa;
    }
  }
}

function toggleModoOpcoes(checked){
  CLI.modoOpcoes=checked;
  if(checked){
    CLI.plateGlobal=false;
    if(PR.length===1){
      if(!PR[0].opcao)PR[0].opcao="Completo (com argola e corrente metálica instalada)";
      const base=PR[0];
      PR.push({
        nome:base.nome,
        opcao:"Somente a peça em 3D (sem argola/corrente)",
        itens:base.itens.map(r=>({...r})),
        horas:base.horas,
        qtd:base.qtd,
        plateUnica:!!base.plateUnica,
        coresResumo:base.coresResumo||"",
        embalagem:base.embalagem??0,
        extras:0,
        mg:base.mg,
        usaTaxas:!!base.usaTaxas,
        arred:!!base.arred,
        arredModo:base.arredModo||"ceil1",
        fotos:[],
        projeto:null,
        catDescs:[]
      });
    }
  }
  renderProds();
  pv();
}

function togglePlateGlobal(checked){
  CLI.plateGlobal=checked;
  if(checked){
    CLI.modoOpcoes=false;
    PR=[clean({...PR[0]||np(),plateUnica:true})];
    if(!Array.isArray(CLI.itensPlate)||!CLI.itensPlate.length){
      CLI.itensPlate=[{nome:"",qtd:1}];
    }
  }
  V.orc();
}

function abrirOrcProdutosClienteModal(){
  const bg=document.createElement("div");
  bg.className="modal-bg";
  bg.innerHTML=`<div class="card" style="max-width:440px;width:100%;margin:0">
    <h2>Orçamento produtos cliente</h2>
    <p class="mu">Digite apenas nomes e quantidades (um por linha, ex.: <code>15x Chaveiro Anilha</code> ou <code>Chaveiro Anilha - 15</code>) para enviar rápido no WhatsApp.</p>
    <div style="margin-bottom:8px"><label>Cliente (opcional)</label><input id="opcCli" value="${esc(CLI.c)}" placeholder="Ex: João"></div>
    <div style="margin-bottom:8px"><label>WhatsApp (opcional)</label><input id="opcTel" value="${esc(CLI.t)}" placeholder="Ex: 84999999999"></div>
    <div style="margin-bottom:10px"><label>Itens e quantidades</label><textarea id="opcLista" rows="6" placeholder="10x Chaveiro Anilha 25kg&#10;5x Suporte de controle"></textarea></div>
    <div class="row">
      <button class="btn w" id="opcSend">Enviar no WhatsApp</button>
      <button class="btn s" id="opcFill">Preencher no orçamento</button>
      <button class="btn s" id="opcClose">Fechar</button>
    </div>
  </div>`;
  document.body.appendChild(bg);
  function parseLinhas(){
    return (bg.querySelector("#opcLista").value||"").split(/\r?\n/).map(l=>l.trim()).filter(Boolean).map(l=>{
      const m1=l.match(/^(\d+)\s*[xX*]\s*(.+)$/);
      if(m1)return {qtd:Math.max(1,+m1[1]),nome:m1[2].trim()};
      const m2=l.match(/^(.+?)\s*[-–:]\s*(\d+)\s*(?:un|und|pc|peças?)?$/i);
      if(m2)return {qtd:Math.max(1,+m2[2]),nome:m2[1].trim()};
      return {qtd:1,nome:l};
    });
  }
  bg.querySelector("#opcSend").onclick=()=>{
    const itens=parseLinhas();
    if(!itens.length)return alert("Informe ao menos um item.");
    const cNome=(bg.querySelector("#opcCli").value||"").trim();
    const cTel=(bg.querySelector("#opcTel").value||"").trim();
    const saud=cNome?`Olá, *${cNome}*! Tudo bem? 👋`:`Olá! Tudo bem? 👋`;
    const linhas=itens.map(i=>`- ${i.qtd}x *${i.nome}*`).join("\n");
    wa(cTel,`${saud}\n\nSegue o levantamento dos itens solicitados da *${nm()}*:\n\n${linhas}\n\nJá estou preparando os valores e prazos para você! 🚀${assinaturaWa()}`);
  };
  bg.querySelector("#opcFill").onclick=()=>{
    const itens=parseLinhas();
    if(!itens.length)return alert("Informe ao menos um item.");
    CLI.c=(bg.querySelector("#opcCli").value||"").trim();
    CLI.t=(bg.querySelector("#opcTel").value||"").trim();
    PR=itens.map(i=>({...np(),nome:i.nome,qtd:i.qtd}));
    bg.remove();
    ORC_UI.sub="form";
    V.orc();
  };
  bg.querySelector("#opcClose").onclick=()=>bg.remove();
  bg.onclick=ev=>{if(ev.target===bg)bg.remove()};
}

function renderListaOrcamentosCard(){
  const validadePadrao=Math.max(1,+S.cfg.validadeDias||7);
  let lista=S.orc.slice().filter(o=>{
    if(ORC_UI.filtroSt==="all")return true;
    if(ORC_UI.filtroSt==="expirado")return orcExpirado(o);
    return (o.st||"pendente")===ORC_UI.filtroSt;
  });
  if(ORC_UI.sort==="valor_desc"){
    lista.sort((a,b)=>((+b.total||0)+(+b.frete||0))-((+a.total||0)+(+a.frete||0)));
  }else if(ORC_UI.sort==="cliente"){
    lista.sort((a,b)=>(a.cli||"").localeCompare(b.cli||"","pt-BR"));
  }else{
    lista.sort((a,b)=>b.id.localeCompare(a.id));
  }

  return `<div class="card">
    <div class="row" style="margin:0 0 10px;justify-content:space-between">
      <div class="row" style="margin:0">
        ${[["all","Todos"],["pendente","Pendentes"],["aprovado","Aprovados"],["recusado","Recusados"],["expirado","Expirados"]].map(f=>`<button class="chip ${ORC_UI.filtroSt===f[0]?"on":""}" onclick="ORC_UI.filtroSt='${f[0]}';V.orc()">${f[1]}</button>`).join("")}
      </div>
      <select style="width:auto;min-width:170px" onchange="ORC_UI.sort=this.value;V.orc()">
        <option value="recentes"${ORC_UI.sort==="recentes"?" selected":""}>Ordenar: Mais recentes</option>
        <option value="valor_desc"${ORC_UI.sort==="valor_desc"?" selected":""}>Ordenar: Maior valor</option>
        <option value="cliente"${ORC_UI.sort==="cliente"?" selected":""}>Ordenar: Cliente (A–Z)</option>
      </select>
    </div>
    <h2>Orçamentos (${lista.length})</h2>
    ${lista.map(o=>{
      const coresGerais=[...new Set(prodsOf(o).map(p=>coresDoProduto(p)).filter(Boolean))].join(" | ");
      const sv=statusVisualOrc(o);
      const vDias=Math.max(1,+o.validadeDias||validadePadrao);
      const listaPlate=(o.itensPlate||[]).filter(x=>(x.nome||"").trim());
      return `<div class="item">
      <b>${o.num?"#"+o.num+" · ":""}${esc(o.cli)}</b>${o.empresa?` <span class="mu">(${esc(o.empresa)})</span>`:""} <span class="tag ${sv.cls}">${sv.label}</span> <span class="tag">Val. ${vDias}d</span>${o.plateGlobal?` <span class="tag wn">Plate global</span>`:""}${o.modoOpcoes?` <span class="tag wn">Com opções</span>`:""}
      <div class="mu">${fd(o.data)}${(+o.frete||0)>0?` · Frete ${R(o.frete)}`:""}${horasDoOrc(o)>0?` · ~${horasDoOrc(o).toFixed(1)}h impressão`:""}</div>
      ${coresGerais?`<div class="mu" style="margin-top:3px">🎨 <b>Cores:</b> ${esc(coresGerais)}</div>`:""}
      ${o.plateGlobal&&listaPlate.length?`<div class="mu" style="margin-top:3px">📦 <b>Discriminação p/ WhatsApp:</b> ${listaPlate.map(x=>`${Math.max(1,+x.qtd||1)}x ${esc(x.nome)}`).join(" · ")}</div>`:""}
      ${prodsOf(o).map((p,pi)=>{
        const fotos=p.fotos||[];
        const proj=p.projeto||null;
        const projJson=proj?encodeURIComponent(JSON.stringify(proj)):"";
        const sub=calcP(p);
        return `<div style="margin:6px 0">
          <div class="mu">${o.modoOpcoes?`<b>Opção ${pi+1}:</b> ${esc(p.opcao||p.nome)} · <b>${p.qtd} un</b> · <b>${R(sub.total)}</b> (${R(sub.total/Math.max(1,p.qtd))}/un)`:`• <b>${esc(p.nome)}</b> ×${p.qtd}${p.plateUnica||o.plateGlobal?` <span class="tag">Plate/lote</span>`:""}`} ${p.itens.length?" · "+p.itens.map(i=>esc(fnome(F(i.fil)))+" "+i.peso+"g").join(" + "):""}${p.horas?` · ${p.horas}h${p.plateUnica||o.plateGlobal?"/plate":"/un"}`:""}${+p.embalagem>0?` · emb. ${R(p.embalagem)}/un`:""}</div>
          ${fotos.length?`<div class="thumbs">${fotos.map(src=>`<div class="thumb-box"><img src="${esc(src)}" alt="" onclick="verImagem(this.src,'${jsEsc(p.nome||"Produto")}')"></div>`).join("")}</div>`:""}
          ${proj?`<div class="row" style="margin-top:6px"><button type="button" class="btn s m" onclick="baixarProjeto(JSON.parse(decodeURIComponent('${projJson}')))">⬇ Projeto: ${esc(proj.nome)}</button></div>`:""}
        </div>`;
      }).join("")}
      <div class="tot" style="font-size:17px;margin-top:6px">${pronto(o)?(o.modoOpcoes?`${prodsOf(o).length} opções a partir de ${R(Math.min(...prodsOf(o).map(p=>calcP(p).total))+(+o.frete||0))}`:R((+o.total||0)+(+o.frete||0))):'<span class="tag wn">A calcular · clique em Editar</span>'}</div>
      <div class="row"><button class="btn w m" onclick="sendOrc('${jsEsc(o.id)}')">WhatsApp</button><button class="btn s m" onclick="pdf('${jsEsc(o.id)}')">PDF</button>${o.st==="aprovado"?`<button type="button" class="btn s m" onclick="abrirExtrato58('${jsEsc(o.id)}')">🧾 Extrato 58mm</button>`:""}${o.st!=="aprovado"?`<button class="btn s m" onclick="editOrc('${jsEsc(o.id)}')">Editar</button>`:""}${o.st==="pendente"?`<button class="btn m" onclick="abrirAprovacao('${jsEsc(o.id)}')">Aprovar pedido</button><button class="btn s m" onclick="st('${jsEsc(o.id)}','recusado')">Recusar</button>`:""}<button class="btn d m" onclick="del('orc','${jsEsc(o.id)}')">Excluir</button></div>
    </div>`;
    }).join("")||'<span class="mu">Sem orçamentos neste filtro.</span>'}
  </div>`;
}

V.orc=()=>{
  ensureFilamentoOrcamentos();
  const sub=ORC_UI.sub||"form";
  $("v").innerHTML=`
    <div class="row" style="margin:0 0 12px">
      <button class="chip ${sub==="form"?"on":""}" onclick="ORC_UI.sub='form';V.orc()">Criar / Editar orçamento</button>
      <button class="chip ${sub==="lista"?"on":""}" onclick="ORC_UI.sub='lista';V.orc()">Lista de orçamentos (${S.orc.length})</button>
      <button class="chip ${sub==="plate"?"on":""}" onclick="ORC_UI.sub='plate';CLI.plateGlobal=true;CLI.modoOpcoes=false;V.orc()">Plate global / Opções</button>
    </div>

    ${sub==="lista"?renderListaOrcamentosCard():`
      <div class="card"><h2 id="oh2">${editId?"Editando orçamento":"Novo orçamento"}</h2>
      ${CLI.solId?`<div class="card-sub" style="margin:0 0 10px"><span class="tag wn">Vinculado a solicitação</span> <span class="mu">Ao salvar, a solicitação será marcada como "No orçamento".</span></div>`:""}
      <div class="grid">
        <div><label>Cliente</label><input id="oc" list="cl" oninput="preencherDadosClientePorNome(this.value)" onchange="preencherDadosClientePorNome(this.value)"><datalist id="cl">${S.cli.map(c=>`<option value="${esc(c.nome)}">`).join("")}</datalist></div>
        <div><label>Empresa / Projeto (opcional)</label><input id="oemp" placeholder="Ex: Academia Espaço Fitness" oninput="CLI.emp=this.value"></div>
        <div><label>WhatsApp (DDD+número)</label><input id="ot" inputmode="tel" oninput="CLI.t=this.value"></div>
        <div><label>Frete / entrega (R$)</label><input id="ofrete" type="number" step="0.01" min="0" value="${esc(CLI.frete||0)}" oninput="CLI.frete=+this.value||0;pv()"></div>
      </div>

      ${sub==="plate"?`
        <label class="chk"><input type="checkbox" id="oplateGlobal" ${CLI.plateGlobal?"checked":""} onchange="togglePlateGlobal(this.checked)"> Orçamento global de plate (calcula tudo junto no sistema e permite discriminar produtos/quantidades p/ WhatsApp)</label>
        ${!CLI.plateGlobal?`<label class="chk"><input type="checkbox" id="omodo" ${CLI.modoOpcoes?"checked":""} onchange="toggleModoOpcoes(this.checked)"> Este orçamento apresenta opções de acabamento para o cliente escolher (Opção 1, Opção 2…)</label>`:""}
      `:`
        <div class="row" style="margin-top:8px">
          <button type="button" class="btn s m" onclick="togglePlateGlobal(!CLI.plateGlobal)">${CLI.plateGlobal?"Desativar plate global":"Ativar plate global"}</button>
          <button type="button" class="btn s m" onclick="toggleModoOpcoes(!CLI.modoOpcoes)">${CLI.modoOpcoes?"Desativar modo opções":"Modo opções (1 / 2)"}</button>
        </div>
      `}

      <div id="prods"></div>
      <div id="plateItensBox"></div>
      <div class="row">
        ${!CLI.plateGlobal?`<button class="btn s m" onclick="PR.push(np());renderProds();pv()">${CLI.modoOpcoes?"+ Adicionar opção":"+ Adicionar produto"}</button>`:""}
        <button type="button" class="btn s m" onclick="abrirOrcProdutosClienteModal()">📋 Orçamento produtos cliente</button>
      </div>
      <div class="sum" id="pv"></div>
      <div class="row"><button class="btn" onclick="saveOrc(0)">${editId?"Salvar alterações":"Salvar"}</button><button class="btn w" onclick="saveOrc(1)">Salvar e enviar no WhatsApp</button>${editId||CLI.solId?`<button class="btn s" onclick="editId=null;CLI.solId=null;PR=[np()];V.orc()">Cancelar</button>`:""}</div></div>
      ${sub==="plate"?renderListaOrcamentosCard():""}
    `}
  `;
  if($("oc"))$("oc").value=CLI.c;
  if($("oemp"))$("oemp").value=CLI.emp;
  if($("ot"))$("ot").value=CLI.t;
  if(editId&&$("oh2"))$("oh2").textContent="Editando orçamento #"+((S.orc.find(x=>x.id===editId)||{}).num||"");
  if($("prods")){renderProds();pv();}
};

function saveOrc(send){
  if(!g("oc"))return alert("Informe o nome do cliente.");
  const gMode=!!CLI.plateGlobal;
  const ps=(gMode?[PR[0]||np()]:PR).map(clean);
  const baseNome=(ps[0]&&ps[0].nome)||(gMode?"Lote / Plate 3D":"Peça impressa em 3D");
  ps.forEach((p,i)=>{
    if(gMode)p.plateUnica=true;
    if(!p.nome)p.nome=CLI.modoOpcoes?baseNome:(ps.length>1?"Produto "+(i+1):baseNome);
    if(CLI.modoOpcoes&&!p.opcao)p.opcao=`Opção ${i+1}`;
  });
  const itensPlateLimpos=gMode?(CLI.itensPlate||[]).map(x=>({nome:(x.nome||"").trim(),qtd:Math.max(1,+x.qtd||1)})).filter(x=>x.nome):[];
  const oData={
    prods:ps,
    modoOpcoes:!gMode&&!!CLI.modoOpcoes
  };
  const c=calc(oData);
  const old=editId&&S.orc.find(x=>x.id===editId);
  const qtdPlateDisc=itensPlateLimpos.reduce((a,x)=>a+x.qtd,0);
  const itemResumo=gMode
    ?(itensPlateLimpos.length?itensPlateLimpos.map(x=>`${x.qtd}x ${x.nome}`).join(" + "):baseNome)
    :(CLI.modoOpcoes?`${baseNome} (${ps.length} opções)`:ps.map(p=>p.qtd>1?`${p.nome} (${p.qtd}un)`:p.nome).join(" + "));
  const qtdResumo=gMode
    ?(qtdPlateDisc>0?qtdPlateDisc:(ps[0]?.qtd||1))
    :(CLI.modoOpcoes?(ps[0]?.qtd||1):ps.reduce((a,p)=>a+p.qtd,0));
  const coresResumo=[...new Set(ps.map(p=>coresDoProduto(p)).filter(Boolean))].join(" | ");
  const freteVal=Math.max(0,+CLI.frete||0);
  const o={
    ...(old||{}),
    id:old?old.id:uid(),
    num:old?old.num:novoNum(),
    data:old?old.data:hoje(),
    validadeDias:old&&old.validadeDias?old.validadeDias:Math.max(1,+S.cfg.validadeDias||7),
    cli:g("oc").trim(),
    empresa:(g("oemp")||"").trim(),
    tel:g("ot").trim(),
    frete:freteVal,
    modoOpcoes:!gMode&&!!CLI.modoOpcoes,
    plateGlobal:gMode,
    itensPlate:itensPlateLimpos,
    prods:ps,
    item:itemResumo,
    qtd:qtdResumo,
    coresResumo,
    custo:c.custo+c.taxasVal,
    total:c.total,
    st:old&&old.st==="aprovado"?"aprovado":"pendente"
  };
  ["itens","horas","extras","mg","fil","peso"].forEach(k=>delete o[k]);
  let cl=S.cli.find(x=>x.nome.toLowerCase()===o.cli.toLowerCase());
  if(!cl){put("cli",{id:uid(),nome:o.cli,tel:o.tel,empresa:o.empresa})}
  else{
    let alt=false;
    if(o.tel&&cl.tel!==o.tel){cl.tel=o.tel;alt=true}
    if(o.empresa&&cl.empresa!==o.empresa){cl.empresa=o.empresa;alt=true}
    if(alt)put("cli",cl);
  }
  put("orc",o);
  if(CLI.solId){
    const solObj=S.sol.find(x=>x.id===CLI.solId);
    if(solObj){solObj.st="orcado";put("sol",solObj)}
  }
  if(send){
    if(pronto(o))wa(o.tel,msgOrc(o));
    else alert("Orçamento salvo, mas ainda sem valor. Informe filamento e horas (em Editar) para calcular e enviar.");
  }
  PR=[np()];editId=null;CLI={c:"",t:"",emp:"",frete:0,modoOpcoes:false,plateGlobal:false,itensPlate:[],solId:null};ORC_UI.sub="lista";nav();V.orc();
}

function editOrc(i){
  const o=S.orc.find(x=>x.id===i);
  editId=i;
  ORC_UI.sub="form";
  CLI={
    c:o.cli,t:o.tel||"",emp:o.empresa||"",frete:+o.frete||0,
    modoOpcoes:!!o.modoOpcoes,plateGlobal:!!o.plateGlobal,
    itensPlate:Array.isArray(o.itensPlate)?o.itensPlate.map(x=>({...x})):[],
    solId:null
  };
  PR=prodsOf(o).map(p=>({
    nome:p.nome,
    opcao:p.opcao||"",
    itens:p.itens.length?p.itens.map(r=>({fil:r.fil,peso:r.peso})):[{fil:filamentoPadraoOrcamentoId(),peso:""}],
    horas:p.horas||"",
    qtd:p.qtd,
    plateUnica:!!p.plateUnica||!!o.plateGlobal,
    coresResumo:p.coresResumo||"",
    embalagem:p.embalagem??0,
    extras:p.extras,
    mg:p.mg,
    usaTaxas:!!p.usaTaxas,
    arred:!!p.arred,
    arredModo:p.arredModo||"ceil1",
    fotos:(p.fotos||[]).slice(0,2),
    projeto:p.projeto||null,
    catDescs:normDescs(p.catDescs),
    precoManual:p.precoManual||"",manualModo:p.manualModo||"un"
  }));
  V.orc();scrollTo(0,0);
}

function novoNum(){const d=new Date(),p=n=>String(n).padStart(2,"0"),b=p(d.getFullYear()%100)+p(d.getMonth()+1)+p(d.getDate());return b+p(Math.max(0,...[...S.orc,...S.ven].map(x=>{const s=String(x.num||"").replace("-","");return s.length===8&&s.startsWith(b)?+s.slice(6):0}))+1)}
function usarCat(i,x){
  const [cid,tk]=String(i).split("|");
  const c=S.cat.find(y=>y.id===cid);
  if(!c)return;
  const k=cc(c);
  const baseUnit=pc(c);
  const qtdAtual=Math.max(c.minQtd||1,+(PR[x]&&PR[x].qtd)||1);
  const descs=normDescs(c.descontos);
  const {unit}=precoComDesconto(baseUnit,qtdAtual,descs);
  let alvoRec=unit;
  if(c.usaTaxas){
    const tx=taxasCfg();
    alvoRec=unit*Math.max(0.05,1-tx.pctTotal)-tx.fixa;
  }
  const fotosArr=Array.isArray(c.fotos)&&c.fotos.length?c.fotos:(c.foto?[c.foto]:[]);
  const itensCat=c.itens.length?c.itens.map(r=>({fil:r.fil,peso:r.peso})):[{fil:filamentoPadraoOrcamentoId(),peso:""}];
  PR[x]={
    nome:c.nome+(c.desc?" — "+c.desc:""),
    opcao:PR[x]?.opcao||"",
    itens:itensCat,
    horas:c.horas||"",
    qtd:qtdAtual,
    plateUnica:!!(PR[x]&&PR[x].plateUnica)||!!CLI.plateGlobal,
    coresResumo:(PR[x]&&PR[x].coresResumo)||"",
    embalagem:+(c.embalagem??S.cfg.embalagemPadrao??0),
    extras:(c.extras||0)*qtdAtual,
    mg:k>0?Math.round((alvoRec/k-1)*10000)/100:S.cfg.mg,
    usaTaxas:!!c.usaTaxas,
    arred:!!c.arred,
    arredModo:c.arredModo||"ceil1",
    fotos:fotosArr.length?fotosArr.slice(0,2):(PR[x]&&PR[x].fotos)||[],
    projeto:(PR[x]&&PR[x].projeto)||null,
    catDescs:descs,
    baseUnit
  };
  const t=c.tamanhos?.[+tk||0];
  if(t){const p=PR[x];p.nome=`${c.nome} (${t.nome})`;p.tamPreco=t.preco;p.precoManual=precoComDesconto(t.preco,qtdAtual,descs).unit;p.manualModo="un";if(t.horas)p.horas=t.horas;if(t.itens?.length)p.itens=t.itens.map(r=>({...r}));else if(t.peso)p.itens=[{fil:p.itens[0].fil,peso:t.peso}]}
  renderProds();pv();
}
function catParaOrc(i){ORC_UI.sub="form";go("orc");usarCat(i,0);scrollTo(0,0)}

function verificarEstoqueInsuficiente(chosen){
  const mapa=new Map();
  chosen.forEach(p=>{
    const mult=p.plateUnica?1:Math.max(1,+p.qtd||1);
    (p.itens||[]).forEach(it=>{
      if(!it.fil)return;
      const f=F(it.fil);
      if(f&&f.isOrcamentos)return;
      mapa.set(it.fil,(mapa.get(it.fil)||0)+(+it.peso||0)*mult);
    });
  });
  const faltas=[];
  mapa.forEach((nec,filId)=>{
    const f=F(filId);
    const disp=f?Math.max(0,(+f.rest||0)-reservado(filId)):0;
    if(disp<nec){
      faltas.push({nome:fnome(f),disp:Math.round(disp),nec:Math.round(nec)});
    }
  });
  return faltas;
}

function abrirAprovacao(i){
  const o=S.orc.find(x=>x.id===i);
  if(!pronto(o))return alert("Esse orçamento ainda não tem filamento e valor em todos os produtos. Clique em Editar para completar.");
  const ps=prodsOf(o);
  const temOpcoes=!!o.modoOpcoes&&ps.length>1;
  const imps=getImpressoras().filter(x=>x.ativa);
  const listaImp=imps.length?imps:getImpressoras();

  const bg=document.createElement("div");
  bg.className="modal-bg";
  bg.innerHTML=`<div class="card" style="max-width:460px;width:100%;margin:0">
    <h2>Aprovar pedido #${esc(o.num||"")}</h2>
    <p class="mu">Cliente: <b>${esc(o.cli)}</b>${o.empresa?` (${esc(o.empresa)})`:""}</p>
    ${temOpcoes?`<div class="card-sub" style="margin:8px 0">
      <label style="margin-bottom:6px">Qual opção o cliente escolheu?</label>
      ${ps.map((p,idx)=>{
        const c=calcP(p);
        return `<label class="chk" style="margin:6px 0"><input type="radio" name="apOpt" value="${idx}" ${idx===0?"checked":""} onchange="updApBox()"> <span><b>Opção ${idx+1}:</b> ${esc(p.opcao||p.nome)} — <b>${R(c.total)}</b></span></label>`;
      }).join("")}
    </div>`:`<p class="mu">${esc(o.item)}</p>`}
    <div style="margin-bottom:8px">
      <label>Impressora de destino</label>
      <select id="apImp" onchange="updApBox()">
        ${listaImp.map(im=>`<option value="${esc(im.id)}">${esc(im.nome)} (${im.horasDia}h/dia)</option>`).join("")}
      </select>
    </div>
    <label class="chk"><input type="checkbox" id="apUsePrazo" checked onchange="updApBox()"> Calcular prazo automático pela impressão e fila</label>
    <div id="apBox" class="sum"></div>
    <div class="row">
      <button class="btn" id="apConfirm">Confirmar e criar pedido</button>
      <button class="btn s" id="apCancel">Cancelar</button>
    </div>
  </div>`;
  document.body.appendChild(bg);

  function selectedProds(){
    if(!temOpcoes)return ps;
    const rad=bg.querySelector('input[name="apOpt"]:checked');
    const idx=rad?+rad.value:0;
    return [ps[idx]||ps[0]];
  }

  function horasSel(){
    return selectedProds().reduce((acc,p)=>acc+horasProduto(p),0);
  }

  function impSelecionada(){
    const selId=$("apImp")?$("apImp").value:listaImp[0]?.id;
    return getImpressora(selId);
  }

  window.updApBox=()=>{
    const on=$("apUsePrazo").checked;
    const imp=impSelecionada();
    if(!on){
      const prevAtual=$("apDataManual")?$("apDataManual").value:somarDias(hoje(),3,S.cfg.pularDom!==false);
      $("apBox").innerHTML=`
        <div style="display:block">
          <label>Data prevista de entrega (Prazo manual)</label>
          <input id="apDataManual" type="date" value="${esc(prevAtual)}">
          <span class="mu" style="display:block;margin-top:6px">Ficará marcado no pedido como <b>(Prazo manual)</b>.</span>
        </div>`;
      return;
    }
    const hPed=horasSel();
    const curHorasExtra=$("apHorasExtra")?$("apHorasExtra").value:(hPed>0?hPed:1);
    const curHorasDia=$("apHorasDia")?$("apHorasDia").value:(imp?imp.horasDia:horasDiaCfg());
    const curMargemProj=$("apMargemProj")?$("apMargemProj").value:(imp?imp.margemProjeto:margemProjCfg());
    const sim=simularPrazo(hPed>0?hPed:+curHorasExtra,+curHorasDia,S.cfg.pularDom!==false,+curMargemProj,imp?.id);
    $("apBox").innerHTML=`
      ${hPed<=0?`<div style="margin-bottom:8px;display:block"><label>Tempo de impressão deste pedido (h total)</label><input id="apHorasExtra" type="number" step="0.5" min="0.1" value="${esc(curHorasExtra)}" oninput="updApBox()"></div>`:""}
      <div class="grid" style="margin-bottom:8px">
        <div><label>Horas por dia (${esc(imp?.nome||"")})</label><input id="apHorasDia" type="number" step="0.5" min="1" value="${esc(curHorasDia)}" oninput="updApBox()"></div>
        <div><label>Margem entre projetos (h)</label><input id="apMargemProj" type="number" step="0.5" min="0" value="${esc(curMargemProj)}" oninput="updApBox()"></div>
      </div>
      <div><span>Fila à frente nesta máquina:</span><b>${sim.hFila.toFixed(1)}h</b></div>
      <div><span>Impressão deste pedido:</span><b>${sim.hPedido.toFixed(1)}h</b></div>
      <div><span>Margem deste projeto:</span><b>+${sim.mProj.toFixed(1)}h</b></div>
      <div><span>Carga acumulada:</span><b>${sim.hTotal.toFixed(1)}h (${sim.hDia}h/dia)</b></div>
      <div class="tot" style="font-size:17px;margin-top:6px"><span>Entrega estimada:</span><span>${fd(sim.dataEntrega)} (${sim.dias} ${sim.dias===1?"dia":"dias"})</span></div>
    `;
  };

  updApBox();
  bg.querySelector("#apCancel").onclick=()=>{delete window.updApBox;bg.remove()};
  bg.querySelector("#apConfirm").onclick=()=>{
    const usePrazo=$("apUsePrazo").checked;
    const chosen=selectedProds();
    const faltas=verificarEstoqueInsuficiente(chosen);
    if(faltas.length){
      const msgFaltas=faltas.map(x=>`- ${x.nome}: disponível ${x.disp}g, necessário ${x.nec}g`).join("\n");
      if(!confirm(`Atenção — estoque insuficiente:\n${msgFaltas}\n\nDeseja aprovar mesmo assim?`))return;
    }
    let previsao="",prazoManual=false,horasTotais=horasSel(),margemUsada=0,impressoraId=impSelecionada()?.id||"";
    if(usePrazo){
      const imp=impSelecionada();
      const hPed=horasSel();
      const hDia=Math.max(1,+($("apHorasDia")&&$("apHorasDia").value)||(imp?imp.horasDia:horasDiaCfg()));
      const mProj=Math.max(0,+($("apMargemProj")&&$("apMargemProj").value)??(imp?imp.margemProjeto:margemProjCfg()));
      const hManual=+($("apHorasExtra")&&$("apHorasExtra").value)||0;
      const hBase=hPed>0?hPed:hManual;
      const sim=simularPrazo(hBase,hDia,S.cfg.pularDom!==false,mProj,imp?.id);
      horasTotais=hBase;
      margemUsada=mProj;
      previsao=sim.dataEntrega;
      impressoraId=imp?.id||"";
    }else{
      prazoManual=true;
      previsao=($("apDataManual")&&$("apDataManual").value)||"";
      impressoraId=impSelecionada()?.id||"";
    }
    delete window.updApBox;
    bg.remove();
    aprova(i,{previsao,prazoManual,horasTotais,margemUsada,chosen,impressoraId});
  };
}

function aprova(i,opts={}){
  const o=S.orc.find(x=>x.id===i);
  if(!pronto(o))return alert("Esse orçamento ainda não tem filamento e valor em todos os produtos. Clique em Editar para completar.");
  const chosen=opts.chosen||prodsOf(o);
  const totCalc=chosen.reduce((a,p)=>a+calcP(p).total,0);
  const custoCalc=chosen.reduce((a,p)=>{const c=calcP(p);return a+c.custo+c.taxasVal},0);
  const descPedido=o.plateGlobal&&o.item?o.item:chosen.map(p=>p.opcao?`${p.nome} (${p.opcao})`:p.nome).join(" + ");
  const qtdPedido=o.plateGlobal&&o.qtd>0?o.qtd:chosen.reduce((a,p)=>a+Math.max(1,+p.qtd||1),0);
  const coresPedido=[...new Set(chosen.map(p=>coresDoProduto(p)).filter(Boolean))].join(" | ");
  const freteVal=+o.frete||0;

  o.st="aprovado";
  o.total=totCalc;
  o.custo=custoCalc;
  put("orc",o);

  const venId=uid();
  put("ven",{
    id:venId,data:hoje(),cli:o.cli,empresa:o.empresa||"",tel:o.tel,item:descPedido,qtd:qtdPedido,pecasFeitas:0,coresResumo:coresPedido,
    total:totCalc,frete:freteVal,custo:custoCalc,pago:false,pg:"",pagos:[],orc:o.id,num:o.num,sp:"fila",
    impressoraId:opts.impressoraId||getImpressoras()[0]?.id||"",
    baixaItens:chosen,baixaProg:true,consumido:{},
    previsao:opts.previsao||"",
    prazoManual:!!opts.prazoManual,
    horasTotais:opts.horasTotais||chosen.reduce((a,p)=>a+horasProduto(p),0),
    margemUsada:typeof opts.margemUsada==="number"?opts.margemUsada:0
  });
  nav();
  V.orc();

  const avBg=document.createElement("div");
  avBg.className="modal-bg";
  avBg.innerHTML=`<div class="card" style="max-width:420px;width:100%;margin:0">
    <h2>Pedido #${esc(o.num||"")} aprovado!</h2>
    <p class="mu">Pedido adicionado à fila; o filamento baixa conforme as peças são impressas${opts.previsao?` (entrega prevista: <b>${fd(opts.previsao)}</b>${opts.prazoManual?" <b>(Prazo manual)</b>":""})`:""}.</p>
    <div class="row" style="margin-top:14px">
      <button type="button" class="btn" id="btnGerarExt58">🧾 Gerar extrato do pedido (58mm)</button>
      <button type="button" class="btn s" id="btnFecharAv">Concluir</button>
    </div>
  </div>`;
  document.body.appendChild(avBg);
  avBg.querySelector("#btnFecharAv").onclick=()=>avBg.remove();
  avBg.querySelector("#btnGerarExt58").onclick=()=>{avBg.remove();abrirExtrato58(venId)};
  imprimirAuto(venId);
  avBg.onclick=ev=>{if(ev.target===avBg)avBg.remove()};
}

function msgOrc(o){
  const ps=prodsOf(o);
  const h=horasDoOrc(o);
  const sim=h>0?simularPrazo(h,horasDiaCfg(),S.cfg.pularDom!==false,margemProjCfg()):null;
  const prazoLinha=sim?`\n\n⏱️ *Prazo estimado:* ${fd(sim.dataEntrega)} (~${h.toFixed(1)}h de impressão)`:"";
  const coresGerais=[...new Set(ps.map(p=>coresDoProduto(p,false)).filter(Boolean))].join(" | ");
  const coresLinha=coresGerais?`\n🎨 *Cores:* ${coresGerais}`:"";
  const freteVal=+o.frete||0;
  const freteLinha=freteVal>0?`\n🚚 *Frete/entrega:* ${R(freteVal)}`:"";
  const intro=o.empresa
    ?`Olá, *${o.cli}*! Tudo bem? 👋\n\nSegue o orçamento da *${nm()}* para os itens personalizados da *${o.empresa}*:`
    :`Olá, *${o.cli}*! Tudo bem? 👋\n\nSegue o orçamento${o.num?" nº "+o.num:""} da *${nm()}*:`;

  const plateListaWa=formatarItensPlateWa(o);
  if(o.plateGlobal&&plateListaWa){
    const totGeral=(+o.total||0)+freteVal;
    return `${intro}\n\n📦 *Produtos e quantidades:*\n${plateListaWa}${coresLinha}${freteLinha}\n\n💰 *Valor Total: ${R(totGeral)}*${prazoLinha}\n\nPodemos confirmar o pedido? Qualquer dúvida ou ajuste no modelo, estou à disposição! 🚀${assinaturaWa()}`;
  }

  if(o.modoOpcoes&&ps.length){
    const p0=ps[0];
    const cabecalho=`🧩 *Produto:* ${p0.nome}\n📦 *Quantidade:* ${p0.qtd} ${p0.qtd===1?"unidade":"unidades"}${coresLinha}\n\nConfira as ${ps.length===2?"duas opções":ps.length+" opções"} de acabamento disponíveis:`;
    const blocos=ps.map((p,idx)=>{
      const tot=calcP(p).total+freteVal;
      const unit=calcP(p).total/Math.max(1,p.qtd);
      const titulo=p.opcao||`Opção ${idx+1}`;
      return `\n\n🔹 *Opção ${idx+1}: ${titulo}*\n- Valor unitário: ${R(unit)}\n- *Valor Total (${p.qtd} unid.)${freteVal>0?" + frete":""}: ${R(tot)}*`;
    }).join("");
    return `${intro}\n\n${cabecalho}${blocos}${freteLinha}${prazoLinha}\n\nQual das opções fica melhor para vocês? Qualquer dúvida ou ajuste no modelo, estou à disposição! 🚀${assinaturaWa()}`;
  }

  const listaItens=ps.map(p=>{
    const tot=calcP(p).total;
    const unit=tot/Math.max(1,p.qtd);
    const cProd=coresDoProduto(p,false);
    const cItem=cProd?`\n🎨 *Cores:* ${cProd}`:"";
    return `🧩 *Produto:* ${p.nome}\n📦 *Quantidade:* ${p.qtd} ${p.qtd===1?"unidade":"unidades"}${cItem}\n- Valor unitário: ${R(unit)}\n- *Valor Total (${p.qtd} unid.): ${R(tot)}*`;
  }).join("\n\n");

  const totGeral=(+o.total||0)+freteVal;
  const resumoGeral=(ps.length>1||freteVal>0)?`\n\n💰 *Valor Total do Orçamento: ${R(totGeral)}*`:"";
  return `${intro}\n\n${listaItens}${freteLinha}${resumoGeral}${prazoLinha}\n\nPodemos confirmar o pedido? Qualquer dúvida ou ajuste no modelo, estou à disposição! 🚀${assinaturaWa()}`;
}

async function pdf(i){const o=S.orc.find(x=>x.id===i),J=window.jspdf&&window.jspdf.jsPDF;if(!pronto(o))return alert("Complete o orçamento (filamento e valor) antes de gerar o PDF.");if(!J)return alert("A biblioteca de PDF não carregou. Verifique a conexão.");
const d=new J({unit:"mm",format:"a4"}),c=S.cfg;let y=16,x=15;
const validadeDias=Math.max(1,+o.validadeDias||+c.validadeDias||7);
if(c.logo){try{const p=d.getImageProperties(c.logo),h=20,w=Math.min(60,h*p.width/p.height);d.addImage(c.logo,"JPEG",x,y,w,w*p.height/p.width>h?h:w*p.height/p.width)}catch(e){}}else{d.setFontSize(20);d.setFont("helvetica","bold");d.text(nm(),x,y+8)}
d.setFont("helvetica","bold");d.setFontSize(16);d.text("ORÇAMENTO"+(o.num?" Nº "+o.num:""),195,y+6,{align:"right"});d.setFont("helvetica","normal");d.setFontSize(10);d.text("Data: "+fd(o.data),195,y+12,{align:"right"});
y=46;d.setDrawColor(217,95,14);d.setLineWidth(0.8);d.line(15,y-6,195,y-6);
d.setFont("helvetica","bold");d.setFontSize(11);d.text("Cliente",15,y);d.setFont("helvetica","normal");d.text(o.cli+(o.empresa?" · "+o.empresa:"")+(o.tel?"  ·  "+o.tel:""),40,y);
y+=12;d.setFillColor(240,238,232);d.rect(15,y-5,180,8,"F");d.setFont("helvetica","bold");d.text("Descrição",17,y);d.text("Qtd",120,y);d.text("Unitário",145,y);d.text("Total",193,y,{align:"right"});
y+=10;d.setFont("helvetica","normal");
const listaPlatePdf=(o.itensPlate||[]).filter(x=>(x.nome||"").trim());
if(o.plateGlobal&&listaPlatePdf.length){
  const totGlobal=(+o.total||0);
  const qtdTotalDisc=Math.max(1,listaPlatePdf.reduce((a,x)=>a+Math.max(1,+x.qtd||1),0));
  listaPlatePdf.forEach(it=>{
    const qIt=Math.max(1,+it.qtd||1);
    const descLinha=`${it.nome} (plate global)`;
    const ln=d.splitTextToSize(descLinha,95);
    if(y>245){d.addPage();y=20}
    d.setFontSize(11);d.setTextColor(0);d.text(ln,17,y);d.text(String(qIt),120,y);d.text(R(totGlobal/qtdTotalDisc),145,y);d.text(R((totGlobal/qtdTotalDisc)*qIt),193,y,{align:"right"});
    y+=ln.length*5+4;
  });
}else{
  prodsOf(o).forEach((p,idx)=>{const t=calcP(p).total,descPdf=o.modoOpcoes?`Opção ${idx+1}: ${p.opcao||p.nome} (${p.nome})`:p.nome,ln=d.splitTextToSize(descPdf,95);if(y>245){d.addPage();y=20}d.setFontSize(11);d.setTextColor(0);d.text(ln,17,y);d.text(String(p.qtd),120,y);d.text(R(t/p.qtd),145,y);d.text(R(t),193,y,{align:"right"});y+=ln.length*5;const cProd=coresDoProduto(p);if(cProd){d.setFontSize(9);d.setTextColor(110);d.text("Cores: "+cProd,17,y);y+=5}d.setFontSize(9);d.setTextColor(110);d.text("Material: "+p.itens.map(it=>fnome(F(it.fil))).join(", "),17,y);y+=8});
}
if((+o.frete||0)>0){d.setTextColor(0);d.setFontSize(10);d.text("Frete / entrega",120,y);d.text(R(o.frete),193,y,{align:"right"});y+=7}
if(!o.modoOpcoes){d.setTextColor(0);d.line(15,y,195,y);y+=9;d.setFont("helvetica","bold");d.setFontSize(14);d.text("TOTAL",120,y);d.text(R((+o.total||0)+(+o.frete||0)),193,y,{align:"right"})}
d.setFont("helvetica","normal");d.setFontSize(9);d.setTextColor(110);d.text(`Orçamento válido por ${validadeDias} dias. Prazo e condições de pagamento a combinar.`,15,275);d.text(nm()+(c.wa?"  ·  WhatsApp "+c.wa:""),15,281);
d.save(`Orcamento-${o.num||""}-${o.cli.replace(/[^\w]+/g,"_")}.pdf`)}

async function carregarDados(){
  if(!sb||!USER)return;
  const {data,error}=await sb.from("formae3d_docs").select("collection,id,data");
  if(error){console.error(error);return alert("Erro ao carregar dados do Supabase.")}
  DB=true;
  S=EMPTY_S();
  PUBLIC_PEDIDOS=[];
  (data||[]).forEach(row=>{
    if(row.collection==="cfg"&&row.id==="main"){
      S.cfg={...S.cfg,...row.data};
    }else if(row.collection==="ped_pub"){
      PUBLIC_PEDIDOS.push({...row.data,id:row.id});
    }else if(COLS.includes(row.collection)){
      S[row.collection].push({...row.data,id:row.id});
    }
  });
  ensureFilamentoOrcamentos();
  publicarCatalogoSnapshot();
  head();nav();V[tab]();
}

async function init(){
  if(!window.supabase||SUPABASE_URL.startsWith("SUA_")||SUPABASE_ANON_KEY.startsWith("SUA_")){
    renderLogin("Configure SUPABASE_URL e SUPABASE_ANON_KEY no arquivo index.html.");
    return;
  }
  sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
  const {data:{session}}=await sb.auth.getSession();
  USER=session?.user||null;
  if(USER){
    await carregarDados();
  }else{
    renderLogin();
  }
  sb.auth.onAuthStateChange(async(_event,sess)=>{
    const nextUser=sess?.user||null;
    const changed=nextUser?.id!==USER?.id;
    USER=nextUser;
    if(USER&&changed){
      await carregarDados();
    }else if(!USER){
      S=EMPTY_S();
      PUBLIC_PEDIDOS=[];
      DB=false;
      renderLogin();
    }
  });
}



let ctam=[];
function renderCtam(){
  if(!ctam.length)ctam=[{nome:"",preco:"",pesos:[],horas:""}];
  const campo=(l,v,on,tp="number")=>`<div style="flex:1;min-width:100px"><label>${esc(l)}</label><input type="${tp}" step="0.01" min="0" value="${esc(v??"")}" oninput="${on};syncTam()"></div>`;
  $("ctam").innerHTML=ctam.map((t,i)=>{t.pesos=t.pesos||[];return `<div class="row" style="align-items:flex-end">${campo("Tamanho",t.nome,`ctam[${i}].nome=this.value`,"text")}${campo("Preço (R$)",t.preco,`ctam[${i}].preco=this.value`)}${crows.map((r,k)=>campo(crows.length>1?"Gramas "+(F(r.fil)?.cor||k+1):"Gramas",t.pesos[k],`ctam[${i}].pesos[${k}]=this.value`)).join("")}${campo("Horas",t.horas,`ctam[${i}].horas=this.value`)}${ctam.length>1?`<button type="button" class="btn d m" onclick="ctam.splice(${i},1);renderCtam()">✕</button>`:""}</div><div class="mu" id="sug${i}"></div>`}).join("");
  syncTam();
}
const itensTam=t=>crows.map((r,k)=>({fil:r.fil,peso:+t.pesos?.[k]||0})).filter(x=>x.fil&&x.peso>0);
function calcTam(t){
  return calcBloco({mat:itensTam(t).reduce((a,x)=>a+cpg(F(x.fil))*x.peso,0),maq:horaCusto()*(+t.horas||0),emb:+g("cemb")||0,extras:+g("ce")||0,qtd:1,mg:S.cfg.mg,usaTaxas:cusaTaxas,arred:carred,arredModo:carredModo});
}
// a primeira linha alimenta os campos usados pelo restante do sistema
function syncTam(){
  const t=ctam[0];if(!t||!$("ch"))return;
  crows.forEach((r,k)=>r.peso=+t.pesos?.[k]||"");
  $("ch").value=t.horas||"";$("cp").value=t.preco||"";
  cv();
}
function dadosTam(){
  const t0=ctam[0];
  if(ctam.length===1&&!String(t0.nome).trim())return{preco:+t0.preco||0,tamanhos:[]};
  const tamanhos=ctam.map(t=>({nome:String(t.nome).trim(),preco:+t.preco||calcTam(t).total,itens:itensTam(t),peso:itensTam(t).reduce((a,x)=>a+x.peso,0),horas:+t.horas||0}));
  return{preco:Math.min(...tamanhos.map(t=>t.preco)),tamanhos};
}

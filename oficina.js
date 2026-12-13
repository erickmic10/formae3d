function reservado(fil){
  return S.ven.filter(v=>v.baixaProg&&contaNaFilaAtiva(v)).reduce((a,v)=>{
    const tot=(v.baixaItens||[]).reduce((s,p)=>s+(p.itens||[]).filter(i=>i.fil===fil).reduce((t,i)=>t+i.peso*(p.plateUnica?1:p.qtd||1),0),0);
    return a+Math.max(0,tot-(v.consumido?.[fil]||0));
  },0);
}
// baixa filamento e soma horas da máquina conforme o progresso
function aoSalvarPedido(v){
  if(v.baixaProg){
    const l=prodProg(v),ps=v.baixaItens||[],frac=l.reduce((a,x)=>a+x.feitas,0)/Math.max(1,l.reduce((a,x)=>a+x.qtd,0)),alvo={};
    ps.forEach((p,k)=>{
      const x=l.length===ps.length?l[k]:null;
      (p.itens||[]).forEach(i=>{
        const n=x?i.peso*(p.plateUnica?x.feitas/x.qtd:x.feitas):i.peso*(p.plateUnica?1:p.qtd||1)*frac;
        alvo[i.fil]=(alvo[i.fil]||0)+n;
      });
    });
    v.consumido=v.consumido||{};
    new Set([...Object.keys(alvo),...Object.keys(v.consumido)]).forEach(id=>{
      const f=F(id);if(!f||f.isOrcamentos)return;
      let d=(alvo[id]||0)-(v.consumido[id]||0);
      if(d>0)d=Math.min(d,f.rest);
      if(Math.abs(d)<0.01)return;
      f.rest-=d;v.consumido[id]=(v.consumido[id]||0)+d;put("fil",f);
    });
    const horas=(+v.horasTotais||0)*frac,dh=horas-(v.horasContadas||0);
    if(Math.abs(dh)>0.001){
      const m=manut(getImpressora(v.impressoraId).id);
      m.total=Math.max(0,m.total+dh);v.horasContadas=horas;salvaManut();
    }
  }
  if(v.track&&DB)publicarTrack(v);
}
function manut(id){
  S.cfg.manut=S.cfg.manut||{};
  return S.cfg.manut[id]=S.cfg.manut[id]||{total:0,itens:[["Lubrificar eixos",200],["Conferir tensão das correias",300],["Limpar ou trocar bico",500]].map(([nome,cada])=>({nome,cada,ultima:0}))};
}
const salvaManut=()=>{if(DB)syncSet("cfg","main",S.cfg)};
const restaH=(m,t)=>t.cada-(m.total-t.ultima);
const vencidas=()=>getImpressoras().flatMap(i=>{const m=manut(i.id);return m.itens.filter(t=>restaH(m,t)<=0).map(t=>`${i.nome}: ${t.nome}`)});
function manHoras(id){const m=manut(id),v=prompt("Horas totais de uso desta impressora:",m.total.toFixed(1));if(v===null||isNaN(+v.replace(",",".")))return;const novo=Math.max(0,+v.replace(",",".")),d=novo-m.total;m.total=novo;
  // ajustar o contador não muda há quanto tempo cada tarefa foi feita
  m.itens.forEach(t=>t.ultima+=d);salvaManut();V.man()}
function manFeito(id,k){const m=manut(id);m.itens[k].ultima=m.total;m.itens[k].data=hoje();salvaManut();nav();V.man()}
function manCada(id,k,v){manut(id).itens[k].cada=Math.max(1,+v||1);salvaManut();nav();V.man()}
function manNova(id){const nome=prompt("Nome da tarefa:");if(!nome)return;const m=manut(id);m.itens.push({nome,cada:100,ultima:m.total});salvaManut();V.man()}
function manDel(id,k){if(!confirm("Excluir tarefa?"))return;manut(id).itens.splice(k,1);salvaManut();nav();V.man()}
V.man=()=>{
  $("v").innerHTML=`<div class="pg-h"><h2>Manutenção</h2></div><p class="mu">As horas somam automaticamente com as peças marcadas. Informe o total atual de cada máquina e ajuste os intervalos conforme o fabricante.</p>`+getImpressoras().map(i=>{const m=manut(i.id),id=jsEsc(i.id);return `<div class="card"><div class="pp-h"><h3>🖨️ ${esc(i.nome)} · ${m.total.toFixed(1)}h</h3><button class="btn s m" onclick="manHoras('${id}')">Ajustar horas</button></div>${m.itens.map((t,k)=>{const r=restaH(m,t);return `<div class="pp"><div class="pp-h"><b>${esc(t.nome)}</b><span class="tag ${r<=0?"er":r<=t.cada*.1?"wn":"ok"}">${r<=0?"Vencida há "+(-r).toFixed(0)+"h":"Faltam "+r.toFixed(0)+"h"}</span></div><div class="row"><span class="mu">A cada</span><input type="number" value="${t.cada}" style="width:90px" onchange="manCada('${id}',${k},this.value)"><span class="mu">h${t.data?" · última em "+fd(t.data):""}</span><button class="btn m" onclick="manFeito('${id}',${k})">✔ Feita</button><button class="btn d m" onclick="manDel('${id}',${k})">✕</button></div></div>`}).join("")}<div class="row"><button class="btn s m" onclick="manNova('${id}')">+ tarefa</button></div></div>`}).join("");
};
const dashBase=V.dash;
V.dash=()=>{dashBase();const l=vencidas();if(l.length)$("v").insertAdjacentHTML("afterbegin",`<div class="card-sub" style="margin:0 0 12px;border-color:var(--er)"><span class="tag er">Manutenção vencida</span> ${esc(l.join(" · "))} <button class="btn s m" onclick="go('man')">Ver</button></div>`)};
const urlTrack=v=>new URL("acompanhar.html?p="+v.track,location.href).href;
function publicarTrack(v){
  return syncSet("track_pub",v.track,{empresa:nm(),wa:S.cfg.wa||"",num:v.num||"",cli:String(v.cli||"").split(" ")[0],status:v.sp||"fila",previsao:v.previsao||"",itens:prodProg(v).map(x=>({nome:x.nome,qtd:x.qtd,feitas:x.feitas})),atualizado:new Date().toISOString()});
}
async function linkCliente(id){
  const v=gv(id);
  if(!v.track){v.track=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");put("ven",v)}
  if(!await publicarTrack(v))return;
  wa(v.tel,`Olá, *${v.cli}*! Acompanhe o seu pedido por aqui:\n${urlTrack(v)}${assinaturaWa()}`);
}

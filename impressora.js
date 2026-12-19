// Impressão térmica 58mm (ESC/POS) por Bluetooth Web, RawBT ou janela do navegador
const PRN=(()=>{let o={};try{o=JSON.parse(localStorage.getItem("f3d_print")||"{}")}catch(e){}return{modo:"janela",auto:false,acentos:false,...o}})();
const salvaPrn=()=>{try{localStorage.setItem("f3d_print",JSON.stringify(PRN))}catch(e){}};
let prnDev=null,prnChar=null;
const SERV=["000018f0-0000-1000-8000-00805f9b34fb","0000ff00-0000-1000-8000-00805f9b34fb","0000ffe0-0000-1000-8000-00805f9b34fb","49535343-fe7d-4ae5-8fa9-9fafd205e455","0000fee7-0000-1000-8000-00805f9b34fb","e7810a71-73ae-499d-8c15-faa9aef0c3f2","0000ae30-0000-1000-8000-00805f9b34fb"];
const CP850={"á":160,"é":130,"í":161,"ó":162,"ú":163,"à":133,"â":131,"ê":136,"ô":147,"ã":198,"õ":228,"ç":135,"Á":181,"É":144,"Í":214,"Ó":224,"Ú":233,"Â":182,"Ê":210,"Ô":226,"Ã":199,"Õ":229,"Ç":128,"À":183,"º":167,"ª":166,"°":248};
function escpos(txt){
  const b=[27,64];
  if(PRN.acentos)b.push(27,116,2);
  const t=String(txt).replace(/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\uFE0F]/gu,"").replace(/[–—]/g,"-").replace(/[•·]/g,"*");
  for(const ch of t){
    const c=ch.charCodeAt(0);
    if(c<128)b.push(c);
    else if(PRN.acentos&&CP850[ch])b.push(CP850[ch]);
    else{const s=ch.normalize("NFD").replace(/[\u0300-\u036f]/g,"").charCodeAt(0);b.push(s<128?s:63)}
  }
  b.push(10,10,10,10);
  return new Uint8Array(b);
}
async function prnConecta(){
  if(!navigator.bluetooth)throw new Error("Este navegador não tem Bluetooth Web. Use o Chrome (Android ou computador) ou o modo RawBT.");
  if(prnChar&&prnDev?.gatt?.connected)return prnChar;
  if(!prnDev&&PRN.id&&navigator.bluetooth.getDevices)prnDev=(await navigator.bluetooth.getDevices()).find(d=>d.id===PRN.id)||null;
  if(!prnDev){prnDev=await navigator.bluetooth.requestDevice({acceptAllDevices:true,optionalServices:SERV});PRN.id=prnDev.id;PRN.nome=prnDev.name||"Impressora";salvaPrn()}
  const srv=await prnDev.gatt.connect();
  for(const s of await srv.getPrimaryServices())for(const c of await s.getCharacteristics())if(c.properties.write||c.properties.writeWithoutResponse)return prnChar=c;
  throw new Error("Não achei o canal de impressão. Se ela for Bluetooth clássico, use o modo RawBT.");
}
async function prnEnvia(bytes){
  const c=await prnConecta();
  for(const n of [100,20]){
    try{
      for(let i=0;i<bytes.length;i+=n){const p=bytes.slice(i,i+n);c.properties.writeWithoutResponse?await c.writeValueWithoutResponse(p):await c.writeValue(p);await new Promise(r=>setTimeout(r,25))}
      return;
    }catch(e){if(n===20)throw e}
  }
}
async function parearImpressora(){
  try{prnDev=null;prnChar=null;PRN.id=null;await prnConecta();toast("Impressora pareada: "+PRN.nome);V.cfg()}
  catch(e){if(e.name!=="NotFoundError")alert(e.message||e)}
}
async function imprimirTexto(texto){
  if(PRN.modo==="janela")return window.print();
  try{
    const b=escpos(texto);
    if(PRN.modo==="rawbt"){let s="";b.forEach(x=>s+=String.fromCharCode(x));location.href="rawbt:base64,"+btoa(s)}
    else await prnEnvia(b);
    toast("Enviado para a impressora 🖨️");
  }catch(e){console.error(e);prnChar=null;alert("Não consegui imprimir: "+(e.message||e)+"\n\nVocê ainda pode imprimir pelo extrato do pedido (Mais ações → Extrato 58mm).")}
}
function imprimirAuto(id){
  if(!PRN.auto)return;
  const v=S.ven.find(x=>x.id===id||x.orc===id);
  if(!v)return;
  if(PRN.modo==="janela")return abrirExtrato58(id);
  imprimirTexto(montarTextoExtrato58(v,S.orc.find(x=>x.id===v.orc)||null));
}
const testePrn=()=>imprimirTexto("FORMAE 3D\nTeste de impressao\n--------------------------------\nAcentos: ação, não, ç, é\nR$ 12,50\n");
function cardImpressora(){
  const op=(v,t)=>`<option value="${v}"${PRN.modo===v?" selected":""}>${t}</option>`;
  return `<div class="card"><h2>🖨️ Impressora térmica 58mm</h2>
  <label>Como enviar</label><select onchange="PRN.modo=this.value;salvaPrn();V.cfg()">${op("janela","Janela de impressão do navegador")}${op("ble","Bluetooth direto (Chrome)")}${op("rawbt","App RawBT (Android)")}</select>
  <label class="chk"><input type="checkbox" ${PRN.auto?"checked":""} onchange="PRN.auto=this.checked;salvaPrn()"> Imprimir sozinho ao confirmar um pedido</label>
  <label class="chk"><input type="checkbox" ${PRN.acentos?"checked":""} onchange="PRN.acentos=this.checked;salvaPrn()"> Imprimir com acentos (desligue se sair caractere estranho)</label>
  ${PRN.modo==="ble"?`<p class="mu">${PRN.nome?"Pareada: <b>"+esc(PRN.nome)+"</b>":"Nenhuma impressora pareada neste aparelho."}</p><button type="button" class="btn s" onclick="parearImpressora()">Parear / trocar impressora</button> `:""}
  <button type="button" class="btn" onclick="testePrn()">Imprimir teste</button>
  <p class="mu">Estas opções ficam salvas só neste aparelho. No Bluetooth direto, ligue a impressora e pareie uma vez.</p></div>`;
}
const cfgBase=V.cfg;
V.cfg=()=>{cfgBase();$("v").insertAdjacentHTML("beforeend",cardImpressora())};

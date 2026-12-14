(() => {
  const data = window.POWER_DATA;
  const $ = id => document.getElementById(id);
  const state = {custom:[]};
  const categories = [
    {id:"storage-list",key:"storage",label:"Storage"},
    {id:"cooling-list",key:"cooling",label:"Cooling & lighting"},
    {id:"accessory-list",key:"accessories",label:"Accessories"}
  ];
  const capacities = [300,350,400,450,500,550,600,650,700,750,800,850,900,1000,1100,1200,1300,1400,1500,1600,1800,2000,2200,2400,2500,3000];
  const fmt = n => Math.round(n).toLocaleString("en-US");
  function fillSelect(id,items,placeholder) {
    const el=$(id); el.innerHTML="";
    if(placeholder){const op=document.createElement("option");op.value="";op.textContent=placeholder;el.append(op);}
    items.forEach((item,i)=>{const op=document.createElement("option");op.value=String(i);op.textContent=item.name+(item.brand?" · "+item.brand:"")+" — "+item.watts+" W";el.append(op);});
  }
  fillSelect("cpu-select",data.cpus,"Select a processor…");
  fillSelect("gpu-select",data.gpus,"Select a graphics card…");
  fillSelect("board-select",data.boards);
  $("board-select").value="2";
  function renderCounters() {
    categories.forEach(cat=>{
      const root=$(cat.id);root.innerHTML="";
      data[cat.key].forEach((item,i)=>{
        const row=document.createElement("div");row.className="counter-item";
        const info=document.createElement("div");const title=document.createElement("strong");title.textContent=item[0];const sub=document.createElement("small");sub.textContent=item[1]+" W each";info.append(title,sub);
        const qty=document.createElement("input");qty.type="number";qty.min="0";qty.max="99";qty.value="0";qty.setAttribute("aria-label",item[0]+" quantity");qty.dataset.category=cat.key;qty.dataset.index=i;qty.addEventListener("input",calculate);
        const watts=document.createElement("div");watts.className="counter-watts";watts.textContent="0 W";watts.dataset.output=cat.key+"-"+i;
        row.append(info,qty,watts);root.append(row);
      });
    });
  }
  renderCounters();
  function readNum(id,min,max){const n=Number($(id).value);return Number.isFinite(n)?Math.min(max,Math.max(min,n)):min;}
  function selectedPower(id,items){const v=$(id).value;return v===""?0:items[Number(v)]?.watts||0;}
  function calculate() {
    const parts={CPU:selectedPower("cpu-select",data.cpus),GPU:selectedPower("gpu-select",data.gpus),Motherboard:selectedPower("board-select",data.boards),Memory:readNum("ram-sticks",0,16)*({ddr3:3,ddr4:3.5,ddr5:5}[$("ram-type").value])*Math.ceil(readNum("ram-capacity",1,64)/8),Storage:0,Cooling:0,Accessories:0,"Custom components":0};
    document.querySelectorAll(".counter-item input").forEach(input=>{
      const rawQty=Number(input.value);const qty=Number.isFinite(rawQty)?Math.min(99,Math.max(0,rawQty)):0;const key=input.dataset.category;const watts=data[key][Number(input.dataset.index)][1]*qty;parts[key==="storage"?"Storage":key==="cooling"?"Cooling":"Accessories"]+=watts;
      const out=document.querySelector('[data-output="'+key+"-"+input.dataset.index+'"]');if(out)out.textContent=fmt(watts)+" W";
    });
    state.custom.forEach(item=>{const qty=readNum("custom-qty-"+item.id,0,99),w=readNum("custom-watts-"+item.id,0,10000);parts["Custom components"]+=qty*w;});
    const tune=$("overclock").checked?readNum("overclock-watts",0,1000):0;
    parts["Tuning allowance"]=tune;
    const subtotal=Object.values(parts).reduce((a,b)=>a+b,0);
    const margin=readNum("margin",0,50)/100;
    const load=Math.ceil(subtotal*(1+margin));
    const utilization=Number($("utilization").value)||.75;
    const target=load?capacities.find(w=>w>=load/utilization)||Math.ceil(load/utilization/100)*100:0;
    const maxScale=Math.max(500,Math.ceil(Math.max(load,1)/500)*500);
    $("total-watts").textContent=fmt(load);
    $("meter-fill").style.width=Math.min(100,load/maxScale*100)+"%";
    $("meter-max").textContent=maxScale+" W scale";
    $("recommended-watts").textContent=target?fmt(target):"—";
    $("recommend-status").textContent=target?Math.round(load/target*100)+"% estimated PSU utilization":"Add components to calculate";
    $("recommend-copy").textContent=target?"Choose a quality "+target+" W PSU or higher, with suitable 12V output, connectors and transient handling. This capacity includes your selected margin.":"Select your CPU and GPU, then add the rest of your hardware.";
    const breakdown=$("breakdown");breakdown.innerHTML="";
    const colors=Object.entries(parts).filter(([,v])=>v>0);
    if(!colors.length){breakdown.innerHTML='<p class="helper">Your component breakdown will appear here.</p>';}
    colors.forEach(([name,value])=>{const row=document.createElement("div");row.className="break-row";const label=document.createElement("span");label.textContent=name;const track=document.createElement("div");track.className="break-track";const fill=document.createElement("i");fill.style.width=(value/subtotal*100)+"%";track.append(fill);const val=document.createElement("b");val.className="break-value";val.textContent=fmt(value);row.append(label,track,val);breakdown.append(row);});
    state.summary={parts,subtotal,load,target,margin:margin*100};
  }
  function addCustom() {
    const id=Date.now()+Math.floor(Math.random()*1000);state.custom.push({id});
    const root=$("custom-list"),row=document.createElement("div");row.className="custom-item";row.dataset.custom=id;
    const name=document.createElement("input");name.placeholder="Component / device";name.setAttribute("aria-label","Custom component name");
    const watts=document.createElement("input");watts.type="number";watts.min="0";watts.value="10";watts.id="custom-watts-"+id;watts.setAttribute("aria-label","Watts each");
    const qty=document.createElement("input");qty.type="number";qty.min="0";qty.value="1";qty.id="custom-qty-"+id;qty.setAttribute("aria-label","Quantity");
    const remove=document.createElement("button");remove.className="remove-custom";remove.type="button";remove.textContent="×";remove.setAttribute("aria-label","Remove custom component");
    [name,watts,qty].forEach(el=>el.addEventListener("input",calculate));
    remove.addEventListener("click",()=>{state.custom=state.custom.filter(x=>x.id!==id);row.remove();calculate();});
    row.append(name,watts,qty,remove);root.append(row);calculate();
  }
  $("add-custom").addEventListener("click",addCustom);
  ["cpu-select","gpu-select","board-select","ram-type","ram-sticks","ram-capacity","overclock","overclock-watts","margin","utilization","efficiency"].forEach(id=>$(id).addEventListener("input",calculate));
  $("reset-btn").addEventListener("click",()=>{
    $("cpu-select").value="";$("gpu-select").value="";$("board-select").value="2";$("ram-type").value="ddr4";$("ram-sticks").value="2";$("ram-capacity").value="8";$("overclock").checked=false;$("overclock-watts").value="75";$("margin").value="10";$("utilization").value=".75";$("efficiency").value="gold";
    document.querySelectorAll(".counter-item input").forEach(el=>el.value="0");state.custom=[];$("custom-list").innerHTML="";calculate();
  });
  $("copy-summary").addEventListener("click",async()=>{
    const s=state.summary;const lines=["WattWise PC power estimate","Estimated system load: "+fmt(s.load)+" W","Recommended PSU capacity: "+(s.target?fmt(s.target)+" W":"Not calculated"),"Selected margin: "+s.margin+"%","","Component breakdown:",...Object.entries(s.parts).filter(([,v])=>v>0).map(([k,v])=>k+": "+fmt(v)+" W"),"","Estimate only. Verify exact component specifications and PSU compatibility."].join("\n");
    const btn=$("copy-summary");
    try{await navigator.clipboard.writeText(lines);btn.innerHTML="Copied to clipboard ✓";setTimeout(()=>btn.innerHTML='Copy build summary <span>↗</span>',1800);}
    catch{const area=document.createElement("textarea");area.value=lines;document.body.append(area);area.select();document.execCommand("copy");area.remove();btn.textContent="Copied ✓";}
  });
  calculate();
})();
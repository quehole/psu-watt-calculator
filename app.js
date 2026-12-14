(() => {
  const data = window.POWER_DATA;
  const API = data.catalogApi.base;
  const $ = id => document.getElementById(id);
  const state = {
    custom: [],
    cpus: data.cpus,
    gpus: data.gpus,
    detailCache: new Map(),
    calcRequest: 0,
    summary: {parts:{},subtotal:0,load:0,target:0,margin:10}
  };
  const categories = [
    {id:"storage-list",key:"storage"},
    {id:"cooling-list",key:"cooling"},
    {id:"accessory-list",key:"accessories"}
  ];
  const capacities = [300,350,400,450,500,550,600,650,700,750,800,850,900,1000,1100,1200,1300,1400,1500,1600,1800,2000,2200,2400,2500,3000,3500,4000,4500,5000,6000];
  const fmt = n => Math.round(n).toLocaleString("en-US");
  const capacityFor = (load,utilization) => load ? (capacities.find(w=>w>=load/utilization)||Math.ceil(load/utilization/100)*100) : 0;
  const keyOf = item => item.slug || ("local:" + itemName(item) + ":" + (item.brand || ""));
  const itemName = item => item.name || "Unknown model";
  const brandOf = (item,type) => {
    const value = [itemName(item),item.brand,item.manufacturer,item.vendor].filter(Boolean).join(" ").toLowerCase();
    if (/nvidia|geforce|quadro/.test(value)) return "NVIDIA";
    if (/amd|radeon|ryzen|threadripper|epyc/.test(value)) return "AMD";
    if (/intel|\barc\b|xeon|core ultra|core i[3579]/.test(value)) return "Intel";
    return "Other";
  };
  const brandPriority = type => type === "cpu" ? ["Intel","AMD"] : ["NVIDIA","AMD","Intel"];
  function orderedItems(items,type) {
    const priority = brandPriority(type);
    return [...items].sort((a,b) => {
      const aa=brandOf(a,type), bb=brandOf(b,type);
      const ai=priority.indexOf(aa), bi=priority.indexOf(bb);
      const ar=ai<0?priority.length:ai, br=bi<0?priority.length:bi;
      return ar-br || aa.localeCompare(bb) || itemName(a).localeCompare(itemName(b),undefined,{numeric:true,sensitivity:"base"});
    });
  }

  function fillSelect(id,items,placeholder,keepValue,type) {
    const el=$(id);
    const previous=keepValue || el.value;
    el.innerHTML="";
    const first=document.createElement("option");
    first.value="";
    first.textContent=placeholder;
    el.append(first);
    const groups = new Map();
    items.forEach(item => {
      const brand = type ? brandOf(item,type) : "";
      const groupKey = type ? brand : "";
      if (!groups.has(groupKey)) {
        const container = type ? document.createElement("optgroup") : el;
        if (type) { container.label = brand; el.append(container); }
        groups.set(groupKey,container);
      }
      const op=document.createElement("option");
      op.value=keyOf(item);
      const power=Number.isFinite(item.watts) ? " - "+item.watts+" W" : "";
      op.textContent=itemName(item)+(item.brand && item.brand!==brand ? " · "+item.brand : "")+power;
      groups.get(groupKey).append(op);
    });
    if(previous && items.some(item=>keyOf(item)===previous)) el.value=previous;
  }

  state.cpus=orderedItems(state.cpus,"cpu");
  state.gpus=orderedItems(state.gpus,"gpu");
  fillSelect("cpu-select",[],"Choose a CPU brand first…",null,"cpu");
  fillSelect("gpu-select",[],"Choose a GPU brand first…",null,"gpu");
  fillSelect("board-select",data.boards);
  $("board-select").value="2";

  function renderCounters() {
    categories.forEach(cat=>{
      const root=$(cat.id);root.innerHTML="";
      data[cat.key].forEach((item,i)=>{
        const row=document.createElement("div");row.className="counter-item";
        const info=document.createElement("div");
        const title=document.createElement("strong");title.textContent=item[0];
        const sub=document.createElement("small");sub.textContent=item[1]+" W each";
        info.append(title,sub);
        const qty=document.createElement("input");qty.type="number";qty.min="0";qty.max="99";qty.value="0";
        qty.setAttribute("aria-label",item[0]+" quantity");
        qty.dataset.category=cat.key;qty.dataset.index=i;qty.addEventListener("input",calculate);
        const watts=document.createElement("div");watts.className="counter-watts";watts.textContent="0 W";
        watts.dataset.output=cat.key+"-"+i;
        row.append(info,qty,watts);root.append(row);
      });
    });
  }
  renderCounters();

  function readNum(id,min,max) {
    const el=$(id);if(!el)return min;
    const n=Number(el.value);
    return Number.isFinite(n)?Math.min(max,Math.max(min,n)):min;
  }
  function selectedItem(id,items) {
    const value=$(id).value;
    if(!value)return null;
    return items.find(item=>keyOf(item)===value)||null;
  }
  async function componentPower(id,items,type,overrideId) {
    const override=overrideId?readNum(overrideId,0,10000):0;
    if(override>0)return {watts:override,source:"manual override",unknown:false};
    const item=selectedItem(id,items);
    if(!item)return {watts:0,source:"",unknown:false};
    if(Number.isFinite(item.watts))return {watts:item.watts,source:"local reference",unknown:false};
    if(!item.slug)return {watts:null,source:"",unknown:true};
    const cacheKey=type+":"+item.slug;
    if(!state.detailCache.has(cacheKey)) {
      const detailUrl=API+(item.url||("/v1/"+(type==="cpu"?"cpus":"gpus")+"/"+item.slug))+"/index.json";
      const promise=fetch(detailUrl).then(response=>{
        if(!response.ok)throw new Error("Could not load hardware specification");
        return response.json();
      });
      state.detailCache.set(cacheKey,promise);
    }
    try {
      const detail=await state.detailCache.get(cacheKey);
      const value=type==="cpu"?(detail.max_tdp_w||detail.tdp_w):(detail.tdp_w);
      return {watts:Number.isFinite(Number(value))&&value!==null?Number(value):null,source:detail.max_tdp_w?"maximum rated power":"TDP / board power",unknown:!(Number.isFinite(Number(value))&&value!==null)};
    } catch(error) {
      state.detailCache.delete(cacheKey);
      return {watts:null,source:"",unknown:true,error:true};
    }
  }

  function brandItems(items,type) {
    const selected=$(type+"-brand").value;
    return selected ? items.filter(item=>brandOf(item,type)===selected) : [];
  }
  function refreshModelPicker(type,clear=true) {
    const search=$(type+"-search"), select=$(type+"-select"), picker=$(type+"-model-picker");
    const selected=$(type+"-brand").value;
    picker.hidden=!selected;
    if(clear){search.value="";select.value="";}
    const filtered=brandItems(type==="cpu"?state.cpus:state.gpus,type);
    applySearch(type+"-search",type+"-select",filtered,type==="cpu"?"Choose a processor…":"Choose a graphics card…",type);
    const count=filtered.length;
    select.disabled=!selected || !count;
    search.disabled=!selected;
    if(selected && !count) select.options[0].textContent="No models found for this brand";
  }

  function applySearch(searchId,selectId,items,placeholder,type) {
    const query=$(searchId).value.trim().toLowerCase();
    const searchable = item => [itemName(item),item.brand,item.manufacturer,item.vendor,brandOf(item,type)]
      .filter(Boolean).join(" ").toLowerCase();
    const brand=$(type+"-brand").value;
    const inBrand=brand?items.filter(item=>brandOf(item,type)===brand):[];
    const filtered=query?inBrand.filter(item=>searchable(item).includes(query)):inBrand;
    const current=$(selectId).value;
    fillSelect(selectId,orderedItems(filtered,type),filtered.length?(query?"Choose a matching model…":placeholder):"No matches - try another search",current,type);
    if (query && !filtered.some(item=>keyOf(item)===current)) $(selectId).value="";
    calculate();
  }

  async function loadCatalogues() {
    const status=$("catalog-status");
    try {
      const [cpuResponse,gpuResponse]=await Promise.all([
        fetch(API+data.catalogApi.cpuIndex),
        fetch(API+data.catalogApi.gpuIndex)
      ]);
      if(!cpuResponse.ok||!gpuResponse.ok)throw new Error("Catalogue endpoint unavailable");
      const [cpuIndex,gpuIndex]=await Promise.all([cpuResponse.json(),gpuResponse.json()]);
      state.cpus=orderedItems(cpuIndex.results.map(item=>({name:item.name,slug:item.slug,url:item.url,brand:item.brand||item.manufacturer||""})),"cpu");
      state.gpus=orderedItems(gpuIndex.results.map(item=>({name:item.name,slug:item.slug,url:item.url,brand:item.brand||item.manufacturer||""})),"gpu");
      refreshModelPicker("cpu",false);
      refreshModelPicker("gpu",false);
      status.textContent=fmt(cpuIndex.count)+" CPUs · "+fmt(gpuIndex.count)+" GPUs";
      status.title="Catalogue from GetTechAPI; individual power specs load when a model is selected.";
      calculate();
    } catch(error) {
      status.textContent="Offline fallback catalogue";
      status.title="The live catalogue could not be reached. The built-in list is being used.";
    }
  }

  function calculate() {
    const request=++state.calcRequest;
    Promise.all([
      componentPower("cpu-select",state.cpus,"cpu","cpu-override"),
      componentPower("gpu-select",state.gpus,"gpu","gpu-override")
    ]).then(([cpu,gpu])=>{
      if(request!==state.calcRequest)return;
      const parts={
        CPU:cpu.watts||0,
        GPU:gpu.watts||0,
        Motherboard:(data.boards[Number($("board-select").value)]||data.boards[2]).watts,
        Memory:readNum("ram-sticks",0,16)*({ddr3:3,ddr4:3.5,ddr5:5}[$("ram-type").value])*Math.ceil(readNum("ram-capacity",1,64)/8),
        Storage:0,Cooling:0,Accessories:0,"Custom components":0
      };
      document.querySelectorAll(".counter-item input").forEach(input=>{
        const rawQty=Number(input.value);
        const qty=Number.isFinite(rawQty)?Math.min(99,Math.max(0,rawQty)):0;
        const key=input.dataset.category;
        const watts=data[key][Number(input.dataset.index)][1]*qty;
        parts[key==="storage"?"Storage":key==="cooling"?"Cooling":"Accessories"]+=watts;
        const out=document.querySelector('[data-output="'+key+"-"+input.dataset.index+'"]');
        if(out)out.textContent=fmt(watts)+" W";
      });
      state.custom.forEach(item=>{
        const qty=readNum("custom-qty-"+item.id,0,99);
        const watts=readNum("custom-watts-"+item.id,0,10000);
        parts["Custom components"]+=qty*watts;
      });
      parts["Tuning allowance"]=$("overclock").checked?readNum("overclock-watts",0,1000):0;
      const unknown=[];
      if(selectedItem("cpu-select",state.cpus)&&cpu.unknown)unknown.push("CPU");
      if(selectedItem("gpu-select",state.gpus)&&gpu.unknown)unknown.push("GPU");
      const subtotal=Object.values(parts).reduce((a,b)=>a+b,0);
      const margin=readNum("margin",0,50)/100;
      const load=Math.ceil(subtotal*(1+margin));
      const utilization=Number($("utilization").value)||.75;
      const target=capacityFor(load,utilization);
      const marginWatts=load-subtotal;
      $("base-watts").textContent=fmt(subtotal)+" W";
      $("margin-watts").textContent="+"+fmt(marginWatts)+" W";
      const scenarios=$("sizing-scenarios");scenarios.innerHTML="";
      [{label:"70%",value:.70},{label:"75%",value:.75},{label:"80%",value:.80}].forEach(option=>{
        const row=document.createElement("div");row.className="scenario-row"+(Math.abs(utilization-option.value)<.001?" selected":"");
        const label=document.createElement("span");label.textContent=option.label+(Math.abs(utilization-option.value)<.001?" · selected":"");
        const size=document.createElement("strong");size.textContent=capacityFor(load,option.value)?fmt(capacityFor(load,option.value))+" W":"-";
        row.append(label,size);scenarios.append(row);
      });
      const maxScale=Math.max(500,Math.ceil(Math.max(load,1)/500)*500);
      $("total-watts").textContent=fmt(load);
      $("meter-fill").style.width=Math.min(100,load/maxScale*100)+"%";
      $("meter-max").textContent=maxScale+" W scale";
      $("recommended-watts").textContent=target?fmt(target):"-";
      $("recommend-status").textContent=unknown.length?"Incomplete - missing "+unknown.join(" and ")+" power data":(target?Math.round(load/target*100)+"% estimated PSU utilization":"Add components to calculate");
      let copy=target?"Choose a quality "+target+" W PSU or higher, with suitable 12V output, connectors and transient handling. This capacity includes your selected margin.":"Select your CPU and GPU, then add the rest of your hardware.";
      if(unknown.length)copy="Power data is unavailable for the selected "+unknown.join(" and ")+". Enter the exact rated power in the override field before relying on this recommendation.";
      $("recommend-copy").textContent=copy;
      const breakdown=$("breakdown");breakdown.innerHTML="";
      const entries=Object.entries(parts).filter(([,value])=>value>0);
      if(!entries.length)breakdown.innerHTML='<p class="helper">Your component breakdown will appear here.</p>';
      entries.forEach(([name,value])=>{
        const row=document.createElement("div");row.className="break-row";
        const label=document.createElement("span");label.textContent=name;
        const track=document.createElement("div");track.className="break-track";
        const fill=document.createElement("i");fill.style.width=(subtotal?value/subtotal*100:0)+"%";track.append(fill);
        const val=document.createElement("b");val.className="break-value";val.textContent=fmt(value);
        row.append(label,track,val);breakdown.append(row);
      });
      state.summary={parts,subtotal,load,target,margin:margin*100,unknown};
    });
  }

  function addCustom() {
    const id=Date.now()+Math.floor(Math.random()*1000);state.custom.push({id});
    const root=$("custom-list"),row=document.createElement("div");row.className="custom-item";
    const name=document.createElement("input");name.placeholder="Component / device";name.setAttribute("aria-label","Custom component name");
    const watts=document.createElement("input");watts.type="number";watts.min="0";watts.value="10";watts.id="custom-watts-"+id;watts.setAttribute("aria-label","Watts each");
    const qty=document.createElement("input");qty.type="number";qty.min="0";qty.value="1";qty.id="custom-qty-"+id;qty.setAttribute("aria-label","Quantity");
    const remove=document.createElement("button");remove.className="remove-custom";remove.type="button";remove.textContent="×";remove.setAttribute("aria-label","Remove custom component");
    [name,watts,qty].forEach(el=>el.addEventListener("input",calculate));
    remove.addEventListener("click",()=>{state.custom=state.custom.filter(x=>x.id!==id);row.remove();calculate();});
    row.append(name,watts,qty,remove);root.append(row);calculate();
  }

  $("add-custom").addEventListener("click",addCustom);
  ["cpu-select","gpu-select","board-select","ram-type","ram-sticks","ram-capacity","overclock","overclock-watts","margin","utilization","efficiency","cpu-override","gpu-override"].forEach(id=>$(id).addEventListener("input",calculate));
  $("cpu-brand").addEventListener("change",()=>refreshModelPicker("cpu"));
  $("gpu-brand").addEventListener("change",()=>refreshModelPicker("gpu"));
  $("cpu-search").addEventListener("input",()=>applySearch("cpu-search","cpu-select",state.cpus,"Choose a processor…","cpu"));
  $("gpu-search").addEventListener("input",()=>applySearch("gpu-search","gpu-select",state.gpus,"Choose a graphics card…","gpu"));

  $("reset-btn").addEventListener("click",()=>{
    $("cpu-brand").value="";$("gpu-brand").value="";
    refreshModelPicker("cpu");refreshModelPicker("gpu");
    $("board-select").value="2";$("ram-type").value="ddr4";$("ram-sticks").value="2";$("ram-capacity").value="8";
    $("cpu-override").value="";$("gpu-override").value="";
    $("overclock").checked=false;$("overclock-watts").value="75";$("margin").value="10";$("utilization").value=".75";$("efficiency").value="gold";
    document.querySelectorAll(".counter-item input").forEach(el=>el.value="0");
    state.custom=[];$("custom-list").innerHTML="";calculate();
  });

  $("copy-summary").addEventListener("click",async()=>{
    const s=state.summary;
    const lines=["WattWise PC power estimate","Component load before margin: "+fmt(s.subtotal)+" W","Estimated planning load: "+fmt(s.load)+" W","Recommended PSU capacity: "+(s.target?fmt(s.target)+" W":"Not calculated"),"Selected margin: "+s.margin+"%","","Component breakdown:",...Object.entries(s.parts).filter(([,v])=>v>0).map(([k,v])=>k+": "+fmt(v)+" W"),...(s.unknown&&s.unknown.length?["","Missing power data: "+s.unknown.join(", ")]:[]),"","Estimate only. Verify exact component specifications and PSU compatibility."].join("\n");
    const btn=$("copy-summary");
    try{await navigator.clipboard.writeText(lines);btn.innerHTML="Copied to clipboard ✓";setTimeout(()=>btn.innerHTML='Copy build summary <span>↗</span>',1800);}
    catch{const area=document.createElement("textarea");area.value=lines;document.body.append(area);area.select();document.execCommand("copy");area.remove();btn.textContent="Copied ✓";}
  });

  calculate();
  loadCatalogues();
})();
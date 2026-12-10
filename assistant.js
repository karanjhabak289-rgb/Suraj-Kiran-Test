(() => {
  if (window.__SURAJ_ASSISTANT_READY__) return;
  window.__SURAJ_ASSISTANT_READY__ = true;

  const $ = (tag, cls, text) => { const n=document.createElement(tag); if(cls)n.className=cls; if(text!==undefined)n.textContent=text; return n; };
  const style = document.createElement("style");
  style.textContent = `
    .sk-ai-launcher{position:fixed;right:22px;bottom:22px;z-index:9998;border:0;border-radius:999px;background:#174b35;color:#fff;padding:14px 19px;font:600 14px Inter,Arial,sans-serif;box-shadow:0 8px 28px #102e2038;cursor:pointer}
    .sk-ai-launcher:hover{background:#0e3828}.sk-ai-panel{position:fixed;right:22px;bottom:84px;z-index:9999;width:min(390px,calc(100vw - 28px));height:min(590px,calc(100vh - 115px));display:none;flex-direction:column;background:#fffdf7;border:1px solid #ded9c9;border-radius:18px;box-shadow:0 18px 55px #102e2038;overflow:hidden;font-family:Inter,Arial,sans-serif;color:#183d2d}
    .sk-ai-panel.open{display:flex}.sk-ai-head{background:#174b35;color:#fff;padding:16px;display:flex;align-items:center;justify-content:space-between;gap:12px}.sk-ai-head strong{display:block;font-family:Georgia,serif;font-size:18px}.sk-ai-head small{display:block;color:#e1e9df;margin-top:4px;font-size:11px}.sk-ai-close{border:0;background:transparent;color:#fff;font-size:25px;cursor:pointer}
    .sk-ai-messages{padding:14px;flex:1;overflow:auto;display:flex;flex-direction:column;gap:10px;background:#fbf9f1}.sk-ai-msg{max-width:90%;padding:11px 13px;border-radius:13px;font-size:13px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}.sk-ai-msg.bot{align-self:flex-start;background:#fff;border:1px solid #e8e3d7}.sk-ai-msg.user{align-self:flex-end;background:#e7eee6;color:#183d2d}.sk-ai-msg a{color:#176044;font-weight:600;text-decoration:underline}
    .sk-ai-quick{display:flex;gap:8px;flex-wrap:wrap;padding:0 12px 10px;background:#fbf9f1}
    .sk-ai-quick button{appearance:none;border:1px solid #cbd8cd;border-radius:999px;background:#fff;padding:8px 12px;color:#174b35;font:500 12px Inter,Arial,sans-serif;cursor:pointer;transition:background .18s,border-color .18s,transform .18s}
    .sk-ai-options{align-self:flex-start;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;width:min(92%,420px);margin:0 0 4px}
    .sk-ai-options button{appearance:none;min-height:44px;border:1px solid #cbd8cd;border-radius:12px;background:linear-gradient(135deg,#fff 0%,#f3f7f0 100%);padding:10px 12px;color:#174b35;font:600 12px/1.35 Inter,Arial,sans-serif;text-align:left;cursor:pointer;box-shadow:0 2px 7px #183d2d0d;transition:background .18s,border-color .18s,transform .18s,box-shadow .18s}
    .sk-ai-options button:hover,.sk-ai-quick button:hover{background:#e7eee6;border-color:#174b35;transform:translateY(-1px);box-shadow:0 4px 12px #183d2d18}
    .sk-ai-options button:focus-visible,.sk-ai-quick button:focus-visible{outline:3px solid #b9cfb9;outline-offset:2px}
    .sk-ai-options button:active,.sk-ai-quick button:active{transform:translateY(0)}
    @media(max-width:420px){.sk-ai-options{width:100%;grid-template-columns:1fr}}
    .sk-ai-form{display:flex;gap:8px;padding:12px;border-top:1px solid #e6e0d3;background:#fff}.sk-ai-input{min-width:0;flex:1;border:1px solid #d8d4c8;border-radius:10px;padding:11px;font:13px Inter,Arial,sans-serif;outline-color:#174b35}.sk-ai-send{border:0;border-radius:10px;background:#174b35;color:white;padding:0 15px;font-weight:600;cursor:pointer}.sk-ai-send:disabled{opacity:.55;cursor:wait}.sk-ai-note{padding:0 13px 10px;background:#fff;color:#777;font-size:10px}
    @media(max-width:560px){.sk-ai-launcher{right:14px;bottom:14px}.sk-ai-panel{right:10px;bottom:76px;width:calc(100vw - 20px);height:min(600px,calc(100vh - 95px))}}
  `;
  document.head.appendChild(style);
  const launcher=$("button","sk-ai-launcher","Ask Suraj ✦"); launcher.type="button"; launcher.setAttribute("aria-expanded","false");
  const panel=$("section","sk-ai-panel"); panel.setAttribute("aria-label","Suraj Kiran AI shopping assistant");
  const head=$("header","sk-ai-head"); const heading=$("div"); heading.append($("strong","","Suraj Kiran Tea Assistant"),$("small","","Free product advice · Shopping help"));
  const close=$("button","sk-ai-close","×");close.type="button";close.setAttribute("aria-label","Close assistant");head.append(heading,close);
  const feed=$("div","sk-ai-messages");feed.setAttribute("aria-live","polite");
  const quick=$("div","sk-ai-quick");
  const form=$("form","sk-ai-form");const input=$("input","sk-ai-input");input.placeholder="Ask me anything about our teas…";input.maxLength=1200;input.autocomplete="off";input.setAttribute("aria-label","Your message");input.setAttribute("enterkeyhint","send");input.setAttribute("inputmode","text");
  const send=$("button","sk-ai-send","Send");send.type="submit";form.append(input,send);
  const note=$("div","sk-ai-note","Please don't share OTPs, passwords or payment PINs.");
  panel.append(head,feed,quick,form,note);document.body.append(launcher,panel);
  function linkify(node,text){
    const pattern=/\[([^\]]+)\]\((product\.html\?id=[a-z0-9-]+|my-orders\.html|https:\/\/wa\.me\/919942995694)\)/gi;
    let last=0,match;
    while((match=pattern.exec(text))){
      node.append(document.createTextNode(text.slice(last,match.index)));
      const a=$("a","",match[1]);a.href=match[2];if(match[2].startsWith("https:")){a.target="_blank";a.rel="noopener noreferrer";}node.append(a);last=pattern.lastIndex;
    }
    node.append(document.createTextNode(text.slice(last)));
  }
  function addMessage(role,text){
    const bubble=$("div","sk-ai-msg "+role);linkify(bubble,text);feed.append(bubble);feed.scrollTop=feed.scrollHeight;return bubble;
  }
  function open(){panel.classList.add("open");launcher.setAttribute("aria-expanded","true");}
  function shut(){panel.classList.remove("open");launcher.setAttribute("aria-expanded","false");launcher.focus();}
  function catalogue(){
    return (Array.isArray(window.SURAJ_PRODUCTS)?window.SURAJ_PRODUCTS:[]).map(p=>({
      name:p.name,slug:p.id,category:p.category,
      price:"₹"+Number(p.price||0).toLocaleString("en-IN"),
      packSizes:Array.isArray(p.sizes)?p.sizes.map(g=>g>=1000?(g/1000)+"kg":g+"g"):[],
      packPrices:Array.isArray(p.sizes)?p.sizes.map(g=>(g>=1000?(g/1000)+"kg":g+"g")+" — ₹"+Number((Number(p.price||0)*g/Number(p.priceBasisGrams||p.grams||1000)).toFixed(2)).toLocaleString("en-IN")):[],
      fixedPack:p.unit||((p.grams||"")+"g"),
      inStock:p.inStock!==false,
      description:p.desc||p.description||"",
      highlights:Array.isArray(p.highlights)?p.highlights:[]
    }));
  }
  function getProducts(){
    return Array.isArray(window.SURAJ_PRODUCTS) ? window.SURAJ_PRODUCTS : [];
  }
  function productPrice(p){
    try {
      if(typeof window.displayPrice==="function") return window.displayPrice(p);
      if(typeof window.priceFor==="function" && typeof window.defaultGrams==="function") return window.priceFor(p,window.defaultGrams(p));
    } catch(e) {}
    const grams=Number(p.grams||100);
    return "₹"+Number(p.price||0).toLocaleString("en-IN")+"/"+(p.unit||grams+"g");
  }
  function productLink(p){return "["+p.name+"](product.html?id="+encodeURIComponent(p.id)+")";}
  function productCardText(p){
    const sizes=Array.isArray(p.sizes)&&p.sizes.length ? "Pack sizes: "+p.sizes.map(g=>g>=1000?(g/1000)+"kg":g+"g").join(", ")+". " : "";
    const features=Array.isArray(p.highlights)&&p.highlights.length ? p.highlights.slice(0,3).join("; ") : (p.desc||"");
    return productLink(p)+" — "+productPrice(p)+". "+sizes+features;
  }
  function findProduct(query){
    const q=query.toLowerCase();
    const words=[
      ["premium-chai",["premium chai","premium tea","ctc","milk chai","milk tea","strong chai","regular chai","daily chai","everyday chai"]],
      ["dhaba-chai",["dhaba chai","dhaba"]],
      ["green-tea",["green tea"]],
      ["butterfly-pea",["butterfly pea","blue tea","blue flower","blue colour","blue color"]],
      ["hibiscus-flower",["hibiscus"]],
      ["chamomile-flower",["chamomile","camomile"]]
    ];
    for(const [id,terms] of words){
      if(terms.some(term=>q.includes(term))){
        const p=getProducts().find(x=>x.id===id);
        if(p)return p;
      }
    }
    return getProducts().find(p=>q.includes(String(p.name||"").toLowerCase()))||null;
  }
  function chooseByPreference(q){
    const ps=getProducts().filter(p=>p.inStock!==false);
    if(/strong|kadak|milk|doodh|regular|daily|ctc|masala/.test(q)) return ps.find(p=>p.id==="premium-chai");
    if(/blue|colour|color|flower|floral|lemon|purple/.test(q)) return ps.find(p=>p.id==="butterfly-pea");
    if(/light|lighter|green|refresh/.test(q)) return ps.find(p=>p.id==="green-tea");
    if(/evening|calm|gentle|herbal/.test(q)) return ps.find(p=>p.id==="chamomile-flower");
    if(/tart|tangy|red|sour/.test(q)) return ps.find(p=>p.id==="hibiscus-flower");
    return null;
  }
  function answerFor(raw){
    const q=raw.toLowerCase().replace(/[’']/g,"'");
    const ps=getProducts();
    const available=ps.filter(p=>p.inStock!==false);
    if(/order status|track( my| an| the)? order|where is my order|delivery status|my order|order update/.test(q)){
      return "Of course! You can securely check your order and delivery progress here: [Open Order Status](my-orders.html). Sign in using the same email address you used when placing your order.";
    }
    if(/late|refund|return|damaged|missing|complaint|payment|cancel/.test(q)){
      return "For help with a delivery issue, cancellation or payment question, please contact our team on [WhatsApp](https://wa.me/919942995694). You can also check your latest order progress on [Order Status](my-orders.html).";
    }
    if(/human|person|staff|call|contact|whatsapp|team/.test(q)){
      return "You can speak directly with the Suraj Kiran team on [WhatsApp](https://wa.me/919942995694), or email info@surajkiran.in.";
    }
    if(/price|cost|rate|how much|pack size|size|weight|gram|kg|quantity/.test(q)){
      const p=findProduct(q);
      if(p)return productCardText(p);
      return "Here are the products currently listed in our website catalogue:\n\n"+available.map(productCardText).join("\n\n")+"\n\nChoose a product to see its available pack options.";
    }
    const p=findProduct(q);
    if(p){
      if(/prepare|brew|make|how to|use|recipe|lemon/.test(q)){
        const prep={
          "premium-chai":"For 1 cup (about 150 ml): take 2 g tea and add it to water in a saucepan. Bring to a boil, add milk and sugar to your taste, simmer for 2–3 minutes, then strain into your cup. Simmer a little longer for stronger chai.",
          "butterfly-pea":"For 1 cup (about 150 ml): take 2 g Butterfly Pea Flower tea. Add it to freshly boiled water and let it steep for 5 minutes. Strain into your cup and enjoy. Add a little lemon if you like—the blue infusion can turn purple.",
          "green-tea":"For 1 cup (about 150 ml): use 2 g green tea. Pour hot water (not vigorously boiling) over the leaves, steep for 2–3 minutes, then strain into your cup. Enjoy without milk; adjust steeping time to taste.",
          "hibiscus-flower":"For 1 cup (about 150 ml): use 2 g Hibiscus Flower tea. Add it to freshly boiled water, wait 5 minutes, then strain into your cup. Enjoy warm or let it cool for an iced infusion.",
          "chamomile-flower":"For 1 cup (about 150 ml): use 2 g Chamomile Flower tea. Add it to freshly boiled water, wait 5 minutes, then strain into your cup. Enjoy warm, without milk.",
          "dhaba-chai":"For 1 cup: take 2 g tea, boil it with water, add milk and sugar to your taste, simmer for 2–3 minutes, then strain into your cup."
        };
        return prep[p.id]||"Please check the preparation guidance on the pack, or ask our team on WhatsApp.";
      }
      return productCardText(p)+"\n\n"+(p.description||p.desc||"Ask me if you'd like preparation tips or help choosing a pack.");
    }
    if(/choose|recommend|suggest|which tea|best tea|help me choose|like|prefer|floral infusion|evening flower tea/.test(q)){
      const recommended=chooseByPreference(q);
      if(recommended)return "Based on that preference, I'd suggest "+productCardText(recommended)+"\n\nWould you like to see its pack options?";
      return "I'd be happy to help you choose! What kind of tea do you prefer?\n\n• Strong, traditional milk chai\n• A light green tea\n• A colourful floral infusion\n• A gentle evening flower tea";
    }
    if(/benefit|importance|good for|healthy|health|cure|treat|medicine|weight loss|detox/.test(q)){
      return "I can explain each tea's taste, aroma and preparation, but I won't make medical or disease-treatment claims. For example, Butterfly Pea Flower makes a naturally blue infusion, while Premium Chai is designed for traditional milk tea. Which product would you like to know about?";
    }
    if(/hello|hi\b|namaste|hey|good morning|good evening/.test(q)){
      return "Namaste! 🌿 Welcome to Suraj Kiran. I can help you explore our teas, compare pack sizes and prices, explain preparation, or connect you with our team. What would you like to know?";
    }
    if(/all product|all tea|catalog|collection|what do you sell|products/.test(q)){
      return "Here are the teas currently listed on our website:\n\n"+available.map(productCardText).join("\n\n")+"\n\nTap any product name to explore it.";
    }
    return "I can help with our tea products, prices, pack sizes, taste, preparation and shopping. Try asking “Which tea is good for milk chai?”, “How do I prepare Butterfly Pea Flower tea?” or “Show me product prices”. For order-specific help, contact [Suraj Kiran on WhatsApp](https://wa.me/919942995694).";
  }
  function choiceSet(prompt){
    const q=prompt.toLowerCase();
    if(/which suraj kiran tea|which tea would you like to prepare|how do i prepare it/.test(q)){
      return [
        ["Strong milk chai","How do I prepare Premium Chai / strong milk chai?"],
        ["Green tea","How do I prepare green tea?"],
        ["Butterfly Pea Flower tea","How do I prepare Butterfly Pea Flower tea?"],
        ["Hibiscus Flower tea","How do I prepare Hibiscus Flower tea?"],
        ["Chamomile Flower tea","How do I prepare Chamomile Flower tea?"]
      ];
    }
    if(/what kind of tea do you enjoy|help me choose|help you choose/.test(q)){
      return [
        ["Strong, traditional milk chai","I prefer strong traditional milk chai"],
        ["Light green tea","I prefer a light green tea"],
        ["Colourful floral infusion","I prefer a colourful floral infusion"],
        ["Gentle evening flower tea","I prefer a gentle evening flower tea"]
      ];
    }
    return [];
  }
  function ask(text){
    const trimmed=text.trim();if(!trimmed)return;
    addMessage("user",trimmed);
    input.value="";
    send.disabled=true;send.textContent="…";
    addMessage("bot",answerFor(trimmed));
    const choices=choiceSet(trimmed);
    if(choices.length){
      const group=$("div","sk-ai-options");
      choices.forEach(([label,value])=>{
        const b=$("button","",label);b.type="button";
        b.addEventListener("click",()=>ask(value));
        group.append(b);
      });
      feed.append(group);
    }
    send.disabled=false;send.textContent="Send";feed.scrollTop=feed.scrollHeight;
  }
  launcher.addEventListener("click",()=>panel.classList.contains("open")?shut():open());
  close.addEventListener("click",shut);
  form.addEventListener("submit",e=>{e.preventDefault();void ask(input.value);});
  [["Help me choose a tea","I'd love to help you choose. What kind of tea do you enjoy?"],["How do I prepare it?","Which Suraj Kiran tea would you like to prepare?"],["Check delivery status","Check my delivery status"]].forEach(([label,prompt])=>{const b=$("button","",label);b.type="button";b.addEventListener("click",()=>void ask(prompt));quick.append(b);});
  addMessage("bot","Namaste! Welcome to Suraj Kiran. 🌿\nI can help you explore our teas, compare prices and pack sizes, learn how to prepare them, or get shopping support. What would you like to know?");
})();
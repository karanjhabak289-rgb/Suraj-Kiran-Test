(() => {
  if (window.__SURAJ_ASSISTANT_READY__) return;
  window.__SURAJ_ASSISTANT_READY__ = true;
  const cfg = window.SURAJ_SUPABASE_CONFIG || {};
  const endpoint = cfg.url ? cfg.url.replace(/\/$/, "") + "/functions/v1/suraj-ai" : "";
  const messages = [];
  const $ = (tag, cls, text) => { const n=document.createElement(tag); if(cls)n.className=cls; if(text!==undefined)n.textContent=text; return n; };
  const style = document.createElement("style");
  style.textContent = `
    .sk-ai-launcher{position:fixed;right:22px;bottom:22px;z-index:9998;border:0;border-radius:999px;background:#174b35;color:#fff;padding:14px 19px;font:600 14px Inter,Arial,sans-serif;box-shadow:0 8px 28px #102e2038;cursor:pointer}
    .sk-ai-launcher:hover{background:#0e3828}.sk-ai-panel{position:fixed;right:22px;bottom:84px;z-index:9999;width:min(390px,calc(100vw - 28px));height:min(590px,calc(100vh - 115px));display:none;flex-direction:column;background:#fffdf7;border:1px solid #ded9c9;border-radius:18px;box-shadow:0 18px 55px #102e2038;overflow:hidden;font-family:Inter,Arial,sans-serif;color:#183d2d}
    .sk-ai-panel.open{display:flex}.sk-ai-head{background:#174b35;color:#fff;padding:16px;display:flex;align-items:center;justify-content:space-between;gap:12px}.sk-ai-head strong{display:block;font-family:Georgia,serif;font-size:18px}.sk-ai-head small{display:block;color:#e1e9df;margin-top:4px;font-size:11px}.sk-ai-close{border:0;background:transparent;color:#fff;font-size:25px;cursor:pointer}
    .sk-ai-messages{padding:14px;flex:1;overflow:auto;display:flex;flex-direction:column;gap:10px;background:#fbf9f1}.sk-ai-msg{max-width:90%;padding:11px 13px;border-radius:13px;font-size:13px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}.sk-ai-msg.bot{align-self:flex-start;background:#fff;border:1px solid #e8e3d7}.sk-ai-msg.user{align-self:flex-end;background:#e7eee6;color:#183d2d}.sk-ai-msg a{color:#176044;font-weight:600;text-decoration:underline}
    .sk-ai-quick{display:flex;gap:7px;flex-wrap:wrap;padding:0 12px 10px;background:#fbf9f1}.sk-ai-quick button{border:1px solid #cbd8cd;border-radius:999px;background:#fff;padding:7px 10px;color:#174b35;font-size:11px;cursor:pointer}
    .sk-ai-form{display:flex;gap:8px;padding:12px;border-top:1px solid #e6e0d3;background:#fff}.sk-ai-input{min-width:0;flex:1;border:1px solid #d8d4c8;border-radius:10px;padding:11px;font:13px Inter,Arial,sans-serif;outline-color:#174b35}.sk-ai-send{border:0;border-radius:10px;background:#174b35;color:white;padding:0 15px;font-weight:600;cursor:pointer}.sk-ai-send:disabled{opacity:.55;cursor:wait}.sk-ai-note{padding:0 13px 10px;background:#fff;color:#777;font-size:10px}
    @media(max-width:560px){.sk-ai-launcher{right:14px;bottom:14px}.sk-ai-panel{right:10px;bottom:76px;width:calc(100vw - 20px);height:min(600px,calc(100vh - 95px))}}
  `;
  document.head.appendChild(style);
  const launcher=$("button","sk-ai-launcher","Ask Suraj AI ✦"); launcher.type="button"; launcher.setAttribute("aria-expanded","false");
  const panel=$("section","sk-ai-panel"); panel.setAttribute("aria-label","Suraj Kiran AI shopping assistant");
  const head=$("header","sk-ai-head"); const heading=$("div"); heading.append($("strong","","Suraj Kiran Assistant"),$("small","","Tea advice · Product help · Shopping support"));
  const close=$("button","sk-ai-close","×");close.type="button";close.setAttribute("aria-label","Close assistant");head.append(heading,close);
  const feed=$("div","sk-ai-messages");feed.setAttribute("aria-live","polite");
  const quick=$("div","sk-ai-quick");
  const form=$("form","sk-ai-form");const input=$("input","sk-ai-input");input.placeholder="Ask me anything about our teas…";input.maxLength=1200;input.autocomplete="off";input.setAttribute("aria-label","Your message");
  const send=$("button","sk-ai-send","Send");send.type="submit";form.append(input,send);
  const note=$("div","sk-ai-note","Please don't share OTPs, passwords or payment PINs.");
  panel.append(head,feed,quick,form,note);document.body.append(launcher,panel);
  function linkify(node,text){
    const pattern=/\[([^\]]+)\]\((product\.html\?id=[a-z0-9-]+|https:\/\/wa\.me\/919942995694)\)/gi;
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
  function open(){panel.classList.add("open");launcher.setAttribute("aria-expanded","true");input.focus();}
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
  async function ask(text){
    const trimmed=text.trim();if(!trimmed)return;
    addMessage("user",trimmed);messages.push({role:"user",content:trimmed});
    input.value="";send.disabled=true;send.textContent="…";
    const waiting=addMessage("bot","One moment, I'm checking that for you…");
    try{
      if(!endpoint||!cfg.publishableKey)throw new Error("The assistant connection has not been configured yet. Please contact us on WhatsApp: +91 99429 95694.");
      const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json","apikey":cfg.publishableKey},body:JSON.stringify({messages,catalogue:catalogue()})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"The assistant is temporarily unavailable.");
      waiting.textContent="";linkify(waiting,data.reply||"Sorry, I couldn't prepare a reply.");
      messages.push({role:"assistant",content:data.reply||""});
      if(messages.length>12)messages.splice(0,messages.length-12);
    }catch(error){waiting.textContent=error.message||"Sorry, something went wrong. Please try again.";}
    finally{send.disabled=false;send.textContent="Send";input.focus();feed.scrollTop=feed.scrollHeight;}
  }
  launcher.addEventListener("click",()=>panel.classList.contains("open")?shut():open());
  close.addEventListener("click",shut);
  form.addEventListener("submit",e=>{e.preventDefault();void ask(input.value);});
  [["Help me choose a tea","I'd love to help you choose. What kind of tea do you enjoy?"],["How do I prepare it?","Which Suraj Kiran tea would you like to prepare?"]].forEach(([label,prompt])=>{const b=$("button","",label);b.type="button";b.addEventListener("click",()=>void ask(prompt));quick.append(b);});
  addMessage("bot","Namaste! Welcome to Suraj Kiran. 🌿\nI can help you choose a tea, understand its taste and preparation, compare pack sizes, or find help with an order. What would you like to know?");
})();
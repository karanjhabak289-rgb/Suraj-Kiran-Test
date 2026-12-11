(() => {
  const $=id=>document.getElementById(id),cfg=window.SURAJ_SUPABASE_CONFIG;
  const login=$("loginPanel"),app=$("historyApp"),msg=$("loginMessage"),btn=$("loginButton");
  if(!cfg?.url||!cfg?.publishableKey||!window.supabase?.createClient){msg.textContent="Supabase connection is not configured.";btn.disabled=true;return;}
  const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
  const ADMIN_SESSION_KEY="suraj-admin-session-expiry:"+cfg.url;
  const ADMIN_SESSION_MS=12*60*60*1000;
  function readAdminExpiry(){try{return Number(localStorage.getItem(ADMIN_SESSION_KEY))||0;}catch(_){return 0;}}
  function writeAdminExpiry(){try{localStorage.setItem(ADMIN_SESSION_KEY,String(Date.now()+ADMIN_SESSION_MS));return true;}catch(_){return false;}}
  function clearAdminExpiry(){try{localStorage.removeItem(ADMIN_SESSION_KEY);}catch(_){}}
  async function expireAdminSession(message="Admin session expired. Please sign in again."){clearAdminExpiry();await db.auth.signOut({scope:"local"});signedOut(message);}
  function enforceAdminExpiry(){if(!app.hidden&&(!readAdminExpiry()||Date.now()>=readAdminExpiry()))void expireAdminSession();}
  window.setInterval(enforceAdminExpiry,30000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)enforceAdminExpiry();});
  const esc=v=>String(v??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  let products=[],movements=[];
  const day=v=>{const d=new Date(v);return Number.isNaN(d.getTime())?"":[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");};
  const moneyInt=v=>(Number(v)||0).toLocaleString("en-IN");
  let orderItems=[];
  function skuPackGrams(value){
    const match=String(value||"").trim().match(/-(\\d+)(G|KG)$/i);
    if(!match)return 0;
    return Number(match[1])*(match[2].toUpperCase()==="KG"?1000:1);
  }
  function movementSku(m,p){
    let recorded=String(m.sku||"").trim();
    let grams=Number(m.pack_grams||0)||skuPackGrams(recorded);
    if(!recorded||!grams){
      const match=String(m.reason||"").match(/Order\\s+([0-9a-f-]{36})/i);
      if(match){
        const orderId=match[1].toLowerCase(),change=Math.abs(Number(m.quantity_change)||0);
        const candidates=orderItems.filter(item=>String(item.order_id).toLowerCase()===orderId&&item.product_id===m.product_id&&item.sku);
        const matches=candidates.filter(item=>{
          const sku=String(item.sku).toUpperCase(),packGrams=Number(item.pack_grams||0)||skuPackGrams(sku),quantity=Number(item.quantity)||0;
          if(!packGrams||!quantity)return false;
          const stockUnits=sku.startsWith("SK-CTC-PREMIUM")?(packGrams/250)*quantity:quantity;
          return stockUnits===change;
        });
        if(matches.length===1){recorded=String(matches[0].sku).trim();grams=Number(matches[0].pack_grams||0)||skuPackGrams(recorded);}
      }
    }
    if(!recorded)recorded=String(p?.sku||"").trim();
    if(!recorded)return "—";
    if(!grams)return recorded;
    const size=grams%1000===0?(grams/1000)+"KG":grams+"G";
    return recorded.replace(/-(?:[0-9]+G|[0-9]+KG)$/i,"")+"-"+size;
  }
  function signedOut(t=""){login.hidden=false;app.hidden=true;msg.textContent=t;}
  async function verify(session,justSignedIn=false){
    if(!session?.user){signedOut();return;}
    if(!justSignedIn&&(!readAdminExpiry()||Date.now()>=readAdminExpiry())){await expireAdminSession("Your 12-hour admin login has expired. Please sign in again.");return;}
    const {data,error}=await db.rpc("is_admin");
    if(error||data!==true){clearAdminExpiry();await db.auth.signOut({scope:"local"});signedOut("This account is not authorised.");return;}
    if(justSignedIn&&!writeAdminExpiry()){await db.auth.signOut({scope:"local"});signedOut("Secure session storage is unavailable. Please enable browser storage and try again.");return;}
    login.hidden=true;app.hidden=false;$("signedInAs").textContent="Signed in as "+session.user.email+" · Session expires in 12 hours";await load();
  }
  async function fetchAll(table,select,orderCol){
    let out=[],from=0,batch;
    do{const r=await db.from(table).select(select).order(orderCol,{ascending:false}).range(from,from+999);if(r.error)throw r.error;batch=r.data||[];out.push(...batch);from+=batch.length;}while(batch.length===1000);
    return out;
  }
  async function load(){
    $("status").textContent="Loading complete stock movement history…";
    try{
      [products,movements,orderItems]=await Promise.all([
        db.from("products").select("id,name,sku,grams,weight_grams,stock_quantity,is_active,in_stock").order("name",{ascending:true}).then(r=>{if(r.error)throw r.error;return r.data||[];}),
        fetchAll("stock_movements","product_id,quantity_change,reason,created_at,sku,pack_grams","created_at").catch(async error=>{if(/sku|pack_grams|column .*does not exist/i.test(error.message||""))return fetchAll("stock_movements","product_id,quantity_change,reason,created_at","created_at");throw error;}),
        db.from("order_items").select("order_id,product_id,quantity,sku,pack_grams").then(r=>{if(r.error && /sku|pack_grams|column .*does not exist/i.test(r.error.message||""))return db.from("order_items").select("order_id,product_id,quantity").then(x=>{if(x.error)throw x.error;return x.data||[];});if(r.error)throw r.error;return r.data||[];})
      ]);
      const sel=$("productFilter"),prev=sel.value;
      sel.innerHTML='<option value="">All products</option>'+products.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join("");
      if(products.some(p=>p.id===prev))sel.value=prev;
      render();
    }catch(e){$("status").textContent="Could not load stock history: "+e.message;$("historyBody").innerHTML='<tr><td colspan="5">Stock history could not be loaded.</td></tr>';}
  }
  function filtered(){
    const pid=$("productFilter").value,from=$("fromDate").value,to=$("toDate").value;
    if(from&&to&&from>to){$("status").textContent="Invalid date range: From date must be on or before To date.";return null;}
    return movements.filter(m=>{const d=day(m.created_at);return(!pid||m.product_id===pid)&&(!from||d>=from)&&(!to||d<=to);});
  }
  function render(){
    const selected=filtered();if(!selected)return;
    const pid=$("productFilter").value,visible=products.filter(p=>!pid||p.id===pid);
    $("productCount").textContent=visible.length;
    $("recordCount").textContent=selected.length;
    $("stockTotal").textContent=moneyInt(visible.reduce((s,p)=>s+(Number(p.stock_quantity)||0),0));
    $("zeroCount").textContent=visible.filter(p=>(Number(p.stock_quantity)||0)===0).length;
    $("historyBody").innerHTML=selected.length?selected.map(m=>{
      const p=products.find(x=>x.id===m.product_id),n=Number(m.quantity_change)||0;
      return '<tr><td>'+esc(new Date(m.created_at).toLocaleString("en-IN"))+'</td><td>'+esc(p?.name||"Unknown product")+'</td><td>'+esc(movementSku(m,p))+'</td><td class="'+(n>0?"movement-positive":"movement-negative")+'">'+(n>0?"+":"")+n+'</td><td>'+esc(m.reason||"")+'</td></tr>';
    }).join(""):'<tr><td colspan="5">No stock movements match these filters.</td></tr>';
    $("status").textContent="Showing "+selected.length+" matching movement record(s) from "+movements.length+" total records.";
  }
  function exportExcel(){
    if(!window.XLSX){$("status").textContent="Excel library did not load. Refresh and try again.";return;}
    const selected=filtered();if(!selected)return;
    const pid=$("productFilter").value,from=$("fromDate").value,to=$("toDate").value,visible=products.filter(p=>!pid||p.id===pid);
    const totals=new Map();
    selected.forEach(m=>{const t=totals.get(m.product_id)||{in:0,out:0,net:0};const n=Number(m.quantity_change)||0;if(n>0)t.in+=n;if(n<0)t.out+=Math.abs(n);t.net+=n;totals.set(m.product_id,t);});
    const balanceRows=visible.map(p=>{
      const t=totals.get(p.id)||{in:0,out:0,net:0},current=Number(p.stock_quantity)||0;
      const netSinceFrom=from?movements.filter(m=>m.product_id===p.id&&day(m.created_at)>=from).reduce((s,m)=>s+(Number(m.quantity_change)||0),0):null;
      const opening=from?current-netSinceFrom:"";
      return {"Product":p.name,"SKU":p.sku||"","Pack weight (g)":p.grams||p.weight_grams||"","Opening stock (derived units)":opening,"Period stock in":t.in,"Period stock out":t.out,"Net movement":t.net,"Closing stock (derived units)":from?opening+t.net:"","Current stock":current,"Visibility":p.is_active?"Active":"Hidden","Website in-stock":p.in_stock===false?"No":"Yes"};
    });
    const movementRows=selected.map(m=>{const p=products.find(x=>x.id===m.product_id);return {"Date & time":new Date(m.created_at).toLocaleString("en-IN"),"Product":p?.name||"Unknown product","SKU":movementSku(m,p),"Quantity change":Number(m.quantity_change)||0,"Reason":m.reason||""};});
    const dailyMap=new Map();
    selected.forEach(m=>{const d=day(m.created_at),p=products.find(x=>x.id===m.product_id),key=d+"|"+(p?.name||"Unknown product");const t=dailyMap.get(key)||{"Date":d,"Product":p?.name||"Unknown product","Stock in":0,"Stock out":0,"Net":0};const n=Number(m.quantity_change)||0;if(n>0)t["Stock in"]+=n;if(n<0)t["Stock out"]+=Math.abs(n);t.Net+=n;dailyMap.set(key,t);});
    const wb=XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(balanceRows),"Stock Summary");
    XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet([...dailyMap.values()]),"Daily Movement");
    XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(movementRows),"Stock Movements");
    XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet([{"Report generated":new Date().toLocaleString("en-IN"),"Product filter":visible.length===1?visible[0].name:"All products","From date":from||"All","To date":to||"All","Records exported":movementRows.length,"Balance note":"Opening and closing balances are derived from current stock and recorded movement history. Historical ledger completeness should be reconciled before relying on derived balances."}]),"Report Details");
    XLSX.writeFile(wb,"Suraj-Kiran-Stock-Movement-"+new Date().toISOString().slice(0,10)+".xlsx");
    $("status").textContent="Excel report downloaded · "+selected.length+" movement records.";
  }
  $("loginForm").addEventListener("submit",async e=>{e.preventDefault();btn.disabled=true;btn.textContent="Signing in…";const {data,error}=await db.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});if(error)signedOut("Sign-in failed. Check your details.");else await verify(data.session,true);btn.disabled=false;btn.textContent="Sign in securely";});
  $("togglePassword").addEventListener("click",()=>{const p=$("password"),show=p.type==="password";p.type=show?"text":"password";$("togglePassword").textContent=show?"Hide":"Show";});
  $("refresh").addEventListener("click",load);$("export").addEventListener("click",exportExcel);
  ["productFilter","fromDate","toDate"].forEach(id=>$(id).addEventListener("change",render));
  $("signOut").addEventListener("click",async()=>{clearAdminExpiry();await db.auth.signOut({scope:"local"});signedOut();});
  db.auth.getSession().then(({data})=>{if(data.session)verify(data.session);});
})();
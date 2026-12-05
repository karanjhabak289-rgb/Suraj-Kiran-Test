(() => {
  const $=id=>document.getElementById(id);
  const cfg=window.SURAJ_SUPABASE_CONFIG;
  const login=$("loginPanel"),app=$("ordersApp"),message=$("loginMessage"),loginBtn=$("loginButton");
  if(!cfg?.url||!cfg?.publishableKey||!window.supabase?.createClient){message.textContent="Supabase connection is not configured.";loginBtn.disabled=true;return;}
  const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false}});
  const esc=v=>String(v??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money=v=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(Number(v)||0);
  const date=v=>v?new Date(v).toLocaleString("en-IN"):"—";
  let rows=[],items=[];
  function dispatchSku(item){
    const grams=Number(item.pack_grams||0),qty=Math.max(1,Math.floor(Number(item.quantity)||1));
    if(!/premium chai/i.test(item.product_name||""))return (item.sku||"SKU not recorded")+" × "+qty;
    if(grams===250&&qty===2)return "SK-CTC-PREMIUM-500G × 1";
    if(grams===250&&qty===4)return "SK-CTC-PREMIUM-1KG × 1";
    if(grams===250&&qty===6)return "SK-CTC-PREMIUM-250G × 6";
    if(grams===500&&qty===2)return "SK-CTC-PREMIUM-1KG × 1";
    if(grams===500&&qty===4)return "SK-CTC-PREMIUM-1KG × 2";
    const sku=grams===250?"SK-CTC-PREMIUM-250G":grams===500?"SK-CTC-PREMIUM-500G":grams===1000?"SK-CTC-PREMIUM-1KG":(item.sku||"Pack size not recorded");
    return sku+" × "+qty;
  }
  function signedOut(msg=""){login.hidden=false;app.hidden=true;message.textContent=msg;}
  async function verify(session){
    if(!session?.user){signedOut();return;}
    const {data,error}=await db.rpc("is_admin");
    if(error||data!==true){await db.auth.signOut();signedOut("This account is not authorised.");return;}
    login.hidden=true;app.hidden=false;$("signedInAs").textContent="Signed in as "+session.user.email;await load();
  }
  async function fetchAll(table,select,orderCol){
    let out=[],from=0,step=1000;
    while(true){
      const {data,error}=await db.from(table).select(select).order(orderCol,{ascending:false}).range(from,from+step-1);
      if(error)throw error;
      out=out.concat(data||[]);
      if(!data||data.length<step)break;
      from+=step;
    }
    return out;
  }
  async function load(){
    $("status").textContent="Loading all orders…";$("ordersBody").innerHTML='<tr><td colspan="8">Loading…</td></tr>';
    try{
      rows=await fetchAll("orders","id,customer_id,customer_email,customer_name,phone,full_address,postal_code,total_amount,cod_charge,payment_method,order_status,payment_status,cancellation_requested_at,created_at","created_at");
      const ids=rows.map(o=>o.id);items=[];
      for(let i=0;i<ids.length;i+=100){
        const batch=ids.slice(i,i+100);
        let result=await db.from("order_items").select("id,order_id,product_id,product_name,quantity,unit_price,sku,pack_grams,created_at").in("order_id",batch).order("created_at",{ascending:true});
        if(result.error&&/sku|pack_grams/i.test(result.error.message||"")){
          result=await db.from("order_items").select("id,order_id,product_id,product_name,quantity,unit_price,created_at").in("order_id",batch).order("created_at",{ascending:true});
        }
        if(result.error)throw result.error;items=items.concat(result.data||[]);
      }
      $("status").textContent=rows.length+" orders loaded · "+items.length+" order items";
      render();
    }catch(e){$("status").textContent="Could not load orders: "+e.message;$("ordersBody").innerHTML='<tr><td colspan="8">Orders could not be loaded.</td></tr>';}
  }
  function render(){
    const q=$("search").value.trim().toLowerCase(),st=$("statusFilter").value;
    const filtered=rows.filter(o=>(!st||o.order_status===st)&&(!q||[o.customer_name,o.customer_email,o.phone,o.full_address,o.id].some(v=>String(v||"").toLowerCase().includes(q))));
    $("count").textContent=filtered.length+" of "+rows.length+" orders";
    $("ordersBody").innerHTML=filtered.length?filtered.map(o=>{
      const oi=items.filter(i=>i.order_id===o.id);
      return '<tr><td><strong>'+esc(o.customer_name)+'</strong><br><small>'+esc(o.customer_email)+'</small><br><small>'+esc(o.phone)+'</small><br><small>'+esc(o.full_address)+(o.postal_code?' · PIN '+esc(o.postal_code):'')+'</small><br><small class="muted">'+esc(o.id)+'</small></td><td>'+money(o.total_amount)+'<br><small>COD fee: '+money(o.cod_charge??0)+'</small></td><td><span class="pill">'+esc(o.order_status)+'</span></td><td><strong>'+esc(o.payment_method||"COD")+'</strong><br><small>'+esc(o.payment_status||"Pending")+'</small></td><td>'+date(o.created_at)+'</td><td>'+oi.length+' line(s)<br><small>'+oi.map(i=>esc(i.product_name)+"<br><small>"+esc(dispatchSku(i))+"</small>").join("<br>")+'</small></td></tr>';
    }).join(""):'<tr><td colspan="6">No matching orders found.</td></tr>';
  }
  function exportExcel(){
    if(!window.XLSX){$("status").textContent="Excel library did not load. Refresh and try again.";return;}
    const orderRows=rows.map(o=>({"Order ID":o.id,"Customer":o.customer_name,"Email":o.customer_email,"Phone":o.phone,"Address":o.full_address,"PIN":o.postal_code,"Subtotal / Total":Number(o.total_amount||0),"COD Fee":Number(o.cod_charge||0),"Payment Method":o.payment_method,"Payment Status":o.payment_status,"Order Status":o.order_status,"Created At":o.created_at,"Cancellation Requested At":o.cancellation_requested_at||""}));
    const itemRows=items.map(i=>({"Order ID":i.order_id,"Product":i.product_name,"Dispatch SKU":dispatchSku(i),"Original Quantity":i.quantity,"Unit Price":Number(i.unit_price||0),"Line Total":Number(i.quantity||0)*Number(i.unit_price||0),"Created At":i.created_at}));
    const wb=XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(orderRows),"All Orders");
    XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(itemRows),"Order Items");
    XLSX.writeFile(wb,"Suraj-Kiran-All-Orders.xlsx");
    $("status").textContent="Excel downloaded · "+rows.length+" orders and "+items.length+" item lines.";
  }
  $("loginForm").addEventListener("submit",async e=>{e.preventDefault();loginBtn.disabled=true;loginBtn.textContent="Signing in…";const {data,error}=await db.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});if(error)signedOut("Sign-in failed. Check your details.");else await verify(data.session);loginBtn.disabled=false;loginBtn.textContent="Sign in securely";});
  $("togglePassword").addEventListener("click",()=>{const p=$("password"),show=p.type==="password";p.type=show?"text":"password";$("togglePassword").textContent=show?"Hide":"Show";});
  $("refresh").addEventListener("click",load);$("export").addEventListener("click",exportExcel);$("search").addEventListener("input",render);$("statusFilter").addEventListener("change",render);
  $("signOut").addEventListener("click",async()=>{await db.auth.signOut();signedOut();});
  db.auth.getSession().then(({data})=>{if(data.session)verify(data.session);});
})();
(() => {
  const $=id=>document.getElementById(id);
  const cfg=window.SURAJ_SUPABASE_CONFIG;
  const login=$("loginPanel"),app=$("ordersApp"),message=$("loginMessage"),loginBtn=$("loginButton");
  if(!cfg?.url||!cfg?.publishableKey||!window.supabase?.createClient){message.textContent="Supabase connection is not configured.";loginBtn.disabled=true;return;}
  const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false}});
  const esc=v=>String(v??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money=v=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(v)||0);
  const round=v=>Math.round((Number(v||0)+Number.EPSILON)*100)/100;
  const date=v=>v?new Date(v).toLocaleString("en-IN"):"—";
  let rows=[],items=[];
  function itemsFor(orderId){return items.filter(item=>item.order_id===orderId);}
  function orderDiscount(order){
    if(order.discount_total!==undefined&&order.discount_total!==null)return round(order.discount_total);
    return round(itemsFor(order.id).reduce((sum,item)=>sum+Number(item.discount_amount||0),0));
  }
  function breakdown(order){
    const payable=round(order.total_amount);
    const cod=round(order.cod_charge??0);
    const net=Math.max(0,round(payable-cod));
    const discount=orderDiscount(order);
    return {payable,cod,net,discount,original:round(net+discount)};
  }
  function dispatchSku(item){
    const grams=Number(item.pack_grams||0),qty=Math.max(1,Math.floor(Number(item.quantity)||1));
    const recordedSku=String(item.sku||"").trim();
    if(!recordedSku)return "SKU not recorded · quantity "+qty;
    if(!grams)return recordedSku+" × "+qty+" (pack size not recorded)";
    const baseSku=recordedSku.replace(/-(?:[0-9]+G|[0-9]+KG)$/i,"");
    const sizeCode=grams%1000===0?(grams/1000)+"KG":grams+"G";
    return baseSku+"-"+sizeCode+" × "+qty;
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
    $("status").textContent="Loading all orders…";$("ordersBody").innerHTML='<tr><td colspan="6">Loading…</td></tr>';
    try{
      try{
        rows=await fetchAll("orders","id,customer_id,customer_email,customer_name,phone,full_address,postal_code,total_amount,cod_charge,discount_total,payment_method,order_status,payment_status,cancellation_requested_at,created_at","created_at");
      }catch(e){
        if(!/discount_total/i.test(e.message||""))throw e;
        rows=await fetchAll("orders","id,customer_id,customer_email,customer_name,phone,full_address,postal_code,total_amount,cod_charge,payment_method,order_status,payment_status,cancellation_requested_at,created_at","created_at");
      }
      const ids=rows.map(o=>o.id);items=[];
      for(let i=0;i<ids.length;i+=100){
        const batch=ids.slice(i,i+100);
        let result=await db.from("order_items").select("id,order_id,product_id,product_name,quantity,unit_price,original_unit_price,discount_percent,discount_amount,sku,pack_grams,created_at").in("order_id",batch).order("created_at",{ascending:true});
        if(result.error&&/original_unit_price|discount_percent|discount_amount/i.test(result.error.message||"")){
          result=await db.from("order_items").select("id,order_id,product_id,product_name,quantity,unit_price,sku,pack_grams,created_at").in("order_id",batch).order("created_at",{ascending:true});
        }
        if(result.error&&/sku|pack_grams/i.test(result.error.message||"")){
          result=await db.from("order_items").select("id,order_id,product_id,product_name,quantity,unit_price,created_at").in("order_id",batch).order("created_at",{ascending:true});
        }
        if(result.error)throw result.error;
        items=items.concat(result.data||[]);
      }
      $("status").textContent=rows.length+" orders loaded · "+items.length+" order items";
      render();
    }catch(e){$("status").textContent="Could not load orders: "+e.message;$("ordersBody").innerHTML='<tr><td colspan="6">Orders could not be loaded.</td></tr>';}
  }
  function render(){
    const q=$("search").value.trim().toLowerCase(),st=$("statusFilter").value;
    const filtered=rows.filter(o=>(!st||o.order_status===st)&&(!q||[o.customer_name,o.customer_email,o.phone,o.full_address,o.id].some(v=>String(v||"").toLowerCase().includes(q))));
    $("count").textContent=filtered.length+" of "+rows.length+" orders";
    $("ordersBody").innerHTML=filtered.length?filtered.map(o=>{
      const oi=itemsFor(o.id),b=breakdown(o);
      const itemHtml=oi.map(i=>{
        const qty=Math.max(1,Number(i.quantity)||1),netUnit=round(i.unit_price);
        const originalUnit=round(i.original_unit_price??i.unit_price);
        const lineDiscount=round(i.discount_amount??Math.max(0,(originalUnit-netUnit)*qty));
        const priceNote=lineDiscount>0
          ? '<br><small>Was '+money(originalUnit*qty)+' · '+esc(Number(i.discount_percent)||0)+'% OFF · saved '+money(lineDiscount)+'</small>'
          : "";
        return esc(i.product_name)+"<br><small>"+esc(dispatchSku(i))+"</small><br><small>Net line total: "+money(netUnit*qty)+"</small>"+priceNote;
      }).join("<br>");
      const totalHtml='<strong>'+money(b.payable)+'</strong><br><small>Total payable</small><br><small>Original product subtotal: '+money(b.original)+'</small><br><small>Discount: -'+money(b.discount)+'</small><br><small>Discounted product subtotal: '+money(b.net)+'</small><br><small>COD fee: '+money(b.cod)+'</small>';
      return '<tr><td><strong>'+esc(o.customer_name)+'</strong><br><small>'+esc(o.customer_email)+'</small><br><small>'+esc(o.phone)+'</small><br><small>'+esc(o.full_address)+(o.postal_code?' · PIN '+esc(o.postal_code):'')+'</small><br><small class="muted">'+esc(o.id)+'</small></td><td>'+totalHtml+'</td><td><span class="pill">'+esc(o.order_status)+'</span></td><td><strong>'+esc(o.payment_method||"COD")+'</strong><br><small>'+esc(o.payment_status||"Pending")+'</small></td><td>'+date(o.created_at)+'</td><td>'+oi.length+' line(s)<br><small>'+itemHtml+'</small></td></tr>';
    }).join(""):'<tr><td colspan="6">No matching orders found.</td></tr>';
  }
  function exportExcel(){
    if(!window.XLSX){$("status").textContent="Excel library did not load. Refresh and try again.";return;}
    const orderRows=rows.map(o=>{
      const b=breakdown(o);
      return {"Order ID":o.id,"Customer":o.customer_name,"Email":o.customer_email,"Phone":o.phone,"Address":o.full_address,"PIN":o.postal_code,"Original Product Subtotal":b.original,"Festival Discount":b.discount,"Discounted Product Subtotal":b.net,"COD Charge":b.cod,"Total Payable":b.payable,"Payment Method":o.payment_method,"Payment Status":o.payment_status,"Order Status":o.order_status,"Created At":o.created_at,"Cancellation Requested At":o.cancellation_requested_at||""};
    });
    const itemRows=items.map(i=>{
      const qty=Math.max(1,Number(i.quantity)||1),netUnit=round(i.unit_price);
      const originalUnit=round(i.original_unit_price??i.unit_price);
      const lineDiscount=round(i.discount_amount??Math.max(0,(originalUnit-netUnit)*qty));
      return {"Order ID":i.order_id,"Product":i.product_name,"Dispatch SKU":dispatchSku(i),"Pack Size (g)":Number(i.pack_grams)||"","Quantity":qty,"Original Unit Price":originalUnit,"Discount Percent":Number(i.discount_percent)||0,"Discount Amount":lineDiscount,"Discounted Unit Price":netUnit,"Original Line Total":round(originalUnit*qty),"Discounted Line Total":round(netUnit*qty),"Created At":i.created_at};
    });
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
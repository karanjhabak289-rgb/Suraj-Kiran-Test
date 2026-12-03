(() => {
  const config=window.SURAJ_SUPABASE_CONFIG;
  const el=id=>document.getElementById(id);
  const loginPanel=el("loginPanel"),dashboardPanel=el("dashboardPanel"),loginForm=el("loginForm"),loginButton=el("loginButton"),loginMessage=el("loginMessage");
  const configured=config?.url&&!config.url.startsWith("YOUR_")&&config?.publishableKey&&!config.publishableKey.startsWith("YOUR_");
  if(!configured||!window.supabase?.createClient){loginMessage.textContent="Supabase connection is not configured.";loginButton.disabled=true;return;}
  const client=window.supabase.createClient(config.url,config.publishableKey);
  function signedOut(message=""){loginPanel.hidden=false;dashboardPanel.hidden=true;loginMessage.textContent=message;}
  const safe=(v)=>String(v??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money=v=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(Number(v)||0);
  const date=v=>v?new Date(v).toLocaleDateString("en-IN"):"—";
  async function loadDashboard(){
    el("dataStatus").textContent="Loading data with administrator permissions…";
    el("ordersError").hidden=true;el("productsError").hidden=true;
    const [all,pending,processing,delivered,orders,products]=await Promise.all([
      client.from("orders").select("id",{count:"exact",head:true}),
      client.from("orders").select("id",{count:"exact",head:true}).eq("order_status","Pending"),
      client.from("orders").select("id",{count:"exact",head:true}).eq("order_status","Processing"),
      client.from("orders").select("id",{count:"exact",head:true}).eq("order_status","Delivered"),
      client.from("orders").select("customer_name,phone,total_amount,order_status,payment_status,created_at").order("created_at",{ascending:false}).limit(10),
      client.from("products").select("name,sku,weight_grams,price,stock_quantity,is_active").order("name",{ascending:true})
    ]);
    const errors=[all.error,pending.error,processing.error,delivered.error,orders.error,products.error].filter(Boolean);
    if(errors.length){el("dataStatus").textContent="Some data could not be loaded. Check the table policies and column names.";console.error("Dashboard data errors:",errors.map(e=>e.message));}
    else el("dataStatus").textContent="Secure admin data loaded successfully.";
    el("totalOrders").textContent=all.count??"—";el("pendingOrders").textContent=pending.count??"—";el("processingOrders").textContent=processing.count??"—";el("deliveredOrders").textContent=delivered.count??"—";
    if(orders.error){el("ordersBody").innerHTML='<tr><td colspan="6">Orders could not be loaded.</td></tr>';el("ordersError").hidden=false;el("ordersError").textContent=orders.error.message;}
    else if(!orders.data?.length)el("ordersBody").innerHTML='<tr><td colspan="6">No orders found yet.</td></tr>';
    else el("ordersBody").innerHTML=orders.data.map(o=>'<tr><td>'+safe(o.customer_name)+'</td><td>'+safe(o.phone)+'</td><td>'+money(o.total_amount)+'</td><td><span class="pill">'+safe(o.order_status)+'</span></td><td><span class="pill">'+safe(o.payment_status)+'</span></td><td>'+date(o.created_at)+'</td></tr>').join("");
    if(products.error){el("productsBody").innerHTML='<tr><td colspan="6">Products could not be loaded.</td></tr>';el("productsError").hidden=false;el("productsError").textContent=products.error.message;}
    else if(!products.data?.length)el("productsBody").innerHTML='<tr><td colspan="6">No products found yet.</td></tr>';
    else el("productsBody").innerHTML=products.data.map(p=>'<tr><td>'+safe(p.name)+'</td><td>'+safe(p.sku)+'</td><td>'+safe(p.weight_grams)+' g</td><td>'+money(p.price)+'</td><td>'+safe(p.stock_quantity)+'</td><td><span class="pill '+(p.is_active?"good":"off")+'">'+(p.is_active?"Active":"Hidden")+'</span></td></tr>').join("");
  }
  async function verifyAdmin(session){
    if(!session?.user){signedOut();return;}
    el("dataStatus").textContent="Verifying administrator access…";
    const {data,error}=await client.rpc("is_admin");
    if(error||data!==true){await client.auth.signOut();signedOut("This account is not authorised for the admin panel.");if(error)console.error("Admin verification:",error.message);return;}
    loginPanel.hidden=true;dashboardPanel.hidden=false;el("signedInAs").textContent="Signed in as "+session.user.email;await loadDashboard();
  }
  loginForm.addEventListener("submit",async e=>{e.preventDefault();loginButton.disabled=true;loginButton.textContent="Signing in…";loginMessage.textContent="";
    const {data,error}=await client.auth.signInWithPassword({email:el("email").value.trim(),password:el("password").value});
    if(error){signedOut("Sign-in failed. Check your details and try again.");console.error(error.message);}else await verifyAdmin(data.session);
    loginButton.disabled=false;loginButton.textContent="Sign in securely";
  });
  el("refreshButton").addEventListener("click",loadDashboard);
  el("signOutButton").addEventListener("click",async()=>{await client.auth.signOut();signedOut();});
  client.auth.getSession().then(({data,error})=>{if(error){signedOut("Could not verify session. Please sign in again.");return;}if(data.session)void verifyAdmin(data.session);else signedOut();});
  client.auth.onAuthStateChange((_event,session)=>{if(!session)signedOut();});
})();
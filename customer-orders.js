(() => {
  const cfg=window.SURAJ_SUPABASE_CONFIG;
  const byId=id=>document.getElementById(id);
  const auth=byId("ordersAuth"), content=byId("ordersContent"), message=byId("ordersAuthMessage"), list=byId("ordersList");
  if(!cfg?.url||!cfg?.publishableKey||!window.supabase?.createClient){
    message.textContent="Order history is temporarily unavailable. Please try again later.";return;
  }
  const db=window.SURAJ_DB||(window.SURAJ_DB=window.supabase.createClient(cfg.url,cfg.publishableKey));
  const esc=v=>String(v??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money=v=>"₹"+Number(v||0).toLocaleString("en-IN",{maximumFractionDigits:2});
  const date=v=>v?new Date(v).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):"—";
  const stages=["Pending","Processing","Dispatched","Delivered"];
  function statusHtml(status){
    if(status==="Cancelled")return '<p class="order-cancelled">Order cancelled</p>';
    const current=Math.max(0,stages.indexOf(status));
    return '<div class="status-track" aria-label="Order status: '+esc(status)+'">'+stages.map((s,i)=>'<div class="status-step '+(i<current?'done':i===current?'current':'')+'">'+(i<current?'✓ ':'')+s+'</div>').join("")+'</div>';
  }
  async function loadOrders(user){
    auth.hidden=true;content.hidden=false;byId("ordersSignedIn").textContent="Signed in as "+user.email;
    list.innerHTML='<div class="orders-panel">Loading your orders…</div>';
    const {data:orders,error}=await db.from("orders")
      .select("id,customer_email,customer_name,phone,full_address,postal_code,total_amount,cod_charge,payment_method,payment_status,order_status,cancellation_message,cancellation_requested_at,created_at")
      .eq("customer_email",user.email).order("created_at",{ascending:false});
    if(error){
      list.innerHTML='<div class="orders-panel"><strong>We could not load your orders.</strong><p class="orders-message">'+esc(error.message)+'</p><p class="orders-message">The customer order-history database setup may still be pending. Please contact us if you need help.</p></div>';return;
    }
    if(!orders?.length){list.innerHTML='<div class="orders-panel"><span class="eyebrow">WELCOME TO OUR FAMILY</span><h2>No orders yet!</h2><p>Discover the wonderful taste of Suraj Kiran Tea and become a part of our family. Your perfect cup is waiting for you.</p><a class="btn btn-primary" href="products.html">Explore Our Teas</a></div>';return;}
    const cards=await Promise.all(orders.map(async order=>{
      const {data:items,error:itemError}=await db.from("order_items").select("product_name,quantity,unit_price").eq("order_id",order.id).order("created_at",{ascending:true});
      const cod=Number(order.cod_charge??40);
      const total=Number(order.total_amount||0);
      const subtotal=Math.max(0,total-cod);
      const itemHtml=itemError?'<p class="orders-message">Item details could not be loaded.</p>':(items||[]).map(item=>'<div class="order-line"><span>'+esc(item.product_name)+' × '+esc(item.quantity)+'</span><strong>'+money(Number(item.unit_price)*Number(item.quantity))+'</strong></div>').join("")||'<p class="orders-message">No item details found.</p>';
      const cancelAction = order.order_status==="Pending"
        ? '<button class="btn btn-ghost" type="button" data-cancel-order="'+esc(order.id)+'">Cancel order</button>'
        : order.order_status==="Processing"
          ? (order.cancellation_requested_at ? '<p class="orders-message">Cancellation request sent. Our team will review it.</p>' : '<button class="btn btn-ghost" type="button" data-cancel-order="'+esc(order.id)+'">Request cancellation</button>')
          : '';
      return '<article class="order-card"><div class="order-head"><div><strong>Order placed</strong><div>'+esc(date(order.created_at))+'</div><div class="order-id">Order ID: '+esc(order.id)+'</div></div><div><div class="order-total">'+money(total)+'</div><div class="order-id">Total due on delivery</div></div></div>'+statusHtml(order.order_status||"Pending")+(order.order_status==="Cancelled"?'<div class="orders-panel"><strong>Cancellation message</strong><p>'+esc(order.cancellation_message||"This order was cancelled.")+'</p></div>':'')+(order.cancellation_requested_at?'<p class="orders-message">Cancellation request sent. Our team will review it.</p>':'')+'<div class="order-lines"><strong>Items ordered</strong>'+itemHtml+'</div><div class="order-line"><span>Product subtotal</span><span>'+money(subtotal)+'</span></div><div class="order-line"><span>COD charge</span><span>'+money(cod)+'</span></div><div class="order-meta"><span>Payment: '+esc(order.payment_method||"Cash on Delivery")+'</span><span>Payment status: '+esc(order.payment_status||"Pending")+'</span></div><div class="order-address"><strong>Delivery address</strong><br>'+esc(order.customer_name)+' · '+esc(order.phone)+'<br>'+esc(order.full_address)+' · PIN '+esc(order.postal_code)+'</div>'+cancelAction+'</article>';
    }));
    list.innerHTML=cards.join("");
  }
  list.addEventListener("click",async event=>{
    const button=event.target.closest("[data-cancel-order]");
    if(!button)return;
    const orderId=button.dataset.cancelOrder;
    const requestMode=button.textContent.toLowerCase().includes("request");
    const promptText=requestMode
      ? "Send a cancellation request for this order?"
      : "Cancel this pending order?";
    if(!window.confirm(promptText))return;
    button.disabled=true;
    const {data,error}=await db.rpc("request_guest_order_cancellation",{p_order_id:orderId});
    if(error){button.disabled=false;window.alert("Could not process cancellation: "+error.message);return;}
    window.alert(data==="Cancelled"?"Your order has been cancelled.":"Your cancellation request has been sent to our team.");
    const {data:sessionData}=await db.auth.getSession();
    if(sessionData.session?.user)await loadOrders(sessionData.session.user);
  });
  byId("ordersEmailForm").addEventListener("submit",async event=>{
    event.preventDefault();const button=byId("ordersSendLink");button.disabled=true;message.textContent="Sending secure sign-in link…";
    const email=byId("ordersEmail").value.trim().toLowerCase();
    const redirectTo=window.location.href.split("#")[0].split("?")[0];
    const {error}=await db.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:redirectTo}});
    button.disabled=false;
    if(error){message.textContent="Could not send the email: "+error.message;return;}
    byId("ordersEmailForm").hidden=true;message.textContent="Sign-in link sent. Open your email and click the link on this device. Check Spam if it does not arrive.";
  });
  byId("ordersSignOut").addEventListener("click",async()=>{await db.auth.signOut();content.hidden=true;auth.hidden=false;byId("ordersEmailForm").hidden=false;byId("ordersEmailForm").reset();message.textContent="You have signed out.";});
  db.auth.getSession().then(({data,error})=>{
    if(error){message.textContent="Please request a new sign-in link.";return;}
    if(data.session?.user)void loadOrders(data.session.user);
  });
  db.auth.onAuthStateChange((_event,session)=>{if(session?.user)void loadOrders(session.user);});
})();
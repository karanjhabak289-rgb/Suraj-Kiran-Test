(() => {
  const root=document.getElementById("trackResult");
  const esc=v=>String(v??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money=v=>"₹"+Number(v||0).toLocaleString("en-IN",{maximumFractionDigits:2});
  const date=v=>v?new Date(v).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):"—";
  const token=new URLSearchParams(location.search).get("token")||"";
  if(token)history.replaceState(null,"",location.pathname);
  const cfg=window.SURAJ_SUPABASE_CONFIG;
  if(!token){root.innerHTML='<h2 class="track-error">Tracking link unavailable</h2><p>This link is missing or incomplete. Please open the latest tracking email from Suraj Kiran Tea.</p><a class="track-action" href="contact.html">Contact us</a>';return;}
  if(!cfg?.url||!cfg?.publishableKey||!window.supabase?.createClient){root.innerHTML='<p class="track-error">Order tracking is temporarily unavailable. Please try again later.</p>';return;}
  const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const stages=["Pending","Processing","Dispatched","Delivered"];
  const aliases={"Confirmed":"Processing","Shipped":"Dispatched","Out for Delivery":"Dispatched"};
  async function render(data){
    const o=data.order||{},status=o.order_status||"Pending",normal=aliases[status]||status,idx=stages.indexOf(normal);
    let statusView="";
    if(status==="Cancelled"||status==="Returned")statusView='<p class="track-error"><strong>'+esc(status)+'</strong></p>';
    else if(idx>=0)statusView='<div class="track-steps">'+stages.map((s,i)=>'<div class="track-step '+(i<idx?'done':i===idx?'current':'')+'">'+(i<idx?'✓ ':'')+s+'</div>').join("")+'</div>';
    else statusView='<p><strong>Current status:</strong> '+esc(status)+'</p>';
    const items=(data.items||[]).map(i=>'<div class="track-item"><span>'+esc(i.product_name)+' × '+esc(i.quantity)+'</span><strong>'+money(i.line_total)+'</strong></div>').join("");
    let reviewPanel="";
    if(status==="Delivered"&&o.payment_status==="Paid"){
      const names=[...new Set((data.items||[]).map(i=>i.product_name).filter(Boolean))];
      if(names.length){
        const {data:products}=await db.from("products").select("name,slug").in("name",names).eq("is_active",true);
        const links=(products||[]).map(p=>'<a class="review-product-link" href="product.html?id='+encodeURIComponent(p.slug)+'#customerReviews"><span>'+esc(p.name)+'</span><strong>Rate this tea <span aria-hidden="true">→</span></strong></a>').join("");
        reviewPanel='<section class="order-review-card"><span class="review-card-kicker">YOUR FEEDBACK MATTERS</span><h3>How did you enjoy your tea?</h3><p>Your order is complete. Open your personal order history to rate your purchase, write a comment and upload photos.</p><a class="review-product-link" href="my-orders.html"><span>My Orders</span><strong>Track &amp; review your purchase →</strong></a><p class="review-card-note">Sign in once with the email used for this order. Your order history will appear together in one place.</p></section>';
      }
    }else if(status==="Delivered"){
      reviewPanel='<section class="order-review-card"><span class="review-card-kicker">YOUR FEEDBACK MATTERS</span><h3>Enjoying your tea?</h3><p>You can rate your purchase once payment is marked as complete.</p></section>';
    }
    const deliveryInfo=o.delivery_method==="self"
      ? '<section class="delivery-card"><div class="delivery-card-top"><span class="delivery-icon">🚚</span><div><span class="delivery-kicker">PERSONAL DELIVERY</span><strong class="delivery-title">Your delivery partner</strong></div><span class="delivery-live">On the way</span></div><div class="delivery-person"><span class="delivery-avatar">'+esc((o.delivery_person_name||"S").trim().charAt(0).toUpperCase())+'</span><div><span class="delivery-label">DELIVERY PERSON</span><strong>'+esc(o.delivery_person_name||"Our delivery team")+'</strong></div></div>'+(o.delivery_person_phone?'<a class="delivery-call" href="tel:'+esc(o.delivery_person_phone)+'"><span>☎</span><span>Call delivery person</span><strong>'+esc(o.delivery_person_phone)+'</strong></a>':'<p class="track-muted">Contact details will appear here when available.</p>')+'</section>'
      : (o.delivery_method==="courier"||o.courier_name||o.courier_tracking_number)
        ? '<div class="track-card"><strong>Courier details</strong><p>'+esc(o.courier_name||"Courier partner")+(o.courier_tracking_number?'<br>Tracking / AWB: '+esc(o.courier_tracking_number):"")+'</p>'+(o.courier_tracking_url?'<a class="track-action" href="'+esc(o.courier_tracking_url)+'" target="_blank" rel="noopener noreferrer">Track with courier</a>':"")+'</div>'
        : "";
    root.innerHTML='<p class="track-muted">Order placed '+esc(date(o.created_at))+'</p><h2>Namaste, '+esc(o.customer_name||"")+'</h2><p class="track-muted">Order ID: '+esc(o.id)+'</p><span class="track-status">'+esc(status)+'</span>'+statusView+'<h3>Order summary</h3>'+items+'<div class="track-row"><span>Order total</span><strong>'+money(o.total_amount)+'</strong></div><div class="track-row"><span>Payment</span><span>'+esc(o.payment_method||"COD")+' · '+esc(o.payment_status||"Pending")+'</span></div>'+deliveryInfo+reviewPanel+'<p class="track-muted">This secure page displays order progress only. For help, contact our team.</p><a class="track-action" href="https://wa.me/919942995694" target="_blank" rel="noopener noreferrer">Contact Suraj Kiran</a>';
  }
  db.functions.invoke("order-notifications",{body:{action:"lookup",token}}).then(({data,error})=>{
    if(error||data?.error){root.innerHTML='<h2 class="track-error">This tracking link could not be verified</h2><p>'+(data?.error?esc(data.error):"Please try again or contact Suraj Kiran for help.")+'</p><a class="track-action" href="https://wa.me/919942995694" target="_blank" rel="noopener noreferrer">Contact us</a>';return;}
    void render(data);
  }).catch(()=>{root.innerHTML='<p class="track-error">Could not load your order. Please try again later.</p>';});
})();
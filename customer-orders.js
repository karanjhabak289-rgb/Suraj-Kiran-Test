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
  const stars=n=>"★".repeat(n)+"☆".repeat(5-n);
  let paidDeliveryRefreshTimer=null;
  function statusHtml(order){
    const status=order.order_status||"Pending";
    if(status==="Cancelled")return '<p class="order-cancelled">Order cancelled</p>';
    if(status==="Returned")return '<p class="order-cancelled">Order returned. Please contact our team if you need assistance.</p>';
    const aliases={"Confirmed":"Processing","Shipped":"Dispatched","Out for Delivery":"Dispatched"};
    const normalized=aliases[status]||status;
    const current=stages.indexOf(normalized);
    if(current<0)return '<p class="order-status">Current status: '+esc(status)+'</p>';
    const paymentMethod=String(order.payment_method||"COD").toLowerCase();
    const isCod=paymentMethod==="cod"||paymentMethod.includes("cash on delivery");
    const paidAt=order.payment_marked_at?new Date(order.payment_marked_at).getTime():NaN;
    const deliveredConfirmed=isCod&&normalized==="Delivered"&&order.payment_status==="Paid"&&Number.isFinite(paidAt)&&Date.now()-paidAt>=3*60*60*1000;
    return '<div class="status-track" aria-label="Order status: '+esc(normalized)+'">'+stages.map((s,i)=>{
      const complete=i<current||(i===current&&deliveredConfirmed);
      const active=i===current&&!deliveredConfirmed;
      return '<div class="status-step '+(complete?'done':active?'current':'')+'">'+(complete?'✓ ':'')+s+'</div>';
    }).join("")+'</div>';
  }
  async function reviewPanel(item, order) {
    if(order.order_status!=="Delivered" || order.payment_status!=="Paid") return "";
    const {data:state,error}=await db.rpc("get_my_order_item_review_state",{p_order_item_id:item.id});
    if(error) return '<p class="orders-message review-gate-note">Rating will be available after delivery and payment confirmation.</p>';
    if(state==="submitted") return '<div class="review-submitted" role="status">✓ Review already submitted for this product</div>';
    if(state!=="eligible") return "";
    return '<form class="order-review-form" data-review-form="'+esc(item.id)+'">'+
      '<strong>Rate this product</strong><p class="review-hint">Your feedback helps other tea lovers.</p>'+
      '<div class="review-star-picker" role="group" aria-label="Choose a rating">'+[1,2,3,4,5].map(n=>'<button type="button" class="review-star" data-star="'+n+'" aria-label="'+n+' star'+(n===1?'':'s')+'" aria-pressed="false">☆</button>').join("")+'</div>'+
      '<input type="hidden" name="rating" value="">'+
      '<label>Write your review <span class="review-hint">(optional)</span><textarea name="review" maxlength="1500" rows="3" placeholder="Optional — share a few words, or submit only your star rating."></textarea></label>'+
      '<label class="review-upload-label"><span>＋ Add product photos (up to 3)</span><input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple><small>JPG, PNG or WebP · Maximum 5 MB per photo</small></label>'+
      '<div class="review-photo-preview" aria-live="polite"></div><button class="btn btn-primary" type="submit">Submit review</button><p class="review-form-message" role="status" aria-live="polite"></p></form>';
  }
  async function loadOrders(user){
    if(paidDeliveryRefreshTimer){clearTimeout(paidDeliveryRefreshTimer);paidDeliveryRefreshTimer=null;}
    auth.hidden=true;content.hidden=false;byId("ordersSignedIn").textContent="Signed in as "+user.email;
    list.innerHTML='<div class="orders-panel">Loading your orders…</div>';
    let {data:orders,error}=await db.from("orders")
      .select("id,customer_email,customer_name,phone,full_address,postal_code,total_amount,cod_charge,discount_total,payment_method,payment_status,payment_marked_at,order_status,cancellation_message,cancellation_requested_at,created_at")
      .eq("customer_email",user.email).order("created_at",{ascending:false});
    if(error && /payment_marked_at/i.test(error.message||"")){
      ({data:orders,error}=await db.from("orders")
        .select("id,customer_email,customer_name,phone,full_address,postal_code,total_amount,cod_charge,discount_total,payment_method,payment_status,order_status,cancellation_message,cancellation_requested_at,created_at")
        .eq("customer_email",user.email).order("created_at",{ascending:false}));
    }
    if(error && /discount_total/i.test(error.message||"")){
      ({data:orders,error}=await db.from("orders")
        .select("id,customer_email,customer_name,phone,full_address,postal_code,total_amount,cod_charge,payment_method,payment_status,order_status,cancellation_message,cancellation_requested_at,created_at")
        .eq("customer_email",user.email).order("created_at",{ascending:false}));
    }
    if(error){list.innerHTML='<div class="orders-panel"><strong>We could not load your orders.</strong><p class="orders-message">'+esc(error.message)+'</p><p class="orders-message">The customer order-history database setup may still be pending. Please contact us if you need help.</p></div>';return;}
    if(!orders?.length){list.innerHTML='<div class="orders-panel"><span class="eyebrow">WELCOME TO OUR FAMILY</span><h2>No orders yet!</h2><p>Discover the wonderful taste of Suraj Kiran Tea and become a part of our family. Your perfect cup is waiting for you.</p><a class="btn btn-primary" href="products.html">Explore Our Teas</a></div>';return;}
    const cards=await Promise.all(orders.map(async order=>{
      let {data:items,error:itemError}=await db.from("order_items").select("id,product_id,product_name,quantity,unit_price,original_unit_price,discount_percent,discount_amount").eq("order_id",order.id).order("created_at",{ascending:true});
      if(itemError && /original_unit_price|discount_percent|discount_amount/i.test(itemError.message||"")){
        ({data:items,error:itemError}=await db.from("order_items").select("id,product_id,product_name,quantity,unit_price").eq("order_id",order.id).order("created_at",{ascending:true}));
      }
      const cod=Number(order.cod_charge??40),total=Number(order.total_amount||0),netSubtotal=Math.max(0,total-cod);
      const itemDiscountTotal=(items||[]).reduce((sum,item)=>sum+Number(item.discount_amount||0),0);
      const discountTotal=Number(order.discount_total??itemDiscountTotal);
      const originalSubtotal=netSubtotal+discountTotal;
      let itemHtml='<p class="orders-message">Item details could not be loaded.</p>';
      if(!itemError){
        itemHtml=(await Promise.all((items||[]).map(async item=>{
          const panel=await reviewPanel(item,order),qty=Math.max(1,Number(item.quantity)||1);
          const netUnit=Number(item.unit_price)||0,originalUnit=Number(item.original_unit_price??item.unit_price)||0;
          const lineDiscount=Number(item.discount_amount??Math.max(0,(originalUnit-netUnit)*qty))||0;
          const discountNote=lineDiscount>0
            ? '<small class="orders-message">Original '+money(originalUnit*qty)+' · '+esc(Number(item.discount_percent)||0)+'% OFF · saved '+money(lineDiscount)+'</small>'
            : '';
          return '<div class="order-product-item"><div class="order-line"><span>'+esc(item.product_name)+' × '+esc(item.quantity)+'</span><strong>'+money(netUnit*qty)+'</strong></div>'+discountNote+panel+'</div>';
        }))).join("")||'<p class="orders-message">No item details found.</p>';
      }
      const cancelAction = order.order_status==="Pending"
        ? '<button class="btn btn-ghost" type="button" data-cancel-order="'+esc(order.id)+'">Cancel order</button>'
        : order.order_status==="Processing"
          ? (order.cancellation_requested_at ? '<p class="orders-message">Cancellation request sent. Our team will review it.</p>' : '<button class="btn btn-ghost" type="button" data-cancel-order="'+esc(order.id)+'">Request cancellation</button>')
          : '';
      return '<article class="order-card"><div class="order-head"><div><strong>Order placed</strong><div>'+esc(date(order.created_at))+'</div><div class="order-id">Order ID: '+esc(order.id)+'</div></div><div><div class="order-total">'+money(total)+'</div><div class="order-id">Total due on delivery</div></div></div>'+statusHtml(order)+(order.order_status==="Cancelled"?'<div class="orders-panel"><strong>Cancellation message</strong><p>'+esc(order.cancellation_message||"This order was cancelled.")+'</p></div>':'')+(order.cancellation_requested_at?'<p class="orders-message">Cancellation request sent. Our team will review it.</p>':'')+'<div class="order-lines"><strong>Items ordered</strong>'+itemHtml+'</div><div class="order-line"><span>Original product subtotal</span><span>'+money(originalSubtotal)+'</span></div>'+(discountTotal>0?'<div class="order-line"><span>Festival discount</span><strong>− '+money(discountTotal)+'</strong></div>':'')+'<div class="order-line"><span>Discounted product subtotal</span><span>'+money(netSubtotal)+'</span></div><div class="order-line"><span>COD charge</span><span>'+money(cod)+'</span></div><div class="order-line"><strong>Total payable</strong><strong>'+money(total)+'</strong></div><div class="order-meta"><span>Payment: '+esc(order.payment_method||"Cash on Delivery")+'</span><span>Payment status: '+esc(order.payment_status||"Pending")+'</span></div><div class="order-address"><strong>Delivery address</strong><br>'+esc(order.customer_name)+' · '+esc(order.phone)+'<br>'+esc(order.full_address)+' · PIN '+esc(order.postal_code)+'</div>'+cancelAction+'</article>';
    }));
    list.innerHTML=cards.join("");
    // If a COD delivery reaches the 3-hour confirmation point while this page
    // stays open, refresh the tracker once; persisted timestamps also survive reloads.
    const nextPaidConfirmation=(orders||[])
      .filter(order=>String(order.order_status)==="Delivered"
        &&String(order.payment_status)==="Paid"
        &&(String(order.payment_method||"COD").toLowerCase()==="cod"
          ||String(order.payment_method||"").toLowerCase().includes("cash on delivery"))
        &&order.payment_marked_at)
      .map(order=>new Date(order.payment_marked_at).getTime()+3*60*60*1000)
      .filter(time=>Number.isFinite(time)&&time>Date.now())
      .sort((a,b)=>a-b)[0];
    if(nextPaidConfirmation){
      paidDeliveryRefreshTimer=setTimeout(()=>{
        if(!document.hidden)loadOrders(user);
      },Math.min(nextPaidConfirmation-Date.now()+500,2147483000));
    }
  }
  list.addEventListener("click",async event=>{
    const star=event.target.closest("[data-star]");
    if(star){
      const form=star.closest("[data-review-form]"),rating=Number(star.dataset.star);
      form.querySelector('[name="rating"]').value=String(rating);
      form.querySelectorAll("[data-star]").forEach(button=>{const active=Number(button.dataset.star)<=rating;button.textContent=active?"★":"☆";button.classList.toggle("selected",active);button.setAttribute("aria-pressed",String(Number(button.dataset.star)===rating));});
      return;
    }
    const cancel=event.target.closest("[data-cancel-order]");
    if(cancel){
      const orderId=cancel.dataset.cancelOrder,requestMode=cancel.textContent.toLowerCase().includes("request");
      if(!window.confirm(requestMode?"Send a cancellation request for this order?":"Cancel this pending order?"))return;
      cancel.disabled=true;
      const {data,error}=await db.rpc("request_guest_order_cancellation",{p_order_id:orderId});
      if(error){cancel.disabled=false;window.alert("Could not process cancellation: "+error.message);return;}
      window.alert(data==="Cancelled"?"Your order has been cancelled.":"Your cancellation request has been sent to our team.");
      const {data:sessionData}=await db.auth.getSession();if(sessionData.session?.user)await loadOrders(sessionData.session.user);
    }
  });
  list.addEventListener("change",event=>{
    const input=event.target.closest('input[name="photos"]');if(!input)return;
    const form=input.closest("[data-review-form]"),preview=form.querySelector(".review-photo-preview"),files=[...input.files];
    if(files.length>3||files.some(f=>!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>5*1024*1024)){
      input.value="";preview.textContent="Choose up to 3 JPG, PNG or WebP photos, each no larger than 5 MB.";return;
    }
    preview.textContent=files.length?files.map(f=>f.name).join(" · "):"";
  });
  list.addEventListener("submit",async event=>{
    const form=event.target.closest("[data-review-form]");if(!form)return;
    event.preventDefault();
    const itemId=form.dataset.reviewForm,rating=Number(form.querySelector('[name="rating"]').value),review=form.querySelector('[name="review"]').value.trim(),files=[...form.querySelector('[name="photos"]').files],button=form.querySelector('button[type="submit"]'),status=form.querySelector(".review-form-message");
    if(!rating){status.textContent="Please select a star rating.";return;}
    if(review.length>0&&review.length<10){status.textContent="If you add a comment, please write at least 10 characters. You can also leave it blank and submit only your star rating.";return;}
    if(files.length>3||files.some(f=>!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>5*1024*1024)){status.textContent="Choose up to 3 JPG, PNG or WebP photos, each no larger than 5 MB.";return;}
    button.disabled=true;button.textContent="Submitting…";status.textContent="Uploading your review securely…";
    const paths=[];
    for(const file of files){
      const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg",path=itemId+"/"+crypto.randomUUID()+"."+ext;
      const {error}=await db.storage.from("review-photos").upload(path,file,{contentType:file.type,upsert:false});
      if(error){if(paths.length)await db.storage.from("review-photos").remove(paths);status.textContent="Photo upload failed: "+error.message;button.disabled=false;button.textContent="Submit review";return;}
      paths.push(path);
    }
    const {error}=await db.rpc("submit_verified_product_review",{p_order_item_id:itemId,p_rating:rating,p_review_text:review,p_photo_paths:paths});
    if(error){if(paths.length)await db.storage.from("review-photos").remove(paths);status.textContent="Review could not be submitted: "+error.message;button.disabled=false;button.textContent="Submit review";return;}
    form.outerHTML='<div class="review-submitted" role="status">✓ Thank you! Your review has been submitted and will appear after admin approval.</div>';
  });
  const signInCooldownMs = 3 * 60 * 1000;
  async function signInCooldownKey(email) {
    const bytes = new TextEncoder().encode(email);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const hash = [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, "0")).join("");
    return "sk-my-orders-signin-" + hash;
  }
  function showSignInSent(button, text) {
    button.textContent = "✓ Request already sent";
    button.disabled = true;
    button.setAttribute("aria-label", "Sign-in request already sent");
    byId("ordersEmailForm").hidden = true;
    message.textContent = text;
  }
  byId("ordersEmailForm").addEventListener("submit",async event=>{
    event.preventDefault();
    const button=byId("ordersSendLink");
    const email=byId("ordersEmail").value.trim().toLowerCase();
    if(!email){byId("ordersEmail").focus();return;}
    button.disabled=true;
    message.textContent="Sending secure sign-in link…";
    try {
      const cooldownKey=await signInCooldownKey(email);
      const requestedUntil=Number(localStorage.getItem(cooldownKey)||0);
      if(requestedUntil>Date.now()){
        const seconds=Math.ceil((requestedUntil-Date.now())/1000);
        showSignInSent(button,"✓ Your request has already been received. Please check your inbox and spam folder. For security, another link can be requested in "+seconds+" seconds.");
        return;
      }
      const redirectTo=window.location.href.split("#")[0].split("?")[0];
      const {error}=await db.auth.signInWithOtp({email,options:{shouldCreateUser:true,emailRedirectTo:redirectTo}});
      if(error){button.disabled=false;message.textContent="Could not send the email: "+error.message;return;}
      localStorage.setItem(cooldownKey,String(Date.now()+signInCooldownMs));
      showSignInSent(button,"✓ Request received. Please check your email (including Spam/Promotions) and open the secure sign-in link once. For security, another link request will be available after 3 minutes.");
    } catch(error) {
      button.disabled=false;
      message.textContent="We could not complete the request. Please check your connection and try again.";
      console.error("My Orders sign-in request error",error);
    }
  });
  byId("ordersRefresh").addEventListener("click",async()=>{const {data}=await db.auth.getSession();if(data.session?.user)await loadOrders(data.session.user);});
  byId("ordersSignOut").addEventListener("click",async()=>{await db.auth.signOut();content.hidden=true;auth.hidden=false;byId("ordersEmailForm").hidden=false;byId("ordersEmailForm").reset();message.textContent="You have signed out.";});
  db.auth.getSession().then(({data,error})=>{if(error){message.textContent="Please request a new sign-in link.";return;}if(data.session?.user)void loadOrders(data.session.user);});
  db.auth.onAuthStateChange((_event,session)=>{if(session?.user)void loadOrders(session.user);});
})();
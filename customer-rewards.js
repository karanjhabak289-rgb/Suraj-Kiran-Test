(() => {
 const cfg=window.SURAJ_SUPABASE_CONFIG,byId=id=>document.getElementById(id);
 const auth=byId("rewardsAuth"),content=byId("rewardsContent"),message=byId("rewardsAuthMessage"),list=byId("rewardsList");
 if(!cfg?.url||!cfg?.publishableKey||!window.supabase?.createClient){message.textContent="Rewards are temporarily unavailable. Please try again later.";return;}
 const db=window.SURAJ_DB||(window.SURAJ_DB=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}}));
 const esc=v=>String(v??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const money=v=>"₹"+Number(v||0).toLocaleString("en-IN",{maximumFractionDigits:2});
 const date=v=>v?new Date(v).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):"—";
 const statusInfo=s=>s==="reward_delivered"?{label:"Payment completed",step:3}:s==="admin_pass"?{label:"Approved · awaiting payment",step:2}:{label:"Under verification",step:1};
 async function loadRewards(user){
  auth.hidden=true;content.hidden=false;byId("rewardsSignedIn").textContent="Signed in as "+user.email;
  list.innerHTML='<div class="rewards-panel">Loading your complete Suraj Wallet history…</div>';
  const [claimResult,couponResult,orderResult]=await Promise.all([
   db.from("coupon_reward_claims").select("id,total_amount,coupon_count,status,created_at,admin_approved_at,delivered_at").eq("user_id",user.id).order("created_at",{ascending:false}),
   db.from("coupon_redemptions").select("id,coupon_code,reward_amount,redeemed_at,reward_claim_id,used_for_order_id,used_at").eq("user_id",user.id).order("redeemed_at",{ascending:false}),
   db.from("orders").select("id,created_at,order_status,total_amount,wallet_coupon_code,wallet_discount,payment_status").eq("customer_email",user.email).order("created_at",{ascending:false}).limit(100)
  ]);
  if(claimResult.error||couponResult.error||orderResult.error){
   const err=claimResult.error||couponResult.error||orderResult.error;
   list.innerHTML='<div class="rewards-panel"><b>We could not load your complete wallet history.</b><p class="rewards-message">'+esc(err.message)+'</p></div>';return;
  }
  const claims=claimResult.data||[],coupons=couponResult.data||[],orders=orderResult.data||[];
  const claimById=new Map(claims.map(r=>[r.id,r]));
  const claimed=claims.reduce((n,r)=>n+Number(r.total_amount||0),0),paid=claims.filter(r=>r.status==="reward_delivered").reduce((n,r)=>n+Number(r.total_amount||0),0);
  byId("rewardsClaimed").textContent=money(claimed);byId("rewardsPaid").textContent=money(paid);byId("rewardsPending").textContent=money(claimed-paid);
  const available=coupons.filter(r=>!r.reward_claim_id&&!r.used_for_order_id);
  const used=coupons.filter(r=>!!r.used_for_order_id);
  const claimedCoupons=coupons.filter(r=>!!r.reward_claim_id);
  const couponCards=coupons.length?coupons.map(r=>{
   const claim=r.reward_claim_id?claimById.get(r.reward_claim_id):null;
   let label="Available to use",detail="This coupon is ready for one order.";
   if(r.used_for_order_id){label="Used on an order";detail="Order ID: "+esc(r.used_for_order_id)+" · Used: "+esc(date(r.used_at));}
   else if(r.reward_claim_id){label=claim?statusInfo(claim.status).label:"Submitted for reward";detail="Reward claim submitted: "+esc(date(claim?.created_at))+(claim?" · Claim amount: "+money(claim.total_amount):"");}
   return '<article class="reward-claim"><div class="reward-claim-head"><div><b>Coupon: '+esc(r.coupon_code||"Coupon")+'</b><div class="reward-claim-meta">Redeemed: '+esc(date(r.redeemed_at))+'</div></div><div><div class="reward-claim-amount">'+money(r.reward_amount)+'</div><span class="reward-status">'+esc(label)+'</span></div></div><p class="reward-claim-meta">'+detail+'</p></article>';
  }).join(""):'<div class="rewards-panel rewards-empty"><p>No redeemed coupons yet.</p><a class="btn btn-primary" href="redeem-coupon.html">Redeem a coupon</a></div>';
  const claimCards=claims.length?claims.map(r=>{const info=statusInfo(r.status),steps=["Claim submitted","Approved","Payment completed"];return '<article class="reward-claim"><div class="reward-claim-head"><div><b>Reward claim</b><div class="reward-claim-meta">Claim date: '+esc(date(r.created_at))+'<br>'+esc(r.coupon_count)+' coupon(s)</div></div><div><div class="reward-claim-amount">'+money(r.total_amount)+'</div><span class="reward-status">'+esc(info.label)+'</span></div></div><div class="reward-steps">'+steps.map((s,i)=>'<span class="reward-step '+(i<info.step?'done':'')+'">'+(i<info.step?'✓ ':'')+s+'</span>').join("")+'</div></article>';}).join(""):'<p class="rewards-message">No cash reward claims submitted yet.</p>';
  const orderCards=orders.length?orders.map(o=>'<article class="reward-claim"><div class="reward-claim-head"><div><b>Order #'+esc(o.id.slice(0,8).toUpperCase())+'</b><div class="reward-claim-meta">'+esc(date(o.created_at))+'<br>Order status: '+esc(o.order_status||"—")+' · Payment: '+esc(o.payment_status||"—")+'</div></div><div><div class="reward-claim-amount">'+money(o.total_amount)+'</div>'+(Number(o.wallet_discount)>0?'<span class="reward-status">Wallet saved '+money(o.wallet_discount)+'</span>':'')+'</div></div>'+(o.wallet_coupon_code?'<p class="reward-claim-meta">Coupon used: '+esc(o.wallet_coupon_code)+' · Wallet discount: '+money(o.wallet_discount)+'</p>':'')+'</article>').join(""):'<p class="rewards-message">No orders found for this email yet.</p>';
  list.innerHTML='<section><div class="rewards-toolbar"><h2>My Redeemed Coupons</h2><a class="btn btn-ghost" href="redeem-coupon.html">Redeem another coupon</a></div><p class="rewards-message">'+available.length+' available · '+used.length+' used on orders · '+claimedCoupons.length+' submitted for cash reward</p>'+couponCards+'</section><section style="margin-top:42px"><h2>Reward Claim History</h2>'+claimCards+'</section><section style="margin-top:42px"><h2>Order History</h2>'+orderCards+'</section>';
 }
 byId("rewardsEmailForm").addEventListener("submit",async e=>{
  e.preventDefault();const btn=byId("rewardsSendLink"),email=byId("rewardsEmail").value.trim().toLowerCase();btn.disabled=true;message.textContent="Sending verification code…";
  const {error}=await db.auth.signInWithOtp({email,options:{shouldCreateUser:true,emailRedirectTo:"https://karanjhabak289-rgb.github.io/Suraj-Kiran-Test/my-rewards.html?auth_flow=rewards"}});
  if(error){btn.disabled=false;message.textContent=error.message.includes("User not found")?"This email is not registered yet. Please use the email you used when redeeming your coupons.":"Could not send the code: "+error.message;return;}
  byId("rewardsOtpArea").hidden=false;byId("rewardsOtp").required=true;message.textContent="A 6-digit code has been sent. Enter it below to securely open your rewards.";
  btn.textContent="Resend code";btn.disabled=false;
 });
 byId("rewardsVerifyOtp").addEventListener("click",async()=>{
  const email=byId("rewardsEmail").value.trim().toLowerCase(),token=byId("rewardsOtp").value.trim(),btn=byId("rewardsVerifyOtp");
  if(!/^\d{6}$/.test(token)){message.textContent="Please enter the 6-digit code from your email.";return;}
  btn.disabled=true;message.textContent="Verifying your code…";
  const {data,error}=await db.auth.verifyOtp({email,token,type:"email"});
  if(error){btn.disabled=false;message.textContent="Code verification failed: "+error.message;return;}
  await loadRewards(data.user);
 });
 byId("rewardsSignOut").addEventListener("click",async()=>{await db.auth.signOut();content.hidden=true;auth.hidden=false;byId("rewardsEmailForm").reset();byId("rewardsOtpArea").hidden=true;byId("rewardsOtp").required=false;message.textContent="You have signed out.";});
 db.auth.getSession().then(({data,error})=>{if(error){message.textContent="Please request a new verification code.";return;}if(data.session?.user)void loadRewards(data.session.user);});
 db.auth.onAuthStateChange((_event,session)=>{if(session?.user)void loadRewards(session.user);});
})();
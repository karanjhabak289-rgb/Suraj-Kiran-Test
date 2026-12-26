(() => {
 const cfg=window.SURAJ_SUPABASE_CONFIG,byId=id=>document.getElementById(id);
 const auth=byId("rewardsAuth"),content=byId("rewardsContent"),message=byId("rewardsAuthMessage"),claimList=byId("rewardsList"),couponList=byId("redeemedCouponsList");
 if(!cfg?.url||!cfg?.publishableKey||!window.supabase?.createClient){message.textContent="Rewards are temporarily unavailable. Please try again later.";return;}
 const db=window.SURAJ_DB||(window.SURAJ_DB=window.supabase.createClient(cfg.url,cfg.publishableKey));
 const esc=v=>String(v??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const money=v=>"₹"+Number(v||0).toLocaleString("en-IN",{maximumFractionDigits:2});
 const date=v=>v?new Date(v).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):"—";
 const statusInfo=s=>s==="reward_delivered"?{label:"Payment completed",step:3}:s==="admin_pass"?{label:"Approved · awaiting payment",step:2}:{label:"Under verification",step:1};

 async function loadCoupons(user){
  couponList.innerHTML='<div class="reward-history-empty">Loading your redeemed coupons…</div>';
  const {data:rows,error}=await db.from("coupon_redemptions")
   .select("id,coupon_id,reward_amount,wallet_spent_amount,reward_claim_id,redeemed_at")
   .eq("user_id",user.id).order("redeemed_at",{ascending:false});
  if(error){couponList.innerHTML='<div class="reward-history-empty"><b>We could not load your redeemed coupons.</b><p>'+esc(error.message)+'</p></div>';byId("couponSummary").textContent="";return;}
  const coupons=rows||[];
  const couponIds=[...new Set(coupons.map(r=>r.coupon_id).filter(Boolean))];
  const claimIds=[...new Set(coupons.map(r=>r.reward_claim_id).filter(Boolean))];
  let codesById={},claimsById={};
  if(couponIds.length){
   const {data:codes,error:codeError}=await db.from("coupon_codes").select("id,code").in("id",couponIds);
   if(codeError){couponList.innerHTML='<div class="reward-history-empty"><b>Coupon codes could not be loaded.</b><p>'+esc(codeError.message)+'</p></div>';return;}
   (codes||[]).forEach(c=>codesById[c.id]=c.code);
  }
  if(claimIds.length){
   const {data:claims,error:claimError}=await db.from("coupon_reward_claims").select("id,status").eq("user_id",user.id).in("id",claimIds);
   if(claimError){couponList.innerHTML='<div class="reward-history-empty"><b>Coupon claim statuses could not be loaded.</b><p>'+esc(claimError.message)+'</p></div>';return;}
   (claims||[]).forEach(c=>claimsById[c.id]=c);
  }
  const availableCount=coupons.filter(r=>!r.reward_claim_id&&Number(r.reward_amount||0)>Number(r.wallet_spent_amount||0)).length;
  const usedCount=coupons.filter(r=>Number(r.wallet_spent_amount||0)>0).length;
  const submittedCount=coupons.filter(r=>!!r.reward_claim_id).length;
  byId("couponSummary").textContent=availableCount+" available · "+usedCount+" used on orders · "+submittedCount+" submitted for cash reward";
  if(!coupons.length){couponList.innerHTML='<div class="reward-history-empty">No redeemed coupons yet. Redeem a coupon to see it here.</div>';return;}
  couponList.innerHTML=coupons.map(row=>{
   const reward=Number(row.reward_amount||0),spent=Number(row.wallet_spent_amount||0),remaining=Math.max(0,reward-spent),claim=row.reward_claim_id?claimsById[row.reward_claim_id]:null;
   let label,note,cls="";
   if(claim?.status==="reward_delivered"){label="Payment completed";note="Reward claim submitted and payment completed.";}
   else if(row.reward_claim_id){label=claim?.status==="admin_pass"?"Approved · awaiting payment":"Under verification";note="This coupon has been submitted for a cash reward claim.";}
   else if(remaining>0&&spent>0){label="Partially used";note=money(remaining)+" remains available in your wallet.";}
   else if(remaining>0){label="Available to use";note="This coupon is ready for one order.";}
   else{label="Used on orders";note="This coupon reward has been fully used on orders.";cls=" used";}
   return '<article class="redeemed-coupon"><div class="redeemed-coupon-head"><div><h3 class="redeemed-coupon-code">Coupon: '+esc(codesById[row.coupon_id]||"—")+'</h3><p class="redeemed-coupon-date">Redeemed: '+esc(date(row.redeemed_at))+'</p></div><div style="text-align:right"><div class="redeemed-coupon-amount">'+money(reward)+'</div><span class="redeemed-coupon-status'+cls+'">'+esc(label)+'</span></div></div><p class="redeemed-coupon-note">'+esc(note)+'</p></article>';
  }).join("");
 }

 async function loadClaimHistory(user){
  claimList.innerHTML='<div class="rewards-panel">Loading your reward claims…</div>';
  const {data:claims,error}=await db.from("coupon_reward_claims").select("id,total_amount,coupon_count,status,created_at,admin_approved_at,delivered_at").eq("user_id",user.id).order("created_at",{ascending:false});
  if(error){claimList.innerHTML='<div class="rewards-panel"><b>We could not load your reward claims.</b><p class="rewards-message">'+esc(error.message)+'</p></div>';return;}
  const rows=claims||[],claimed=rows.reduce((n,r)=>n+Number(r.total_amount||0),0),paid=rows.filter(r=>r.status==="reward_delivered").reduce((n,r)=>n+Number(r.total_amount||0),0);
  byId("rewardsClaimed").textContent=money(claimed);byId("rewardsPaid").textContent=money(paid);byId("rewardsPending").textContent=money(claimed-paid);
  if(!rows.length){claimList.innerHTML='<div class="reward-history-empty">You have not submitted any cash reward claims yet. Coupons available for shopping appear above.</div>';return;}
  claimList.innerHTML=rows.map(r=>{const info=statusInfo(r.status),steps=["Claim submitted","Approved","Payment completed"];return '<article class="reward-claim"><div class="reward-claim-head"><div><b>Reward claim</b><div class="reward-claim-meta">Claim date: '+esc(date(r.created_at))+'<br>'+esc(r.coupon_count)+' coupon(s)</div></div><div><div class="reward-claim-amount">'+money(r.total_amount)+'</div><span class="reward-status">'+esc(info.label)+'</span></div></div><div class="reward-steps">'+steps.map((s,i)=>'<span class="reward-step '+(i<info.step?'done':'')+'">'+(i<info.step?'✓ ':'')+s+'</span>').join("")+'</div></article>';}).join("");
 }

 async function loadRewards(user){
  auth.hidden=true;content.hidden=false;byId("rewardsSignedIn").textContent="Signed in as "+user.email;
  await Promise.all([loadCoupons(user),loadClaimHistory(user)]);
 }
 byId("rewardsEmailForm").addEventListener("submit",async e=>{
  e.preventDefault();const btn=byId("rewardsSendLink"),email=byId("rewardsEmail").value.trim().toLowerCase();btn.disabled=true;message.textContent="Sending verification code…";
  const {error}=await db.auth.signInWithOtp({email,options:{shouldCreateUser:false}});
  if(error){btn.disabled=false;message.textContent=error.message.includes("User not found")?"This email is not registered yet. Please use the email you used when redeeming your coupons.":"Could not send the code: "+error.message;return;}
  byId("rewardsOtpArea").hidden=false;byId("rewardsOtp").required=true;message.textContent="A 6-digit code has been sent. Enter it below to securely open your rewards.";
  btn.textContent="Resend code";btn.disabled=false;
 });
 byId("rewardsVerifyOtp").addEventListener("click",async()=>{
  const email=byId("rewardsEmail").value.trim().toLowerCase(),token=byId("rewardsOtp").value.trim(),btn=byId("rewardsVerifyOtp");
  if(!/^\\d{6}$/.test(token)){message.textContent="Please enter the 6-digit code from your email.";return;}
  btn.disabled=true;message.textContent="Verifying your code…";
  const {data,error}=await db.auth.verifyOtp({email,token,type:"email"});
  if(error){btn.disabled=false;message.textContent="Code verification failed: "+error.message;return;}
  await loadRewards(data.user);
 });
 byId("rewardsSignOut").addEventListener("click",async()=>{await db.auth.signOut();content.hidden=true;auth.hidden=false;byId("rewardsEmailForm").reset();byId("rewardsOtpArea").hidden=true;byId("rewardsOtp").required=false;message.textContent="You have signed out.";});
 db.auth.getSession().then(({data,error})=>{if(error){message.textContent="Please request a new verification code.";return;}if(data.session?.user)void loadRewards(data.session.user);});
 db.auth.onAuthStateChange((_event,session)=>{if(session?.user)void loadRewards(session.user);});
})();
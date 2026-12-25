(() => {
 const cfg=window.SURAJ_SUPABASE_CONFIG,byId=id=>document.getElementById(id);
 const auth=byId("rewardsAuth"),content=byId("rewardsContent"),message=byId("rewardsAuthMessage"),list=byId("rewardsList");
 if(!cfg?.url||!cfg?.publishableKey||!window.supabase?.createClient){message.textContent="Rewards are temporarily unavailable. Please try again later.";return;}
 const db=window.SURAJ_DB||(window.SURAJ_DB=window.supabase.createClient(cfg.url,cfg.publishableKey));
 const esc=v=>String(v??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const money=v=>"₹"+Number(v||0).toLocaleString("en-IN",{maximumFractionDigits:2});
 const date=v=>v?new Date(v).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):"—";
 function couponState(row){
  const claim=row.coupon_reward_claims;
  if(row.reward_claim_id){
   const status=claim?.status;
   if(status==="reward_delivered")return {label:"Payment completed",detail:"Reward claim paid."};
   if(status==="admin_pass")return {label:"Approved · awaiting payment",detail:"Your cash reward claim has been approved."};
   return {label:"Under verification",detail:"Reward claim submitted: "+money(row.reward_amount)+"."};
  }
  const remaining=Math.max(0,Number(row.reward_amount||0)-Number(row.wallet_spent_amount||0));
  if(remaining>0)return {label:"Available to use",detail:"This coupon is ready for an order. Available balance: "+money(remaining)+"."};
  return {label:"Used on orders",detail:"This coupon reward has been fully used on orders."};
 }
 async function loadRewards(user){
  auth.hidden=true;content.hidden=false;byId("rewardsSignedIn").textContent="Signed in as "+user.email;
  list.innerHTML='<div class="rewards-panel">Loading your redeemed coupons…</div>';
  const {data:rows,error}=await db.from("coupon_redemptions").select("id,reward_amount,wallet_spent_amount,reward_claim_id,redeemed_at,coupon_codes(code),coupon_reward_claims(status)").eq("user_id",user.id).order("redeemed_at",{ascending:false});
  if(error){list.innerHTML='<div class="rewards-panel"><b>We could not load your redeemed coupons.</b><p class="rewards-message">'+esc(error.message)+'</p></div>';return;}
  const coupons=rows||[];
  const available=coupons.filter(r=>!r.reward_claim_id).reduce((n,r)=>n+Math.max(0,Number(r.reward_amount||0)-Number(r.wallet_spent_amount||0)),0);
  const used=coupons.reduce((n,r)=>n+Number(r.wallet_spent_amount||0),0);
  const submitted=coupons.filter(r=>r.reward_claim_id).reduce((n,r)=>n+Number(r.reward_amount||0),0);
  byId("rewardsAvailable").textContent=money(available);
  byId("rewardsUsed").textContent=money(used);
  byId("rewardsClaimed").textContent=money(submitted);
  byId("rewardsCount").textContent=coupons.length+" redeemed coupon(s) · "+coupons.filter(r=>!r.reward_claim_id&&Number(r.reward_amount||0)>Number(r.wallet_spent_amount||0)).length+" available";
  if(!coupons.length){list.innerHTML='<div class="rewards-panel rewards-empty"><h2>No redeemed coupons yet</h2><p class="rewards-message">Your redeemed coupons and wallet balances will appear here.</p><a class="btn btn-primary" href="redeem-coupon.html">Redeem a coupon</a></div>';return;}
  list.innerHTML='<div class="rewards-coupon-list">'+coupons.map(row=>{
   const state=couponState(row),code=row.coupon_codes?.code||"Coupon";
   return '<article class="reward-coupon"><div class="reward-coupon-main"><div><h3>Coupon: '+esc(code)+'</h3><p class="reward-coupon-date">Redeemed: '+esc(date(row.redeemed_at))+'</p></div><div class="reward-coupon-value">'+money(row.reward_amount)+'</div></div><div class="reward-coupon-foot"><span class="reward-status '+(state.label==="Available to use"?"is-available":"")+'">'+esc(state.label)+'</span><p>'+esc(state.detail)+'</p></div></article>';
  }).join("")+'</div>';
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
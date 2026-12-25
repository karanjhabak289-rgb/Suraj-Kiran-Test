(() => {
  const cfg=window.SURAJ_SUPABASE_CONFIG, byId=id=>document.getElementById(id);
  const auth=byId("rewardsAuth"), content=byId("rewardsContent"), message=byId("rewardsAuthMessage"), list=byId("rewardsList");
  if(!cfg?.url||!cfg?.publishableKey||!window.supabase?.createClient){message.textContent="Rewards are temporarily unavailable. Please try again later.";return;}
  const db=window.SURAJ_DB||(window.SURAJ_DB=window.supabase.createClient(cfg.url,cfg.publishableKey));
  const esc=v=>String(v??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money=v=>"₹"+Number(v||0).toLocaleString("en-IN",{maximumFractionDigits:2});
  const date=v=>v?new Date(v).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):"—";
  function statusInfo(status){
    if(status==="reward_delivered")return {label:"Payment completed",step:3};
    if(status==="admin_pass")return {label:"Approved · awaiting payment",step:2};
    return {label:"Under verification",step:1};
  }
  async function loadRewards(user){
    auth.hidden=true;content.hidden=false;byId("rewardsSignedIn").textContent="Signed in as "+user.email;
    list.innerHTML='<div class="rewards-panel">Loading your reward claims…</div>';
    const {data:claims,error}=await db.from("coupon_reward_claims")
      .select("id,total_amount,coupon_count,status,created_at,admin_approved_at,delivered_at")
      .eq("user_id",user.id).order("created_at",{ascending:false});
    if(error){list.innerHTML='<div class="rewards-panel"><b>We could not load your rewards.</b><p class="rewards-message">'+esc(error.message)+'</p></div>';return;}
    const rows=claims||[],claimed=rows.reduce((n,r)=>n+Number(r.total_amount||0),0),paid=rows.filter(r=>r.status==="reward_delivered").reduce((n,r)=>n+Number(r.total_amount||0),0);
    byId("rewardsClaimed").textContent=money(claimed);byId("rewardsPaid").textContent=money(paid);byId("rewardsPending").textContent=money(claimed-paid);
    if(!rows.length){list.innerHTML='<div class="rewards-panel rewards-empty"><span class="eyebrow">WELCOME</span><h2>No reward claims yet</h2><p class="rewards-message">When you redeem coupons and submit a reward claim, its progress will appear here.</p><a class="btn btn-primary" href="products.html">Explore Our Teas</a></div>';return;}
    list.innerHTML='<h2>Your reward claims</h2>'+rows.map(r=>{
      const info=statusInfo(r.status),steps=["Claim submitted","Approved","Payment completed"];
      return '<article class="reward-claim"><div class="reward-claim-head"><div><b>Reward claim</b><div class="reward-claim-meta">Claim date: '+esc(date(r.created_at))+'<br>'+esc(r.coupon_count)+' coupon(s)</div></div><div><div class="reward-claim-amount">'+money(r.total_amount)+'</div><span class="reward-status">'+esc(info.label)+'</span></div></div><div class="reward-steps">'+steps.map((s,i)=>'<span class="reward-step '+(i<info.step?'done':'')+'">'+(i<info.step?'✓ ':'')+s+'</span>').join("")+'</div></article>';
    }).join("");
  }
  byId("rewardsEmailForm").addEventListener("submit",async event=>{
    event.preventDefault();const button=byId("rewardsSendLink"),email=byId("rewardsEmail").value.trim().toLowerCase();
    button.disabled=true;message.textContent="Sending secure sign-in link…";
    const redirectTo=window.location.href.split("#")[0].split("?")[0];
    const {error}=await db.auth.signInWithOtp({email,options:{shouldCreateUser:true,emailRedirectTo:redirectTo}});
    if(error){button.disabled=false;message.textContent="Could not send the email: "+error.message;return;}
    byId("rewardsEmailForm").hidden=true;message.textContent="Sign-in link sent. Please check your inbox and Spam folder, then open the link on this device.";
  });
  byId("rewardsSignOut").addEventListener("click",async()=>{await db.auth.signOut();content.hidden=true;auth.hidden=false;byId("rewardsEmailForm").hidden=false;byId("rewardsEmailForm").reset();message.textContent="You have signed out.";});
  db.auth.getSession().then(({data,error})=>{if(error){message.textContent="Please request a new sign-in link.";return;}if(data.session?.user)void loadRewards(data.session.user);});
  db.auth.onAuthStateChange((_event,session)=>{if(session?.user)void loadRewards(session.user);});
})();
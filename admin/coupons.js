(() => {
  const cfg=window.SURAJ_SUPABASE_CONFIG, $=id=>document.getElementById(id);
  if(!cfg?.url||!cfg?.publishableKey||!window.supabase?.createClient){$("couponLoginMessage").textContent="Supabase is not configured.";return;}
  const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
  let userType="all", claims=[], customers=[], couponRows=[], claimRedemptions={}, sessionUser=null, showAllCoupons=false;
  const esc=v=>String(v??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money=v=>"₹"+Number(v||0).toLocaleString("en-IN",{maximumFractionDigits:2});
  const phone=v=>{const d=String(v||"").replace(/\D/g,"");return d?(d.startsWith("91")?"+91 "+d.slice(2):"+91 "+d):"—";};
  const waLink=(v,message)=>{let d=String(v||"").replace(/\D/g,"");if(d.length===10)d="91"+d;else if(d.startsWith("0")&&d.length===11)d="91"+d.slice(1);return d.length>=11&&d.length<=15?"https://wa.me/"+d+"?text="+encodeURIComponent(message):"";};
  const date=v=>v?new Date(v).toLocaleString("en-IN"):"—";
  async function verify(session){
    const {data,error}=await db.from("admin_users").select("role").eq("user_id",session.user.id).maybeSingle();
    if(error||!data){await db.auth.signOut({scope:"local"});$("couponLoginMessage").textContent="This account is not authorised for admin access.";return;}
    sessionUser=session.user;$("couponLogin").hidden=true;$("couponDashboard").hidden=false;$("couponAdminEmail").textContent="Signed in as "+session.user.email;
    await refreshAll();
  }
  async function refreshInventory(){
    const [codes,profiles,redemptions]=await Promise.all([
      db.from("coupon_codes").select("id,code,reward_amount,status,created_at,redeemed_at,redeemed_by").order("created_at",{ascending:false}).limit(2000),
      db.from("coupon_profiles").select("user_id,full_name,whatsapp_number,upi_id,user_type,firm_name,updated_at").order("updated_at",{ascending:false}).limit(1000),
      db.from("coupon_redemptions").select("id,coupon_id,user_id,reward_claim_id,reward_amount,redeemed_at").order("redeemed_at",{ascending:false}).limit(2000)
    ]);
    if(codes.error||profiles.error||redemptions.error){
      $("inventoryStatusText").textContent="Could not load coupon/customer records: "+(codes.error||profiles.error||redemptions.error).message;return;
    }
    couponRows=codes.data||[];
    const redemptionList=redemptions.data||[];
    const profileList=profiles.data||[];
    customers=profileList.map(p=>({...p,redemptions:redemptionList.filter(r=>r.user_id===p.user_id).map(r=>({...r,code:couponRows.find(c=>c.id===r.coupon_id)?.code||"—"}))}));
    renderInventory();renderCustomers();
  }
  function renderInventory(){
    const term=$("inventorySearch").value.trim().toLowerCase(), filter=$("inventoryStatus").value;
    const rows=couponRows.filter(c=>(filter==="all"||c.status===filter)&&(!term||c.code.toLowerCase().includes(term)));
    const visibleRows=showAllCoupons?rows:rows.slice(0,10);
    $("inventoryStatusText").textContent="Showing "+visibleRows.length+" of "+rows.length+" matching coupon(s) · "+couponRows.filter(c=>c.status==="available").length+" available · "+couponRows.filter(c=>c.status==="redeemed").length+" redeemed.";
    $("toggleAllCoupons").hidden=rows.length<=10;
    $("toggleAllCoupons").textContent=showAllCoupons?"Show latest 10":"View all coupons ("+rows.length+")";
    $("couponInventory").innerHTML=visibleRows.length?'<div class="table-wrap"><table><thead><tr><th>Coupon code</th><th>Reward</th><th>Status</th><th>Created</th><th>Redeemed at</th></tr></thead><tbody>'+visibleRows.map(c=>'<tr><td><b>'+esc(c.code)+'</b></td><td>'+money(c.reward_amount)+'</td><td>'+esc(c.status.toUpperCase())+'</td><td>'+esc(date(c.created_at))+'</td><td>'+esc(date(c.redeemed_at))+'</td></tr>').join("")+'</tbody></table></div>':'<p class="muted">No coupons match this filter.</p>';
  }
  function renderCustomers(){
    const rows=customers.filter(c=>userType==="all"||c.user_type===userType);
    $("customerStatus").textContent=rows.length+" customer profile(s) · "+rows.reduce((n,c)=>n+c.redemptions.length,0)+" coupon redemption(s).";
    $("couponCustomers").innerHTML=rows.length?rows.slice(0,2).map(c=>'<article class="claim-card"><div class="claim-head"><div><b>'+esc(c.full_name)+'</b><div class="claim-meta">'+esc((c.user_type||"").toUpperCase())+(c.firm_name?' · '+esc(c.firm_name):'')+'<br>WhatsApp: '+esc(phone(c.whatsapp_number))+' · UPI: '+esc(c.upi_id)+'<br>'+c.redemptions.length+' redeemed coupon(s)</div></div><div class="claim-amount">'+money(c.redemptions.reduce((n,r)=>n+Number(r.reward_amount||0),0))+'</div></div><div class="claim-meta">'+(c.redemptions.length?'<b>Redeemed coupons:</b><br>'+c.redemptions.map(r=>esc(r.code)+' — '+money(r.reward_amount)+' — '+esc(date(r.redeemed_at))+(r.reward_claim_id?' · Included in claim':' · Not yet claimed')).join("<br>"):'No redeemed coupons yet.')+'</div></article>').join(""):'<p class="muted">No customer profiles found for this category.</p>';
  }
  async function refreshStats(){
    const [codes,claimRows,all,available,redeemed,pending]=await Promise.all([
      db.from("coupon_codes").select("id,reward_amount,status"),
      db.from("coupon_reward_claims").select("total_amount,status"),
      db.from("coupon_codes").select("id",{count:"exact",head:true}),
      db.from("coupon_codes").select("id",{count:"exact",head:true}).eq("status","available"),
      db.from("coupon_codes").select("id",{count:"exact",head:true}).eq("status","redeemed"),
      db.from("coupon_reward_claims").select("id",{count:"exact",head:true}).neq("status","reward_delivered")
    ]);
    $("couponTotal").textContent=all.count??"—";$("couponAvailable").textContent=available.count??"—";$("couponRedeemed").textContent=redeemed.count??"—";$("couponPending").textContent=pending.count??"—";
    if(!codes.error){const rows=codes.data||[],total=rows.reduce((n,r)=>n+Number(r.reward_amount||0),0),live=rows.filter(r=>r.status==="available").reduce((n,r)=>n+Number(r.reward_amount||0),0),used=rows.filter(r=>r.status==="redeemed").reduce((n,r)=>n+Number(r.reward_amount||0),0),availablePct=total>0?live/total*100:0,redeemedPct=total>0?used/total*100:0;$("valueTotal").textContent=money(total);$("valueAvailable").textContent=money(live);$("valueRedeemed").textContent=money(used);$("rewardDonut").style.background=total>0?"conic-gradient(#2f6b4f 0% "+availablePct+"%,#c8a44d "+availablePct+"% 100%)":"conic-gradient(#e5e0d1 0% 100%)";$("rewardDonut").setAttribute("aria-label","Coupon value distribution: "+money(live)+" available ("+availablePct.toFixed(1)+"%), "+money(used)+" redeemed ("+redeemedPct.toFixed(1)+"%)");}
    if(!claimRows.error){const rows=claimRows.data||[],claimed=rows.reduce((n,r)=>n+Number(r.total_amount||0),0),paid=rows.filter(r=>r.status==="reward_delivered").reduce((n,r)=>n+Number(r.total_amount||0),0);$("valueClaimed").textContent=money(claimed);$("valueDelivered").textContent=money(paid);$("valuePending").textContent=money(claimed-paid);}
  }
  async function refreshClaims(){
    $("couponClaimStatus").textContent="Loading reward claims…";
    let q=db.from("coupon_reward_claims").select("*").order("created_at",{ascending:false}).limit(500);
    if(userType!=="all")q=q.eq("user_type",userType);
    const status=$("claimStatus").value;
    if(status==="pending")q=q.neq("status","reward_delivered");
    if(status==="delivered")q=q.eq("status","reward_delivered");
    const {data,error}=await q;
    if(error){$("couponClaimStatus").textContent="Could not load claims: "+error.message;return;}
    claims=data||[];claimRedemptions={};
    if(claims.length){
      const {data:linked,error:linkError}=await db.from("coupon_redemptions").select("id,coupon_id,reward_claim_id,reward_amount,redeemed_at").in("reward_claim_id",claims.map(c=>c.id)).order("redeemed_at",{ascending:true});
      if(linkError){$("couponClaimStatus").textContent="Claims loaded, but coupon details could not load: "+linkError.message;return;}
      for(const r of linked||[]){(claimRedemptions[r.reward_claim_id] ||= []).push({...r,code:couponRows.find(c=>c.id===r.coupon_id)?.code||"Coupon code unavailable"});}
    }
    renderClaims();$("couponClaimStatus").textContent=claims.length+" reward claim(s) shown.";
  }
  function renderClaims(){
    const term=$("claimSearch").value.trim().toLowerCase();
    const rows=claims.filter(c=>!term||[c.full_name,c.whatsapp_number,c.upi_id,c.firm_name,c.id].some(v=>String(v||"").toLowerCase().includes(term)));
    $("couponClaims").innerHTML=rows.length?rows.slice(0,2).map(c=>{
      const isDelivered=c.status==="reward_delivered",approved=c.status==="admin_pass"||isDelivered,linked=claimRedemptions[c.id]||[];
      return '<article class="claim-card"><div class="claim-head"><div><b>'+esc(c.full_name)+'</b><div class="claim-meta">'+esc(c.user_type.toUpperCase())+(c.firm_name?' · '+esc(c.firm_name):'')+'<br>WhatsApp: '+esc(phone(c.whatsapp_number))+' · UPI: '+esc(c.upi_id)+'<br>Claim ID: '+esc(c.id)+' · '+esc(date(c.created_at))+'<br>'+esc(c.coupon_count)+' coupon(s)</div></div><div class="claim-amount">'+money(c.total_amount)+'</div></div><p class="claim-meta">✓ Validation Pass &nbsp; '+(approved?'✓ Admin Pass':'○ Admin Pass')+' &nbsp; '+(isDelivered?'✓ Reward Delivered':'○ Reward Delivered')+'<br>Status: <b>'+esc(c.status.replaceAll("_"," ").toUpperCase())+'</b></p>'+
      (c.transaction_reference?'<p class="claim-meta">Transaction: '+esc(c.transaction_reference)+'</p>':'')+
      (waLink(c.whatsapp_number,"Hello "+c.full_name+", this is Suraj Kiran. Your reward claim of "+money(c.total_amount)+" is currently "+c.status.replaceAll("_"," ").toUpperCase()+". Coupon code(s): "+(linked.map(r=>r.code).join(", ")||"Please refer to your claim details")+". Transaction reference: "+(c.transaction_reference||"Not available")+". Thank you.")?'<p><a class="whatsapp-link" target="_blank" rel="noopener" href="'+waLink(c.whatsapp_number,"Hello "+c.full_name+", this is Suraj Kiran. Your reward claim of "+money(c.total_amount)+" is currently "+c.status.replaceAll("_"," ").toUpperCase()+". Coupon code(s): "+(linked.map(r=>r.code).join(", ")||"Please refer to your claim details")+". Transaction reference: "+(c.transaction_reference||"Not available")+". Thank you.")+'">Send WhatsApp update ↗</a></p>':'')+
      (c.proof_path?'<p class="claim-meta">Payment proof uploaded: '+esc(c.proof_path.split("/").pop())+'</p>':'')+
      '<details class="claim-details"><summary>View claim details ('+linked.length+' coupons)</summary><div class="claim-meta">'+(linked.length?linked.map(r=>esc(r.code)+' — '+money(r.reward_amount)+' — '+esc(date(r.redeemed_at))).join("<br>"):"No linked coupon records found.")+'</div><b>Claim total: '+money(linked.reduce((n,r)=>n+Number(r.reward_amount||0),0))+'</b></details>'+
      (!isDelivered?'<div class="claim-ops">'+(!approved?'<button type="button" data-approve="'+esc(c.id)+'">Admin Pass</button>':'')+'<input type="text" data-txn="'+esc(c.id)+'" placeholder="UPI transaction reference" value="'+esc(c.transaction_reference||'')+'"><input type="file" data-proof="'+esc(c.id)+'" accept="image/jpeg,image/png,image/webp,application/pdf"><button type="button" data-deliver="'+esc(c.id)+'">Mark Reward Delivered</button></div>':'')+'</article>';
    }).join(""):'<p class="muted">No reward claims found.</p>';
  }
  async function refreshAll(){await refreshInventory();await Promise.all([refreshStats(),refreshClaims()]);}
  $("couponTogglePassword").addEventListener("click",()=>{const input=$("couponPassword"),show=input.type==="password";input.type=show?"text":"password";$("couponTogglePassword").textContent=show?"Hide":"Show";$("couponTogglePassword").setAttribute("aria-label",show?"Hide password":"Show password");$("couponTogglePassword").setAttribute("aria-pressed",String(show));});
  $("couponLoginForm").addEventListener("submit",async e=>{
    e.preventDefault();
    const button=e.submitter||$("couponLoginForm").querySelector('button[type="submit"]'),message=$("couponLoginMessage");
    button.disabled=true;message.textContent="Signing in…";
    try{
      const {data,error}=await db.auth.signInWithPassword({email:$("couponEmail").value.trim(),password:$("couponPassword").value});
      if(error){message.textContent="Login failed: "+error.message;return;}
      if(!data?.session){message.textContent="Login did not return an active session. Please try again.";return;}
      message.textContent="Login successful. Checking admin access…";
      await verify(data.session);
    }catch(err){message.textContent="Login error: "+(err?.message||"Unexpected error. Please refresh and try again.");}
    finally{button.disabled=false;}
  });
  $("downloadCouponTemplate").addEventListener("click",()=>{const ws=XLSX.utils.aoa_to_sheet([["Coupon Code","Reward Amount"],["SK100001",5],["SK100002",10],["SK100003",20],["SK100004",40]]);ws["!cols"]=[{wch:24},{wch:18}];const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"Coupons");XLSX.writeFile(wb,"Suraj-Kiran-Coupon-Import-Template.xlsx");});
  $("importCoupons").addEventListener("click",async()=>{
    const file=$("couponExcelFile").files[0],status=$("couponImportStatus"),button=$("importCoupons");
    if(!file){status.textContent="Choose an Excel or CSV file first.";return;}
    button.disabled=true;status.textContent="Reading Excel file…";
    try{
      const wb=XLSX.read(await file.arrayBuffer(),{type:"array"}),rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:""});
      if(!rows.length)throw new Error("The first sheet is empty.");
      const key=k=>String(k).trim().toLowerCase().replace(/[^a-z]/g,"");
      const headers=Object.keys(rows[0]),codeKey=headers.find(k=>["couponcode","code"].includes(key(k))),amountKey=headers.find(k=>["rewardamount","amount","winningamount"].includes(key(k)));
      if(!codeKey||!amountKey)throw new Error("Required columns: Coupon Code and Reward Amount.");
      const seen=new Set(),records=rows.map((r,i)=>{const code=String(r[codeKey]||"").trim().toUpperCase().replace(/\s+/g,""),amount=Number(String(r[amountKey]).replace(/[₹, ]/g,""));if(!code)throw new Error("Missing coupon code in row "+(i+2));if(!Number.isFinite(amount)||amount<=0)throw new Error("Invalid reward amount in row "+(i+2));if(seen.has(code))throw new Error("Duplicate coupon code in Excel: "+code);seen.add(code);return {code,reward_amount:amount};});
      const batch=await db.from("coupon_import_batches").insert({source_filename:file.name,imported_by:sessionUser.id,total_codes:records.length}).select("id").single();
      if(batch.error)throw batch.error;
      let inserted=0;
      for(let i=0;i<records.length;i+=250){const chunk=records.slice(i,i+250).map(x=>({...x,batch_id:batch.data.id}));const {error}=await db.from("coupon_codes").insert(chunk);if(error)throw new Error("Import stopped after "+inserted+" rows: "+error.message);inserted+=chunk.length;}
      status.textContent="Successfully imported "+inserted+" coupon codes. Existing codes were not changed."; $("couponExcelFile").value="";await refreshStats();
    }catch(err){status.textContent="Import failed: "+(err.message||String(err));}
    finally{button.disabled=false;}
  });
  $("couponClaims").addEventListener("click",async e=>{
    const approve=e.target.closest("[data-approve]"),deliver=e.target.closest("[data-deliver]");
    if(approve){approve.disabled=true;const {error}=await db.from("coupon_reward_claims").update({status:"admin_pass"}).eq("id",approve.dataset.approve);if(error){alert(error.message);approve.disabled=false;}else await refreshAll();return;}
    if(deliver){
      const id=deliver.dataset.deliver,ref=document.querySelector('[data-txn="'+CSS.escape(id)+'"]').value.trim(),file=document.querySelector('[data-proof="'+CSS.escape(id)+'"]').files[0];
      if(!ref||!file){alert("Enter the UPI transaction reference and upload the payment screenshot/PDF first.");return;}
      if(file.size>5*1024*1024||!["image/jpeg","image/png","image/webp","application/pdf"].includes(file.type)){alert("Choose a JPG, PNG, WebP or PDF file up to 5 MB.");return;}
      deliver.disabled=true;const path=id+"/"+Date.now()+"-"+file.name.replace(/[^a-zA-Z0-9._-]/g,"_");
      const upload=await db.storage.from("coupon-payment-proofs").upload(path,file,{upsert:false,contentType:file.type});
      if(upload.error){alert("Proof upload failed: "+upload.error.message);deliver.disabled=false;return;}
      const {error}=await db.from("coupon_reward_claims").update({status:"reward_delivered",transaction_reference:ref,proof_path:path}).eq("id",id);
      if(error){alert("Payment proof uploaded, but status was not changed: "+error.message);deliver.disabled=false;return;}
      await refreshAll();
    }
  });
  document.querySelectorAll("[data-user-type]").forEach(b=>b.addEventListener("click",()=>{userType=b.dataset.userType;document.querySelectorAll("[data-user-type]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));renderCustomers();void refreshClaims();}));
  $("inventoryStatus").addEventListener("change",renderInventory);$("inventorySearch").addEventListener("input",renderInventory);$("toggleAllCoupons").addEventListener("click",()=>{showAllCoupons=!showAllCoupons;renderInventory();});
  $("claimStatus").addEventListener("change",refreshClaims);$("claimSearch").addEventListener("input",renderClaims);
  $("showAllTransactions").addEventListener("click",()=>{$("claimStatus").value="all";void refreshClaims();});
  $("couponRefresh").addEventListener("click",refreshAll);
  $("couponSignOut").addEventListener("click",async()=>{await db.auth.signOut();$("couponDashboard").hidden=true;$("couponLogin").hidden=false;});
  db.auth.getSession().then(({data})=>{if(data.session)void verify(data.session);});
  db.auth.onAuthStateChange((_event,session)=>{if(!session){$("couponDashboard").hidden=true;$("couponLogin").hidden=false;}});
})();
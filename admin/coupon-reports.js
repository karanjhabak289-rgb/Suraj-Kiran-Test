(() => {
 const cfg=window.SURAJ_SUPABASE_CONFIG,$=id=>document.getElementById(id);
 if(!cfg?.url||!cfg?.publishableKey||!window.supabase?.createClient){$("reportLoginMessage").textContent="Supabase is not configured.";return;}
 const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
 let reportView=new URLSearchParams(location.search).get("view")==="claims"?"claims":"customers",userType="all",profiles=[],redemptions=[],coupons=[],claims=[],claimItems={};
 const esc=v=>String(v??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const money=v=>"₹"+Number(v||0).toLocaleString("en-IN",{maximumFractionDigits:2});
 const waLink=(v,message)=>{let d=String(v||"").replace(/\D/g,"");if(d.length===10)d="91"+d;else if(d.startsWith("0")&&d.length===11)d="91"+d.slice(1);return d.length>=11&&d.length<=15?"https://wa.me/"+d+"?text="+encodeURIComponent(message):"";};
 const phone=v=>{const d=String(v||"").replace(/\D/g,"");return d?(d.startsWith("91")?"+91 "+d.slice(2):"+91 "+d):"—";};
 const date=v=>v?new Date(v).toLocaleString("en-IN"):"—";
 function setPressed(selector,key,value){document.querySelectorAll(selector).forEach(b=>b.setAttribute("aria-pressed",String(b.dataset[key]===value)));}
 async function init(){
  const {data:{session}}=await db.auth.getSession();
  if(!session){$("reportLoginMessage").textContent="Please sign in to the Coupon Management page first, then open this report again.";return;}
  const {data:admin,error:adminError}=await db.from("admin_users").select("role").eq("user_id",session.user.id).maybeSingle();
  if(adminError||!admin){$("reportLoginMessage").textContent="This account is not authorised for admin reports.";return;}
  $("reportLoginMessage").hidden=true;$("reportApp").hidden=false;
  const [p,r,c,cl]=await Promise.all([
   db.from("coupon_profiles").select("user_id,full_name,whatsapp_number,upi_id,user_type,firm_name,updated_at").order("updated_at",{ascending:false}).limit(5000),
   db.from("coupon_redemptions").select("id,coupon_id,user_id,reward_claim_id,reward_amount,redeemed_at").order("redeemed_at",{ascending:false}).limit(10000),
   db.from("coupon_codes").select("id,code,reward_amount,status").limit(10000),
   db.from("coupon_reward_claims").select("*").order("created_at",{ascending:false}).limit(5000)
  ]);
  const err=p.error||r.error||c.error||cl.error;
  if(err){$("reportStatus").textContent="Could not load reports: "+err.message;return;}
  profiles=p.data||[];redemptions=r.data||[];coupons=c.data||[];claims=cl.data||[];
  for(const claim of claims){if(claim.proof_path){const signed=await db.storage.from("coupon-payment-proofs").createSignedUrl(claim.proof_path,3600);if(!signed.error&&signed.data?.signedUrl)claim.proof_signed_url=signed.data.signedUrl;}}
  const codeById=new Map(coupons.map(x=>[x.id,x.code]));
  redemptions=redemptions.map(x=>({...x,code:codeById.get(x.coupon_id)||"Coupon code unavailable"}));
  for(const x of redemptions){if(x.reward_claim_id)(claimItems[x.reward_claim_id] ||= []).push(x);}
  render();
 }
 function filteredProfiles(){
  const term=$("reportSearch").value.trim().toLowerCase();
  return profiles.filter(p=>(userType==="all"||p.user_type===userType)&&(!term||[p.full_name,phone(p.whatsapp_number),p.upi_id,p.firm_name,...redemptions.filter(r=>r.user_id===p.user_id).map(r=>r.code)].some(v=>String(v||"").toLowerCase().includes(term))));
 }
 function filteredClaims(){
  const term=$("reportSearch").value.trim().toLowerCase(),status=$("reportClaimStatus").value;
  return claims.filter(c=>(userType==="all"||c.user_type===userType)&&(status==="all"||c.status===status)&&(!term||[c.full_name,phone(c.whatsapp_number),c.upi_id,c.firm_name,c.id,...(claimItems[c.id]||[]).map(r=>r.code)].some(v=>String(v||"").toLowerCase().includes(term))));
 }
 function renderCustomers(){
  const rows=filteredProfiles();
  $("customerReport").innerHTML=rows.length?rows.map(p=>{
   const items=redemptions.filter(r=>r.user_id===p.user_id),sum=items.reduce((n,r)=>n+Number(r.reward_amount||0),0);
   return '<article class="report-card"><div class="report-card-head"><div><b>'+esc(p.full_name)+'</b><div class="report-meta">'+esc((p.user_type||"").toUpperCase())+(p.firm_name?' · '+esc(p.firm_name):'')+'<br>WhatsApp: '+esc(phone(p.whatsapp_number))+' · UPI: '+esc(p.upi_id)+'<br>'+items.length+' redeemed coupon(s)</div></div><div class="report-amount">'+money(sum)+'</div></div><div class="report-table-wrap"><table><thead><tr><th>Coupon code</th><th>Reward</th><th>Redeemed at</th><th>Claim status</th></tr></thead><tbody>'+(items.length?items.map(r=>{const claim=claims.find(c=>c.id===r.reward_claim_id);return '<tr><td>'+esc(r.code)+'</td><td>'+money(r.reward_amount)+'</td><td>'+esc(date(r.redeemed_at))+'</td><td>'+esc(claim?claim.status.replaceAll("_"," ").toUpperCase():"Not claimed")+'</td></tr>';}).join(""):'<tr><td colspan="4">No redeemed coupons.</td></tr>')+'</tbody></table></div></article>';
  }).join(""):'<p class="report-empty">No customer profiles found for this category.</p>';
  return rows;
 }
 function renderClaims(){
  const rows=filteredClaims();
  $("claimReport").innerHTML=rows.length?'<div class="report-table-wrap"><table><thead><tr><th>Customer / Firm</th><th>Type</th><th>WhatsApp</th><th>UPI ID</th><th>Claim date</th><th>Coupons</th><th>Claim amount</th><th>Status</th><th>Transaction reference</th></tr></thead><tbody>'+rows.map(c=>'<tr><td><b>'+esc(c.full_name)+'</b><br>'+esc(c.firm_name)+'</td><td>'+esc(c.user_type)+'</td><td>'+esc(phone(c.whatsapp_number))+(waLink(c.whatsapp_number,"Hello "+c.full_name+", this is Suraj Kiran. Your reward of "+money(c.total_amount)+" has status: "+c.status.replaceAll("_"," ").toUpperCase()+". Coupon code(s): "+((claimItems[c.id]||[]).map(r=>r.code).join(", ")||"Not available")+". Transaction reference: "+(c.transaction_reference||"Not available")+". Thank you for choosing Suraj Kiran.")?'<br><a class="whatsapp-link" target="_blank" rel="noopener" href="'+waLink(c.whatsapp_number,"Hello "+c.full_name+", this is Suraj Kiran. Your reward of "+money(c.total_amount)+" has status: "+c.status.replaceAll("_"," ").toUpperCase()+". Coupon code(s): "+((claimItems[c.id]||[]).map(r=>r.code).join(", ")||"Not available")+". Transaction reference: "+(c.transaction_reference||"Not available")+". Thank you for choosing Suraj Kiran.")+'">Send WhatsApp ↗</a>':'')+(c.proof_signed_url?'<br><a class="proof-download-link" target="_blank" rel="noopener" href="'+esc(c.proof_signed_url)+'" download>Download payment screenshot ↗</a>':'')+'</td><td>'+esc(c.upi_id)+'</td><td>'+esc(date(c.created_at))+'</td><td>'+esc((claimItems[c.id]||[]).map(r=>r.code).join(", "))+'</td><td><b>'+money(c.total_amount)+'</b></td><td>'+esc(c.status.replaceAll("_"," ").toUpperCase())+'</td><td>'+esc(c.transaction_reference)+'</td></tr>').join("")+'</tbody></table></div>':'<p class="report-empty">No reward claims found for this filter.</p>';
  return rows;
 }
 function render(){
  setPressed("[data-report-view]","reportView",reportView);setPressed("[data-report-type]","reportType",userType);
  $("customerReportSection").hidden=reportView!=="customers";$("claimReportSection").hidden=reportView!=="claims";
  $("reportClaimStatus").hidden=reportView!=="claims";
  const a=filteredProfiles(),b=filteredClaims();
  renderCustomers();renderClaims();
  $("reportStatus").textContent=reportView==="customers"?a.length+" customer profile(s) · "+a.reduce((n,p)=>n+redemptions.filter(r=>r.user_id===p.user_id).length,0)+" coupon redemption(s).":b.length+" reward claim(s) · "+money(b.reduce((n,c)=>n+Number(c.total_amount||0),0))+" total claimed.";
 }
 function exportExcel(){
  const customerRows=filteredProfiles(),claimRows=filteredClaims();
  const customerSheet=[["Customer Name","Category","Firm","WhatsApp","UPI ID","Coupon Code","Reward Amount","Redeemed At","Claim Status"]];
  for(const p of customerRows){const items=redemptions.filter(r=>r.user_id===p.user_id);if(!items.length)customerSheet.push([p.full_name,p.user_type,p.firm_name,phone(p.whatsapp_number),p.upi_id,"",0,"",""]);else for(const r of items){const claim=claims.find(c=>c.id===r.reward_claim_id);customerSheet.push([p.full_name,p.user_type,p.firm_name,phone(p.whatsapp_number),p.upi_id,r.code,Number(r.reward_amount||0),date(r.redeemed_at),claim?.status||"not_claimed"]);}}
  const claimSheet=[["Customer Name","Category","Firm","WhatsApp","UPI ID","Claim ID","Claim Date","Coupon Count","Coupon Codes","Claim Amount","Status","Transaction Reference","Payment Proof"]];
  for(const c of claimRows)claimSheet.push([c.full_name,c.user_type,c.firm_name,phone(c.whatsapp_number),c.upi_id,c.id,date(c.created_at),c.coupon_count,(claimItems[c.id]||[]).map(r=>r.code).join(", "),Number(c.total_amount||0),c.status,c.transaction_reference,c.proof_path]);
  const wb=XLSX.utils.book_new();const ws1=XLSX.utils.aoa_to_sheet(customerSheet),ws2=XLSX.utils.aoa_to_sheet(claimSheet);
  ws1["!cols"]=[{wch:24},{wch:14},{wch:24},{wch:18},{wch:28},{wch:18},{wch:15},{wch:24},{wch:20}];
  ws2["!cols"]=[{wch:24},{wch:14},{wch:24},{wch:18},{wch:28},{wch:38},{wch:24},{wch:12},{wch:40},{wch:15},{wch:22},{wch:24},{wch:35}];
  XLSX.utils.book_append_sheet(wb,ws1,"Customer Details");XLSX.utils.book_append_sheet(wb,ws2,"Reward Claims");
  XLSX.writeFile(wb,"Suraj-Kiran-"+userType+"-Coupon-Report.xlsx");
 }
 document.querySelectorAll("[data-report-view]").forEach(b=>b.addEventListener("click",()=>{reportView=b.dataset.reportView;render();}));
 document.querySelectorAll("[data-report-type]").forEach(b=>b.addEventListener("click",()=>{userType=b.dataset.reportType;render();}));
 $("reportSearch").addEventListener("input",render);$("reportClaimStatus").addEventListener("change",render);$("exportReports").addEventListener("click",exportExcel);
 init().catch(e=>{$("reportLoginMessage").textContent="Report error: "+(e?.message||String(e));});
})();
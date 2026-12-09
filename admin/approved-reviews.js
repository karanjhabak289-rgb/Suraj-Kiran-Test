(() => {
  const cfg=window.SURAJ_SUPABASE_CONFIG;
  const status=document.getElementById("approvedStatus"),host=document.getElementById("approvedReviewsList");
  const expiryKey=cfg?.url?"suraj-admin-session-expiry:"+cfg.url:"";
  const esc=v=>String(v??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const date=v=>v?new Date(v).toLocaleDateString("en-IN"):"—";
  if(!cfg?.url||!cfg?.publishableKey||!window.supabase?.createClient){status.textContent="Secure admin connection is not configured.";return;}
  const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
  function clearExpiry(){try{localStorage.removeItem(expiryKey);}catch(_){}}
  async function load(){
    status.textContent="Loading approved reviews…";
    const {data,error}=await db.rpc("admin_list_product_reviews");
    if(error){status.textContent="Approved reviews could not be loaded: "+error.message;host.innerHTML="";return;}
    const rows=(data||[]).filter(r=>r.moderation_status==="approved");
    status.textContent=rows.length+" approved review(s)";
    host.innerHTML=rows.length?(await Promise.all(rows.map(async r=>{
      let photos="";
      for(const path of (r.photo_paths||[])){
        const {data:photo,error:photoError}=await db.storage.from("review-photos").createSignedUrl(path,3600);
        if(!photoError&&photo?.signedUrl)photos+='<div class="review-admin-photo"><a href="'+esc(photo.signedUrl)+'" target="_blank" rel="noopener"><img src="'+esc(photo.signedUrl)+'" alt="Customer review upload"></a></div>';
      }
      return '<article class="review-admin-card"><div class="review-admin-top"><div><strong>'+esc(r.product_name||"Product")+'</strong><div class="review-admin-meta">'+esc(r.reviewer_name)+' · '+date(r.created_at)+'</div></div><span class="pill good">approved</span></div><div class="review-admin-stars">'+("★".repeat(Number(r.rating)||0))+("☆".repeat(5-(Number(r.rating)||0)))+'</div><p>'+esc(r.review_text)+'</p>'+(photos?'<div class="review-admin-photos">'+photos+'</div>':'<p class="stock-help">No customer photos attached.</p>')+'</article>';
    }))).join(""):'<div class="panel"><p>No approved reviews yet.</p></div>';
  }
  async function start(){
    const {data:{session}}=await db.auth.getSession();
    let expiry=0;try{expiry=Number(localStorage.getItem(expiryKey))||0;}catch(_){}
    if(!session?.user||!expiry||Date.now()>=expiry){clearExpiry();await db.auth.signOut({scope:"local"});status.textContent="Your admin session has expired. Please sign in again.";host.innerHTML='<a href="index.html">Return to Admin sign in</a>';return;}
    const {data,error}=await db.rpc("is_admin");
    if(error||data!==true){clearExpiry();await db.auth.signOut({scope:"local"});status.textContent="This account is not authorised.";return;}
    document.getElementById("approvedSignedIn").textContent="Signed in as "+session.user.email+" · Secure 12-hour session";
    await load();
  }
  document.getElementById("approvedRefresh").addEventListener("click",load);
  document.getElementById("approvedSignOut").addEventListener("click",async()=>{clearExpiry();await db.auth.signOut({scope:"local"});location.href="index.html";});
  start();
})();
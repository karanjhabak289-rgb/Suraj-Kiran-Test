/* Customer reviews: verified delivered orders only. */
(() => {
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const stars=n=>"★".repeat(Number(n)||0)+"☆".repeat(5-(Number(n)||0));
  const date=v=>v?new Date(v).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}):"";
  function getDb(){const c=window.SURAJ_SUPABASE_CONFIG;if(!c?.url||!c?.publishableKey||!window.supabase?.createClient)return null;return window.SURAJ_DB||(window.SURAJ_DB=window.supabase.createClient(c.url,c.publishableKey));}

  async function init(product){
    const detail=document.getElementById("productDetails"),db=getDb();
    if(!detail||!db||!product?.dbId)return;
    const section=document.createElement("section");
    section.className="sk-reviews";section.id="customerReviews";
    section.innerHTML=`
      <div class="sk-reviews-head"><span class="eyebrow">REAL CUSTOMER EXPERIENCES</span><h2>Customer Reviews</h2><p class="muted">Only customers with a delivered order can submit a review. New submissions are checked before appearing publicly.</p></div>
      <div class="sk-review-summary" id="skReviewSummary">Loading customer feedback…</div>
      <div class="sk-review-list" id="skReviewList"></div>
      <div class="sk-review-form-wrap">
        <h3>Share your experience</h3>
        <div id="skReviewAuth"><p>Sign in with the email address used for your order to check your purchase eligibility.</p>
          <form id="skReviewLogin"><label for="skReviewEmail">Order email address</label><input id="skReviewEmail" type="email" autocomplete="email" required placeholder="you@example.com"><button class="btn btn-primary" id="skReviewLoginBtn" type="submit">Email me a secure sign-in link</button></form>
          <p class="small muted" id="skReviewAuthMessage" role="status"></p>
        </div>
        <div id="skReviewComposer" hidden><p class="small muted" id="skReviewEligibility"></p>
          <form id="skReviewForm" hidden>
            <label for="skReviewOrderItem">Verified delivered purchase</label><select id="skReviewOrderItem" required></select>
            <label for="skReviewRating">Your rating</label><select id="skReviewRating" required><option value="">Choose stars</option><option value="5">★★★★★ — Excellent</option><option value="4">★★★★☆ — Very good</option><option value="3">★★★☆☆ — Good</option><option value="2">★★☆☆☆ — Could be better</option><option value="1">★☆☆☆☆ — Poor</option></select>
            <label for="skReviewText">Your review <span class="small muted">(optional)</span></label><textarea id="skReviewText" maxlength="1500" rows="5" placeholder="Share a few words about your experience, or leave this blank to submit only your star rating."></textarea>
            <label for="skReviewPhotos">Add up to 3 photos (optional)</label><input id="skReviewPhotos" type="file" accept="image/jpeg,image/png,image/webp" multiple><p class="small muted">JPG, PNG or WebP · Maximum 5 MB per photo.</p>
            <button class="btn btn-primary" id="skReviewSubmit" type="submit">Submit review</button>
          </form>
          <button type="button" class="btn btn-ghost" id="skReviewSignOut">Sign out</button>
        </div>
      </div>
      <dialog class="sk-review-lightbox" id="skReviewLightbox"><button type="button" id="skReviewLightboxClose" aria-label="Close photo">×</button><img id="skReviewLightboxImage" alt="Customer review photo"></dialog>`;
    detail.insertAdjacentElement("afterend",section);
    const $=id=>section.querySelector("#"+id);
    const summary=$("skReviewSummary"),list=$("skReviewList"),auth=$("skReviewAuth"),composer=$("skReviewComposer"),authMessage=$("skReviewAuthMessage"),form=$("skReviewForm"),eligibility=$("skReviewEligibility"),itemSelect=$("skReviewOrderItem"),lightbox=$("skReviewLightbox");

    const {data:reviews,error}=await db.from("product_reviews").select("id,rating,review_text,reviewer_name,photo_paths,created_at").eq("product_id",product.dbId).eq("moderation_status","approved").order("created_at",{ascending:false}).limit(50);
    if(error){summary.textContent="Customer reviews will be available soon.";}
    else{
      const count=(reviews||[]).length,avg=count?reviews.reduce((s,r)=>s+Number(r.rating),0)/count:0;
      summary.innerHTML=count?`<div class="sk-review-score"><strong>${avg.toFixed(1)}</strong><span class="sk-stars" aria-label="${avg.toFixed(1)} out of 5 stars">${stars(Math.round(avg))}</span><span>${count} verified ${count===1?"review":"reviews"}</span></div>`:'<p class="sk-no-reviews">No customer reviews yet. Be the first verified buyer to share your experience.</p>';
      list.innerHTML=(await Promise.all((reviews||[]).map(async r=>{
        const name=String(r.reviewer_name||"Customer").trim().split(/\s+/)[0]||"Customer";
        const photoUrls=await Promise.all((r.photo_paths||[]).map(async path=>{
          const {data,error}=await db.storage.from("review-photos").createSignedUrl(path,3600);
          return error?null:data?.signedUrl||null;
        }));
        const photos=photoUrls.filter(Boolean).map(url=>`<button type="button" class="sk-review-photo" data-review-photo="${esc(url)}" aria-label="Enlarge customer photo"><img src="${esc(url)}" alt="Customer-submitted tea photo" loading="lazy"></button>`).join("");
        return `<article class="sk-review-card"><div class="sk-review-card-top"><strong>${esc(name)}</strong><span class="sk-stars" aria-label="${r.rating} out of 5 stars">${stars(r.rating)}</span></div><p>${esc(r.review_text).replace(/\n/g,"<br>")}</p>${photos?'<div class="sk-review-photos">'+photos+'</div>':""}<span class="small muted">${date(r.created_at)} · Verified purchase</span></article>`;
      }))).join("");
    }

    async function loadEligibility(user){
      auth.hidden=true;composer.hidden=false;eligibility.textContent="Checking delivered purchases for "+user.email+"…";
      const {data,error}=await db.rpc("get_my_reviewable_items",{p_product_id:product.dbId});
      if(error){eligibility.textContent="We could not check purchase eligibility. Please try again later.";form.hidden=true;return;}
      if(!data?.length){eligibility.textContent="No eligible delivered purchase found for this tea, or you have already reviewed each eligible purchase. Reviews are available after delivery.";form.hidden=true;return;}
      itemSelect.innerHTML=data.map(x=>`<option value="${esc(x.order_item_id)}">${esc(x.product_name)} · ${date(x.order_created_at)} · Qty ${esc(x.quantity)}</option>`).join("");
      eligibility.textContent="Your delivered purchase is verified. You can submit one review for each eligible order item.";form.hidden=false;
    }
    $("skReviewLogin").addEventListener("submit",async e=>{
      e.preventDefault();const btn=$("skReviewLoginBtn");btn.disabled=true;authMessage.textContent="Sending secure sign-in link…";
      const email=$("skReviewEmail").value.trim().toLowerCase(),redirectTo=window.location.href.split("#")[0];
      const {error}=await db.auth.signInWithOtp({email,options:{shouldCreateUser:true,emailRedirectTo:redirectTo}});
      btn.disabled=false;authMessage.textContent=error?"Could not send the email: "+error.message:"Sign-in link sent. Open it on this device to continue.";
    });
    form.addEventListener("submit",async e=>{
      e.preventDefault();const btn=$("skReviewSubmit"),files=[...$("skReviewPhotos").files],itemId=itemSelect.value,reviewText=$("skReviewText").value.trim();
      if(!$("skReviewRating").value){eligibility.textContent="Please select a star rating before submitting.";return;}
      if(reviewText.length>0&&reviewText.length<10){eligibility.textContent="If you add a comment, please write at least 10 characters. You can also leave it blank and submit only your star rating.";return;}
      if(files.length>3||files.some(f=>!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>5*1024*1024)){eligibility.textContent="Choose up to 3 JPG, PNG or WebP photos, each no larger than 5 MB.";return;}
      btn.disabled=true;btn.textContent="Submitting…";const paths=[];
      for(const file of files){
        const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";
        const path=itemId+"/"+crypto.randomUUID()+"."+ext;
        const {error}=await db.storage.from("review-photos").upload(path,file,{contentType:file.type,upsert:false});
        if(error){
          if(paths.length)await db.storage.from("review-photos").remove(paths);
          eligibility.textContent="Photo upload failed: "+error.message;
          btn.disabled=false;btn.textContent="Submit review";return;
        }
        paths.push(path);
      }
      const {error}=await db.rpc("submit_verified_product_review",{p_order_item_id:itemId,p_rating:Number($("skReviewRating").value),p_review_text:reviewText,p_photo_paths:paths});
      btn.disabled=false;btn.textContent="Submit review";
      if(error){
        if(paths.length)await db.storage.from("review-photos").remove(paths);
        eligibility.textContent="We could not submit your review: "+error.message;
        return;
      }
      form.reset();form.hidden=true;eligibility.textContent="Thank you! Your review has been received and will appear after our team checks it.";
    });
    $("skReviewSignOut").addEventListener("click",async()=>{await db.auth.signOut();composer.hidden=true;auth.hidden=false;authMessage.textContent="You have signed out.";});
    list.addEventListener("click",e=>{const b=e.target.closest("[data-review-photo]");if(!b)return;$("skReviewLightboxImage").src=b.dataset.reviewPhoto;lightbox.showModal();});
    $("skReviewLightboxClose").addEventListener("click",()=>lightbox.close());
    lightbox.addEventListener("click",e=>{if(e.target===lightbox)lightbox.close();});
    const {data:session}=await db.auth.getSession();if(session.session?.user)await loadEligibility(session.session.user);
    db.auth.onAuthStateChange((_event,s)=>{if(s?.user)void loadEligibility(s.user);else{composer.hidden=true;auth.hidden=false;}});
  }
  window.SurajProductReviews={init};
})();
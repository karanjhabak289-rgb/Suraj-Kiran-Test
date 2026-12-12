/* Public approved reviews. All customer submissions are handled in My Orders. */
(() => {
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const stars=n=>"★".repeat(Number(n)||0)+"☆".repeat(5-(Number(n)||0));
  const date=v=>v?new Date(v).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}):"";
  function getDb(){const c=window.SURAJ_SUPABASE_CONFIG;if(!c?.url||!c?.publishableKey||!window.supabase?.createClient)return null;return window.SURAJ_DB||(window.SURAJ_DB=window.supabase.createClient(c.url,c.publishableKey));}
  async function init(product){
    const detail=document.getElementById("productDetails"),db=getDb();
    if(!detail||!db||!product?.dbId)return;
    const section=document.createElement("section");section.className="sk-reviews";section.id="customerReviews";
    section.innerHTML=`
      <div class="sk-reviews-head"><span class="eyebrow">REAL CUSTOMER EXPERIENCES</span><h2>Customer Reviews</h2><p class="muted">Reviews from verified buyers. Every new review is checked before appearing publicly.</p></div>
      <div class="sk-review-summary" id="skReviewSummary">Loading customer feedback…</div>
      <div class="sk-review-list" id="skReviewList"></div>
      <div class="sk-review-form-wrap"><h3>Share your experience</h3><p>Purchased this tea from Suraj Kiran? Sign in once to see all your orders, then rate delivered purchases and add comments or photos.</p><a class="btn btn-primary" href="my-orders.html">Go to My Orders →</a></div>
      <dialog class="sk-review-lightbox" id="skReviewLightbox"><button type="button" id="skReviewLightboxClose" aria-label="Close photo">×</button><img id="skReviewLightboxImage" alt="Customer review photo"></dialog>`;
    detail.insertAdjacentElement("afterend",section);
    const $=id=>section.querySelector("#"+id),summary=$("skReviewSummary"),list=$("skReviewList"),lightbox=$("skReviewLightbox");
    const {data:reviews,error}=await db.from("product_reviews").select("id,rating,review_text,reviewer_name,photo_paths,created_at").eq("product_id",product.dbId).eq("moderation_status","approved").order("created_at",{ascending:false}).limit(50);
    if(error)summary.textContent="Customer reviews will be available soon.";
    else{
      const count=(reviews||[]).length,avg=count?reviews.reduce((s,r)=>s+Number(r.rating),0)/count:0;
      summary.innerHTML=count?'<div class="sk-review-score"><strong>'+avg.toFixed(1)+'</strong><span class="sk-stars" aria-label="'+avg.toFixed(1)+' out of 5 stars">'+stars(Math.round(avg))+'</span><span>'+count+' verified '+(count===1?'review':'reviews')+'</span></div>':'<p class="sk-no-reviews">No customer reviews yet. Be the first verified buyer to share your experience.</p>';

      // Add Product review rich-result data only from approved, real customer reviews.
      // The UI query is capped at 50; only publish an aggregate when we know this
      // result set is complete (fewer than 50 records). Never invent ratings/reviews.
      const validRatings=(reviews||[]).filter(r=>Number.isFinite(Number(r.rating))&&Number(r.rating)>=1&&Number(r.rating)<=5);
      const schemaReviews=validRatings.filter(r=>String(r.review_text||"").trim()&&String(r.reviewer_name||"").trim());
      const schemaNode=document.getElementById("surajProductSchema");
      if(schemaNode&&validRatings.length>0){
        try{
          const schema=JSON.parse(schemaNode.textContent);
          if(schema["@type"]==="Product"){
            if(validRatings.length<50){
              const ratingAverage=validRatings.reduce((sum,r)=>sum+Number(r.rating),0)/validRatings.length;
              schema.aggregateRating={"@type":"AggregateRating","ratingValue":Number(ratingAverage.toFixed(2)),"reviewCount":validRatings.length,"bestRating":5,"worstRating":1};
            }
            if(schemaReviews.length){
              schema.review=schemaReviews.map(r=>({
                "@type":"Review",
                "author":{"@type":"Person","name":String(r.reviewer_name).trim()},
                "datePublished":r.created_at?new Date(r.created_at).toISOString().slice(0,10):undefined,
                "reviewBody":String(r.review_text).trim(),
                "reviewRating":{"@type":"Rating","ratingValue":Number(r.rating),"bestRating":5,"worstRating":1}
              })).map(review=>Object.fromEntries(Object.entries(review).filter(([,value])=>value!==undefined)));
            }
            schemaNode.textContent=JSON.stringify(schema);
          }
        }catch(schemaError){console.warn("Approved review structured data could not be added.",schemaError);}
      }
      list.innerHTML=(await Promise.all((reviews||[]).map(async r=>{
        const name=String(r.reviewer_name||"Customer").trim().split(/\s+/)[0]||"Customer";
        const photoUrls=await Promise.all((r.photo_paths||[]).map(async path=>{const {data,error}=await db.storage.from("review-photos").createSignedUrl(path,3600);return error?null:data?.signedUrl||null;}));
        const photos=photoUrls.filter(Boolean).map(url=>'<button type="button" class="sk-review-photo" data-review-photo="'+esc(url)+'" aria-label="Enlarge customer photo"><img src="'+esc(url)+'" alt="Customer-submitted tea photo" loading="lazy"></button>').join("");
        return '<article class="sk-review-card"><div class="sk-review-card-top"><strong>'+esc(name)+'</strong><span class="sk-stars" aria-label="'+Number(r.rating)+' out of 5 stars">'+stars(r.rating)+'</span></div><p>'+esc(r.review_text).replace(/\n/g,"<br>")+'</p>'+(photos?'<div class="sk-review-photos">'+photos+'</div>':"")+'<span class="small muted">'+date(r.created_at)+' · Verified purchase</span></article>';
      }))).join("");
    }
    list.addEventListener("click",e=>{const b=e.target.closest("[data-review-photo]");if(!b)return;$("skReviewLightboxImage").src=b.dataset.reviewPhoto;lightbox.showModal();});
    $("skReviewLightboxClose").addEventListener("click",()=>lightbox.close());
    lightbox.addEventListener("click",e=>{if(e.target===lightbox)lightbox.close();});
  }
  window.SurajProductReviews={init};
})();
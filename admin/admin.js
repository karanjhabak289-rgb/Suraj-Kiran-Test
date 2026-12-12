(() => {
  const cfg = window.SURAJ_SUPABASE_CONFIG;
  const el = id => document.getElementById(id);
  const login = el("loginPanel"), dash = el("dashboardPanel");
  const loginForm = el("loginForm"), loginBtn = el("loginButton");
  const loginMsg = el("loginMessage");
  if (!cfg?.url || !cfg?.publishableKey || !window.supabase?.createClient) {
    loginMsg.textContent = "Supabase connection is not configured.";
    loginBtn.disabled = true;
    return;
  }
  const db = window.supabase.createClient(cfg.url, cfg.publishableKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
  const ADMIN_SESSION_KEY = "suraj-admin-session-expiry:" + cfg.url;
  const ADMIN_SESSION_MS = 12 * 60 * 60 * 1000;
  function readAdminExpiry(){try{return Number(localStorage.getItem(ADMIN_SESSION_KEY))||0;}catch(_){return 0;}}
  function writeAdminExpiry(){try{localStorage.setItem(ADMIN_SESSION_KEY,String(Date.now()+ADMIN_SESSION_MS));return true;}catch(_){return false;}}
  function clearAdminExpiry(){try{localStorage.removeItem(ADMIN_SESSION_KEY);}catch(_){}}
  async function expireAdminSession(message="Admin session expired. Please sign in again."){
    clearAdminExpiry();
    await db.auth.signOut({scope:"local"});
    signedOut(message);
  }
  function enforceAdminExpiry(){
    if(!dash.hidden && (!readAdminExpiry() || Date.now()>=readAdminExpiry()))void expireAdminSession();
  }
  window.setInterval(enforceAdminExpiry,30000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)enforceAdminExpiry();});
  const esc = v => String(v ?? "—").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
  const money = v => new Intl.NumberFormat("en-IN", {
    style:"currency",currency:"INR",maximumFractionDigits:2
  }).format(Number(v)||0);
  const date = v => v ? new Date(v).toLocaleDateString("en-IN") : "—";
  function stockMovementSkuDisplay(m, product) {
    const recorded=String(m.sku||product?.sku||"").trim();
    const grams=Number(m.pack_grams||0);
    if(!recorded||!Number.isInteger(grams)||grams<=0)return recorded||"—";
    const sizeCode=grams%1000===0?(grams/1000)+"KG":grams+"G";
    return recorded.replace(/-(?:[0-9]+G|[0-9]+KG)$/i,"")+"-"+sizeCode;
  }
  function orderItemSkuDisplay(item, product) {
    const qty=Math.max(1,Math.floor(Number(item.quantity)||1));
    const grams=Number(item.pack_grams||0);
    const sizeSku=product?.size_skus&&typeof product.size_skus==="object"?product.size_skus[String(grams)]:"";
    const recordedSku=String(item.sku||sizeSku||product?.sku||"").trim();
    if(!recordedSku)return "SKU not recorded · quantity "+qty;
    if(!grams)return recordedSku+" × "+qty+" (pack size not recorded)";
    const sizeCode=grams%1000===0?(grams/1000)+"KG":grams+"G";
    const hasPackSuffix=/(?:-[0-9]+G|-[0-9]+KG)$/i.test(recordedSku);
    const finalSku=hasPackSuffix?recordedSku:recordedSku+"-"+sizeCode;
    return finalSku+" × "+qty;
  }
  const orderStates = ["Pending","Processing","Dispatched","Delivered","Returned"];
  let productsCache = [];

  function signedOut(message = "") {
    stopAdminOrderAlertChecks();
    login.hidden = false; dash.hidden = true; loginMsg.textContent = message;
  }
  function productMessage(message, ok = false) {
    el("productMessage").textContent = message;
    el("productMessage").className = "form-message" + (ok ? " success" : "");
  }
  function resetProductForm() {
    el("productForm").reset();
    el("productImageManager").hidden = true;
    el("productImageList").innerHTML = "";
    el("productPhotoFiles").value = "";
    el("sizePhotoFields").innerHTML = "";
    el("productId").value = "";
    el("productInStock").checked = true;
    el("productStock").value = "0";
    el("productStock").readOnly = false;
    el("saveProductButton").textContent = "Live Now";
    el("cancelEditButton").hidden = false;
    productMessage("");
  }
  function renderProducts() {
    const stockSelect = el("stockProduct");
    const previous = stockSelect.value;
    stockSelect.innerHTML = '<option value="">Select product</option>' +
      productsCache.map(p => '<option value="'+esc(p.id)+'">'+esc(p.name)+' (stock: '+esc(p.stock_quantity)+')</option>').join("");
    if (productsCache.some(p => p.id === previous)) stockSelect.value = previous;
  }

  async function editProduct(productId) {
    const product=productsCache.find(p=>String(p.id)===String(productId));
    if(!product)return;
    resetProductForm();
    el("productId").value=product.id;
    el("productName").value=product.name||"";
    el("productSlug").value=product.slug||"";
    el("productSku").value=product.sku||"";
    el("productCategory").value=product.category||"";
    el("productWeight").value=product.weight_grams||product.grams||100;
    el("productPrice").value=product.price??0;
    el("productPriceBasis").value=product.price_basis_grams||product.weight_grams||100;
    el("productStock").value=product.stock_quantity??0;
    el("productStock").readOnly=true;
    el("productUnit").value=product.unit||"";
    el("productGrams").value=product.grams||"";
    el("productSizes").value=Array.isArray(product.sizes)?product.sizes.join(","):"";
    el("productImages").value=imageList(product.images).join("\n")||(product.image_url||"");
    el("productShort").value=product.short_description||"";
    el("productDescription").value=product.description||"";
    el("productHighlights").value=Array.isArray(product.highlights)?product.highlights.join("\n"):"";
    el("productInStock").checked=product.in_stock!==false;
    renderSizePhotoFields(product.size_images||{});
    renderImageManager(product);
    el("saveProductButton").textContent="Save product changes";
    el("productForm").hidden=false;
    el("openNewProduct").hidden=true;
    el("productForm").scrollIntoView({behavior:"smooth",block:"start"});
    el("productName").focus({preventScroll:true});
    productMessage("Editing "+product.name+". Stock is protected; use Stock adjustment to change quantities.");
  }

  function parsedPackSizes() {
    return [...new Set(el("productSizes").value.split(",").map(v=>Number(v.trim())).filter(v=>Number.isInteger(v)&&v>0))].sort((a,b)=>a-b);
  }
  function updateSizePricePreview() {
    const sizes=parsedPackSizes(), base=Number(el("productPrice").value), host=el("sizePricePreview");
    if(!sizes.length){host.textContent="No variable pack sizes set. This product will use its fixed pack price.";return;}
    if(!Number.isFinite(base)||base<0){host.textContent="Enter a valid base price to preview pack prices.";return;}
    const basis=Number(el("productPriceBasis").value); if(!Number.isInteger(basis)||basis<1){host.textContent="Enter a valid reference weight in grams.";return;} host.innerHTML="<strong>Automatic pack prices (₹"+base.toLocaleString("en-IN")+" per "+basis+"g):</strong><br>"+sizes.map(g=>g+"g = ₹"+(base*g/basis).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2})).join(" · ");
  }
  function defaultSizeSku(baseSku,grams) {
    const base=String(baseSku||"").trim().replace(/-(?:[0-9]+G|[0-9]+KG)$/i,"");
    if(!base)return "";
    return base+"-"+(grams%1000===0?(grams/1000)+"KG":grams+"G");
  }
  function renderSizePhotoFields(existing={}) {
    const host=el("sizePhotoFields");
    const sizes=parsedPackSizes();
    const fixedGrams=Number(el("productGrams").value||el("productWeight").value);
    const photoGrams=sizes.length?sizes:(Number.isInteger(fixedGrams)&&fixedGrams>0?[fixedGrams]:[]);
    const product=productsCache.find(p=>String(p.id)===String(el("productId").value));
    const sizeSkus=product?.size_skus&&typeof product.size_skus==="object"?product.size_skus:{};
    const baseSku=el("productSku").value.trim();
    host.innerHTML=photoGrams.map(grams=>{
      const sku=sizeSkus[String(grams)]||defaultSizeSku(baseSku,grams);
      return '<div class="size-photo-field"><div class="size-photo-heading"><label for="sizePhoto-'+grams+'">'+(sizes.length?grams+'g pack images':'Fixed pack images ('+grams+'g)')+'</label><label for="sizeSku-'+grams+'">SKU</label></div><input id="sizeSku-'+grams+'" data-size-sku-grams="'+grams+'" value="'+esc(sku)+'" placeholder="Enter SKU for '+grams+'g pack"><input id="sizePhoto-'+grams+'" data-size-photo-grams="'+grams+'" type="file" accept="image/jpeg,image/png,image/webp" multiple><span class="stock-help">'+(imageList(existing[String(grams)]).length?imageList(existing[String(grams)]).length+' saved image(s)':'No pack-specific image saved')+'</span></div>';
    }).join("");
    updateSizePricePreview();
  }
  const currentSizeImages=()=>productsCache.find(p=>String(p.id)===String(el("productId").value))?.size_images||{};
  function syncAvailableSizesInHighlights(){
    const field=el("productHighlights"),sizes=parsedPackSizes();
    const lines=field.value.split("\n");
    const formatted=sizes.map(g=>g>=1000?(g/1000)+"kg":g+"g");
    const updated=lines.map(line=>/^Available in\s+.+\s+packs?\.?$/i.test(line.trim())?(formatted.length?"Available in "+formatted.join(", ")+" packs":""):line).filter(Boolean);
    if(updated.join("\n")!==field.value)field.value=updated.join("\n");
  }
  el("productSizes").addEventListener("change",syncAvailableSizesInHighlights);
  el("productSizes").addEventListener("input",()=>renderSizePhotoFields(currentSizeImages()));
  el("productSku").addEventListener("input",()=>{if(!el("productId").value)renderSizePhotoFields(currentSizeImages());});
  el("productGrams").addEventListener("input",()=>{if(!parsedPackSizes().length)renderSizePhotoFields(currentSizeImages());});
  el("productWeight").addEventListener("input",()=>{if(!parsedPackSizes().length)renderSizePhotoFields(currentSizeImages());});
  el("productPrice").addEventListener("input",updateSizePricePreview);
  el("productPriceBasis").addEventListener("input",updateSizePricePreview);

  function imageList(value) {
    if (Array.isArray(value)) return value.filter(v => typeof v === "string" && v.trim());
    return typeof value === "string" && value.trim() ? [value] : [];
  }
  function adminPreviewUrl(value) {
    const url=String(value||"").trim();
    if(!url)return "";
    if(/^(https?:|data:|blob:|\/\/|\/)/i.test(url))return url;
    return "../"+url.replace(/^\.\//,"");
  }
  function renderImageManager(product) {
    const manager=el("productImageManager"), list=el("productImageList");
    if(!manager||!list||!product)return;
    const general=imageList(product.images);
    if(!general.length&&product.image_url)general.push(product.image_url);
    const sizeImages=product.size_images&&typeof product.size_images==="object"?product.size_images:{};
    manager.hidden=false;
    const primaryUrl=general[0]||product.image_url||"";
    const renderCards=(items)=>items.map(item=>'<article class="image-manager-card"><img src="'+esc(adminPreviewUrl(item.url))+'" alt="'+esc(item.label)+' image"><div class="image-manager-meta"><span>'+esc(item.label)+(item.url===primaryUrl?' · <strong>Primary</strong>':'')+'</span><div class="image-manager-actions">'+(item.url===primaryUrl?'':'<button type="button" class="secondary image-primary-button" data-primary-image="'+esc(item.url)+'">Make primary</button>')+'<button type="button" class="secondary" data-move-image-type="'+item.type+'" data-image-index="'+item.index+'" '+(item.grams?'data-image-grams="'+esc(item.grams)+'"':'')+' data-image-direction="-1" '+(item.index===0?'disabled':'')+'>Move earlier</button><button type="button" class="secondary" data-move-image-type="'+item.type+'" data-image-index="'+item.index+'" '+(item.grams?'data-image-grams="'+esc(item.grams)+'"':'')+' data-image-direction="1" '+(item.index===items.length-1?'disabled':'')+'>Move later</button><button type="button" class="secondary image-remove-button" data-remove-image-type="'+item.type+'" data-image-index="'+item.index+'" '+(item.grams?'data-image-grams="'+esc(item.grams)+'"':'')+'>Remove</button></div></div></article>').join("");
    const sections=[];
    if(general.length){
      const items=general.map((url,index)=>({url,type:"gallery",index,label:"General gallery"}));
      sections.push('<section class="image-size-group"><h4>General gallery</h4><div class="image-manager-grid">'+renderCards(items)+'</div></section>');
    }
    Object.entries(sizeImages)
      .filter(([grams,value])=>/^\d+$/.test(String(grams))&&imageList(value).length)
      .sort((a,b)=>Number(a[0])-Number(b[0]))
      .forEach(([grams,value])=>{
        const items=imageList(value).map((url,index)=>({url,type:"size",grams,index,label:grams+"g pack"}));
        const sizeLabel=Number(grams)>=1000?(Number(grams)/1000)+"kg":grams+"g";
        sections.push('<section class="image-size-group"><h4>'+esc(sizeLabel)+' pack images</h4><div class="image-manager-grid">'+renderCards(items)+'</div></section>');
      });
    list.innerHTML=sections.join("")||'<p class="stock-help">No saved product images yet.</p>';
  }
  function imageObjectPath(url) {
    const marker="/storage/v1/object/public/product-images/",at=String(url||"").indexOf(marker);
    if(at<0)return null;
    try{return decodeURIComponent(String(url).slice(at+marker.length).split("?")[0]);}catch{return null;}
  }
  function productImageRefs(product) {
    const refs=[...imageList(product.images),...imageList(product.image_url)];
    Object.values(product.size_images&&typeof product.size_images==="object"?product.size_images:{}).forEach(value=>refs.push(...imageList(value)));
    return refs;
  }
  el("productImageManager").addEventListener("click",async event=>{
    const moveButton=event.target.closest("[data-move-image-type]");
    if(moveButton){
      const product=productsCache.find(item=>String(item.id)===String(el("productId").value));
      if(!product)return;
      const type=moveButton.dataset.moveImageType,index=Number(moveButton.dataset.imageIndex),direction=Number(moveButton.dataset.imageDirection),grams=moveButton.dataset.imageGrams;
      const nextImages=imageList(product.images);
      const nextSizeImages={...(product.size_images&&typeof product.size_images==="object"?product.size_images:{})};
      const target=type==="gallery"?nextImages:(type==="size"&&grams?imageList(nextSizeImages[grams]):null);
      if(!target||!Number.isInteger(index)||index<0||index>=target.length)return;
      const nextIndex=index+direction;if(nextIndex<0||nextIndex>=target.length)return;
      [target[index],target[nextIndex]]=[target[nextIndex],target[index]];
      const updates=type==="gallery"?{images:nextImages,image_url:nextImages[0]||null}:{size_images:nextSizeImages};
      moveButton.disabled=true;productMessage("Updating image slide order…");
      const {error}=await db.from("products").update(updates).eq("id",product.id);
      if(error){moveButton.disabled=false;productMessage("Image order was not changed: "+error.message);return;}
      if(type==="gallery"){product.images=nextImages;product.image_url=nextImages[0]||null;}else product.size_images=nextSizeImages;
      renderImageManager(product);productMessage("Image slide order updated.",true);return;
    }
    const primaryButton=event.target.closest("[data-primary-image]");
    if(primaryButton){
      const product=productsCache.find(item=>String(item.id)===String(el("productId").value));
      if(!product)return;
      const selected=primaryButton.dataset.primaryImage;
      const current=imageList(product.images);
      const nextImages=[selected,...current.filter(url=>url!==selected)];
      primaryButton.disabled=true;productMessage("Setting primary image…");
      const {error}=await db.from("products").update({images:nextImages,image_url:selected}).eq("id",product.id);
      if(error){primaryButton.disabled=false;productMessage("Primary image was not changed: "+error.message);return;}
      product.images=nextImages;product.image_url=selected;
      renderImageManager(product);
      productMessage("Primary image updated. It will appear first on the website.",true);
      return;
    }
    const button=event.target.closest("[data-remove-image-type]");
    if(!button)return;
    const product=productsCache.find(item=>String(item.id)===String(el("productId").value));
    if(!product)return;
    const type=button.dataset.removeImageType,index=Number(button.dataset.imageIndex),grams=button.dataset.imageGrams;
    const nextImages=imageList(product.images);
    if(!nextImages.length&&product.image_url)nextImages.push(product.image_url);
    const nextSizeImages={...(product.size_images&&typeof product.size_images==="object"?product.size_images:{})};
    let removedUrl=null;
    if(type==="gallery"){if(!Number.isInteger(index)||!nextImages[index])return;removedUrl=nextImages.splice(index,1)[0];}
    else if(type==="size"&&grams){const values=imageList(nextSizeImages[grams]);if(!Number.isInteger(index)||!values[index])return;removedUrl=values.splice(index,1)[0];if(values.length)nextSizeImages[grams]=values;else delete nextSizeImages[grams];}
    else return;
    if(!window.confirm("Remove this image from "+product.name+"?"))return;
    button.disabled=true;productMessage("Removing image…");
    const {error}=await db.from("products").update({images:nextImages,image_url:nextImages[0]||null,size_images:nextSizeImages}).eq("id",product.id);
    if(error){button.disabled=false;productMessage("Image was not removed: "+error.message);return;}
    product.images=nextImages;product.image_url=nextImages[0]||null;product.size_images=nextSizeImages;
    renderImageManager(product);
    let message="Image removed from this product.";
    if(!productImageRefs(product).includes(removedUrl)){
      const {data:others,error:lookupError}=await db.from("products").select("images,image_url,size_images").neq("id",product.id);
      const usedElsewhere=!lookupError&&(others||[]).some(row=>productImageRefs(row).includes(removedUrl));
      const objectPath=imageObjectPath(removedUrl);
      if(!lookupError&&!usedElsewhere&&objectPath){
        const {error:deleteError}=await db.storage.from("product-images").remove([objectPath]);
        if(deleteError)message+=" Storage cleanup failed: "+deleteError.message;
        else message+=" Unused storage file deleted.";
      }
    }
    productMessage(message,true);
  });


  let inventoryMovementsCache = [];
  function inventoryMovementDay(value) {
    const d=new Date(value);
    if(Number.isNaN(d.getTime()))return "";
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
  }
  function selectedInventoryMovements() {
    const productId=el("reportProduct").value, from=el("reportFrom").value, to=el("reportTo").value;
    return inventoryMovementsCache.filter(m=>{
      const day=inventoryMovementDay(m.created_at);
      return (!productId||m.product_id===productId)&&(!from||day>=from)&&(!to||day<=to);
    });
  }
  function renderInventoryReport() {
    const productId=el("reportProduct").value;
    const products=productsCache.filter(p=>!productId||p.id===productId);
    const movements=selectedInventoryMovements();
    el("reportProductCount").textContent=products.length;
    el("reportStockTotal").textContent=products.reduce((sum,p)=>sum+(Number(p.stock_quantity)||0),0).toLocaleString("en-IN");
    el("reportZeroCount").textContent=products.filter(p=>(Number(p.stock_quantity)||0)===0).length;
    el("reportMovementCount").textContent=movements.length;
    const stockRows=[];
    products.forEach(p=>{
      const isPremium=p.slug==="premium-chai";
      const packSizes=isPremium?[250]:(Array.isArray(p.sizes)&&p.sizes.length?p.sizes:[Number(p.grams||p.weight_grams||0)].filter(Boolean));
      packSizes.forEach(grams=>{
        const qty=isPremium?Number(p.stock_quantity)||0:Number(p.size_stock?.[String(grams)]||0);
        const baseSku=String(p.size_skus?.[String(grams)]||p.sku||"—").replace(/-(?:[0-9]+G|[0-9]+KG)$/i,"");
        const sizeSku=baseSku==="—"?"—":baseSku+"-"+(grams%1000===0?(grams/1000)+"KG":grams+"G");
        stockRows.push('<tr><td><button type="button" class="inventory-product-edit" data-edit-stock-product="'+esc(p.id)+'" title="View photos and edit product">'+esc(p.name)+'</button></td><td>'+esc(sizeSku)+'</td><td>'+esc(grams)+' g</td><td><strong>'+qty+'</strong></td><td><span class="pill '+(p.is_active?"good":"off")+'">'+(p.is_active?"Active":"Hidden")+'</span></td></tr>');
      });
    });
    el("reportStockBody").innerHTML=stockRows.join("")||'<tr><td colspan="5">No products found.</td></tr>';
    el("inventoryReportStatus").textContent="Showing "+products.length+" product(s) and "+movements.length+" matching stock movement(s).";
  }
  async function loadInventoryReport() {
    const status=el("inventoryReportStatus");if(!status)return;
    status.textContent="Loading complete stock movement history…";
    const select=el("reportProduct"),previous=select.value;
    select.innerHTML='<option value="">All products</option>'+productsCache.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join("");
    if(productsCache.some(p=>p.id===previous))select.value=previous;
    const rows=[];let start=0,batch;
    do{
      let result=await db.from("stock_movements").select("product_id,quantity_change,reason,created_at,sku,pack_grams").order("created_at",{ascending:false}).range(start,start+999);
      if(result.error && /sku|pack_grams|column .*does not exist/i.test(result.error.message||""))result=await db.from("stock_movements").select("product_id,quantity_change,reason,created_at").order("created_at",{ascending:false}).range(start,start+999);
      if(result.error){status.textContent="Could not load stock movements: "+result.error.message;inventoryMovementsCache=[];renderInventoryReport();return;}
      batch=result.data||[];rows.push(...batch);start+=batch.length;
    }while(batch.length===1000);
    inventoryMovementsCache=rows;renderInventoryReport();
  }
  function exportInventoryExcel() {
    if(!window.XLSX){el("inventoryReportStatus").textContent="Excel export library did not load. Refresh the page and try again.";return;}
    const productId=el("reportProduct").value,from=el("reportFrom").value,to=el("reportTo").value;
    const products=productsCache.filter(p=>!productId||p.id===productId);
    const movements=selectedInventoryMovements();
    if(from&&to&&from>to){
      el("inventoryReportStatus").textContent="Invalid date range: the From date must be on or before the To date.";
      return;
    }
    const movementTotals=new Map();
    movements.forEach(m=>{
      const key=m.product_id,change=Number(m.quantity_change)||0;
      const total=movementTotals.get(key)||{stockIn:0,stockOut:0,net:0};
      if(change>0)total.stockIn+=change;
      if(change<0)total.stockOut+=Math.abs(change);
      total.net+=change;
      movementTotals.set(key,total);
    });
    const stockRows=products.map(p=>{
      const total=movementTotals.get(p.id)||{stockIn:0,stockOut:0,net:0};
      const current=Number(p.stock_quantity)||0;
      const sinceStart=from?inventoryMovementsCache.filter(m=>m.product_id===p.id&&inventoryMovementDay(m.created_at)>=from).reduce((sum,m)=>sum+(Number(m.quantity_change)||0),0):null;
      const opening=from?current-sinceStart:"";
      const closing=from?opening+total.net:(to?"":"");
      return {
        "Product":p.name,"SKU":p.sku||"","Pack weight (g)":p.grams||p.weight_grams||"",
        "Opening stock (derived; units)":opening,"Period stock in (units)":total.stockIn,
        "Period stock out (units)":total.stockOut,"Net movement (units)":total.net,
        "Closing stock (derived; units)":closing,"Current stock (units)":current,
        "Visibility":p.is_active?"Active":"Hidden","Website in-stock flag":p.in_stock===false?"No":"Yes"
      };
    });
    const movementSummaryRows=products.map(p=>{
      const total=movementTotals.get(p.id)||{stockIn:0,stockOut:0,net:0};
      const current=Number(p.stock_quantity)||0;
      const sinceStart=from?inventoryMovementsCache.filter(m=>m.product_id===p.id&&String(m.created_at||"").slice(0,10)>=from).reduce((sum,m)=>sum+(Number(m.quantity_change)||0),0):null;
      const opening=from?current-sinceStart:"";
      const closing=from?opening+total.net:(to?"":current);
      return {"Product":p.name,"SKU":p.sku||"","Pack weight (g)":p.grams||p.weight_grams||"",
        "Opening stock (derived; units)":opening,"Stock in (units)":total.stockIn,
        "Stock out (units)":total.stockOut,"Net movement (units)":total.net,
        "Closing stock (derived; units)":closing,"Current stock (units)":current};
    });
    const movementRows=movements.map(m=>{
      const p=productsCache.find(x=>x.id===m.product_id);
      return {"Date & time":new Date(m.created_at).toLocaleString("en-IN"),"Product":p?.name||"Unknown product","SKU":stockMovementSkuDisplay(m,p),"Quantity change":Number(m.quantity_change)||0,"Reason":m.reason||""};
    });
    const wb=XLSX.utils.book_new();
    const summary=XLSX.utils.json_to_sheet(stockRows);
    const history=XLSX.utils.json_to_sheet(movementRows);
    summary["!cols"]=[{wch:26},{wch:24},{wch:16},{wch:28},{wch:24},{wch:25},{wch:22},{wch:29},{wch:22},{wch:14},{wch:22}];
    history["!cols"]=[{wch:22},{wch:26},{wch:24},{wch:18},{wch:60}];
    const movementSummary=XLSX.utils.json_to_sheet(movementSummaryRows);
    movementSummary["!cols"]=[{wch:26},{wch:24},{wch:16},{wch:28},{wch:20},{wch:22},{wch:24},{wch:29},{wch:22}];
    XLSX.utils.book_append_sheet(wb,summary,"Stock Summary");
    XLSX.utils.book_append_sheet(wb,movementSummary,"Period Movement Summary");
    XLSX.utils.book_append_sheet(wb,history,"Stock Movements");
    const meta=[{"Report generated":new Date().toLocaleString("en-IN"),"Product filter":products.length===1?products[0].name:"All products","From date":from||"All","To date":to||"All","Movement rows exported":movementRows.length,"Balance note":"Opening/closing balances are derived from current stock and recorded movements from the selected From date. Reconcile historical ledger completeness before relying on derived balances."}];
    XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(meta),"Report Details");
    XLSX.writeFile(wb,"Suraj-Kiran-Inventory-Report-"+new Date().toISOString().slice(0,10)+".xlsx");
    el("inventoryReportStatus").textContent="Excel report downloaded with Stock Summary, Stock Movements and Report Details sheets.";
  }
  el("reportProduct").addEventListener("change",renderInventoryReport);
  el("reportFrom").addEventListener("change",renderInventoryReport);
  el("reportTo").addEventListener("change",renderInventoryReport);
  el("refreshInventoryReport").addEventListener("click",loadInventoryReport);
  el("exportInventoryExcel").addEventListener("click",exportInventoryExcel);

  async function loadDashboard() {
    el("dataStatus").textContent = "Loading secure dashboard data…";
    el("ordersError").hidden = true; el("productsError").hidden = true;
    try {
    let [all,pending,processing,delivered,initialOrders,products] = await Promise.race([
      Promise.all([
      db.from("orders").select("id",{count:"exact",head:true}),
      db.from("orders").select("id",{count:"exact",head:true}).eq("order_status","Pending"),
      db.from("orders").select("id",{count:"exact",head:true}).eq("order_status","Processing"),
      db.from("orders").select("id",{count:"exact",head:true}).eq("order_status","Delivered"),
      db.from("orders").select("id,customer_id,customer_email,customer_name,phone,full_address,postal_code,total_amount,cod_charge,discount_total,payment_method,order_status,payment_status,cancellation_requested_at,delivery_method,delivery_person_name,delivery_person_phone,courier_name,courier_tracking_number,courier_tracking_url,created_at").order("created_at",{ascending:false}),
      db.from("products").select("id,slug,name,sku,weight_grams,price,price_basis_grams,description,short_description,image_url,stock_quantity,is_active,category,unit,grams,sizes,images,size_images,size_skus,highlights,in_stock").order("name",{ascending:true})
      ]),
      new Promise((_, reject) => setTimeout(() => reject(new Error("Dashboard data request timed out after 20 seconds. Check internet connection and Supabase project status, then click Refresh data.")), 20000))
    ]);
    // Keep the admin usable before the per-pack SKU migration is applied.
    if(products.error && /size_skus|column .*does not exist/i.test(products.error.message||"")){
      products=await db.from("products").select("id,slug,name,sku,weight_grams,price,price_basis_grams,description,short_description,image_url,stock_quantity,is_active,category,unit,grams,sizes,images,size_images,highlights,in_stock").order("name",{ascending:true});
      if(!products.error)products.data=(products.data||[]).map(p=>({...p,size_skus:{}}));
    }
    // Backward-compatible fallback: the customer checkout migration may not
    // have been applied yet. Load legacy order columns so the admin can still
    // see orders and update their delivery status.
    let orders = initialOrders;
    if (orders.error && /delivery_method|delivery_person_name|delivery_person_phone|courier_name|courier_tracking_number|courier_tracking_url/i.test(orders.error.message || "")) {
      orders = await db.from("orders")
        .select("id,customer_id,customer_email,customer_name,phone,full_address,postal_code,total_amount,cod_charge,discount_total,payment_method,order_status,payment_status,cancellation_requested_at,created_at")
        .order("created_at",{ascending:false});
    }
    if (orders.error && /discount_total/i.test(orders.error.message || "")) {
      orders = await db.from("orders")
        .select("id,customer_id,customer_email,customer_name,phone,full_address,postal_code,total_amount,cod_charge,payment_method,order_status,payment_status,cancellation_requested_at,created_at")
        .order("created_at",{ascending:false});
    }
    if (orders.error) {
      orders = await db.from("orders")
        .select("id,customer_name,phone,full_address,total_amount,order_status,payment_status,created_at")
        .order("created_at",{ascending:false});
    }
    el("totalOrders").textContent = all.count ?? "—";
    el("pendingOrders").textContent = pending.count ?? "—";
    el("processingOrders").textContent = processing.count ?? "—";
    el("deliveredOrders").textContent = delivered.count ?? "—";
    if (orders.error) {
      el("ordersBody").innerHTML = '<tr><td colspan="7">Orders unavailable.</td></tr>';
      el("ordersError").hidden = false; el("ordersError").textContent = orders.error.message;
    } else if (!orders.data?.length) {
      el("ordersBody").innerHTML = '<tr><td colspan="7">No orders found yet.</td></tr>';
    } else {
      const activeOrders = orders.data
        .filter(o => String(o.order_status||"") !== "Cancelled" && !(String(o.order_status||"") === "Delivered" && String(o.payment_status||"").toLowerCase() === "paid"))
        .slice(0,10);
      el("ordersBody").innerHTML = activeOrders.length ? activeOrders.map(o => {
        const codCharge=Number(o.cod_charge??0),totalPayable=Number(o.total_amount||0);
        const netSubtotal=Math.max(0,totalPayable-codCharge),discountTotal=Number(o.discount_total||0);
        const originalSubtotal=netSubtotal+discountTotal;
        const billing='<strong>'+money(totalPayable)+'</strong><br><small>Total payable</small><br><small>Original product subtotal: '+money(originalSubtotal)+'</small><br><small>Discount: -'+money(discountTotal)+'</small><br><small>Discounted product subtotal: '+money(netSubtotal)+'</small><br><small>COD fee: '+money(codCharge)+'</small>';
        return '<tr><td><strong>'+esc(o.customer_name)+'</strong><br><small>'+esc(o.customer_email||"No email")+'</small><br><small>'+esc(o.phone)+'</small><br><small>'+esc(o.full_address)+(o.postal_code?' · PIN '+esc(o.postal_code):'')+'</small></td><td>'+billing+'</td><td><select class="status-select" data-order-id="'+esc(o.id)+'" data-current="'+esc(o.order_status)+'" aria-label="Update order status">'+orderStates.map(s=>'<option '+(o.order_status===s?"selected":"")+'>'+s+'</option>').join("")+'</select></td><td class="payment-cell"><strong>'+(o.cancellation_requested_at?'CANCELLATION REQUESTED<br>':'')+esc(o.payment_method||"COD")+'</strong><br><small>'+esc(o.payment_status||"Pending")+'</small></td><td class="paid-check-cell"><input type="checkbox" data-payment-order-id="'+esc(o.id)+'" '+(o.payment_status==="Paid"?"checked":"")+' aria-label="Mark order payment as paid"></td><td>'+date(o.created_at)+'</td><td><button type="button" class="secondary" data-order-details="'+esc(o.id)+'">View items</button></td><td>'+(o.order_status==="Dispatched" ? '<button type="button" class="secondary" data-edit-delivery="'+esc(o.id)+'" data-delivery-method="'+esc(o.delivery_method||"")+'" data-delivery-person-name="'+esc(o.delivery_person_name||"")+'" data-delivery-person-phone="'+esc(o.delivery_person_phone||"")+'" data-courier-name="'+esc(o.courier_name||"")+'" data-courier-tracking-number="'+esc(o.courier_tracking_number||"")+'" data-courier-tracking-url="'+esc(o.courier_tracking_url||"")+'">Update delivery details</button><br>' : '')+'<button type="button" class="secondary" data-cancel-order="'+esc(o.id)+'">Cancel order</button></td></tr>';
      }).join("") : '<tr><td colspan="8">No unpaid or active orders. Cancelled orders and paid delivered orders are hidden here.</td></tr>';
    }
    if (products.error) {
      productsCache = [];
      el("productsError").hidden = false; el("productsError").textContent = products.error.message;
    } else {
      productsCache = (products.data || []).map(p=>({...p,price_basis_grams:p.price_basis_grams??(p.slug==="premium-chai"?1000:(p.weight_grams||100)),size_stock:{}}));
      const sizeStockResult=await db.from("product_size_stock").select("product_id,pack_grams,stock_quantity");
      if(!sizeStockResult.error)(sizeStockResult.data||[]).forEach(row=>{
        const product=productsCache.find(p=>p.id===row.product_id);
        if(product)product.size_stock[String(row.pack_grams)]=Number(row.stock_quantity)||0;
      });
      renderProducts();
    }
    let movements = await db.from("stock_movements").select("product_id,quantity_change,reason,created_at,sku,pack_grams").order("created_at",{ascending:false}).limit(5);
    if(movements.error && /sku|pack_grams|column .*does not exist/i.test(movements.error.message||""))movements=await db.from("stock_movements").select("product_id,quantity_change,reason,created_at").order("created_at",{ascending:false}).limit(5);
    if (movements.error) {
      el("movementsBody").innerHTML = '<tr><td colspan="4">History unavailable.</td></tr>';
      el("movementsError").hidden = false; el("movementsError").textContent = movements.error.message;
    } else {
      el("movementsBody").innerHTML = (movements.data || []).map(m => {
        const p = productsCache.find(x => x.id === m.product_id);
        const n = Number(m.quantity_change);
        return '<tr><td>'+date(m.created_at)+'</td><td>'+esc(p?.name || "Product")+'</td><td class="'+(n>0?"movement-positive":"movement-negative")+'">'+(n>0?"+":"")+n+'</td><td>'+esc(m.reason)+'</td></tr>';
      }).join("") || '<tr><td colspan="4">No stock movements yet.</td></tr>';
    }
    const errors = [all.error,pending.error,processing.error,delivered.error,orders.error,products.error].filter(Boolean);
    el("dataStatus").textContent = errors.length ? "Some records could not be loaded. Check the displayed errors." : "Dashboard data loaded successfully.";
    void loadInventoryReport().catch(error => { el("inventoryReportStatus").textContent = "Inventory report could not load: " + (error?.message || "Unknown error"); });
    } catch (error) {
      const message = error?.message || "Unknown dashboard loading error.";
      el("dataStatus").textContent = "Dashboard could not finish loading: " + message;
      el("ordersBody").innerHTML = '<tr><td colspan="8">Could not load orders. Check the message above and click Refresh data.</td></tr>';
      el("ordersError").hidden = false; el("ordersError").textContent = message;
      el("productsError").hidden = false; el("productsError").textContent = message;
      el("movementsBody").innerHTML = '<tr><td colspan="4">Stock movements could not be loaded.</td></tr>';
    }
  }
  async function loadReviewModeration() {
    const status=el("reviewsStatus"),host=el("reviewsList");
    if(!status||!host)return;
    status.textContent="Loading customer reviews…";
    const {data,error}=await db.rpc("admin_list_product_reviews");
    if(error){status.textContent="Reviews could not be loaded. Apply the review and admin moderation migrations first. "+error.message;host.innerHTML="";return;}
    const rows=(data||[]).filter(r=>r.moderation_status==="pending");
    status.textContent=rows.length+" review(s) awaiting moderation";
    host.innerHTML=rows.length?(await Promise.all(rows.map(async r=>{
      const product=productsCache.find(p=>p.id===r.product_id);
      const photoCards=await Promise.all((r.photo_paths||[]).map(async path=>{
        const {data:photo,error:photoError}=await db.storage.from("review-photos").createSignedUrl(path,3600);
        if(photoError||!photo?.signedUrl)return "";
        const url=esc(photo.signedUrl);
        return '<div class="review-admin-photo"><a href="'+url+'" target="_blank" rel="noopener"><img src="'+url+'" alt="Customer review upload"></a><button type="button" class="secondary review-remove-photo" data-review-photo-remove="'+esc(r.id)+'" data-photo-path="'+esc(path)+'">Remove photo</button></div>';
      }));
      const photos=photoCards.join("");
      const statusClass=r.moderation_status==="approved"?"good":r.moderation_status==="rejected"?"off":"";
      return '<article class="review-admin-card"><div class="review-admin-top"><div><strong>'+esc(product?.name||"Product")+'</strong><div class="review-admin-meta">'+esc(r.reviewer_name)+' · '+esc(r.reviewer_email)+' · '+date(r.created_at)+'</div></div><span class="pill '+statusClass+'">'+esc(r.moderation_status)+'</span></div><div class="review-admin-stars">'+("★".repeat(Number(r.rating)||0))+("☆".repeat(5-(Number(r.rating)||0)))+'</div><p>'+esc(r.review_text)+'</p>'+(photos?'<div class="review-admin-photos">'+photos+'</div>':'<p class="stock-help">No customer photos attached.</p>')+'<div class="review-admin-actions">'+'<button type="button" data-review-status="approved" data-review-id="'+esc(r.id)+'">Approve review</button><button type="button" class="secondary" data-review-status="rejected" data-review-id="'+esc(r.id)+'">Reject review</button>'+'<button type="button" class="danger-button" data-review-delete="'+esc(r.id)+'">Delete review</button></div></article>';
    }))).join(""):'<div class="panel"><p>No customer reviews have been submitted yet.</p></div>';
  }

  el("reviewsList")?.addEventListener("click",async event=>{
    const statusButton=event.target.closest("[data-review-status]");
    const photoButton=event.target.closest("[data-review-photo-remove]");
    const deleteButton=event.target.closest("[data-review-delete]");
    if(statusButton){
      const id=statusButton.dataset.reviewId,next=statusButton.dataset.reviewStatus;
      if(!window.confirm((next==="approved"?"Approve":"Reject")+" this customer review?"))return;
      statusButton.disabled=true;el("reviewsStatus").textContent="Updating review…";
      const {error}=await db.rpc("admin_set_product_review_status",{p_review_id:id,p_status:next});
      if(error){statusButton.disabled=false;el("reviewsStatus").textContent="Review status was not changed: "+error.message;return;}
      await loadReviewModeration();return;
    }
    if(photoButton){
      const id=photoButton.dataset.reviewPhotoRemove,path=photoButton.dataset.photoPath;
      if(!window.confirm("Permanently remove this customer-uploaded photo from the review?"))return;
      photoButton.disabled=true;el("reviewsStatus").textContent="Removing review photo…";
      const {error:refError}=await db.rpc("admin_remove_review_photo",{p_review_id:id,p_photo_path:path});
      if(refError){photoButton.disabled=false;el("reviewsStatus").textContent="Photo reference was not removed: "+refError.message;return;}
      const {error:storageError}=await db.storage.from("review-photos").remove([path]);
      await loadReviewModeration();
      if(storageError)el("reviewsStatus").textContent+=" · Photo reference removed, but storage cleanup failed: "+storageError.message;
      return;
    }
    if(deleteButton){
      const id=deleteButton.dataset.reviewDelete;
      if(!window.confirm("Permanently delete this entire review and all its attached photos? This cannot be undone."))return;
      deleteButton.disabled=true;el("reviewsStatus").textContent="Deleting review…";
      const {data:paths,error}=await db.rpc("admin_delete_product_review",{p_review_id:id});
      if(error){deleteButton.disabled=false;el("reviewsStatus").textContent="Review was not deleted: "+error.message;return;}
      if(paths?.length){
        const {error:storageError}=await db.storage.from("review-photos").remove(paths);
        await loadReviewModeration();
        if(storageError){el("reviewsStatus").textContent+=" · Review deleted, but some storage files may need cleanup: "+storageError.message;return;}
      }
      await loadReviewModeration();return;
    }
  });

  // Admin alerts: only newly inserted orders and transitions into Cancelled.
  let orderAlertTimer = null;
  let orderAlertBaselineReady = false;
  let orderAlertState = new Map();
  let orderAlertAudio = null;
  let orderAlertBusy = false;

  function playOrderAlertTone() {
    try {
      if (!orderAlertAudio) return;
      const ctx = orderAlertAudio;
      if (ctx.state === "suspended") void ctx.resume();
      const now = ctx.currentTime;
      [0, 0.30].forEach((offset, index) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = index ? 880 : 660;
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.45, now + offset + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.26);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now + offset); osc.stop(now + offset + 0.28);
      });
    } catch (_) {}
  }

  function sendAdminOrderAlert(title, body, tag) {
    playOrderAlertTone();
    if ("Notification" in window && Notification.permission === "granted") {
      try { new Notification(title, { body, tag, icon: "../Logo-v2.webp" }); } catch (_) {}
    }
    const status = el("dataStatus");
    if (status) status.textContent = title + " · " + body;
  }

  async function pollAdminOrderAlerts() {
    if (orderAlertBusy || dash.hidden || document.hidden && !orderAlertBaselineReady) return;
    orderAlertBusy = true;
    try {
      const { data, error } = await db.from("orders")
        .select("id,customer_name,total_amount,payment_method,payment_status,order_status,created_at")
        .order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      const rows = data || [];
      if (!orderAlertBaselineReady) {
        orderAlertState = new Map(rows.map(order => [String(order.id), String(order.order_status || "Pending")]));
        orderAlertBaselineReady = true;
        return;
      }
      let changed = false;
      for (const order of rows.slice().reverse()) {
        const id = String(order.id);
        const previous = orderAlertState.get(id);
        if (previous === undefined) {
          sendAdminOrderAlert(
            "New Suraj Kiran order",
            (order.customer_name || "Customer") + " · " + money(order.total_amount) + " · " + (order.payment_method || "Payment") + " (" + (order.payment_status || "Pending") + ")",
            "new-order-" + id
          );
          changed = true;
        } else if (previous !== "Cancelled" && order.order_status === "Cancelled") {
          sendAdminOrderAlert(
            "Order cancelled",
            (order.customer_name || "Customer") + " · " + money(order.total_amount) + " · Order " + id,
            "cancelled-order-" + id
          );
          changed = true;
        }
        orderAlertState.set(id, String(order.order_status || "Pending"));
      }
      if (changed) await loadDashboard();
    } catch (error) {
      console.warn("Admin order alert check failed:", error?.message || error);
    } finally {
      orderAlertBusy = false;
    }
  }

  let orderAlertAudioReady = false;
  async function initializeAdminOrderAlertsFromInteraction() {
    if (orderAlertAudioReady) return;
    orderAlertAudioReady = true;
    try {
      if ("Notification" in window && Notification.permission === "default") {
        void Notification.requestPermission();
      }
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass && !orderAlertAudio) orderAlertAudio = new AudioContextClass();
      if (orderAlertAudio?.state === "suspended") await orderAlertAudio.resume();
      playOrderAlertTone();
      const status = el("dataStatus");
      if (status) status.textContent = "Order alerts are running automatically.";
    } catch (_) {
      orderAlertAudioReady = false;
    }
  }

  // No ON/OFF control: the first normal admin interaction unlocks browser alerts/audio.
  document.addEventListener("pointerdown", initializeAdminOrderAlertsFromInteraction, { once: true, capture: true });
  document.addEventListener("keydown", initializeAdminOrderAlertsFromInteraction, { once: true, capture: true });

  function startAdminOrderAlertChecks() {
    if (orderAlertTimer) return;
    void pollAdminOrderAlerts();
    orderAlertTimer = window.setInterval(() => { void pollAdminOrderAlerts(); }, 15000);
  }

  function stopAdminOrderAlertChecks() {
    if (orderAlertTimer) window.clearInterval(orderAlertTimer);
    orderAlertTimer = null;
    orderAlertBaselineReady = false;
    orderAlertState.clear();
  }

  async function verify(session, justSignedIn=false) {
    if (!session?.user) { signedOut(); return; }
    if(!justSignedIn && (!readAdminExpiry() || Date.now()>=readAdminExpiry())){
      await expireAdminSession("Your 12-hour admin login has expired. Please sign in again.");return;
    }
    const {data,error} = await db.rpc("is_admin");
    if (error || data !== true) {
      clearAdminExpiry();await db.auth.signOut({scope:"local"});signedOut("This account is not authorised.");return;
    }
    if(justSignedIn && !writeAdminExpiry()){
      await db.auth.signOut({scope:"local"});signedOut("Secure session storage is unavailable. Please enable browser storage and try again.");return;
    }
    login.hidden = true; dash.hidden = false;
    el("signedInAs").textContent = "Signed in as " + session.user.email + " · Session expires in 12 hours";
    await loadDashboard();
    startAdminOrderAlertChecks();
    await loadReviewModeration();
  }
  el("togglePassword").addEventListener("click", () => {
    const password = el("password");
    const showing = password.type === "password";
    password.type = showing ? "text" : "password";
    el("togglePassword").textContent = showing ? "Hide" : "Show";
    el("togglePassword").setAttribute("aria-label", showing ? "Hide password" : "Show password");
    el("togglePassword").setAttribute("aria-pressed", showing ? "true" : "false");
  });
  loginForm.addEventListener("submit", async event => {
    event.preventDefault(); loginBtn.disabled = true; loginBtn.textContent = "Signing in…";
    const {data,error} = await db.auth.signInWithPassword({
      email:el("email").value.trim(),password:el("password").value
    });
    if (error) signedOut("Sign-in failed. Check your details.");
    else await verify(data.session,true);
    loginBtn.disabled = false; loginBtn.textContent = "Sign in securely";
  });
  el("refreshButton").addEventListener("click", loadDashboard);
  el("signOutButton").addEventListener("click", async () => { stopAdminOrderAlertChecks(); clearAdminExpiry(); await db.auth.signOut({scope:"local"}); signedOut(); });
  el("ordersBody").addEventListener("click", async event => {
    const editDeliveryButton=event.target.closest("[data-edit-delivery]");
    if(editDeliveryButton){
      const orderId=editDeliveryButton.dataset.editDelivery;
      editDeliveryButton.disabled=true;
      const details=await collectDispatchDetails({...editDeliveryButton.dataset,editing:true});
      if(!details){editDeliveryButton.disabled=false;return;}
      const {error}=await db.from("orders").update(details).eq("id",orderId);
      if(error){
        alert("Delivery details were not saved. The delivery database migration may still be pending: "+error.message);
        editDeliveryButton.disabled=false;
        return;
      }
      const emailResult=await db.functions.invoke("order-notifications",{body:{action:"delivery_update",order_id:orderId}});
      if(emailResult.error || emailResult.data?.error){
        alert("Delivery details were saved, but the customer email could not be sent: "+(emailResult.data?.error||emailResult.error.message||"Unknown email error"));
      } else {
        alert("Delivery details saved. Customer email sent successfully.");
      }
      await loadDashboard();
      return;
    }
    const cancelButton=event.target.closest("[data-cancel-order]");
    if(cancelButton){
      const orderId=cancelButton.dataset.cancelOrder;
      const message="We’re sorry, but we’re unable to serve your area or delivery address at this time. We apologise for the inconvenience.";
      if(!window.confirm("Cancel this order? The customer will see the service-area message in My Orders."))return;
      cancelButton.disabled=true;
      const {error}=await db.from("orders").update({order_status:"Cancelled",cancellation_message:message}).eq("id",orderId);
      if(error){cancelButton.disabled=false;alert("Order could not be cancelled: "+error.message);return;}
      const emailResult=await db.functions.invoke("order-notifications",{body:{action:"status_update",order_id:orderId}});
      if(emailResult.error || emailResult.data?.error) alert("Order was cancelled, but the customer email could not be sent.");
      await loadDashboard();return;
    }
    const button=event.target.closest("[data-order-details]");
    if(!button)return;
    const orderId=button.dataset.orderDetails;
    const existing=el("order-items-"+orderId);
    if(existing){existing.remove();button.textContent="View items";return;}
    button.disabled=true;button.textContent="Loading…";
    let {data,error}=await db.from("order_items").select("product_id,product_name,quantity,unit_price,original_unit_price,discount_percent,discount_amount,sku,pack_grams").eq("order_id",orderId).order("created_at",{ascending:true});
    if(error && /original_unit_price|discount_percent|discount_amount/i.test(error.message||"")){
      ({data,error}=await db.from("order_items").select("product_id,product_name,quantity,unit_price,sku,pack_grams").eq("order_id",orderId).order("created_at",{ascending:true}));
    }
    // Older schemas may not have the SKU snapshot columns either.
    if(error && /column .*sku|sku.*does not exist|pack_grams/i.test(error.message||"")){
      ({data,error}=await db.from("order_items").select("product_id,product_name,quantity,unit_price").eq("order_id",orderId).order("created_at",{ascending:true}));
    }
    button.disabled=false;button.textContent="Hide items";
    const row=document.createElement("tr");row.id="order-items-"+orderId;
    const cell=document.createElement("td");cell.colSpan=6;
    cell.innerHTML=error?'<p class="empty-note">'+esc(error.message)+'</p>':(data||[]).length?'<strong>Order items</strong><ul>'+data.map(item=>{const product=productsCache.find(p=>p.id===item.product_id),qty=Math.max(1,Number(item.quantity)||1),netUnit=Number(item.unit_price)||0,originalUnit=Number(item.original_unit_price??item.unit_price)||0,discountAmount=Number(item.discount_amount??Math.max(0,(originalUnit-netUnit)*qty))||0,skuDisplay=orderItemSkuDisplay(item,product),pack=item.pack_grams||product?.weight_grams||product?.grams;const saved=discountAmount>0?' · '+esc(Number(item.discount_percent)||0)+'% OFF · saved '+money(discountAmount)+' · original '+money(originalUnit*qty):'';return '<li>'+esc(item.product_name)+' <span class="muted">('+esc(skuDisplay)+(pack?' · selected '+esc(pack)+' g':'')+')</span> — discounted line total '+money(netUnit*qty)+'<small>'+saved+'</small></li>';}).join("")+'</ul>':'No item details found.';
    row.appendChild(cell);button.closest("tr").after(row);
  });
  function collectDispatchDetails(initial = {}) {
    return new Promise(resolve => {
      const dialog = document.createElement("dialog");
      dialog.style.cssText = "width:min(520px,calc(100% - 32px));border:1px solid #d8d4c8;border-radius:14px;padding:24px;color:#183d2d;box-shadow:0 18px 60px #0003";
      dialog.innerHTML =
        '<form id="dispatchDetailsForm">' +
          '<h2 style="margin:0 0 8px">' + (initial.editing ? "Update delivery details" : "Dispatch order") + '</h2>' +
          '<p style="margin:0 0 18px;color:#68736b">Choose how this order will reach the customer.</p>' +
          '<label for="deliveryMethod" style="display:block;font-weight:600;margin:0 0 7px">Delivery method</label>' +
          '<select id="deliveryMethod" style="width:100%;padding:12px;border:1px solid #cfcbbd;border-radius:8px;margin-bottom:16px">' +
            '<option value="courier">Courier</option><option value="self">Self Delivery</option>' +
          '</select>' +
          '<div id="courierFields">' +
            '<label style="display:block;font-weight:600;margin:0 0 6px">Courier partner name *</label>' +
            '<input id="courierPartner" maxlength="100" required placeholder="e.g. Delhivery, DTDC" style="width:100%;padding:12px;border:1px solid #cfcbbd;border-radius:8px;margin-bottom:12px">' +
            '<label style="display:block;font-weight:600;margin:0 0 6px">Tracking / AWB number (optional)</label>' +
            '<input id="courierAwb" maxlength="120" placeholder="Enter AWB number" style="width:100%;padding:12px;border:1px solid #cfcbbd;border-radius:8px;margin-bottom:12px">' +
            '<label style="display:block;font-weight:600;margin:0 0 6px">Courier tracking URL (optional)</label>' +
            '<input id="courierUrl" type="url" maxlength="500" placeholder="https://…" style="width:100%;padding:12px;border:1px solid #cfcbbd;border-radius:8px;margin-bottom:12px">' +
          '</div>' +
          '<div id="selfDeliveryFields" hidden>' +
            '<label style="display:block;font-weight:600;margin:0 0 6px">Delivery person name *</label>' +
            '<input id="deliveryPersonName" maxlength="100" placeholder="Enter delivery person name" style="width:100%;padding:12px;border:1px solid #cfcbbd;border-radius:8px;margin-bottom:12px">' +
            '<label style="display:block;font-weight:600;margin:0 0 6px">Delivery person mobile number *</label>' +
            '<input id="deliveryPersonPhone" type="tel" inputmode="numeric" pattern="[0-9]{10}" maxlength="10" placeholder="10-digit mobile number" style="width:100%;padding:12px;border:1px solid #cfcbbd;border-radius:8px;margin-bottom:12px">' +
          '</div>' +
          '<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:12px">' +
            '<button type="submit" value="cancel" class="secondary">Cancel</button>' +
            '<button type="submit" value="continue">Continue</button>' +
          '</div>' +
        '</form>';
      const form = dialog.querySelector("#dispatchDetailsForm");
      const method = dialog.querySelector("#deliveryMethod");
      const courierFields = dialog.querySelector("#courierFields");
      const selfFields = dialog.querySelector("#selfDeliveryFields");
      const courierPartner = dialog.querySelector("#courierPartner");
      const deliveryPersonName = dialog.querySelector("#deliveryPersonName");
      const deliveryPersonPhone = dialog.querySelector("#deliveryPersonPhone");
      method.value = initial.deliveryMethod === "self" ? "self" : "courier";
      courierPartner.value = initial.courierName || "";
      dialog.querySelector("#courierAwb").value = initial.courierTrackingNumber || "";
      dialog.querySelector("#courierUrl").value = initial.courierTrackingUrl || "";
      deliveryPersonName.value = initial.deliveryPersonName || "";
      deliveryPersonPhone.value = initial.deliveryPersonPhone || "";
      let settled = false;
      const toggleFields = () => {
        const self = method.value === "self";
        courierFields.hidden = self;
        selfFields.hidden = !self;
        courierPartner.required = !self;
        deliveryPersonName.required = self;
        deliveryPersonPhone.required = self;
      };
      method.addEventListener("change", toggleFields);
      toggleFields();
      form.addEventListener("submit", event => {
        event.preventDefault();
        if (event.submitter?.value === "cancel") {
          dialog.close();
          return;
        }
        if (!form.reportValidity()) return;
        if (method.value === "self" && !deliveryPersonName.value.trim()) {
          window.alert("Enter the delivery person's name.");
          deliveryPersonName.focus();
          return;
        }
        if (method.value === "courier" && !courierPartner.value.trim()) {
          window.alert("Enter the courier partner name.");
          courierPartner.focus();
          return;
        }
        const data = method.value === "self"
          ? {
              delivery_method: "self",
              delivery_person_name: deliveryPersonName.value.trim(),
              delivery_person_phone: deliveryPersonPhone.value.trim(),
              courier_name: null, courier_tracking_number: null, courier_tracking_url: null
            }
          : {
              delivery_method: "courier",
              courier_name: courierPartner.value.trim(),
              courier_tracking_number: dialog.querySelector("#courierAwb").value.trim() || null,
              courier_tracking_url: dialog.querySelector("#courierUrl").value.trim() || null,
              delivery_person_name: null, delivery_person_phone: null
            };
        if (data.courier_tracking_url && !/^https:\/\//i.test(data.courier_tracking_url)) {
          window.alert("Courier tracking URL must start with https://.");
          return;
        }
        settled = true;
        dialog.close();
        resolve(data);
      });
      dialog.addEventListener("close", () => {
        dialog.remove();
        if (!settled) resolve(null);
      }, {once:true});
      document.body.appendChild(dialog);
      if (typeof dialog.showModal === "function") dialog.showModal();
      else {
        dialog.setAttribute("open","");
        window.alert("Your browser does not support the delivery form. Please use a current browser.");
        dialog.close();
      }
    });
  }

  el("ordersBody").addEventListener("change", async event => {
    const paymentCheckbox = event.target.closest("[data-payment-order-id]");
    if (paymentCheckbox) {
      const next = paymentCheckbox.checked ? "Paid" : "Pending";
      if (next === "Paid" && !window.confirm("Confirm that payment has actually been received? For COD, tick this only after cash is collected.")) {
        paymentCheckbox.checked = false;
        return;
      }
      paymentCheckbox.disabled = true;
      const {error} = await db.from("orders").update({payment_status:next}).eq("id",paymentCheckbox.dataset.paymentOrderId);
      if (error) {
        alert("Payment status was not saved: " + error.message);
        paymentCheckbox.checked = !paymentCheckbox.checked;
      } else {
        await loadDashboard();
      }
      paymentCheckbox.disabled = false;
      return;
    }
    const select = event.target.closest("[data-order-id]");
    if (!select) return;
    const previous = select.dataset.current;
    const nextStatus = select.value;
    if (nextStatus === "Dispatched" && !window.confirm("Dispatch this order? Its item quantities will be deducted from current stock exactly once.")) { select.value = previous; return; }
    if (nextStatus === "Delivered" && !["Dispatched","Delivered"].includes(previous) && !window.confirm("This order has not been marked Dispatched. Marking it Delivered will still deduct its items from stock now. Continue?")) { select.value = previous; return; }
    if (nextStatus === "Returned" && !window.confirm("Confirm this order was returned? Any stock previously deducted for dispatch will be added back exactly once.")) { select.value = previous; return; }
    select.disabled = true;
    const orderId=select.dataset.orderId;
    const updateData={order_status:nextStatus};
    if(nextStatus==="Dispatched"){
      const dispatchDetails=await collectDispatchDetails();
      if(!dispatchDetails){select.value=previous;select.disabled=false;return;}
      Object.assign(updateData,dispatchDetails);
    }
    let {error} = await db.from("orders").update(updateData).eq("id",orderId);
    let dispatchDetailsUnavailable=false;
    if(error && nextStatus==="Dispatched" && /courier_name|courier_tracking_number|courier_tracking_url|delivery_method|delivery_person_name|delivery_person_phone|schema cache/i.test(error.message||"")){
      // Keep dispatch/status processing available while the delivery-details migration is pending.
      // This fallback saves only the status; delivery details are NOT stored.
      const fallback=await db.from("orders").update({order_status:nextStatus}).eq("id",orderId);
      error=fallback.error;
      dispatchDetailsUnavailable=!error;
    }
    if (error) { alert("Order status was not saved: " + error.message); select.value = previous; }
    else {
      select.dataset.current = nextStatus;
      if(dispatchDetailsUnavailable){
        alert("Order status was saved, but delivery details were not saved because the delivery database setup is still pending. Customer tracking email was not sent.");
      } else {
        const emailResult=await db.functions.invoke("order-notifications",{body:{action:"status_update",order_id:orderId}});
        if(emailResult.error || emailResult.data?.error) alert("Order status was saved, but the customer email could not be sent. Check the email service configuration.");
      }
      await loadDashboard();
    }
    select.disabled = false;
  });
  el("reportStockBody").addEventListener("click",event=>{
    const button=event.target.closest("[data-edit-stock-product]");
    if(button)void editProduct(button.dataset.editStockProduct);
  });
  el("openNewProduct").addEventListener("click",()=>{
    resetProductForm(); el("productForm").hidden=false; el("openNewProduct").hidden=true; el("productName").focus();
  });
  el("cancelEditButton").addEventListener("click",()=>{
    resetProductForm(); el("productForm").hidden=true; el("openNewProduct").hidden=false;
  });
  el("productForm").addEventListener("submit", async event => {
    event.preventDefault();
    const id=el("productId").value.trim();
    const sizes=el("productSizes").value.split(",").map(v=>v.trim()).filter(Boolean).map(Number);
    let images=el("productImages").value.split("\n").map(v=>v.trim()).filter(Boolean);
    const photoFiles=Array.from(el("productPhotoFiles").files || []);
    const sizeImages={...(productsCache.find(p=>p.id===id)?.size_images || {})};
    const sizeSkus={...(productsCache.find(p=>p.id===id)?.size_skus || {})};
    el("sizePhotoFields").querySelectorAll("[data-size-sku-grams]").forEach(input=>{const grams=input.dataset.sizeSkuGrams;const value=input.value.trim();if(value)sizeSkus[grams]=value;else delete sizeSkus[grams];});
    const sizePhotoFiles=Array.from(el("sizePhotoFields").querySelectorAll("[data-size-photo-grams]")).flatMap(input=>Array.from(input.files||[]).map(file=>({grams:input.dataset.sizePhotoGrams,file})));
    const highlights=el("productHighlights").value.split("\n").map(v=>v.trim()).filter(Boolean);
    const weight=Number(el("productWeight").value), price=Number(el("productPrice").value), priceBasis=Number(el("productPriceBasis").value), stock=Number(el("productStock").value);
    const slug=el("productSlug").value.trim().toLowerCase();
    const payload={
      name:el("productName").value.trim(),slug,sku:el("productSku").value.trim()||null,
      category:el("productCategory").value.trim()||null,weight_grams:weight,price,price_basis_grams:priceBasis,
      unit:el("productUnit").value.trim()||null,
      grams:el("productGrams").value?Number(el("productGrams").value):null,
      sizes,images,image_url:images[0]||null,size_images:sizeImages,size_skus:sizeSkus,
      short_description:el("productShort").value.trim()||null,
      description:el("productDescription").value.trim()||null,
      highlights,is_active:true,in_stock:stock > 0 && el("productInStock").checked
    };
    if(!payload.name||!slug||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||!Number.isInteger(weight)||weight<1||!Number.isFinite(price)||price<0||!Number.isInteger(priceBasis)||priceBasis<1||!Number.isInteger(stock)||stock<0||sizes.some(n=>!Number.isInteger(n)||n<1)){
      productMessage("Check name, URL ID, weight, price, price reference weight, stock and pack sizes."); return;
    }
    const button=el("saveProductButton"); button.disabled=true;
    if(photoFiles.length){
      productMessage("Uploading product photos…");
      try {
        for(const file of photoFiles){
          if(!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 5*1024*1024){
            throw new Error("Use JPG, PNG or WEBP photos up to 5 MB each.");
          }
          const safeName=file.name.toLowerCase().replace(/[^a-z0-9._-]+/g,"-");
          const path=slug+"/"+crypto.randomUUID()+"-"+safeName;
          const {error:uploadError}=await db.storage.from("product-images").upload(path,file,{cacheControl:"3600",upsert:false,contentType:file.type});
          if(uploadError) throw uploadError;
          const {data:publicData}=db.storage.from("product-images").getPublicUrl(path);
          images.push(publicData.publicUrl);
        }
      } catch(uploadError) {
        button.disabled=false;
        productMessage("Photo upload failed: "+uploadError.message);
        return;
      }
    }
    const replacedSizeGrams = new Set();
    for (const item of sizePhotoFiles) {
      const file=item.file;
      if(!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size>5*1024*1024){button.disabled=false;productMessage("Use JPG, PNG or WEBP photos up to 5 MB each.");return;}
      const safeName=file.name.toLowerCase().replace(/[^a-z0-9._-]+/g,"-");
      const path=slug+"/size-"+item.grams+"/"+crypto.randomUUID()+"-"+safeName;
      const {error:uploadError}=await db.storage.from("product-images").upload(path,file,{cacheControl:"3600",upsert:false,contentType:file.type});
      if(uploadError){button.disabled=false;productMessage("Size photo upload failed: "+uploadError.message);return;}
      const url=db.storage.from("product-images").getPublicUrl(path).data.publicUrl;
      if (!replacedSizeGrams.has(item.grams)) {
        sizeImages[item.grams]=[];
        replacedSizeGrams.add(item.grams);
      }
      sizeImages[item.grams].push(url);
    }
    payload.size_images=sizeImages;
    payload.images=images; payload.image_url=images[0]||null;
    productMessage("Saving product…");
    let result;
    if(id){
      result=await db.from("products").update(payload).eq("id",id).select("id").single();
    } else {
      result=await db.from("products").insert({...payload,stock_quantity:0}).select("id").single();
    }
    button.disabled=false;
    if(result.error){productMessage("Could not save: "+result.error.message);return;}
    if(!id && stock>0){
      button.disabled=true;
      productMessage("Product created. Recording opening stock…");
      const {error:stockError}=await db.rpc("adjust_product_stock",{
        p_product_id:result.data.id,
        p_quantity_change:stock,
        p_reason:"Opening stock at product creation"
      });
      button.disabled=false;
      if(stockError){
        resetProductForm();
        productMessage("Product was created with 0 stock, but opening stock was not recorded. Use Stock adjustment to add "+stock+" units. Details: "+stockError.message);
        await loadDashboard();
        return;
      }
    }
    resetProductForm(); el("productForm").hidden=true; el("openNewProduct").hidden=false; productMessage("Product is live on the website.",true);
    await loadDashboard();
  });
  async function loadAdjustmentPackSizes() {
    const productId=el("stockProduct").value;
    const product=productsCache.find(p=>p.id===productId);
    const wrap=el("stockPackWrap"), select=el("stockPack");
    select.innerHTML='<option value="">Select pack size</option>';
    if(!product){wrap.hidden=true;return;}
    if(product.slug==="premium-chai"){wrap.hidden=true;return;}
    wrap.hidden=false;
    const {data,error}=await db.from("product_size_stock").select("pack_grams,stock_quantity").eq("product_id",productId).order("pack_grams");
    if(error){el("stockMessage").textContent="Could not load pack sizes: "+error.message;return;}
    select.innerHTML='<option value="">Select pack size</option>'+(data||[]).map(x=>'<option value="'+x.pack_grams+'">'+x.pack_grams+' g (Current: '+x.stock_quantity+')</option>').join("");
  }
  el("stockProduct").addEventListener("change",loadAdjustmentPackSizes);
  el("stockForm").addEventListener("submit", async event => {
    event.preventDefault();
    const productId=el("stockProduct").value, change=Number(el("stockChange").value), reason=el("stockReason").value.trim();
    const product=productsCache.find(p=>p.id===productId);
    const packGrams=Number(el("stockPack").value);
    if(!productId||!Number.isInteger(change)||change===0||!reason){el("stockMessage").textContent="Select a product, enter a non-zero whole quantity and reason.";return;}
    if(product?.slug!=="premium-chai"&&(!Number.isInteger(packGrams)||packGrams<1)){el("stockMessage").textContent="Select a pack size.";return;}
    const button=el("stockSaveButton");button.disabled=true;el("stockMessage").textContent="Saving adjustment…";
    const args=product?.slug==="premium-chai"
      ? {p_product_id:productId,p_quantity_change:change,p_reason:reason}
      : {p_product_id:productId,p_pack_grams:packGrams,p_quantity_change:change,p_reason:reason};
    const {data,error}=await db.rpc("adjust_product_stock",args);
    button.disabled=false;
    if(error){el("stockMessage").textContent="Not saved: "+error.message;return;}
    el("stockChange").value="";el("stockReason").value="";
    el("stockMessage").textContent="Stock updated. New "+(product?.slug==="premium-chai"?"250g base-unit":"pack")+" balance: "+data;
    await loadDashboard();await loadAdjustmentPackSizes();
  });
  db.auth.getSession().then(({data,error})=>{
    if(error){signedOut("Please sign in again.");return;}
    if(data.session)void verify(data.session);else signedOut();
  });
  db.auth.onAuthStateChange((_event,session)=>{if(!session)signedOut();});
})();
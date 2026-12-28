
/* ==========================================
   SURAJ KIRAN — WEBSITE JAVASCRIPT
   ========================================== */

const CART_KEY = "surajKiranCart";
const COD_CHARGE = 40;

let FESTIVAL_DISCOUNTS = new Map();
let ACTIVE_FESTIVAL_NAME = "";

let PRODUCTS = [
  {
    id: "premium-chai",
    name: "Premium Chai",
    category: "CTC Tea",
    price: 544,
    sizes: [250, 500, 1000],
    images: [
      "premium_chai_front.webp",
      "premium_chai_back.png"
    ],
    desc: "A rich everyday chai with satisfying aroma and character.",
    description:
      "Discover the pleasure of a satisfying everyday cup with Suraj Kiran Premium Chai. Created for those who appreciate the familiar comfort of traditional Indian milk tea, this CTC tea offers a full-bodied character and an inviting tea aroma. Enjoy it as part of your morning routine, during an afternoon break, or while sharing conversations with family and friends.",
    highlights: [
      "Full-bodied CTC tea character",
      "Ideal for traditional milk chai",
      "Available in 250g, 500g and 1kg packs"
    ]
  },
  {
    id: "dhaba-chai",
    name: "Dhaba Chai",
    category: "CTC Tea",
    price: 449,
    priceBasisGrams: 1000,
    inStock: false,
    sizes: [250, 500, 1000],
    images: [
      "dhaba-chai.webp",
      "dhaba-chai-2.webp"
    ],
    desc: "A comforting, full-bodied chai inspired by classic roadside tea.",
    description:
      "Inspired by the welcoming spirit of India's roadside tea stalls, Suraj Kiran Dhaba Chai brings a familiar, robust tea experience to your home. Its CTC character makes it well suited to traditional preparation with milk and sugar. Whether served with breakfast, snacks, or an evening conversation, it is designed for people who enjoy a strong, comforting cup of chai.",
    highlights: [
      "Inspired by classic Indian dhaba chai",
      "Robust character for milk tea",
      "Available in 250g, 500g and 1kg packs"
    ]
  },
  {
    id: "green-tea",
    name: "Green Tea",
    category: "Green Tea",
    price: 340,
    unit: "200g",
    grams: 200,
    images: ["green-tea-v2.webp"],
    desc: "A clean, refreshing tea for a lighter everyday cup.",
    description:
      "Enjoy a lighter tea moment with Suraj Kiran Green Tea. Prepared as a gentle infusion, green tea offers a refreshing alternative to traditional milk chai. Its simple, straightforward character makes it suitable for a quiet morning, an afternoon pause, or any time you prefer a cup without milk. Brew with hot water and adjust the strength to your personal preference.",
    highlights: [
      "A refreshing alternative to milk chai",
      "Best enjoyed as a water-based infusion",
      "Available in a 200g pack"
    ]
  },
  {
    id: "butterfly-pea",
    name: "Butterfly Pea Flower",
    category: "Floral Infusion",
    price: 399,
    unit: "100g",
    grams: 100,
    images: ["Butterfly Pea Flower Tea.png"],
    desc: "A distinctive floral infusion with a naturally striking colour.",
    description:
      "Bring a beautiful touch of colour to your tea ritual with Suraj Kiran Butterfly Pea Flower. Known for producing a naturally vivid blue infusion, butterfly pea flowers create an eye-catching drink with a delicate botanical character. Enjoy the infusion warm or chilled. Adding lemon can change its colour towards purple, making it an especially interesting drink to prepare and serve.",
    highlights: [
      "Naturally vibrant blue floral infusion",
      "Enjoy hot or cold",
      "Available in a 100g pack"
    ]
  },
  {
    id: "hibiscus-flower",
    name: "Hibiscus Flower Tea",
    category: "Floral Infusion",
    price: 399,
    unit: "100g",
    grams: 100,
    images: ["hibiscus-flower.webp"],
    desc: "A vibrant floral infusion with a refreshing character.",
    description:
      "Suraj Kiran Hibiscus Flower Tea brings colour and a distinctive floral experience to your cup. Hibiscus is known for creating a deep reddish infusion with a pleasantly tart character. It can be enjoyed warm on a quiet day or chilled as a refreshing drink. Adjust the brewing time and sweetness to suit your taste.",
    highlights: [
      "Distinctive tart and floral character",
      "Naturally colourful infusion",
      "Available in a 100g pack"
    ]
  },
  {
    id: "chamomile-flower",
    name: "Chamomile Flower",
    category: "Floral Infusion",
    price: 399,
    unit: "100g",
    grams: 100,
    images: ["chamomile-flower-v2.webp"],
    desc: "A gentle floral tea suited to calm, quiet moments.",
    description:
      "Make room for a peaceful tea moment with Suraj Kiran Chamomile Flower. Chamomile is appreciated for its gentle floral aroma and delicate infusion. Enjoy it without milk to experience its naturally soft botanical character. It is a lovely choice for a quiet evening, a reading break, or whenever you want to enjoy a simple floral beverage.",
    highlights: [
      "Delicate floral aroma",
      "A gentle, caffeine-free floral infusion",
      "Available in a 100g pack"
    ]
  }
];

window.SURAJ_PRODUCTS = PRODUCTS;

// Product-specific search snippets. Avoid unverified health, origin, certification,
// or performance claims in search metadata.
const PRODUCT_SEO_COPY = {
  "premium-chai": {
    title: "Premium CTC Chai Online | Suraj Kiran Tea",
    h1: "Premium CTC Chai",
    description: "Shop Suraj Kiran Premium Chai, a full-bodied CTC tea for traditional Indian milk chai. Explore convenient 250g, 500g and 1kg pack sizes.",
    faq: [
      { question: "What is CTC tea?", answer: "CTC stands for Crush, Tear and Curl. It is a tea-processing method that turns tea leaves into small particles that brew readily." },
      { question: "Is Premium Chai suitable for milk chai?", answer: "Yes. Suraj Kiran Premium Chai is described as a full-bodied CTC tea made for the familiar taste of traditional Indian milk chai." },
      { question: "Which pack sizes are available?", answer: "Premium Chai is available in 250g, 500g and 1kg pack options. Select a pack size on this page to view its current price." },
      { question: "How can I check delivery charges and availability?", answer: "Choose your pack size and check the current product availability on this page. Any applicable delivery charges are shown or confirmed before the order is finalised." }
    ]
  },
  "dhaba-chai": { title: "Dhaba Style CTC Chai | Suraj Kiran Tea", description: "Enjoy Suraj Kiran Dhaba Chai, a robust CTC tea inspired by classic Indian roadside chai and made for a comforting milk-tea experience." },
  "green-tea": { title: "Green Tea Online | Suraj Kiran Tea", description: "Explore Suraj Kiran Green Tea, a light and refreshing water-based infusion. A simple alternative when you want a cup without milk." },
  "butterfly-pea": { title: "Butterfly Pea Flower Tea | Suraj Kiran Tea", description: "Discover Suraj Kiran Butterfly Pea Flower Tea, a naturally blue floral infusion that can turn purple when lemon is added. Enjoy hot or cold." },
  "hibiscus-flower": { title: "Hibiscus Flower Tea | Suraj Kiran Tea", description: "Try Suraj Kiran Hibiscus Flower Tea, a colourful floral infusion with a distinctive tart character. Enjoy it warm or chilled." },
  "chamomile-flower": { title: "Chamomile Flower Tea | Suraj Kiran Tea", description: "Explore Suraj Kiran Chamomile Flower Tea, a gentle caffeine-free floral infusion with a delicate aroma, suited to quiet tea moments." }
};


/* LOAD THE LIVE CATALOGUE FROM SUPABASE; KEEP THE BUILT-IN CATALOGUE AS A SAFE FALLBACK. */
async function loadProductsFromSupabase() {
  const cfg = window.SURAJ_SUPABASE_CONFIG;
  if (!cfg?.url || !cfg?.publishableKey || !window.supabase?.createClient) return;
  try {
    const db = window.SURAJ_DB || (window.SURAJ_DB = window.supabase.createClient(cfg.url, cfg.publishableKey));
    const { data: packStockRows, error: packStockError } = await db.from("product_size_stock").select("product_id,pack_grams,stock_quantity");
    const sizeStockByProduct = new Map();
    if (!packStockError) (packStockRows || []).forEach(item => {
      const current=sizeStockByProduct.get(item.product_id)||{};
      current[String(Number(item.pack_grams))]=Number(item.stock_quantity)||0;
      sizeStockByProduct.set(item.product_id,current);
    });
    let { data, error } = await db.from("products")
      .select("id,slug,name,price,price_basis_grams,description,image_url,is_active,category,unit,grams,weight_grams,sizes,images,size_images,short_description,highlights,in_stock,stock_quantity")
      .eq("is_active", true)
      .order("name", { ascending: true });
    if (error && /price_basis_grams/i.test(error.message || "")) {
      ({ data, error } = await db.from("products")
        .select("id,slug,name,price,description,image_url,is_active,category,unit,grams,weight_grams,sizes,images,size_images,short_description,highlights,in_stock,stock_quantity")
        .eq("is_active", true)
        .order("name", { ascending: true }));
    }
    if (error) throw error;
    if (!Array.isArray(data) || !data.length) return;
    PRODUCTS = data.map(row => ({
      id: row.slug || row.id,
      dbId: row.id,
      name: row.name,
      category: row.category || "",
      price: Number(row.price),
      priceBasisGrams: Number(row.price_basis_grams || (row.slug==="premium-chai"?1000:(row.grams||row.weight_grams||100))),
      sizes: [...new Set([...(Array.isArray(row.sizes)?row.sizes.map(Number):[]),...Object.keys(sizeStockByProduct.get(row.id)||{}).map(Number)].filter(value=>Number.isInteger(value)&&value>0))].sort((a,b)=>a-b).length ? [...new Set([...(Array.isArray(row.sizes)?row.sizes.map(Number):[]),...Object.keys(sizeStockByProduct.get(row.id)||{}).map(Number)].filter(value=>Number.isInteger(value)&&value>0))].sort((a,b)=>a-b) : undefined,
      unit: row.unit || undefined,
      grams: row.grams ? Number(row.grams) : Number(row.weight_grams),
      images: Array.isArray(row.images) ? row.images : (row.image_url ? [row.image_url] : []),
      sizeImages: row.size_images && typeof row.size_images === "object" ? row.size_images : {},
      sizeStock: sizeStockByProduct.get(row.id) || {},
      desc: row.short_description || row.description || "",
      description: row.description || "",
      highlights: Array.isArray(row.highlights) ? row.highlights : [],
      inStock: row.in_stock !== false && (Object.keys(sizeStockByProduct.get(row.id)||{}).length ? Object.values(sizeStockByProduct.get(row.id)).some(quantity=>Number(quantity)>0) : Number(row.stock_quantity||0)>0)
    }));
    window.SURAJ_PRODUCTS = PRODUCTS;
  } catch (error) {
    console.warn("Supabase catalogue unavailable; using the built-in catalogue.", error);
  }
}

async function loadFestivalDiscounts() {
  const cfg = window.SURAJ_SUPABASE_CONFIG;
  if (!cfg?.url || !cfg?.publishableKey || !window.supabase?.createClient) return;
  try {
    const db = window.SURAJ_DB || (window.SURAJ_DB = window.supabase.createClient(cfg.url, cfg.publishableKey));
    const { data, error } = await db.rpc("get_active_festival_discounts");
    if (error) throw error;
    FESTIVAL_DISCOUNTS = new Map();
    (Array.isArray(data) ? data : []).forEach(rule => {
      const percent = Math.max(0, Math.min(100, Number(rule.discount_percent) || 0));
      if (rule.product_id && Number(rule.pack_grams) > 0 && percent > 0) {
        const key = String(rule.product_id) + "|" + Number(rule.pack_grams);
        FESTIVAL_DISCOUNTS.set(key, Math.max(percent, FESTIVAL_DISCOUNTS.get(key) || 0));
        ACTIVE_FESTIVAL_NAME = rule.festival_name || ACTIVE_FESTIVAL_NAME;
      }
    });
  } catch (error) {
    FESTIVAL_DISCOUNTS = new Map();
    console.warn("Festival discounts could not be loaded; showing regular prices.", error);
  }
}

/* HELPERS */

function rupees(amount) {
  return "₹" + Number(amount).toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2
  });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

function getProduct(id) {
  return PRODUCTS.find(p => p.id === id);
}

function uniqueImages(values) {
  const seen=new Set();
  return (Array.isArray(values)?values:[]).filter(value=>{
    const url=String(value||"").trim();
    if(!url||seen.has(url))return false;
    seen.add(url);
    return true;
  });
}

function imagesOf(product, grams) {
  const primary = product.images?.[0] || product.image || "";
  const general = product.images || (product.image ? [product.image] : []);
  const sizeSpecific = product.sizeImages?.[String(Number(grams))];

  if (Array.isArray(sizeSpecific) && sizeSpecific.length) {
    return uniqueImages([...sizeSpecific, ...general]);
  }
  if (typeof sizeSpecific === "string" && sizeSpecific) {
    return uniqueImages([sizeSpecific, ...general]);
  }

  if (product.id === "premium-chai") {
    const back = "premium_chai_back.png";
    let packImages;
    if (Number(grams) === 500) {
      packImages = ["Suraj_Kiran_2x250g.png", back, "suraj_kiran_2x250g_disclaimer.jpg"];
    } else if (Number(grams) === 1000) {
      packImages = ["premium_chai_1kg.jpg", back, "premium_chai_1kg_disclaimer.jpg"];
    } else {
      packImages = ["premium_chai_front.webp", back];
    }
    return uniqueImages([primary, ...packImages]);
  }

  return uniqueImages([primary, ...general]);
}

function defaultGrams(product) {
  return product.sizes?.length
    ? Number(product.sizes[0])
    : fixedPackGrams(product);
}

function displayPackGrams(product) {
  const basis = Number(product.priceBasisGrams || product.price_basis_grams || 0);
  return product.sizes?.includes(basis) ? basis : defaultGrams(product);
}

function packLabel(grams) {
  const value = Number(grams);
  if (value >= 1000) {
    const kg = value / 1000;
    return (Number.isInteger(kg) ? kg : String(Number(kg.toFixed(2)))) + "kg";
  }
  return value + "g";
}

function priceFor(product, grams) {
  if (!product.sizes) return product.price;
  const basis=Number(product.priceBasisGrams||product.price_basis_grams||(product.id==="premium-chai"?1000:(product.grams||100)));
  return Number((product.price * grams / basis).toFixed(2));
}

function discountPercentFor(product, grams) {
  if (!product?.dbId) return 0;
  return FESTIVAL_DISCOUNTS.get(String(product.dbId) + "|" + Number(grams)) || 0;
}

function discountedPriceFor(product, grams) {
  const original = priceFor(product, grams);
  const percent = discountPercentFor(product, grams);
  return Number((original * (1 - percent / 100)).toFixed(2));
}

function priceMarkup(product, grams, showPack = false) {
  const original = priceFor(product, grams);
  const percent = discountPercentFor(product, grams);
  const current = discountedPriceFor(product, grams);
  if (!percent) return rupees(original) + (showPack ? "/" + packLabel(grams) : "");
  return '<span class="festival-price"><span class="festival-discount-badge">' + percent + '% OFF</span>' +
    '<span class="festival-price-values"><del>' + rupees(original) + '</del><strong>' +
    rupees(current) + '</strong></span></span>' +
    (showPack ? '<span class="festival-pack-label">/' + packLabel(grams) + '</span>' : '');
}

function priceLabel(product, grams) {
  const percent = discountPercentFor(product, grams);
  const original = priceFor(product, grams);
  const current = discountedPriceFor(product, grams);
  return percent ? packLabel(grams) + " — " + rupees(current) + " (" + percent + "% OFF; was " + rupees(original) + ")" :
    packLabel(grams) + " — " + rupees(original);
}

function fixedPackGrams(product) {
  const explicit = Number(product.grams || product.weight_grams || 0);
  if (Number.isFinite(explicit) && explicit > 0) return explicit;
  const unitMatch = String(product.unit || "").match(/(\d+(?:\.\d+)?)\s*(kg|g)/i);
  if (unitMatch) return Number(unitMatch[1]) * (/kg/i.test(unitMatch[2]) ? 1000 : 1);
  return Number(product.priceBasisGrams || product.price_basis_grams || 100);
}

function displayPrice(product) {
  if (!product.sizes?.length) return rupees(product.price) + "/" + packLabel(fixedPackGrams(product));
  const basis = Number(product.priceBasisGrams || product.price_basis_grams || (product.id === "premium-chai" ? 1000 : (product.grams || 100)));
  return rupees(product.price) + "/" + packLabel(basis);
}

function productUrl(product) {
  return "products/" + encodeURIComponent(product.id) + ".html";
}

/* SHOPPING BAG */

function getCart() {
  try {
    const stored = JSON.parse(localStorage.getItem(CART_KEY));
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  updateCount();
}

function cartGrams(item, product) {
  const grams = Number(item.grams);

  if (product.sizes?.length) {
    return product.sizes.includes(grams) ? grams : defaultGrams(product);
  }

  return product.grams;
}

function updateCount() {
  const count = getCart().reduce(
    (total, item) => total + (Number(item.qty) || 0), 0
  );

  document.querySelectorAll("#cartCount").forEach(element => {
    element.textContent = count;
  });
}

// Pack-size SKU mapping is intentionally restricted to the admin order view.
function add(id,grams,quantity=1) {
  const product=getProduct(id);if(!product)return;
  if(product.inStock===false){showToast(product.name+" is currently out of stock");return;}
  const selectedGrams=product.sizes&&product.sizes.includes(Number(grams))?Number(grams):defaultGrams(product);
  const qty=Math.max(1,Math.floor(Number(quantity)||1));
  const cart=getCart();
  const existing=cart.find(item=>item.id===id&&cartGrams(item,product)===selectedGrams);
  if(existing)existing.qty=(Number(existing.qty)||0)+qty;
  else cart.push({id,grams:selectedGrams,qty});
  saveCart(cart);
  showToast(product.name+" added to bag");
}

function showToast(message) {
  let toast = document.getElementById("skToast");

  if (!toast) {
    toast = document.createElement("div");
    toast.id = "skToast";

    toast.style.cssText =
      "position:fixed;bottom:25px;left:50%;transform:translateX(-50%);" +
      "background:#123b2a;color:white;padding:13px 22px;z-index:9999;" +
      "font-family:Inter,sans-serif;font-size:14px;" +
      "box-shadow:0 8px 25px #0002;max-width:90%;text-align:center";

    document.body.appendChild(toast);
  }

  toast.textContent = message;
  toast.style.display = "block";
  clearTimeout(showToast.timer);

  showToast.timer = setTimeout(() => {
    toast.style.display = "none";
  }, 2200);
}

/* PRODUCT IMAGE GALLERY */

function galleryHtml(product, detail = false, grams = defaultGrams(product)) {
  const images = imagesOf(product, grams);

  return `
    <div class="sk-gallery ${detail ? "sk-gallery-detail" : ""}">
      <div class="product-slider" data-slider
     ${!detail ? `onclick="if(event.target.tagName === 'IMG') window.location.href='${productUrl(product)}'"` : ""}>

        ${images.map((image, index) => `
          <img
            ${detail && index === 0 ? 'src="' + escapeHtml(image) + '"' : index === 0 ? 'data-src="' + escapeHtml(image) + '"' : 'data-gallery-src="' + escapeHtml(image) + '"'}
            alt="${escapeHtml(product.id === "premium-chai" ? (index === 0 ? "Suraj Kiran Premium Chai pack" : "Suraj Kiran Premium Chai pack details") : product.name + " image " + (index + 1))}"
            loading="${detail && index === 0 ? "eager" : "lazy"}"
            decoding="async"
            fetchpriority="${detail && index === 0 ? "high" : "low"}"
            draggable="false"
          >
        `).join("")}

      </div>

      ${images.length > 1 ? `
        <button
          class="gallery-arrow gallery-prev"
          type="button"
          data-gallery-direction="-1"
          aria-label="Previous image"
        >&#10094;</button>

        <button
          class="gallery-arrow gallery-next"
          type="button"
          data-gallery-direction="1"
          aria-label="Next image"
        >&#10095;</button>

        <div class="gallery-dots">
          ${images.map((_, index) => `
            <button
              type="button"
              class="gallery-dot ${index === 0 ? "active" : ""}"
              data-gallery-index="${index}"
              aria-label="Show image ${index + 1}"
            ></button>
          `).join("")}
        </div>
      ` : ""}
    </div>
  `;
}

let galleryImageObserver = null;

function loadGalleryImage(img) {
  if (!img) return;
  const source = img.dataset.src || img.dataset.gallerySrc;
  if (!source) return;
  img.src = source;
  delete img.dataset.src;
  delete img.dataset.gallerySrc;
}

function observeLazyGalleryImages(root = document) {
  if (galleryImageObserver) galleryImageObserver.disconnect();
  const images = root.querySelectorAll("img[data-src]");
  if (!images.length) return;

  if (!("IntersectionObserver" in window)) {
    images.forEach(loadGalleryImage);
    return;
  }

  galleryImageObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      loadGalleryImage(entry.target);
      galleryImageObserver.unobserve(entry.target);
    });
  }, { rootMargin: "120px 0px" });

  images.forEach(img => galleryImageObserver.observe(img));
}

function moveGallery(button, direction) {
  const gallery = button.closest(".sk-gallery");
  if (!gallery) return;

  const slider = gallery.querySelector("[data-slider]");
  if (!slider) return;

  const images = slider.querySelectorAll("img");
  if (!images.length || !slider.clientWidth) return;

  const current = Math.round(slider.scrollLeft / slider.clientWidth);

  const next = Math.max(
    0,
    Math.min(images.length - 1, current + direction)
  );

  slider.scrollTo({
    left: next * slider.clientWidth,
    behavior: "smooth"
  });
}

function goToGalleryImage(button, index) {
  const gallery = button.closest(".sk-gallery");
  if (!gallery) return;

  const slider = gallery.querySelector("[data-slider]");
  if (!slider) return;

  slider.scrollTo({
    left: Number(index) * slider.clientWidth,
    behavior: "smooth"
  });
}

function updateGalleryDots(slider) {
  const gallery = slider.closest(".sk-gallery");
  if (!gallery || !slider.clientWidth) return;

  const active = Math.round(slider.scrollLeft / slider.clientWidth);
  loadGalleryImage(slider.querySelectorAll("img")[active]);

  gallery.querySelectorAll(".gallery-dot").forEach((dot, index) => {
    dot.classList.toggle("active", index === active);
  });
}

/* PRODUCT CARDS */

function card(product) {
  return `
    <article class="product-card" data-product="${product.id}">
      <div class="product-media">
        ${galleryHtml(product)}

        ${product.inStock === false
          ? '<span class="stock-status" role="status">OUT OF STOCK</span>'
          : `<button
          class="quick-add"
          type="button"
          data-quick-add="${product.id}"
          aria-label="Add ${escapeHtml(product.name)} to bag"
          title="Add to bag"
        >+</button>`}
      </div>

      <div class="product-body">
        <span class="product-cat">
          ${escapeHtml(product.category)}
        </span>

        <h3 class="product-name">
          <a href="${productUrl(product)}">
            ${escapeHtml(product.name)}
          </a>
        </h3>

        <p class="product-desc">
          ${escapeHtml(product.desc)}
        </p>

        <div class="product-meta">
          <span class="price">
            ${priceMarkup(product, displayPackGrams(product), true)}
          </span>

          <a class="text-link" href="${productUrl(product)}">
            View Details
          </a>
        </div>
      </div>
    </article>
  `;
}

function productDisplayOrder(products) {
  const priority = product => {
    const identity = (String(product.id || "") + " " + String(product.name || "")).toLowerCase();
    if (identity.includes("premium")) return 0;
    if (identity.includes("butterfly") || identity.includes("blue-pea") || identity.includes("blue pea")) return 1;
    return 2;
  };
  return [...products].sort((a, b) => priority(a) - priority(b));
}

function renderProducts() {
  const featured = document.getElementById("featuredProducts");

  if (featured) {
    const homeFeaturedOrder = ["premium-chai", "butterfly-pea", "green-tea"];
    const featuredProducts = homeFeaturedOrder
      .map(id => PRODUCTS.find(product => product.id === id))
      .filter(Boolean);
    featured.innerHTML = featuredProducts.map(card).join("");
  }

  const all = document.getElementById("allProducts");

  if (all) {
    all.innerHTML = productDisplayOrder(PRODUCTS).map(card).join("");
  }

  const search = document.getElementById("productSearch");

  if (search && all) {
    search.addEventListener("input", function () {
      const query = search.value.trim().toLowerCase();

      const results = productDisplayOrder(PRODUCTS.filter(product =>
        product.name.toLowerCase().includes(query) ||
        product.category.toLowerCase().includes(query) ||
        product.desc.toLowerCase().includes(query)
      ));

      all.innerHTML = results.length
        ? results.map(card).join("")
        : "<p>No teas found. Try another search.</p>";
    });
  }
}

/* SINGLE PRODUCT DETAILS PAGE */

function renderProductDetails() {
  const container = document.getElementById("productDetails");
  if (!container) return;

  const params = new URLSearchParams(window.location.search);
  const productId = document.body.dataset.productId || params.get("id");
  const product = getProduct(productId);

  if (!product) {
    container.innerHTML = `
      <div class="panel">
        <h2>Product not found</h2>
        <p>Please return to our tea collection.</p>
        <a class="btn btn-primary" href="products.html">
          Explore Our Teas
        </a>
      </div>
    `;
    return;
  }

  const seoCopy = PRODUCT_SEO_COPY[product.id] || {};
  document.title = seoCopy.title || (product.name + " | Suraj Kiran Tea");

  const productFullDescription = product.description || product.desc || "Explore " + product.name + " from Suraj Kiran Tea.";
  const rawSeoDescription = String(seoCopy.description || product.shortDescription || product.desc || productFullDescription).replace(/\s+/g, " ").trim();
  const productDescription = rawSeoDescription.length > 160
    ? rawSeoDescription.slice(0, rawSeoDescription.lastIndexOf(" ", 157) > 80 ? rawSeoDescription.lastIndexOf(" ", 157) : 157).replace(/[.,;: -]+$/, "") + "…"
    : rawSeoDescription;
  const productCanonical = new URL(productUrl(product), "https://surajkiran.in/").href;
  const productImages = imagesOf(product, defaultGrams(product));
  const productImage = productImages[0] || "Logo-v2.webp";
  const absoluteProductImage = new URL(productImage, "https://surajkiran.in/").href;
  const absoluteProductImages = productImages.map(image => new URL(image, "https://surajkiran.in/").href);
  const productPrice = discountedPriceFor(product, defaultGrams(product));

  function setSeoMeta(name, content, property = false) {
    const selector = property ? `meta[property="${name}"]` : `meta[name="${name}"]`;
    let element = document.head.querySelector(selector);
    if (!element) {
      element = document.createElement("meta");
      element.setAttribute(property ? "property" : "name", name);
      document.head.appendChild(element);
    }
    element.setAttribute("content", content);
  }

  setSeoMeta("description", productDescription);
  setSeoMeta("robots", window.location.pathname === "/product.html" ? "noindex,follow" : "index,follow,max-image-preview:large");
  setSeoMeta("og:type", "product", true);
  setSeoMeta("og:site_name", "Suraj Kiran Tea", true);
  setSeoMeta("og:title", document.title, true);
  setSeoMeta("og:description", productDescription, true);
  setSeoMeta("og:url", productCanonical, true);
  setSeoMeta("og:image", absoluteProductImage, true);
  setSeoMeta("og:image:alt", product.name + " from Suraj Kiran Tea", true);
  setSeoMeta("twitter:card", "summary_large_image");
  setSeoMeta("twitter:title", document.title);
  setSeoMeta("twitter:description", productDescription);
  setSeoMeta("twitter:image", absoluteProductImage);
  setSeoMeta("twitter:image:alt", product.name + " from Suraj Kiran Tea");
  let canonicalLink = document.head.querySelector('link[rel="canonical"]');
  if (!canonicalLink) {
    canonicalLink = document.createElement("link");
    canonicalLink.rel = "canonical";
    document.head.appendChild(canonicalLink);
  }
  canonicalLink.href = productCanonical;

  // Reuse the page's existing static Product JSON-LD when present.
  // This keeps one Product entity instead of publishing duplicate schemas.
  let productSchema = document.getElementById("surajProductSchema");
  if (!productSchema) {
    productSchema = [...document.querySelectorAll('script[type="application/ld+json"]')].find(node => {
      try {
        const data = JSON.parse(node.textContent);
        return data && data["@type"] === "Product";
      } catch (_) {
        return false;
      }
    });
  }
  if (!productSchema) {
    productSchema = document.createElement("script");
    productSchema.type = "application/ld+json";
    document.head.appendChild(productSchema);
  }
  productSchema.id = "surajProductSchema";
  productSchema.textContent = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: productFullDescription,
    image: absoluteProductImages,
    url: productCanonical,
    mainEntityOfPage: productCanonical,
    category: product.category,
    brand: { "@type": "Brand", name: "Suraj Kiran Tea" },
    offers: {
      "@type": "Offer",
      url: productCanonical,
      priceCurrency: "INR",
      price: productPrice,
      availability: product.inStock === false
        ? "https://schema.org/OutOfStock"
        : "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@type": "Organization", name: "Suraj Kiran Tea", url: "https://surajkiran.in/" }
    }
  });

  const sizesHtml = product.sizes
    ? `
      <label for="detailPack" class="detail-label">
        Choose Pack Size
      </label>

      <select id="detailPack" class="detail-select">
        ${product.sizes.map(grams => `
          <option value="${grams}" ${grams === defaultGrams(product) ? "selected" : ""}>
            ${packLabel(grams)}
          </option>
        `).join("")}
      </select>
    `
    : `
      <div class="detail-fixed-pack">
        Pack Size: <strong>${packLabel(fixedPackGrams(product))}</strong>
      </div>
    `;

  container.innerHTML = `
    <div class="detail-gallery-column">
      ${galleryHtml(product, true)}
    </div>

    <div class="detail-information">
      <span class="eyebrow">
        ${escapeHtml(product.category)}
      </span>

      <h1 class="detail-title">
        ${escapeHtml(seoCopy.h1 || product.name)}
      </h1>

      <p class="detail-short-description">
        ${escapeHtml(product.desc)}
      </p>

      <div class="detail-price" id="detailPrice">
        ${priceMarkup(product, defaultGrams(product))}
      </div>

      <p class="detail-price-note">
        Inclusive product price. Delivery charges, if any,
        will be confirmed before the order is finalised.
      </p>

      <div class="detail-purchase">
        ${product.inStock === false
          ? '<p class="stock-status" role="status">OUT OF STOCK</p>'
          : sizesHtml}

        ${product.inStock === false ? "" : '<label for="detailQuantity" class="detail-label">' }
          Quantity
        </label>

        ${product.inStock === false ? "" : `<input
          type="number"
          id="detailQuantity"
          class="detail-quantity"
          value="1"
          min="1"
          max="99"
        >

        <button
          type="button"
          class="btn btn-primary detail-add-btn"
          data-detail-add="${product.id}"
        >
          Add to Bag
        </button>`}

        <a class="btn btn-ghost detail-bag-link" href="cart.html">
          View Shopping Bag
        </a>
      </div>

      <div class="detail-description">
        <h2>About This Tea</h2>
        <p>${escapeHtml(product.description)}</p>

        <h3>Product Highlights</h3>
        <ul>
          ${product.highlights.map(highlight => `
            <li>${escapeHtml(highlight)}</li>
          `).join("")}
        </ul>
      </div>

      ${Array.isArray(seoCopy.faq) && seoCopy.faq.length ? `
        <section class="detail-description" aria-labelledby="premium-chai-faq-title">
          <h2 id="premium-chai-faq-title">Premium Chai FAQs</h2>
          ${seoCopy.faq.map(item => `
            <h3>${escapeHtml(item.question)}</h3>
            <p>${escapeHtml(item.answer)}</p>
          `).join("")}
        </section>
      ` : ""}
    </div>
  `;

  if (window.SurajProductReviews?.init) void window.SurajProductReviews.init(product);

  const pack = document.getElementById("detailPack");

  if (pack) {
    pack.addEventListener("change", function () {
      const price = Number(pack.value);

      document.getElementById("detailPrice").innerHTML = priceMarkup(product, price);
      const schemaNode = document.getElementById("surajProductSchema");
      if (schemaNode) {
        try {
          const schemaData = JSON.parse(schemaNode.textContent);
          schemaData.offers.price = discountedPriceFor(product, price);
          schemaNode.textContent = JSON.stringify(schemaData);
        } catch (error) {
          console.warn("Product offer structured data could not be refreshed.", error);
        }
      }

      const galleryColumn = container.querySelector(".detail-gallery-column");
      if (galleryColumn) {
        galleryColumn.innerHTML = galleryHtml(
          product,
          true,
          Number(pack.value)
        );
      }
    });
  }

  // Keep the customer's selected pack size and quantity unchanged.
  // Premium Chai SKU/dispatch mapping is handled separately at order creation.
}

/* CART PAGE */

function changeCartQuantity(index,difference) {
  const cart=getCart();if(!cart[index])return;
  cart[index].qty=(Number(cart[index].qty)||1)+difference;
  if(cart[index].qty<=0)cart.splice(index,1);
  saveCart(cart);renderCart();
}

function removeCartItem(index) {
  const cart = getCart();
  cart.splice(index, 1);

  saveCart(cart);
  renderCart();
}

function cartSummary() {
  const lines = [];
  let total = 0;

  getCart().forEach(item => {
    const product = getProduct(item.id);
    if (!product || product.inStock === false) return;

    const grams = cartGrams(item, product);
    const qty = Math.max(1, Number(item.qty) || 1);
    const originalUnitPrice = priceFor(product, grams);
    const discountPercent = discountPercentFor(product, grams);
    const unitPrice = discountedPriceFor(product, grams);
    const subtotal = unitPrice * qty;
    const originalSubtotal = originalUnitPrice * qty;
    const discountAmount = Number((originalSubtotal - subtotal).toFixed(2));

    total += subtotal;

    lines.push({
      product,
      grams,
      qty,
      unitPrice,
      originalUnitPrice,
      discountPercent,
      discountAmount,
      originalSubtotal,
      subtotal
    });
  });

  const originalTotal = lines.reduce((sum, line) => sum + line.originalSubtotal, 0);
  const discountTotal = Number((originalTotal - total).toFixed(2));
  return { lines, total, originalTotal, discountTotal };
}

function renderCart() {
  const container = document.getElementById("cartItems");
  if (!container) return;

  const summary = cartSummary();
  const cart = getCart();

  if (!summary.lines.length) {
    container.innerHTML = `
      <div class="panel">
        <h2>Your bag is empty.</h2>
        <p>Explore our tea collection and find your next favourite cup.</p>
        <a class="btn btn-primary" href="products.html">
          Shop Our Teas
        </a>
      </div>
    `;
  } else {
    container.innerHTML = cart.map((item, index) => {
      const product = getProduct(item.id);
      if (!product) return "";

      const grams = cartGrams(item, product);
      const qty = Math.max(1, Number(item.qty) || 1);
      const subtotal = discountedPriceFor(product, grams) * qty;
      const originalSubtotal = priceFor(product, grams) * qty;
      const lineDiscount = Number((originalSubtotal - subtotal).toFixed(2));
      const percent = discountPercentFor(product, grams);

      return `
        <div class="cart-item">
          <a class="thumb" href="${productUrl(product)}">
            <img
              src="${escapeHtml(imagesOf(product, grams)[0])}"
              alt="${escapeHtml(product.name)}"
            >
          </a>

          <div class="cart-item-info">
            <a href="${productUrl(product)}">
              <strong>${escapeHtml(product.name)}</strong>
            </a>

            <p class="small muted">
              Pack: ${packLabel(grams)}
            </p>

            <div class="cart-quantity-controls">
              <button
                type="button"
                data-cart-minus="${index}"
                aria-label="Decrease quantity"
              >−</button>

              <span>${qty}</span>

              <button
                type="button"
                data-cart-plus="${index}"
                aria-label="Increase quantity"
              >+</button>
            </div>

            <button
              type="button"
              class="cart-remove"
              data-cart-remove="${index}"
            >
              Remove
            </button>
          </div>

          <div class="cart-price">
            ${percent ? `<span class="festival-discount-badge">${percent}% OFF</span>
              <div class="cart-price-values"><del>${rupees(originalSubtotal)}</del><strong>${rupees(subtotal)}</strong></div>
              <small class="cart-unit-price">${rupees(discountedPriceFor(product, grams))} each</small>` : `<strong>${rupees(subtotal)}</strong>`}
          </div>
        </div>
      `;
    }).join("");
  }

  const totalElement = document.getElementById("cartTotal");

  if (totalElement) {
    const walletDiscount=Math.min(Number(window.SURAJ_WALLET_DISCOUNT)||0,summary.total);
    totalElement.textContent = rupees(Math.max(0,summary.total-walletDiscount) + (summary.lines.length ? COD_CHARGE : 0));
    const walletDiscountRow=document.getElementById("walletDiscountRow");
    const walletDiscountElement=document.getElementById("walletDiscountAmount");
    if(walletDiscountElement) walletDiscountElement.textContent="- "+rupees(walletDiscount);
    if(walletDiscountRow) walletDiscountRow.hidden=walletDiscount<=0;
  const subtotalElement = document.getElementById("cartSubtotal");
  if (subtotalElement) subtotalElement.textContent = rupees(summary.originalTotal);
  const discountedSubtotalElement = document.getElementById("discountedCartSubtotal");
  if (discountedSubtotalElement) discountedSubtotalElement.textContent = rupees(summary.total);
  const discountElement = document.getElementById("festivalDiscountAmount");
  const discountRow = document.getElementById("festivalDiscountRow");
  if (discountElement) discountElement.textContent = "- " + rupees(summary.discountTotal);
  if (discountRow) discountRow.hidden = summary.discountTotal <= 0;
  const codElement = document.getElementById("codCharge");
  if (codElement) codElement.textContent = summary.lines.length ? rupees(COD_CHARGE) : rupees(0);
  }

  ensureCheckout(summary.lines.length > 0);
}

/* SIMPLE GUEST CHECKOUT — details are remembered on this device */

function ensureCheckout(hasItems) {
  const cartItems = document.getElementById("cartItems");
  if (!cartItems) return;
  let checkout = document.getElementById("skCheckout");
  if (!checkout) {
    checkout = document.createElement("div");
    checkout.id = "skCheckout";
    checkout.className = "form-card sk-checkout";
    checkout.innerHTML = `
      <h2>Cash on Delivery Checkout</h2>
      <p>Cash on Delivery only. A fixed ₹40 COD charge is added to every order. Online payment is currently unavailable.</p>
      <div id="skSavedDeliverySummary" hidden style="border:1px solid #d8dfd2;padding:14px;border-radius:10px;margin:16px 0;background:#f7faf5">
        <strong>Delivery details saved to your account</strong>
        <p id="skSavedDeliveryText" class="small muted" style="margin:8px 0"></p>
        <a href="my-account.html" class="small">Edit details in My Account</a>
      </div>
      <form id="skCustomerForm">
        <label id="checkoutNameField">Full Name<input id="customerName" type="text" required maxlength="100" autocomplete="name" placeholder="Your full name"></label>
        <label id="checkoutMobileField">Mobile Number<input id="customerMobile" type="tel" required pattern="[0-9]{10}" maxlength="10" inputmode="numeric" autocomplete="tel" placeholder="10-digit mobile number"></label>
        <label id="checkoutEmailField">Email Address<input id="customerEmail" type="email" required maxlength="254" autocomplete="email" placeholder="you@example.com"></label>
        <div class="wallet-checkout-box" style="border:1px solid #d8dfd2;padding:16px;border-radius:10px;margin:18px 0">
          <h3 style="margin:0 0 6px;color:#173f2c;display:flex;align-items:center;gap:9px"><svg aria-hidden="true" viewBox="0 0 48 40" width="38" height="32" fill="none" xmlns="http://www.w3.org/2000/svg" style="flex:none;stroke:#17432f;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round"><path d="M8 10V7.5C8 5.6 9.6 4 11.5 4H39c2.2 0 4 1.8 4 4v24c0 2.2-1.8 4-4 4H10c-3.3 0-6-2.7-6-6V12c0-2.2 1.8-4 4-4h31"/><path d="M32 17h11v12H32a6 6 0 0 1 0-12Z"/><path d="M35 23h.1"/></svg> Suraj Wallet</h3>
          <p class="small muted" style="margin:0 0 10px">Available wallet amount: <strong id="skWalletAvailableAmount">₹0</strong></p>
          <div id="skWalletOtpControls">
            <button type="button" class="btn btn-ghost" id="skWalletSendOtp">Send email verification code</button>
            <label class="small" style="margin-top:10px">6-digit verification code<input id="skWalletOtp" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="Enter OTP"></label>
            <button type="button" class="btn btn-ghost" id="skWalletVerifyOtp">Verify email</button>
          </div>
          <p id="skWalletAuthMessage" class="small muted" role="status" aria-live="polite"></p>
          <label class="small" style="display:flex;align-items:center;gap:9px;margin-top:10px">
            <input type="checkbox" id="skWalletUseToggle" style="width:18px;height:18px;margin:0">
            Use one available wallet coupon on this order
          </label>
          <a href="redeem-coupon.html" class="small" style="display:inline-block;margin-top:10px">Claim rewards</a>
          <p id="skWalletCouponMessage" class="small muted" role="status" aria-live="polite"></p>
        </div>
        <label id="checkoutAddressField">Delivery Address<textarea id="customerAddress" required rows="3" maxlength="500" autocomplete="street-address" placeholder="House, street, area, city and state"></textarea></label>
        <label id="checkoutPinField">PIN Code<input id="customerPin" type="text" required pattern="[0-9]{6}" maxlength="6" inputmode="numeric" autocomplete="postal-code" placeholder="6-digit PIN code"></label>
        <label class="small" id="checkoutSaveDetailsField"><input id="saveCustomerDetails" type="checkbox"> Save my details on this device for my next order</label>
        <button type="submit" class="btn btn-primary full" id="skPlaceOrder">Place Order</button>
        <p class="small muted">Payment method: Cash on Delivery. Please pay the order amount in cash when it is delivered.</p>
      </form>
      <div id="skOrderSuccess" hidden role="status"></div>
      <p id="skCheckoutMessage" class="small muted" role="status" aria-live="polite"></p>
    `;
    cartItems.insertAdjacentElement("afterend", checkout);
    const cfg = window.SURAJ_SUPABASE_CONFIG;
    const message = checkout.querySelector("#skCheckoutMessage");
    const form = checkout.querySelector("#skCustomerForm");
    const success = checkout.querySelector("#skOrderSuccess");
    const savedKey = "surajKiranCustomerDetails";
    try {
      const saved = JSON.parse(localStorage.getItem(savedKey) || "null");
      if (saved && typeof saved === "object") {
        checkout.querySelector("#customerName").value = saved.name || "";
        checkout.querySelector("#customerMobile").value = saved.mobile || "";
        checkout.querySelector("#customerEmail").value = saved.email || "";
        checkout.querySelector("#customerAddress").value = saved.address || "";
        checkout.querySelector("#customerPin").value = saved.pin || "";
      }
    } catch (_) {}

    if (!cfg?.url || !cfg?.publishableKey || !window.supabase?.createClient) {
      message.textContent = "Checkout is temporarily unavailable. Please contact us on WhatsApp.";
      checkout.querySelector("#skPlaceOrder").disabled = true;
      return;
    }
    const db = window.SURAJ_DB || (window.SURAJ_DB = window.supabase.createClient(cfg.url, cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}}));
    // Fill checkout from the verified account profile; guest checkout remains available.
    async function fillSavedAccountDetails(){
      const {data,error}=await db.auth.getSession();
      const user=data?.session?.user;
      if(error||!user?.email)return;
      const emailInput=checkout.querySelector("#customerEmail");
      if(emailInput){emailInput.value=user.email;emailInput.readOnly=true;}
      const {data:profile,error:profileError}=await db.from("customer_profiles")
        .select("customer_name,phone,full_address,postal_code")
        .eq("id",user.id).maybeSingle();
      if(profileError){console.warn("Saved account details could not be loaded.",profileError);return;}
      if(profile){
        checkout.querySelector("#customerName").value=profile.customer_name||"";
        checkout.querySelector("#customerMobile").value=profile.phone||"";
        checkout.querySelector("#customerAddress").value=profile.full_address||"";
        checkout.querySelector("#customerPin").value=profile.postal_code||"";
        const saveToggle=checkout.querySelector("#saveCustomerDetails");if(saveToggle)saveToggle.checked=true;
        ["checkoutNameField","checkoutMobileField","checkoutEmailField","checkoutAddressField","checkoutPinField","checkoutSaveDetailsField"].forEach(id=>{const field=checkout.querySelector("#"+id);if(field){field.hidden=true;field.style.setProperty("display","none","important");}});
        const deliverySummary=checkout.querySelector("#skSavedDeliverySummary");
        const deliveryText=checkout.querySelector("#skSavedDeliveryText");
        if(deliveryText)deliveryText.textContent=profile.customer_name+" · "+profile.phone+" · "+profile.full_address+" · "+profile.postal_code;
        if(deliverySummary)deliverySummary.hidden=false;
        message.textContent="Your saved delivery details will be used for this order.";
      } else {
        ["checkoutNameField","checkoutMobileField","checkoutEmailField","checkoutAddressField","checkoutPinField","checkoutSaveDetailsField"].forEach(id=>{const field=checkout.querySelector("#"+id);if(field){field.hidden=false;field.style.removeProperty("display");}});
        const deliverySummary=checkout.querySelector("#skSavedDeliverySummary");if(deliverySummary)deliverySummary.hidden=true;
        message.textContent="Please add your delivery details once in My Account, then return here to place your order.";
      }
    }
    void fillSavedAccountDetails();
    db.auth.onAuthStateChange((_event,session)=>{
      if(session?.user)void fillSavedAccountDetails();
      else {const emailInput=checkout.querySelector("#customerEmail");if(emailInput)emailInput.readOnly=false;}
      void syncWalletVerificationState();
      void loadAvailableWalletCoupons();
    });
    let walletCouponApplied = null;
    let walletDiscountAmount = 0;
    const walletAuthMessage = checkout.querySelector("#skWalletAuthMessage");
    const walletCouponMessage = checkout.querySelector("#skWalletCouponMessage");
    const walletOtpControls = checkout.querySelector("#skWalletOtpControls");
    const walletUseToggle = checkout.querySelector("#skWalletUseToggle");
    const walletAvailableAmount = checkout.querySelector("#skWalletAvailableAmount");
    let availableWalletCoupons = [];
    const walletEmail = () => checkout.querySelector("#customerEmail").value.trim().toLowerCase();
    async function loadAvailableWalletCoupons() {
      if(!walletAvailableAmount)return;
      const {data,error}=await db.auth.getSession();
      const user=data?.session?.user;
      if(error||!user){walletAvailableAmount.textContent="Sign in to view";walletUseToggle.disabled=true;return;}
      const {data:rows,error:couponError}=await db.from("coupon_redemptions")
        .select("id,coupon_code,reward_amount,redeemed_at")
        .eq("user_id",user.id).is("reward_claim_id",null).is("used_for_order_id",null)
        .order("redeemed_at",{ascending:true});
      if(couponError){walletAvailableAmount.textContent="Unavailable";walletUseToggle.disabled=true;walletCouponMessage.textContent="Could not load wallet amount: "+couponError.message;return;}
      availableWalletCoupons=rows||[];
      const total=availableWalletCoupons.reduce((sum,r)=>sum+Number(r.reward_amount||0),0);
      walletAvailableAmount.textContent=rupees(total);
      walletUseToggle.disabled=!availableWalletCoupons.length;
      if(!availableWalletCoupons.length){walletUseToggle.checked=false;walletCouponApplied=null;walletDiscountAmount=0;window.SURAJ_WALLET_DISCOUNT=0;walletCouponMessage.textContent="No unclaimed wallet rewards available.";renderCart();}
    }
    async function syncWalletVerificationState() {
      const {data,error}=await db.auth.getSession();
      const user=data?.session?.user;
      const alreadyVerified=!error && !!user?.email_confirmed_at && user.email?.toLowerCase()===walletEmail();
      if(walletOtpControls) walletOtpControls.hidden=alreadyVerified;
      if(walletAuthMessage){
        walletAuthMessage.textContent=alreadyVerified?"":"Verify your email to use wallet rewards.";
        walletAuthMessage.hidden=alreadyVerified;
      }
    }
    void syncWalletVerificationState();
    void loadAvailableWalletCoupons();
    const walletSessionMatchesEmail = async () => {
      const {data,error}=await db.auth.getSession();
      const user=data?.session?.user;
      return !error && user?.email?.toLowerCase()===walletEmail() && !!user?.email_confirmed_at;
    };
    checkout.querySelector("#skWalletSendOtp").addEventListener("click", async () => {
      const email=walletEmail();
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){walletAuthMessage.textContent="Enter a valid email address first.";return;}
      const b=checkout.querySelector("#skWalletSendOtp"); b.disabled=true;
      walletAuthMessage.textContent="Sending verification code…";
      const {error}=await db.auth.signInWithOtp({email,options:{shouldCreateUser:true,emailRedirectTo:"https://surajkiran.in/cart.html?wallet_checkout=1"}});
      b.disabled=false;
      walletAuthMessage.textContent=error?"Could not send the code: "+error.message:"A 6-digit code has been sent. Check your inbox and spam folder.";
    });
    checkout.querySelector("#skWalletVerifyOtp").addEventListener("click", async () => {
      const email=walletEmail(), token=checkout.querySelector("#skWalletOtp").value.trim();
      if(!email||!/^\d{6}$/.test(token)){walletAuthMessage.textContent="Enter your email and 6-digit code.";return;}
      const b=checkout.querySelector("#skWalletVerifyOtp"); b.disabled=true;
      const {data,error}=await db.auth.verifyOtp({email,token,type:"email"});
      b.disabled=false;
      if(error||!data?.user){walletAuthMessage.textContent="Verification failed: "+(error?.message||"Please try again.");return;}
      walletAuthMessage.textContent="Email verified. You can now apply your Suraj Wallet coupon.";
      void syncWalletVerificationState();
      void fillSavedAccountDetails();
    });
    walletUseToggle.addEventListener("change", async () => {
      if(!walletUseToggle.checked){
        walletCouponApplied=null;walletDiscountAmount=0;window.SURAJ_WALLET_DISCOUNT=0;
        walletCouponMessage.textContent="Wallet reward not applied. You can claim your rewards instead.";
        renderCart();return;
      }
      if(!(await walletSessionMatchesEmail())){walletUseToggle.checked=false;walletCouponMessage.textContent="Please sign in to the account holding these wallet rewards.";return;}
      if(!availableWalletCoupons.length){walletUseToggle.checked=false;walletCouponMessage.textContent="No available wallet reward.";return;}
      walletCouponMessage.textContent="Applying your available wallet balance…";
      const verified=[];
      for(const coupon of availableWalletCoupons){
        const {data,error}=await db.rpc("validate_wallet_coupon",{p_code:coupon.coupon_code});
        if(error||!data?.valid){
          walletUseToggle.checked=false;walletCouponApplied=null;walletDiscountAmount=0;window.SURAJ_WALLET_DISCOUNT=0;
          walletCouponMessage.textContent=error?.message||data?.message||"A wallet reward is unavailable.";
          renderCart();await loadAvailableWalletCoupons();return;
        }
        verified.push({code:coupon.coupon_code,amount:Number(data.amount)||0});
      }
      const walletTotal=verified.reduce((sum,c)=>sum+c.amount,0);
      const subtotal=cartSummary().total;
      if(walletTotal>subtotal){
        walletUseToggle.checked=false;walletCouponMessage.textContent="Your wallet balance is greater than this order subtotal. Add products or untick to leave rewards unused.";
        return;
      }
      walletCouponApplied=verified.map(c=>c.code).join(",");
      walletDiscountAmount=walletTotal;window.SURAJ_WALLET_DISCOUNT=walletDiscountAmount;
      walletCouponMessage.textContent="Full wallet balance applied: "+rupees(walletDiscountAmount)+".";
      renderCart();
    });

    form.addEventListener("submit", async event => {
      event.preventDefault();
      const summary = cartSummary();
      if (!summary.lines.length) { message.textContent = "Your shopping bag is empty."; return; }
      const name = checkout.querySelector("#customerName").value.trim();
      const mobile = checkout.querySelector("#customerMobile").value.trim();
      const email = checkout.querySelector("#customerEmail").value.trim().toLowerCase();
      const address = checkout.querySelector("#customerAddress").value.trim();
      const pin = checkout.querySelector("#customerPin").value.trim();
      if (name.length < 2 || !/^[0-9]{10}$/.test(mobile) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || address.length < 8 || !/^[0-9]{6}$/.test(pin)) {
        message.textContent = "Please check your name, 10-digit mobile, email, full address and 6-digit PIN code.";
        return;
      }
      const button = checkout.querySelector("#skPlaceOrder");
      button.disabled = true;
      button.textContent = "Placing order…";
      message.textContent = "Please wait while we securely save your order.";
      if(walletCouponApplied && !(await walletSessionMatchesEmail())){
        button.disabled=false; button.textContent="Place Order";
        message.textContent="Your Suraj Wallet email session does not match this order email. Please verify again.";
        return;
      }
      const items = summary.lines.map(line => ({slug:line.product.id, grams:line.grams, quantity:line.qty}));
      const {data,error} = await db.rpc("create_guest_customer_order", {
        p_customer_name:name, p_phone:mobile, p_customer_email:email,
        p_full_address:address, p_postal_code:pin, p_items:items,
        p_wallet_coupon_code:walletCouponApplied
      });
      button.disabled = false;
      button.textContent = "Place Order";
      if (error) {
        message.textContent = "We could not place your order: " + error.message;
        return;
      }
      const shouldSave = checkout.querySelector("#saveCustomerDetails").checked;
      if (shouldSave) {
        localStorage.setItem(savedKey, JSON.stringify({name,mobile,email,address,pin}));
      } else {
        localStorage.removeItem(savedKey);
      }
      // Persist verified customers' latest delivery details to their account for future devices.
      const {data:accountSession}=await db.auth.getSession();
      if(accountSession?.session?.user?.email?.toLowerCase()===email){
        const {error:profileSaveError}=await db.from("customer_profiles").upsert({
          id:accountSession.session.user.id,email,customer_name:name,phone:mobile,
          full_address:address,postal_code:pin,updated_at:new Date().toISOString()
        },{onConflict:"id"});
        if(profileSaveError)console.warn("Order placed, but account profile update failed.",profileSaveError);
      }
      const placedSubtotal = summary.originalTotal;
      const placedDiscount = summary.discountTotal;
      const placedNetSubtotal = summary.total;
      const placedCodCharge = COD_CHARGE;
      const placedWalletDiscount = Math.min(walletDiscountAmount, placedNetSubtotal);
      const placedTotal = Math.max(0, placedNetSubtotal - placedWalletDiscount) + placedCodCharge;
      localStorage.removeItem(CART_KEY);
      updateCount();
      renderCart();
      // Keep the checkout wrapper visible so the success message and Order ID can be shown after the cart is cleared.
      checkout.style.display = "";
      const subtotalElement = document.getElementById("cartSubtotal");
      const codElement = document.getElementById("codCharge");
      const totalElement = document.getElementById("cartTotal");
      if (subtotalElement) subtotalElement.textContent = rupees(placedSubtotal);
      const discountElement = document.getElementById("festivalDiscountAmount");
      const discountRow = document.getElementById("festivalDiscountRow");
      if (discountElement) discountElement.textContent = "- " + rupees(placedDiscount);
      if (discountRow) discountRow.hidden = placedDiscount <= 0;
      const discountedSubtotalElement = document.getElementById("discountedCartSubtotal");
      if (discountedSubtotalElement) discountedSubtotalElement.textContent = rupees(placedNetSubtotal);
      if (codElement) codElement.textContent = rupees(placedCodCharge);
      if (totalElement) totalElement.textContent = rupees(placedTotal);
      const walletDiscountRow=document.getElementById("walletDiscountRow");
      const walletDiscountElement=document.getElementById("walletDiscountAmount");
      if(walletDiscountElement) walletDiscountElement.textContent="- "+rupees(placedWalletDiscount);
      if(walletDiscountRow) walletDiscountRow.hidden=placedWalletDiscount<=0;
      const cartItemsElement = document.getElementById("cartItems");
      const summaryElement = document.querySelector(".summary");
      if (cartItemsElement) cartItemsElement.hidden = true;
      if (summaryElement) summaryElement.hidden = false;
      form.hidden = true;
      success.hidden = false;
      let emailNotice = "A tracking link is being sent to " + escapeHtml(email) + ".";
      const emailResult = await db.functions.invoke("order-notifications", { body: { action: "confirmation", order_id: data, email } });
      if (emailResult.error || emailResult.data?.error) emailNotice = "Your order is safely saved. We could not send the email just now; please keep your Order ID and contact us if needed.";
      const trackingHref = emailResult.data?.my_orders_url || "my-orders.html";
      success.innerHTML =
        "<h3>Thank you! Your order has been received.</h3>" +
        "<p>Your Order ID: <strong>" + escapeHtml(data) + "</strong></p>" +
        "<p>Keep this Order ID for your records. To view or manage this order later, use Ask Suraj and verify this email address.</p>" +
        "<a class='btn btn-primary' href='" + escapeHtml(trackingHref) + "'>Track your order</a> " +
        "<a class='btn btn-ghost' href='products.html'>Continue Shopping</a>";
      // Show the active festival greeting on the order confirmation only.
      // This is deliberately independent of discount settings and fails silently.
      try {
        const {data:greetingRows,error:greetingError}=await db.rpc("get_active_festival_greeting");
        const activeGreeting=Array.isArray(greetingRows)?greetingRows[0]:null;
        if(!greetingError&&activeGreeting?.greeting_message){
          const greeting=document.createElement("p");
          greeting.className="festival-order-greeting";
          greeting.textContent=activeGreeting.greeting_message;
          success.insertBefore(greeting,success.firstChild);
        }
      } catch(greetingError) {
        console.warn("Festival greeting is unavailable; order confirmation remains complete.",greetingError);
      }
      message.textContent = "";
    });
  }
  checkout.style.display = hasItems ? "" : "none";
}

/* CLICK HANDLERS */

document.addEventListener("click", function (event) {
  const arrow = event.target.closest("[data-gallery-direction]");

  if (arrow) {
    event.preventDefault();
    event.stopPropagation();

    moveGallery(arrow, Number(arrow.dataset.galleryDirection));
    return;
  }

  const dot = event.target.closest("[data-gallery-index]");

  if (dot) {
    event.preventDefault();
    event.stopPropagation();

    goToGalleryImage(dot, dot.dataset.galleryIndex);
    return;
  }

  const quickAdd = event.target.closest("[data-quick-add]");

  if (quickAdd) {
    event.preventDefault();
    event.stopPropagation();

    const product = getProduct(quickAdd.dataset.quickAdd);

    if (product) {
      add(product.id, defaultGrams(product), 1);
    }

    return;
  }

  const detailAdd = event.target.closest("[data-detail-add]");

  if (detailAdd) {
    const product = getProduct(detailAdd.dataset.detailAdd);
    if (!product) return;

    const pack = document.getElementById("detailPack");
    const quantity = document.getElementById("detailQuantity");

    const grams = pack
      ? Number(pack.value)
      : defaultGrams(product);

    const qty = quantity
      ? Math.max(1, Math.floor(Number(quantity.value) || 1))
      : 1;

    add(product.id, grams, qty);
    return;
  }

  const plus = event.target.closest("[data-cart-plus]");

  if (plus) {
    changeCartQuantity(Number(plus.dataset.cartPlus), 1);
    return;
  }

  const minus = event.target.closest("[data-cart-minus]");

  if (minus) {
    changeCartQuantity(Number(minus.dataset.cartMinus), -1);
    return;
  }

  const remove = event.target.closest("[data-cart-remove]");

  if (remove) {
    removeCartItem(Number(remove.dataset.cartRemove));
    return;
  }

  /* CLICK ANYWHERE ON PRODUCT CARD OR IMAGE */

  const cardElement = event.target.closest(".product-card");

  if (cardElement && !event.target.closest("a, button")) {
    window.location.href = "product.html?id=" +
      encodeURIComponent(cardElement.dataset.product);
  }
});

/* IMAGE DOT UPDATES */

document.addEventListener("scroll", function (event) {
  if (event.target.matches &&
      event.target.matches("[data-slider]")) {
    updateGalleryDots(event.target);
  }
}, true);

/* MOBILE NAVIGATION */

function setupNavigation() {
  const menuButton = document.getElementById("menuBtn");
  const mainNav = document.getElementById("mainNav");

  // Customer sign-in shortcut: desktop in the action row, mobile directly below the menu button.
  let accountLink = document.querySelector(".account-nav-link");
  if (!accountLink) {
    accountLink = document.createElement("a");
    accountLink.className = "account-nav-link";
    accountLink.href = "my-account.html";
    accountLink.title = "My Account";
    accountLink.textContent = "Login";
    const actions = document.querySelector(".nav-actions");
    if (actions) actions.insertBefore(accountLink, actions.firstChild);
  }
  let mobileAccountLink = document.querySelector(".mobile-account-nav-link");
  if (!mobileAccountLink && menuButton) {
    mobileAccountLink = document.createElement("a");
    mobileAccountLink.className = "mobile-account-nav-link";
    mobileAccountLink.href = "my-account.html";
    mobileAccountLink.textContent = "Login";
    menuButton.insertAdjacentElement("afterend", mobileAccountLink);
  }
  const cfg = window.SURAJ_SUPABASE_CONFIG;
  const db = cfg?.url && cfg?.publishableKey && window.supabase?.createClient
    ? (window.SURAJ_DB || (window.SURAJ_DB = window.supabase.createClient(cfg.url, cfg.publishableKey, {auth:{persistSession:true,autoRefreshToken:true}})))
    : null;
  async function refreshCustomerGreeting(user) {
    const links = [accountLink, mobileAccountLink].filter(Boolean);
    if (!user) { links.forEach(link => { link.textContent = "Login"; link.href = "my-account.html"; }); return; }
    let firstName = user.email?.split("@")[0] || "there";
    try {
      const {data} = await db.from("customer_profiles").select("customer_name").eq("id", user.id).maybeSingle();
      if (data?.customer_name) firstName = data.customer_name.trim().split(/\s+/)[0] || firstName;
    } catch (_) {}
    links.forEach(link => { link.textContent = "Hi " + firstName; link.href = "my-account.html"; });
  }
  if (db && !window.SURAJ_HEADER_AUTH_BOUND) {
    window.SURAJ_HEADER_AUTH_BOUND = true;
    db.auth.getSession().then(({data}) => refreshCustomerGreeting(data?.session?.user || null));
    db.auth.onAuthStateChange((_event, session) => refreshCustomerGreeting(session?.user || null));
  }

  // Add a consistent customer order-history link to the main navigation.
  if (mainNav && !mainNav.querySelector('[data-my-orders-link]')) {
    const ordersLink = document.createElement("a");
    ordersLink.href = "my-orders.html";
    ordersLink.textContent = "My Orders";
    ordersLink.dataset.myOrdersLink = "true";
    mainNav.appendChild(ordersLink);
  }

  if (menuButton && mainNav) {
    menuButton.addEventListener("click", function () {
      mainNav.classList.toggle("open");

      menuButton.setAttribute(
        "aria-expanded",
        mainNav.classList.contains("open") ? "true" : "false"
      );
    });
  }

  const searchButton = document.getElementById("searchBtn");

  if (searchButton) {
    searchButton.addEventListener("click", function () {
      window.location.href = "products.html";
    });
  }
}

/* INITIALISE WEBSITE */

function renderWebsiteContent() {
  renderProducts();
  renderProductDetails();
  renderCart();
  updateCount();
  observeLazyGalleryImages();
}

function initialiseWebsite() {
  // Render the built-in catalogue immediately so the page is useful while
  // remote product and promotion data are loading.
  setupNavigation();
  renderWebsiteContent();

  // Fetch catalogue and promotions together instead of waiting for two
  // sequential network round-trips before showing the page.
  Promise.all([loadProductsFromSupabase(), loadFestivalDiscounts()])
    .then(renderWebsiteContent)
    .catch(error => console.warn("Website data refresh failed; keeping the built-in catalogue.", error));
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialiseWebsite);
} else {
  initialiseWebsite();
}

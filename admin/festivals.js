(() => {
 const $=id=>document.getElementById(id),cfg=window.SURAJ_SUPABASE_CONFIG,login=$("loginPanel"),app=$("festivalApp"),msg=$("loginMessage"),loginBtn=$("loginButton");
 if(!cfg?.url||!cfg?.publishableKey||!window.supabase?.createClient){msg.textContent="Supabase connection is not configured.";loginBtn.disabled=true;return;}
 const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
 const expiryKey="suraj-admin-session-expiry:"+cfg.url,esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const festivals=[
 ["new-year","Gregorian New Year","🎉","Happy New Year from Suraj Kiran Tea!","generic-confetti"],
 ["lohri","Lohri","🔥","Warm wishes on Lohri!","generic-confetti"],
 ["makar-sankranti","Makar Sankranti","🪁","Happy Makar Sankranti!","generic-confetti"],
 ["pongal","Pongal","🌾"," இனிய பொங்கல் நல்வாழ்த்துகள்! Happy Pongal!","generic-confetti"],
 ["magh-bihu","Magh Bihu / Bhogali Bihu","🔥","Happy Magh Bihu!","generic-confetti"],
 ["republic-day","Republic Day","🇮🇳","Happy Republic Day!","generic-confetti"],
 ["vasant-panchami","Vasant Panchami / Saraswati Puja","📚","Warm wishes on Saraswati Puja!","generic-confetti"],
 ["maha-shivratri","Maha Shivratri","🔱","May Lord Shiva bless you on Maha Shivratri!","generic-confetti"],
 ["holi","Holi","🎨","Wishing you a colourful and joyful Holi!","holi-colour-splash"],
 ["hindu-new-year","Hindu New Year","🪔","Wishing you a happy and prosperous Hindu New Year!","generic-confetti"],
 ["gudi-padwa","Gudi Padwa","🚩","Happy Gudi Padwa and a prosperous year ahead!","generic-confetti"],
 ["ugadi","Ugadi","🌿","Ugadi Subhakankshalu! Happy Ugadi!","generic-confetti"],
 ["chaitra-navratri","Chaitra Navratri","🌺","Warm wishes for Chaitra Navratri!","navratri-lights"],
 ["ram-navami","Ram Navami","🏹","Happy Ram Navami!","generic-confetti"],
 ["mahavir-jayanti","Mahavir Jayanti","🙏","May Lord Mahavir's teachings inspire peace and compassion. Happy Mahavir Jayanti!","generic-confetti"],
 ["baisakhi","Baisakhi","🌾","Happy Baisakhi!","generic-confetti"],
 ["vaisakhi","Vaisakhi","🌾","Warm wishes on Vaisakhi!","generic-confetti"],
 ["vishu","Vishu","🌼","Happy Vishu!","generic-confetti"],
 ["tamil-new-year","Puthandu / Tamil New Year","🌞","Iniya Puthandu Nalvazhthukkal! Happy Tamil New Year!","generic-confetti"],
 ["pohela-boishakh","Pohela Boishakh / Bengali New Year","🎊","Shubho Noboborsho!","generic-confetti"],
 ["bohag-bihu","Bohag Bihu / Rongali Bihu","🪘","Rongali Bihu greetings!","generic-confetti"],
 ["pana-sankranti","Pana Sankranti / Odia New Year","🌿","Happy Maha Bishuba Sankranti!","generic-confetti"],
 ["may-day","May Day / Labour Day","⚒️","Warm wishes on Labour Day!","generic-confetti"],
 ["buddha-purnima","Buddha Purnima","☸️","Peace and wisdom on Buddha Purnima!","generic-confetti"],
 ["mothers-day","Mother’s Day","💐","Happy Mother’s Day!","generic-confetti"],
 ["eid-al-adha","Eid al-Adha / Bakrid","🌙","Eid al-Adha Mubarak!","eid-moon-stars"],
 ["rath-yatra","Jagannath Rath Yatra","🛕","Jai Jagannath! শুভ রথযাত্রা!","generic-confetti"],
 ["guru-purnima","Guru Purnima","🙏","Warm wishes on Guru Purnima!","generic-confetti"],
 ["independence-day","Independence Day","🇮🇳","Happy Independence Day!","generic-confetti"],
 ["raksha-bandhan","Raksha Bandhan","🎀","Happy Raksha Bandhan!","generic-confetti"],
 ["janmashtami","Krishna Janmashtami","🦚","Wishing you a blessed Krishna Janmashtami!","janmashtami-peacock"],
 ["parsi-new-year","Parsi New Year / Navroz","🌱","Navroz Mubarak!","generic-confetti"],
 ["ganesh-chaturthi","Ganesh Chaturthi","🙏","Ganpati Bappa Morya! Happy Ganesh Chaturthi!","generic-confetti"],
 ["onam","Onam","🌼","Onam Ashamsakal!","generic-confetti"],
 ["hartalika-teej","Hartalika Teej","🌺","Warm wishes on Hartalika Teej!","generic-confetti"],
 ["vishwakarma-puja","Vishwakarma Puja","🛠️"," शुभ विश्वकर्मा पूजा!","generic-confetti"],
 ["navratri","Sharad Navratri","🌺","Warm wishes for Navratri!","navratri-lights"],
 ["durga-puja","Durga Puja","🪷","শুভ দুর্গাপূজা! Shubho Durga Puja!","navratri-lights"],
 ["dussehra","Dussehra / Vijayadashami","🏹","Wishing you happiness this Dussehra!","generic-confetti"],
 ["karwa-chauth","Karwa Chauth","🌙","Warm wishes on Karwa Chauth!","generic-confetti"],
 ["dhanteras","Dhanteras","🪙","Wishing you health, prosperity and happiness this Dhanteras!","diwali-fireworks"],
 ["diwali","Diwali / Deepavali","🪔","Happy Diwali from Suraj Kiran Tea!","diwali-fireworks"],
 ["govardhan-puja","Govardhan Puja","🐄","Warm wishes on Govardhan Puja!","generic-confetti"],
 ["bhai-dooj","Bhai Dooj","🎁","Happy Bhai Dooj!","generic-confetti"],
 ["chhath-puja","Chhath Puja","☀️","Chhath Puja ki hardik shubhkamnayein!","generic-confetti"],
 ["guru-nanak-jayanti","Guru Nanak Jayanti / Gurpurab","☬","Satnam Waheguru. Happy Gurpurab!","generic-confetti"],
 ["karthigai-deepam","Karthigai Deepam","🪔","Happy Karthigai Deepam!","diwali-fireworks"],
 ["christmas","Christmas","🎄","Merry Christmas from Suraj Kiran Tea!","christmas-snow"],
 ["new-years-eve","New Year’s Eve","🥂","Wishing you a wonderful year ahead!","generic-confetti"],
 ["eid-ul-fitr","Eid al-Fitr","🌙","Eid Mubarak from Suraj Kiran Tea!","eid-moon-stars"],
 ["ramadan","Ramadan","🌙","Ramadan Mubarak!","eid-moon-stars"],
 ["muharram","Muharram / Islamic New Year","🌙","Wishing you a peaceful and blessed Islamic New Year.","eid-moon-stars"],
 ["easter","Easter","🐣","Happy Easter!","generic-confetti"],
 ["good-friday","Good Friday","✝️","Wishing you peace on Good Friday.","none"],
 ["all-souls-day","All Souls’ Day","🕯️","Remembering loved ones with peace and love.","none"],
 ["friendship-day","Friendship Day","🤝","Happy Friendship Day!","generic-confetti"],
 ["childrens-day","Children’s Day","🎈","Happy Children’s Day!","generic-confetti"],
 ["teachers-day","Teachers’ Day","🍎","Happy Teachers’ Day!","generic-confetti"],
 ["womens-day","International Women’s Day","🌷","Happy Women’s Day!","generic-confetti"],
 ["yoga-day","International Yoga Day","🧘","Happy International Yoga Day!","generic-confetti"],
 ["environment-day","World Environment Day","🌳","Let’s celebrate and protect our planet.","generic-confetti"],
 ["black-friday","Black Friday","🛍️","Enjoy our Black Friday offers!","none"],
 ["cyber-monday","Cyber Monday","💻","Discover our Cyber Monday offers!","none"],
 ["valentines-day","Valentine’s Day","❤️","Share a little warmth this Valentine’s Day!","generic-confetti"],
 ["fathers-day","Father’s Day","👔","Happy Father’s Day!","generic-confetti"]
 ];
 const animationChoices=[["none","No animation"],["diwali-fireworks","Diwali fireworks"],["holi-colour-splash","Holi quick colour splash"],["christmas-snow","Christmas gentle snow"],["janmashtami-peacock","Janmashtami peacock feathers"],["eid-moon-stars","Eid moon and stars"],["navratri-lights","Navratri festive lights"],["generic-confetti","Light celebration confetti"]];
 let products=[],campaigns=[],selected=festivals[0][0],current=null;
 function signedOut(t=""){login.hidden=false;app.hidden=true;msg.textContent=t;}
 function setStatus(t,error=false){$("saveStatus").textContent=t;$("saveStatus").style.color=error?"#984b3b":"#23613e";}
 function indiaDateInput(value){if(!value)return "";const d=new Date(value);if(!Number.isFinite(d.getTime()))return "";const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(d);const part=t=>parts.find(p=>p.type===t)?.value||"";return part("year")+"-"+part("month")+"-"+part("day");}
 function indiaDateLabel(value){if(!value)return "";const d=new Date(value+"T12:00:00+05:30");return new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",day:"2-digit",month:"short",year:"numeric"}).format(d);}
 function updateCampaignDateStatus(){const enabled=$("campaignEnabled").checked,start=$("startDate").value,end=$("endDate").value,now=Date.now(),startMs=start?Date.parse(start+"T00:00:00+05:30"):null,endMs=end?Date.parse(end+"T23:59:59.999+05:30"):null;let message;if(!enabled)message="Campaign is OFF — manually disabled.";else if(startMs!==null&&now<startMs)message="Scheduled — starts "+indiaDateLabel(start)+" (IST).";else if(endMs!==null&&now>endMs)message="Expired — automatically inactive since "+indiaDateLabel(end)+" (IST).";else if(!$("discountsEnabled").checked)message="Campaign is active, but product discounts are manually OFF.";else message="Active — campaign and product discounts are within the selected IST date range.";const el=$("campaignDateStatus");if(el)el.textContent=message;}
 function renderFestivalList(){const q=($("festivalSearch")?.value||"").trim().toLocaleLowerCase();const filtered=festivals.filter(f=>(f[1]+" "+f[0]).toLocaleLowerCase().includes(q));$("festivalList").innerHTML=filtered.length?filtered.map(f=>'<button type="button" class="festival-choice" data-key="'+f[0]+'" aria-pressed="'+(f[0]===selected)+'">'+f[2]+" "+f[1]+"</button>").join(""):'<p class="festival-empty">No festivals found. Try another name.</p>';$("festivalList").querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>selectFestival(b.dataset.key)));}
 function renderAnimationOptions(value){$("animationOptions").innerHTML='<div><label for="animationType">Animation style</label><select id="animationType">'+animationChoices.map(a=>'<option value="'+a[0]+'" '+(a[0]===value?"selected":"")+'>'+a[1]+"</option>").join("")+"</select></div><div><p class=\"stock-help\">Style is stored for future use. Playback is not connected.</p></div>";}
 function renderDiscounts(rules=[]){const byKey=new Map((rules||[]).map(r=>[String(r.product_id)+"|"+String(r.pack_grams),Number(r.discount_percent)||0]));const rows=[];for(const p of products){let sizes=Array.isArray(p.sizes)?p.sizes.map(Number).filter(n=>Number.isInteger(n)&&n>0):[];if(!sizes.length&&Number(p.grams)>0)sizes=[Number(p.grams)];if(!sizes.length&&Number(p.weight_grams)>0)sizes=[Number(p.weight_grams)];sizes=[...new Set(sizes)];for(const grams of sizes){const k=String(p.id)+"|"+String(grams),v=byKey.has(k)?byKey.get(k):5;rows.push('<tr><td>'+esc(p.name)+'</td><td>'+grams+'g</td><td><input type="number" min="0" max="100" step="0.5" data-product="'+esc(p.id)+'" data-grams="'+grams+'" value="'+v+'" aria-label="'+esc(p.name)+' '+grams+'g discount percentage"></td></tr>');}}$("discountRows").innerHTML=rows.length?rows.join(""):'<tr><td colspan="3">No pack sizes found for products. Add pack sizes in New Product first.</td></tr>';}
 function selectFestival(key){selected=key;current=campaigns.find(c=>c.festival_key===key)||null;const f=festivals.find(x=>x[0]===key);$("selectedFestivalTitle").textContent=f[2]+" "+f[1];$("campaignEnabled").checked=!!current?.is_enabled;$("discountsEnabled").checked=!!current?.discount_enabled;$("startDate").value=indiaDateInput(current?.starts_at);$("endDate").value=indiaDateInput(current?.ends_at);$("greeting").value=current?.greeting_message??f[3];$("animationsEnabled").checked=!!current?.animation_enabled;renderAnimationOptions(current?.animation_type||"none");renderDiscounts(current?.discount_rules||[]);renderFestivalList();updateCampaignDateStatus();setStatus(current?"Saved settings loaded.":"New festival configuration — not saved yet.");}
 async function load(){ $("pageStatus").textContent="Loading products and saved campaigns…";renderFestivalList();selectFestival(selected);const [p,c]=await Promise.all([db.from("products").select("id,name,sizes,grams,weight_grams,is_active").order("name"),db.from("festival_campaigns").select("*").order("festival_name")]);if(p.error){$("discountRows").innerHTML='<tr><td colspan="3">Could not load products: '+esc(p.error.message)+'</td></tr>';}else{products=p.data||[];}if(c.error){campaigns=[];$("pageStatus").textContent="Festival list is ready, but saved settings could not load: "+c.error.message;}else{campaigns=c.data||[];$("pageStatus").textContent=festivals.length+" festival options · "+campaigns.length+" saved campaign settings.";}selectFestival(selected);}
 async function verify(session){if(!session?.user){signedOut();return;}let exp=0;try{exp=Number(localStorage.getItem(expiryKey))||0;}catch(_){}if(!exp||Date.now()>=exp){await db.auth.signOut({scope:"local"});signedOut("Your admin session expired. Please sign in again.");return;}const {data,error}=await db.rpc("is_admin");if(error||data!==true){await db.auth.signOut({scope:"local"});signedOut("This account is not authorised.");return;}login.hidden=true;app.hidden=false;$("signedInAs").textContent="Signed in as "+session.user.email+" · Secure admin session";try{await load();}catch(e){$("pageStatus").textContent="Festival settings need the database migration first: "+e.message;}}
 $("festivalSearch").addEventListener("input",renderFestivalList);["campaignEnabled","discountsEnabled","startDate","endDate"].forEach(id=>$(id).addEventListener("change",updateCampaignDateStatus));
 $("loginForm").addEventListener("submit",async e=>{e.preventDefault();loginBtn.disabled=true;const {data,error}=await db.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});if(error)signedOut("Sign-in failed. Check your details.");else{try{localStorage.setItem(expiryKey,String(Date.now()+12*60*60*1000));}catch(_){}await verify(data.session);}loginBtn.disabled=false;});
 $("saveFestival").addEventListener("click",async()=>{const rules=[];for(const input of $("discountRows").querySelectorAll("input[data-product]")){const v=Number(input.value);if(!Number.isFinite(v)||v<0||v>100){setStatus("Discount must be between 0 and 100%.",true);return;}if(v>0)rules.push({product_id:input.dataset.product,pack_grams:Number(input.dataset.grams),discount_percent:v});}const start=$("startDate").value,end=$("endDate").value;if(start&&end&&end<start){setStatus("End date must be on or after start date.",true);return;}const f=festivals.find(x=>x[0]===selected),payload={festival_key:selected,festival_name:f[1],starts_at:start?new Date(start+"T00:00:00+05:30").toISOString():null,ends_at:end?new Date(end+"T23:59:59.999+05:30").toISOString():null,is_enabled:$("campaignEnabled").checked,greeting_message:$("greeting").value.trim()||f[3],discount_enabled:$("discountsEnabled").checked,discount_rules:rules,animation_type:$("animationType").value,animation_enabled:$("animationsEnabled").checked};$("saveFestival").disabled=true;setStatus("Saving festival settings…");const {data,error}=await db.from("festival_campaigns").upsert(payload,{onConflict:"festival_key"}).select("*").single();$("saveFestival").disabled=false;if(error){setStatus("Not saved: "+error.message,true);return;}const i=campaigns.findIndex(c=>c.festival_key===selected);if(i<0)campaigns.push(data);else campaigns[i]=data;current=data;updateCampaignDateStatus();setStatus("Saved. Campaign dates use India Standard Time (IST). Expiry is automatic; animations remain inactive on the customer website.");});
 $("previewGreeting").addEventListener("click",()=>{const f=festivals.find(x=>x[0]===selected);alert($("greeting").value.trim()||f[3]);});
 $("signOutButton").addEventListener("click",async()=>{try{localStorage.removeItem(expiryKey);}catch(_){}await db.auth.signOut({scope:"local"});signedOut();});
 db.auth.getSession().then(({data})=>{if(data.session)void verify(data.session);else signedOut();});db.auth.onAuthStateChange((_e,s)=>{if(!s)signedOut();});
})();
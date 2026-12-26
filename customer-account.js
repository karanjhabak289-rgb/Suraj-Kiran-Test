(() => {
 const cfg=window.SURAJ_SUPABASE_CONFIG,byId=id=>document.getElementById(id);
 const auth=byId("accountAuth"),profile=byId("accountProfile"),msg=byId("accountAuthMessage"),profileMsg=byId("accountProfileMessage");
 if(!cfg?.url||!cfg?.publishableKey||!window.supabase?.createClient){msg.textContent="Account service is temporarily unavailable.";return;}
 const db=window.SURAJ_DB||(window.SURAJ_DB=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}}));
 const clean=v=>String(v??"").trim();
 async function showProfile(user){
  auth.hidden=true;profile.hidden=false;byId("accountSignedIn").textContent="Signed in as "+user.email;byId("profileEmail").value=user.email||"";
  profileMsg.textContent="Loading your saved details…";
  const {data,error}=await db.from("customer_profiles").select("customer_name,phone,full_address,postal_code").eq("id",user.id).maybeSingle();
  if(error){profileMsg.textContent="Could not load saved details: "+error.message;return;}
  if(data){byId("profileName").value=data.customer_name||"";byId("profilePhone").value=data.phone||"";byId("profileAddress").value=data.full_address||"";byId("profilePin").value=data.postal_code||"";profileMsg.textContent="Your saved details are ready. Update them below if needed.";}
  else profileMsg.textContent="Welcome! Add your delivery details once and save them to your account.";
 }
 byId("accountEmailForm").addEventListener("submit",async e=>{
  e.preventDefault();const email=clean(byId("accountEmail").value).toLowerCase(),btn=byId("accountSendOtp");btn.disabled=true;msg.textContent="Sending verification code…";
  const {error}=await db.auth.signInWithOtp({email,options:{shouldCreateUser:true,emailRedirectTo:"https://surajkiran.in/my-account.html"}});
  btn.disabled=false;if(error){msg.textContent="Could not send code: "+error.message;return;}
  byId("accountOtpArea").hidden=false;msg.textContent="A 6-digit code has been sent to your email. Check Inbox and Spam.";
 });
 byId("accountVerifyOtp").addEventListener("click",async()=>{
  const email=clean(byId("accountEmail").value).toLowerCase(),token=clean(byId("accountOtp").value),btn=byId("accountVerifyOtp");
  if(!/^\d{6}$/.test(token)){msg.textContent="Enter the 6-digit code.";return;}btn.disabled=true;msg.textContent="Verifying…";
  const {data,error}=await db.auth.verifyOtp({email,token,type:"email"});btn.disabled=false;
  if(error||!data?.user){msg.textContent="Verification failed: "+(error?.message||"Please try again.");return;}await showProfile(data.user);
 });
 byId("accountProfileForm").addEventListener("submit",async e=>{
  e.preventDefault();const {data:{session}}=await db.auth.getSession();if(!session?.user){profileMsg.textContent="Your session expired. Please sign in again.";return;}
  const row={id:session.user.id,email:session.user.email.toLowerCase(),customer_name:clean(byId("profileName").value),phone:clean(byId("profilePhone").value),full_address:clean(byId("profileAddress").value),postal_code:clean(byId("profilePin").value),updated_at:new Date().toISOString()};
  if(row.customer_name.length<2||!/^[0-9]{10}$/.test(row.phone)||row.full_address.length<8||!/^[0-9]{6}$/.test(row.postal_code)){profileMsg.textContent="Please check your name, 10-digit mobile, full address and 6-digit PIN.";return;}
  const btn=byId("accountSaveProfile");btn.disabled=true;profileMsg.textContent="Saving your details securely…";
  const {error}=await db.from("customer_profiles").upsert(row,{onConflict:"id"});btn.disabled=false;
  profileMsg.textContent=error?"Could not save details: "+error.message:"✓ Your delivery details are saved. Checkout will fill them automatically when you are signed in.";
 });
 byId("accountSignOut").addEventListener("click",async()=>{await db.auth.signOut();profile.hidden=true;auth.hidden=false;byId("accountEmailForm").reset();byId("accountOtpArea").hidden=true;msg.textContent="You have signed out.";});
 db.auth.getSession().then(({data,error})=>{if(!error&&data.session?.user)void showProfile(data.session.user);});
 db.auth.onAuthStateChange((_event,session)=>{if(session?.user)void showProfile(session.user);});
})();
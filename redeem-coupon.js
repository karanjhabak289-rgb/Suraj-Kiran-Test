(() => {
  const cfg = window.SURAJ_SUPABASE_CONFIG;
  const $ = id => document.getElementById(id);
  const status = message => { $("redeemStatus").textContent = message; };
  if (!cfg?.url || !cfg?.publishableKey || !window.supabase?.createClient) {
    status("Coupon redemption is temporarily unavailable. Please contact Suraj Kiran Tea.");
    return;
  }
  if (cfg.url === "https://lnnpyrwehapizzwkaeyk.supabase.co") {
    status("Preview safety lock: this branch is connected to the live production database. Coupon OTP is disabled until a separate test Supabase project is configured.");
    return;
  }
  const db = window.supabase.createClient(cfg.url, cfg.publishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
  });
  let verifiedEmail = "";
  let verifiedUserId = "";
  async function loadSavedProfile(userId) {
    const { data, error } = await db.from("coupon_profiles")
      .select("full_name,whatsapp_number,upi_id,user_type,firm_name")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) {
      status("Your saved details could not be loaded. You can enter them again.");
      return;
    }
    if (!data) return;
    $("fullName").value = data.full_name || "";
    $("phone").value = data.whatsapp_number || "";
    $("upi").value = data.upi_id || "";
    $("userType").value = data.user_type || "customer";
    $("firmName").value = data.firm_name || "";
    $("userType").dispatchEvent(new Event("change"));
  }
  async function showVerifiedForm(user) {
    verifiedEmail = user?.email || "";
    verifiedUserId = user?.id || "";
    $("email").value = verifiedEmail;
    $("email").readOnly = true;
    $("emailStep").hidden = true;
    $("couponForm").hidden = false;
    status("Email verified. Loading your saved details…");
    if (user?.id) await loadSavedProfile(user.id);
    status("Email verified. Enter your coupon code. Your saved details have been loaded if available.");
  }
  async function refreshWallet() {
    if (!verifiedUserId) { status("Please verify your email to view your wallet."); return; }
    const { data, error } = await db.from("coupon_redemptions").select("reward_amount,wallet_spent_amount").eq("user_id", verifiedUserId).is("reward_claim_id", null);
    if (error) { status("Coupon redeemed, but wallet could not be refreshed: " + error.message); return; }
    const rows = data || [];
    const total = rows.reduce((sum, row) => sum + Math.max(0, Number(row.reward_amount || 0) - Number(row.wallet_spent_amount || 0)), 0);
    $("walletAmount").textContent = "₹" + total.toLocaleString("en-IN", { maximumFractionDigits: 2 });
    $("walletCount").textContent = String(rows.filter(row => Number(row.reward_amount || 0) > Number(row.wallet_spent_amount || 0)).length);
    $("walletSection").hidden = false;
    $("claimRewards").disabled = rows.length === 0;
    $("claimStatus").textContent = rows.length ? "Your pending rewards are ready to claim." : "No pending rewards yet.";
  }
  db.auth.getSession().then(async ({ data, error }) => {
    if (!error && data?.session?.user?.id && data?.session?.user?.email) {
      await showVerifiedForm(data.session.user);
      await refreshWallet();
    }
  });
  $("claimRewards").addEventListener("click", async () => {
    const button = $("claimRewards");
    button.disabled = true;
    $("claimStatus").textContent = "Submitting your reward claim…";
    const { data, error } = await db.rpc("claim_coupon_rewards");
    if (error) {
      $("claimStatus").textContent = "Could not submit claim: " + error.message;
      await refreshWallet();
      return;
    }
    await refreshWallet();
    $("claimStatus").textContent = "Reward claim submitted. Claim ID: " + data.claim_id + ". Amount: ₹" + Number(data.amount).toLocaleString("en-IN") + ". Our team will review it.";
  });
  $("sendOtp").addEventListener("click", async () => {
    const email = $("email").value.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { status("Enter a valid email address."); return; }
    $("sendOtp").disabled = true;
    status("Sending verification code…");
    const { error } = await db.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    $("sendOtp").disabled = false;
    if (error) { status("Could not send the email code: " + error.message); return; }
    $("otpEntry").hidden = false;
    status("A verification code has been requested. Check your inbox and spam folder.");
  });
  $("verifyOtp").addEventListener("click", async () => {
    const email = $("email").value.trim().toLowerCase();
    const token = $("otp").value.trim();
    if (!/^\d{6}$/.test(token)) { status("Enter the 6-digit code from your email."); return; }
    $("verifyOtp").disabled = true;
    status("Verifying email…");
    const { data, error } = await db.auth.verifyOtp({ email, token, type: "email" });
    $("verifyOtp").disabled = false;
    if (error) { status("Email verification failed: " + error.message); return; }
    await showVerifiedForm(data.user || { email });
    await refreshWallet();
  });
  $("userType").addEventListener("change", () => {
    const needsFirm = ["retailer", "distributor"].includes($("userType").value);
    $("firmWrap").hidden = !needsFirm;
    $("firmName").required = needsFirm;
  });
  $("couponForm").addEventListener("submit", async event => {
    event.preventDefault();
    if (!verifiedEmail) { status("Verify your email first."); return; }
    const button = $("redeemButton");
    button.disabled = true;
    status("Checking coupon…");
    const { data, error } = await db.rpc("redeem_coupon", {
      p_code: $("couponCode").value.trim().toUpperCase(),
      p_full_name: $("fullName").value.trim(),
      p_whatsapp_number: $("phone").value.trim(),
      p_upi_id: $("upi").value.trim(),
      p_user_type: $("userType").value,
      p_firm_name: $("firmName").value.trim() || null
    });
    button.disabled = false;
    if (error) { status("Coupon redemption failed: " + error.message); return; }
    if (!data?.valid) {
      status(data?.reason === "used" ? "This coupon has already been redeemed." : "This coupon code is invalid. Please check it and try again.");
      return;
    }
    $("couponCode").value = "";
    status("Coupon redeemed successfully. Reward amount: ₹" + Number(data.amount).toLocaleString("en-IN") + ". Your saved details are ready for the next coupon.");
    await refreshWallet();
  });
})();

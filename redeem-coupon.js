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
  async function refreshWallet() {
    const { data, error } = await db.from("coupon_redemptions").select("reward_amount").is("reward_claim_id", null);
    if (error) { status("Coupon redeemed, but wallet could not be refreshed: " + error.message); return; }
    const rows = data || [];
    const total = rows.reduce((sum, row) => sum + Number(row.reward_amount || 0), 0);
    $("walletAmount").textContent = "₹" + total.toLocaleString("en-IN", { maximumFractionDigits: 2 });
    $("walletCount").textContent = String(rows.length);
    $("walletSection").hidden = false;
    $("claimRewards").disabled = rows.length === 0;
    $("claimStatus").textContent = rows.length ? "Your pending rewards are ready to claim." : "No pending rewards yet.";
  }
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
    verifiedEmail = data.user?.email || email;
    $("email").readOnly = true;
    $("emailStep").hidden = true;
    $("couponForm").hidden = false;
    status("Email verified. You can now redeem your coupon.");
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
    $("couponForm").reset();
    status("Coupon redeemed successfully. Reward amount: ₹" + Number(data.amount).toLocaleString("en-IN") + ". Your reward has been added to your wallet.");
    await refreshWallet();
  });
})();

# Coupon email OTP — safe setup checklist

## Current safety state

- Work is on `feature/coupon-redemption`.
- Do not merge or deploy this branch to the live website yet.
- The current repository browser config in `admin/config.js` points to the live Supabase project.
- `redeem-coupon.js` therefore contains a deliberate production-project safety lock. It will not initialize Supabase or send OTPs while that live project URL is configured.
- No database migration has been applied by this work.

## What is implemented in this branch

- `redeem-coupon.html`: customer email verification and coupon form.
- `redeem-coupon.js`: requests Supabase email OTP, verifies it, then calls the existing `redeem_coupon` RPC.
- Coupon redemption and reward-claim SQL now checks that the signed-in user's `auth.users.email_confirmed_at` is not null.
- Existing admin email/password sign-in remains separate and unchanged.

## Required before testing

1. Create or identify a separate Supabase project dedicated to testing. Do not use the live project `lnnpyrwehapizzwkaeyk`.
2. Configure the test project's Auth email provider and its own SMTP settings. Use the already verified Resend sender only if the free quota is available; do not enable paid billing or overages.
3. In the test project's Auth > Email > Templates, configure the confirmation email to display the one-time token using Supabase's `{{ .Token }}` template variable. Keep production templates unchanged. Set the OTP length to 6 if the test project's Auth settings expose that option.
4. Configure the test project's URL allow-list for the intended test URL.
5. Apply the coupon migration only to the separate test project after reviewing its RLS policies and the `public.is_admin()` dependency.
6. Replace the branch's browser configuration with the test project's URL and publishable/anon key only. Never put a service-role key, Resend API key, or SMTP password in browser code.
7. Remove/adjust the production safety lock only after confirming the configured project ref is the separate test project.
8. Test with a disposable email and a test coupon. Confirm invalid, already-redeemed, and successful coupon cases; verify reward claim and admin visibility.
9. Only after all tests pass, prepare a separate review of the changes for production. Do not merge/deploy without explicit owner approval.

## Important behavior

- Supabase `signInWithOtp` may create an Auth user when `shouldCreateUser: true` is used. Test only in the dedicated test project.
- The customer form still collects WhatsApp number as a contact field because the existing coupon schema requires it. It is not used to send OTP.
- Coupon reward claims continue through the existing admin approval/payout workflow.
- A successful SMTP settings save is not proof of successful OTP delivery; an end-to-end test in the test project is required.

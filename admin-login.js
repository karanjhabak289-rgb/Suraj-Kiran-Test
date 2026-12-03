/*
 * Suraj Kiran admin sign-in
 *
 * Before enabling:
 * 1. Set the Supabase project URL and publishable/anon key below.
 * 2. Create a private admin_users table with user_id and role.
 * 3. Enable RLS and allow an authenticated user to SELECT only their own
 *    admin_users row. Do not allow public INSERT/UPDATE/DELETE.
 * 4. Add the intended admin user's auth.uid() to admin_users from the
 *    Supabase SQL Editor. Never put a service-role key in this website.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "ADD_SUPABASE_PROJECT_URL";
const SUPABASE_ANON_KEY = "ADD_SUPABASE_PUBLISHABLE_OR_ANON_KEY";
const ADMIN_TABLE = "admin_users";

const form = document.getElementById("adminLoginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const button = document.getElementById("signInButton");
const message = document.getElementById("loginMessage");

function showMessage(text, type = "error") {
  message.textContent = text;
  message.className = "message " + type;
}

function setBusy(busy) {
  button.disabled = busy;
  button.textContent = busy ? "Signing in…" : "Sign in securely";
}

if (SUPABASE_URL.startsWith("ADD_") || SUPABASE_ANON_KEY.startsWith("ADD_")) {
  button.disabled = true;
  showMessage("Login setup is not finished yet. The Supabase project connection and administrator permissions must be configured first.");
} else {
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    setBusy(true);
    message.className = "message";
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: emailInput.value.trim(),
        password: passwordInput.value
      });
      if (error) throw error;

      const { data: admin, error: adminError } = await supabase
        .from(ADMIN_TABLE)
        .select("role")
        .eq("user_id", data.user.id)
        .maybeSingle();

      if (adminError || !admin || admin.role !== "admin") {
        await supabase.auth.signOut();
        throw new Error("This account is not authorised for administrator access.");
      }

      showMessage("Administrator verified. Opening the dashboard…", "success");
      window.location.href = "admin.html";
    } catch (error) {
      showMessage(error?.message || "Sign-in failed. Please check your details and try again.");
    } finally {
      setBusy(false);
    }
  });
}

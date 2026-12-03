(() => {
  const config = window.SURAJ_SUPABASE_CONFIG;
  const loginPanel = document.getElementById("loginPanel");
  const dashboardPanel = document.getElementById("dashboardPanel");
  const loginForm = document.getElementById("loginForm");
  const loginButton = document.getElementById("loginButton");
  const loginMessage = document.getElementById("loginMessage");
  const signedInAs = document.getElementById("signedInAs");
  const signOutButton = document.getElementById("signOutButton");
  const configured = config && config.url && !config.url.startsWith("YOUR_") &&
    config.publishableKey && !config.publishableKey.startsWith("YOUR_");

  if (!configured || !window.supabase?.createClient) {
    loginMessage.textContent = "Supabase connection is not configured yet. Admin sign-in is not active.";
    loginButton.disabled = true;
    return;
  }

  const client = window.supabase.createClient(config.url, config.publishableKey);

  function showSignedOut(message = "") {
    loginPanel.hidden = false;
    dashboardPanel.hidden = true;
    loginMessage.textContent = message;
  }

  async function verifyAdmin(session) {
    if (!session?.user) {
      showSignedOut();
      return false;
    }
    loginButton.disabled = true;
    loginMessage.textContent = "Verifying administrator access…";
    const { data, error } = await client.rpc("is_admin");
    if (error || data !== true) {
      await client.auth.signOut();
      showSignedOut("This account is not authorised for the Suraj Kiran admin panel.");
      if (error) console.error("Admin verification error:", error.message);
      loginButton.disabled = false;
      return false;
    }
    loginPanel.hidden = true;
    dashboardPanel.hidden = false;
    signedInAs.textContent = "Signed in as " + session.user.email;
    loginButton.disabled = false;
    loginMessage.textContent = "";
    return true;
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginMessage.textContent = "";
    loginButton.disabled = true;
    loginButton.textContent = "Signing in…";
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) {
      showSignedOut("Sign-in failed. Check your details and try again.");
      console.error("Admin sign-in error:", error.message);
      loginButton.disabled = false;
    } else {
      await verifyAdmin(data.session);
    }
    loginButton.textContent = "Sign in securely";
  });

  signOutButton.addEventListener("click", async () => {
    signOutButton.disabled = true;
    const { error } = await client.auth.signOut();
    if (error) console.error("Sign-out error:", error.message);
    showSignedOut();
    signOutButton.disabled = false;
  });

  client.auth.getSession().then(({ data, error }) => {
    if (error) {
      console.error("Session check error:", error.message);
      showSignedOut("Could not verify your session. Please sign in again.");
      return;
    }
    if (data?.session) void verifyAdmin(data.session);
    else showSignedOut();
  });

  client.auth.onAuthStateChange((_event, session) => {
    if (!session) showSignedOut();
  });
})();
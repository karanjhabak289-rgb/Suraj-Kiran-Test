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
  function showSession(session) {
    const signedIn = Boolean(session?.user);
    loginPanel.hidden = signedIn;
    dashboardPanel.hidden = !signedIn;
    if (signedIn) signedInAs.textContent = "Signed in as " + session.user.email;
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
      loginMessage.textContent = "Sign-in failed. Check your details and try again.";
      console.error("Admin sign-in error:", error.message);
    } else showSession(data.session);
    loginButton.disabled = false;
    loginButton.textContent = "Sign in securely";
  });

  signOutButton.addEventListener("click", async () => {
    signOutButton.disabled = true;
    const { error } = await client.auth.signOut();
    if (error) console.error("Sign-out error:", error.message);
    showSession(null);
    signOutButton.disabled = false;
  });
  client.auth.getSession().then(({ data, error }) => {
    if (error) console.error("Session check error:", error.message);
    showSession(data?.session ?? null);
  });
  client.auth.onAuthStateChange((_event, session) => showSession(session));
})();
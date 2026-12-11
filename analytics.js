(() => {
  "use strict";

  // GA4 is loaded only after a visitor explicitly accepts optional analytics.
  const MEASUREMENT_ID = "G-01V7Q29E86";
  const CONSENT_KEY = "surajKiranAnalyticsConsent";

  function loadAnalytics() {
    if (window.__surajKiranAnalyticsLoaded) return;
    window.__surajKiranAnalyticsLoaded = true;
    window.dataLayer = window.dataLayer || [];
    function gtag(){ window.dataLayer.push(arguments); }
    window.gtag = gtag;
    gtag("js", new Date());
    gtag("config", MEASUREMENT_ID, {
      send_page_view: true,
      allow_google_signals: false,
      allow_ad_personalization_signals: false
    });
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(MEASUREMENT_ID);
    document.head.appendChild(script);
  }

  function saveChoice(choice) {
    try { localStorage.setItem(CONSENT_KEY, choice); } catch (_) {}
    document.getElementById("sk-analytics-consent")?.remove();
    if (choice === "accepted") loadAnalytics();
  }

  function showConsent() {
    if (document.getElementById("sk-analytics-consent")) return;
    const panel = document.createElement("section");
    panel.id = "sk-analytics-consent";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Analytics cookie preferences");
    panel.innerHTML = `
      <div class="sk-consent-copy">
        <strong>Help us improve Suraj Kiran Tea</strong>
        <p>We use Google Analytics to understand website visits and improve the shopping experience. Optional analytics starts only if you accept. <a href="/privacy-policy.html">Privacy Policy</a>.</p>
      </div>
      <div class="sk-consent-actions">
        <button type="button" data-consent="rejected">Reject</button>
        <button type="button" data-consent="accepted">Accept analytics</button>
      </div>`;
    const style = document.createElement("style");
    style.textContent = `
      #sk-analytics-consent{position:fixed;z-index:10000;left:16px;right:16px;bottom:16px;max-width:900px;margin:0 auto;padding:18px 20px;background:#fff;color:#183b2d;border:1px solid #d8dfd9;border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,.18);display:flex;align-items:center;justify-content:space-between;gap:18px;font:14px/1.5 Inter,Arial,sans-serif}
      #sk-analytics-consent .sk-consent-copy{min-width:0}
      #sk-analytics-consent strong{display:block;font-size:15px;margin-bottom:4px}
      #sk-analytics-consent p{margin:0;color:#46534b}
      #sk-analytics-consent a{color:#245b40;text-decoration:underline}
      #sk-analytics-consent .sk-consent-actions{display:flex;gap:8px;flex-shrink:0}
      #sk-analytics-consent button{border:1px solid #254726;border-radius:6px;padding:9px 13px;background:#fff;color:#254726;font:600 13px Inter,Arial,sans-serif;cursor:pointer}
      #sk-analytics-consent button[data-consent="accepted"]{background:#254726;color:#fff}
      @media(max-width:640px){#sk-analytics-consent{align-items:stretch;flex-direction:column;bottom:8px;left:8px;right:8px;padding:15px}#sk-analytics-consent .sk-consent-actions{width:100%}#sk-analytics-consent button{flex:1}}
    `;
    document.head.appendChild(style);
    document.body.appendChild(panel);
    panel.addEventListener("click", event => {
      const button = event.target.closest("button[data-consent]");
      if (button) saveChoice(button.dataset.consent);
    });
  }

  let choice = null;
  try { choice = localStorage.getItem(CONSENT_KEY); } catch (_) {}
  if (choice === "accepted") loadAnalytics();
  else if (choice !== "rejected") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", showConsent, { once: true });
    else showConsent();
  }
})();
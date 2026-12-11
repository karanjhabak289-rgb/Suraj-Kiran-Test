import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const clean = (v: unknown, max = 254) => typeof v === "string" ? v.trim().slice(0, max) : "";
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]!));
const money = (v: unknown) => "₹" + Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const AUTO_CANCEL_MESSAGE = "Automatically cancelled because the order remained Pending for more than 5 days.";
const EVENT_KEY = "auto_cancel_after_5_days";

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST required." }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL") || "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const resendKey = Deno.env.get("RESEND_API_KEY") || "";
    const from = Deno.env.get("ORDER_EMAIL_FROM") || "Suraj Kiran Tea <info@surajkiran.in>";
    if (!url || !serviceKey) return json({ error: "Supabase service is not configured." }, 503);
    const token = (req.headers.get("x-scheduler-token") || "").trim();
    if (!token) return json({ error: "Not authorised." }, 401);

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: tokenAllowed, error: tokenError } = await admin.rpc("verify_auto_cancel_scheduler_token", { p_token: token });
    if (tokenError || tokenAllowed !== true) return json({ error: "Not authorised." }, 401);
    if (!resendKey) return json({ error: "Email delivery is not configured; no orders were cancelled." }, 503);

    const cutoff = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();
    const [pendingResult, retryResult] = await Promise.all([
      admin.from("orders")
        .select("id,customer_email,customer_name,total_amount,created_at,order_status,cancellation_message")
        .eq("order_status", "Pending")
        .lte("created_at", cutoff)
        .order("created_at", { ascending: true })
        .limit(100),
      admin.from("orders")
        .select("id,customer_email,customer_name,total_amount,created_at,order_status,cancellation_message")
        .eq("order_status", "Cancelled")
        .eq("cancellation_message", AUTO_CANCEL_MESSAGE)
        .lte("created_at", cutoff)
        .order("created_at", { ascending: true })
        .limit(100)
    ]);
    if (pendingResult.error || retryResult.error) return json({ error: "Could not load pending orders." }, 500);

    const pending = pendingResult.data || [];
    const retryCancelled = retryResult.data || [];
    const orders = [...pending, ...retryCancelled];
    const results = [];
    for (const order of orders) {
      let newlyCancelled = false;
      if (order.order_status === "Pending") {
        // Conditional update avoids overwriting an admin/customer status change.
        const { data: cancelled, error: updateError } = await admin.from("orders")
          .update({ order_status: "Cancelled", cancellation_message: AUTO_CANCEL_MESSAGE })
          .eq("id", order.id)
          .eq("order_status", "Pending")
          .lte("created_at", cutoff)
          .select("id")
          .maybeSingle();
        if (updateError) {
          results.push({ order_id: order.id, cancelled: false, reason: "update_failed" });
          console.error("Auto-cancel update failed", order.id, updateError.message);
          continue;
        }
        if (!cancelled) continue;
        newlyCancelled = true;
        // Existing orders_apply_inventory_transition trigger restores only stock actually deducted.
      }

      const recipient = clean(order.customer_email).toLowerCase();
      const at = recipient.indexOf("@");
      const validEmail = at > 0 && at === recipient.lastIndexOf("@") && recipient.indexOf(".", at) > at + 1 && !Array.from(recipient).some(ch => ch.charCodeAt(0) <= 32 || ch.charCodeAt(0) === 127);
      if (!validEmail) {
        results.push({ order_id: order.id, cancelled: true, email: "missing_or_invalid_email" });
        continue;
      }

      // Unique(order_id,event_key) is the duplicate-send guard across overlapping cron runs.
      const { error: claimError } = await admin.from("order_notification_events")
        .insert({ order_id: order.id, event_key: EVENT_KEY });
      if (claimError) {
        results.push({ order_id: order.id, cancelled: true, email: "already_claimed_or_log_failed" });
        continue;
      }

      const html = "<div style='margin:0;background:#fcf9f0;padding:28px 12px;font-family:Arial,sans-serif;color:#1c2420'><div style='max-width:600px;margin:auto;background:#fff;border:1px solid #e5e0d1;padding:28px'><p style='color:#2f6b4f;font-weight:bold;letter-spacing:2px'>SURAJ KIRAN TEA</p><h1 style='color:#123b2a'>Your order has been cancelled</h1><p>Namaste " + esc(order.customer_name) + ",</p><p>Your order remained in Pending status for more than 5 days, so it has been automatically cancelled. We are sorry for the inconvenience.</p><p><strong>Order ID:</strong> " + esc(order.id) + "<br><strong>Order total:</strong> " + money(order.total_amount) + "</p><p>If you still wish to purchase these products, please place a new order on our website.</p><p>Warm regards,<br>Suraj Kiran Tea Team</p></div></div>";
      let response: Response;
      try {
        response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { "Authorization": "Bearer " + resendKey, "Content-Type": "application/json" },
          body: JSON.stringify({ from, to: [recipient], subject: "Order automatically cancelled · Suraj Kiran Tea", html })
        });
      } catch (sendError) {
        await admin.from("order_notification_events").delete().eq("order_id", order.id).eq("event_key", EVENT_KEY);
        console.error("Auto-cancel email request failed", order.id, sendError);
        results.push({ order_id: order.id, cancelled: true, email: "failed_retry_scheduled" });
        continue;
      }
      if (!response.ok) {
        await admin.from("order_notification_events").delete().eq("order_id", order.id).eq("event_key", EVENT_KEY);
        console.error("Auto-cancel email failed", order.id, response.status, (await response.text()).slice(0, 300));
        results.push({ order_id: order.id, cancelled: true, email: "failed_retry_scheduled" });
      } else {
        results.push({ order_id: order.id, cancelled: true, email: "sent", newly_cancelled: newlyCancelled });
      }
    }
    return json({ checked: orders.length, results });
  } catch (error) {
    console.error("Auto-cancel pending orders error", error);
    return json({ error: "Auto-cancel task failed." }, 500);
  }
});

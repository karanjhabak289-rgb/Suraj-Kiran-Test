import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://karanjhabak289-rgb.github.io",
  "https://surajkiran.in",
  "https://www.surajkiran.in",
  "https://suraj-kiran-account-test-mwbi9376o-karanjhabak289-8410.vercel.app"
]);
const headers = (origin: string) => ({
  "Access-Control-Allow-Origin": allowedOrigins.has(origin) ? origin : "null",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});
const json = (body: unknown, status = 200, cors: Record<string,string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]!));
const clean = (v: unknown, max = 180) => typeof v === "string" ? v.trim().slice(0,max) : "";
const hashToken = async (token: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2,"0")).join("");
};
const newToken = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
};
const money = (v: unknown) => "₹" + Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const statusCopy: Record<string,string> = {
  Pending: "We have received your order and it is awaiting confirmation.",
  Processing: "Your order is being prepared.",
  Dispatched: "Your order has been dispatched and is on its way.",
  Delivered: "Your order has been marked as delivered. Thank you for choosing Suraj Kiran.",
  Cancelled: "Your order has been cancelled.",
  Returned: "This order has been marked as returned. Please contact our team if you need help."
};
Deno.serve(async (req) => {
  const origin = req.headers.get("origin") || "";
  const cors = headers(origin);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST" || !allowedOrigins.has(origin)) return json({ error: "This website is not allowed." }, 403, cors);
  try {
    const url = Deno.env.get("SUPABASE_URL") || "";
    const anon = Deno.env.get("SUPABASE_ANON_KEY") || "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const resendKey = Deno.env.get("RESEND_API_KEY") || "";
    const baseUrl = (Deno.env.get("ORDER_TRACKING_BASE_URL") || "https://surajkiran.in/track-order.html").replace(/\/$/,"");
    if (!url || !anon || !serviceKey) return json({ error: "Order tracking service is not configured." }, 503, cors);
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const body = await req.json();
    const action = clean(body.action, 40);

    if (action === "lookup") {
      const token = clean(body.token, 120);
      if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return json({ error: "This tracking link is invalid or expired." }, 400, cors);
      const tokenHash = await hashToken(token);
      const { data: tokenRow, error: tokenError } = await admin.from("order_tracking_tokens")
        .select("order_id,expires_at,revoked_at").eq("token_hash", tokenHash).maybeSingle();
      if (tokenError || !tokenRow || tokenRow.revoked_at || new Date(tokenRow.expires_at).getTime() < Date.now())
        return json({ error: "This tracking link is invalid or expired. Please contact Suraj Kiran for a fresh link." }, 404, cors);
      const { data: order, error: orderError } = await admin.from("orders")
        .select("id,customer_name,created_at,order_status,payment_status,payment_method,total_amount,cod_charge,courier_name,courier_tracking_number,courier_tracking_url,delivery_method,delivery_person_name,delivery_person_phone")
        .eq("id", tokenRow.order_id).maybeSingle();
      if (orderError || !order) return json({ error: "Order not found." }, 404, cors);
      const { data: items } = await admin.from("order_items").select("product_name,quantity,unit_price")
        .eq("order_id", order.id).order("created_at", { ascending: true });
      const trackingUrl = clean(order.courier_tracking_url, 500);
      const safeTrackingUrl = /^https:\/\//i.test(trackingUrl) ? trackingUrl : "";
      return json({
        order: {
          id: order.id, customer_name: order.customer_name, created_at: order.created_at,
          order_status: order.order_status, payment_status: order.payment_status,
          payment_method: order.payment_method, total_amount: order.total_amount,
          cod_charge: order.cod_charge, courier_name: order.courier_name,
          courier_tracking_number: order.courier_tracking_number,
          courier_tracking_url: safeTrackingUrl,
          delivery_method: order.delivery_method,
          delivery_person_name: order.delivery_person_name,
          delivery_person_phone: order.delivery_person_phone
        },
        items: (items || []).map((item: any) => ({
          product_name: item.product_name, quantity: item.quantity,
          line_total: Number(item.unit_price || 0) * Number(item.quantity || 0)
        }))
      }, 200, cors);
    }

    if (action !== "confirmation" && action !== "status_update" && action !== "delivery_update") return json({ error: "Unknown action." }, 400, cors);
    if (!resendKey) return json({ error: "Email delivery is not configured yet. Add the Resend API key before enabling notifications." }, 503, cors);

    if (action === "status_update" || action === "delivery_update") {
      const authHeader = req.headers.get("authorization") || "";
      if (!authHeader.startsWith("Bearer ")) return json({ error: "Admin sign-in is required." }, 401, cors);
      const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false, autoRefreshToken: false } });
      const { data: userData, error: userError } = await userClient.auth.getUser();
      if (userError || !userData.user) return json({ error: "Admin sign-in is required." }, 401, cors);
      const { data: isAdmin, error: adminError } = await userClient.rpc("is_admin");
      if (adminError || isAdmin !== true) return json({ error: "Only an authorised admin can send status updates." }, 403, cors);
    }

    const orderId = clean(body.order_id, 64);
    if (!/^[0-9a-f-]{36}$/i.test(orderId)) return json({ error: "Invalid order." }, 400, cors);
    const { data: order, error: orderError } = await admin.from("orders")
      .select("id,customer_email,customer_name,created_at,order_status,payment_status,payment_method,total_amount,cod_charge,courier_name,courier_tracking_number,courier_tracking_url,delivery_method,delivery_person_name,delivery_person_phone")
      .eq("id", orderId).maybeSingle();
    if (orderError || !order) return json({ error: "Order not found." }, 404, cors);
    if (action === "delivery_update") {
      if (order.order_status !== "Dispatched") return json({ error: "Delivery details can be updated only for dispatched orders." }, 409, cors);
      if (order.delivery_method === "self" &&
          (!clean(order.delivery_person_name, 100) || !/^[0-9]{10}$/.test(clean(order.delivery_person_phone, 10)))) {
        return json({ error: "Self-delivery name and 10-digit mobile number are required." }, 422, cors);
      }
      if (order.delivery_method === "courier" && !clean(order.courier_name, 100)) {
        return json({ error: "Courier partner name is required." }, 422, cors);
      }
      if (!order.delivery_method) return json({ error: "Choose Courier or Self Delivery before sending the email." }, 422, cors);
    }
    const email = clean(body.email, 254).toLowerCase();
    if (action === "confirmation" && (!email || email !== String(order.customer_email || "").toLowerCase()))
      return json({ error: "The email does not match this order." }, 403, cors);
    const recipient = String(order.customer_email || "").toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) return json({ error: "This order has no valid customer email." }, 400, cors);
    const deliveryFingerprint = [
      order.delivery_method, order.delivery_person_name, order.delivery_person_phone,
      order.courier_name, order.courier_tracking_number, order.courier_tracking_url
    ].map(value => clean(value, 500)).join("|");
    const eventKey = action === "confirmation"
      ? "order_confirmed"
      : action === "delivery_update"
        ? "delivery_" + await hashToken(deliveryFingerprint)
        : "status_" + String(order.order_status || "unknown").toLowerCase().replace(/[^a-z0-9]+/g,"_");
    const { data: prior } = await admin.from("order_notification_events").select("id").eq("order_id", order.id).eq("event_key", eventKey).maybeSingle();
    if (prior) return json({ sent: true, already_sent: true }, 200, cors);
    const { count } = await admin.from("order_tracking_tokens").select("id", { count: "exact", head: true })
      .eq("order_id", order.id).gte("created_at", new Date(Date.now()-60*60*1000).toISOString());
    if ((count || 0) >= 5) return json({ error: "A tracking email was sent recently. Please try again later." }, 429, cors);

    const token = newToken();
    const tokenHash = await hashToken(token);
    const { error: insertError } = await admin.from("order_tracking_tokens").insert({
      order_id: order.id, token_hash: tokenHash, expires_at: new Date(Date.now()+45*24*60*60*1000).toISOString()
    });
    if (insertError) return json({ error: "Could not create a secure tracking link." }, 500, cors);
    const trackLink = baseUrl + "?token=" + encodeURIComponent(token);
    const myOrdersUrl = origin.includes("github.io") ? origin + "/Suraj-Kiran-Test/my-orders.html" : origin + "/my-orders.html";
    const itemsResult = await admin.from("order_items").select("product_name,quantity,unit_price").eq("order_id",order.id).order("created_at",{ascending:true});
    const itemsHtml = (itemsResult.data || []).map((item: any) =>
      "<tr><td style='padding:8px 0;border-bottom:1px solid #e5e0d1'>" + esc(item.product_name) + " × " + esc(item.quantity) + "</td><td style='padding:8px 0;border-bottom:1px solid #e5e0d1;text-align:right'>" + money(Number(item.unit_price||0)*Number(item.quantity||0)) + "</td></tr>"
    ).join("");
    const isConfirmation = action === "confirmation";
    const heading = isConfirmation ? "Thank you for your order!" : action === "delivery_update" ? "Your delivery details are ready" : "Your order status has been updated";
    const status = String(order.order_status || "Pending");
    const intro = isConfirmation ? "We have received your order and will keep you updated as it moves forward." : action === "delivery_update" ? "Your delivery details have been updated. Please find your delivery contact or courier information below." : (statusCopy[status] || "Your order status has been updated.");
    const deliveryDetails = order.delivery_method === "self"
      ? "<p><strong>Delivery method:</strong> Self Delivery<br><strong>Delivery person:</strong> " + esc(order.delivery_person_name || "Our delivery team") + (order.delivery_person_phone ? "<br><strong>Contact number:</strong> <a href='tel:" + esc(order.delivery_person_phone) + "'>" + esc(order.delivery_person_phone) + "</a>" : "") + "</p>"
      : (order.delivery_method === "courier" || order.courier_name || order.courier_tracking_number)
        ? "<p><strong>Delivery method:</strong> Courier<br><strong>Courier partner:</strong> " + esc(order.courier_name || "Courier partner") + (order.courier_tracking_number ? "<br><strong>Tracking / AWB:</strong> " + esc(order.courier_tracking_number) : "") + (order.courier_tracking_url && /^https:\/\//i.test(order.courier_tracking_url) ? "<br><a href='" + esc(order.courier_tracking_url) + "'>Track with courier</a>" : "") + "</p>"
        : "";
    const html = "<div style='margin:0;background:#fcf9f0;padding:28px 12px;font-family:Arial,sans-serif;color:#1c2420'><div style='max-width:600px;margin:auto;background:#fff;border:1px solid #e5e0d1;padding:28px'><p style='color:#2f6b4f;font-weight:bold;letter-spacing:2px'>SURAJ KIRAN TEA</p><h1 style='color:#123b2a;font-size:26px'>" + heading + "</h1><p>Namaste " + esc(order.customer_name) + ",</p><p>" + intro + "</p><p><strong>Order ID:</strong> " + esc(order.id) + "<br><strong>Current status:</strong> " + esc(status) + "</p>" + deliveryDetails + "<h3>Order summary</h3><table style='width:100%;border-collapse:collapse'>" + itemsHtml + "</table><p style='text-align:right'><strong>Order total: " + money(order.total_amount) + "</strong></p><p style='margin:28px 0'><a href='" + myOrdersUrl + "' style='display:inline-block;background:#123b2a;color:#fcf9f0;text-decoration:none;padding:15px 24px;border-radius:8px;font-weight:bold'>MY ORDERS · TRACK &amp; REVIEW</a></p><p style='font-size:13px;color:#5c6b63'>This secure link expires in 45 days. It shows order progress and the delivery contact details shared for this shipment. Your delivery address and personal phone number remain private.</p><p>Warm regards,<br>Suraj Kiran Tea Team</p></div></div>";
    const subject = isConfirmation ? "Order confirmed · Suraj Kiran Tea" : action === "delivery_update" ? "Delivery details updated · Suraj Kiran Tea" : "Order " + status + " · Suraj Kiran Tea";
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Authorization": "Bearer " + resendKey, "Content-Type": "application/json" },
      body: JSON.stringify({ from: Deno.env.get("ORDER_EMAIL_FROM") || "Suraj Kiran Tea <info@surajkiran.in>", to: [recipient], subject, html })
    });
    if (!response.ok) {
      await admin.from("order_tracking_tokens").update({ revoked_at: new Date().toISOString() }).eq("token_hash",tokenHash);
      const detail = await response.text();
      console.error("Resend error", response.status, detail.slice(0,400));
      return json({ error: "Your order is saved, but the email could not be sent. Please contact our team." }, 502, cors);
    }
    const { error: logError } = await admin.from("order_notification_events").insert({ order_id: order.id, event_key: eventKey });
    if (logError) console.error("Notification log error", logError.message);
    return json({ sent: true, tracking_url: trackLink, my_orders_url: myOrdersUrl }, 200, cors);
  } catch (error) {
    console.error("Order notification error", error);
    return json({ error: "Something went wrong while preparing the order email." }, 500, cors);
  }
});

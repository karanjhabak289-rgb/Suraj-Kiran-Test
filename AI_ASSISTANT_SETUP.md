# Suraj Kiran AI Assistant — one-time activation

The website widget and Supabase Edge Function source are committed on the `website-supabase-setup` branch.

## 1. Add your OpenAI API key to Supabase (keep it secret)

1. Open the Supabase project connected to this website.
2. Go to **Edge Functions → Secrets**.
3. Add a secret named `OPENAI_API_KEY`.
4. Paste your OpenAI API key as its value and save it.

Never put the OpenAI API key in `supabase-config.js`, website JavaScript, GitHub Pages, or any public repository file. The Edge Function reads it server-side only.

## 2. Deploy the Edge Function

The function source is `supabase/functions/suraj-ai/index.ts`, and `supabase/config.toml` sets it to accept public website requests.

From a local clone of this repository, run:

```bash
supabase login
supabase link --project-ref lnnpyrwehapizzwkaeyk
supabase functions deploy suraj-ai
```

Alternatively, create/deploy the function named `suraj-ai` in the Supabase Dashboard and paste the contents of `supabase/functions/suraj-ai/index.ts`.

## 3. Test

Open the GitHub Pages test website, hard-refresh, open **Ask Suraj AI**, and ask:
- Which tea is best for traditional milk chai?
- What pack sizes and prices are available?
- How do I prepare Butterfly Pea Flower tea?

The assistant reads the live product catalogue supplied by the website. If the function is not deployed or the secret is missing, the widget directs customers to WhatsApp.

## Notes

- OpenAI API usage is billed separately by OpenAI; it is not included in a ChatGPT subscription.
- The assistant does not see private orders or payment status. It routes order issues to the Suraj Kiran WhatsApp team.
- Product facts, prices and pack sizes are grounded in the website catalogue. Do not use it to make unsupported medical or health claims.

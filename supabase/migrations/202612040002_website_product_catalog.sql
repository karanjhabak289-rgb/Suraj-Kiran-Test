-- Extend the existing products table to support the complete website catalogue.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS slug TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS category TEXT,
  ADD COLUMN IF NOT EXISTS unit TEXT,
  ADD COLUMN IF NOT EXISTS grams INTEGER,
  ADD COLUMN IF NOT EXISTS sizes JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS images JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS short_description TEXT,
  ADD COLUMN IF NOT EXISTS highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS in_stock BOOLEAN NOT NULL DEFAULT TRUE;

-- Preserve the current website catalogue exactly; inventory quantities remain unknown (0).
INSERT INTO public.products
  (name, sku, weight_grams, price, description, image_url, stock_quantity, is_active, slug,
   category, unit, grams, sizes, images, short_description, highlights, in_stock)
VALUES
('Premium Chai','SK-CTC-PREMIUM',250,540,
 'Discover the pleasure of a satisfying everyday cup with Suraj Kiran Premium Chai. Created for those who appreciate the familiar comfort of traditional Indian milk tea, this CTC tea offers a full-bodied character and an inviting tea aroma. Enjoy it as part of your morning routine, during an afternoon break, or while sharing conversations with family and friends.',
 'premium_chai_front.webp',0,TRUE,'CTC Tea',NULL,NULL,'premium-chai','[250,500,1000]'::jsonb,
 '["premium_chai_front.webp","premium_chai_back.png"]'::jsonb,
 'A rich everyday chai with satisfying aroma and character.',
 '["Full-bodied CTC tea character","Ideal for traditional milk chai","Available in 250g, 500g and 1kg packs"]'::jsonb,TRUE),
('Dhaba Chai','SK-CTC-DHABA',250,449,
 'Inspired by the welcoming spirit of India''s roadside tea stalls, Suraj Kiran Dhaba Chai brings a familiar, robust tea experience to your home. Its CTC character makes it well suited to traditional preparation with milk and sugar. Whether served with breakfast, snacks, or an evening conversation, it is designed for people who enjoy a strong, comforting cup of chai.',
 'Dhaba chai.png',0,TRUE,'CTC Tea',NULL,NULL,'dhaba-chai','[250,500,1000]'::jsonb,
 '["Dhaba chai.png","Dhaba chai 2.png"]'::jsonb,
 'A comforting, full-bodied chai inspired by classic roadside tea.',
 '["Inspired by classic Indian dhaba chai","Robust character for milk tea","Available in 250g, 500g and 1kg packs"]'::jsonb,FALSE),
('Green Tea','SK-GREEN-200G',200,340,
 'Enjoy a lighter tea moment with Suraj Kiran Green Tea. Prepared as a gentle infusion, green tea offers a refreshing alternative to traditional milk chai. Its simple, straightforward character makes it suitable for a quiet morning, an afternoon pause, or any time you prefer a cup without milk. Brew with hot water and adjust the strength to your personal preference.',
 'green tea.png',0,TRUE,'Green Tea','200g',200,'green-tea','[]'::jsonb,
 '["green tea.png"]'::jsonb,
 'A clean, refreshing tea for a lighter everyday cup.',
 '["A refreshing alternative to milk chai","Best enjoyed as a water-based infusion","Available in a 200g pack"]'::jsonb,TRUE),
('Butterfly Pea Flower','SK-BUTTERFLY-100G',100,399,
 'Bring a beautiful touch of colour to your tea ritual with Suraj Kiran Butterfly Pea Flower. Known for producing a naturally vivid blue infusion, butterfly pea flowers create an eye-catching drink with a delicate botanical character. Enjoy the infusion warm or chilled. Adding lemon can change its colour towards purple, making it an especially interesting drink to prepare and serve.',
 'Butterfly Pea Flower Tea.png',0,TRUE,'Floral Infusion','100g',100,'butterfly-pea','[]'::jsonb,
 '["Butterfly Pea Flower Tea.png"]'::jsonb,
 'A distinctive floral infusion with a naturally striking colour.',
 '["Naturally vibrant blue floral infusion","Enjoy hot or cold","Available in a 100g pack"]'::jsonb,TRUE),
('Hibiscus Flower Tea','SK-HIBISCUS-100G',100,399,
 'Suraj Kiran Hibiscus Flower Tea brings colour and a distinctive floral experience to your cup. Hibiscus is known for creating a deep reddish infusion with a pleasantly tart character. It can be enjoyed warm on a quiet day or chilled as a refreshing drink. Adjust the brewing time and sweetness to suit your taste.',
 'hibiscus flower tea.png',0,TRUE,'Floral Infusion','100g',100,'hibiscus-flower','[]'::jsonb,
 '["hibiscus flower tea.png"]'::jsonb,
 'A vibrant floral infusion with a refreshing character.',
 '["Distinctive tart and floral character","Naturally colourful infusion","Available in a 100g pack"]'::jsonb,TRUE),
('Chamomile Flower','SK-CHAMOMILE-100G',100,399,
 'Make room for a peaceful tea moment with Suraj Kiran Chamomile Flower. Chamomile is appreciated for its gentle floral aroma and delicate infusion. Enjoy it without milk to experience its naturally soft botanical character. It is a lovely choice for a quiet evening, a reading break, or whenever you want to enjoy a simple floral beverage.',
 'Chamomile flower tea.png',0,TRUE,'Floral Infusion','100g',100,'chamomile-flower','[]'::jsonb,
 '["Chamomile flower tea.png"]'::jsonb,
 'A gentle floral tea suited to calm, quiet moments.',
 '["Delicate floral aroma","A gentle, caffeine-free floral infusion","Available in a 100g pack"]'::jsonb,TRUE)
ON CONFLICT (sku) DO UPDATE SET
 name=EXCLUDED.name, weight_grams=EXCLUDED.weight_grams, price=EXCLUDED.price,
 description=EXCLUDED.description, image_url=EXCLUDED.image_url, is_active=EXCLUDED.is_active,
 slug=EXCLUDED.slug, category=EXCLUDED.category, unit=EXCLUDED.unit, grams=EXCLUDED.grams,
 sizes=EXCLUDED.sizes, images=EXCLUDED.images,
 short_description=EXCLUDED.short_description, highlights=EXCLUDED.highlights,
 in_stock=EXCLUDED.in_stock;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='products'
      AND policyname='Public can read active products'
  ) THEN
    CREATE POLICY "Public can read active products"
      ON public.products FOR SELECT TO anon, authenticated
      USING (is_active = TRUE);
  END IF;
END $$;

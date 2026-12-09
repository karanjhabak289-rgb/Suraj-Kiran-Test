alter table public.products
  add column if not exists price_basis_grams integer;

-- Preserve the existing Premium Chai convention of a per-kilogram price.
update public.products
set price_basis_grams = case
  when slug = 'premium-chai' then 1000
  else coalesce(weight_grams, grams, 1000)
end
where price_basis_grams is null;

comment on column public.products.price_basis_grams is
  'Weight in grams that the catalogue price represents when variable pack sizes are enabled. Example: 100g flower tea priced at ₹399 uses 100; Premium Chai priced at ₹540/kg uses 1000.';

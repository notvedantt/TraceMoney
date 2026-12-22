-- Existing projects only. Preserve category IDs, customizations and historical entries.
insert into public.categories (name, icon, color) values
  ('Income / Allowance','💰', '#15803D'),
  ('Rewards',           '🎁', '#A16207'),
  ('Refunds',           '↩️', '#0369A1'),
  ('Investments',       '📈', '#6D28D9')
on conflict (name) do nothing;

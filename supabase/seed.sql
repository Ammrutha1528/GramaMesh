-- GramaConnect V1.0 — Pilot Village & 16 Canonical Service Categories Seed
-- Run after 0001_schema.sql, 0002_rls.sql, and 0003_rpcs.sql

INSERT INTO public.villages (id, name, district, active)
VALUES (
  '11111111-1111-4111-8111-111111111111',
  'Peddapalli Pilot Village',
  'Peddapalli',
  true
)
ON CONFLICT (id) DO NOTHING;

-- Seed 16 categories: 9 Private + 7 Civic with stable slugs
INSERT INTO public.service_categories (village_id, slug, title, type, icon_key, active)
VALUES
  -- Private (9)
  ('11111111-1111-4111-8111-111111111111', 'electrician', 'Electrician', 'private', 'zap', true),
  ('11111111-1111-4111-8111-111111111111', 'plumber', 'Plumber', 'private', 'wrench', true),
  ('11111111-1111-4111-8111-111111111111', 'carpenter', 'Carpenter', 'private', 'hammer', true),
  ('11111111-1111-4111-8111-111111111111', 'mechanic', 'Mechanic', 'private', 'cog', true),
  ('11111111-1111-4111-8111-111111111111', 'painter', 'Painter', 'private', 'paintbrush', true),
  ('11111111-1111-4111-8111-111111111111', 'mason', 'Mason', 'private', 'brick-wall', true),
  ('11111111-1111-4111-8111-111111111111', 'home-cleaning', 'Home Cleaning', 'private', 'sparkles', true),
  ('11111111-1111-4111-8111-111111111111', 'appliance-repair', 'Appliance Repair', 'private', 'plug', true),
  ('11111111-1111-4111-8111-111111111111', 'farm-equipment', 'Farm Equipment', 'private', 'tractor', true),
  -- Civic (7)
  ('11111111-1111-4111-8111-111111111111', 'road-repair', 'Road Repair', 'civic', 'construction', true),
  ('11111111-1111-4111-8111-111111111111', 'street-lights', 'Street Lights', 'civic', 'lightbulb', true),
  ('11111111-1111-4111-8111-111111111111', 'garbage-collection', 'Garbage Collection', 'civic', 'trash-2', true),
  ('11111111-1111-4111-8111-111111111111', 'drainage', 'Drainage', 'civic', 'droplets', true),
  ('11111111-1111-4111-8111-111111111111', 'public-water', 'Public Water', 'civic', 'waves', true),
  ('11111111-1111-4111-8111-111111111111', 'tree-maintenance', 'Tree Maintenance', 'civic', 'trees', true),
  ('11111111-1111-4111-8111-111111111111', 'sanitation', 'Sanitation', 'civic', 'shield-check', true)
ON CONFLICT (village_id, slug) DO NOTHING;

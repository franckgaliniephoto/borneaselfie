-- ════════════════════════════════════════════════════════════════
-- Migration 0002 : données d'amorçage (parc réel + formules du site
-- + réglages par défaut). À exécuter APRÈS 0001_schema.sql.
-- Toutes ces valeurs restent modifiables depuis l'administration.
-- ════════════════════════════════════════════════════════════════

-- Parc réel : 3 bornes SPHERIK (ni Smile Box, ni Selfizee).
insert into public.booths (name, model, description) values
  ('Sphérik 1', 'SPHERIK', 'Borne à selfie Spherik n°1'),
  ('Sphérik 2', 'SPHERIK', 'Borne à selfie Spherik n°2'),
  ('Sphérik 3', 'SPHERIK', 'Borne à selfie Spherik n°3')
on conflict do nothing;

-- Formules relevées sur franckgphotographie.fr (juillet 2026).
insert into public.packages
  (booth_model, name, description, price_cents, print_count, weekday_only) values
  ('SPHERIK', 'Demi-journée — 150 tirages',
   'Formule demi-journée, proposée uniquement en semaine. 150 tirages 10 × 15 cm, prises de vue illimitées, GIF / boomerang / vidéo, maquette personnalisée, galerie privée en ligne.',
   20000, 150, true),
  ('SPHERIK', 'Demi-journée — 450 tirages',
   'Formule demi-journée, proposée uniquement en semaine. 450 tirages 10 × 15 cm, prises de vue illimitées, GIF / boomerang / vidéo, maquette personnalisée, galerie privée en ligne.',
   25000, 450, true),
  ('SPHERIK', 'Week-end — 150 tirages',
   'Formule week-end (retrait le vendredi, retour le lundi matin). 150 tirages 10 × 15 cm, prises de vue illimitées, GIF / boomerang / vidéo, maquette personnalisée, galerie privée en ligne.',
   33900, 150, false),
  ('SPHERIK', 'Week-end — 450 tirages',
   'Formule week-end (retrait le vendredi, retour le lundi matin). 450 tirages 10 × 15 cm, prises de vue illimitées, GIF / boomerang / vidéo, maquette personnalisée, galerie privée en ligne.',
   38900, 450, false)
on conflict do nothing;

-- Réglages par défaut (modifiables dans Administration > Réglages).
insert into public.settings (key, value) values
  ('admin_email',              '"franckgalinie.photo@gmail.com"'),
  ('company_name',             '"Franck G Photographie"'),
  ('company_address',          '"23 Avenue Germain Téqui – 81160 SAINT-JUERY"'),
  ('company_phone',            '"07.57.81.36.40"'),
  ('company_email',            '"franckgalinie.photo@gmail.com"'),
  ('signature_city',           '"Saint-Juéry"'),
  ('bank_details',             '"RIB : FR7611206200210093477582175 / BIC : AGRIFRPP812"'),
  ('security_deposit_cents',   '50000'),
  ('gallery_delay_days',       '7'),
  ('retention_months',         '6'),
  ('return_window_label',      '"9h & 12h"'),
  ('buffer_hours',             '0'),
  ('delivery_fee_cents',       '0'),
  ('deposit_percent_default',  '30'),
  ('email_from',               '"Franck G Photographie <onboarding@resend.dev>"')
on conflict (key) do nothing;

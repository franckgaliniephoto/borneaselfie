# 8 · Mise à jour : blocage de bornes + logo officiel

Cette mise à jour ajoute deux choses :

- **Blocage de bornes** : dans Administration → Calendrier, un encadré
  « 🔒 Bloquer une borne » permet de rendre une borne (ou toutes) indisponible
  sur une période — entretien, congés, usage personnel. Une borne bloquée n'est
  plus proposée à la validation, et un jour où toutes les bornes actives sont
  bloquées ou réservées s'affiche « Complet » sur le site public.
- **Logo** : le logo « La Borne à Selfie — Franck G. » remplace l'anneau bleu
  sur le site, dans l'onglet du navigateur, dans les e-mails et en tête du
  contrat PDF.

## Les 3 étapes pour l'appliquer

1. **La base de données** — Supabase → SQL Editor → New query → collez tout le
   contenu du fichier `supabase/migrations/0003_blocages.sql` → Run
   (« Success » attendu).

2. **Le site** — dans le terminal, dans le dossier du projet :

```bash
git push origin main
```

   puis attendez la coche verte dans l'onglet Actions (~2 minutes).

3. **Les e-mails et le contrat** — redéployez les fonctions (les mêmes lignes
   qu'au guide 4) :

```bash
npx supabase@latest functions deploy create-reservation-request --no-verify-jwt --use-api
npx supabase@latest functions deploy validate-reservation --use-api
npx supabase@latest functions deploy reject-reservation --use-api
npx supabase@latest functions deploy resend-email --use-api
```

C'est tout : aucun autre réglage à refaire.

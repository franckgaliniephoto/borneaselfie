# 1 · Créer la base de données (Supabase)

Durée : ~15 minutes. Aucun paiement : l'offre gratuite suffit largement.

## Créer le projet
1. Allez sur **https://supabase.com** → « Start your project » → créez un compte
   (avec votre adresse Google, c'est le plus simple).
2. « New project » :
   - **Name** : `borneaselfie`
   - **Database password** : cliquez « Generate a password » et **conservez-le**
     dans un endroit sûr (gestionnaire de mots de passe).
   - **Region** : `Central EU (Frankfurt)` (le plus proche).
3. Patientez 1 à 2 minutes le temps que le projet démarre.

## Exécuter les 2 fichiers SQL
1. Menu de gauche → **SQL Editor** → « New query ».
2. Ouvrez le fichier `supabase/migrations/0001_schema.sql` de ce dépôt, copiez
   **tout** son contenu, collez-le dans l'éditeur, cliquez **Run**.
   → Message « Success » attendu.
3. Recommencez avec `supabase/migrations/0002_seed.sql` (« Run »).
   → Cela crée vos 3 bornes Sphérik, les 4 formules du site et les réglages.

## Récupérer les 2 valeurs publiques pour le site
1. Menu → **Project Settings** (roue crantée) → **API**.
2. Notez :
   - **Project URL** (ex. `https://abcdefgh.supabase.co`)
   - **anon / public key** (longue chaîne de caractères)

Ces deux valeurs ne sont **pas** secrètes (elles sont faites pour le navigateur) ;
vous les utiliserez au guide 5. En revanche, ne partagez **jamais** la clé
`service_role` qui apparaît sur la même page.

# 4 · Déployer les fonctions serveur et enregistrer les secrets

Les 4 « fonctions serveur » (dossier `supabase/functions/`) font tout le travail
sensible : enregistrer les demandes, valider, générer le contrat PDF, envoyer
les e-mails. Elles tournent chez Supabase, jamais dans le navigateur.

## Option A — en ligne de commande (recommandée, ~10 minutes)

Sur votre ordinateur, dans le dossier du projet :

```bash
# 1. Installer l'outil Supabase (une seule fois) — nécessite Node.js
npm install -g supabase

# 2. Se connecter (ouvre le navigateur)
supabase login

# 3. Relier le dossier au projet (l'identifiant "Project Ref" est dans
#    Project Settings > General ; le mot de passe est celui du guide 1)
supabase link --project-ref VOTRE_PROJECT_REF

# 4. Enregistrer la clé Resend (guide 3) comme secret serveur
supabase secrets set RESEND_API_KEY=re_votre_cle

# 5. Déployer les 4 fonctions
supabase functions deploy create-reservation-request --no-verify-jwt
supabase functions deploy validate-reservation
supabase functions deploy reject-reservation
supabase functions deploy resend-email
```

> `--no-verify-jwt` uniquement pour `create-reservation-request` : c'est la
> fonction publique appelée par le formulaire (elle a ses propres protections :
> validations, honeypot, limitation à 3 demandes/heure). Les trois autres
> exigent un administrateur connecté.

## Option B — sans ligne de commande
Dans Supabase → **Edge Functions** → « Deploy a new function » : créez les 4
fonctions avec exactement les mêmes noms et collez le contenu des fichiers
`index.ts` correspondants ainsi que ceux du dossier `_shared`. Puis dans
**Edge Functions → Secrets**, ajoutez `RESEND_API_KEY`. L'option A reste plus
simple et moins sujette aux erreurs.

## Vérifier
Dans Supabase → Edge Functions, les 4 fonctions apparaissent « Active ». Le
scénario de test complet est au guide 6.

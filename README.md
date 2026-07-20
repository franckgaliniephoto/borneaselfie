# Borne à Selfie — plateforme de réservation

Site public + espace d'administration pour la location des 3 bornes **Spherik** de
**Franck G Photographie** : demandes de réservation en ligne, calendrier des
disponibilités, validation avec génération automatique du **contrat PDF** et envoi
des **e-mails** (confirmation, validation avec contrat joint, refus).

- Site public : `https://franckgaliniephoto.github.io/borneaselfie/`
- Administration : `https://franckgaliniephoto.github.io/borneaselfie/#/admin`
- L'ancienne version (fichier unique, données dans le navigateur) est conservée
  dans `legacy/` et dans la branche `archive/ancienne-version`.

## Comment c'est construit

| Rôle | Outil | Pourquoi |
|---|---|---|
| Site (public + admin) | React + Vite, hébergé sur **GitHub Pages** | gratuit, déjà en place, déploiement automatique |
| Base de données, comptes admin, stockage des contrats | **Supabase** (offre gratuite) | vraie base sécurisée (RLS), authentification sérieuse, stockage privé |
| Logique serveur (demandes, validation, PDF, e-mails) | **Supabase Edge Functions** | les secrets restent côté serveur, jamais dans le site public |
| E-mails | **Resend** (offre gratuite) | simple, fiable, pièces jointes PDF |

**Sécurité** : aucun secret dans ce dépôt. Le navigateur n'écrit jamais
directement dans la base : tout passe par les fonctions serveur, qui revalident
et recalculent tout (prix, disponibilités, anti-spam). Les données personnelles
et les contrats ne sont lisibles que par l'administrateur connecté.

## Installation — dans cet ordre

Chaque étape a son guide détaillé, écrit pour être suivi sans être développeur :

1. **[docs/01-supabase.md](docs/01-supabase.md)** — créer le projet Supabase et
   exécuter les 2 fichiers SQL (`supabase/migrations/`).
2. **[docs/02-premier-admin.md](docs/02-premier-admin.md)** — créer votre compte
   administrateur.
3. **[docs/03-resend.md](docs/03-resend.md)** — créer la clé Resend pour les e-mails.
4. **[docs/04-secrets.md](docs/04-secrets.md)** — déployer les 4 fonctions serveur
   et enregistrer la clé Resend côté Supabase.
5. **[docs/05-deploiement-github-pages.md](docs/05-deploiement-github-pages.md)** —
   pousser ce code sur GitHub et activer le déploiement automatique.
6. **[docs/06-tester-une-reservation.md](docs/06-tester-une-reservation.md)** —
   scénario de test complet de bout en bout.
7. **[docs/07-reste-a-configurer.md](docs/07-reste-a-configurer.md)** — la liste de
   ce qui attend une décision de votre part (tarif de livraison, expéditeur
   d'e-mails définitif, etc.).

## Pour les curieux / développeurs

```bash
npm install        # installer
npm run dev        # site local sur http://localhost:5173 (crée un fichier .env, voir .env.example)
npm test           # tests unitaires (prix, dates, contrat, numérotation)
npm run build      # vérification TypeScript + construction du site
```

Arborescence : `src/` (site React), `supabase/migrations/` (base de données),
`supabase/functions/` (fonctions serveur : demande, validation + PDF, refus,
renvoi d'e-mail), `.github/workflows/` (déploiement), `docs/` (guides).

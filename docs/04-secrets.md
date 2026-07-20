# 4 · Déployer les fonctions serveur et enregistrer les secrets — version corrigée

> **Pourquoi cette version corrigée ?** La première version de ce guide commençait
> par `npm install -g supabase`. Supabase **refuse désormais cette commande**
> (message : « Installing Supabase CLI as a global module is not supported »).
> La bonne méthode : ne rien installer et lancer l'outil avec `npx`, fourni avec
> Node.js. Toutes les commandes ci-dessous sont à jour et vérifiées.

Les 4 « fonctions serveur » (dossier `supabase/functions/`) font tout le travail
sensible : enregistrer les demandes, valider, générer le contrat PDF, envoyer
les e-mails. Elles tournent chez Supabase, jamais dans le navigateur.

## Étape 0 — Ouvrir un terminal dans le dossier du projet

- **Windows** : menu Démarrer → tapez `PowerShell` → Entrée.
- **Mac** : Launchpad → `Terminal`.

Puis placez-vous dans le dossier du projet (celui qui contient `README.md`) :
tapez `cd ` (avec un espace), **glissez-déposez le dossier** dans la fenêtre du
terminal, puis Entrée.

## Étape 1 — Vérifier que Node.js est présent

```bash
node -v
```

- Une version s'affiche (ex. `v22.12.0`) → parfait, passez à l'étape 2.
- Message « node n'est pas reconnu » / « command not found » → installez
  **Node.js LTS** depuis https://nodejs.org (bouton vert, installation par
  défaut), **fermez puis rouvrez** le terminal, refaites l'étape 0, puis
  re-testez `node -v`.

## Étape 2 — Se connecter à Supabase

```bash
npx supabase@latest login
```

- À la question `Ok to proceed? (y)` : tapez `y` puis Entrée (c'est npx qui
  télécharge l'outil, une seule fois).
- Votre navigateur s'ouvre sur Supabase : cliquez pour autoriser, puis revenez
  au terminal (« You are now logged in »).

## Étape 3 — Relier le dossier à votre projet Supabase

L'identifiant du projet (« Reference ID ») se trouve dans Supabase →
**Project Settings** (roue crantée) → **General**. C'est une suite de ~20
lettres (elle figure aussi dans l'adresse de votre projet).

```bash
npx supabase@latest link --project-ref COLLEZ-ICI-VOTRE-REFERENCE
```

- S'il demande le **mot de passe de la base** : c'est celui généré au guide 1.
  Perdu ? Supabase → Project Settings → **Database** → « Reset database
  password » → générez-en un nouveau et conservez-le cette fois.
- S'il propose de lancer `supabase init` (ou signale l'absence de
  `config.toml`) : lancez `npx supabase@latest init`, répondez `n` aux
  questions sur les éditeurs, puis relancez la commande `link` ci-dessus.

## Étape 4 — Enregistrer la clé Resend comme secret serveur

Avec la clé `re_…` créée au guide 3 :

```bash
npx supabase@latest secrets set RESEND_API_KEY=re_collez_votre_cle
```

## Étape 5 — Déployer les 4 fonctions

```bash
npx supabase@latest functions deploy create-reservation-request --no-verify-jwt --use-api
npx supabase@latest functions deploy validate-reservation --use-api
npx supabase@latest functions deploy reject-reservation --use-api
npx supabase@latest functions deploy resend-email --use-api
```

> `--use-api` : déploie directement via Supabase, **sans avoir besoin de
> Docker** (inutile d'installer quoi que ce soit d'autre). Ignorez toute
> mention de Docker dans les messages.
>
> `--no-verify-jwt` **uniquement** pour `create-reservation-request` : c'est la
> fonction publique appelée par le formulaire (elle a ses propres protections :
> validations, honeypot, limitation à 3 demandes/heure). Les trois autres
> exigent un administrateur connecté.

## Vérifier

Dans Supabase → **Edge Functions**, les 4 fonctions apparaissent avec le statut
« Active ». Le scénario de test complet est au guide 6.

## En cas de blocage

Recopiez-moi **le message exact** affiché dans le terminal (ou une capture
d'écran) : chaque message a sa solution, et c'est le moyen le plus rapide de
vous débloquer.

*(Il existe aussi une option « sans terminal » via l'éditeur intégré du tableau
de bord Supabase, mais nos fonctions partagent des fichiers communs
(`_shared/`) qu'il faudrait recopier à la main dans chacune : je la déconseille,
la méthode ci-dessus est plus sûre.)*

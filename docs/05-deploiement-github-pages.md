# 5 · Publier le site (GitHub Pages)

## Donner au site les 2 valeurs publiques de Supabase
1. Sur GitHub, ouvrez votre dépôt `borneaselfie` → **Settings** →
   **Secrets and variables** → **Actions** → onglet **Variables** →
   « New repository variable » :
   - Nom `VITE_SUPABASE_URL` → valeur : le « Project URL » du guide 1
   - Nom `VITE_SUPABASE_ANON_KEY` → valeur : la clé « anon / public »
   (Onglet *Variables*, pas *Secrets* : ces valeurs sont publiques par nature.)

## Activer le déploiement par Actions
2. Toujours dans **Settings** → **Pages** → « Build and deployment » →
   **Source : GitHub Actions** (au lieu de « Deploy from a branch »).

## Envoyer le code
3. Poussez ce projet sur la branche `main` du dépôt. Depuis le dossier du
   projet :

```bash
git push origin main
# et, pour conserver l'ancienne version accessible :
git push origin archive/ancienne-version
```

4. Onglet **Actions** du dépôt : le déploiement « Déployer sur GitHub Pages »
   se lance (types + tests + construction + publication, ~2 minutes).
   Quand il est vert, le site est en ligne :
   `https://franckgaliniephoto.github.io/borneaselfie/`

Chaque futur changement poussé sur `main` republie le site automatiquement.

# 7 · Ce qui attend une décision de votre part

Tout fonctionne avec des valeurs par défaut raisonnables ; voici ce que vous
pouvez ajuster (Administration → **Réglages**, sauf mention contraire) :

| Sujet | Valeur actuelle | À décider |
|---|---|---|
| **Tarif de livraison** | 0 € (pré-rempli à la validation, modifiable dossier par dossier) | Un forfait ? Un tarif au km ? À renseigner dans Réglages, ou au cas par cas. |
| **Acompte suggéré** | 30 % (arrondi à l'euro) | Conserver, ou passer à un montant fixe — modifiable à chaque validation. |
| **Battement entre deux locations** | 0 h | Prévoir p. ex. 12 h ou 24 h pour le nettoyage/transport ? |
| **Expéditeur des e-mails** | `onboarding@resend.dev` (fonctionne tout de suite) | Passer à `contact@franckgphotographie.fr` après vérification du domaine (guide 3). |
| **Caution** | 500 € par chèque | Conforme au contrat actuel. |
| **Galerie privée** | 7 jours ouvrés | Conforme au contrat actuel. |
| **Conservation des fichiers** | 6 mois | Conforme au contrat actuel. |
| **Retour au studio** | « entre 9h & 12h » | Conforme au contrat actuel. |

Points relevés pendant la construction :

- **Incohérence sur votre site actuel** : la page borne à selfie mentionne à un
  endroit « 400 tirages inclus » alors que les formules indiquent 150 ou 450.
  La plateforme suit les formules (150/450) ; pensez à corriger la page Wix.
- **Logo sur le contrat** : le contrat PDF utilise pour l'instant un en-tête
  dessiné (anneau + nom). Si vous souhaitez votre logo exact, envoyez-le-moi en
  PNG et je l'intégrerai au générateur.
- **Textes du site public** : accueil et e-mails sont rédigés et modifiables
  dans le code (`src/pages/public/HomePage.tsx`, `supabase/functions/_shared/emails.ts`).

# 3 · Les e-mails (Resend)

Resend est le service qui envoie les e-mails (confirmation de demande,
validation avec le contrat en pièce jointe, refus). Offre gratuite : 100
e-mails/jour, largement suffisant.

## Créer la clé
1. Créez un compte sur **https://resend.com**.
2. Menu **API Keys** → « Create API Key » → nom `borneaselfie` →
   copiez la clé (`re_…`). Elle ne s'affiche qu'une fois : gardez-la sous la main
   pour le guide 4. C'est un **secret** : elle ne doit jamais apparaître dans le
   site ni dans GitHub.

## Important : l'expéditeur des e-mails
Sans configuration supplémentaire, les e-mails partent de l'adresse neutre
`onboarding@resend.dev`. **Ils fonctionnent immédiatement** (parfait pour
tester), mais pour une adresse à votre nom :

1. Dans Resend → **Domains** → « Add Domain » → `franckgphotographie.fr`.
2. Resend affiche 2 ou 3 enregistrements **DNS** à ajouter chez l'hébergeur de
   votre nom de domaine (là où vous gérez franckgphotographie.fr — souvent Wix,
   OVH ou Ionos) : recopiez-les tels quels, puis attendez la vérification
   (quelques minutes à quelques heures).
3. Une fois le domaine « Verified », ouvrez l'administration du site →
   **Réglages** → champ « Expéditeur des e-mails » et remplacez par :
   `Franck G Photographie <contact@franckgphotographie.fr>`

Dans tous les cas, quand un client répond à un e-mail, la réponse arrive sur
`franckgalinie.photo@gmail.com` (adresse de réponse configurée dans les
réglages).

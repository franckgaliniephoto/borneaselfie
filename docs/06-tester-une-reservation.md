# 6 · Tester une réservation de bout en bout

Scénario complet (~10 minutes), à faire une fois l'installation terminée.

1. **Demande client** — Ouvrez le site public, « Demander une réservation ».
   Remplissez le formulaire avec **votre propre e-mail**, choisissez une formule
   week-end sur des dates futures. Envoyez.
   ✅ Attendu : écran de confirmation avec un numéro `BS-2026-0001` ;
   e-mail « Demande reçue » dans votre boîte ; e-mail « Nouvelle demande » sur
   l'adresse administrateur.

2. **Vérification côté admin** — `…/#/admin` → connectez-vous.
   ✅ Attendu : le tableau de bord affiche « 1 demande en attente » ; la demande
   apparaît dans Réservations avec le statut « En attente ».

3. **Validation** — Ouvrez la fiche → « Valider la réservation… ».
   La fenêtre propose la première borne libre, le tarif de la formule et un
   acompte à 30 %. Ajustez si besoin → « Confirmer ».
   ✅ Attendu : statut « Validée » ; un contrat `Contrat-Borne-Selfie-NOM-…pdf`
   listé dans la fiche (bouton **Télécharger** : vérifiez les montants, les
   dates, la variante retrait/livraison) ; e-mail « Réservation validée » reçu
   avec le PDF en pièce jointe.

4. **Idempotence (le fameux « rejouer »)** — Sur la même fiche, cliquez
   « Régénérer contrat / renvoyer… » → Confirmer.
   ✅ Attendu : aucun doublon (toujours 1 contrat), pas de nouveau dossier ; le
   système signale que la réservation était déjà validée.

5. **Calendrier & disponibilités** — Vérifiez que la période apparaît dans le
   calendrier admin. Créez 2 autres demandes sur les mêmes dates et validez-les
   sur les 2 autres bornes : le calendrier **public** doit alors afficher
   « Complet » sur ces jours. Tentez une 4ᵉ validation sur ces dates :
   ✅ Attendu : la validation est refusée (conflit), sauf à cocher « forcer ».

6. **Refus** — Créez une dernière demande test → fiche → « Refuser… » →
   personnalisez le message → envoyer.
   ✅ Attendu : statut « Refusée », e-mail de refus reçu avec votre message.

7. **Ménage** — Sur chaque dossier de test : « Annuler » puis « Archiver »
   (ou supprimez les lignes dans Supabase → Table Editor → reservations).

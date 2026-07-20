# 2 · Créer votre compte administrateur

## Créer l'utilisateur
1. Dans Supabase, menu → **Authentication** → **Users** → « Add user » →
   « Create new user ».
2. **Email** : `franckgalinie.photo@gmail.com` (ou l'adresse de votre choix)
   **Password** : choisissez un mot de passe solide.
   Cochez « Auto Confirm User » si l'option est proposée.
3. Une fois créé, cliquez sur l'utilisateur et **copiez son « User UID »**
   (une longue référence du type `1a2b3c4d-…`).

## Lui donner le rôle administrateur
1. Menu → **SQL Editor** → « New query », collez ceci en remplaçant
   `COLLEZ-ICI-LE-UID` par la valeur copiée :

```sql
insert into public.admin_profiles (user_id, display_name)
values ('COLLEZ-ICI-LE-UID', 'Franck');
```

2. **Run** → « Success ».

C'est ce mécanisme qui protège l'administration : un compte qui n'est pas dans
cette table ne voit **aucune** donnée, même connecté. Pour ajouter un jour un
second administrateur, répétez ces deux étapes avec son adresse.

## Mot de passe oublié ?
La page de connexion de l'administration a un bouton « Mot de passe oublié » qui
envoie un lien de réinitialisation par e-mail.

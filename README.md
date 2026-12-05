# ras.market
Boutique en ligne RAS MARKET

## Développement

1. Exécuter `npm ci` à la racine du dépôt.
2. Définir `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` dans `.env.local` avec la clé publiable du projet Supabase existant. Ne pas utiliser de clé secrète ou `service_role` : Expo intègre les variables `EXPO_PUBLIC_*` au code envoyé au navigateur.
3. Exécuter `npm run web` pour ouvrir l’application dans le navigateur.

Netlify utilise la même variable lors du build. La commande `npx expo export --platform web` génère le site statique dans `dist`.

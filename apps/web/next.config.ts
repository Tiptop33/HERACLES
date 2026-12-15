import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Image autonome : le conteneur de production n'embarque que le nécessaire.
  output: 'standalone',

  // pdfmake (et pdfkit qu'il tire) lisent leurs propres fichiers sur le disque
  // à côté de leur code : on les laisse dans `node_modules` plutôt que de les
  // faire passer par le bundler, qui ne les suivrait pas.
  serverExternalPackages: ['pdfmake'],

  // Les polices et les emblèmes d'origine des documents de la commission ne
  // sont importés par aucun module : il faut dire au traçage de les copier dans
  // l'image, à côté des routes qui produisent les PDF.
  outputFileTracingIncludes: {
    '/api/**': ['./src/lib/documents/ressources/**/*'],
  },

  // Aucun écran ne passe par `next/image` : les images sont de simples `<img>`.
  // L'optimiseur que Next.js sert d'office sur `/_next/image` n'a donc aucune
  // raison de répondre — il décode des images avec des bibliothèques natives,
  // sans session, et c'est lui que visent la plupart des avis de sécurité de
  // Next.js. `unoptimized` le ferme : cette adresse répond 404.
  //
  // À retirer le jour où un écran se sert de `next/image` : tant que la ligne
  // est là, ce composant sert ses images telles quelles, sans les réduire.
  images: { unoptimized: true },
};

export default nextConfig;

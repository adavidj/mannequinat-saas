import { existsSync } from 'node:fs';
import path from 'node:path';

import type { NextConfig } from 'next';

import { buildSecurityHeaders } from './src/shared/lib/security-headers';

// Le `.env` du monorepo n'est pas dans le dossier de l'application : on le
// charge explicitement pour que `pnpm dev` et `next build` voient les mêmes
// variables que l'API. En production, les variables viennent de la plateforme.
for (const candidate of [path.resolve(process.cwd(), '../../.env'), path.resolve(process.cwd(), '.env')]) {
  if (existsSync(candidate)) {
    process.loadEnvFile(candidate);
    break;
  }
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Sortie autonome pour l'image Docker : seuls les fichiers nécessaires sont
  // copiés dans le runtime.
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname, '../..'),
  transpilePackages: ['@modelbenin/shared'],
  // Le monorepo contient un pnpm-workspace.yaml à la racine : on fixe la racine
  // Turbopack pour éviter qu'elle ne remonte au dossier utilisateur.
  turbopack: {
    root: path.join(__dirname, '../..'),
  },
  experimental: {
    // Rappels de mise à jour de sécurité gérés par `next upgrade --agent`.
    agentUpgrade: 'security',
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: buildSecurityHeaders(),
      },
    ];
  },
};

export default nextConfig;

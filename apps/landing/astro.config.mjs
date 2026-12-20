// @ts-check
import { defineConfig } from 'astro/config';

/**
 * Configuración principal de Astro para 1515 Arquitectura & Construcción.
 * Generación estática de alto rendimiento con soporte estricto de TypeScript.
 */
export default defineConfig({
  site: 'https://www.1515arquitectura.com',
  compressHTML: true,
  devToolbar: {
    enabled: false,
  },
  build: {
    inlineStylesheets: 'auto',
  },
});

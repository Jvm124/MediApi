/**
 * Zod 4 valida más rápido si arma funciones con `new Function`, que el navegador trata como un eval. Para saber si
 * puede, lo prueba una vez al crear el primer esquema. Con la Content-Security-Policy de nginx (script-src 'self',
 * sin 'unsafe-eval'), el navegador bloquea esa prueba y anota una violación de la CSP en la consola. Con jitless,
 * Zod valida sin armar funciones y ni lo intenta (ADR 0014).
 *
 * Tiene que cargarse antes que cualquier esquema de Zod: por eso es el primer import de main.tsx.
 */
import { z } from 'zod';

z.config({ jitless: true });

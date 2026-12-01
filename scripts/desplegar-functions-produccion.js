#!/usr/bin/env node
/**
 * Desplegar Cloud Functions a PRODUCCIÓN, por nombre y en tandas.
 *
 * ⚠️ **Existe para que `npm run deploy:prod:functions` deje de ser un
 * `--only functions` a secas contra producción**, que es justo lo que CLAUDE.md
 * prohíbe dos secciones más abajo de donde estaba escrito. No hacía falta
 * teclear nada raro para romper algo: bastaba ese script.
 *
 * Hay dos motivos para exigir nombres, y los dos están medidos:
 *
 * 1. **La cuota de CPU de Cloud Run.** Desplegando las 40 de golpe, entran unas
 *    y fallan otras —el 28 de septiembre de 2026 entraron 15 y se cayeron 19—,
 *    con un mensaje que acusa al código (`Container Healthcheck failed`) y no
 *    dice que lo que falta es cuota. Por tandas de dos o tres no pasa.
 *
 * 2. **Lo que NO debe existir en producción.** Hoy son las cinco de la AEAT.
 *    Eso ya lo impide el guardián de `index.ts` —que las aparta del manifiesto
 *    cuando `GCLOUD_PROJECT` es el de producción—, así que esto es la segunda
 *    capa: nombrarlas obliga a mirar qué se sube.
 *
 * Uso:
 *   npm run deploy:prod:functions -- generateContractPdf documentLink
 *   npm run deploy:prod:functions -- --todas        (si de verdad hace falta)
 */

const { spawnSync } = require('node:child_process');

const PROYECTO = 'prod';

const args = process.argv.slice(2).filter(Boolean);

if (args.length === 0) {
  console.error('');
  console.error('  No se despliega a producción sin decir QUÉ.');
  console.error('');
  console.error('  Pásale los nombres, en tandas de dos o tres:');
  console.error('');
  console.error('    npm run deploy:prod:functions -- generateContractPdf documentLink');
  console.error('');
  console.error('  Son dos motivos: la cuota de CPU de Cloud Run tumba un');
  console.error('  despliegue completo (medido: 15 entran y 19 fallan), y');
  console.error('  nombrarlas obliga a mirar qué se sube.');
  console.error('');
  console.error('  Si de verdad hacen falta todas: --todas');
  console.error('');
  process.exit(1);
}

const todas = args.includes('--todas');
const nombres = args.filter((a) => a !== '--todas');

if (todas && nombres.length > 0) {
  console.error('  O nombres, o --todas. No las dos cosas.');
  process.exit(1);
}

const only = todas ? 'functions' : nombres.map((n) => `functions:${n}`).join(',');

console.log(`\n  Desplegando a producción: ${only}\n`);

const r = spawnSync(
  'npx',
  ['firebase', 'deploy', '--only', only, '--project', PROYECTO],
  { stdio: 'inherit', shell: true }
);

process.exit(r.status ?? 1);

# CLAUDE.md

Velto Store — SPA de gestión de flota de alquiler de vehículos. Angular 20 + Firebase.

Este archivo cubre el **cómo** (stack, comandos, convenciones). Para el **qué y el porqué**
—negocio, estado real de cada módulo, decisiones abiertas y roadmap— ver [FUNCIONAL.md](FUNCIONAL.md).

## Stack

- **Angular 20.3** — standalone components, sin NgModules
- **TypeScript 5.9** — `strict: true` + `strictTemplates`
- **Firebase 12** / **AngularFire 20** — Auth (Google), Firestore, Storage, Hosting
- **Cloud Functions** — Node 22, TypeScript, `pdf-lib` + `fontkit`
- **Tailwind CSS v4** (vía `@tailwindcss/postcss`) + SCSS
- **PrimeIcons** — iconos por clase CSS (`<i class="pi pi-car">`)

## Comandos

Todos verificados contra `package.json`.

```bash
npm start                 # ng serve → http://localhost:4200 (apunta a velto-store)
npm run build             # build optimizada → velto-store   (configuración dev)
npm run build:prod        # build optimizada → rentalcar-veltomobility (configuración production)

# Despliegues. El nombre del script dice a dónde va, y el destino viaja en
# --project: nunca dependas del `firebase use` que quedara de la última vez.
npm run deploy:dev:hosting     npm run deploy:prod:hosting   # el BACKOFFICE
npm run deploy:dev:web         npm run deploy:prod:web       # la WEB PÚBLICA
npm run deploy:dev:functions   npm run deploy:prod:functions
npm run deploy:dev:rules       npm run deploy:prod:rules   # reglas + índices + storage

npm run firebase:emulators

# i18n (ver sección abajo)
npm run i18n:audit        # verifica claves faltantes, huérfanas y paridad es/en/ro
npm run css:audit         # clases usadas en plantillas que no declara nadie
npm run spacing:audit     # espaciados fuera de la escala (--fix los alinea)
npm run rows:audit        # formularios en escalera: campos que van al lado y salen escalonados

npm run lint              # ESLint: lo genérico que las auditorías de arriba no miran
npm run lint:fix          # lo que se arregla solo

# Cloud Functions
npm --prefix functions run build      # tsc + copia de fuentes TTF
npm --prefix functions run logs:dev   # o logs:prod
```

**Typecheck sin compilar** (lo más rápido para validar un cambio):

```bash
npx tsc -p tsconfig.app.json --noEmit
cd functions && npx tsc --noEmit
```

⚠️ **`tsc` NO comprueba las plantillas, y `strictTemplates` está activado.** Un
`[problems]="problems"` que le pasa el mapa entero a un `@Input()` que espera una
clave **pasa el typecheck y revienta en `npm run build`**, porque la que valida
los tipos del HTML es la compilación de Angular. Es decir: el typecheck vale para
iterar, pero antes de dar un cambio por bueno hay que construir.

⚠️ **Y una Cloud Function editada no es una Cloud Function desplegada.** Lo
obvio, hasta que se prueba contra desarrollo un cambio de backend que solo está
en el disco: el frontend llama, la function **vieja** contesta, y lo que se ve
es el comportamiento antiguo con el código nuevo delante. Pasó el 15 de
septiembre de 2026 probando la sustitución de contratos, y costó un rato
entender por qué el archivo no se creaba.

## Tests

Hay dos suites independientes, ambas con Vitest:

```bash
npm test                      # app (src/**/*.spec.ts) vía @angular/build:unit-test
npm --prefix functions test   # Cloud Functions (functions/src/**/*.spec.ts)
```

⚠️ **`npm test` deja basura en `dist/test-out`, y por eso lleva un `pretest`.**
El builder compila la aplicación para poder pasar los tests y escribe el
resultado en `dist/test-out/<fecha>-<hash>` — **una carpeta por ejecución, y no
borra ninguna**. Medido el 2 de octubre de 2026: **308 carpetas y 3,6 GB**
acumulados desde el 21 de agosto, con el disco de la máquina al 100 % y
comandos sueltos fallando con «No space left on device», que es un error que no
dice de dónde viene. Para comparar, la build de verdad ocupa 3,7 MB: el 99,9 %
de `dist/` era esto.

Lo limpia `scripts/limpiar-salida-tests.js`, colgado de `pretest` y **no** de
`posttest`: npm solo ejecuta el `post…` si el script termina bien, así que una
tanda que falla —justo la que se repite más veces— dejaría su carpeta para
siempre.

Cobertura actual — deliberadamente estrecha, centrada en lo que puede costar dinero:

- `reservation-workflow.util.spec.ts` — los guards `can*`, los overrides de `WorkflowContext`, y las excepciones de workflow
- `payment-summary.util.spec.ts` — la liquidación de pagos sembrados (M-14)
- `pricing.util.spec.ts` — que el IVA se **extrae** y no se suma, que `base + vat` cuadra al céntimo, y que el descuento de fidelidad y el precio acordado se acumulan sin fundirse
- `functions/src/redsys.spec.ts` — la firma `HMAC_SHA256_V1` contra un vector de referencia congelado
- `functions/src/contracts/qr.spec.ts` — que el QR del contrato **se lee de verdad**: rasteriza los rectángulos que se dibujan y los descifra con `jsqr`. Un símbolo mal montado tiene la misma pinta que uno bueno
- `clear-input.util.spec.ts` — dónde se puede pulsar para vaciar un campo, y sobre todo que esa zona **no invade la del calendario**. Misma razón que el QR: un aspa que no se puede pulsar tiene la misma pinta que una buena
- `functions/src/arranque.spec.ts` — qué **no** se puede cargar al arrancar, y que cada import perezoso sigue resolviendo. Ver «El arranque en frío» más abajo
- `availability-calendar.util.spec.ts` — que el calendario **no ofrece un día ocupado** y que un rango no se cierra por encima de una reserva. Misma razón que el QR y el aspa: un calendario mal calculado tiene la misma pinta que uno bueno
- `payment-concept.util.spec.ts` — que un enumerado guardado como concepto **no se pinta en crudo**, en los dos lados (`functions/src/payment-concept.spec.ts` enumera además los 16 tipos, que el compilador no comprueba)
- `functions/src/contracts/contract-snapshot.spec.ts` — compara **claves**, no valores: un campo del snapshot del contrato que nadie mapee hace fallar el test, que es lo único que impide que el PDF **firmado** vuelva a salir con menos datos que el generado

**Los tres números, medidos el 1 de diciembre de 2026** — valen como línea base,
no como objetivo: app **1.050** en 43 ficheros, functions **949** en 41, web
**137** en 11, y el lint con **0 errores y 293 avisos**.

⚠️ **Y esta línea ha envejecido tres veces**, así que no se copia: se mide. Aquí
ponía 988 / 797 / 126 del 6 de noviembre, con la suite de functions **152 tests
por debajo** de lo que ya había. Una cifra escrita a mano en un fichero no se
entera de lo que se midió en otro — el mismo patrón que la tabla de functions
desplegadas.

⚠️ **Y la suite de la web estuvo una semana verde en el CI y roja aquí.** Un
`#!/usr/bin/env node` en un módulo importado desde un spec rompe la carga con
**Node 24** y no con el **22** que usa el CI, y el error —`SyntaxError: Invalid
or unexpected token`— señala la línea 2 **del spec**, o sea el fichero
equivocado. Si una suite falla en local y pasa en GitHub, lo primero que hay que
comparar es la versión de Node.

El builder `@angular/build:unit-test` es **experimental** en Angular 20 y avisa por consola al arrancar. `tsconfig.spec.json` usa `vitest/globals`, no jasmine.

⚠️ `functions/tsconfig.json` excluye `**/*.spec.ts` del build. No quites esa exclusión: `firebase deploy` sube todo lo que haya en `lib/`, y el bundle acabaría importando vitest en runtime.

⚠️ **`rootDir` está puesto a mano en los tres tsconfig, y en `functions/` no es cosmético.**
Sin él TypeScript lo deduce del directorio común de las entradas. Hoy todo cuelga de `src/`,
así que `src/index.ts` sale en `lib/index.js`, que es lo que dice el `main` del
package.json. El día que un fichero de entrada quede fuera de `src/` —basta con importar
algo de `../` para compartir código con la app— la raíz común sube, la salida pasa a
`lib/src/index.js` y el `main` apunta a un fichero que ya no existe: compila, despliega y
las functions revientan al arrancar. Con `rootDir` explícito, ese caso da un error de
compilación (`TS6059`) en vez de mover la salida en silencio. Es además el motivo técnico
por el que la app y las functions **no pueden compartir módulo**, más allá de tener
tsconfigs separados.

## Lo que NO existe en este proyecto

- **No hay formateador en marcha.** La configuración de Prettier está en
  `package.json` y **no la ejecuta nada**: ni un script, ni el lint, ni el CI.
- **El CI no despliega Cloud Functions.** Solo hosting. Van a mano y con destino explícito: `npm run deploy:dev:functions` o `deploy:prod:functions`. Es el punto más frágil de los dos entornos — es fácil arreglar algo en uno y olvidarlo en el otro.

### ⚠️ Un `deploy:prod:hosting` a mano NO DURA: producción se reconstruye sola desde `master`

`firebase-hosting-merge.yml` lleva un `schedule` (`cron: '35 2 * * *'`) y su paso
de despliegue **no está condicionado por el evento**, así que cada día publica el
backoffice y la web pública de producción **desde `master`**, haya habido merge o
no. Es decir: hay **dos escritores del mismo sitio** —ese run y cualquier
`npm run deploy:prod:hosting` lanzado a mano— y nada los coordina. Gana el último,
y el último es siempre el cron.

Lo que eso significa en la práctica, y costó un día entero el 17 de diciembre de
2026: **lo que se despliegue a producción desde `develop` dura hasta la mañana
siguiente.** Seis funcionalidades desplegadas a mano el 16 de diciembre llevaban
dieciocho horas vivas y las borró el run de las 08:43 UTC del día siguiente, que
reconstruyó producción desde un `master` **once commits por detrás**. El síntoma
que se vio no fue «falta una pantalla»: fue la de Reservas pintando claves i18n en
crudo, porque el bundle nuevo seguía cacheado en el borde y el `es.json` ya era el
de `master`. Un desparejado perfecto, por los dos lados a la vez.

⚠️ **Y la cifra que lo prueba sin discusión son los bytes**: el `es.json` que
servía el dominio de producción pesaba **99.536**, exactamente los mismos que
`git show origin/master:src/assets/i18n/es.json`, frente a los 103.849 de
`develop`. No era «una versión anterior»: era `master`.

⚠️ **Antes de desplegar producción a mano, mira si lo que subes está en
`master`.** Si no lo está, lo que corresponde es empujar y mergear —que además
pasa por el CI, que **purga Cloudflare** y el camino a mano no—, y el despliegue
a mano se reserva para lo que ya está en esa rama o para una urgencia que sepas
que vas a mergear ese mismo día.

⚠️ **Y lo que se despliega a mano puede no estar ni empujado.** Ese día los diez
commits vivían **solo en el disco de la máquina**: `origin/develop` no los tenía,
así que producción estuvo ejecutando código que no existía en ningún sitio más.
`git log origin/develop..develop` lo contesta en un segundo.

⚠️ **El pie de la aplicación no te salva de esto**, aunque parezca que sí: dice el
commit solo cuando el build lo hace el CI (`GITHUB_SHA`), y un `npm run build:prod`
local escribe `local` a propósito. O sea que justo en el caso en que te hace falta
—«¿qué está corriendo producción?»— el pie no lo sabe.

⚠️ **Y por eso el ORDEN importa, que es lo que no se ve viniendo.** El frontend
y las functions se despliegan por caminos distintos, así que durante unos
minutos conviven el bundle de antes con las functions de después, o al revés. La
regla: **una function que cambia la FORMA de su respuesta va DESPUÉS del
frontend que la lee; una que solo cambia comportamiento, antes.**

El caso real es del 5 de noviembre de 2026 y se evitó a propósito:
`getPaymentCheckout` pasó a devolver una **clave i18n** en el concepto, así que
subida antes del hosting, el bundle anterior se la habría pintado **en crudo a un
cliente con la tarjeta en la mano** — el mismo fallo que ese release venía a
corregir, por la puerta de atrás. Se dejó para después de que el CI publicara.

⚠️ **Y lo que NO sirve de consuelo es que el cliente recargue.** `/pay/:id` es un
enlace que llega por WhatsApp y se abre una vez; quien lo abra en esa ventana ve
lo que ve.
- **No hay tests de componentes ni E2E.** Solo utils y lógica pura.

⚠️ **Desplegar las trece de golpe agota la cuota de CPU de Cloud Run**, y el
mensaje no lo dice a la primera. Lo que se lee es `Container Healthcheck
failed. Revision … is not ready and cannot serve traffic`, que parece un fallo
de arranque del código; la causa real —`Quota exceeded for total allowable CPU
per project per region`— sale una línea antes y solo en algunos intentos. Fallan
cuatro o seis functions al azar, distintas cada vez.

⚠️ **Y con las 29 de desarrollo a la vez fallan DIECINUEVE.** Medido el 28 de
septiembre de 2026 desplegando el cambio de los imports, que tocaba 26 ficheros
y por tanto todas: entraron 15 y se cayeron 19, todas con la misma cuota. O sea
que «cuatro o seis al azar» es lo que pasa con trece; con veintinueve el
despliegue completo **no es una opción**, y da igual cuántas veces se reintente
entero. La forma es por tandas de dos o tres desde el principio, con una pausa
entre tandas para que la cuota se libere.

⚠️ **Y el mensaje sigue acusando al código.** Aquí el bundle estaba verificado
—`node -e "require('./lib/index.js')"` antes de desplegar, y el manifiesto de
descubrimiento idéntico al anterior—, así que el `Container Healthcheck failed`
no podía ser del arranque. Sin esa comprobación previa, lo que se lee lleva
derecho a buscar un fallo que no existe.

Antes de tocar nada, **descarta el código** cargando el bundle igual que lo carga
el contenedor:

```bash
cd functions && node -e "require('./lib/index.js')"
```

⚠️ **Ojo con lo que esa comprobación NO dice: cargar un módulo no es llamarlo.**
Sirve para lo que sirve —descartar que el bundle esté roto— y da falsa confianza
para todo lo demás. El 25 de septiembre de 2026, `import sharp from 'sharp'`
pasó el typecheck, pasó el build, pasó los tests, **cargó sin un error con este
mismo comando** y reventó en producción con `(0, sharp_1.default) is not a
function`. El `package.json` de sharp declara como tipos la variante **ESM**
(`export default`) mientras su `main` es la **CommonJS** (`export =`), y la
resolución clásica de `functions/tsconfig.json` ignora el campo `exports` que
las emparejaría: el compilador ve un módulo y Node carga otro. La salida fue un
`require` tipado en el sitio, y **un test que LLAMA a la función** en vez de
comprobar que se importa.

Si eso imprime sin error, el código está bien y lo que falta es cuota: reintenta
**por tandas de dos o tres** con `firebase deploy --only functions:a,functions:b`.
Pasó el 7 de septiembre de 2026, y se perdió un rato buscando un error de
compilación que no existía.

⚠️ **El PRIMER trigger de Eventarc de un proyecto falla, y hay que reintentar.**
Pasó en los dos proyectos el mismo día —25 de septiembre de 2026, desplegando
`onAuthorizedUserChanged`—, así que es sistemático y no mala suerte:

```
Validation failed for trigger …: Invalid resource state for "":
Permission denied while using the Eventarc Service Agent.
```

El propio CLI lo explica a renglón seguido («we need a little bit longer to
finish setting everything up. Retry the deployment in a few minutes») y tiene
razón: los permisos del service agent tardan unos minutos en propagarse. **El
reintento funciona a la primera**, sin tocar nada.

Ojo con leerlo mal: producción llevaba meses con 22 functions de 2ª generación,
así que lo de «tu primera vez» sorprende. Lo nuevo no es la 2ª generación, es el
**trigger de Firestore** — ninguna function anterior usaba Eventarc.

⚠️ **Y si el despliegue lleva varias functions, las demás SÍ se crean.** Aquí
`syncAuthClaims` entró y solo falló el trigger, así que el reintento es por su
nombre y no de la tanda entera:

```bash
firebase deploy --only functions:onAuthorizedUserChanged --project prod
```

⚠️ **Y hay un segundo error que también acusa al código sin motivo:**

```
Error: User code failed to load. Cannot determine backend specification.
Timeout after 10000.
```

No dice lo que parece. Antes de subir nada, el CLI arranca `lib/index.js` en un
servidor local y le pide el manifiesto por `http://127.0.0.1:<puerto>/__/functions.yaml`;
si no contesta en **10 segundos**, aborta. O sea que significa «no me contestó a
tiempo», no «tu código está roto» — y **no se despliega nada**, así que no deja
medio estado.

Medido el 17 de septiembre de 2026, cuando salió: el bundle carga en **1,2 s**, y
**1,9 s** recién compilado; el descubrimiento entero responde `200` en **1,18 s**
con las 26 functions. Lo que se comió los diez segundos era la máquina —31
procesos de node, con un `ng serve` recompilando de fondo—. Se reproduce a mano
así, que es lo que descarta el código:

```bash
cd functions
FUNCTIONS_CONTROL_API=true PORT=8355 node node_modules/firebase-functions/lib/bin/firebase-functions.js . &
curl -s -m 30 -o /dev/null -w "%{http_code} en %{time_total}s\n" http://127.0.0.1:8355/__/functions.yaml
curl -s http://127.0.0.1:8355/__/quitquitquit   # apagarlo
```

⚠️ Sin `FUNCTIONS_CONTROL_API=true` esa ruta **no se registra** y responde `404`
—que parece el fallo y no lo es—: el servidor solo la monta con esa variable.

El plazo se sube con `FUNCTIONS_DISCOVERY_TIMEOUT`, **en segundos**:

```bash
FUNCTIONS_DISCOVERY_TIMEOUT=120 firebase deploy --only functions:x --project prod
```

⚠️ **Y ese comando NO funciona en PowerShell**, que es donde Dorel lanza los
despliegues. El prefijo `VAR=valor comando` es sintaxis de shell tipo Unix; en
PowerShell la variable se pone aparte, y sin ella el despliegue vuelve a fallar
con el mismo mensaje — pareciendo que el truco no sirve:

```powershell
$env:FUNCTIONS_DISCOVERY_TIMEOUT=120
firebase deploy --only functions:x --project prod
```

⚠️ **Volvió a salir el 25 de septiembre de 2026**, desplegando las dos functions
de los claims a producción, y la comprobación dio lo mismo que la primera vez:
el manifiesto respondía **200 en 0,79 s** con las 29 functions mientras el
despliegue abortaba a los 10. Había **26 procesos de node** — un `ng serve` con
watch y una tanda de builds y tests de fondo. Es decir: el código nunca ha sido
la causa, ninguna de las dos veces. Si la máquina está cargada, súbelo y ya.

### Lo que hay que escribir distinto porque el shell es PowerShell

⚠️ **Dorel trabaja en PowerShell 5.1, no en Bash**, y aquí se escriben comandos
de shell tipo Unix por inercia. Ya ha fallado dos veces —el
`FUNCTIONS_DISCOVERY_TIMEOUT` de arriba y, el 26 de septiembre de 2026, un
procedimiento entero de comprobación de DNS—, así que va la tabla completa:

| Escrito por inercia | Qué pasa | Lo que vale |
|---|---|---|
| `VAR=valor comando` | La variable no llega; el comando falla igual que antes | `$env:VAR=valor` en su propia línea |
| `… \| grep "algo"` | `grep : no se reconoce el término` | `Select-String`, o la orden nativa que devuelva objetos |
| `a && b` | El operador `&&` **es de PowerShell 7**; en 5.1 es error de sintaxis | dos líneas, o `;` |
| `curl -sI https://…` | ⚠️ **`curl` es un alias de `Invoke-WebRequest`**: traga el nombre y no las banderas | **`curl.exe`** |
| `nslookup -type=TXT x \| grep` | Lo anterior, dos veces | `Resolve-DnsName x -Type TXT -Server 8.8.8.8` |
| `foreach ($pid in …)` | ⚠️ **`$pid` es de SOLO LECTURA** en PowerShell —es el PID del propio proceso—: el bucle revienta con `VariableNotWritable` | cualquier otro nombre (`$proceso`, `$id`) |

⚠️ **Y desde el 3 de octubre de 2026 `curl.exe` NO hace HTTPS en esta máquina.**
Le falta `/mingw64/ssl/certs/ca-bundle.crt` —la carpeta quedó con solo el
`ca-bundle.trust.crt` y lleva la fecha de ese día, así que se lo llevó el
incidente de los ficheros desaparecidos— y lo que devuelve es
**`000` con código de salida 77**, que se lee como «el dominio no responde». Es
justo la conclusión equivocada contra la que avisa la tabla de dominios: un
despliegue que se da por fallido porque la comprobación está rota.

Lo mide un `curl.exe -V` —si dice `(Schannel)`, hay salida— y hay dos:

```bash
CURL_SSL_BACKEND=schannel curl.exe -s -o /dev/null -w "%{http_code}\n" https://veltomobility.com/
```

```powershell
Invoke-WebRequest -Uri https://… -Method HEAD -UseBasicParsing -TimeoutSec 30
```

El primero usa el almacén de certificados de Windows en vez del bundle que falta
—comprobado el 8 de octubre: `000` sin la variable, **`200`** con ella—. El
segundo es el que vale para **leer una cabecera concreta**
(`$r.Headers['Content-Disposition']`), que es lo que hace falta al comprobar un
PDF. Ojo con el `catch`: un 4xx levanta excepción y el código está en
`$_.Exception.Response.StatusCode`.

⚠️ **Contra `http://127.0.0.1` sigue funcionando** —no hay TLS que validar—, así
que el manifiesto de descubrimiento se comprueba igual que siempre.

⚠️ **Y un `.ps1` se guarda con BOM UTF-8.** Sin él, PowerShell 5.1 lo lee como
ANSI, los caracteres acentuados y los de caja se corrompen y el fichero
**falla al parsear** con un error que habla de llaves sin cerrar — a cien líneas
del carácter culpable. Además, la consola no es UTF-8: lo que se **imprime**
conviene que sea ASCII (`->` y no `→`), o sale como basura aunque el fichero
esté bien.

El ejemplo vivo es [docs/comprobar-correo.ps1](docs/comprobar-correo.ps1), que
comprueba de una pasada qué envía y qué recibe un dominio. Como los dos guiones
de reglas, no es código de la aplicación y por eso vive en `docs/`.

## Dos entornos, dos proyectos de Firebase

Una sola base de código. Lo único que cambia entre entornos es **qué fichero de
entorno se compila** y **a qué proyecto apunta el CLI**. No hay `if (production)`
en el código de la app, y no debe haberlo.

| | Desarrollo | Producción |
|---|---|---|
| Proyecto Firebase | `velto-store` | `rentalcar-veltomobility` |
| Rama | `develop` | `master` |
| Entorno compilado | `environment.ts` | `environment.production.ts` |
| Configuración de build | `dev` | `production` |
| Dominio | `store.veltorent.com` | `rentalcar.veltomobility.com` |
| Alias del CLI | `--project dev` | `--project prod` |
| Firestore | `eur3` | `eur3` |
| Storage | `eu` multirregión | `eu` multirregión |
| Cloud Functions | `europe-west1` | `europe-west1` |

⚠️ **Las dos configuraciones producen bundle optimizado.** La diferencia no es
cuánto optimizan, es a qué proyecto apuntan. `development` (sin `--configuration`
propia en los scripts) es solo para `ng serve`.

⚠️ **El `default` de `.firebaserc` es `velto-store`, y tiene que seguir
siéndolo.** Es el proyecto al que va cualquier comando del CLI lanzado sin
`--project`: un `firebase deploy` a secas, un `firestore:delete`, un
`functions:secrets:set`. Con producción como defecto, el despiste se paga caro;
con desarrollo, no pasa nada. Los scripts de `package.json` llevan el destino
explícito precisamente para no depender de esto, pero el defecto es la última
red. Estuvo apuntando a producción el 29 de agosto de 2026 y se devolvió a
desarrollo el mismo día.

⚠️ **`.firebaserc` no es el único sitio.** El CLI guarda además cuál es el
proyecto **activo por carpeta**, fuera del repositorio, y ese manda sobre el
`default` del fichero. Editar `.firebaserc` no lo cambia. Para comprobarlo y
corregirlo:

```bash
firebase use          # dice a dónde irían los comandos sin --project
firebase use dev      # lo devuelve a desarrollo
```

⚠️ **El `fileReplacements` estuvo invertido hasta el 28 de agosto de 2026**: la
configuración `production` metía el fichero de desarrollo. Con un solo proyecto
no se notaba; con dos, `master` habría desplegado la web de producción contra la
base de datos de desarrollo. Si tocas `angular.json`, compruébalo con:

```bash
npm run build:prod && grep -o 'projectId:"[a-z-]*"' dist/velto-store/browser/*.js | head -1
```

- Commits en formato convencional (`feat:` / `fix:` / `docs:` / `refactor:`).
- No existe rama `main`.

⚠️ Merge a `master` = despliegue a **producción con datos reales**. Confirma antes.

### La región de las functions está en TRES sitios

`europe-west1`, junto a Firestore y Storage. Todo lo que corre allí está al lado
de sus datos; hasta el 28 de agosto de 2026 las functions vivían en
`us-central1` y cada PDF cruzaba el Atlántico dos veces, con datos personales de
contratos procesándose en Estados Unidos aunque se guardaran en Europa.

Si se cambia, se cambian **los tres a la vez** o algo deja de encontrarse:

1. `functions/src/global-options.ts` — `FUNCTIONS_REGION`, donde se despliegan.
2. `src/app/app.config.ts` — `getFunctions(getApp(), 'europe-west1')`. Sin el
   segundo argumento el SDK pide **us-central1**, y todos los callables fallan
   con un 404 que parece un problema de permisos y no lo es.
3. `firebase.json` — la región del rewrite `/d/**`. Esta viaja con el
   **hosting**, no con las functions: al mover la región los enlaces cortos
   dieron 404 hasta redesplegar hosting. Verificado ese día: 404 antes,
   `200 application/pdf` después.

⚠️ `setGlobalOptions` solo afecta a lo declarado **después** de llamarlo, y los
`export ... from` de `index.ts` evalúan sus módulos antes que cualquier
sentencia escrita en ese fichero. Por eso vive en su propio módulo importado en
la primera línea y no como una llamada suelta: ahí llegaría tarde y las
functions se desplegarían en la región por defecto sin que nadie se enterase.

### Los datos de producción YA SON REALES — se migra, no se borra

⚠️ **Vigente desde el 17 de septiembre de 2026.** Dorel avisó ese día de que la
empresa empieza a trabajar en real sobre `rentalcar-veltomobility`. Hasta
entonces regía la regla contraria —datos desechables, nada de parches de
compatibilidad— y esta sección se escribió desde el principio para ser
sustituida el día que llegara este aviso. Ha llegado.

Lo que había detrás de aquella regla sigue siendo cierto y por eso se cuenta:
**un parche de compatibilidad se escribe en un minuto y se arrastra durante
meses** (`tariffIncludesVat`), así que la forma de un documento se pensaba bien
y, si había que cambiarla, se borraba y se volvía a crear. Eso ya no está
disponible.

A partir de ahora, y esto es lo importante:

- **Los campos son solo aditivos.** Uno nuevo nace opcional y con su valor por
  defecto resuelto **al leer**, no rellenando la colección entera.
- **Nunca se renombra en sitio.** Renombrar es escribir el nuevo, migrar y
  borrar el viejo, **en despliegues separados**: entre el primero y el último
  hay clientes usando la aplicación, y un móvil con la pestaña abierta desde
  ayer sigue ejecutando el bundle anterior.
- **Nada de borrar colecciones en producción.** Lo del 17 de septiembre fue el
  último; después de él hay reservas y clientes de verdad.
- **Se prueba en `velto-store`, no en producción.** Mientras los datos fueron
  desechables estuvo permitido ensuciar producción para probar, y ya no lo está:
  una reserva de prueba entre las reales es una reserva que alguien atenderá.
- **Un cambio de forma se prueba contra una copia**, no contra la base viva. Las
  copias diarias y el PITR están activos desde el 11 de septiembre; el
  procedimiento, en [docs/copias-de-seguridad.md](docs/copias-de-seguridad.md).

⚠️ **Y lo que no se puede migrar hacia atrás es lo congelado.** Los snapshots
—`pricingSnapshot`, `ownerShareSnapshot`, `clientSnapshot`, el del contrato— son
histórico: si el modelo cambia, los antiguos **se quedan como están**, y el
código nuevo tiene que saber leerlos. Eso no es un parche de compatibilidad, es
la razón de ser de un snapshot.

⚠️ **La facturación va a ser la primera excepción, y ya está aprobada** (N-18, 8
de septiembre de 2026). Una factura emitida **no se borra ni se edita nunca**:
un error se corrige con una factura rectificativa, y el número consumido queda
consumido aunque la operación se anule. A partir de 2027 va además encadenada
por huella SHA-256, así que borrar una rompe la cadena de todas las siguientes.

Es decir: `invoices` nacerá con `create` permitido y **`update` y `delete`
denegados a todo el mundo, administrador incluido** —como ya ocurre con los
contratos firmados—, y con la forma del registro fijada desde la primera factura
porque después no se puede reconstruir. El análisis, con las fuentes del BOE y
de la AEAT, está en [docs/facturacion.md](docs/facturacion.md).

⚠️ **Y la inmutabilidad tiene un límite que costó descubrir: lo que se congela
no se puede corregir, ni siquiera cuando la AEAT lo rechaza.** El registro de
facturación se guardaba entero dentro de la factura, así que un registro
rechazado —por un fallo del código, no del dato— no había forma de arreglarlo, y
como todo lo que viene detrás encadena con su huella, la facturación se quedaba
parada sin salida. Por eso el registro se **reconstruye al enviar**
(`verifactu-rebuild.ts`) y la huella se **comprueba**, no se copia: la factura
sigue siendo inmutable, y lo que puede cambiar es solo cómo se declara algo que
no entra en la huella. Ver «El registro que se manda» más abajo.

## Estructura

Alias de path definidos en `tsconfig.json` — **úsalos siempre** en vez de rutas relativas largas:

```
@app/*      → src/app/*
@core/*     → src/app/core/*
@shared/*   → src/app/shared/*
@features/* → src/app/features/*
@layout/*   → src/app/layout/*
@env/*      → src/environments/*
```

```
src/app/
├── core/
│   ├── auth/auth.service.ts          # Firebase Auth + autorización vía Firestore
│   ├── config/brand.config.ts
│   ├── firebase/storage.service.ts
│   ├── guards/                       # auth.guard.ts, public.guard.ts
│   ├── i18n/translate.service.ts
│   ├── search/global-search.service.ts
│   └── theme/theme.service.ts
├── features/                         # cada uno con pages/ + services/ + components/
│   ├── calendar/  clients/  contracts/  dashboard/  expenses/
│   ├── inspections/  payments/  reports/  reservations/
│   ├── settings/  vehicles/
├── layout/private-layout/
├── login/
└── shared/
    ├── components/                   # global-search, icon, image-gallery,
    │                                 # language-selector, photo-upload-buttons,
    │                                 # reservation-timeline, signature-pad
    ├── models/                       # client, contract, inspection, payment,
    │                                 # reservation, vehicle, authorized-user
    ├── pipes/translate.pipe.ts
    └── utils/                        # ver "Lógica de negocio"

functions/src/
├── admin-guard.ts                    # init lazy del admin SDK
├── company-config.ts                 # datos de empresa, leídos en cada llamada
├── redsys.ts                         # createRedsysPaymentLink + webhook
├── public-url.ts                     # el dominio que ve el cliente, en un solo sitio
├── contracts/                        # generateContractPdf, signingLink,
│                                     # getContractForSigning, signContract,
│                                     # sendSignedContractEmail, clauses, pdf,
│                                     # sign-pdf, verification + qr (el CSV)
├── documents/                        # presupuesto y justificante de reserva
│                                     # (documents-pdf, storage, locator,
│                                     # documentLink, los 2 callables)
└── invoices/                         # factura, rectificativa (issueInvoice),
                                      # proforma y recibo de cobro. hash.ts es
                                      # la cadena de huellas; receipt-core.ts,
                                      # qué cobro admite recibo
```

**Ya no queda ningún placeholder**: Gastos y Ajustes se construyeron el 4 de septiembre de 2026.

⚠️ **Y ya no queda andamio tampoco.** El 2 de octubre de 2026 se borraron tres
piezas de los primeros días que **no llamaba nadie**: `home/home.component.ts`
—una pantalla de «estado de Firebase» con colores de Tailwind que no estaba ni
enrutada—, el `FirebaseStatusService` que la alimentaba, y
`core/firebase/firestore.service.ts`, un envoltorio genérico de Firestore que
quedó huérfano en cuanto cada feature se hizo su propio servicio. Esta misma
lista los nombraba, así que **la estructura escrita aquí describía ficheros que
ya no servían para nada**: si borras algo de `src/app`, mira si está en este
árbol.

## Lógica de negocio

### El workflow es la única fuente de verdad

`src/app/shared/utils/reservation-workflow.util.ts` (19 KB) define el orden canónico del alquiler:

```
Presupuesto → Reserva → Cliente → Pago señal → Contrato PDF
  → Link de firma → Firma cliente → Pago resto + fianza
  → Entrega (inspección) → Devolución (inspección)
  → Cargos extra + fianza → Cierre
```

`canStartPickup`, `canStartReturn`, `canCloseReservation`, etc. son **la única autoridad**. La UI los usa para deshabilitar botones y los servicios los invocan antes de mutar estado (defensa en profundidad). No dupliques estas reglas en componentes.

Para saltarse un paso hay que llamar `buildWorkflowException(action, reason, createdBy)` con motivo obligatorio (mín. 3 caracteres), que se persiste en `reservation.workflowExceptions[]`.

⚠️ **La ENTREGA A CRÉDITO se hace por aquí, y es un caso de negocio, no un
apaño.** Hay clientes —los de la agencia— que se llevan el coche sin pagar y
pagan al terminar: «Saltar este paso» sobre `startPickup` con su motivo. La deuda
sigue viva (`rentalDebtOf()` en el panel) y `canCloseReservation()` no deja cerrar
hasta cobrarla. **No hay bandera de «cliente a crédito» que deje pasar el guard
sola, y no debe haberla**: convertiría la excepción en el camino normal y borraría
la decisión por alquiler, que es lo único que permite saber después cuántos coches
salieron sin cobrar. Mismo razonamiento que `canCreateReservationForClient()`.

⚠️ **Los motivos sugeridos van por lo que BLOQUEA, no por la acción**
(`skipReasonSuggestions()`, 27 de noviembre de 2026). `canStartPickup()` deniega
por cuatro razones en orden —firma, señal, resto, fianza—, así que indexar por la
acción pondría «Contrato firmado en papel» a un clic cuando lo que falta es el
dinero: una frase **falsa**, firmada con nombre y fecha, sobre por qué salió un
coche sin cobrar. Y **no se rellenan solos**: hay que pulsarlos, por la misma
razón que `suggestExtraKmCharge()` no rellena el importe — *«si se me olvida lo
guardo sin querer»*. `closeReservation` no lleva ninguno: cerrar sin cobrar es
dejar de esperar ese dinero, y eso no merece un atajo.

⚠️ **`canCreateReservationForClient()` no admite excepción.** Un cliente `blocked` no puede
tener reserva nueva, y punto: saltarse un paso es un atajo operativo, pero alquilar a alguien
a quien has bloqueado es una decisión sobre ese cliente y se toma en su ficha, cambiándole el
nivel de confianza. `risk` no bloquea; solo avisa vía `clientTrustWarning()`.

⚠️ **Una inspección que EXISTE no es una inspección HECHA.** La primera foto que
se sube crea el documento en Firestore con `status: 'draft'`, así que la pregunta
buena es siempre `status === 'completed'` y nunca `!!inspection`. Los guards
—`canStartReturn()`, `canCloseReservation()`— lo hacían bien desde siempre; el
**timeline** y la **ficha de la reserva** preguntaban por la existencia, y eso
dejaba una entrega a medias contada como hecha: la reserva parecía entregada sin
kilómetros, sin combustible y sin checklist, y **sin ningún botón para volver al
parte**, porque el de empezar vivía en el `@else` que ya no se pintaba.
No es un caso raro: Android puede matar la pestaña mientras la cámara está
abierta, que es lo que `FormDraftService` existe para sobrevivir.

Corregido el 24 de septiembre de 2026, y de ahí salen tres cosas que conviene
llevarse:

- **La ficha tiene TRES ramas y no dos** —hecha, a medias, sin empezar—, porque
  caer al `@else` del borrador habría dicho «No hay parte de entrega» teniéndolo.
  El texto y el hecho se deciden juntos, también aquí.
- **A medias no se ofrece el PDF del parte.** Ese papel acredita en qué estado
  salió el coche; a medias no acredita nada que se le pueda enseñar al cliente.
- **Continuar es el MISMO botón que empezar** (`startPickup()`): la ruta es la
  misma y el formulario ya recuperaba el borrador. Lo que faltaba era ofrecerlo.

⚠️ **Y el respaldo del timeline al estado de la reserva tiene que estar en los
DOS hitos.** Estaba escrito solo en la entrega, así que una reserva `returned`
sin inspecciones cargadas —las tarjetas del panel, que no las cargan— enseñaba
los dos pasos sin dar. El estado solo se mueve al **completar** el parte, así que
como respaldo dice la verdad; lo que no vale es tenerlo en uno y no en el otro.

### `reservation-edit.util.ts` es la única autoridad sobre qué se puede CAMBIAR

Lo que el workflow es a «qué pasos se pueden dar», este util lo es a «qué campos
de una reserva ya creada se pueden tocar y cuándo». La pantalla apaga o explica
cada campo preguntándole, y `editReservation()` le pregunta lo mismo antes de
escribir.

⚠️ **La decisión es POR CAMPO, y ese es el motivo de que exista.** Las
restricciones no se parecen: la fecha de **devolución** se mueve con el coche ya
entregado —una prórroga es el caso más normal del negocio— y la de **recogida**
no, porque el coche ya salió y la fecha real está en el parte de entrega. Un
único «¿se puede editar esta reserva?» tendría que contestar lo más restrictivo
para todos, y entonces no se podría prorrogar nada.

⚠️ **El lugar de entrega y el de devolución se editan desde el 23 de septiembre
de 2026** (`locations`), y hasta ese día **no se podían corregir en ninguna
parte**. Mientras el asistente los dejaba casi siempre vacíos era inocuo —lo que
no se rellenaba no se imprimía—, pero ese mismo día nacieron con un texto por
defecto (`APP_DEFAULTS.DEFAULT_RENTAL_LOCATION`), así que **todas** las reservas
nuevas llevan una frase impresa en el presupuesto, el justificante y el contrato,
y el único arreglo de un error habría sido la consola de Firestore. Van en la
lista de campos **impresos** de `requiresNewContract()`, como debe ser: un
contrato firmado que manda al cliente a otro sitio ya no dice la verdad.

⚠️ **El dinero se decide mirando `payments`, no `paymentSummary`.** La copia de
la reserva se queda vieja y **responde `0` en vez de fallar**: con ella, una
fianza ya cobrada parecería editable. Y se mide **movimiento, no saldo**
(`movedOn`): una fianza cobrada y devuelta entera deja un neto de 0, pero al
cliente se le cobraron 150 € y cambiar después el importe exigido dejaría la
reserva diciendo otra cosa. Es justo lo contrario de `sumPaid()`, que sí resta —
aquella contesta cuánto entró, y esta si ha pasado algo.

⚠️ **La señal y el resto se reparten sin mover el total**
(`redistributeInitialPayment`). Bajar la señal de 50 a 30 sube el resto a 272,50:
los 20 € no desaparecen. Con dos campos sueltos, olvidar subir el resto dejaría
la reserva debiendo 20 € menos de lo que vale el alquiler, y se podría cerrar
cobrando de menos sin que nada avisara.

⚠️ **La reserva y sus filas de cobro se reescriben en el MISMO `writeBatch`**,
por lo mismo que al crearla: separadas, un fallo entre medias deja una reserva
que dice valer 302,50 € y unas filas que piden 250 — y las dos cifras se enseñan
en pantallas distintas, así que nadie se entera.

⚠️ **Y un campo que llega igual que estaba no es un cambio.** Abrir el formulario
de una reserva con la fianza cobrada y guardarlo sin tocar nada fallaría con «la
fianza ya está cobrada», porque el importe viaja en la petición aunque nadie lo
escribiera. Ojo con el precio: «sin precio acordado» **no es lo mismo que** el
neto de la tarifa, y compararlo contra `netPrice` marcaba un cambio de precio que
no existía. Lo resuelve `agreedNetPriceOf()`, que usan el formulario y el
servicio para que las dos preguntas sean la misma.

### Un contrato firmado se ARCHIVA, nunca se pisa

Cuando cambia algo que el PDF imprime —el cliente, las fechas, el precio, la
fianza o los conductores—, el contrato firmado deja de decir la verdad y hay que
rehacerlo. **No se borra**: `firestore.rules` deniega `delete` en `contracts`
incluso al administrador, y con razón. Se copia entero a
`contracts/{reservaId}-v{n}` con estado `superseded` —su PDF firmado, su huella
y su código de verificación— y el vigente se rehace limpio. Misma idea que la
factura rectificativa: un error no se borra, se corrige con un documento nuevo.

⚠️ **`generateContractPdf` escribía con `set(merge: true)` sin mirar el
estado**, así que llamar al callable sobre una reserva ya firmada dejaba el
documento en `generated` con un `pdfUrl` nuevo y los campos de la firma colgando
de un fichero que ya no era ese. La pantalla lo impedía (`canGenerateContract`
deniega si `signed`), pero eso es la interfaz, no la seguridad. Ahora el backend
se niega sin `supersede: true` y sin motivo.

⚠️ **Lo de la firma anterior hay que BORRARLO a mano** al rehacer. `merge: true`
conserva lo que no se nombre, así que el contrato nuevo nacía con el `signedAt`,
la huella y el código de verificación del anterior pegados encima.

⚠️ **Y `superseded` tiene que ser un estado PROPIO en la verificación pública.**
Cayendo en `unknown`, el QR del papel del cliente respondía «No encontrado» — se
le decía que su contrato no existe, que es lo contrario de lo que pasó y lo único
que archivarlo tenía que evitar. Tampoco vale devolverlo como `valid`: el papel
ya no es el acuerdo vigente. Se le dicen las dos cosas.

⚠️ **`getContractByReservation` descarta lo sustituido ANTES de ordenar.** El
archivo copia el documento entero, `createdAt` incluido, así que empata con el
vigente: ordenar por fecha y quedarse con el primero devolvería uno de los dos al
azar.

#### Y el archivado conservaba los DATOS y no los FICHEROS (M-65)

⚠️ **Hasta el 30 de noviembre de 2026, archivar copiaba el documento de
Firestore y dejaba los ficheros donde estaban.** Las rutas de Storage son fijas
por reserva, así que el contrato nuevo acababa pisando los del anterior — y lo
que se perdía no era solo el papel: la `signedPdfSha256` archivada dejaba de
cuadrar con lo que hubiera en esa ruta, que es justo lo que esa huella existe
para poder afirmar.

**Son TRES objetos y no uno**, que es la parte que la lista de pendientes no
decía:

| fichero | quién lo pisa |
|---|---|
| `contract-original.pdf` | la **propia** llamada de sustitución, al subir el PDF nuevo |
| `contract-signed.pdf` | la firma del contrato nuevo |
| `signature.png` | esa misma firma — el trazo manuscrito del cliente |

⚠️ **Y la copia va ANTES de componer el PDF, doscientas líneas por encima del
bloque de archivado.** Ese es el detalle que hace que un arreglo escrito «donde
toca» no sirva: el `file.save()` del PDF nuevo escribe sobre
`contract-original.pdf` mucho antes de que el bloque «9 bis» se ejecute, así que
allí ya se copiaría el fichero nuevo. Hoy el id `-v{n}` y las tres copias se
resuelven justo después de los guards.

⚠️ **Un fallo al copiar ABORTA la sustitución**, al revés que en el borrado de
carpetas —donde «un fichero que se resista no aborta»—. Allí el objetivo es
quitar y quedarse corto deja un huérfano; aquí el objetivo es **conservar**, y
seguir pisaría el contrato firmado sin haberlo copiado. En ese punto no se ha
escrito nada, así que el contrato sigue entero y se puede reintentar — y el
mensaje lo dice (`contracts.errors.archiveFailed`). La excepción es un objeto que
**no está**: se registra y se salta, porque abortar dejaría un contrato antiguo
—uno de antes de que existiera `signature.png`— imposible de sustituir para
siempre.

⚠️ **El token de descarga hay que ESCRIBIRLO en la copia.** `copy()` es un
rewrite de servidor a servidor —los bytes son idénticos, que es lo que mantiene
válida la huella, y por eso no vale un `download()` + `save()`— y hereda el
`contentType` y el `contentDisposition`, o sea el nombre con matrícula y cliente.
Lo que no se puede dar por hecho es el token: sin
`firebaseStorageDownloadTokens`, el SDK del frontend no compone ninguna URL y la
ficha del archivado se queda sin su botón. Se le pone uno **nuevo**: el del
origen está a punto de reescribirse.

⚠️ **Y al sustituir hay que borrar de la RESERVA lo que el contrato borra de sí
mismo.** Era el cuarto sitio que se olvidaba: arriba se limpian los once campos
de la firma del contrato, pero la reserva guarda su propia copia de **cuatro** de
ellos —`emailedAt`, `signedAt`, `signedPdfUrl` y `signingUrl`— y
`set(merge: true)` **funde** los mapas anidados.

El que se nota es `emailedAt`: el sobre de «correo enviado» seguía diciendo que el
contrato se le mandó al cliente teniendo delante uno nuevo y sin firmar. Los
otros tres **no los lee nadie hoy** y se borran igual: `signedAt` afirmaría la
fecha de una firma anulada y `signedPdfUrl` apuntaría al PDF **sustituido** con su
token vivo. No se dejan por «no tienen lector» —el primero que pinte un «firmado
el …» en la tarjeta de la reserva heredaría la mentira, igual que pasó con el
sobre—: el mapa se cierra entero o el mecanismo se queda intacto para el
siguiente campo.

**Comprobado de punta a punta en desarrollo el 30 de noviembre de 2026**, con dos
sustituciones reales: los tres ficheros aparecen bajo `v1/` con los bytes
idénticos **siete segundos antes** de que el nuevo pisara la ruta fija, el
documento `-v1` apunta ahí, y el SHA-256 del PDF archivado descargado coincide
con su `signedPdfSha256`. La geometría de las rutas y la composición de la URL
viven aparte y con tests en
[archive-paths.ts](functions/src/contracts/archive-paths.ts), por lo mismo que
`qrRects()`: una ruta mal compuesta sube el fichero a otro sitio sin error, y un
`encodeURIComponent` olvidado da una URL que parece buena y contesta 404.

⚠️ **Lo que esto NO arregla son los contratos ya sustituidos.** No hay ninguno
—N-45 se decidió que no— y por eso se pudo hacer antes del primero. Después de
una sustitución, el fichero ya está pisado y lo único que queda es la generación
antigua del objeto.

### `pricing.util.ts` es la única autoridad sobre el precio

`resolveRentalPrice()` resuelve los tres escalones en orden — tarifa → descuento de
fidelidad del cliente → precio acordado a mano — y devuelve cada tramo por separado.
La usan el asistente de creación y `reservation.service.ts`, que **recalcula** en vez de
fiarse de la cifra que enseñó la UI. No dupliques la aritmética en un componente.

⚠️ **Un precio acordado a mano DEROGA el descuento de fidelidad**, no se apila
sobre él. Decisión de Dorel del 19 de septiembre de 2026, y el motivo salía
impreso en un contrato de verdad:

```
Importe alquiler (tarifa):   60,00 €
Descuento fidelidad (5 %):   -3,00 €
Ajuste acordado:             +3,00 €
```

Aritméticamente impecable y comercialmente absurdo: al cliente se le enseña un
descuento y su devolución inmediata. Y **no es un caso raro**: sale siempre que
el precio pactado coincide con la tarifa, que es lo más normal al cerrar en un
número redondo. Ahora el ajuste se mide contra la **tarifa**, así que ese
contrato no imprime ninguna línea y dice 60,00 €; y un trato cerrado en 50 €
imprime una sola línea de −10,00 €, que es lo que de verdad pasó.

⚠️ **No mueve ni un céntimo.** `netPrice` sigue siendo el precio acordado pase lo
que pase; lo único que cambia es **cómo se descompone** para explicarlo. Por eso
fue seguro hacerlo con reservas vivas: ningún alquiler vale distinto después.

⚠️ **El porcentaje SÍ se conserva** en `loyaltyDiscountPercent`. Se renuncia al
dinero, no al dato: dentro de seis meses hay que poder decir que ese cliente
tenía un 5 % y que aun así se cerró en 60.

⚠️ **La DETECCIÓN del override sigue comparando contra el precio con descuento**,
y tiene que ser así: teclear los 57 € que la pantalla ya ofrecía no es negociar,
es aceptar la tarifa con su descuento — y ahí el descuento se aplica entero.

⚠️ **Y por eso hizo falta `pricingSnapshot.priceOverridden`.** Desde que el
ajuste se mide contra la tarifa, pactar justo la tarifa da un ajuste de **0**,
indistinguible de «no se pactó nada». `agreedNetPriceOf()` usaba precisamente
`manualAdjustment` como marcador, así que editar una fecha habría recalculado
desde la tarifa con descuento y **se habrían perdido los 60 € acordados**. El
campo es opcional y aditivo; para las reservas anteriores sigue valiendo
`manualAdjustment`, que bajo la regla vieja solo era 0 cuando no hubo precio a
mano.

#### Los tramos tienen que cubrir de 1 a infinito, o el coche se alquila gratis

⚠️ **Un hueco entre tramos da `basePrice: 0` y no falla nada.** Con los tramos
`1-1` y `3-5`, un alquiler de **2 días** no encuentra regla,
`findPricingRuleByDays()` devuelve `null`, `calculateBasePrice()` contesta 0, la
reserva se crea, el contrato se genera y el coche sale a la calle **gratis**. Lo
mismo si el último tramo lleva `maxDays`: todo cuadra hasta el día 30 y el
alquiler de 31 sale a cero. Y las reglas se editan a mano en la ficha del coche.

Por eso `validatePricingRules()` exige **empezar en el día 1, encadenar sin
huecos y terminar en un tramo abierto** (`maxDays: null`). No es una preferencia
de forma: es lo único que impide que `findPricingRuleByDays()` conteste `null`.
⚠️ **`minimumRentalDays` SE RETIRÓ el 1 de diciembre de 2026.** Decisión de
Dorel: *«desactivamos avisos del mínimo. si alguien quiere un día, pues lo
concedemos sin problema. si quieres desactiva del backoffice esta opción de
mínimos de días para ser coherente»*. Ya no está en el formulario del coche, ni
en su ficha, ni en la tabla de datos de la web; el campo **se conserva en los
documentos** —los de Firestore son solo aditivos— y el formulario se lo sigue
pasando a `validatePricingRules()` mientras quede algún coche cuya tabla empiece
después del día 1, o su ficha no se podría guardar ni para cambiar una foto.

⚠️ **No decidía casi nada, y lo poco que decidía era al revés de lo que parece:**
era el **permiso** para que la tabla de tramos empezara después del día 1, o sea
para que existiera un coche inalquilable por un día. Nadie lo comprobaba al
crear una reserva.

⚠️ **Y por eso quitarlo NO basta: lo que impide alquilar un día es la TABLA.**
Si los tramos empiezan en el 2 o en el 3, un alquiler más corto no encuentra
tarifa y las cuatro capas lo paran — el mínimo se acaba exigiendo por el precio
y no por el campo. Medido en producción el 1 de diciembre de 2026 con la API
pública: **el Ford Custom no sale a 1 día y sí a 2**, por 200,95 €. Para
concederle un día hay que bajar a 1 el `minDays` de su primer tramo, y eso **no
mueve ningún precio**: la base de la curva es el `pricePerDay` de ese tramo y no
cambia.

⚠️ **Mientras tanto, la ficha del Ford anunciaba «Alquiler mínimo · 3 días» y la
web vendía 2.** Esa fila se retiró por eso: era una afirmación pública que la
propia web incumplía. Lo que **se queda** es el mensaje «Este coche se alquila a
partir de N días» cuando el backend no devuelve coche, porque es lo único que
evita decirle al cliente la frase falsa «esas fechas acaban de ocuparse» de un
rango que no está ocupado.

⚠️ **Y esos errores se pintaban en rojo sin impedir NADA** hasta el 24 de
septiembre de 2026 —tampoco los que ya existían: solapes, precio 0, rango
invertido—. Un formulario que marca en rojo y deja guardar es peor que uno que no
avisa, porque el operador da por hecho que algo lo habría parado. Ahora entran en
`problems`, que es el mecanismo de la casa.

⚠️ **Hacen falta TRES capas, porque un coche ya guardado sigue roto.** La
validación impide que nazcan tarifas con hueco, pero no arregla las que ya
estaban: el buscador marca el coche **no disponible con su motivo** —sin eso
salía a 0,00 € y, al ordenar por precio, **el primero de la lista**, o sea el más
barato de todos— y `createReservationWithClient()` y el recálculo de
`editReservation()` se niegan. En la edición duele más: una prórroga hasta una
duración sin tramo reescribiría a 0 el `pricingSnapshot` de un alquiler que ya
tenía precio.

#### Lo que se ANUNCIA nunca puede quedar por debajo de lo que se COBRA

⚠️ **Es una sola regla y el 8 de octubre de 2026 se incumplía por los dos
lados.** La dijo Dorel así: *«imagínate que un abogado que ve la web se pone a
buscar fallos para poder demandarme por precios engañosos; lo que me importa de
verdad es el precio desde que sea real y que se pueda cumplir realmente. Incluso
prefiero cobrar un poquito menos de lo que anuncio»*. De ahí salen las tres
direcciones de redondeo que hoy conviven, que **parecen incoherentes y dicen lo
mismo**:

| Cifra | Redondeo | Por qué |
|---|---|---|
| el **total** de un presupuesto concreto | a `,95` **hacia abajo** | el cliente paga menos que la tarifa: es un regalo, nunca una promesa incumplida |
| el **«desde X €/día»** de una ficha | a `,95` **hacia arriba** | afirma un **mínimo**: por debajo anuncia un precio que no existe |
| el **precio prometido** al convertir | se acuerda como **techo** | ya se le dijo una cifra al cliente, y la reserva no puede pedir más |
| el **total del backoffice**, si el coche está publicado | a `,95` **hacia abajo** | es el mismo coche del escaparate: no puede costar más por teléfono |

⚠️ **Esa última fila es del 5 de noviembre de 2026, y hasta ese día el
backoffice cobraba por encima de lo anunciado en el 99 % de los casos.** La
curva de precios es **idéntica** en los dos lados —0 divergencias en 18.090
combinaciones—; lo que no lo era es el último paso: `aTerminacion()` vivía
**solo** en `functions/src/public/core.ts` y el asistente cobraba el céntimo
exacto de la curva. El Megane de un día se publica a **53,95 €** y el asistente
proponía **54,45 €**; el Duster de siete, 337,95 frente a 338,80.

Lo único que lo corregía era `promisedPriceCeiling()`, y solo se dispara
entrando por «Convertir en reserva» con `quotedNet` en la URL. **El cliente que
ve el precio en la web y LLAMA** —que es lo que la web le pide— no deja
solicitud, así que el operador creaba la reserva desde cero y nada en la
pantalla decía que a ese cliente ya se le había anunciado otra cifra.

Lo resuelve `netoDeEscaparate()` en `pricing.util.ts`, y tiene tres decisiones
que no son adorno:

- ⚠️ **Va en la TARIFA, no como precio acordado**, y ahí está casi todo.
  Inyectado por `agreedPrice`, el neto dejaría de coincidir con
  `discountedPrice` y entonces `priceOverridden` sería **true en todas** las
  reservas: el contrato imprimiría una línea de «Ajuste acordado −0,70 €» que
  nadie pactó, y un empleado sin permiso `editPricing` **no podría crear ni una
  reserva**. Siendo parte de la tarifa, los cuatro consumidores —pantalla, PDF
  del presupuesto, creación y edición— dicen lo mismo sin que nadie se acuerde.
- ⚠️ **Solo con `publicEnabled`.** A nadie se le anunció nada de un coche que no
  está en el escaparate: ahí bajar el precio sería un regalo sin motivo.
- ⚠️ **El descuento de fidelidad se aplica DESPUÉS**, sobre la tarifa ya
  terminada. La web cotiza sin saber quién es el cliente, así que lo anunciado
  es el precio sin descuento y quien lo tenga paga menos por los dos lados.

⚠️ **Y `aTerminacion()` está ahora DUPLICADA**, como el IVA y la curva: si
cambia en `functions/src/public/core.ts`, cambia en `pricing.util.ts`. Los dos
tests afirman los mismos casos a propósito — es lo único que impide que
diverjan.

⚠️ **Mueve la base del reparto con el dueño de un coche cedido**, hasta unos
0,82 €, porque `owner-share.util.ts` reparte sobre `pricingSnapshot.netPrice`.
Es poco y es dinero de un tercero, así que se dice: fue parte de la decisión,
no un efecto colateral. **No es retroactivo**: las reservas ya creadas llevan su
cifra congelada.

⚠️ **El «desde» anunciaba por debajo en los CINCO coches publicados.** La ficha
del Kadjar decía «desde 32,95 €/día en alquileres de 31 días o más» y el alquiler
más barato de ese coche sale a **33,27**. Entre 0,27 y 0,50 € al día, y da igual:
la cifra tenía que poderse cumplir. Lo arregla `publicPriceDesde()` con
`aTerminacionArriba()`, y lo que lo vigila es un test de propiedad que recorre
tres tablas de tarifas × duraciones de 1 a 120 días — **comprobado con su
control**: volviendo a `publicPrice` falla con «con 16 días se cobran 41,50 €/día
y se anuncian 40,95».

⚠️ **Y convertir una solicitud cobraba 0,57 € MÁS de lo prometido.** La web
redondea el total a la baja y esa cifra es la que el cliente vio, la que se
congela en `quoteSnapshot` y la que sale en el correo; el asistente
**recalculaba desde la curva** y salía al céntimo. Con el Kadjar a 31 días, la
web prometía **1.030,95 €** y la reserva nacía pidiendo **1.031,52 €**. Lo
resuelve `promisedPriceCeiling()`, y hay tres cosas suyas que no son adorno:

- **Es un TECHO, no una tarifa.** La web cotiza sin saber quién es el cliente, así
  que no puede aplicar el descuento de fidelidad. Si al convertir resulta que lo
  tiene y su tarifa queda por debajo, **manda la tarifa**: a un cliente fiel no se
  le cobra más por haber pedido hora por la web.
- **Devuelve `null` cuando la tarifa ya cumple**, que es el caso normal. Forzar el
  precio acordado sin que nadie pactara nada imprimiría una línea de ajuste en el
  contrato.
- **Caduca al cambiar de coche o de fechas**, como un precio acordado, y
  **sobrevive al cambio de cliente**, al revés que él. Aquél se pactó contra una
  base que el descuento acaba de mover; éste es una cifra que ya se dijo y que no
  depende de quién sea.

⚠️ **Y la pantalla lo DICE.** El campo sale por debajo de la tarifa con el botón
de «volver al calculado» tres líneas más abajo: sin la frase, el operador lo
devuelve a la tarifa creyendo corregir un error y le cobra al cliente más de lo
que la web le dijo.

⚠️ **Y el «desde» tampoco estaba en el día que decía.** `sueloPorDia()` lo
calculaba donde empieza el **último tramo**, y eso es falso para cualquier coche
cuya tabla termine antes del 31: la curva **sigue bajando** hasta
`LONG_STAY_FROM_DAYS` y solo a partir de ahí es plana, así que el mínimo de
verdad es `base × LONG_STAY_RATE_FACTOR`. El Peugeot 3008 —último tramo en el
día 16— publicaba «desde 59,95 €/día en alquileres de 16 días o más» y ese coche
baja a **47,80**.

Esto **no incumplía nada** —anunciaba de más, o sea cobrando menos de lo
prometido— y por eso no saltó con lo demás. Lo que fallaba es la palabra
«desde», que afirma un mínimo, y que el coche parecía un 25 % más caro de lo que
es justo en el número con el que se compara una flota. Con el último tramo
**más allá** del 31 manda el tramo: la curva cobra lo mismo, pero prometer «desde
31 días» cuando la ficha dice 45 sería anunciar una duración que ella misma
contradice.

⚠️ **Aquí ponía que el céntimo de holgura «no se persigue» porque cae del lado
seguro, y era FALSO: caía del otro en el 9,57 % de los casos.** El neto del
`quoteSnapshot` se reconstruye desde el bruto ya redondeado, y aquella división
usaba `roundMoney()`, que redondea al céntimo **más cercano**: cuando la
fracción llega a 0,5 el neto **sube**, y al volver a multiplicar por 1,21 el
total se pasa un céntimo por encima del anunciado. Medido sobre 18.090
combinaciones el 4 de noviembre de 2026: **1.731 sobrecobraban**. El Peugeot
3008 a 31 días se promete en 1.480,95 € y la reserva nacía pidiendo 1.480,96 €.

No es un céntimo cualquiera: va justo en la dirección que la regla de arriba
prohíbe. Y llegaba a tres sitios, porque ese neto es el que se congela: el PDF
del **presupuesto** —`vatBreakdownOf()` recompone el total desde el neto e
**ignora `finalPrice`**—, el techo del asistente y el aviso que lee el operador.

Lo resuelve `netoQueNoSePasa()` en `functions/src/public/core.ts`: el **mayor**
neto cuyo `addVat()` no se pasa del bruto. Dos cosas suyas:

- **Se ajusta contra `addVat()`, no contra la división.** Es ella quien decide
  el total que se va a cobrar, con su propio redondeo; preguntarle a la
  aritmética deja el céntimo al azar. Primero se baja hasta cumplir y después se
  sube todo lo que se pueda, porque cobrar de menos es el lado seguro pero
  regalar un céntimo sin necesidad no es el objetivo: así el bruto se reconstruye
  **exacto en más del 90 %** de los casos.
- ⚠️ **Y hace falta la gemela en la app**, `netForPromisedGross()`, porque **un
  `quoteSnapshot` no se migra hacia atrás**: arreglar el origen no toca ni una
  de las solicitudes ya escritas. Por eso el techo se deriva del **bruto**
  —`quoteSnapshot.gross`, que es literalmente la cifra que el cliente vio— y no
  se lee el neto guardado. El bruto viaja ahora en la URL al convertir
  (`quotedGross`), y el neto se queda de respaldo.

Lo vigila un test de propiedad con su control, que es lo que lo hace creíble:
recorre cuatro tipos de IVA × la rejilla de importes afirmando que reconstruir
nunca se pasa, y aparte comprueba que **con el redondeo al más cercano sí se
pasaba**. Sin el control, el primero pasaría por no haber nada que cazar.

#### La tabla de tramos NO dice lo que se cobra, y por eso lleva el rango debajo

⚠️ **Desde la curva, el único importe de esa tabla que decide dinero es el del
primer tramo.** Los demás son orientativos, y se leen como tarifas porque lo
parecen: Dorel leyó «16-30 días: 30 €/día» en la ficha del Kadjar y dio por hecho
que un alquiler de 16 días salía a 30 — se cobran **37,42** el día 16 y **30,00**
el día 30. No era un fallo de cálculo: era la pantalla enseñando cinco números
que no son lo que parecen.

Ahora cada tramo lleva debajo lo que la curva cobra de verdad
(`curveRangeForTier()`), y se enseña el **rango** y no un número: dentro de un
tramo cada día vale distinto, que es toda la diferencia con los escalones de
antes. En el tramo abierto los dos extremos coinciden, porque a partir de
`LONG_STAY_FROM_DAYS` el precio por día es plano — ahí sí hay una tarifa, y es el
suelo del coche.

Dos convenciones distintas que conviene no confundir, y por eso los nombres son explícitos:

- `vatRate` es una **fracción** (`0.21`)
- `loyaltyDiscountPercent` es un **porcentaje** (`5`)

⚠️ **El precio de tarifa es NETO: el IVA se SUMA.** Un coche a 30 €/día son 30 € de base
y el cliente paga 36,30 €. Es lo contrario de como empezó la app, y es deliberado: el número
redondo es el que se negocia, y el cliente que no quiere factura paga exactamente ese neto.

`vatBreakdownOf()` parte siempre de `pricingSnapshot.netPrice`, **nunca de `finalPrice`**,
que es el derivado. El IVA se calcula por resta para que `base + vat` cuadre al céntimo.

El tipo sí se congela por reserva en `pricingSnapshot.vatRate`, para que una subida futura
del tipo general no mueva un contrato ya firmado.

#### Una reserva puede ir SIN IVA, y entonces los papeles no lo nombran

Decisión de Dorel del 18 de septiembre de 2026, y el caso es el que esta misma
sección ya describía: **el cliente que no va a pedir factura paga exactamente el
neto**. Ahora eso se puede pactar con una casilla —«Sin IVA», en el asistente y
en la edición de la reserva— en vez de a mano.

⚠️ **Lo único que se guarda es el tipo congelado a 0.** Se pensó en un campo
aparte (`vatExempt`) y sobra: dos datos para el mismo hecho son dos datos que
pueden discrepar, y el día que discrepen el contrato diría una cosa y el importe
otra. `resolveVatRate()` ya respeta el 0 en vez de caer al general, así que la
aritmética sale sola.

⚠️ **Y `chargesVat()` decide TEXTO, no aritmética.** Es toda su razón de ser: el
contrato, el presupuesto y el justificante **no mencionan el impuesto** cuando no
lo hay — ni la base imponible, ni la cuota, ni el «(no sujeta a IVA)» de la
fianza, ni el aviso del presupuesto que explica que el IVA se suma, ni la
enumeración de la cláusula de precio («…tasas aeroportuarias si las hubiere, IVA
aplicable y…»), que la recorta `withoutVatMentions()` en `clauses.ts`. Un IVA del
0 % impreso se lee como si algo hubiera fallado al calcularlo. Está duplicada en
`functions/src/contracts/pdf.ts`, como el resto de la aritmética del IVA.

⚠️ **El recorte de las cláusulas puede fallar EN SILENCIO**, porque es una
sustitución literal dentro de una frase legal larga: el día que alguien reescriba
la cláusula de precio, el fragmento deja de encontrarse y el contrato vuelve a
nombrar el impuesto sin que nada avise. Lo cubre `clauses-vat.spec.ts`, que lee
el articulado ya recortado en los tres idiomas y **comprueba también el control**
—que el articulado normal sí lo menciona—, o el test pasaría por no encontrar
nada que quitar. Y `layout.spec.ts` lo comprueba sobre los PDF reales: los tres
documentos × tres idiomas, con IVA y sin él.

⚠️ **Ausencia no es exención.** Una reserva antigua sin `vatRate` guardado lleva
IVA al tipo general; leerla como exenta dejaría de repercutirlo en contratos ya
firmados. Hay test de las dos cosas en los dos lados.

⚠️ **La factura NO hereda el 0.** Si un cliente de estos acaba pidiendo factura,
va en régimen general y el 0 % no se sostiene — y una factura emitida no se edita
ni se borra. El formulario propone el tipo general y **lo explica**: el total no
va a coincidir con lo que se cobró, y qué hacer con esa diferencia lo decide el
operador.

⚠️ **Cambiarlo obliga a rehacer el contrato** (`requiresNewContract`) y **no se
puede tocar con parte del alquiler ya cobrada**: mover el total cuando las filas
de cobro ya llevan dinero dentro dejaría la reserva pidiendo una cifra distinta
de la que entró.

⚠️ **Y salió a la luz un tipo que se calculaba con un número y se guardaba con
otro.** `resolveRentalPrice()` se llamaba **sin su cuarto argumento** en los dos
creadores de reservas y en el asistente, así que el precio se componía con el
21 % fijo de `DEFAULT_VAT_RATE` mientras el snapshot congelaba el tipo de
Ajustes. Con el general los dos coincidían de casualidad y no se notaba; bajando
el tipo en Ajustes, el contrato habría desglosado un IVA y cobrado otro. Ahora el
tipo viaja explícito, que es lo que además hace posible el 0.

> Hubo un `tariffIncludesVat` que congelaba también la **dirección**, porque las reservas
> anteriores al 27 de agosto de 2026 se guardaron con el IVA incluido. Se retiró el 28 de
> agosto, al borrar los datos de producción y empezar de cero: ya no existe ninguna reserva
> inclusiva. Si algún día vuelve a haberlas, el parche está en el historial de git.

La constante y la aritmética están **duplicadas en `functions/src/contracts/pdf.ts`** a
propósito: app y functions compilan con tsconfigs separados y no pueden compartir módulo.
Si cambia el tipo, se cambia en los dos sitios.

⚠️ **Y el TEXTO que describe la aritmética también cuenta.** El presupuesto decía «los
precios incluyen IVA» tres líneas debajo de un desglose que sumaba el 21 % a la base
(F-36, 7 de septiembre de 2026): otro resto de `tariffIncludesVat`, porque al corregir el
cálculo nadie tocó la frase que lo explicaba. No falla ningún test —los de maquetación
comprueban que el texto quepa, nunca que sea cierto— y solo se ve leyendo el PDF como lo
lee el cliente. Al cambiar una convención de dinero, **busca las frases, no solo las
fórmulas**.

⚠️ **Redondea el dinero derivado.** `108.9 - 50` es `58.900000000000006`: el asistente lo
enseñaba tal cual y lo sembraba así en la fila de pago. Todo importe calculado pasa por
`roundMoney()` antes de mostrarse o escribirse.

### Coches de colaborador: Velto alquila y factura, y reparte después

⚠️ **Un coche cedido no cambia quién alquila ni quién factura.** El cliente
recibe una factura de VELTO MOBILITY por el importe total, sea el coche propio o
de un tercero; el propietario no aparece en ninguna parte de cara al cliente. Lo
que hay detrás es otra relación: Velto le debe su parte por la cesión.

`owner-share.util.ts` es la única autoridad sobre la base del reparto: **el
alquiler sin IVA, y solo el alquiler**. Tres exclusiones, las tres con motivo:

- **El IVA no es de la empresa**, es de Hacienda. Repartirlo sería pagarle al
  propietario un porcentaje de un impuesto — hay test de que 100 y 121 no dan lo
  mismo, el mismo que protege las comisiones de captación.
- **La fianza es del cliente**, en custodia.
- **Los cargos extra son de Velto** (decisión de Dorel, 12 de septiembre de
  2026): cubren un coste o un perjuicio que pone la agencia.

⚠️ **El porcentaje vive en el coche**, con el del colaborador como propuesta —un
propietario puede ceder un utilitario y una furgoneta con repartos distintos— y
la reserva lo **congela** en `ownerShareSnapshot`, igual que el precio. Lo
congela `commitReservationWithPayments()`, que recibe el vehículo entero para que
**quien cree la reserva no pueda olvidarse**. La parte se **devenga al cerrar**
la reserva, cuando los importes ya son definitivos.

> Aquí ponía «ninguno de los **dos** creadores», y desde el 24 de septiembre de
> 2026 solo hay uno: `createReservationWithClient()`. El otro
> —`createReservation(vehicleId, clientId, …)`— no lo llamaba nadie y escribía el
> snapshot del cliente **vacío**, el descuento de fidelidad a **0** y sin
> comprobar si el cliente estaba bloqueado. Se borró. Ese reparto sí lo congelaba
> bien, porque lo hace `commitReservationWithPayments()` y los dos pasaban por
> ahí: exactamente lo que esta nota decía que protegía.

⚠️ **Y lo devengado se DERIVA de las reservas cerradas, no se guarda**
(`ownerShareAccruals()`, 12 de septiembre de 2026). Hay dos motivos y los dos
importan: una colección de devengos sería una segunda fuente de verdad para el
mismo euro —la reserva ya lleva su reparto y su precio congelados—, y sobre todo
**cerrar una reserva no pide ningún permiso** mientras `collaboratorSales` es de
administrador. Escribiendo el apunte al cerrar, el empleado que termina la
devolución en la calle vería fallar el cierre por permisos, o —peor— se tragaría
el error y el propietario no cobraría sin que nadie se enterase.

⚠️ **`unsettledAccruals()` quita lo ya liquidado, y sin eso se cuenta dos
veces.** Al liquidar, el reparto pasa a ser un `CollaboratorSale` con su importe
congelado; si la derivación siguiera contando esa reserva, el propietario
aparecería con el doble de lo que se le debe. El apunte se escribe **al
liquidar**, que siempre lo hace un administrador.

⚠️ **`saleForReservation()` exige el `kind`, y no es una firma incómoda por
gusto.** Una misma reserva puede tener los dos apuntes. Preguntando «¿esta
reserva ya está asignada?» a secas, el reparto de un coche cedido haría que la
comisión de captación de esa misma reserva se rechazara con «ya está asignada» —
justo lo que se separó al crear `kind`. La pantalla de asignar filtra igual.

⚠️ **El nombre del propietario se copia al COCHE (`ownerCollaboratorName`), y no
es comodidad.** El snapshot lo lleva dentro para sobrevivir a un borrado de la
ficha, pero `firestore.rules` solo deja leer `collaborators` a un administrador:
yendo a buscarlo allí, un **empleado** que crea la reserva de un coche cedido
recibiría un error de permisos a media operación, o —peor— se guardaría el
reparto sin nombre y nadie sabría a quién hay que pagarle. Lo escribe el
administrador al asignar el coche, y la reserva lo lee de un documento que sí
puede leer.

⚠️ **`ownerShareSnapshot` está protegido en las reglas igual que
`pricingSnapshot`**: un no-administrador no puede moverlo en un `update`. Decide
dinero exactamente igual que el precio, y se había quedado fuera.

⚠️ **Pero se puede LEER**, como toda la reserva: un empleado ve por la API REST
de quién es el coche y qué porcentaje se lleva. Es el caso de `payments` —no se
puede cerrar sin romper la operación diaria— y no el de `invoices`, que sí era un
descuido. Está dicho aquí para que nadie lo dé por lo que no es.

⚠️ **`CollaboratorSale.kind` separa dos cosas que se pagan a la misma persona.**
Un colaborador puede traer el cliente **y** poner el coche de la **misma**
reserva: son **dos apuntes**, no uno mayor. Se pactan, se calculan y se
justifican distinto, y uno lleva detrás una factura suya por la cesión y el otro
no. `balanceByKind()` los da separados; el total hay que pedirlo.

⚠️ **`kind` es OBLIGATORIO desde el 12 de septiembre de 2026**, al vaciarse la
base de desarrollo. Nació opcional porque había cuatro comisiones antiguas sin
él y la ausencia se leía como `referral` en `kindOf()`; sin esos apuntes, el
campo se exige y **el compilador obliga a contestarlo**. `kindOf()` ya no
existe. Un valor por defecto aquí sería peor que un hueco: apuntaría como
comisión de captación el reparto de un coche cedido.

⚠️ **Y un `commissionPercent` de 0 es válido: significa «no trae clientes».**
Desde que un colaborador puede ser solo el dueño de un coche, exigir una comisión
de captación mayor que cero obligaba a inventarse un número para alguien que no
trae a nadie — y un número inventado que vive en la ficha acaba aplicándose el
día que se le asigne una venta. Lo que sigue sin valer es el **hueco**:
`Number(null)` y `Number('')` son **0**, no `NaN`, así que la ausencia se
comprueba antes de convertir. Es el mismo fallo que salió con
`ownerSharePercent`.

### Liquidar, pagar y la factura: TRES cosas, no una

⚠️ **Confundirlas es el error que Dorel avisó expresamente**, y la aplicación ya
lo cometía: decía «liquidar» donde hacía «pagar».

- **Liquidar** es *reconocer* lo que se le debe. En el reparto del propietario es
  el momento en que el devengo derivado se convierte en un `CollaboratorSale` con
  su importe **congelado** — ahí la cifra deja de salir de la reserva.
- **Pagar** es entregarle el dinero: `status: 'paid'`, con su fecha, su forma y
  su nota.
- **La factura** es el justificante que manda él, y llega cuando llega.

⚠️ **Se puede pagar sin factura, y tener factura no es estar pagado.** Atar el
pago al papel dejaría a alguien sin cobrar por un trámite suyo.

⚠️ **La fecha del pago se elige, y no es la de cuando se apunta.** A un
colaborador se le paga en efectivo el martes y se anota el jueves; sellando
siempre el momento de la escritura, el histórico —que agrupa por día— contaba el
pago en un día en el que no salió nada. Una fecha **futura** se rechaza
(`paidAtProblem()`): marcar como pagado algo que no ha salido hace que el balance
diga que no se le debe nada a alguien a quien sí.

⚠️ **«Pendiente de recibir factura» NO es «no hay que facturar».** Es la frase
literal de Dorel. Un «sin factura» a secas se lee como una exención, y entonces
nadie la reclama nunca. Solo la esperan los apuntes de `vehicle_owner`: una
comisión de captación no lleva factura detrás en este negocio.

### La fecha de operación se PROPONE, y se explica

⚠️ **No es la de expedición ni, por defecto, la de devolución.** Son tres cosas:
cuándo se expide la factura, cuándo se devengó el impuesto y entre qué fechas
duró el alquiler. El formulario ponía siempre la de devolución —lo que haría lo
fácil— hasta el 12 de septiembre de 2026.

`suggestOperationDate()` en `invoice.util.ts` propone según la **exigibilidad**:
si el precio se cobró entero **antes de entregar** el coche, el IVA se devengó
ese día (art. 75.Dos LIVA) y no al terminar; en otro caso, la fecha de
finalización. Un **anticipo parcial** no mueve la fecha pero **avisa**: esa parte
ya devengó al cobrarse y no se devenga otra vez.

⚠️ **Propone, no decide, y por eso viaja con una explicación.** No hay ningún
campo que diga qué se pactó con el cliente, así que la propuesta sale de lo único
que consta: cuándo se cobró. Una fecha fiscal puesta sola es una cifra creíble
que nadie revisa, y la factura no se puede corregir después.

⚠️ **Los cobros se derivan de `payments`, nunca de `reservation.paymentSummary`**
—la copia que se queda vieja y responde `0` en vez de fallar—, y **sin fianzas**:
una fianza no es precio, es custodia, y no devenga nada.

### `collaboratorInvoices`: la factura que manda el propietario

⚠️ **No confundir con `invoices`, que son las de VELTO.** Aquellas las emite la
empresa, son inmutables, consumen número de serie y van a la AEAT. Esta llega de
fuera y solo registra un papel: se corrige y se borra, y `firestore.rules` lo
permite a propósito.

⚠️ **Es una colección propia y no unos campos dentro del apunte** (decisión de
Dorel, 12 de septiembre de 2026). Una sola factura suele cubrir **varias**
reservas, así que metida en cada apunte habría que teclearla tantas veces como
repartos cubra, con el mismo número repetido y sin que su importe total constara
en ninguna parte. Es la excepción razonada a «no hay colección de liquidaciones»:
aquello era **derivable** de los pagos, y un número de factura no se deriva de
nada.

⚠️ **El importe NO tiene que cuadrar con lo que cubre.** Una factura con IRPF
retenido trae menos que la suma de los repartos y es correcta. La diferencia se
**enseña** (`invoiceMismatch()`), no se rechaza — y ese cálculo normaliza el cero
negativo, porque `Intl.NumberFormat` escribe `-0` como «-0,00 €» y un aviso de
descuadre de menos cero es peor que no avisar.

⚠️ **Registrarla no la convierte en un gasto todavía**, igual que las comisiones
(decisión del mismo día). No escribe en `expenses`. Con factura delante el
reparto sí sería deducible, y los cuatro datos que hacen falta ya están
guardados.

⚠️ **Su carpeta de Storage hay que declararla en `storage.rules`.** El `match`
final lo deniega todo, así que sin la regla el fichero no sube y la pantalla no
dice por qué — el mismo descuido que tuvo la factura de un gasto.

### Colaboradores: comisiones que NO son contabilidad

Comerciales que traen clientes y cobran un porcentaje. ⚠️ **No son usuarios y no
entran nunca**: son fichas, como los clientes. Quien accede vive en
`authorizedUsers`.

⚠️ **La base de la comisión es el NETO, sin IVA**, y no es un detalle: el IVA no
es dinero de la empresa, es dinero de Hacienda que la empresa cobra y entrega.
Comisionando sobre el total se le paga al colaborador un porcentaje de un
impuesto — 5,25 € de más por cada cien euros con un 21 % y un 25 % de comisión.
Hay test de que 100 y 121 no dan lo mismo.

⚠️ **El neto y el porcentaje se congelan en cada venta**, como el precio en la
reserva: subirle la comisión mañana no puede mover lo que se pactó hace tres
meses. La fila lo enseña («200,00 € × 25%») para poder explicar la cifra después.

Tres reglas más, todas porque esto es dinero que se debe a una persona: una
reserva **no se asigna dos veces**; si la reserva se cancela la comisión se anula
**salvo que ya esté pagada** —el dinero salió, y marcarla anulada haría cuadrar
el balance mintiendo—; y lo anulado **sigue a la vista**, o el colaborador
preguntará por una venta que aquí no sale.

⚠️ **Es un registro interno**: no genera factura, no entra en VeriFactu y no
escribe en `expenses`. Decisión de Dorel del 10 de septiembre de 2026. Queda
anotado en el modelo que una comisión suele ser gasto deducible y que si el
colaborador es autónomo lo normal es que emita factura con retención de IRPF —
está preparado para convertir un pago en gasto sin rehacer nada.

### El calendario, y la conversión de fechas que lo vaciaba

⚠️ **El calendario no enseñaba ninguna reserva en producción, y la causa era una
conversión de fechas escrita a mano.** `calendar.component.ts` filtraba con su
propia copia de `toDate()`:

```ts
const pickup = (r.pickupDateTime as any)?.toDate
  ? (r.pickupDateTime as any).toDate()
  : new Date(r.pickupDateTime);
```

Esa copia solo entiende un `Timestamp` del SDK, con su método `.toDate()`, y
**esta aplicación no guarda eso**: `toTimestamp()` escribe un mapa
`{ seconds, nanoseconds }` normal, que es lo que Firestore devuelve. Así que
caía en `new Date({seconds})` → **Invalid Date**, toda comparación salía falsa y
la reserva se descartaba. `toDate()`, el util de verdad, sí cubre las cuatro
formas (`Date`, `Timestamp`, `seconds`, `_seconds`).

⚠️ **Y lo que lo hacía difícil de ver es que las canceladas SÍ salían**: el
filtro las dejaba pasar con un `return true` antes de tocar las fechas. O sea
que el calendario no estaba vacío —enseñaba justo las reservas que no
importan—, y eso se lee como «faltan datos», no como «hay un fallo». Medido en
desarrollo: **2 barras antes, 19 después**.

⚠️ **El segundo fallo, en la misma función: la ventana se calculaba desde HOY.**
Traía tres meses alrededor de `new Date()`, no del mes que se está mirando, así
que al avanzar dos meses la rejilla salía vacía aunque hubiera reservas. Se ha
quitado entera: quien decide qué se pinta en cada día es `MonthGridComponent`,
que ya filtra celda a celda, así que la ventana no ahorraba nada.

⚠️ **Al quitarla, `cells` tuvo que dejar de ser un getter.** Era un `get cells()`
—42 celdas × todas las reservas, recalculado en cada ciclo de detección de
cambios— y se sostenía porque el padre recortaba la lista. Ahora es un
`computed()` con entradas de señal: una vez por cambio real de mes o de datos.

**El detalle del día es una modal y lo primero que se lee es el COCHE.** La
pregunta del mostrador es «¿qué tengo fuera hoy?», y antes había que abrir cada
reserva para saber la matrícula. Cada fila dice además qué pasa **ese día**
—entrega, devolución o sigue alquilado— con su hora, y lleva a la reserva.

**En móvil se cambia de mes deslizando.** Solo cuenta el gesto claramente
horizontal (60 px y más que el vertical): sin comparar contra el desplazamiento
vertical, bajar por el calendario cambiaba de mes a media lectura, y sin el
umbral pulsar un día saltaría de mes. Con el detalle abierto el gesto no cuenta.
⚠️ **Y se anuncia**: un gesto que no se dice no existe, así que hay una pista
bajo la rejilla, solo en pantalla estrecha.

⚠️ **`text-transform: capitalize` no sirve para un título en español.**
Capitaliza **todas** las palabras: «Sábado, 12 De Septiembre De 2026». Ya se
había corregido en el rótulo del mes poniendo en mayúscula solo la primera letra,
y reapareció en la cabecera de la modal porque allí lo hacía el CSS y no el
texto.

### Entrega y recogida a domicilio: un servicio, no un cargo extra

Velto entrega gratis cerca de Arganda; más lejos se pacta un suplemento.
Decisión de Dorel del 19 de septiembre de 2026, con dos partes:

- **El importe se teclea a mano**, no hay tarifa por kilómetro en Ajustes. Cada
  reserva lleva la cifra que se dijo por teléfono.
- **Son dos cobros, no uno.** Los dos trayectos se pactan por separado —hay
  quien recoge en oficina y solo pide que se le vaya a buscar— y se cobran en
  momentos distintos.

⚠️ **`deliveryFees` vive FUERA de `pricingSnapshot`, y ese es el punto que
decide dinero de otra persona.** El reparto con el dueño del coche se calcula
sobre `pricingSnapshot.netPrice` (`owner-share.util.ts`), y llevar el coche a
30 km lo pone la agencia con su furgoneta y su hora — no lo pone el coche. Metido
en el snapshot, el propietario cobraría un porcentaje del desplazamiento sin que
nadie lo hubiera decidido. Es la misma razón por la que los cargos extra son de
Velto.

⚠️ **Y tampoco son `extra_*`.** Un cargo extra nace de la inspección de
devolución y cubre un perjuicio; esto se pacta al reservar y va impreso en el
contrato. Mezclarlos tenía dos consecuencias visibles: la ficha diría «Cargos
extra 36,30 €» de un alquiler sin un solo daño, y
`distributeRetentionAcrossCharges()` dejaría cubrir el desplazamiento con la
**fianza retenida**, que es dinero del cliente guardado para responder de daños.
Por eso hay una tercera categoría, `SERVICE_TYPES`, con sus tres campos propios
en el resumen (`servicesRequired`, `servicesPaid`, `servicesPending`).

⚠️ **Lo tecleado es NETO y el IVA se suma**, como la tarifa: 15 € pactados son
15 € de base y el cliente paga 18,15 €. Con la casilla «sin IVA» paga
exactamente 15. Lo resuelve `deliveryFeeBreakdown()` en `pricing.util.ts`,
duplicada en `functions/src/contracts/pdf.ts` como el resto de la aritmética del
impuesto. **Cada trayecto se redondea por su cuenta** antes de sumarlos, porque
cada uno abre su propia fila de cobro.

⚠️ **`collectedTotalsOf()` va por lista blanca, al revés que `analytics.util.ts`.**
Aquel usa una lista de lo que **no** es ingreso, así que un tipo nuevo cuenta
solo; este enumera lo que **sí**, y un tipo que no se añada deja de contar como
ingreso **en silencio**. Al crear un `PaymentType` de cobro, hay que pasar por
las dos.

⚠️ **Y el recálculo de pagos reescribía el estado de la señal sin saber decir
`waived`.** `recalculateReservationPaymentSummary()` traía un ternario suelto
—con las dos ramas del final iguales— que solo producía `paid` o `pending`: cada
recálculo volvía a etiquetar como PENDIENTE una señal que el operador había
decidido no cobrar. Era el mismo fallo que la fianza ya tenía resuelto tres
líneas más abajo con `depositStatusFromSummary()`. Ahora lo decide
`initialPaymentStatus()`, la misma función que usan la creación y la edición.
**Se vio guardando la reserva**: la ficha pasaba sola de «No se solicita» a
«Pendiente».

**Los tres documentos lo imprimen** —presupuesto, justificante y contrato— en su
propia línea, debajo del total del alquiler y solo si se pactó. No se suman al
«Total alquiler», que es lo que vale el coche y la base del reparto con su dueño.
⚠️ Un cargo que el contrato firmado no menciona es un cargo que el cliente
discute con razón: lo comprueba `layout.spec.ts` sobre los PDF reales, en los
tres idiomas y los tres documentos, **y también que no aparezca** cuando no se
pactó.

### Las solicitudes de la web: «que me llamen», y el coche NO se aparta

Un visitante elige coche y fechas en la web pública, deja nombre y teléfono, y
la agencia le llama. Lo que se le promete es **el precio**, no el coche.

⚠️ **Colección propia (`bookingRequests`), no un estado más de `Reservation`.**
Una solicitud no tiene contrato, ni pagos, ni fianza, ni inspecciones, y su
ciclo —nueva, contactada, convertida, descartada— no se parece al del alquiler.
Y metida como estado habría empezado a **bloquear el coche en la web el mismo
día**: `blocksAvailability()` es una **lista invertida** donde solo `returned`,
`closed` y `cancelled` dejan libre y **todo lo demás bloquea**, así que un
estado nuevo apartaría el coche sin que nadie escribiera una línea — justo lo
contrario de lo que esto promete.

⚠️ **La escribe SOLO la Cloud Function.** `firestore.rules` deniega `create`
desde cliente: la clave del proyecto viaja en el bundle de la web, así que con
`create` abierto cualquiera se saltaría los topes de longitud, el campo trampa y
el límite por teléfono. La pantalla del backoffice solo lee y marca.

⚠️ **Convertir NO crea la reserva aquí**: lleva los datos al asistente por la
URL. Crear un alquiler es una sola escritura con sus filas de cobro, su
disponibilidad y su cliente, y duplicar eso sería una segunda forma de crear
reservas.

#### La señal se paga desde la web, y eso NO crea la reserva tampoco

Desde el 19 de octubre de 2026 el visitante puede cerrar su pre-reserva pagando
la señal él mismo, sin que Dorel le mande nada. Lo pidió así: *«hasta que no vea
el email o entre no me entero»*, y antes el cobro lo creaba él en el panel
(`cobrarSenal`) y copiaba el enlace a WhatsApp — o sea que quien decidía a las
dos de la mañana esperaba a que alguien se levantara.

⚠️ **Lo que cambia es QUIÉN lanza el cobro, y nada más.** El cobro es el mismo
cobro libre con `bookingRequestId` que creaba el botón del panel, el pago se
hace en la misma pantalla (`/pay/:id`) y la reserva la sigue creando Dorel
convirtiendo la solicitud — con `signal-adoption.util.ts` adoptando esa señal en
vez de volver a pedirla. Por eso casi no hubo que construir nada: lo único nuevo
es `createSignalPayment`.

⚠️ **`puedePagarSenal()` en `functions/src/public/signal-core.ts` es la única
autoridad**, y es pura con tests: decide la bandera del entorno, el estado de la
solicitud y el plazo del precio. Lo que **no** comprueba es la **disponibilidad
del coche**, por decisión expresa de Dorel —*«como tengo varios coches en la
flota puedo negociar verbalmente con el cliente para darle otro de mejor
categoría»*—. Es seguro **porque lo que se promete es una categoría y no una
matrícula**: el día que la web prometa un coche concreto, esta omisión pasa a
ser un cargo por algo que no se puede entregar.

⚠️ **Se escribe en TRANSACCIÓN y es idempotente.** Dos pestañas, o un doble
toque en un móvil, crearían dos cobros de 50 € para la misma señal: el cliente
pagaría el que le llegue y el otro se quedaría pidiendo para siempre un dinero
que ya entró. `signalPaymentId` se lee **dentro** de la transacción.

⚠️ **El enlace del correo lleva a una PÁGINA, no a un enlace de pago.** Un
`/pay/:id` congela el importe: metido en una bandeja de entrada seguiría
cobrando la señal de un presupuesto vencido. `/pagar-senal?s=<id>` pregunta al
backend al pulsar, así que el plazo se comprueba en ese momento.

⚠️ **Y la llave es el ID del documento, nunca la referencia.** `P-4K7M9X` se
dicta por teléfono y se teclea: con ella, cualquiera probando combinaciones
lanzaría cobros a nombre de otro. Misma regla que los enlaces `/d/…`.

⚠️ **ENCENDIDO en los dos entornos desde el 9 de noviembre de 2026.** Nació
apagado en producción por decisión de Dorel al pedirlo —«para producción en
disabled»— y sus dos condiciones se cumplieron ese día: probado de punta a punta
en desarrollo el 2 de noviembre y el TPV del banco concedido. Con la bandera en
`false`, `createSignalPayment` contesta `403` **antes de abrir la transacción** y
`createBookingRequest` le dice a la web que no lo ofrezca — las dos capas hacen
falta, porque esconder un botón es interfaz y no seguridad.

⚠️ **Son DOS functions al cambiar la bandera, y la segunda se olvida.**
`createBookingRequest` la lee **dos veces** —lo que responde a la web y el botón
del correo al cliente, que apunta a `/pagar-senal`—, así que desplegando solo
`createSignalPayment` el cobro quedaría disponible y el correo seguiría saliendo
sin botón.

⚠️ **Y esto es la única vía por la que un DESCONOCIDO hace que salga un cobro con
tarjeta real.** Todo lo demás lo lanza un operador con sesión. Lo que lo limita no
es la bandera sino `puedePagarSenal()`, y el importe sale de
`importeSenal(quoteSnapshot.gross)` y **no de la petición**: lo que llega de fuera
es un id y nada más.

⚠️ **Se encendió ANTES del primer cobro mínimo en producción**, así que durante
tres semanas el primero que pagara por aquí podía ser un cliente de verdad. Fue
decisión de Dorel con eso dicho, y lo que no podía pasar es un cargo perdido:
sin firma válida la pasarela no cobra. ✅ **La ventana se cerró el 1 de diciembre
de 2026**, con el primer cobro real hecho en producción y medido en el webhook.

⚠️ **La bandera se mide, no se lee del fichero.** Un `POST` a
`/api/pagar-senal` con un id **bien formado que no existe** contesta `403
disabled` con el pago apagado y `404 not-found` con él encendido, y no escribe
nada. Es lo que distinguió el antes del después ese día; un id vacío no sirve,
porque falla en la validación antes de llegar a la bandera.

⚠️ **Esa frase decía «sin mirar siquiera la solicitud» y era FALSA**, en los
tres sitios donde estaba escrita. La comprobación vivía solo dentro de
`puedePagarSenal()`, que corre **después** de leer el documento dentro de la
transacción: con el pago apagado se gastaba una lectura de Firestore por
petición, en un endpoint **público** que allí solo sabe decir que no. Salió
comprobando producción el 19 de octubre de 2026, y se corrigió **el código, no
la frase** — que es la salida que corresponde cuando lo que el comentario
describe es además lo que debería pasar. La comprobación de `puedePagarSenal()`
se queda: allí está probada y sigue siendo la autoridad.

⚠️ **La lista del panel enseña «Señal cobrada» en la fila.** Sin eso, dinero
cobrado de madrugada se leía exactamente igual que una solicitud sin atender: el
aviso de Telegram dice cuál es, pero un aviso que se pierde dejaba dinero en el
banco sin nada en la pantalla que lo contara. **No cambia el estado** —pagar no
es haber hablado con el cliente— y se consulta `payments`, no `signalPaymentId`,
que solo dice que hay un cobro creado.

⚠️ **Y la chapa va junto a la REFERENCIA, no al lado del estado.** Estuvo en una
celda propia de la rejilla y **movía el precio 85 px** en las filas que la
llevan: 195,95 € terminaba mucho antes que el 326,95 € de debajo. Una rejilla
coloca por orden, así que una celda que solo llevan algunas filas descuadra esas
filas; reservarla vacía arreglaba el estado pero no el precio, porque las dos
primeras columnas son `fr` y se encogen para dejarle sitio.

⚠️ **Y durante un día esos parámetros NO LOS LEÍA NADIE.** «Convertir en
reserva» navegaba con el coche, las fechas y el cliente en la URL y el asistente
se abría en el paso 1 en blanco; y **nadie llamaba a `markConverted()`**, así que
la solicitud se quedaba «sin contestar» para siempre, el filtro «Convertidas» no
se alcanzaba nunca y la misma solicitud se podía convertir dos veces — justo lo
que `canConvert()` existe para impedir. El patrón de siempre: escrito y nunca
recorrido hasta el final. Corregido el 29 de septiembre de 2026.

Lo que hace ahora, y por qué cada parte:

- **Se para en el paso del CLIENTE**, que es lo único que la solicitud no trae:
  la web pide un nombre y un teléfono, no una ficha con su DNI.
- **El alta rápida nace escrita y el buscador NO.** Lo que llega es un nombre
  tecleado por un desconocido: rellenando el buscador se daría por bueno el
  primer cliente que se parezca.
- ⚠️ **Si el coche ya no está libre, no se sigue.** Entre la solicitud y la
  conversión pueden pasar días; saltar al cliente con otro coche haría que la
  reserva saliera del que estuviera seleccionado.
- ⚠️ **Hay una cinta que dice de dónde viene**, con la referencia, el coche y
  las fechas. **Un asistente que se abre en el paso 3 sin explicar por qué es
  peor que uno que se abre en el 1**: los dos primeros pasos salen en verde y
  vacíos, y el operador se encuentra un «Nueva reserva» a medio hacer.
- ⚠️ **Marcar la solicitud va DESPUÉS y su fallo no tumba nada.** La reserva ya
  está creada; tirar ahí dejaría al operador viendo un error sobre un alquiler
  que sí existe — y creándolo otra vez.

#### La hora que nadie dijo son las 10:00

⚠️ **El formulario de la web pide FECHAS, y lo que se guarda es la ventana de
disponibilidad.** `widenToFullDays()` la ensancha a días completos, así que
`pickupDate` son las **00:00** y `returnDate` es el **día siguiente a
medianoche**: el fin es **EXCLUSIVO**. Eso es correcto para cruzarla con las
reservas y **mentira como fecha de entrega**: la ficha enseñaba «02/11/2026 –
09/11/2026» sin más, y al convertir llevaba al asistente una recogida de
madrugada y una devolución al día siguiente.

> ⚠️ **Aquí ponía que `returnDate` eran las 23:59:59.999, y es FALSO**:
> `widenToFullDays()` hace `fin.setDate(fin.getDate() + 1)` y luego
> `setHours(0,0,0,0)`. No es una imprecisión inocua — **esa frase ya costó un
> día de alquiler dos veces**: el asistente abría cuatro días donde se pidieron
> tres (3 de octubre de 2026) y el correo de la pre-reserva anunciaba la
> devolución un día tarde hasta el **30 de noviembre de 2026**, en el cuerpo y
> en el asunto. La segunda vez el fixture del test daba por buena justamente la
> forma que describía el comentario, así que el test pasaba. **La forma del dato
> se lee en `widenToFullDays()`, no aquí.**

`DEFAULT_REQUEST_HOUR` en `booking-request.util.ts` —hoy `PICKUP_HOUR`, o sea
las **10:00** desde el 6 de noviembre de 2026—, con `requestPickupAt()` y
`requestReturnAt()`: es la respuesta honesta a «no se dijo», cae en horario de
oficina, y es la misma hora que propone el calendario de disponibilidad del
backoffice y la que usa la web, para que las tres pantallas digan lo mismo.
Decisión de Dorel del 29 de septiembre de 2026, con el mediodía de entonces
movido después a la hora de apertura. **Lo usan la ficha y la conversión**, para
que lo que se ve sea lo que se va a proponer.

⚠️ **Y es un RESPALDO: desde el 5 de octubre de 2026 la web manda la hora
pedida** (`pickupDateTime` / `returnDateTime`), así que manda ella y esto solo
aplica a las solicitudes anteriores. Quien imprima esas fechas tiene que
preferir los instantes y dejar la ventana como último recurso — es lo que hacen
`requestPickupAt()`, el aviso de Telegram de la pre-reserva y, desde el 30 de
noviembre de 2026, su correo.

⚠️ **Es un RESPALDO, no la regla definitiva**, y la ficha no lo explica a
propósito. Llegó a llevar una pista —«la web solo pide fechas»— y se quitó el
mismo día: **la web va a pedir horas exactas**, así que una frase que describe
un estado transitorio es una frase que hay que acordarse de borrar. El día que
la web las mande, estas dos funciones se encuentran la hora puesta y el
mediodía deja de aplicarse solo.

⚠️ **Se reconstruye el día, no se mueve la hora sobre el objeto.** Con
`setHours(12)` sobre las 23:59:59.**999** el día no cambia pero los
milisegundos se quedan dentro, y esa fecha viaja al campo del asistente.

#### El WhatsApp: redactado, editable y copiable

⚠️ **El mensaje es un BORRADOR, no el texto final.** `whatsappMessage()` lo
redacta al abrir la ficha —con la referencia dentro, que es lo que ata la
conversación a lo que el cliente pidió— y el operador lo reescribe entero si
quiere. Fue la decisión de Dorel al diseñar esto («redactado y editable antes de
enviar») y **no estaba implementada**: el texto viajaba fijo dentro del enlace,
sin que se pudiera ver ni tocar. Hecho el 29 de septiembre de 2026.

⚠️ **Por eso `whatsappLink()` RECIBE el texto y no lo compone.** Componiéndolo,
el operador reescribiría el mensaje y saldría el de siempre — y no se enteraría
hasta verlo en el chat del cliente. Hay test de que el enlace lleva lo editado.

⚠️ **Y «Copiar» es la vía de ESCRITORIO, no un adorno.** El enlace `wa.me` solo
sirve de verdad en el móvil, que es donde abre la aplicación con el chat puesto;
en el ordenador se escribe desde WhatsApp Web y hay que **pegar**. Sin el botón,
copiar un texto de seis líneas de un `textarea` es seleccionarlo a mano.

⚠️ **El mensaje NO se guarda en Firestore.** Es lo que se le dice a una persona
en una conversación, no un dato de la solicitud: guardarlo obligaría a decidir
qué pasa cuando el coche o el precio cambian y el texto ya no cuadra. Lo que sí
se guarda es la **nota interna**, que es otra cosa.

⚠️ **Y no promete el coche**, que es su regla de fondo: dice lo mismo que el
cliente vio al enviar el formulario. Un WhatsApp que diga «te lo guardo»
convierte en falso lo que la web dejó claro, y hay test de eso.

#### Ampliar el plazo, y la nota que no se podía guardar

⚠️ **Lo caducado se amplía desde AHORA; lo vigente, desde lo prometido**
(`extendedGuaranteeUntil`). El caso normal es justo el primero —«se le pasó el
plazo y se lo amplío mientras se lo piensa»— y sumando sobre una fecha vencida
las 24 h podrían dejar la promesa **todavía en el pasado**: el operador pulsa,
el aviso sigue diciendo «caducado» y parece que el botón no hace nada. Y si aún
está en pie se suma a lo prometido, porque al cliente se le dijo una fecha y
ampliar no puede recortarla.

⚠️ **Un botón de 24 h que se pulsa dos veces, no un desplegable de días.** El
plazo resultante está en la línea de encima, así que pasarse se ve al momento.
Va **dentro de la celda del plazo**, no en la fila de acciones: allí serían seis
botones y ninguno diría sobre qué actúa.

⚠️ **Guardar la nota NO marca la solicitud como contactada.** Apuntar «intentado,
no coge» es justo lo contrario de haber hablado con alguien, y cambiar el estado
la sacaría de la lista de trabajo pendiente con el cliente sin atender. Por eso
`saveInternalNote()` no pasa por `marcar()`.

⚠️ **Y vaciarla tiene que BORRAR de verdad** (`deleteField()`): es el mismo fallo
de los diez campos del mantenimiento —el limpiador quita la clave y un
`updateDoc` sin la clave deja intacto lo que hubiera—. Comprobado de punta a
punta: se guarda, se recarga, se vacía, se recarga y sigue vacía.

> Hasta el 29 de septiembre de 2026 la nota **solo viajaba de rebote** con
> «Marcar contactada» y con «Descartar»: en una solicitud ya contactada se
> escribía, no había botón que la guardara y se perdía al cerrar la ficha. Y el
> campo nacía **en blanco** teniendo nota, así que lo que se escribiera
> sustituía lo anterior sin que se viera qué había.

### Eventos próximos: se derivan, no se guardan

⚠️ **Una entrega ya está en su reserva y una ITV en su mantenimiento.** Copiarlas
a una colección de «eventos» sería una segunda fuente de verdad que se queda
vieja en cuanto alguien mueve una fecha de recogida. Se derivan al pintar; por
eso hay un botón de recargar y no hay nada que sincronizar.

Lo único que se guarda son los **recordatorios manuales** (`reminders`), porque
no se deducen de ningún dato: «comprar ambientadores» no está en ninguna parte.

⚠️ **Lo ya vencido entra siempre, se mire el plazo que se mire.** Una ITV que
caducó hace tres días no deja de importar por haber elegido «hoy». Un filtro
«entre hoy y dentro de N» la escondería justo cuando más falta hace verla.

⚠️ **Y no se duplica lo que ya se ve donde se trabaja.** El contrato sin firmar
va *dentro* de la entrega, no como fila aparte: la misma reserva en dos filas
hace que se lean las dos por encima, y una lista de avisos que se lee por encima
es peor que no tenerla.

La pantalla la ve **todo el equipo**, sin permiso: «limpiar coches» es trabajo de
la agencia. Las comisiones no — esas van con `viewCollaborators`.

### Cerrar la reserva desde el parte de devolución

La casilla «Cerrar reserva al completar» escribía `closed` **a pelo**, saltándose
`canCloseReservation()` entero: se podía dar por terminado un alquiler con el
resto sin cobrar o la fianza sin resolver. El botón de la ficha sí lo comprueba y
`closeReservation()` del servicio también; el atajo del parte era el agujero.
Corregido el 24 de septiembre de 2026.

⚠️ **La devolución se hace SIEMPRE; lo que no se hace es cerrar.** El coche ha
vuelto: eso es un hecho físico y no se deshace porque falten 53 €. Cerrar es una
decisión de dinero, y se toma en la ficha, donde el importe está delante.

⚠️ **Se le pregunta al MISMO guard, con el estado PROYECTADO.** `canCloseReservation()`
exige `reservationStatus === 'returned'` y una inspección de devolución
`completed`, y las dos son ciertas **después** de esta escritura: preguntarle al
estado actual diría siempre que no. Se proyecta solo lo que el formulario va a
hacer —el estado, la inspección y los movimientos de fianza de «A retener» y «A
devolver»—. Copiar las condiciones del guard aquí habría sido una segunda
autoridad sobre cuándo se cierra un alquiler.

⚠️ **Y `remainingPaid` viaja explícito, derivado de `payments`.** Sin él el guard
cae a la copia desnormalizada de la reserva, que se queda vieja y **responde
`0`**: la casilla diría que no se puede cerrar justo después de cobrar, o peor,
que sí cuando no. El parte no cargaba los pagos y ahora sí, una vez al abrir.

**La pantalla lo dice antes de marcar.** La casilla se ve, sale apagada y lleva el
motivo al lado —«Falta cobrar el resto del alquiler»—, igual que el botón de la
ficha. Es la decisión de Dorel y su motivo está en una frase suya: *«a un empleado
no hay que explicarle los enrevesados»*. Esconderla dejaría al operador sin saber
que la opción existe; dejarla marcable sin efecto es peor todavía.

⚠️ **Para cerrar de todos modos está «Saltar este paso»**, en la ficha, que pide
motivo obligatorio y lo guarda con autor y fecha en `workflowExceptions[]`. **No
se añadió una nota nueva a propósito**: sería un segundo mecanismo para la misma
decisión, con su propio formato y su propia pantalla donde mirarlo.

### Storage: autenticado NO es autorizado, y hubo que sellarlo en el token

⚠️ **`storage.rules` protegía el DNI, el carné, los contratos firmados y las
firmas con `request.auth != null`**, bajo un comentario que decía «only
authorized users». La API key del proyecto viaja en el bundle y Google sign-in
está abierto, así que **cualquier cuenta de Google del mundo** podía completar el
login y leerlo todo por la API REST conociendo la ruta. La aplicación le negaba
la pantalla —el guard lee `authorizedUsers`—, pero el token era válido. Corregido
el 24 de septiembre de 2026.

⚠️ **Y NO se arregla consultando Firestore desde las reglas, que es lo primero
que uno intenta.** Las reglas de Storage **no pueden leer Firestore**. Lo
traicionero es que `firestore.get()` **pasa el validador de Firebase sin un solo
error** y luego deniega siempre en ejecución. Medido contra el bucket real
aislando cada condición, con un objeto inexistente —404 significa que la regla
pasa y 403 que deniega—:

| condición | resultado |
|---|---|
| `request.auth != null` | 404 · pasa |
| `request.auth.token.email != null` | 404 · pasa |
| `email.lower() == '…'` | 404 · pasa |
| `firestore.exists(…)` | **403 · falla** |
| `firestore.exists(…)` con ruta literal | **403 · falla** |
| `firestore.get(…).data.active` | **403 · falla** |

**Una regla que valida no es una regla que funciona.** Creerlo costó desplegar
una versión que dejaba fuera a la propia aplicación, y es el mismo patrón que ya
enseñó la AEAT: un XML válido contra el esquema puede rechazarse por lo que
significa.

**La solución es el claim del token**, que las reglas sí leen. Lo escribe el
backend en `functions/src/auth-claims.ts` tras comprobar `authorizedUsers`, que
sigue siendo la única fuente de verdad:

- `syncAuthClaims` — callable, sella al que llama. **No recibe ningún parámetro
  a propósito**: aceptar un email lo convertiría en «ponle el sello a quien yo
  diga», que es justo la llave que guarda. Lo llama `readAuthorization()` en el
  frontend, que es el embudo por el que pasan **las dos entradas** —entrar con
  Google y recargar con la sesión puesta—, así que una cuenta que ya estuviera
  dentro se sella sola al recargar.
- `onAuthorizedUserChanged` — trigger sobre `authorizedUsers`. Sin él, quitarle
  el acceso a alguien no le quitaría nada: su claim seguiría puesto hasta que
  volviera a entrar, que es justo lo que no va a hacer.

⚠️ **El precio: el token dura una hora.** Degradar o echar a alguien no surte
efecto en Storage hasta que el suyo caduca — por eso el trigger **revoca las
sesiones** además de quitar el claim. Es el mismo problema que ya obligó a leer
el rol de Firestore y no del token en las devoluciones a tarjeta. Donde el rol
tiene que ser exacto al instante es en `firestore.rules`, que sí lee la ficha
viva en cada petición.

⚠️ **Esto NO es la única puerta, y conviene no creerlo.** Los ficheros se sirven
con `getDownloadURL()`, que devuelve una URL con `?token=` — y esa URL **se salta
las reglas**: quien la tenga entra sin autenticarse siquiera. Lo que se ha
cerrado es «cuenta cualquiera + ruta conocida»; lo que sigue abierto es una URL
filtrada, y los tokens que quedaron vivos de ficheros cuyas fichas ya se
borraron.

**Servir los privados con enlaces firmados de corta vida (N-39) se ha cerrado
como decisión de Dorel el 30 de noviembre de 2026**, y la condición que puso
—«si para los futuros enlaces no hay riesgo de apertura de enlaces, lo dejamos
como está»— se midió antes de contestarle, superficie por superficie:

- **Solo hay SEIS functions sin `request.auth`** en todo el repositorio, medido
  con grep y no a ojo: `getContractForSigning`, `getContractVerification`,
  `signContract`, `documentLink`, `public/api.ts` y `trackWebVisit`. Esa es la
  superficie pública entera.
- **Y solo UNA devolvía una URL privada**: `getContractForSigning`, que le
  entrega al cliente el `pdfUrl` de su propio contrato. Ni un campo de Storage en
  las otras cinco.
- **Nada de lo que llega a un cliente lleva una URL de Storage dentro.** El
  contrato firmado le llega como **bytes adjuntos**; `documentLink` **lee el
  fichero y lo escribe ella** en vez de redirigir, lo que cierra la familia
  `/d/…` entera; las fotos de la web salen de `public-vehicles/`, que es pública
  por regla y sin token; y el WhatsApp que redacta el backoffice no compone
  ninguna URL de documento.

Así que **no hay fuga de un documento ajeno ni acceso a carpeta**, que era su
raya. Lo que sí se arregló es la mitad que sí dependía de nosotros: ese `pdfUrl`
se devolvía **sin mirar el estado del enlace de firma**, así que uno `used`,
`expired` o `cancelled` seguía entregando una URL viva — o sea que **cancelar un
enlace no retiraba lo que ese enlace daba**. Hoy solo sale con el enlace
`active`.

⚠️ **Y `storage.rules` afirmaba que «la pantalla de firma no toca Storage», que
era FALSO.** El navegador del cliente pide el PDF **directamente** a
`firebasestorage.googleapis.com`. Es cierto que ahí no hace falta ninguna
excepción pública, pero por el motivo contrario al escrito: no porque la petición
no llegue, sino porque **no pasa por la regla**. Leído como estaba, llevaba a dar
esta vía por cerrada.

⚠️ **Se descartó `beforeSignIn`, que sería mejor.** Cerraría la puerta antes de
emitir el token y protegería también cualquier regla futura escrita mirando solo
`auth != null`, pero exige activar **Identity Platform (GCIP)** en la consola: el
despliegue falla con `OPERATION_NOT_ALLOWED: Blocking Functions may only be
configured for GCIP projects`. Si algún día se activa, ese es el sitio al que
volver.

⚠️ **Y las reglas tardan en propagarse.** Medir justo después de
`firebase deploy --only storage` devuelve el comportamiento **anterior** y parece
un fallo del CSS de turno: en la misma sesión salió primero que
`public-vehicles/` denegaba y, doce segundos después, que pasaba. Espera antes de
creerte una medición de reglas recién desplegadas.

### Dos sitios de hosting, un solo proyecto

Desde el 25 de septiembre de 2026 cada proyecto de Firebase sirve **dos webs**:

| target | Desarrollo | Producción |
|---|---|---|
| `backoffice` | `store.veltorent.com` | `rentalcar.veltomobility.com` |
| `web` | `dev.veltorent.com` · `velto-web-dev.web.app` | **`veltomobility.com`** · `velto-web.web.app` |

**Medido el 5 de octubre de 2026**, host por host, y esta vez responden todos:

| Host | Qué sirve | ¿Se indexa? |
|---|---|---|
| `veltomobility.com` | la web pública **real** | sí, es el escaparate |
| `www.veltomobility.com` | **301** al apex | — |
| `rentalcar.veltomobility.com` | backoffice de producción | no, `Disallow: /` |
| `store.veltomobility.com` | **301** a `rentalcar.veltomobility.com` | — |
| `store.veltorent.com` | backoffice de **desarrollo** | no, `Disallow: /` |
| `dev.veltorent.com` | web pública de **desarrollo** | no, `noindex` |
| `veltorent.com` (apex) | **no resuelve** | — |

> ⚠️ **Aquí ponía que `dev.veltorent.com` y `veltomobility.com` NO existían**
> —medido el 25 de septiembre: NXDOMAIN el primero y un 525 contra el
> aparcamiento de IONOS el segundo—. Los dos sirven desde el 5 de octubre. Es la
> tercera vez que esta tabla envejece, y la lección es siempre la misma: **un
> inventario de dominios escrito a mano caduca**. Antes de concluir que un
> despliegue falló porque un dominio no responde, vuelve a medirlo.

⚠️ **Aquí ponía que los tres backoffices «ya no son indexables» porque entregan
un `robots.txt` con `Disallow: /`, y era FALSO en producción.** Medido el 30 de
octubre de 2026 contra `rentalcar.veltomobility.com/robots.txt`: **Cloudflare
inyecta su bloque gestionado por delante del nuestro**, así que el fichero sirve
**dos grupos `User-agent: *`** — el suyo con `Allow: /` primero y el nuestro con
`Disallow: /` después. Google **fusiona** los grupos con el mismo user-agent, y
ante dos reglas igual de específicas aplica la **menos restrictiva**: gana el
`Allow`. Y el HTML del backoffice no llevaba `meta robots` ni `X-Robots-Tag`
—comprobado en `/` y `/dashboard`—, así que **no quedaba nada** manteniéndolo
fuera del índice.

La lección general, que vale para cualquier fichero que sirva un dominio con
Cloudflare delante: **lo que hay en `public/` no es lo que se entrega.** El
`robots.txt` del repositorio dice una cosa y el servido dice otra, y eso solo se
ve pidiéndolo.

Lo arregla una cabecera, no el fichero: `firebase.json` declara
`X-Robots-Tag: noindex, nofollow` para **todo** el target `backoffice`.
Cloudflare no la toca, no depende de que nadie entre en un panel y viaja con el
despliegue de hosting. Cubre de paso las cuatro rutas de cliente —`/d/…`,
`/pay/…`, `/sign-contract/…` y `/v/…`—, que tampoco deben indexarse nunca: son
URL con un secreto dentro.

Para entrar siguen haciendo falta cuenta de Google, estar en `authorizedUsers` y
pasar `firestore.rules`, así que esto **no era una brecha**: era el sitio
apareciendo en Google. Renombrar los dominios o apagarlos no añadiría seguridad;
lo único que queda abierto es que el bundle se puede descargar, que es inherente
a cualquier SPA.

> Y aquí ponía además que el sitio de producción **ni siquiera estaba creado**
> —`firebase hosting:sites:get velto-web --project prod` contestaba «could not
> find site»— y que por eso un merge a `master` se caería después de publicar el
> backoffice. **Ya está creado**: comprobado el 29 de septiembre de 2026 con
> `firebase hosting:sites:list --project prod`, que lo devuelve junto a
> `rentalcar-veltomobility`. Ese bloqueo del merge ya no existe.

Escrito como estaba, cualquiera que fuera a comprobar un despliegue miraba un
dominio que no responde y concluía que el despliegue había fallado. **Esta tabla
dice lo que sirve; los dominios entran cuando responden.**

⚠️ **El canónico es `veltomobility.com`, y desde el 2 de octubre de 2026 es el
ÚNICO que la web nombra.** Aquí ponía que `veltorent.com` serviría lo mismo y
redirigiría; Dorel lo dejó en el aire ese día —«más adelante ya veremos qué
hacemos con veltorent, quizás otra página tipo landing, o renuncio al
dominio»—, así que la web dejó de nombrarlo: el pie decía los dos y ahora dice
uno.

Dos dominios con el mismo contenido **no suman posicionamiento, lo reparten**,
así que el `<link rel="canonical">` del layout sigue haciendo falta mientras
`veltorent.com` resuelva a algo — y también por el sitio de desarrollo, que
sirve el mismo HTML. ⚠️ Lo que **no** hay es ninguna redirección en el
repositorio: `firebase.json` no tiene bloque `redirects`, así que el día que se
decida qué hace ese dominio, se hace en Cloudflare.

⚠️ **Y lo que ya está impreso no se arregla.** `VELTO_COMPANY_WEBSITE` no está
puesta en ningún `.env`, así que el dominio que sale en las **facturas** era el
literal por defecto de `company-config.ts` — `www.veltorent.com` hasta ese día.
Las facturas emitidas en producción desde el 17 de septiembre lo llevan dentro y
**no se pueden corregir**: una factura emitida no se edita ni se borra. Las
siguientes salen con el bueno.

### El sitio de verdad se distingue por el MODO de compilación

⚠️ **La web se construye IGUAL para los dos entornos** —mismo `web/dist`, sin
`fileReplacements` ni `.env`—, y hay dos cosas que no pueden salir iguales: el
`robots.txt` y el `<meta name="robots">`. Sin distinguirlas,
`velto-web-dev.web.app` se ofrece al índice de Google con una canónica que
apunta a producción, o sea un duplicado del escaparate compitiendo con el
original.

| | Comando | Modo | `robots.txt` | `<meta robots>` |
|---|---|---|---|---|
| desarrollo y PR | `npm --prefix web run build` | `production` | `Allow: /` | `noindex, nofollow` **en todas** |
| **el sitio real** | `npm --prefix web run build:prod` | **`live`** | `Allow: /` + sitemap | `noindex` **solo en `coche.html`** |

⚠️ **Esa última celda decía *(ninguno)* hasta el 15 de octubre de 2026, y ahora
hay exactamente UNA.** `coche.html` es el respaldo de las fichas —lo sirve el
rewrite `/coche/**` para cualquier id sin HTML propio— y servía un `200`
genérico para cualquier id inventado: un *soft 404* ofrecido a Google, con los
tres `demo-…` que el sitemap llegó a anunciar el 5 de octubre todavía
contestando que sí. El motivo entero, en
[coche.astro](web/src/pages/coche.astro); la decisión, en
[indexacion.ts](web/src/lib/indexacion.ts).

⚠️ **Lo que distingue un build de desarrollo ya no es que HAYA marca, sino cuál
y dónde**: desarrollo marca **todas** las páginas y siempre con `noindex,
nofollow`; el sitio real marca **una** y solo con `noindex`. Quien dé por buena
la regla vieja —«si sale algo, va mal»— tumbará el despliegue por un artefacto
correcto.

⚠️ **`astro build` usa el modo `production` POR DEFECTO**, así que el modo por
defecto **no distingue nada**: lo que distingue es el `--mode live` que pasa
`build:prod`, y que lee `ES_SITIO_REAL` en `web/src/lib/empresa.ts`. Quien lo
llama es **solo** el workflow de `master`.

⚠️ **Y los dos llevan `Allow: /`, que parece un error y no lo es.** Un
`Disallow` prohíbe **descargar** la página, así que el rastreador nunca llega a
leer el `noindex` del HTML: los dos mecanismos se taparían en vez de sumarse, y
además una URL bloqueada por `robots.txt` **puede acabar indexada igualmente**
si alguien la enlaza —sin título ni descripción, que es la peor forma de
aparecer—. Para sacar algo del índice hay que dejar que lo lean y decirles que
no lo indexen.

⚠️ **Aquí ponía que NADA comprobaba que el artefacto salió en modo `live`, y
dejó de ser cierto el 8 de octubre de 2026.** Lo comprueba un paso propio de
`firebase-hosting-merge.yml`, **entre compilar y publicar**, y es lo único que
impide publicar el escaparate real con el `noindex` de desarrollo puesto — un
fallo que no rompe ningún test, ningún tipo y ningún despliegue, y que Google
castiga retirando el sitio del índice.

Afirma tres cosas, y las tres hacen falta:

1. `web/dist/robots.txt` **anuncia** el sitemap (solo lo hace el modo `live`).
2. **Ninguna** página lleva `noindex, nofollow`, que es la marca del *sitio* de
   desarrollo y no puede aparecer en el real.
3. La **única** página sin indexar es `coche.html`, afirmando el conjunto
   exacto. Así salta también por el otro lado: alguien que quite el `sinIndexar`
   del respaldo y devuelva el soft 404 sin enterarse.

⚠️ **Y mira `web/dist/coche/` además de `web/dist/`**, que el glob original no
veía: ahí están las fichas prerrenderizadas, que son justo el contenido que no
puede salir con `noindex`.

Lo mismo a mano, antes de desplegar:

```bash
cat web/dist/robots.txt                                  # con "Sitemap:" = sitio real
grep -rl 'name="robots"' web/dist --include='*.html'     # SOLO debe salir coche.html
```

⚠️ **Y el guardia se prueba con su control, no mirando que pase.** Las tres
condiciones se validaron el 15 de octubre de 2026 contra artefactos
manipulados a propósito —un `noindex, nofollow` colado en `/flota`, y el
respaldo sin su marca—: las dos fallan, y el artefacto bueno pasa. Un guardia
que solo se ha visto pasar no está probado.

⚠️ **Cada despliegue lleva su `target` explícito, y es obligatorio.** Sin él,
`action-hosting-deploy` no sabe cuál de los dos publicar — y el peor caso no es
que falle, es que **suba el build de Angular al sitio de la web pública** y la
deje sirviendo el backoffice a cualquiera que pase. Los tres workflows lo llevan;
`firebase init hosting:github` los reescribe sin avisar, así que si vuelve a
ejecutarse hay que revisarlos.

⚠️ **La web se construye DESPUÉS del backoffice en el workflow, no antes.** Son
dos productos en un repositorio: si el build de Astro falla, el backoffice ya
está publicado. Que uno no salga no puede impedir que salga el otro.

⚠️ **Y `web/` es una tercera build con su propio `package.json`**, como
`functions/`. No comparte nada con la app: los colores de marca y los datos de
empresa están **copiados a mano** en `web/src/styles/global.css` y
`web/src/lib/empresa.ts`, por lo mismo que el IVA está duplicado en las
functions. Si cambian en `styles.scss` o en `company-config.ts`, cambian ahí.

⚠️ **La web es ESTÁTICA y pide los datos al cargar.** Nada de renderizado en
servidor ni de generar las fichas en el build: así **publicar un coche se ve al
momento**, sin redesplegar. Con las fichas generadas en build, añadir un coche no
aparecería hasta el siguiente despliegue — y eso es una queja el primer día. Lo
que sí posiciona (portada, condiciones, contacto) es HTML desde el primer byte.

⚠️ **La ficha vive en `/coche/{id}` gracias a un REWRITE**, no a una ruta
generada: `/coche/**` → `/coche.html`, y el JavaScript lee el id del path. Si ese
rewrite falta, la página da 404 sin decir por qué — el mismo fallo silencioso que
tuvo `/d/**`.

### La web pública: Firestore no se abre, se pregunta a una function

La web (`veltorent.com`, Astro, aún por construir) **no lee Firestore**. Pide a
tres endpoints públicos —`/api/fleet`, `/api/vehicle`, `/api/availability`— que
devuelven una **lista blanca** de campos. Abrir `allow read: if
resource.data.publicEnabled` habría sido una línea y habría publicado la póliza
del seguro, el bastidor y el porcentaje que se lleva el dueño de un coche cedido.

⚠️ **`public/mapper.ts` es el único sitio por el que algo sale a internet, y
está escrito para que salir cueste trabajo.** Cada campo se nombra uno a uno:
nada de `{ ...vehicle }`, nada de `delete`, nada de `Omit`. Es verboso a
propósito — con un `Omit`, un campo nuevo en el modelo del coche se publicaría
solo. De los 37 campos salen 16, y cinco se excluyen aunque parezcan inocuos:
`plateNumber` (clonado de placas, y en un coche cedido señala el vehículo de un
particular), `status` (el estado es de hoy, la disponibilidad es de un rango),
`currentKm` (raspado a diario da la rotación de la flota), `hasGpsTracker` (no se
puede publicar **ni con valor `true`**: la ausencia en los demás sería la lista
de la compra de un ladrón) e `images`.

⚠️ **`images` es el caso que hay que entender, porque es el que vuelve.** Sus URL
apuntan a la carpeta privada `vehicles/`, llevan un token que se salta
`storage.rules`, **y el nombre del fichero empieza por la matrícula**
(`4466LKK_mfk3n1.jpg`) porque `vehiclePhotoName()` la pone ahí a propósito. Así
que publicar las fotos publicaría el campo que la lista blanca excluye, por una
vía que nadie auditaría. Lo que sale es `publicPhotos`, que vive en
`public-vehicles/{id}/` y se llama `1_ab12cd.jpg`.

⚠️ **Y una foto se RECODIFICA al publicar; nunca se copia.** `isResizableImage()`
deja **HEIC fuera a propósito** —Safari lo decodifica y Chrome no—, así que un
original de iPhone se subió **intacto, con su EXIF y sus coordenadas GPS
dentro**. En una carpeta privada eso era inocuo y está escrito así en su
comentario; en una con `allow read: if true` publica dónde estaba el coche.
`publishVehiclePhoto` lo pasa por `sharp`, que descarta los metadatos, y **lo que
no puede leer lo rechaza** en vez de pasar el original — ese camino es justo el
del HEIC. Comprobado de punta a punta: 226 bytes de EXIF con GPS a la entrada,
ninguno a la salida.

⚠️ **`publicPhotos` guarda el NOMBRE del fichero, no la URL.** Con una URL,
escribir `publicPhotos: vehicle.images` **compila sin un solo error**
—TypeScript solo comprueba propiedades de más en objetos literales— y publicaría
la galería privada entera. Es el mismo agujero de tipos que dejó la fianza sin
poder devolverse.

⚠️ **Y la aritmética pública se aparta de la del backoffice en tres sitios, a
propósito** (`public/core.ts`, con tests): `toDate()` devuelve **null** ante una
fecha ilegible en vez de la de hoy —el respaldo de la app haría que una reserva
dejara de bloquear y se ofreciera un coche alquilado—; un estado de reserva
**desconocido bloquea**, porque la lista está invertida y una prórroga futura no
puede colarse; y un coche **sin tarifa para esos días no se ofrece** en vez de
salir a 0 €. Las tres siguen la misma regla: en una pantalla con un operador
delante, pasarse de prudente se ve y se corrige; en una web, ofrecer de más es
una reserva que alguien atenderá.

⚠️ **La ventana de disponibilidad se ensancha a días completos.** Sin eso,
estrechando la consulta hora a hora se puede averiguar el instante exacto en que
un coche se libera, o sea a qué hora devuelve un cliente concreto.

### `permissions.util.ts` es la única autoridad sobre quién puede qué

Rol → permisos, en una tabla. El menú y los guards de ruta preguntan ahí; un
`if (role === 'admin')` suelto en una plantilla es una segunda fuente de verdad,
y la primera vez que discrepen nadie sabrá cuál manda. Misma idea que el workflow.

⚠️ **Es la interfaz, no la seguridad.** Un permiso denegado oculta un botón o
corta una navegación; lo que impide de verdad leer o escribir es
`firestore.rules`. Los dos ficheros se editan por separado y nada los ata: al
añadir un permiso hay que tocar **los dos**.

Los permisos se aplican en **tres capas, y las tres hacen falta**: la pantalla
(esconde o bloquea), el servicio (rechaza la llamada venga por donde venga) y
`firestore.rules` (lo único que impide de verdad). `PermissionsService` es el
atajo para las plantillas; la tabla sigue estando en un solo sitio.

⚠️ **Un permiso denegado se explica.** «Tu rol no permite cambiar el precio», al
lado del campo. Un botón que desaparece sin más hace que el compañero llame
preguntando qué le pasa a la aplicación — misma idea que el «Falta contrato
firmado» del workflow. **También vale para las rutas**: `permissionGuard` levanta
un aviso antes de devolver al panel, porque una redirección muda es la versión
de pantalla completa del mismo problema.

⚠️ **Para cambiar de cuenta basta el botón de entrar.** El
`GoogleAuthProvider` pide `prompt: 'select_account'`: sin eso el popup entraba
con la última sesión de Google **sin preguntar**, y cerrar sesión en la
aplicación no servía de nada porque quien recuerda la cuenta es Google. Era lo
que obligaba a una ventana de incógnito para probar las reglas como empleado, y
por lo que esa prueba se posponía.

**Los permisos están probados con un empleado real** (7 de septiembre de 2026,
repetido y ampliado el 14 de septiembre: 19 comprobaciones, cero fallos),
bajando el rol de la propia cuenta en el `authorizedUsers` de desarrollo. La
prueba que vale es la de las reglas, atacadas **saltándose la aplicación**: con
el token de la sesión sacado de IndexedDB y llamadas directas a la API REST de
Firestore. Un empleado recibe **403** al leer gastos, leer la lista de usuarios,
**ascenderse a administrador**, borrar un vehículo, borrar una reserva y **mover
el `pricingSnapshot`**; y **200** al leer reservas y escribir una nota, que es
lo que necesita para trabajar. Repetir esa prueba es la forma de validar un
cambio en `firestore.rules`.

**Y hay dos guiones para repetirla**, que se pegan en la consola del navegador
con la sesión abierta. No son código de la aplicación y no se compilan; viven en
`docs/` para que no lo parezcan.

- [comprobar-reglas-facturas.js](docs/comprobar-reglas-facturas.js) — que una
  factura emitida devuelve **403** al modificarla y al borrarla, y que la cadena
  de huellas está bien formada.
- [comprobar-reglas-financieras.js](docs/comprobar-reglas-financieras.js) — que
  las ocho colecciones del dinero (`expenses`, `invoices`, `invoiceCounters`,
  `billingProfiles`, `verifactuDeclarations`, `verifactuSubmissions`,
  `collaborators`, `collaboratorSales`) dan **403** a quien no es administrador,
  y que un empleado no puede ascenderse. **Lee el rol de `authorizedUsers` y
  ajusta lo que espera**, así que la misma pasada sirve con las dos cuentas.

### El dinero de la empresa: qué está cerrado y qué no

Un empleado no ve la cuenta de resultados. Cinco permisos lo gobiernan
—`viewReports`, `viewExpenses`, `viewInvoices`, `viewCollaborators` y
`viewPaymentHistory`— y `permissions.util.spec.ts` los comprueba **en bloque y
por lista completa**: el test afirma que el empleado tiene *exactamente* dos
permisos, así que cualquier cosa que se le conceda obliga a venir a decirlo
a propósito. Enumerando solo lo denegado, un permiso nuevo concedido sin querer
no lo coge nadie — porque nadie escribe el test de un permiso que no sabe que
existe.

⚠️ **`payments` está abierto a cualquier autorizado, y es deliberado.** No es el
descuido que fue `invoices`: la ficha de la reserva y la del cliente enseñan el
resumen de sus cobros, y para eso hay que leer los pagos **cobrados**. Una regla
no distingue si quien lee llegó desde una reserva o desde una consulta a la
colección entera, así que cerrarla rompería la operación diaria.

La consecuencia hay que decirla: **un empleado puede listar todos los cobros por
la API REST y sumarlos.** Lo que la aplicación hace es no ofrecerle el histórico
—`viewPaymentHistory`, en `payment-scope.util.ts`: sin él la lista de Pagos
enseña solo lo **abierto** (`pending`, `partial`, `failed`), y la pestaña
«Cobrado» ni se ofrece, porque saldría siempre vacía—. Eso es interfaz, no
seguridad, y está dicho así en los tres sitios para que nadie lo dé por lo que
no es.

Lo que sí impide reconstruir la cuenta de resultados es que los **gastos** y las
**comisiones** sean de administrador en las reglas: sin ellos no hay beneficio,
solo ingresos.

⚠️ **El recorte se aplica al cargar, no al filtrar.** Puesto en `applyFilters()`,
cambiar de pestaña volvería a enseñarlo todo.

⚠️ **Ese guion encontró un agujero el 8 de septiembre de 2026, y es el patrón a
vigilar**: `viewInvoices` es permiso de administrador, pero las reglas dejaban
leer `invoices` a cualquier usuario autorizado. Un empleado no veía el menú de
Facturas y tenía por debajo el NIF, el domicilio fiscal y el importe de todos
los clientes facturados. **Ningún test lo habría cogido**, porque la aplicación
respetaba el permiso; solo se ve atacando las reglas por fuera. Al añadir un
módulo con permiso propio, comprueba que la regla es **igual de estricta** que
la tabla, no solo que existe.

⚠️ **Lo que las reglas no pueden cubrir:** el precio con el que una reserva
**nace**. Al crear no hay valor anterior con el que comparar, así que ahí manda
la comprobación del servicio. Una reserva **ya creada** sí está protegida:
`update` no puede mover `pricingSnapshot` salvo siendo administrador.

⚠️ **`allow write` incluye borrar.** Todas las colecciones lo tenían, así que un
empleado podía vaciar la flota desde cualquier cliente de Firestore con la
pantalla perfectamente bloqueada. Ahora `create, update` y `delete` van
separados.

⚠️ **Nadie puede desactivarse ni degradarse a sí mismo** en Ajustes. Si el único
administrador se quita el acceso, no hay forma de volver desde la aplicación:
habría que entrar a Firestore por la consola.

### `settings/operation`: valores por defecto, nunca retroactivos

Un único documento con la fianza propuesta, el IVA general, la validez del
presupuesto, la caducidad del enlace de firma y los km incluidos.

⚠️ **Rige para lo que se cree a partir de ahora y nada más.** El IVA se congela
en `pricingSnapshot.vatRate`, el precio en su snapshot y la caducidad en el
propio token de firma. Si alguna vez un cambio en Ajustes recalcula algo
existente, se habrá roto lo que hace que un contrato firmado siga cuadrando
dentro de dos años.

⚠️ **Sin documento mandan las constantes del código.** No es un parche de
compatibilidad: es el estado inicial, y por eso los valores por defecto de
`settings.model.ts` son exactamente los que `APP_DEFAULTS` traía escritos.

Las Cloud Functions leen **el mismo documento** con el admin SDK
(`functions/src/settings.ts`) para la validez del presupuesto y la caducidad del
enlace: esas dos se deciden en el backend. Si se añade un ajuste que gobierne un
PDF, hay que tocar los dos lados.

### El IVA va en dos direcciones, y no es una incoherencia

⚠️ **En un alquiler el IVA se SUMA al neto. En un gasto se EXTRAE del total.**

- Un **alquiler** se negocia por el neto —30 €/día— y el impuesto va encima:
  `addVat()` en `pricing.util.ts`.
- Un **gasto** llega como una factura de 60,50 € y hay que sacarle la base:
  `extractVatFromGross()` en `expense.util.ts`.

Viven en ficheros distintos y con nombres explícitos justo para que nadie las
confunda. Confundirlas **no da un error**: da una cifra creíble y equivocada, que
es la peor clase de fallo con dinero. Si algún día alguien unifica los dos
módulos, esta es la razón por la que no debe.

### `analytics.util.ts` es la única autoridad sobre qué cuenta como ingreso

Y es lo más importante del módulo de Informes, por encima de cualquier gráfico:
una cifra de ingresos mal definida no da un error, da un número creíble y
equivocado, y a partir de ahí todo lo demás miente igual.

⚠️ **Una fianza NO es un ingreso, y su devolución tampoco.** Es dinero del
cliente que la empresa custodia y devuelve. El informe anterior sumaba **todo**
pago cobrado sin mirar su tipo, así que una fianza de 300 € cobrada y devuelta
contaba **600 €** de «facturación» — 300 al cobrarla y otros 300 al devolverla,
porque la devolución también es un pago con importe. La **retención** sí es
ingreso: esa no vuelve.

⚠️ **Las bases no son la misma en todo, y por eso el número lleva al lado qué
mide.** Los ingresos y los gastos se cuentan **cuando el dinero se mueve**; las
comisiones de colaborador, **cuando se devengan** aunque no estén pagadas
(decisión de Dorel, por prudencia: nunca creerse más rico de lo que uno es).
Mezclar dos criterios es legítimo mientras se diga.

⚠️ **El reparto a los propietarios es una salida más, y se cuenta ESTÉ O NO
reconocido** (`collaboratorOutgoings()`, 12 de septiembre de 2026). Desde que el
devengo se deriva, un reparto vive en su reserva cerrada hasta que un
administrador lo apunta, y eso puede tardar semanas: mirando solo
`collaboratorSales`, todo ese dinero no se restaría y Velto aparecería ganando
una parte del alquiler que no es suya. La función suma las dos fuentes y
descuenta por `reservationId` lo ya reconocido, para no contarlo dos veces. Hay
test de las tres cosas.

⚠️ **Y va en su propia línea, no fundido con las comisiones.** Son dos conceptos
que se pactan y se justifican distinto; juntos no se puede responder a «¿cuánto
me cuestan los coches que no son míos?».

⚠️ **El beneficio se calcula sobre la base SIN IVA.** Restar gastos de un importe
con IVA sin quitárselo a los ingresos infla el resultado un 21 %. Y esa base es
**estimada** —un cobro libre no tiene reserva y los cargos extra no llevan
desglose—, así que la pantalla lo dice: para lo fiscal están las facturas.

Lo pendiente de cobrar y lo pendiente de pagar van **fuera** del beneficio, en su
propia franja: es dinero que se espera, no que se tiene.

### Los gráficos son propios, y tienen reglas

Tres componentes en `shared/components/charts/` (línea, donut, barras), sin
dependencia nueva. Lo que hay que respetar al tocarlos o añadir uno:

- **Un solo eje, siempre.** Dos escalas en un mismo dibujo permiten hacer que dos
  líneas parezcan lo que uno quiera moviendo un cero.
- **Leyenda con dos o más series y tabla con los mismos números.** Un valor que
  solo se lee pasando el ratón no existe para quien imprime o va con el teclado.
- **La paleta se valida con el guion del skill `dataviz`, no a ojo.** El candidato
  `#33B39E` falló la banda de luminosidad; `#20A48F` pasa. El conjunto actual pasa
  contra el fondo oscuro (`#14181A`) y el claro.
- **El color sigue a la entidad, nunca a su posición en un ranking.**

⚠️ **El `viewBox` del gráfico de líneas sigue al ancho real, y no es cosmético.**
Con 720 unidades metidas en los 358 px de un móvil todo se reduce a la mitad —
**el texto también**: las etiquetas salían a 5 px. Igualando unidades a píxeles,
un `font-size="10"` mide 10 px en los dos sitios, y en pantalla estrecha se
enseñan **menos meses** en vez de los mismos más pequeños.

⚠️ **El elemento del componente es el que entra en la rejilla, no la figura de
dentro.** `<app-donut-chart>` es `display: inline` por defecto: la celda se
estiraba y la tarjeta no. Lo arregla `:host { display: block; height: 100% }` en
`charts.scss`.

⚠️ **Y `.chart` vive en `charts.scss`, encapsulado en los componentes de
gráfico.** Una plantilla de pantalla que se ponga `class="chart"` no lo alcanza —
la misma trampa que `.form-control`. Si una tarjeta de fuera necesita esa chapa,
la declara su propio SCSS.

### Otros utils

- `payment-summary.util.ts` — resumen financiero, derivado de la colección `payments` (source of truth)
- `expense.util.ts` — el IVA de los gastos, la mezcla con el mantenimiento y los totales
- `analytics.util.ts` — los números de Informes (arriba)
- `reservation-date.util.ts`, `acriss-code.util.ts`

### Reglas de dominio

- ⚠️ **La aseguradora, la póliza y el teléfono de asistencia son del COCHE.** Están en
  `Vehicle`, se rellenan en la ficha de cada vehículo y **no se congelan en el snapshot**:
  el contrato los lee al generarse, porque lo que hay que imprimir es la póliza vigente el
  día de la firma, no la que hubiera al crear la reserva. Nacieron como datos de empresa en
  `company-config.ts` y duraron un día: con un valor único, el segundo coche de la flota
  habría salido con la póliza del primero.
- ⚠️ **El contrato no puede remitir a un dato que no imprime.** Pasó tres veces: la póliza
  y el teléfono de asistencia («constan en Datos del vehículo» — no constaban), el nivel de
  combustible de entrega («sección Estado del vehículo», que solo existe si hay inspección
  y el contrato se firma **antes**) y la dotación, enumerada sin acreditar. Si vas a cobrar
  apoyándote en una sección, esa sección tiene que estar el día de la firma.
  **Y una cuarta**: las cláusulas remitían al «parte de entrega, que ambas partes firman»,
  un documento que no se generaba, no se entregaba y no firmaba nadie. Se resolvió el 8 de
  septiembre de 2026 por los dos lados a la vez —quitando la exigencia de firma del texto
  **y** construyendo el parte—, porque arreglar solo el texto habría dejado una remisión a
  un documento inexistente, y arreglar solo el documento, una firma que nadie iba a hacer.
  ⚠️ Al reescribir esas cláusulas, la primera redacción remitía a la sección «Conductores
  adicionales» y el PDF la titula «Conductores **autorizados** adicionales» —y solo la
  imprime si hay alguno—. **Comprueba el rótulo literal antes de citarlo**, o mejor, remite
  al contrato entero, que es cierto siempre.
- **El kilometraje se pacta o no se cobra.** `includedKmPerDay` y `extraKmPrice` se congelan
  en `pricingSnapshot` —como el precio— y se imprimen en «Precio y fianza» con su cláusula
  propia. El cargo de la devolución los lee **del snapshot, sin respaldo al vehículo**: una
  reserva sin ellos es una reserva en la que no se pactó kilometraje.
- ⚠️ **Las referencias entre cláusulas van por nombre, no por número.** `clause()` numera
  **por posición** y descarta el prefijo del título, así que insertar una cláusula renumera
  todo lo siguiente y una referencia a «la cláusula 6» se rompe en silencio.
- **Los conductores adicionales los exige el contrato, no la UI.** La cláusula 2 dice que
  solo conducen las personas «expresamente declaradas… identificadas nominalmente», así que
  `Reservation.additionalDrivers` guarda nombre, documento y carné de cada una. Se congelan
  en el contrato como snapshot, se imprimen bajo el arrendatario y **se le enseñan al
  cliente en la pantalla de firma**: su firma es el acuerdo sobre quién conduce.
  ⚠️ **Con el contrato firmado no se tocan** —el PDF sellado no se puede regenerar— y
  cambiarlos **no regenera el contrato solo**: la pantalla avisa, porque entregar un
  contrato que no nombra a quien conduce es justo lo que la cláusula prohíbe.
  ⚠️ Lo normal es elegirlos de la lista de clientes: el caso real son **cuadrillas** que
  comparten coche y ya están dadas de alta.
- Los **cargos extra solo nacen desde la inspección de devolución**. Un solo sistema, sin doble fuente. Todavía **no llevan desglose de IVA**: el contrato se genera antes de que existan.
- **Un gasto de mantenimiento se registra en `vehicleMaintenance`, no en `expenses`.** El
  módulo de Gastos **lee** su coste y lo suma; escribirlo en los dos sitios daría dos
  fuentes de verdad para el mismo euro. Es la misma regla que hace de `payments` la única
  fuente del dinero que entra.
  ⚠️ Su coste **no tiene desglose de IVA** —se teclea como un importe suelto, sin tipo— y
  por eso en Gastos el bruto no es la suma de bases más impuestos. La pantalla lo dice
  («IVA soportado · sobre 1/3»); igualar los tres números sería inventarse ese IVA.
- ⚠️ **Sin ROI no se puede facturar exento a otro Estado miembro.** VELTO no está
  todavía en el Registro de Operadores Intracomunitarios —no está ni pedido a 10
  de septiembre de 2026, y tarda meses—, y sin él la exención del art. 25 no se
  sostiene y no hay NIF-IVA con el que aplicar la inversión del sujeto pasivo.
  Es decir: `exempt_eu` y `reverse_charge` **existen en la aplicación, pasan la
  validación y la AEAT acepta su registro**, pero no se deben usar en una factura
  real todavía — a un cliente de otro Estado miembro se le factura con IVA
  español, en régimen general. **La aplicación no lo impide**: es una decisión
  pendiente, anotada en [docs/verifactu-alta.md](docs/verifactu-alta.md) § 5 ter,
  y atarla hoy a un interruptor sería inventarse cuándo llega el ROI.
- El **descuento de fidelidad** (`Client.loyaltyDiscountPercent`, máx. 30 %) se asigna a mano y es independiente de `trustLevel`, salvo que bloquear a un cliente se lo retira. Cada cambio se anota en `loyaltyDiscountHistory[]` con autor y fecha.
- Pagos: 3 acciones en UI — Registrar cobro / Devolver fianza / Retener fianza.
  ⚠️ **`delivery_fee` y `collection_fee` son la entrega y la recogida a domicilio**, y
  no son cargos extra: ver «Entrega y recogida a domicilio» más arriba.
  ⚠️ **El `concept` de una fila lo pinta `PaymentConceptPipe`, y pasa SIEMPRE por el
  traductor.** `translate()` devuelve la clave tal cual si no la encuentra, así que el
  texto libre sale intacto y una clave guardada sale traducida. Hace falta porque
  `buildRepricedRow()` llegó a guardar `PAYMENT_TYPE_LABELS[type]` —la clave— en vez del
  tipo, y cualquier fila recreada quedó titulada «payments.types.remainingPayment». Se
  corrigió en origen, pero los documentos ya escritos se arreglan **al leerlos**, sin
  migrar nada. Si algún día se guarda otra clave en un campo que se pinta, esta es la
  forma: traducir al leer.
  ⚠️ **`rental_payment` no es un concepto, es «cobrarlo todo de una vez».** No tiene fila
  sembrada propia: `distributeRentalPayment()` lo reparte entre señal y resto, en ese
  orden, y el sobrante abre fila aparte. Creando fila propia —como hacía— el dinero
  contaba como ingreso pero no para `remainingPaid`, así que **la reserva se cobraba
  entera y no se podía cerrar nunca** (D-5).

#### El `concept` de un cobro: el ENUMERADO lo escribe el sistema, la frase la escribe una persona

⚠️ **Y usar el enumerado como centinela de «no escribió nada» costó 6 de las 11
filas de cobro de producción.** Lo vio Dorel el 4 de noviembre de 2026 en la
ficha de una reserva: dos filas tituladas **`rental_payment`** en negrita, con
«Señal» y «Resto alquiler» debajo. No faltaba ninguna clave —
`payments.types.rentalPayment` está en los tres idiomas—: lo que estaba en
crudo era el **concepto guardado en el documento**.

El mecanismo, que es el que hay que recordar porque tiene dos mitades que se
refuerzan:

- La ficha mandaba `concept: this.newPayment.concept || this.newPayment.type`
  con el campo vacío, o sea el **enumerado**.
- `settlePendingPayment()` lo deshacía comparando contra `payment.type` —el tipo
  de la fila **destino**, no el que mandó el formulario—. Al repartir un «pago
  completo», `'rental_payment' !== 'initial_payment'` es cierto: lo tomaba por
  concepto tecleado y **pisaba** el «Señal reserva» sembrado, en las dos filas.
- Y al leer, `PaymentConceptPipe` solo resolvía «el concepto **es** su propio
  tipo», así que un concepto con **otro** enumerado dentro caía en la rama del
  texto libre y se pintaba verbatim.

La regla, ahora en un solo sitio (`payment-concept.util.ts`, y su gemelo
`functions/src/payment-concept.ts`): **si el concepto es un valor de
`PaymentType`, no lo escribió el operador** — ni se conserva al escribir, ni se
pinta al leer; se contesta con el rótulo del **tipo de la fila**.

⚠️ **Y el tipo de la fila, no el del concepto.** Esa fila rota son 50 € de
señal: titularla «Pago completo del alquiler» sería cambiar un rótulo crudo por
uno que miente.

⚠️ **El arreglo al leer tiene que estar en los DOS lados o no sirve.** El pipe
es de Angular y **no alcanza al recibo en PDF**, que lo genera una Cloud
Function —la misma razón por la que la aritmética del IVA está duplicada—. Las
seis filas admiten recibo, así que el enumerado acababa impreso en un papel que
se le da al cliente. Y hay dos superficies más de cara al cliente que tampoco
pasan por el pipe: la pantalla pública `/pay/:id` —`getPaymentCheckout` devuelve
ahora una **clave i18n**, porque el idioma lo elige el cliente allí— y
`Ds_Merchant_ProductDescription`, que es lo que pinta la pasarela del banco y
va en el extracto de la tarjeta.

⚠️ **Lo ya escrito NO se migra**: se resuelve al leerlo, que es la forma de la
casa. El «Señal reserva» sembrado se perdió al pisarse y solo se puede
reconstruir desde el `type`, que es justo lo que hace el util.

⚠️ **Y desde aquí los conceptos sembrados son el TIPO, los cinco.** «Señal
reserva», «Resto alquiler» y «Fianza» eran literales en castellano —la propia
nota de `buildInitialPaymentRows()` ya los declaraba pendientes— y
`translate()` devuelve tal cual lo que no es clave, así que un operador rumano
los leía en español y el recibo de un cliente inglés los imprimía igual. Las
filas ya escritas se quedan con su literal y se ven como se veían.

⚠️ **La tabla de rótulos de las functions tiene que estar COMPLETA y el
compilador no lo comprueba**, porque el enumerado vive en la app y allí la clave
es `string`. Faltaban `delivery_fee` y `collection_fee` —dos de los que sí
admiten recibo—, así que `paymentTypeLabel()` devolvía **cadena vacía** y el PDF
salía sin rótulo y con el enumerado debajo. Lo cubre un test que los enumera.
- La **fianza es editable y puede ser 0**: a los clientes conocidos no se les cobra. Una fianza a 0 nace `waived` con **motivo obligatorio** (`buildDeposit` en `deposit.util.ts` lanza si falta). No es cosmético: `isDepositSettled()` solo da por resuelta una fianza a 0 **si hay motivo**, así que sin él la reserva no se puede cerrar nunca.
  ⚠️ **Y un campo numérico VACÍO no es un campo ilegible.** Confundirlos hacía la
  fianza imposible de bajar a 0: el manejador decía «lo que no se pueda
  interpretar, vuelve al valor por defecto», y un `input[type=number]` vaciado
  emite `null`, que `parseFloat(String(null ?? ''))` convierte en `NaN` — o sea
  ilegible, o sea de vuelta a los 150 €. Borrando con retroceso el importe se
  reponía solo en cuanto desaparecía el último dígito, y para poner 0 había que
  seleccionar y sobrescribir (23 de septiembre de 2026). **Son tres estados y no
  dos**: sin tocar (manda el defecto del coche), con un importe puesto, y vacío
  —que es una decisión del operador y hace falta una bandera aparte para
  distinguirlo, porque en `depositOverride` el `null` ya significa «sin tocar»—.
  El mismo patrón estaba en el precio acordado, donde vaciar «540» para escribir
  «200» dejaba **540200**; allí vacío significa «no hay precio acordado», o sea
  la tarifa, y no 0. Al tocar un campo numérico con valor por defecto,
  comprueba los tres estados.
- **La señal también puede ser 0, y entonces la reserva nace CONFIRMADA.**
  `buildInitialPayment()` en `payment-summary.util.ts` la crea `waived`, no
  `pending`. ⚠️ **«0,00 € pendiente» es una deuda que nadie puede cobrar**, y
  costaba dos cosas a la vez: a `confirmed` solo se llegaba **cobrando** la
  señal (`reservationStatusAfterPayment`, que corre al registrar un cobro), así
  que sin señal la reserva se quedaba `reserved` de por vida —y con ella, el
  justificante de reserva, que exige `confirmed`, no se podía emitir nunca—; y
  la ficha enseñaba «Señal 0,00 € · Pendiente» al lado de un cero que el
  operador acababa de decidir. Lo resuelve
  `reservationStatusAfterInitialChange()`, que contesta lo mismo al crear y al
  editar.
  ⚠️ **Aquí el motivo NO es obligatorio, al revés que en la fianza**, y la
  asimetría tiene razón: el de la fianza es lo único que deja cerrar la reserva
  (`isDepositSettled`), mientras que ningún guard depende de la señal — el
  precio entero sigue exigido en `remainingPayment` y `canStartPickup()` no
  entrega el coche sin cobrarlo. No se perdona dinero, se cobra más tarde.
  ⚠️ **Y lo cobrado manda sobre lo que se pida** (`initialPaymentStatus`):
  bajar a 0 una señal ya cobrada la deja `paid`, no `waived`. Decir que no se
  pidió nada cuando entraron 30 € dejaría la reserva contando una cosa y
  `payments` otra; si hay que devolverlo, eso es una devolución.
- La autorización de usuarios vive en la colección `authorizedUsers` de Firestore (doc ID = email en minúsculas, `active: true`), **no** en Firebase Console.

### «Crear reserva» desde la ficha del coche

La petición llega por el coche —«¿me alquilas esta furgoneta?»— y el asistente
empieza por las fechas, así que había que ir a Reservas, teclear unas fechas a
ciegas y buscar el coche entre los resultados. Lo pidió Dorel el 5 de noviembre
de 2026: *«si alguien me pide alquilar este coche, me gustaría poder realizar
una reserva, ver el calendario de disponibilidad al igual que en la web pública
y seguir el curso de nueva reserva para este coche hasta el final»*.

⚠️ **No es un flujo nuevo: es la MISMA puerta que «Convertir en reserva», con
un parámetro menos.** El coche viaja en la URL (`/reservations/new?vehicleId=…`)
y lo único que cambia es en qué paso se para el asistente, porque lo que falta
por decidir es distinto: con fechas salta al cliente, sin ellas se queda en el
de fechas. Crear un alquiler sigue siendo una sola escritura con sus filas de
cobro; duplicar eso desde la ficha habría sido una segunda forma de crear
reservas.

⚠️ **Se salta el paso del coche, pero NO su comprobación.** Al buscar, si el
coche fijado sale disponible se selecciona solo y se va al cliente; si no, se
queda en la lista **con su motivo al lado**, igual que al convertir una
solicitud. Entre el calendario y la realidad están la ITV, el seguro y el
estado del coche, que `searchAvailability()` sí mira y el calendario no.

⚠️ **Y se puede soltar.** «Elegir otro coche» devuelve el asistente a la
búsqueda normal: el operador entró por un coche y puede acabar vendiendo otro,
que es lo que pasa en el mostrador.

#### El calendario de disponibilidad, y en qué se aparta del de la web

La aritmética vive en
[availability-calendar.util.ts](src/app/shared/utils/availability-calendar.util.ts),
**gemela de `web/src/lib/calendario-coche.ts`** y duplicada por lo mismo que el
IVA y la curva: la web es una tercera build y no comparte módulo. Si cambia la
regla allí, cambia aquí — y los dos tests afirman los mismos casos.

⚠️ **Aparte de la pantalla y con tests, por lo mismo que el QR y el aspa: un
calendario mal calculado tiene exactamente la misma pinta que uno bueno.** Lo
que se rompe en silencio es peor que un dibujo feo — ofrecer un día ocupado, o
cerrar un rango **por encima** de una reserva— y acaba en un cliente que se
planta a por un coche que no está. Por eso `pickDay()` empieza de nuevo en vez
de cerrar un rango que salta una reserva, y hay un test de ese caso.

Tres diferencias con el de la web, y las tres son deliberadas:

- ⚠️ **NO se aplica el día de preparación.** La web bloquea el día siguiente a
  una devolución (`disponibleDesde` en `functions/src/public/core.ts`) porque
  allí no hay nadie; aquí hay un operador que sabe si el coche está listo. El
  calendario tiene que decir lo mismo que `searchAvailability()`, que es quien
  después deja crear la reserva: uno más estricto pintaría de rojo días que el
  asistente acepta, y entonces no se usaría.
- ⚠️ **No hay «fuera de horizonte».** La web mira 180 días porque es lo que el
  backend público comprueba; el backoffice lee las reservas del coche enteras,
  así que un día lejano sin reserva está libre de verdad.
- ⚠️ **Una reserva con fechas ilegibles se SALTA en vez de bloquear.** Es al
  revés que la regla de la web («ante la duda no publicar»), y se puede porque
  aquí el calendario solo propone: marcarla sería pintar de rojo un día
  inventado, y `searchAvailability()` vuelve a cruzarlo todo antes de guardar.

⚠️ **Y NO usa `toDate()` de `reservation-date.util`**, que ante un valor
ilegible **cae a HOY** —hace bien: lo escribieron para que el pipe `date` no
tumbe una pantalla entera—. Aquí eso marcaría el día de hoy como ocupado por
una reserva que nadie puede leer: un día bloqueado al azar y sin explicación.
Lleva su propio lector estricto, como ya hace `public/core.ts` por la misma
razón.

⚠️ **El calendario elige DÍAS y la hora la pone `PICKUP_HOUR`** (las 10:00, la
de apertura y la misma que usa la web). Rellena los campos y **no busca solo**:
la hora es una suposición que el operador casi siempre corrige con lo que se
habló por teléfono, y buscar ahí comprobaría la disponibilidad contra una hora
inventada.

### Crear una reserva es una sola escritura

`commitReservationWithPayments()` mete la reserva **y sus filas de pago** en un
`writeBatch`: entra todo o no entra nada. Eran cuatro escrituras sueltas, y si fallaba
cualquiera menos la primera quedaba una reserva creada sin nada que cobrar mientras la
pantalla decía que no se había podido crear — y el operador la creaba otra vez.

El id se pide antes con `doc(collection)`, porque las filas de pago lo llevan dentro;
`addDoc` no vale, solo devuelve el id después de escribir.

⚠️ **Un concepto a 0 no genera fila** (`buildInitialPaymentRows` en el util). Una fianza
exenta no es una fianza pendiente de 0 €: es que no hay fianza, y sembrarla dejaría una
fila incobrable que impide dar la reserva por pagada.

⚠️ **Lo que el servicio rechaza viaja como clave i18n, no como frase.** Las
comprobaciones de disponibilidad lanzaban `'Vehicle no longer available…'` en inglés duro,
así que la capa de avisos no lo distinguía de un fallo cualquiera y ofrecía «Reintentar» —
que iba a fallar igual, porque hay que cambiar de coche o de fechas.

### Cómo se escribe lo que el operador teclea

`text-case.util.ts` es la única autoridad, y separa dos cosas que no se
parecen:

- **Un nombre se capitaliza** (`capitalizeWords`): personas, marcas,
  poblaciones, direcciones, razones sociales, proveedores, lugares de recogida.
  Respeta guiones, barras y apóstrofos —«Madrid-Barajas», «O'Brien»— y deja en
  minúscula las preposiciones internas, que es la regla del español: «Arganda
  **del** Rey», no «Arganda Del Rey».
- **Una referencia va en MAYÚSCULAS y sin espacios** (`toReference`): matrícula,
  bastidor, DNI, carné de conducir, NIF. No es texto libre, es un
  identificador que después hay que cuadrar con un papel de fuera.

⚠️ **Y las dos pasan por `transformInput()`, nunca por una asignación a
`input.value`.** Asignarlo directamente manda el cursor al final en cada tecla,
así que corregir un dígito en medio de una matrícula te salta al final y la
siguiente pulsación cae en el sitio equivocado. En un móvil, donde el cursor se
coloca tocando, esos campos se sienten rotos.

⚠️ **Esto no es cosmética de formulario: casi todo acaba impreso.** El lugar de
recogida sale en el presupuesto y en el contrato; el nombre de un conductor
adicional, en la cláusula que autoriza a quien conduce; el domicilio del
destinatario, en una factura que **no se puede editar ni borrar**; el NIF, en el
registro que se manda a la AEAT. Un «juan garcía» en minúsculas sale así en el
PDF que el cliente firma.

⚠️ **El fallo que se repite es el campo que nace fuera del formulario.** Los
nueve que faltaban el 23 de septiembre de 2026 eran todos así: el alta rápida de
propietario dentro de la ficha de vehículo, el alta rápida de cliente dentro del
asistente, la aseguradora, los conductores de la pantalla de edición, el NIF del
colaborador, el del destinatario de una factura. Se escribieron aparte del
formulario al que pertenecen y se quedaron sin la regla. **Al añadir un campo de
nombre o de referencia, la pregunta es cuál de las dos funciones le toca.**

### Cómo se llaman los ficheros

`storage-name.util.ts` es la única autoridad, y separa dos reglas que es fácil
mezclar.

⚠️ **Un fichero se llamaba como lo llamara el móvil.** Una foto de coche se
guardaba como `1758291600000-IMG_20260919_143201.jpg` y el DNI de un cliente
como `1758291600000-Screenshot_2026-09-19.png`. Dentro de la carpeta de su ficha
se sabe de quién es; **fuera de ella no**, y es ahí —descargado, adjunto a un
correo, abierto desde el disco— donde hace falta saberlo. Ahora el nombre lleva
el dato que identifica: `4466LKK_mfk3n1.jpg`,
`Andreea-Mitoseriu_X1234567L_driving-license_mfk3n1.png`,
`4466LKK_pickup_exterior-front_mfk3n1.jpg`.

⚠️ **Lo que se SUBE no se traduce; lo que se DESCARGA sí.** El nombre de un
objeto de Storage es un dato: con palabras traducidas dentro, el mismo coche
tendría ficheros con prefijos distintos según el idioma del operador que los
subió, y buscar en el bucket dejaría fuera la mitad. Por eso ahí solo entran
datos del negocio y valores de enumerado. El nombre de una **descarga** lo lee
una persona, así que sigue la misma regla que los PDF: el idioma de la
plataforma, con las palabras ya traducidas por quien llama.

⚠️ **`_` separa campos y `-` une palabras**, también dentro de un enumerado:
`driving_license` sale `driving-license`. Así el nombre se puede partir por `_`
y saber qué es cada trozo.

⚠️ **El sufijo único no es decorativo.** En Storage subir dos veces el mismo
nombre **pisa el anterior sin avisar**: sin él, la segunda foto de un coche
borraría la primera y la ficha se quedaría con dos entradas apuntando al mismo
fichero.

⚠️ **Y una barra dentro del nombre crea una carpeta.** Por eso `slugForFile()`
no la deja pasar — ni en el nombre de un cliente ni en una matrícula mal
tecleada.

Quedan con su nombre original las facturas de **gastos** y de
**mantenimiento**: llegan de un proveedor ya llamadas `factura-taller.pdf`, que
es descriptivo. El problema son las fotos de móvil y las capturas.

### Descargar un contrato bajaba una CARPETA

⚠️ **Apuntar un enlace a la URL de Storage no descarga lo que parece.**
Medido contra la respuesta real: Storage **no manda `Content-Disposition`
ninguna**, solo `content-type: application/pdf`. Sin esa cabecera el navegador
saca el nombre **de la ruta de la URL** —`…/o/contracts%2F<reservaId>%2Fcontract-signed.pdf`—,
la descodifica y trata **cada barra como un directorio**: se bajaba una carpeta
con el id de la reserva y dentro un PDF llamado `contract-signed.pdf`. Dos
identificadores y ni rastro del cliente ni del coche.

⚠️ **Y la causa de que se llegara ahí es CORS, no el nombre.** El `fetch` al
blob falla **siempre** mientras el bucket no tenga configuración de CORS
—«No 'Access-Control-Allow-Origin' header is present»—, así que la descarga se
va por el respaldo, que es justo el camino que produce la carpeta.

⚠️ **Cuidado al comprobarlo con `curl`:** el camino de **error** sí manda
`access-control-allow-origin: *`. Probando contra un objeto inexistente sale un
403 con la cabecera puesta y se descarta CORS por un falso negativo — pasó. Hay
que probar contra un objeto que exista, o mirar la consola del navegador.

La configuración está en `storage.cors.json` y se aplica **una vez por bucket**:

```bash
gcloud storage buckets update gs://velto-store.firebasestorage.app --cors-file=storage.cors.json
gcloud storage buckets update gs://rentalcar-veltomobility.firebasestorage.app --cors-file=storage.cors.json
```

⚠️ **`gcloud` SÍ está instalado aquí; lo que falla es el SHELL.** El lanzador de
`gcloud` es un script que busca `python3` en el PATH, y desde Git Bash ese
`python3` resuelve al stub de la Microsoft Store, que contesta «Permission
denied» — de ahí la conclusión equivocada de que la máquina no lo tenía. Desde
**PowerShell funciona** (SDK 583.0.0, comprobado el 21 de septiembre de 2026), y
desde un shell tipo Unix se llega igual:

```bash
powershell.exe -NoProfile -Command "gcloud storage buckets describe gs://velto-store.firebasestorage.app --format='default(cors_config)'"
```

Cloud Shell sigue valiendo, pero no hace falta. Lo que **no** hay es interfaz: ni
la consola de Firebase ni la de Cloud tienen pantalla de CORS.

⚠️ **Y comprobarlo es `describe`, no una petición de prueba.** Un preflight
`OPTIONS` contesta **lo mismo en un bucket configurado y en uno que no**
—`access-control-allow-origin: *` y la misma lista de métodos—, así que no
distingue nada; y un `curl` contra un objeto inexistente devuelve un 403 que
también trae la cabecera. Dos señales falsas seguidas en el mismo asunto. Lo que
vale es `gcloud storage buckets describe … --format='default(cors_config)'`, o
un `fetch` de verdad desde el navegador contra un objeto que exista.

Aplicado en los dos buckets el 21 de septiembre de 2026.

Por eso `triggerDownload()` baja el fichero a un blob y pone el nombre con
`a.download`: así no hay ruta que interpretar. El contrato se llama
`Contrato_4466LKK_Andreea-Mitoseriu_firmado.pdf`, compuesto por
`contractFileName()` — que lo usan la ficha del contrato **y** la de la reserva,
porque ya llegaron a ofrecer nombres distintos para el mismo fichero.

⚠️ **Y si la descarga falla, el respaldo vuelve a traer la carpeta.** Abrir la
URL en otra pestaña es el mismo fallo por la puerta de atrás, así que
`triggerDownload()` **relanza** después de abrirla y quien llama lo dice: lo que
se abre no es lo que se pidió.

## Borrar un documento no borra sus ficheros

⚠️ **Firestore y Storage son dos servicios distintos.** Borrar el documento deja los
ficheros donde estaban, con su token de descarga vivo. En un cliente eso no es desorden:
lo que se queda en `clients/{id}/documents/` es **el DNI y el carné de una persona** cuya
ficha ya se pidió borrar.

Lo resuelve `StorageService.deleteFolder()`, conectado en vehículos, clientes y
mantenimiento; los gastos ya borraban su factura. **Storage no tiene borrado recursivo**:
lista y borra uno a uno, bajando también por los prefijos.

Dos reglas, y las dos importan:

- **Los ficheros van antes que el documento.** Si Storage falla, la ficha sigue ahí y se
  puede reintentar; al revés se pierde el rastro de qué había que borrar.
- **Un fichero que se resista no aborta el borrado**, solo se registra. Dejar la ficha a
  medio borrar es peor que quedarse con un huérfano.

⚠️ La ruta del mantenimiento lleva el vehículo dentro
(`vehicle-maintenance/{vehicleId}/{maintenanceId}/…`), así que hay que **leer el documento
antes de borrarlo**: después ya no se sabe de qué coche era.

**Qué se puede borrar, y qué no** (M-47). Las dos limitaciones son deliberadas:

- **Una reserva con contrato firmado, no.** Ese documento acredita un alquiler que
  ocurrió y `firestore.rules` prohíbe borrarlo incluso a un administrador, así que borrar
  la reserva lo dejaría apuntando al vacío. Para esas está cancelar. Borrar una reserva sí
  se lleva sus pagos, sus inspecciones y las fotos de Storage, todo en un `writeBatch`.
- **Un cliente con reservas, no.** Su nombre y su documento siguen dentro del
  `clientSnapshot` de cada reserva y de cada contrato: quitar la ficha no borraría nada,
  solo dejaría un cliente al que el histórico apunta y que ya no se puede abrir. Un
  borrado real de datos personales pasaría por **anonimizar** esos snapshots, que es otra
  tarea.

## Firestore: lo que escucha se llama `watch…` y lo que lee una vez, `get…`

⚠️ **No es estilo: es lo único que separa dos cosas que se usan distinto**, y
las dos han fallado de verdad.

**Lo que cambia desde fuera hay que escucharlo.** Quien da un cobro por bueno es
el webhook de Redsys y quien firma un contrato es el cliente en su móvil, los
dos minutos después de que el operador abriera la pantalla. Con `getDocs` la
pantalla se queda mintiendo hasta que alguien pulsa F5 — y quien acaba de ver
pagar al cliente delante no entiende por qué la aplicación dice que no. Hoy
escuchan la lista de Pagos, la ficha del pago, la ficha del contrato, la ficha
de la reserva y sus pagos, y las notas internas.

⚠️ **Un stream vivo NO se refresca volviéndolo a llamar: se vuelve a
suscribir.** `takeUntilDestroyed` corta al salir de la pantalla, **no entre
llamadas**, así que un `watch…()` invocado después de cada mutación «para
refrescar» apila un oyente de Firestore por mutación — y con él, todo lo que
haya en el `next`: en la ficha de la reserva, una reconciliación de pagos y una
escritura. Eran siete llamadas de más repartidas por tres pantallas. No hacen
falta: quien escribe es el servicio o una Cloud Function, y Firestore reemite
solo.

⚠️ **Y el método de una vez no se convierte, se deja.** Un stream vivo no
termina, así que quien espera a que **termine** se queda colgado sin decir nada:
`.toPromise()` —lo usa `sendSignedContractEmail`—, `lastValueFrom()` y, el que
más duele, un `forkJoin`, que no emite hasta que todas sus fuentes acaban; por
eso `inspection.service.ts` lleva `.pipe(first())`. (`firstValueFrom` sí
resuelve con la primera emisión y no cuelga; lo que deja es un oyente abierto
para leer una vez.)

## Firestore: una fecha de reserva NO se puede consultar por RANGO

⚠️ **`toTimestamp()` no devuelve un `Timestamp`: devuelve un objeto plano
`{ seconds, nanoseconds }`**, y el SDK lo escribe como un **mapa**. Firestore
ordena **por tipo antes que por valor**, así que
`where('returnDateTime', '>=', unaFecha)` compara un timestamp contra mapas y
**no devuelve ni un documento**: ni error, ni aviso, ni resultado. Medido el 7 de
noviembre de 2026 documento a documento en desarrollo — las seis reservas
guardadas así, mientras `updatedAt` y `signedAt` sí son `Timestamp` de verdad
porque los escribe el admin SDK.

Lo que costó: **`sendDailyDigest` llevaba desde el 10 de septiembre saliendo sin
una sola entrega ni devolución**, y los días sin vencimientos ni solicitudes no
salía siquiera, porque `mereceEnvio()` no tenía nada que contar. El correo de la
mañana decía la verdad sobre todo menos sobre los coches.

⚠️ **Y tapaba un segundo fallo en el mismo sitio: el campo es
`reservationStatus`, no `status`.** El resumen filtraba por `r['status']`, que no
existe en el documento, así que comparaba contra `undefined` y **no filtraba
nada** — una reserva cancelada habría salido como entrega de mañana. No se vio
porque el primer fallo llegaba antes: no había nada que filtrar. Ya estaba
avisado en un comentario de `generateBookingConfirmationPdf.ts`.

La forma, y es la única que hay mientras el campo sea un mapa: **se acota por
estado en la consulta y el rango se filtra en memoria.**
`caeEnElRango()` y `ESTADOS_CON_MOVIMIENTO`, en
[daily-digest.ts](functions/src/alerts/daily-digest.ts), con tests de las cuatro
formas que llegan de verdad (`{seconds}`, `{_seconds}`, `Timestamp`, `Date`) y
de los bordes en hora de Madrid. El precio conocido: lo que nadie cierra sigue
dentro de esos estados y se lee cada vez.

⚠️ **Lo que NO se ha hecho es migrar el campo**, y es deliberado: son fechas de
reservas vivas en producción, y un cambio de forma ahí se prueba contra una copia
—no contra la base— y se despliega en dos pasos. Un `orderBy('pickupDateTime')`
tiene el mismo problema de fondo, así que **antes de consultar una fecha de
reserva hay que mirar cómo está guardada**.

> Es la tercera vez que este mapa muerde con la misma forma. Ya vació el
> calendario —allí era `new Date({seconds})` dando `Invalid Date`— y ya obligó a
> escribir el `toDate()` de cuatro ramas. **El dato no es lo que el nombre del
> campo dice que es.**

## Firestore: `undefined` está prohibido

Firestore lanza `Cannot use 'undefined' as a Firestore value`. Hay dos defensas y conviene conocer ambas:

- **Frontend:** `client.service.ts` tiene un método privado `cleanData<T>()` que limpia recursivamente. Ojo: está duplicado ahí, no es un util compartido.
- **Functions:** `admin-guard.ts` activa `ignoreUndefinedProperties: true` en la instancia de Firestore, y `generateContractPdf.ts` tiene además `stripUndefined()` local.

Al escribir en Firestore desde código nuevo, comprueba cuál de las dos aplica.

⚠️ **Los centinelas no se pueden limpiar.** `serverTimestamp()`, `arrayUnion()` e
`increment()` son objetos con propiedades propias (`_methodName`, `_elements`). Recorrerlos
con `Object.entries()` los convierte en **un mapa normal**, y a partir de ahí Firestore o
escribe ese mapa —así se corrompieron los timestamps de los contratos (F-4)— o entra en
`_elements` y delata el `undefined` de dentro (F-31, las notas internas).

El frontend usa un único limpiador, `cleanForFirestore()` en
[firestore-clean.util.ts](src/app/shared/utils/firestore-clean.util.ts), que invierte la
regla: **solo reconstruye objetos planos de verdad**. Cualquier cosa con prototipo propio
—centinelas, `Timestamp`, `DocumentReference`, `GeoPoint`, `Date`— pasa intacta. Los tres
`cleanData` duplicados de `reservation`, `client` y `vehicle-maintenance` delegan en él.

Aun así, **lo que viaja dentro de un `arrayUnion()` tiene que nacer sin `undefined`**: el
centinela no se limpia, así que el objeto se construye ya limpio (`buildReservationNote()`).

### Y por eso VACIAR un campo no es lo mismo que borrarlo

⚠️ **Limpiar `undefined` y `null` antes de un `updateDoc` tiene una consecuencia
que no se ve hasta que alguien intenta vaciar algo: la clave desaparece del
payload, y un `updateDoc` sin la clave DEJA INTACTO lo que hubiera en
Firestore.** Es decir, el formulario manda «sin fecha», el limpiador quita la
clave por el camino y el documento conserva la de antes. Al recargar, vuelve.

Es exactamente lo que Dorel reportó el 23 de septiembre de 2026 —«la fecha no me
la permite borrar»—, y el fallo **no estaba en la pantalla**: el campo se vaciaba
perfectamente. Y no era una fecha: eran los **diez** campos opcionales del
mantenimiento, más otros tres en Gastos, todos igual y todos en silencio.

La forma correcta ya estaba en el repositorio, en `vehicle.service.ts`: un campo
**presente y vacío** viaja como `deleteField()`, que es lo único que Firestore
entiende como «quita esto»; uno **ausente** se deja en paz, que es lo que un
`Partial<…>` significa. Hoy lo hacen `vehicle-maintenance.service.ts` y
`expense.service.ts`, cada uno con su lista de campos vaciables.

⚠️ **El centinela se añade DESPUÉS de limpiar, nunca dentro**, por lo mismo que
el resto: `deleteField()` es un objeto con propiedades propias y un limpiador que
lo recorriera lo dejaría en un mapa vacío — Firestore escribiría `{}` en vez de
borrar.

⚠️ **Y esto pasó de raro a diario con el aspa.** Vaciar un campo entero a mano
era algo que casi nadie hacía; desde que hay un aspa en cada campo, está a un
toque. Si añades un servicio con campos opcionales editables, esta comprobación
va en la lista.

## i18n

Tres idiomas: **es** (por defecto), **en**, **ro**. Archivos en `src/assets/i18n/`.

Las claves siguen jerarquía por módulo: `vehicles.*`, `reservations.*`, `payments.*`, `inspections.*`, `contracts.*`, `workflow.*`, `dashboard.*`, `clients.*`, `common.*`.

Las razones de bloqueo del workflow usan prefijo `workflow.*` para que el pipe `translate` las muestre sin lógica extra.

**Los tres JSON son la única fuente de verdad.** Se editan a mano; no hay generador. Existió un pipeline (`used.js` → `filter.js` → `build-schema.js` → `build-translations.js`) que mantenía una segunda copia del árbol de claves y regeneraba los JSON desde ella: las dos copias divergieron y el auditor no lo detectaba porque filtraba usadas y presentes por la misma lista blanca de módulos, así que una clave con prefijo desconocido desaparecía de ambos lados. Está retirado.

**Al añadir texto visible:** añade la clave a los tres idiomas y ejecuta `npm run i18n:audit`, que falla con código 1 si hay claves faltantes, huérfanas o desalineadas.

### Claves compuestas

Varias plantillas construyen la clave al vuelo: `'reservations.steps.' + step`, y el workflow util usa `` `reservations.timeline.${key}` ``. Esas hojas no se pueden localizar buscando el literal, así que el auditor lleva un registro explícito en `DYNAMIC_KEY_SETS` (dentro de `audit.js`) con los valores posibles de cada prefijo.

**Si añades un prefijo compuesto nuevo, regístralo ahí.** El auditor falla al detectar un prefijo sin registrar — es lo que impide que se repita el caso de los 4 pasos del asistente y los 10 hitos del timeline, que se desplegaron sin traducir mientras el auditor daba el visto bueno.

### Regla de oro de los mapas `*_LABELS`

Los `Record<Enum, string>` de `shared/models/` contienen **claves i18n, nunca texto**. Un mapa con español dentro atraviesa el pipe sin cambios y el español se cuela en la UI inglesa y rumana.

Los getters de componente que leen esos mapas (`getStatusLabel()`, etc.) resuelven la clave con `translateService.translate()`, porque las plantillas los pintan sin `| translate`.

⚠️ `TranslateService.translate()` devuelve **la propia clave** si no la encuentra. Eso es lo que permite que el texto libre del operador atraviese el pipe intacto, y también lo que hace que una clave que falte se le pinte en crudo al usuario.

> Aquí ponía además que **no hay fallback a español**, y dejó de ser cierto: `translate()` busca en `es.json` antes de rendirse (`translate.service.ts`), así que una clave que falte solo en `ro.json` se lee en español en vez de en crudo. Lo que no tiene respaldo es una clave que no esté **en ninguno**. La paridad la sigue vigilando `i18n:audit`, que es quien no deja llegar a ese caso.

⚠️ **Y una clave puede faltar sin faltar en el repositorio: por CACHÉ.** El
dominio propio va detrás de Cloudflare y los ficheros de i18n se servían con
`max-age=3600`. Angular pone huella a los bundles —`main-APWSE7JM.js`— pero
**no a `assets/i18n/*.json`**, así que tras un despliegue se puede quedar el
**JavaScript nuevo con las traducciones viejas**: el código pide una clave que el
JSON cacheado no tiene y sale en crudo.

Medido el 21 de septiembre de 2026, minutos después de un despliegue:
`index.html` ya era del día y apuntaba al bundle nuevo, mientras
`assets/i18n/es.json` seguía siendo el del 19 y no traía
`reservations.pricing.loyaltyOverridden`. En `rentalcar-veltomobility.web.app`
—el dominio de Firebase, sin Cloudflare delante— ya estaba el bueno. Se arregló
solo al vencer el plazo.

Por eso `firebase.json` declara `Cache-Control: no-cache` en `/assets/i18n/**`:
se siguen cacheando, pero **revalidando**. Requiere desplegar hosting para que
tome efecto.

⚠️ **Aquí ponía que así «no pueden quedar desparejados del bundle que los pide»,
y es FALSO en el dominio propio de producción.** Medido el 17 de diciembre de
2026, con el mismo síntoma de arriba tres meses después: `rentalcar.veltomobility.com`
servía `assets/i18n/es.json` con `cf-cache-status: HIT` y `Age: 7446` sobre una
respuesta que el origen manda con `no-cache`, o sea **más de dos horas sin
revalidar ni caducar**. El `no-cache` llega intacto al navegador y el navegador
obedece; quien no obedece es el salto de en medio. Y por eso **Ctrl+F5 no lo
alcanza**: esa tecla vacía la caché del navegador y manda `no-cache` aguas
arriba, y el borde contesta `HIT` igual — comprobado mandando esa cabecera a
mano.

⚠️ **La cabecera no es inútil: lo que falta es la PURGA, y solo existe en un
camino.** `.github/workflows/firebase-hosting-merge.yml` tiene un paso «Vaciar la
caché de Cloudflare» que llama a `purge_cache` después de publicar, y su propio
comentario predice este fallo palabra por palabra. Pero **ninguno de los ocho
scripts `deploy:*` purga nada**, así que un `npm run deploy:prod:hosting` a mano
deja el borde sirviendo lo anterior hasta que venza el TTL. Es un control
compensatorio con un agujero de cobertura, no una regla que nadie acotó.

⚠️ **Y el borde se salta también `no-store`**, no solo `no-cache` —medido contra
`/d/…`—, así que esto alcanza a las cuatro rutas de cliente. De las 61 claves que
le faltaban al `es.json` cacheado, tres eran `payments.checkout.pageTitle`,
`preparing` y `payFailed`: la pestaña, el botón y el mensaje de fallo de
`/pay/:id`. O sea que esta caché puede enseñarle una clave en crudo **a un
cliente con la tarjeta en la mano**, que es justo lo que el release del 5 de
noviembre se cuidó de evitar por la otra puerta.

#### Y el mismo fallo lo tenía el HTML, que es el que decide qué bundle corre

⚠️ **`index.html` se servía con `max-age=3600` y la caché va por URL, así que
una pestaña podía correr el bundle ANTERIOR durante una hora — y una ruta sí y
otra no, en la misma sesión.** Salió el 9 de noviembre de 2026 verificando el
sobre del correo: la ficha de un contrato enseñaba el indicador nuevo y la lista
no, con el elemento ausente del DOM. No era el componente ni la plantilla: la
página corría `main-ZA5WZFRI.js` mientras el servidor ya entregaba
`main-C57FIF5W.js`. Es decir, **el síntoma es «mi cambio no ha salido» y lleva
derecho a buscar el fallo en el código**, que es la misma trampa que las
traducciones cacheadas, un nivel más arriba.

⚠️ **El `3600` no estaba escrito en ninguna parte: es el DEFECTO de Firebase
Hosting.** Por eso no se encontraba buscando en el repositorio — y por eso el
arreglo hay que escribirlo, no corregirlo.

Hoy el bloque `backoffice` declara `no-cache` en `/index.html` y en
`**/!(*.*)`, que son las rutas de la SPA —las que no llevan extensión—. Medido
en `velto-store.web.app` después de desplegar:

| | `Cache-Control` |
|---|---|
| `/`, `/index.html`, `/dashboard`, `/reservations/abc123` | `no-cache` |
| `/assets/i18n/es.json` | `no-cache`, como ya estaba |
| `/main-C57FIF5W.js` | `max-age=3600`, **sin tocar** |

⚠️ **Los bundles se quedan como estaban a propósito**: llevan la huella en el
nombre, así que una hora de caché no puede servir contenido equivocado — el
nombre cambia con el contenido. Lo que no lleva huella es justo el HTML.

⚠️ **El glob tiene que excluir lo que tenga extensión, o el arreglo se lleva por
delante la caché de los bundles.** `**` coincidiría con todo: las cabeceras se
evalúan contra la **URL pedida**, no contra el fichero que el rewrite acaba
sirviendo. De ahí `**/!(*.*)`.

⚠️ **Y las reglas de `headers` se ACUMULAN**, que era la duda al elegir el
orden: las seis rutas medidas salen con su `Cache-Control` **y** con el
`X-Robots-Tag: noindex, nofollow` del `**` anterior. Aun así van declaradas
después de aquella, porque si solo se aplicara la primera coincidencia el
`noindex` se conservaría y lo que no entraría es el `no-cache` — fallar del lado
que no descubre el backoffice.

⚠️ **El precio está medido y no es un `304`.** Firebase **no responde `304`** a
un `If-None-Match` con el etag exacto: devuelve `200` con el cuerpo. O sea que
cada carga de pantalla descarga **10,7 KB** de HTML en vez de salir de la caché
del navegador. Es menos de lo que pesa un icono y los bundles —que son los
megas— siguen cacheados; pero la cuenta es ésa y no «revalida gratis».

⚠️ **Esto NO toca el SEO, y la pregunta es legítima.** Son dos `target`
separados en `firebase.json` con sus `headers` dentro, así que una cabecera del
`backoffice` no puede alcanzar `veltomobility.com`. Medido antes de tocar nada:
los dos backoffices iban a `max-age=3600` **con `noindex, nofollow`** —o sea
fuera del índice de Google, donde nada de esto cuenta— y la web pública ya
declaraba `public, max-age=300` por su cuenta. **La web pública no tiene este
problema y no se ha tocado.**

⚠️ **Para saber si un despliegue ha salido, mira el dominio `.web.app`**, no el
propio: aquel es lo que hay publicado y este es lo publicado **más la caché de
Cloudflare**.

⚠️ **Pero «¿ha salido?» y «¿lo ve el operador?» son DOS preguntas, y mirar solo
el `.web.app` contesta la primera.** El 17 de diciembre de 2026 las dos
respuestas discreparon durante dos horas: el `.web.app` servía lo de las 11:04 y
el dominio propio lo de las 08:47. Después de desplegar a mano hay que medir **el
dominio propio**, y lo que distingue un borde sano de uno que sirve pasado es el
par `cf-cache-status` + `Age`:

```bash
CURL_SSL_BACKEND=schannel curl.exe -s -D - -o /dev/null --max-time 25 \
  https://rentalcar.veltomobility.com/assets/i18n/es.json \
  | grep -iE "^(cf-cache-status|age|last-modified)"
```

⚠️ **Y hay que pedir `/` a secas además de `/index.html`: son dos entradas de
caché distintas.** Ese día `/` servía el `index.html` de `master` apuntando a un
bundle que **ya no existía en el origen** —vivo solo por estar cacheado—,
mientras `/reservations` servía el nuevo. Dos aplicaciones distintas según por
dónde se entrara, y la de la raíz camino de una pantalla en blanco en cuanto su
JS caducara antes que su HTML.

⚠️ **Aquí ponía que un romper-caché con `?algo` «no basta» porque «se comprobó y
devolvía igualmente la copia vieja», y es FALSO.** Medido ese mismo día:
`…/es.json?v=7fca953` da `cf-cache-status: MISS` y trae el fichero nuevo. Sirve
para **mirar el origen a través del borde**, que es para lo que vale; lo que no
sirve es como arreglo, porque cada valor nuevo se cachea a su vez —el mismo `?v=`
ya daba `HIT` diez minutos después— y porque `TranslateService` pide el JSON **sin
query** en los tres sitios donde lo carga.

⚠️ **Y el pie dice qué commit se está ejecutando**, que es la forma de
contestarlo desde la propia pantalla: `VELTO v1.0  0d32ba4`, con la rama, el SHA
completo y la fecha en el `title`. Lo escribe `scripts/write-build-info.js` en
`src/app/core/config/build-info.ts`.

⚠️ **Lo llama `package.json`, no el workflow**, y esa es la parte que importa:
`firebase init hosting:github` **reescribe los workflows sin avisar** —ya pasó—,
y metido ahí el paso desaparecería con ellos. El pie seguiría pintando un commit:
el de la última vez que funcionó. Colgado de `build` y `build:prod` sobrevive.

⚠️ **Fuera de CI vale `local` a propósito.** Con el SHA de verdad, cada
`npm run build` dejaría el fichero modificado y habría que descartarlo a mano
antes de cada commit. En CI hay `GITHUB_SHA` —en `master`, el del merge— y ahí
sí se sella.

⚠️ **El fichero generado NO lleva `as const`.** Con él, TypeScript estrecha
`commit` al literal del fichero y `BUILD_INFO.commit.slice(0, 7)` deja de
compilar **solo en local**, porque en CI el literal es un SHA. Un fallo que no
aparece donde se trabaja.

## Cloud Functions

Desplegadas: `generateContractPdf`, `createContractSigningLink`, `cancelContractSigningLink`, `getContractForSigning` (público), `signContract` (público), `sendSignedContractEmail`, `createRedsysPaymentLink`, `redsysNotificationWebhook` (público).

También desplegadas: `generateQuotePdf`, `generateBookingConfirmationPdf`, `documentLink`
(pública), `getPaymentCheckout` (**pública**, el cliente paga desde su móvil) y
`getContractVerification` (**pública**, el QR del contrato en papel).

⚠️ **`createSignalPayment` es PÚBLICA y es la única que puede acabar cobrando
dinero**, así que lleva bandera propia por entorno
(`VELTO_WEB_SIGNAL_PAYMENT_ENABLED`). Aquí ponía que **solo estaba desplegada en
desarrollo**, y era falso desde el 20 de octubre de 2026: está en los dos, y
desde el **9 de noviembre** está además **encendida** en los dos. Desplegada y
encendida no son lo mismo, y esta frase llegó a equivocarse en las dos cosas a la
vez.
Crea el cobro de la señal de una pre-reserva para que el visitante la pague sin
que nadie le mande el enlace; lo decide `puedePagarSenal()`, que es pura y con
tests. Ver «La señal se paga desde la web» en el módulo de Solicitudes.

Y las de **facturación**: `issueInvoice`, `generateProforma`, `generateReceipt`,
`issueComplianceDeclaration`, `getComplianceStatus` y las cinco de la remisión a
la AEAT — `sendVerifactuRecords`, `sweepVerifactuRecords` (**programada**, cada
cinco minutos), `getVerifactuStatus`, `retryVerifactuRecord` y
`checkVerifactuConnection`.

⚠️ **`sweepVerifactuRecords` fue la primera function programada del proyecto**, y
necesita la API de Cloud Scheduler activada. El primer despliegue la activa solo;
conviene saberlo porque es un servicio más que aparece en la factura de Google.

⚠️ **Y aquí ponía que Cloud Scheduler «hoy no está» en producción, que era
FALSO**: `sendDailyDigest` es una `onSchedule` y corre allí a las 9:00 desde el
10 de septiembre de 2026. Hoy hay **tres** programadas —el barrido de la AEAT (solo
desarrollo), el resumen de las 9:00 y el recordatorio de las 10:00—, o sea **dos
trabajos en producción y tres en desarrollo**. El plan de Cloud Scheduler da tres
trabajos gratis **por cuenta de facturación**, y los dos proyectos comparten una,
así que a partir de aquí pueden aparecer unos céntimos al mes. Lo que no vale es
seguir decidiendo con la frase vieja: colgar una tarea de otra para «no estrenar
Scheduler» ya no ahorra nada.

### De qué se entera la agencia, y por dónde

La pregunta de Dorel del 30 de noviembre de 2026 —«¿de esto me llega un
Telegram?»— tiene que poderse contestar sin leer seis ficheros. Esto es **todo**
lo que sale hacia la agencia, medido contra `functions:list --json` y el
manifiesto, no contado a ojo:

| Qué pasa | Correo | Telegram | Lo manda |
|---|---|---|---|
| pre-reserva nueva en la web | sí | **sí**, desde el 30 nov 2026 | `createBookingRequest` |
| formulario de contacto | sí | **sí**, desde el 30 nov 2026 (tarde) | `createContactRequest` |
| el cliente **firma** el contrato | no | **sí**, desde el 30 nov 2026 | `signContract` |
| la pasarela **aprueba** un cobro | no | sí | `redsysNotificationWebhook` |
| cobro aprobado **sin fila** que lo reciba | no | **sí**, desde el 30 nov 2026 | `redsysNotificationWebhook` |
| mañana vence un alquiler | no | sí, 10:00 | `sendReturnReminders` |
| el resumen de mañana | sí, 9:00 | no | `sendDailyDigest` |

⚠️ **Los tres avisos nuevos son el MISMO agujero tapado tres veces**, y la
frase con la que nació el primero vale para todos: *«hasta que no vea el email o
entre no me entero»*. Las tres functions son **públicas** —las dispara un
desconocido o un cliente desde su móvil, a cualquier hora—, las tres eran lo
único que sabía que algo había pasado, y lo que dejaban era un correo, una línea
de log y nada.

⚠️ **Lo que NO avisa, y es deliberado:** un cobro **denegado** (no mueve
dinero), una **devolución** aprobada —anunciar «cobro recibido» cuando el dinero
sale contaría al revés lo que pasó—, una fila ya `paid` (es la idempotencia que
evita avisar dos veces del mismo cobro) y `refundRedsysPayment`, que la lanza una
persona con permiso `refundPayments` y por tanto ya lo sabe.

⚠️ **Y el correo del contrato firmado no es un aviso**: va **al cliente**, con el
PDF adjunto y sin copia para la agencia, y lo manda una persona pulsando un
botón — decisión expresa de Dorel («lo envía una persona»). Ver «Al cliente le
escriben DOS correos».

⚠️ **Los cuatro mensajes se componen SEPARADOS del envío y tienen tests**
(`alerts/telegram.ts`, y `alerts/return-reminder.ts` el de las 10:00, que además
redacta el texto del cliente). El patrón de fallo que más se repite aquí es el
código que se escribe y nunca se ejecuta, y un mensaje que solo se puede ver
mandándolo es un mensaje que nadie mira. El detalle de cada uno, en
[docs/avisos-telegram.md](docs/avisos-telegram.md).

⚠️ **Y el token de Telegram se monta en CINCO functions.** Las tres nuevas más
`sendReturnReminders` y su vista previa. Un secret que existe en Secret Manager
y no aparece en el `secrets: [...]` de su function **no se monta en el runtime**:
`avisarPorTelegram()` lo toma por «no configurado», escribe una línea de `info` y
sigue. Despliegue en verde y ningún aviso nunca. Se comprueba en el manifiesto
mirando `secretEnvironmentVariables` — y **no** buscando «TELEGRAM» en el JSON de
`functions:list`, porque `TELEGRAM_CHAT_ID` viaja en el `.env` a todo lo que se
despliegue y sale en 17 de 40 functions en desarrollo.

### El aviso de las 10:00: el WhatsApp de la prórroga, ya escrito

`sendReturnReminders` manda por Telegram, a las 10:00 de Madrid, un mensaje por
cada alquiler que termina **mañana**, con el texto para el cliente redactado y
listo para pegar. Lo pidió Dorel el 7 de noviembre de 2026 con su propio ejemplo
escrito a mano.

⚠️ **Nació a las 17:00 y se movió a las 10:00 el 27 de noviembre de 2026**, por
decisión suya: *«así puedo actuar con antelación»*. Lo que **no** cambia es el
día —sigue siendo el anterior a la devolución—, y eso es lo que hay que conservar
si vuelve a moverse: lo que se gana es una jornada hábil entera para que el
cliente conteste y se formalice la prórroga, en vez de una tarde.

⚠️ **Mover la hora obligó a derivar el saludo, y es la lección que queda.** El
texto empezaba por «Buenas tardes» escrito a mano, o sea que **dependía de la
programación sin decirlo en ninguna parte**: con el `cron` cambiado, el WhatsApp
de un cliente habría llegado a las diez de la mañana dándole las buenas tardes.
Ahora lo decide `saludoDe()` con la hora de Madrid en que se **compone** el
mensaje, con la raya en las 15:00 — y no en las 14:00, porque la vista previa
parte del mediodía UTC y el mismo ensayo saludaría distinto en enero y en julio.

⚠️ **No es el resumen diario a otra hora**, y de ahí sale todo lo demás — ahora
que salen a una hora de distancia, más vale tenerlo claro. El de las 9:00 cuenta
lo que hay que **preparar** y llega por correo; este trae lo que hay que
**escribirle a una persona** y llega por Telegram. El día es el de antes porque a
las 9:00 del día de la devolución el cliente ya está de camino.

⚠️ **Desde el 27 de noviembre lleva lo que falta por cobrar, y SOLO en la
cabecera.** Lo pidió Dorel con las entregas a crédito encima de la mesa: el coche
sale sin pagar, así que el día antes de la devolución es cuando hace falta saber
que hay que cobrar al recibirlo. La cifra **no puede entrar en el `<pre>`** —sería
un recordatorio de deuda pegado en el WhatsApp de alguien a quien se le está
ofreciendo una prórroga, y el bloque se copia de un toque, o sea que se mandaría
sin verlo—. Hay test de que no se cuela, también por el enlace de `wa.me`.

⚠️ **Y si no se debe nada, no se escribe «0,00 €».** Misma regla que el resto: lo
que no consta se calla. Un «Pendiente de cobro 0,00 €» impreso encima de un
importe real es exactamente cómo se perdió de vista un cargo de 145 € en la ficha
de una reserva.

⚠️ **La cifra sale de `initialPayment`/`remainingPayment`, NUNCA de
`paymentSummary`** (`pendienteDeCobro()`, gemela de `rental-debt.util.ts`). Y se
comprobó en vivo que importa: la reserva de prueba tenía `paymentSummary` diciendo
`totalPending: 0` mientras debía **149,65 €**. La copia desnormalizada se queda
vieja **respondiendo `0` en vez de fallar**, así que el aviso habría dicho «nada
pendiente» justo del caso para el que se añadió.

⚠️ **Uno por reserva, no un mensaje con la lista.** El valor entero está en que
el texto del cliente va en un `<pre>`, que en Telegram **se copia tocándolo**:
con tres clientes en el mismo mensaje no hay nada que tocar, y hay que
seleccionar a mano en un móvil — el trabajo que esto venía a quitar.

⚠️ **La cabecera queda FUERA del bloque.** Lo que se copia tiene que ser
exactamente lo que recibe el cliente: un «Mañana termina un alquiler» o una
matrícula pegados en su chat delatan que el mensaje lo escribió una máquina — y
la matrícula no es asunto suyo. Hay test de eso.

⚠️ **No manda nada al cliente, y es deliberado.** Llega un borrador para copiar
y un enlace `wa.me` que **abre** WhatsApp con el texto puesto; quien pulsa enviar
es Dorel. Mandarlo solo pediría la API de WhatsApp Business —número aparte,
verificación con Meta, plantilla aprobada y pago por mensaje— y quitaría la
última revisión humana de algo que lee un cliente.

⚠️ **El texto es de Dorel, casi literal**, como el de las solicitudes. Se le
corrigieron dos faltas —«escibeme» y «proroga»— y se le añadió el lugar de
devolución, que ahorra la siguiente pregunta del cliente. Va en **español
siempre**: no hay ningún campo en `Client` que diga en qué idioma habla, así que
elegirlo sería inventárselo.

⚠️ **Y las dos correcciones que hizo él al leerlo son de negocio, no de estilo.**
«Prolongar la **estancia**» pasó a «prolongar**la**» —*«es un coche, no un
hotel»*: la palabra era de hostelería y la puse yo—, y «**te espero** a esa hora
en X» pasó a «**quedamos** a esa hora en X», que de paso resuelve lo único que
no se podía deducir: el artículo del lugar. «En Aeropuerto T1» pide un «el» que
«en Oficinas Velto» no lleva, y el lugar lo teclea el operador — con «quedamos»
las dos formas se leen bien. Hay test de los dos.

⚠️ **Sin parte de entrega se avisa IGUAL, y eso no es laxitud.** Pedir solo
`delivered` es lo correcto en teoría y tiene un modo de fallo que no se nota:
quien no complete los partes no recibiría este aviso **nunca**, y un aviso que no
llega no se echa de menos. Si la recogida ya pasó, el coche se da por fuera y el
mensaje lo dice. Lo ya `returned` **no** se avisa: ofrecer una prórroga de un
alquiler terminado es el aviso que hace que se dejen de leer los demás.

⚠️ **El teléfono es TEXTO LIBRE en la ficha de un cliente**, al revés que en las
solicitudes de la web. Conviven `+34623766181` y `600111222` —las dos formas
están hoy en la base—, así que `telefonoParaWhatsapp()` normaliza y **en la duda
devuelve `null`**: sin enlace, con el teléfono a la vista para marcarlo a mano.
Nueve dígitos se dan por españoles, que es una suposición y está escrita como
tal; es segura **porque el enlace solo abre el chat**, con el nombre del contacto
delante.

### El formulario de contacto: el correo era el único aviso, y se tragaba el mensaje

⚠️ **Si ese correo fallaba, lo que la persona escribió desaparecía sin ruido.**
El `catch` escribía una línea de log, la web contestaba «enviado» con su
referencia, **nada marcaba el documento**, ese formulario no mandaba Telegram, y
el barrido de las 9:00 lo borraba a las 24 horas: la consulta existía un día en
una colección **sin pantalla en el backoffice** y se iba. Decisión de Dorel del
30 de noviembre de 2026: «para el correo fallido con un Telegram me vale».

⚠️ **Y sale SIEMPRE, no solo cuando el correo falla**, que era la decisión fácil
y la equivocada por dos motivos:

- **Un aviso que solo se dispara en un fallo es un aviso que nadie ha visto
  funcionar.** No hay forma de provocar un fallo de Resend a demanda, así que
  esa rama se habría escrito y no se habría ejecutado nunca — el patrón de fallo
  que más se repite aquí. Saliendo siempre, se prueba enviando el formulario.
- **Arregla de paso el otro agujero**: una consulta que entra a las dos de la
  mañana no sonaba, saliera el correo o no.

⚠️ **`enviarCorreo()` DEVUELVE qué pasó, y eso no es cosmética.** La falta de
clave sale por un `return` y no por una excepción, así que «no saltó el `catch`»
nunca significó «el correo salió»: con el `Promise<void>` de antes, el aviso
habría dicho «correo enviado» justo el día que el secret no estuviera montado.
Hoy contesta `'enviado' | 'sin-clave' | 'fallo'` y el mensaje solo escribe una
línea cuando **no** salió.

⚠️ **El Telegram va DETRÁS del correo aquí, al revés que en
`createBookingRequest`.** Es que este aviso **dice si el correo salió**, así que
no puede salir antes de saberlo. Lo que sostenía el orden en su hermana era lo
que iba detrás —el PDF del presupuesto, el correo al cliente, dos escrituras
más—; aquí detrás solo está la respuesta al visitante, y el documento ya está
escrito. Con 12 s del correo y 4 s del aviso, el peor caso son ~16 s de los 60
del presupuesto.

⚠️ **Lleva el contenido DENTRO y no un enlace**, al revés que los otros cuatro
avisos: no hay pantalla de consultas, así que un enlace llevaría al panel. Y el
documento se borra a las 24 h, así que pasado ese plazo **este mensaje es el
único sitio donde queda lo que esa persona escribió** — exactamente lo que ya
pasaba con el correo, así que no abre un caso nuevo de privacidad.

⚠️ **Y los avisos de Telegram llevan `(DEV)` fuera de producción**, aplicado en
`avisarPorTelegram()` — donde se **envía**, igual que `asuntoDeCorreo()`. Hoy
desarrollo escribe por `@VeltoDevBot` y producción por `@VeltoMobilityBot`, pero
`TELEGRAM_CHAT_ID` es **el mismo número** en los dos `.env` y lo único que los
separa es una decisión que no estaba escrita en el código. Esto arregla de paso
el aviso de cobro, que no la llevaba.

⚠️ **Las dos vistas previas aceptan `fecha` («haz como si hoy fuera este día»)**,
y no es un adorno: es lo que permitió **ver** que el resumen diario llevaba dos
meses sin entregas ni devoluciones. Sin ella, comprobar un aviso programado exige
que mañana haya movimiento de verdad, o cambiarle la fecha a una reserva para
provocarlo — tocar datos para mirarlos. `diaDeReferencia()` usa **mediodía UTC**
y rechaza un día que no existe: `new Date('2026-02-31T…')` no es inválida, se
desborda al 3 de marzo y el ensayo saldría de otro día sin decirlo.

Comprobado de punta a punta el 7 de noviembre de 2026, en los dos entornos y
contra datos reales: el aviso llegó a Telegram (`enviados: 1`) y en producción
sale el alquiler del Renault Megane que vuelve el **14/11 a las 14:00** — o sea
que el aviso de ese alquiler saldrá el día 13.

### Los correos comparten cáscara, y su maquetación está FUERA del envío

`functions/src/alerts/email-shell.ts` es la única autoridad sobre cómo se ve un
correo de la casa: el sobre, el rótulo de sección, la fila, la caja de aviso y
el botón. Lo usan el **resumen diario** (`digest-email.ts`) y el **aviso de una
solicitud de la web** (`public/booking-request-email.ts`).

⚠️ **Existe para que no diverjan.** Son dos correos del mismo negocio y llegan
al mismo buzón: con cada uno maquetado por su cuenta —y así estaban—, el segundo
que alguien toque acaba con otro gris, otro interlineado y otro ancho, y la
cuenta parece de dos empresas. Es la misma razón por la que la marca de los PDF
vive en un solo `brand.ts`.

⚠️ **La maquetación va SEPARADA del envío, y eso es lo que deja mirarla.** El
aviso de la solicitud se construía dentro de la función que llama a Resend, así
que no había forma de verlo sin mandarlo — y el patrón de fallo que más se
repite aquí es el código que se escribe y nunca se ejecuta. `renderDigestEmail()`
ya lo hacía bien; `renderBookingRequestEmail()` sigue la misma forma. Se miran
volcándolos a un `.html` y abriéndolos en el navegador a 390 px.

⚠️ **Un correo sin versión de texto plano puntúa como spam**, y el de las
solicitudes iba sin ella — justo el que no se puede perder. Hay clientes de
correo que solo enseñan esa.

⚠️ **Y los estilos van EN LÍNEA**, repitiendo la familia en cada elemento:
Gmail borra el `<style>` del `<head>` en la vista móvil, y Outlook no hereda
`font-family` dentro de una tabla —estos correos son casi todo tabla—, así que
lo que no la lleve encima sale en Times New Roman.

⚠️ **Al tocar la cáscara, la comprobación es un DIFF del render.** El resumen
diario salió byte a byte idéntico al extraerla (4214 bytes de HTML y 519 de
texto, con una muestra que pasa por todas las ramas), que es lo que permitió dar
el cambio por bueno sin mandar un correo. Misma idea que el manifiesto de
descubrimiento con las functions.

#### Y los cinco envíos llevan PLAZO, cada uno el suyo

⚠️ **Ninguno lo llevaba hasta el 30 de noviembre de 2026**, y el coste no era el
correo: es que **lo que va detrás no llega a ejecutarse**. Un `fetch` a Resend
colgado se come los 60 segundos de la function con un visitante esperando. Estaba
diagnosticado por escrito en `createBookingRequest` —y era la razón de haber
puesto el Telegram **delante** del correo—, o sea un apaño de orden aplicado a
uno de los cinco sitios.

Los valores son distintos a propósito, y lo que los separa es **qué queda si se
corta**:

| envío | plazo | por qué |
|---|---|---|
| el contrato firmado al cliente | 25 s | lleva el PDF **adjunto** en base64 y es lo único que hace la function |
| el resumen de las 9:00 | 30 s | nadie espera… pero ver abajo |
| el formulario de contacto | 12 s | el correo es el **único** aviso: ahí no hay Telegram |
| el correo al cliente con su presupuesto | 10 s | no tiene respaldo: es automático y no hay botón de reenviar |
| el aviso a la agencia de una pre-reserva | 6 s | el Telegram de la misma noticia ya salió |

⚠️ **El «nadie espera, da igual» del resumen es FALSO**, y es la razón de que
tenga plazo: los tres barridos de datos personales corren **detrás** de ese
bloque y fuera de su `try`, así que un correo colgado deja sin borrar lo que
tocaba borrar — con un plazo publicado en `/privacidad` diciendo que se borra.

⚠️ **Y el de la vista previa es PARÁMETRO y no constante.** `enviarResumen()` lo
comparten la programada de las 9:00 y `previewDailyDigest`, que es un `onCall`
con un operador mirando: con 30 segundos fijos, la vista previa se quedaría medio
minuto colgada para enseñar el fallo de un correo que probablemente salió. Misma
forma que `avisarPorTelegram()`.

⚠️ **Abortar NO deshace el envío**, y eso decide el texto del error. Resend
recibió la petición o no la recibió; lo que se pierde es el **acuse**. Por eso el
del contrato dice «no se pudo **confirmar** el envío» y no «no se pudo enviar»:
con la segunda frase el operador vuelve a pulsar y el cliente recibe su contrato
dos veces, que es justo lo que el sobre existe para evitar.

⚠️ **Pero un plazo agotado y un fallo de CONEXIÓN no se cuentan igual, y el
`catch` los confundía.** Un fallo de DNS o de red rechaza con
`TypeError: fetch failed` **sin haber mandado un solo byte**, así que decirle ahí
que «el correo puede haber salido» hace lo contrario de lo que se pretendía: el
operador llama al cliente a preguntar por un correo que no existe y **no vuelve a
pulsar el botón**. Se distinguen por el nombre del error —`AbortSignal.timeout`
rechaza con un `TimeoutError`— y cualquier otra cosa es «no se pudo enviar», que
es la verdad. Lo encontró la revisión del diff, no los tests: las dos ramas
compilan y pasan igual.

⚠️ **Queda un `fetch` sin plazo a propósito**: el de `redsys-refund.ts`, que
devuelve dinero a la tarjeta. Ahí un corte no es un aviso perdido sino la duda de
si el banco aceptó la devolución, y eso no se toca a la ligera.

⚠️ **`pieSinFilete` se pone cuando el cuerpo termina en un BOTÓN.** El filete del
pie existe para cerrar una lista de filas —en el resumen cada `fila()` lleva el
suyo y este remata la última—, pero debajo de una pastilla turquesa lo que se ve
es una raya suelta a todo lo ancho que parece una sección vacía. Va como opción
explícita y no adivinando si el cuerpo acaba en botón: mirar el final de una
cadena de HTML es la clase de regla que se rompe el día que alguien meta un
espacio.

⚠️ **«No alquiles este coche» solo si es verdad.** El resumen lo decía de
**cualquier** vencimiento, y solo la ITV y el seguro impiden circular
(`BLOCKING_MAINTENANCE_TYPES`): un cambio de aceite vencido salía con esa frase
mientras el asistente ofrecía el coche sin rechistar. Por eso
`VencimientoVehiculo` lleva `bloquea`, copia fiel de aquella lista. Un aviso que
el sistema no respalda se deja de creer, y arrastra consigo a los que sí.

### Al cliente le escriben DOS correos, y el sobre dice que ya salieron

⚠️ **Ninguno de los dos se manda al firmar.** Lo preguntó Dorel el 9 de
noviembre de 2026 —«¿le llega automáticamente el contrato firmado?»— y la
respuesta es que no: `signContract` sella el PDF y **no envía nada**. El envío
es `sendSignedContractEmail`, un callable con `auth` que lanza un botón.

⚠️ **Y se queda a mano por decisión de Dorel**, ese mismo día y con el motivo
dicho: *«lo envía una persona»*. No es una automatización pendiente, así que no
se «mejore» el día que alguien lea esto y le parezca un hueco — automatizarlo
haría salir un correo a un cliente sin que nadie lo decidiera, y lo que la
pregunta pedía era **saber si ya salió**, que es lo que contesta el sobre.

| correo | cuándo | queda anotado en |
|---|---|---|
| **contrato firmado** | a mano, botón «Enviar por email» | `contracts/{id}.emailedAt` **y** `reservations/{id}.contractInfo.emailedAt` |
| **confirmación de pre-reserva** | automático, al crearla | `bookingRequests/{id}.clientEmailedAt` |

Todo lo demás que manda Resend —el resumen de las 9:00, el aviso de una
solicitud, el formulario de contacto— va **a la agencia**, no al cliente, y por
eso no lleva sobre: nadie puede duplicarlo.

⚠️ **El sobre es `<app-email-sent-badge>` y lo que decide es `emailSentOf()`**
([email-sent.util.ts](src/app/shared/utils/email-sent.util.ts)), no el
componente: cada pantalla le pasa los campos que de verdad ha cargado. Está en
la ficha y la lista de contratos, en la tarjeta de contrato de la reserva y en
las solicitudes.

Tres decisiones suyas que no son adorno:

- ⚠️ **No usa `toDate()` de `reservation-date.util`**, que ante un valor
  ilegible **cae a HOY**. Aquí eso diría «enviado hoy» de un correo cuya fecha
  nadie puede leer — inventarse el dato que la pantalla existe para contar.
  Lector estricto propio, como `availability-calendar.util.ts` y
  `public/core.ts`.
- ⚠️ **La PRESENCIA decide el sobre; la fecha, solo el rótulo.** Un `emailedAt`
  guardado pero ilegible significa que el correo **salió**: esconder el sobre
  diría que no, y lo siguiente es el envío duplicado que esto viene a evitar.
  Ante la duda, sobre sin fecha.
- ⚠️ **Y por eso el `date` pipe no se cae.** Lo que le llega es un `Date` de
  verdad y nunca el `Timestamp` guardado — el mismo fallo que tumbaba el bloque
  entero del `notifiedAt` de Redsys.

⚠️ **El mismo envío se guarda DOS veces y con formas distintas**, en la misma
llamada: `Timestamp` en el contrato y **cadena ISO** en la reserva. De ahí que
`emailSentOf()` reciba varios candidatos.

⚠️ **Y `contractInfo.emailedAt` llevaba sin declarar en el modelo desde el 29 de
agosto de 2026**, así que el dato estaba en Firestore y la ficha de la reserva no
podía leerlo: por eso se podía mandar el contrato dos veces desde ahí sin que
nada lo dijera. Es el tercer caso igual en estos dos modelos —el `email` de la
solicitud ya lo documenta—, y siempre por lo mismo: **la forma del documento se
decide en dos repositorios que no comparten módulo.** Al añadir un campo en una
function, añádelo al modelo en la misma pasada.

⚠️ **`clientEmailedAt` es aditivo y no se migra.** Una solicitud anterior al 9
de noviembre de 2026 no lo lleva aunque su correo saliera: sin sobre se lee «no
consta», que es la verdad. Y ahí **no hay botón de reenviar** —ese correo es
automático—, así que el sobre no previene nada: sirve para saber, antes de
llamar, si el cliente ya tiene el presupuesto delante.

⚠️ **En la lista de solicitudes el sobre va junto a la REFERENCIA**, por lo
mismo que la chapa de «Señal cobrada»: esas dos primeras columnas son `fr` y
absorben lo que ocupe. En una celda propia movería el precio. Comprobado
midiendo con el sobre y sin él — 403 px en los dos casos.

⚠️ **Los dos proyectos ya NO tienen las mismas functions** (verificado el 28 de
septiembre de 2026 con `firebase functions:list`, comparando los nombres contra
los del manifiesto de descubrimiento en vez de a ojo):

| | Cuántas | Cuáles faltan |
|---|---|---|
| el código define | **40** | — |
| desarrollo | **40** | — |
| producción | **35** | las cinco de la AEAT |

> Medido el **7 de noviembre de 2026**: las dos nuevas son
> `sendReturnReminders` y `previewReturnReminders`, y están en los dos entornos.
> El código se contó en el manifiesto de descubrimiento —`Object.keys(
> manifiesto.endpoints).length`—, no a ojo, y producción con
> `functions:list --project prod --json`.

⚠️ **Aquí ponía 32 y que faltaba además `createSignalPayment`, y las dos cosas
eran FALSAS desde el 20 de octubre de 2026.** Está desplegada en producción
desde ese día —**apagada** entonces por `VELTO_WEB_SIGNAL_PAYMENT_ENABLED`, que
es otra cosa: desplegada y encendida no son lo mismo; está **encendida** desde el
9 de noviembre de 2026— y el traspaso de sesión ya lo recogía entonces. Lo que no se actualizó fue esta tabla. Vuelto a medir el 2 de
noviembre de 2026 con `--json`: **33**, y las cinco que faltan son las de la
AEAT. Es el patrón que esta misma sección avisa dos párrafos más abajo, cometido
aquí: **una cifra escrita a mano en un sitio no se entera de lo que se midió en
otro.**

⚠️ **Y la 38 es `createSignalPayment`**, del 19 de octubre de 2026 (medido en el
manifiesto, no contado a ojo). Aquí ponía que su rewrite `/api/pagar-senal`
**seguía solo en desarrollo** y es FALSO: `firebase.json` es **un solo fichero
para los dos proyectos**, así que el rewrite viajó con el primer merge a `master`
posterior al 19 de octubre. Medido el 9 de noviembre de 2026 contra
`veltomobility.com/api/pagar-senal`, que es lo que distingue un rewrite que existe
de uno que no: un `POST` devuelve **`application/json`** y no el HTML de la SPA.

La advertencia de fondo sigue valiendo y no es ésta: lo que necesita hosting es un
rewrite **nuevo**, porque sin él la petición cae en el catch-all y devuelve HTML
donde se espera JSON. Lo que no se sostenía era deducir de «la function solo está
en un entorno» que su rewrite también — el rewrite no sabe de entornos.

⚠️ **Vuelto a medir el 8 de octubre de 2026 y la fila del CÓDIGO también había
envejecido**: ponía 36 y son **37**. No es que se añadiera ninguna ese día —
`previewDailyDigest` lleva ahí desde el resumen diario—, es que la cifra se
escribió a ojo. Lo que la contesta sin contar a mano es el manifiesto de
descubrimiento, que las enumera: `Object.keys(manifiesto.endpoints).length`.
⚠️ Y **ojo al parsear `index.ts` con un regex**, que fue mi primer intento: dio
**24**. El comentario `// Public, reached through the /d/** Hosting rewrite…`
lleva dentro un `/*`, así que quitar los comentarios de bloque antes que los de
línea abre uno falso que se cierra en el `*/` siguiente **y se come doce
exports**. Es el mismo patrón que ya avisa este fichero con los `export … from`:
el regex se traga los comentarios y la cifra sale creíble y equivocada.

⚠️ **Vuelto a medir el 3 de octubre de 2026, y la fila de producción había
envejecido**: ponía **29** y que faltaba además `createBookingRequest`. Las dos
públicas de la web —`createBookingRequest` y `createContactRequest`— **ya están
desplegadas**. Es justo lo que el párrafo de abajo avisa: la cifra escrita a
mano se queda vieja, y lo que vale es comparar los **nombres**.

⚠️ **Y estar desplegada no es estar alcanzable** — la lección sigue valiendo, el
hecho ya no. Aquí ponía que `createBookingRequest` y `createContactRequest`
seguían sin sus rewrites `/api/solicitud` y `/api/contacto`, que viajan con el
**hosting**. **Entraron con el merge del 5 de octubre.** Medido el 8 de octubre
contra `veltomobility.com`, que es lo que distingue un rewrite que existe de uno
que no: un `POST` con cuerpo vacío devuelve **`400 application/json`** —o sea
llega a la function y ella lo rechaza—, no el HTML de la SPA.

```bash
curl.exe -s -o /dev/null -w "%{http_code} %{content_type}\n" \
  -X POST -H "content-type: application/json" -d '{}' https://veltomobility.com/api/solicitud
```

Los cuatro responden: `/api/fleet` **405** (es de GET), `/api/solicitud` y
`/api/contacto` **400**, `/api/visita` **204**. Lo que delataría un rewrite
ausente es `200 text/html`.

⚠️ **Las cinco de la AEAT faltan A PROPÓSITO**, con el guion del 1 de enero
([docs/verifactu-alta.md](docs/verifactu-alta.md) § 5 bis): `sendVerifactuRecords`,
`sweepVerifactuRecords`, `getVerifactuStatus`, `retryVerifactuRecord` y
`checkVerifactuConnection`. ⚠️ **Y desde el 1 de diciembre de 2026 no faltan por
descuido: no PUEDEN subirse.** `index.ts` no las exporta cuando
`GCLOUD_PROJECT` es el de producción, y `deploy:prod:functions` exige nombres.
VeriFactu está **aparcado hasta 2027 por decisión de Dorel y no se recuerda**.

> Aquí ponía **29 y 22**, y que faltaban además `syncAuthClaims` y
> `onAuthorizedUserChanged` «pendientes de desplegar». Las dos **ya están en
> producción**, y las cinco públicas de la web —`publicVehicles`,
> `publicVehicleDetail`, `checkPublicAvailability`, `publishVehiclePhoto`,
> `unpublishVehiclePhoto`— nacieron después de que se escribiera esa tabla. Es
> exactamente el desajuste que el párrafo de abajo avisa que es fácil olvidar:
> **una tabla de inventario escrita a mano se queda vieja**, así que lo que vale
> es la comparación, no la cifra.

⚠️ **`issueInvoice` e `issueComplianceDeclaration` YA están allí** desde el 17 de
septiembre de 2026: producción emite facturas —y ya tiene su declaración
responsable, `verifactuDeclarations/1.0`— pero **no remite**. Emitir y remitir
son dos cosas separadas, y este es exactamente el período en que se ve.

Y **la lista de arriba no vale como inventario**: es justo el desajuste que este
fichero avisa que es fácil olvidar. Se comprueba con
`firebase functions:list --project prod`.

`documentLink` estuvo un tiempo escrita sin desplegar; ojo con que desplegarla no basta: el
rewrite `/d/**` viaja con el **hosting** y necesita su propio
`npm run deploy:dev:hosting` (o `deploy:prod:hosting`).

⚠️ **Y ahí ponía `firebase deploy --only hosting` a secas, que desde el 25 de
septiembre de 2026 hace otra cosa**: con dos sitios declarados en `.firebaserc`,
ese comando despliega **los dos** — el backoffice y el escaparate público. Los
dos caminos son malos y ninguno avisa: en un clon limpio `web/dist` no existe
—está en `.gitignore`— y el CLI aborta a media faena; y en una máquina donde sí
exista, **publica el escaparate con lo que hubiera compilado ese día**, que
puede ser de la semana pasada y del entorno que no toca. El target va siempre
explícito. La misma frase estaba repetida en
[document-redirect.component.ts](src/app/features/documents/document-redirect.component.ts).

### El arranque en frío lo paga la function más ligera

⚠️ **El contenedor evalúa `index.ts` ENTERO en cada arranque en frío**, y
`index.ts` reexporta las 40 functions. Así que la cadena de imports de la más
pesada la paga también la más ligera: una petición de `/api/fleet` desde la web
pública cargaba `pdf-lib`, `fontkit`, `sharp`, `@signpdf` y el `node-forge` del
certificado de la AEAT **antes de devolver una lista de coches**.

Medido el 28 de septiembre de 2026, cargando el bundle como lo carga el
contenedor (`node -e "require('./lib/index.js')"`):

| | antes | después |
|---|---|---|
| módulos | 921 | **432** |
| memoria | 105 MB | **72 MB** |
| carga | 886–1433 ms | **378–415 ms** |

Dos cosas distintas, y las dos hacían falta:

- **Lo que solo usa un camino concreto va en `await import()`** dentro de la
  función que lo usa. Con este `tsconfig` eso compila a
  `Promise.resolve().then(() => require(…))`: mismo `require`, pero cuando toca.
  Son los siete generadores de PDF, el sellado del contrato, el QR, `sharp` y
  el cliente de la AEAT.
- **Y los barrels de `firebase-functions` se cambiaron por subpaths.**
  `import * as functions from 'firebase-functions'` carga **407 módulos y
  340 ms** —los proveedores de todos los tipos de trigger, incluida la base de
  datos en tiempo real, que esta aplicación no usa— frente a 380 y 270 pidiendo
  solo lo que se usa. Eran 21 ficheros con el barrel raíz, más `global-options.ts`
  y cuatro con `import { logger } from 'firebase-functions/v2'`, que también lo es.

⚠️ **`import type` no cuenta**: desaparece al compilar y no emite `require`. Es
lo que permite seguir tipando `PruebaConexion` sin cargar `node-forge`.

⚠️ **Un import que TypeScript ELIDE es peor que uno que carga.** Si todas las
ligaduras de un `import { X } from 'dep'` quedan sin usar como valor, el
compilador no emite nada — así que el fichero **parece** cargar la dependencia y
no la carga, y volverá a cargarla en cuanto alguien use `X` arriba. Pasó aquí:
`compliance-declaration.ts` se quedó con el `import` estático de `pdf-lib` y el
`await import('pdf-lib')` dentro, y la medición decía lo contrario que el
fuente. Se borra o se escribe `import type`.

⚠️ **`fast-xml-parser` se queda a propósito.** Son 9 ms y un módulo, y vive en
`verifactu-respuesta.ts` junto a `desenlaceDe()`, que sí hace falta al arrancar:
sacarlo obligaría a partir en dos un módulo de la AEAT con sus tests. Por lo
mismo se descartó tocar `parseRespuesta()`, que es **síncrona** y tiene once
tests que la llaman con `expect(() => …).toThrow(…)`.

⚠️ **Lo que NO se puede tocar: `jose`, `jwks-rsa` y `jsonwebtoken`** (~70 ms).
Los mete `firebase-functions/v2/https` para verificar App Check, y hacen falta
en cuanto haya un `onCall` o un `onRequest`.

**Se verifica de tres formas, y las tres hacen falta:**

1. `functions/src/arranque.spec.ts` recorre el grafo de imports **estáticos**
   desde `index.ts` y falla si alguno alcanza una dependencia pesada o un
   barrel. Mira el **fuente**, no el bundle: `npm test` es `vitest run` a secas
   y no compila.
2. Ese mismo spec comprueba que **cada import perezoso resuelve y entrega lo que
   desestructura**. Es la otra mitad: al sacar algo del arranque, un
   especificador mal escrito ya no falla al arrancar — falla la primera vez que
   alguien genera un PDF. Es la lección de `sharp`.
3. **El manifiesto tiene que salir idéntico.** Es la comprobación que convierte
   un cambio en 26 ficheros en algo que se puede dar por bueno: describe las 37
   functions con sus triggers, regiones y secrets, así que si no cambia, no
   cambia nada de lo que se despliega.

```bash
cd functions
FUNCTIONS_CONTROL_API=true PORT=8361 node node_modules/firebase-functions/lib/bin/firebase-functions.js . &
curl -s http://127.0.0.1:8361/__/functions.yaml -o /tmp/manifiesto.json
curl -s http://127.0.0.1:8361/__/quitquitquit
```

⚠️ **Esto no está desplegado todavía**: son functions, y el CI solo despliega
hosting.

### Enlaces cortos para WhatsApp

La URL de Firebase Storage mide ~160 caracteres y en WhatsApp parece un intento de phishing.
`documentLink` sirve el mismo PDF desde el dominio propio a través de un rewrite de hosting:

```
https://velto-store.web.app/d/qA1b2C3d4E5f6G7h      (~46 caracteres)
```

⚠️ **No hay tabla de búsqueda ni documento en Firestore detrás.** El id **es** la ruta:

```
/d/q{id}  →  quotes/{id}/quote.pdf
/d/r{id}  →  reservations/{id}/booking-confirmation.pdf
/d/c{id}  →  receipts/{id}/receipt.pdf
/d/i{id}  →  inspections/{id}/report.pdf
```

Así el presupuesto sigue siendo tan efímero como era. El id es el secreto, igual que lo era
el token de descarga de Storage. El del presupuesto es aleatorio; el de la reserva es estable
a propósito, para que regenerar el justificante no mate el enlace que el cliente ya tiene.

⚠️ **El del recibo es aleatorio y NO el id del pago**, aunque sea un pago lo que documenta.
El id del pago es el secreto de `/pay/:paymentId`, el enlace que el cliente recibe para pagar
desde el móvil: derivando de él la ruta del recibo, cualquiera con ese enlace reenviado se
bajaría un PDF **con el nombre del cliente** — justo lo que `getPaymentCheckout` se cuida de
no revelar devolviendo solo el importe. Un identificador que ya es secreto en un sitio no se
reutiliza como dirección en otro.

Como el id aterriza directo en una ruta de Storage, `resolveDocumentPath()` **rechaza todo lo
que no sea el alfabeto URL-safe** — sin barras ni puntos, así que no se puede salir de su
carpeta ni llegar a `contracts/`. Está cubierto por tests.

#### El nombre del fichero lo pone el OBJETO, y esta function lo pisaba

⚠️ **`documentLink` no redirige a Storage: lee el fichero y lo escribe ella**, así
que la cabecera que vale es la suya. Y escribía cuatro nombres fijos
—`presupuesto.pdf`, `recibo.pdf`, `parte.pdf`, `reserva.pdf`— que **pisaban** el
`contentDisposition` que `uploadPdf()` guarda en los metadatos desde el 7 de
octubre de 2026. Es decir: el arreglo del PDF que bajaba como carpeta dejaba
fuera **justo la vía que decía arreglar «sobre todo»**, la que recibe el cliente.
Abría el enlace de su WhatsApp, le daba a guardar y se bajaba `reserva.pdf` en
vez de `Justificante_1234JKL_Marius-Ionescu-Pavel.pdf` — y en español, fuera cual
fuera el idioma del documento. Corregido el 8 de octubre de 2026.

Hoy `nombreDeDescarga()` **lee** el nombre del metadato y lo reenvía. Tres cosas
suyas que no son adorno:

- **Leerlo es lo que impide que discrepen.** Recomponerlo aquí pediría ir a
  Firestore por la matrícula y el cliente, y este endpoint **no tiene nada
  detrás** a propósito: el id *es* la ruta. Además trae gratis el idioma — quien
  generó el PDF ya eligió la palabra con `palabraDocumento(tipo, locale)`.
- **El respaldo es la palabra del tipo a secas** (`Justificante.pdf`), para los
  objetos subidos **antes** del 7 de octubre, que no llevan metadato. Va en
  **español** y no en el idioma del navegador del cliente: el que corresponde es
  el del PDF, y de un objeto sin metadato no se sabe cuál es. Lo que no puede
  pasar es quedarse sin nombre, porque entonces vuelve la carpeta.
- **La cabecera se recompone con `disposicionEnLinea()`**, no se reenvía tal
  cual. Así la decisión de que sea `inline` sigue viviendo en un solo sitio, y un
  metadato con `attachment` no puede convertir los botones de «Abrir» en botones
  de descargar.

⚠️ **Y pide los metadatos con `getMetadata()`, no con `exists()`.** Hacen falta
igualmente, y pedirlos ya contesta si el objeto está: una llamada en vez de dos
en el camino del cliente. Lo que hay que respetar es la distinción — un 404 de
ahí es «no está» y cualquier otro fallo sale como **500**, porque un problema de
permisos no es un documento inexistente. Comprobado en desarrollo contra la
function desplegada: inexistente 404, prefijo desconocido 404, `qfoo.bar` 404,
`POST` 405, y el bueno 200 con su nombre.

⚠️ **El `filename` se sanea aunque venga de nuestros propios metadatos.** Acaba
en un `res.setHeader()`, y un CRLF ahí es una inyección de cabecera: Node la
rechaza con `ERR_INVALID_CHAR` y el cliente vería un **500** al abrir su enlace.

#### Y cuando el enlace ya no sirve, el cliente ve una PÁGINA

⚠️ **Contestaba `res.send('Documento no encontrado')`**, y lo que eso produce no
es un mensaje: es una página en blanco con tres palabras en Times New Roman
—el `Content-Type: application/pdf` se pone **después** del `return`, así que
Express sirve `text/html`—, sin marca, sin explicación y sin un teléfono al que
llamar. Y se abre **dentro de WhatsApp**, que es como llegan estos enlaces. El
cliente no puede distinguir «esto caducó» de «esta empresa está rota».

⚠️ **Y dejó de ser un caso raro el día que los presupuestos empezaron a
borrarse**: a los 90 días, ése es el final normal de **todos** sus enlaces. Un
barrido que convierte un enlace muerto en una empresa que parece caída no es una
mejora de privacidad, es un problema nuevo — por eso las dos cosas se hicieron en
la misma pasada.

Hoy hay **tres** páginas, porque son tres cosas distintas y lo que hay que hacer
con cada una también. Antes se contestaban todas igual; es la misma regla que
obligó a dar a `superseded` un estado propio en la verificación de contratos.

| caso | qué se le dice |
|---|---|
| un **presupuesto** que ya no está | que se guardan un tiempo limitado y se le prepara otro con los precios de hoy |
| **cualquier otro** documento que no está | que no se ha encontrado y que se le reenvía |
| un id que **no se puede interpretar** | que el enlace está incompleto y que lo abra desde el mensaje original |

⚠️ **Y esa segunda fila es la que faltaba.** El enlace `/d/…` sirve **cuatro**
tipos de documento y el barrido solo toca `quotes/`, así que con un texto único
el cliente que abría el enlace de su **recibo** con un carácter de menos leía
«los presupuestos se guardan durante un tiempo limitado y este ya se ha
retirado»: una explicación falsa de algo que no ha pasado, sobre un papel que no
es el suyo. El tipo está resuelto tres líneas antes y no se estaba usando. Lo
encontró la revisión del diff.

Vive aparte y con tests en
[pagina-no-disponible.ts](functions/src/documents/pagina-no-disponible.ts): es
HTML concatenado a mano que sale hacia fuera, con la marca y el teléfono dentro,
y va en los **tres idiomas** —aquí sí se mira el `Accept-Language`, al revés que
en los PDF: esta página no la emite nadie, la pide un navegador—. El fondo lo
pone el sistema (`color-scheme: light dark`), como la pestaña del informe en
diferido.

⚠️ **Y Cloudflare reescribe el `mailto:`** por su `/cdn-cgi/l/email-protection`,
que necesita JavaScript para descifrarse. Funciona en cualquier navegador normal
—y en el de WhatsApp—, pero es otra vez la misma lección: **lo que la function
emite no es lo que el cliente recibe.** El `tel:` sale intacto.

El orden de los `rewrites` en `firebase.json` importa: `/d/**` va **antes** del catch-all de
la SPA, o lo captura `index.html`.

⚠️ **Si falta el rewrite, el fallo es silencioso y feo:** la ruta cae en el catch-all, se
sirve la SPA con `200`, el router no encuentra `/d/…` y el cliente **acaba en la pantalla de
login**. Un cliente al que se le pide iniciar sesión para ver su propio presupuesto.

Por eso existe además la ruta pública `d/:id` en `app.routes.ts`
([document-redirect.component.ts](src/app/features/documents/document-redirect.component.ts)),
que reenvía directamente a la function. Es el paracaídas, no el plan: convierte un rewrite
olvidado en un salto extra en vez de una pantalla de login.

### Un enlace profundo sobrevive al login

⚠️ **No sobrevivía, y se notó en cuanto los correos empezaron a llevar enlaces
al backoffice.** `authGuard` mandaba a `/login` **sin guardar a dónde ibas** y el
login navegaba siempre a `/dashboard`: abrir desde el correo el aviso de una
solicitud —sin sesión, o en otro navegador— dejaba al operador en el panel, sin
una pista de qué había pasado con el enlace que acababa de pulsar. Lo contó
Dorel el 29 de septiembre de 2026 y **no es de Solicitudes**: le pasaba a
cualquier enlace del backoffice que alguien reciba por correo o por WhatsApp.

Hoy el guard pone `?returnUrl=` y `loginWithGoogle()` vuelve ahí. Va **en la
URL** y no en un servicio, para que la intención sobreviva a la recarga del
`signInWithPopup` y además se vea.

⚠️ **Y todo lo que lo lea pasa por `safeReturnUrl()`**, que es lo que impide un
*open redirect*: ese valor llega por la barra de direcciones, así que
`…/login?returnUrl=https://otro-sitio` convertiría el login de la empresa en un
trampolín —el usuario ve el dominio de siempre, entra con su cuenta y acaba en
una página ajena—. La regla es **blanca**: solo pasa una ruta interna. Los dos
casos que se cuelan si uno solo comprueba «empieza por barra» son `//otro-sitio`
y `/\otro-sitio`, que el navegador resuelve como **absolutas**; hay test de los
dos, y de que `/login` no se devuelve a sí mismo.

⚠️ **`navigateByUrl` y no `navigate([…])`.** Aquella interpreta la cadena como
una URL entera; esta la trataría como **un solo segmento**, así que
`/reservations/1?tab=pagos` acabaría escapado y sin resolver.

**El login es solo para la agencia.** Las cuatro rutas de cliente —`sign-contract/:token`,
`d/:id`, `pay/:paymentId` y `v/:codigo`— van declaradas **antes** del bloque con
`authGuard`, así que el router las resuelve primero y el guard nunca las ve.

### Idioma de los documentos

Los tres PDF se emiten en **el idioma que tiene puesto la plataforma** cuando el operador
pulsa el botón: es el idioma en el que está hablando con el cliente. El orden de preferencia
es idioma del llamante → lo congelado en la reserva (`contractLocale`) →
`VELTO_DEFAULT_CONTRACT_LOCALE` → **español**.

⚠️ Los enums de vehículo (`fuelType`, `transmission`) llegan crudos de Firestore —`diesel`,
`manual`— y **hay que traducirlos al idioma del documento**, no pintarlos tal cual. No son
texto libre que se pueda capitalizar en el formulario: son códigos. `fuelTypeLabel()` y
`transmissionLabel()` en `pdf.ts` los resuelven en los tres idiomas.

### Identidad visual de los PDF

La referencia es **la factura que la empresa ya emite**: Gotham para marca y titulares,
etiquetas de sección en versalitas turquesa con tracking, filetes finos y un pie legal gris
repetido en cada página. Todo vive en `functions/src/contracts/brand.ts`.

⚠️ **Gotham no puede ser la fuente del cuerpo.** No tiene los diacríticos rumanos
(`ă ș ț`) **ni el símbolo `€`**. Un precio o una frase en rumano compuestos en Gotham salen
como cajas vacías, y pdf-lib **no avisa**: dibuja el hueco y sigue. Por eso `PdfBuilder`
comprueba la cobertura de glifos por cadena y cae a DejaVu cuando hace falta — la misma regla
que la app declara en `styles.scss`. Consecuencia visible: en español e inglés los titulares
salen en Gotham; en rumano, los que llevan `ș`/`ț` caen a DejaVu.

La Gotham y el logo **no se duplican** en `functions/`: `scripts/copy-fonts.js` los copia desde
`src/assets/` de la app al compilar. Rediseñar el logo actualiza los PDF en el siguiente
despliegue. El logo se dibuja como vectores con `drawSvgPath`, leyendo el SVG real.

**Los tres invariantes de maquetación están cubiertos por tests** (`documents/layout.spec.ts`,
los tres documentos × tres idiomas):

- ningún texto se solapa con otro (`assertNoOverlaps`)
- ningún glifo falta en la fuente en que se compuso (`assertNoMissingGlyphs`)
- nada se sale del margen ni invade el pie legal (`assertInsideMargins`)
- ningún titular sale cortado con puntos suspensivos

Son tests porque los cuatro han fallado de verdad: el título salía como
«CONTRATO DE ALQUILER …» y una razón social larga como «EUROCONSTRUCCIONES 2020, SOC…».
Los titulares **encogen y parten**, nunca se truncan.

⚠️ **Y una dirección se parte por sus comas, no por donde se acabe la columna.** Los valores
de `infoColumns` con `wrap` —el domicilio fiscal, la razón social del destinatario— pasan por
`wrapPreferringCommas()`: si caben, una línea; si no, el salto va **después de una coma**.
Partido por ancho salía «… 28850 Torrejón / de Ardoz (Madrid)», que corta un topónimo en dos
en un dato que es contenido obligatorio de la factura (art. 6.1.c). La coma se queda al final
de la línea: es parte del dato que tecleó el operador y no se le quitan caracteres para
maquetar.

La función vive **fuera del builder** —como `qrRects()`— para poder probarla sin cargar una
fuente: quien llama pone la medida. Y **no la usa `text()`**, a propósito: la prosa —las
cláusulas, las menciones legales, el aviso del recibo— se parte por ancho, o «Documento
informativo, / sin validez fiscal…» quedaría en líneas cortísimas.

### Los documentos que no son el contrato

`functions/src/documents/` genera el **presupuesto** (antes de que exista la reserva) y el
**justificante de reserva** (desde `confirmed`, con el contrato aún sin firmar).

⚠️ **Ninguno de los dos escribe en Firestore.** Es la regla que sostiene el diseño: son
documentos informativos, no pasos del flujo, y el workflow sigue siendo la única autoridad.
Si alguna vez uno de ellos toca `contractStatus` o el estado de la reserva, se ha abierto la
puerta a entregar un coche sin contrato firmado.

El presupuesto además **no persiste nada**: no existe el estado `quote` y el coche no se
bloquea. Lo único que queda es el PDF en Storage, que es lo que el enlace necesita.

⚠️ **Y ese PDF se borra a los 90 días desde el 30 de noviembre de 2026** (M-62).
Hasta entonces se quedaba **para siempre**, con el nombre del cliente y su precio
dentro y su enlace `/d/q…` como único secreto — mientras la política de
privacidad borra el nombre y el teléfono de esa misma persona a las 72 horas. Las
dos cosas no se sostenían juntas.

El plazo no es un número a ojo y tiene tres anclas:

- **El suelo es lo que el papel promete.** El presupuesto imprime «Válido hasta»
  con su fecha, así que el plazo real es `max(90, quoteValidityDays)` — ese
  ajuste llega a 365. Es la lección que ya costó un alquiler en
  `solicitudCaducada()`: **la aplicación no puede borrar aquello a lo que ella
  misma sigue comprometida.** Por eso la resolución de la validez se subió a
  `settings.ts` (`quoteValidityDays()`): la preguntan el generador y el barrido,
  y con la resolución copiada en los dos, subir la validez en Ajustes dejaría
  presupuestos borrándose vigentes.
  ⚠️ **Y aun así el suelo tenía un agujero, porque se calculaba con el ajuste de
  HOY.** El papel promete con la validez que había el día que se generó, y eso no
  se persistía en ninguna parte: subir la validez a 180 en temporada, mandar un
  presupuesto y devolverla a 15 después hacía que ese PDF se borrara a los 90
  días con su «Válido hasta» tres meses en el futuro — el único caso en que el
  barrido podía llevarse un papel vigente, o sea exactamente lo que el suelo
  existe para impedir. Hoy `uploadPdf` escribe `validoHasta` en los **metadatos
  del objeto** y el predicado lo respeta: cada papel lleva su propia promesa,
  como el precio en `pricingSnapshot`. Es aditivo —lo que no lo lleve se rige por
  el plazo general— y lo encontró la revisión del diff.
- **El techo son 90 días**: más allá el precio ha cambiado, el coche puede estar
  vendido, y lo que queda es un dato personal en un papel que nadie va a mirar.
- **Y el caso que fija el número dentro del rango es el cliente que vuelve
  tarde.** A 7 días —la validez a secas— quien llama a los diez citando su
  presupuesto se encuentra un enlace muerto y el operador **no tiene nada que
  reenviar**, porque el PDF es la única constancia que existe.

⚠️ **Cuelga del resumen de las 9:00, como los otros dos barridos**, y por lo
mismo: un `onSchedule` más es un trabajo más de Cloud Scheduler y el plan da tres
gratis por cuenta de facturación. Hoy hay exactamente tres.

⚠️ **Se descartó una regla de ciclo de vida del bucket**, que sería gratis y la
ejecutaría Google, por un motivo que no es de gusto: **una regla de bucket no
puede leer `quoteValidityDays`**. Solo sabe de edad en días, así que tendría el
plazo grabado fuera del repositorio mientras Ajustes lo puede mover desde una
pantalla, y el suelo dejaría de cumplirse sin que nada avisara. Y hay un segundo
motivo: en ese bucket viven `contracts/`, un `matchesPrefix` mal escrito **borra
contratos firmados**, y una regla que borra no tiene test, ni tipo, ni despliegue
que proteste, no deja rastro en ningún log y vive fuera de cualquier revisión.

⚠️ **Se borra por GENERACIÓN, y sin eso no borraría nada.** Medido el 30 de
noviembre de 2026: los dos buckets tienen el **versionado encendido** y
**ninguna** regla de ciclo de vida. En un bucket con versiones, borrar el objeto
vivo lo pasa a versión no actual — o sea que el barrido habría hecho desaparecer
el enlace del cliente y **no** el dato, que es la mitad que esto pide. Con
`versions: true` cada generación se borra con su número; el borrado reversible
del bucket la conserva 30 días más, que es la red de siempre.

⚠️ **Y cada borrado va en su propio `try`.** Es la regla de `deleteFolder()` —«un
fichero que se resista no aborta el borrado, solo se registra»— y aquí hacía
falta por un motivo peor: `ignoreNotFound` solo tapa el 404, así que un 403 o un
5xx persistente salía del bucle y dejaba sin borrar **todo lo que viniera
detrás**; y como el listado llega en orden de nombre, al día siguiente tropezaría
con el mismo fichero en el mismo sitio y los de después no se borrarían nunca.

⚠️ **Y lleva un modo de ENSAYO porque si no sería código que nadie ha
ejecutado.** El presupuesto más viejo de producción tiene 68 días, así que esto
no se lleva nada hasta finales de diciembre: escrito hoy y estrenado dentro de un
mes, el día que por fin corra lo que hace es borrar ficheros.
`previewDailyDigest` contesta `presupuestosQueSeBorrarian` sin tocar nada y,
con su parámetro `fecha`, también «cuántos el 1 de marzo». Medido contra los 39
objetos reales de desarrollo: **0 hoy, 20 el 5 de enero y 39 el 1 de marzo**,
cuadrando con un recuento independiente de las fechas de los objetos.

`uploadPdf()` **reutiliza el token de descarga** si el archivo ya existe. Un token nuevo
rompería en silencio el enlace que el cliente ya tiene en su WhatsApp.

### VeriFactu: el registro se guarda, el QR calla

⚠️ **El registro de facturación se guarda desde la primera factura, aunque no se
envíe nada a la AEAT hasta 2027.** No es adelantarse: **una factura emitida no
se puede editar**, así que lo que no se guarde al emitirla no se podrá añadir
después. Lo construye `invoices/verifactu.ts` **dentro de la misma transacción
que sella la huella** y con los mismos datos; reconstruirlo luego daría un
registro parecido y no necesariamente el mismo.

Tres cosas que van dentro y que es fácil dejarse:

- **El encadenamiento necesita los CUATRO datos del anterior** —emisor, número,
  fecha y huella—, no solo la huella. La factura guardaba únicamente
  `previousHash`, y el resto habría que buscarlo por huella sobre una colección
  que no se puede editar.
- **El tipo sellado** (`tipoFacturaAeat`): entra en la huella, así que sin él no
  se puede verificar el registro. Deducirlo mal da una huella que parece válida.
- **El bloque «Sistema Informático»** es obligatorio. El productor del software
  es **la propia empresa** —autodesarrollo—, así que su NIF es el del emisor.

⚠️ **El QR y la leyenda están apagados, y siguen apagados hasta que el envío
funcione.** «Factura verificable en la sede electrónica de la AEAT» sobre una
factura que nunca se remitió manda al cliente a una sede donde su factura no
está, y lo que parece roto es la factura. Es el mismo error que la frase que
anunciaba una firma digital inexistente: **la frase y el hecho se deciden
juntos**. Lo gobierna `VELTO_VERIFACTU_ENABLED` en `functions/.env.<proyecto>`,
hoy `false` en los dos.

### La declaración responsable, y por qué la firma Velto

⚠️ **El art. 15 de la Orden HAC/1177/2024 obliga al PRODUCTOR del software, y
aquí el productor es la propia empresa.** Al ser desarrollo propio no hay
fabricante externo que declare que el sistema cumple el RD 1007/2023: VELTO
MOBILITY es a la vez obligado tributario y productor.

Está en **Ajustes › Declaración responsable**, y hace falta **una por cada
versión del sistema**. Ninguna se borra: la de una versión pasada sigue
acreditando lo que se declaró mientras esa versión estuvo emitiendo facturas, y
`firestore.rules` deniega `update` y `delete` a todos, igual que con las
facturas. El id del documento **es la versión**, así que no puede haber dos de
la misma.

⚠️ **Lo que declara sale del mismo sitio que el registro de facturación**
(`sistemaInformatico()`). Si la declaración dijera una modalidad y los registros
llevaran otra, la declaración sería falsa sin que nadie tocara nada: son el
mismo hecho contado en dos sitios. Por eso la pantalla tampoco tiene constantes
propias — la versión y el productor los sirve `getComplianceStatus`, o serían un
cuarto sitio donde escribir la versión y el primero en quedarse viejo.

**Modalidad: exclusivamente VERI\*FACTU** (`SoloVerifactu: 'S'`), decisión de
Dorel del 9 de septiembre de 2026. El campo describe **cómo es el sistema**, no
en qué punto de su despliegue está.

⚠️ **Los nombres de campo del registro son los del esquema oficial**, con su
grafía exacta (`IDFactura`, `CuotaTotal`, `Desglose > DetalleDesglose`). No es
estilo: así el XML es una **serialización directa** del objeto guardado, sin una
tabla de traducción en medio que haya que mantener y en la que un nombre mal
escrito produzca un registro que la AEAT rechaza.

**Las especificaciones están versionadas** en [docs/aeat/](docs/aeat/README.md)
—esquemas, WSDL, diseño de registro, QR y los 247 códigos de error— porque las
de la sede cambian sin dejar rastro de qué versión se usó. Ese README lleva
además qué se contrastó y qué hubo que corregir.

Falta el **envío** —XML SOAP firmado, estados, reintentos—, que no se puede dar
por bueno sin el entorno de preproducción de la AEAT.

⚠️ **Dos endpoints por entorno según el certificado**, y no son intercambiables:
`prewww1`/`www1` para certificado de **representante** —el nuestro— y
`prewww10`/`www10` para certificado de **sello**. Llamar a la que no toca da un
rechazo de autenticación que parece un problema del certificado.

⚠️ **No hay «alta» en VERI\*FACTU ni se comunica por el modelo 036**, y tampoco
sustituye a la contabilidad ni a las declaraciones: es una obligación adicional
sobre cómo funciona la aplicación. El procedimiento y lo que falta para el envío
están en [docs/verifactu-alta.md](docs/verifactu-alta.md).

⚠️ **Guardar el registro no es que la AEAT lo haya aceptado.** La integración no
está terminada hasta validar contra preproducción el XML, el encadenamiento, el
QR, las respuestas, los errores y los reenvíos. Y **producción no se toca sin
autorización expresa de Dorel**.

### El parte de entrega y el de devolución

`generateInspectionReport` produce los dos documentos a los que **el contrato
remite cuatro veces** —cláusulas 1, 2, 5 y 6— y que hasta el 8 de septiembre de
2026 no existían: la inspección se guardaba en Firestore y no había nada que
enseñar ni que entregar.

⚠️ **Las cláusulas decían «que ambas partes firman». Ahora no.** Decisión de
Dorel: hacer firmar dos veces al cliente —y a cada conductor de una cuadrilla,
que era lo que pedía la cláusula 2— es molesto en la calle, y el negocio es de
clientes conocidos. Se quitó **la firma, no el documento**: el contrato sigue
remitiendo al parte porque el kilometraje y el combustible de salida **no caben
en él**, que se firma antes de la entrega.

De ahí sale lo que gobierna este PDF:

⚠️ **Las fotografías son la prueba.** Sin firma, lo que sostiene un cargo por
combustible, kilómetros o dotación faltante es el estado del coche fotografiado
con su fecha. Por eso las fotos van dentro del documento y no son decoración, y
por eso las cláusulas dicen ahora «consemnado **y fotografiado** en el parte».

Cuatro cosas que solo se vieron mirando el PDF generado:

- **El checklist se filtra por fase.** `InspectionChecklist` es un único objeto
  para las dos inspecciones, así que un parte de **devolución** sacaba «Sin
  marcar: identidad del cliente verificada, fianza depositada, contrato
  firmado…» — comprobaciones de la entrega que en la devolución no se hacen
  porque ya se hicieron. El documento venía a decir que no se había
  identificado al cliente.
- **Los snapshots se respaldan con la reserva.** No toda inspección guardó
  `clientSnapshot` y `vehicleSnapshot`, y sin ellos el parte salía con
  «Arrendatario: —» y el vehículo en blanco: un papel que dice acreditar el
  estado de un coche entregado a una persona, sin decir de qué coche ni a quién.
- **Lo no marcado se imprime**, en gris y bajo su propio rótulo. Un parte que
  solo enseñe lo que salió bien no sirve para discutir lo que salió mal.
- ⚠️ **El enlace `/d/…` se cachea 5 minutos.** Regenerar el parte y abrirlo al
  momento devuelve el anterior; no es un fallo del PDF. Con `?v=2` o esperando
  se ve el nuevo.

El enlace es **estable** (`/d/i{inspectionId}`), como el del justificante:
regenerar el parte porque se añadió una foto no puede matar el enlace que el
cliente ya tiene. El id de la inspección no es secreto de ninguna otra ruta, así
que aquí sí se puede usar; el del recibo no podía.

**No se manda solo.** El operador genera y copia el enlace cuando el cliente lo
pide, que es lo que el contrato promete: que el parte se conserva y se pone a su
disposición.

#### Una pestaña abierta y vacía es, en un móvil, una página rota

⚠️ **«El informe de entrega no abre a la primera; me abrió una página en blanco
y con el segundo intento sí.»** Lo contó Dorel el 4 de noviembre de 2026, y no
había nada roto: **no había nada dibujado**.

El botón abre la pestaña con el clic todavía vivo —tiene que hacerlo, o el
`window.open()` de después del `await` se lo come el bloqueador de emergentes
sin decir nada— y le ponía la dirección cuando volvía el callable. Entre las dos
cosas no escribía nada dentro. Y en un móvil **abrir una pestaña la trae a
primer plano**, así que el único indicador de que algo pasaba —el spinner del
botón— se quedaba en la pestaña que el navegador acababa de mandar al fondo.

Medido en producción: **9,4 s** la primera vez —arranque en frío de
`generateInspectionReport`, otro de `documentLink` y un fallo de caché en el
borde— y **1,2 s** la segunda, con las dos functions calientes y el PDF en la
caché del navegador. De ahí el «a la segunda sí»: mismo código, mismo PDF, misma
pantalla.

Lo resuelve `openDeferredTab()` en
[deferred-tab.util.ts](src/app/shared/utils/deferred-tab.util.ts), y las dos
mitades son inseparables: **abrir pronto y escribir algo dentro**. Cuatro cosas
suyas que no son adorno:

- ⚠️ **Sin `noopener` en el `window.open()`**, que es lo que parece de cajón y
  rompe el arreglo: con él el navegador corta la referencia y `open()` devuelve
  **null**, así que no habría pestaña a la que ponerle la dirección. Se consigue
  lo mismo anulando `opener` después.
- ⚠️ **`location.replace()` y no `href`.** Desde que la pestaña nace con un
  cartel dentro, `href` apila una entrada de historial: el «Atrás» devolvería a
  un «Generando…» que no va a progresar nunca, porque la promesa que lo iba a
  sustituir terminó hace rato.
- ⚠️ **El texto va por el traductor y ESCAPADO.** Es la única pantalla que el
  operador ve durante esos segundos, y entra en un HTML concatenado a mano. Lo
  cubre un test.
- **El fondo lo pone el sistema** (`color-scheme: light dark`): esa pestaña no
  tiene el tema de la aplicación, y un blanco fijo deslumbra a quien trabaja de
  noche, que es media jornada de una agencia de alquiler.

⚠️ **Y había dos sitios más con el mismo defecto, peor resuelto todavía**:
emitir una **factura** y generar una **proforma** llamaban a `window.open()`
*después* del `await` y sin comprobar el `null`. Ahí el síntoma no es una
pestaña en blanco, es que **no pasa nada** — y en la proforma el PDF no se
guarda en ninguna parte, así que el documento se perdía. Los dos usan ahora el
mismo helper.

### El recibo de cobro: todo su diseño es no parecer una factura

`generateReceipt` justifica **dinero recibido**, y esa es la única frase que hay dentro. Un
cliente que se dedujera el IVA con un recibo tendría un problema, y quien se lo dio también,
así que el documento **no reutiliza `buildInvoicePdf`**: comparte el `PdfBuilder` —la marca
es la misma— y nada más. No lleva número de serie fiscal, no desglosa IVA, no tiene bloque de
forma de pago con IBAN, y lleva impreso arriba y en negrita que no es una factura.

Tres reglas, y las tres tienen su motivo:

- ⚠️ **El importe NO viaja en la petición: se lee del pago.** `payments` es la única fuente
  de verdad del dinero que entra; aceptando la cifra que mande la pantalla, el recibo sería
  un papel firmado por la empresa diciendo que recibió algo que quizá no recibió.
- **Solo dinero que entró.** `receipt-core.ts` rechaza lo cancelado, lo no cobrado y —el caso
  que hay que acertar— **las devoluciones y retenciones de fianza**: van en la dirección
  contraria y llevan importe, así que la comprobación del importe no las caza. La misma regla
  está duplicada en `@shared/utils/receipt.util.ts` para decidir si el botón aparece, con la
  misma tabla de casos en los dos tests.
- **No escribe nada en Firestore**, como el presupuesto y la proforma.

⚠️ **Y el texto tiene que ser cierto**, que es donde fallan estos documentos. «La factura se
emitirá al finalizar el alquiler» solo se imprime si el operador marca que el cliente la ha
pedido —se factura **a petición**, así que prometerla siempre sería falso la mayoría de las
veces— y si la factura ya existe se imprime su número en vez de anunciar una futura. La
fianza lleva además su propia nota: es un depósito en garantía, no un importe del alquiler, y
no se factura nunca.

Dos cosas más que solo se vieron **mirando el PDF**, no leyendo el código: el nombre del
pagador salía sin la etiqueta «Recibido de» —que estaba escrita y traducida en los tres
idiomas sin que nadie la pintara—, y el concepto se repetía («Señal de la reserva» sobre
«Señal reserva», que es lo que la propia aplicación siembra en la fila). El detalle del
operador ahora se imprime solo si añade algo, comparado contra los titulares **en los tres
idiomas**: si no, un recibo rumano sacaba el concepto en español.

### Firma de contratos

El cliente firma **sin cuenta**: `/sign-contract/:token`, ruta pública fuera del `authGuard`. El token (256 bits URL-safe) es de un solo uso y caduca (7 días por defecto). Los tokens viven en `contractSigningTokens`, colección con reglas de Firestore que **deniegan todo acceso desde cliente** — solo el admin SDK entra.

### El contrato se dibuja DOS veces, y las dos entradas se escribían a mano

⚠️ **`signContract` no retoca el PDF generado: lo REHACE** —tiene que hacerlo,
porque la firma manuscrita va dentro y un PDF sellado no admite cambios—. Así
que hay dos sitios que arman la entrada de `buildContractPdf`, y durante meses
cada uno llevaba su propia lista de campos escrita a mano. Divergieron, y el
que se quedó corto fue **el firmado**, que es el que tiene valor.

Lo vio Dorel el 5 de noviembre de 2026 en un contrato real de producción: «no
tiene los datos del seguro… debería salir la póliza y el teléfono ya que está
en el perfil». El dato estaba —el coche lo tenía y el contrato lo guardó en su
`vehicleSnapshot`— y **no tenía nada que ver con que el coche fuera de
colaborador**, que es lo que parecía desde fuera.

El PDF firmado salía sin **siete campos del vehículo y cuatro de la reserva**:

- la **aseguradora, la póliza y el teléfono de asistencia** — y la cláusula de
  accidentes dice literalmente que «constan en la sección Datos del vehículo»,
  o sea el mismo defecto que esa cláusula ya obligó a arreglar una vez;
- el **combustible** y la **transmisión**;
- el aviso de **localizador GPS**, que es una obligación de información;
- la **entrega y la recogida a domicilio** — un cargo que el contrato firmado
  no menciona es un cargo que el cliente discute con razón, y el comentario del
  propio snapshot decía que se congelaban «para que re-renderizar el PDF al
  firmar reproduzca exactamente el mismo desglose»;
- el **kilometraje pactado**, que además **ni siquiera se guardaba** en
  `reservationSnapshot`: el camino de la firma no podía imprimirlo aunque
  quisiera, y sin él no se sostiene el cargo del kilómetro extra;
- y los **conductores adicionales**, que la cláusula 2 exige identificar
  nominalmente. Un contrato firmado que no los nombra contradice su propio
  articulado.

⚠️ **El arreglo quita la causa, no parchea la lista.**
[contract-snapshot.ts](functions/src/contracts/contract-snapshot.ts) es el
único mapeo de «qué del contrato guardado llega al PDF», y pasan por él **los
dos** caminos: lo que no esté mapeado no se imprime en ninguno, y eso se ve al
momento. Arreglar los siete campos a mano habría dejado el mecanismo intacto
para el octavo.

⚠️ **Y el `generateContractPdf` dibuja desde el SNAPSHOT, no desde la reserva.**
Ese es el detalle que lo cierra: mientras uno leyera la reserva viva y el otro
el snapshot guardado, podían volver a decir cosas distintas aunque la lista de
campos coincidiera. El seguro es la única excepción y se resuelve **antes** —se
lee de la ficha del coche al generar, porque la póliza que vale es la vigente
el día de la firma— y se guarda dentro.

⚠️ **El test compara CLAVES, no valores.** Un campo nuevo en el snapshot que
nadie mapee hace fallar el test, que es lo único que impide que esto se repita.

⚠️ **Y los contratos YA FIRMADOS no se arreglan**: el PDF sellado es inmutable.
Para que uno existente lleve el seguro hay que **sustituirlo** (`supersede`) y
volver a firmarlo, con el archivado `-v{n}` de siempre.

### El contrato va firmado con el certificado FNMT

`signContract` sella el PDF con el certificado de representante de la empresa
(`sign-pdf.ts`), **después** de incrustar la firma manuscrita del cliente. Un PDF
firmado no admite cambios: cualquier cosa que se le haga después rompe la firma.

⚠️ **El hueco de la firma son 32 KB.** Empezó en 8192 y falló con *Signature exceeds
placeholder length: 11916 > 8192*: el certificado FNMT incrusta la cadena completa de la
autoridad. Al renovarlo, comprobar que sigue cabiendo.

⚠️ **La frase y la realidad se deciden juntas.** «Firmado digitalmente con certificado
digital» solo se imprime si el PDF se va a sellar de verdad (`willBeDigitallySigned`), y
**si el sellado falla el PDF se reconstruye sin ella**. Durante meses el contrato afirmó
una firma que no tenía; la primera versión de N-8 repitió el error por decidir la frase
antes de intentar sellar.

El sellado **nunca aborta la firma**: si falla, se guarda sin sellar y se registra. Perder
el sello es un problema; perder la firma que el cliente acaba de hacer, uno mucho peor.

Se usa `@signpdf/placeholder-pdf-lib` y **no** `placeholder-plain`, que arrastra
`pdfkit` → `crypto-js` con vulnerabilidades críticas sin llegar a usarse.

Lo que aporta: integridad del documento e identidad del emisor. Lo que **no**: la firma
del cliente sigue siendo un trazo en un canvas, firma electrónica simple. Sellar con el
certificado de la empresa no la convierte en cualificada.

### El QR de verificación, y qué NO promete

En la casilla del arrendador van un QR y un código legible —`VLT-8QPB-YNT4-9AXJ`— que
llevan a la ruta pública `/v/:codigo`. `getContractVerification` devuelve **cinco datos y
ninguno personal**: número de contrato, fecha de firma, matrícula, estado y huella
SHA-256. Ni nombre, ni documento, ni importe: quien escanee un contrato olvidado en un
mostrador no puede quedarse con la ficha de nadie.

⚠️ **Un QR no valida una firma electrónica.** Eso lo hace Adobe o VALIDe abriendo el PDF.
Lo que resuelve es el **papel**, donde no hay nada que abrir. Ningún texto del PDF ni de
la página puede sugerir otra cosa — es el mismo error que la frase que afirmaba una firma
inexistente, y por eso el QR **convive** con «Firmado digitalmente con certificado
digital» en vez de sustituirla: son dos hechos distintos, y si el sellado falla
desaparece la frase y el QR se queda.

Dos cosas que solo se pueden hacer en un orden:

1. **El código se decide antes de construir el PDF**, porque el QR va dentro del
   documento que después se sella y un PDF firmado no admite cambios.
2. **La huella se calcula sobre los bytes que se guardan**, después de sellar y después
   de la posible reconstrucción sin la frase. Calculada antes no coincide con ningún
   fichero real, y la página le diría al cliente que su contrato está alterado.

⚠️ **Un QR ilegible tiene la misma pinta que uno bueno.** La geometría vive en
`qrRects()`, fuera del dibujo, para que un test pueda rasterizar los rectángulos reales y
descifrarlos con un lector (`jsqr`). Un índice de fila invertido o la zona de silencio
—4 módulos— olvidada dan un cuadrado de aspecto normal que ningún móvil entiende.

El alfabeto del código no lleva `I`, `L`, `O`, `U`, `0` ni `1`: se dicta por teléfono y se
teclea desde un papel. Y el sorteo usa muestreo con rechazo, porque `byte % 30` habría
favorecido a los seis primeros símbolos.

### La remisión a la AEAT (VERI\*FACTU)

Emitir y remitir son **dos cosas separadas**, y separarlas es lo que sostiene el
resto. `issueInvoice` no llama a la Agencia: un servicio lento dejaría al
operador esperando delante de una factura con el número ya consumido, y uno
caído tumbaría la emisión por un problema de red. La factura se emite siempre; el
envío reintenta hasta conseguirlo, desde `sweepVerifactuRecords` **cada cinco
minutos** — un envío que solo ocurre al pulsar un botón depende de que alguien se
acuerde, y la norma pide remisión inmediata.

El estado vive en `verifactuSubmissions/{invoiceId}`, **fuera de la factura**: la
factura es inmutable y el envío cambia media docena de veces. La fila nace en la
misma transacción que la factura, porque escribirla después y fallar dejaría una
factura que nadie enviaría nunca.

⚠️ **El orden importa y no es el de la fecha.** Los registros van encadenados por
huella y la fecha de emisión se toma al entrar en la function, mientras la cadena
se cierra al confirmar la transacción: dos facturas emitidas a la vez pueden
llevar fechas que no respeten el orden real. Por eso la transacción escribe un
`chainIndex` sobre el mismo documento que la huella.

#### El registro que se manda se RECONSTRUYE, y la huella se comprueba

⚠️ **No se manda el registro tal y como se guardó al emitir**, y el motivo es
concreto: un registro rechazado por la AEAT **no queda registrado** y hay que
corregirlo, pero congelado dentro de una factura inmutable no se puede corregir
nunca. Pasó de verdad el 9 de septiembre de 2026.

`registroParaEnvio()` lo rehace con el código de hoy desde los campos de la
factura —que son los que de verdad son inmutables— y toma del registro sellado
solo lo que **no se puede recalcular**: el encadenamiento, el sistema informático
y el instante de generación. Recalcular el encadenamiento ataría la factura a la
última emitida; poner la versión actual del sistema diría que una factura de
marzo la emitió el software de septiembre, y esa versión es la que ampara su
declaración responsable.

Y la huella se **recalcula y se compara** con la sellada. Es lo que separa
corregir cómo se declara un dato de cambiar la factura: si un importe se hubiera
movido, el envío se para en vez de declarar un registro que no se corresponde con
el documento que tiene el cliente.

#### Un rechazo para la cola, y solo lo desbloquea una persona

Un rechazo deja la factura visible y **no se reintenta solo**: reintentar un
rechazo permanente es un bucle que gasta el límite de envíos de la Agencia sin
arreglar nada. `retryVerifactuRecord` la devuelve a la cola cuando alguien ha
resuelto la causa, y queda anotado quién.

⚠️ **El ritmo lo marca la AEAT** en cada respuesta (`TiempoEsperaEnvio`).
Adelantarse se rechaza con el `4102` y tumba el envío entero: ignorarlo no
adelanta, retrasa.

⚠️ **Un duplicado (`3000`) es una factura que YA está registrada**, no un fallo:
casi siempre porque un envío llegó y se perdió la respuesta. Se lee como
aceptada — y **su CSV no se pisa**, porque la respuesta de un duplicado no trae
CSV y escribir ese vacío borraba el acuse de la remisión buena.

#### Lo que solo se ve contra preproducción

⚠️ **Un XML válido contra el `.xsd` puede ser rechazado por lo que significa.**
Los cuatro fallos que encontró preproducción el 9 de septiembre de 2026 pasaban
la validación de esquema y ningún test los habría cogido:

- El **NIF-IVA extranjero** iba en `NIF`, que es solo para identificadores
  españoles; el resto va en `IDOtro` con su país y tipo (error `1100`).
- El **país es obligatorio** cuando el identificador no es un NIF-IVA, aunque el
  esquema lo declare opcional (error `1111`). Es el caso más común de un
  alquiler: un turista con pasaporte. Lo pide `validateInvoice()` **antes** de
  consumir número, porque después no tiene arreglo.
- El registro **congelado** no se podía corregir (arriba).
- El **QR medía 21,9 mm** y el art. 21 lo fija entre 30×30 y 40×40 mm, con el
  rótulo «QR tributario:» encima, la frase debajo y ambos a tamaño **igual o
  superior** al resto de datos de la factura. Faltaba todo eso.

El plan de pruebas, con lo comprobado y lo que falta, está en
[docs/verifactu-alta.md](docs/verifactu-alta.md) § 3 bis.

⚠️ **Hoy está activo SOLO en desarrollo**, contra preproducción
(`VELTO_VERIFACTU_ENABLED=true`, `VELTO_VERIFACTU_ENV=test`). En producción sigue
en `false` y **solo lo cambia Dorel**.

### Devolver a la tarjeta: el único camino por el que SALE dinero

⚠️ **Todo lo demás en esta aplicación registra; esto mueve.** El peor error del
resto es una cifra equivocada en una pantalla; aquí es que salgan cien euros de
la cuenta de la empresa. Y una devolución aceptada por el banco **no se deshace
con un botón**: es una llamada al comercio.

⚠️ **No es la misma integración que el cobro.** El cobro va **por formulario**:
se manda al cliente a la pasarela y vuelve. En una devolución no hay cliente
delante, así que se habla **de servidor a servidor** por la vía REST
(`/sis/rest/trataPeticionREST`, otra URL distinta de `/sis/realizarPago`). Lo que
sí se reutiliza es la firma, que es la misma HMAC_SHA256_V1 ya probada.

⚠️ **La respuesta se lee con OTRA regla.** Un cobro aceptado responde
`0000`–`0099`; una **devolución** aceptada, `0900`–`0999`. Leerla con la regla del
cobro haría que una devolución correcta pareciera un error — y lo que sigue a un
error es reintentar: dinero fuera dos veces. Comprobado contra la pasarela de
test el 14 de septiembre de 2026: el cobro dio `0000` y su devolución `0900`.

Los frenos, y ninguno sobra:

- **Permiso propio `refundPayments`**, no `deleteRecords`. Borrar destruye
  información nuestra; devolver saca dinero. Si fueran el mismo permiso, el día
  que un encargado pueda borrar una reserva de prueba heredaría la llave de la
  caja.
- **El rol se lee de Firestore, no del token**: un token emitido cuando el
  usuario era administrador sigue valiendo una hora.
- **El importe no viaja como orden**: se topa contra lo que de verdad entró,
  descontando lo ya devuelto.
- **Se RESERVA en transacción antes de llamar al banco**, y se revierte si
  rechaza. Es lo que impide que dos clics hagan dos devoluciones — la misma
  lección que costó el cobro perdido de F-32.
- **No se reintenta solo.** Un fallo posterior a la aceptación del banco es
  indistinguible de uno anterior.

⚠️ **Una devolución PARCIAL no cambia el estado del pago.** Sigue `paid` por el
resto; marcarlo `refunded` entero haría que los informes dejaran de contar un
dinero que sí entró y se quedó. Por eso `sumPaid()` **descuenta
`refundedAmount`** en vez de mirar el estado.

⚠️ **Y el pipe `date` no traga un `Timestamp` de Firestore.** Lanza
`InvalidPipeArgument` y **tumba el bloque entero**, no solo la fecha. El
`notifiedAt` de la pasarela llevaba así desde siempre y no se vio porque hasta
que hubo un cobro real con notificación el `@if` no entraba nunca.

#### La fianza RETENIDA en la tarjeta: el comercio no lo permite todavía

Lo preguntó Dorel el 7 de noviembre de 2026 —preautorizar la fianza, y luego
cobrar parte, cobrarla toda o desbloquearla— y la respuesta está medida contra
el comercio de pruebas del banco: la pasarela contesta **`SIS0256`, «El comercio
no permite operativa de preautorización»**. Con su control: el **mismo**
formulario con el tipo `0` en vez del `1` sale autorizado, así que no es un
problema de datos ni de firma.

Lo que hay que saber antes de volver a mirarlo, y el detalle entero está en
[docs/tpv-bbva.md](docs/tpv-bbva.md) § 3 ter:

- **La operativa encaja con una fianza**: tipo `1` retiene, `2` confirma por un
  importe **menor o igual** y libera el resto, `9` lo desbloquea. Pero admite
  **una sola** confirmación (`SIS0060`), así que se decide una vez, al cerrar.
- ⚠️ **El plazo es el punto que lo puede tumbar**: la guía de Redsys dice **30
  días** y su tabla de errores **7** (`SIS0132`, `SIS0530`). Con 7 no sirve para
  los alquileres largos de VELTO, así que hay que pedirle a BBVA el plazo del
  terminal **por escrito**.
- ⚠️ **Y la respuesta se lee con una TERCERA regla**: un cobro aceptado es
  `0000`–`0099`, una devolución `0900`–`0999` y una **anulación** `0400`. Es la
  misma trampa que ya hizo que una devolución correcta pareciera un error.
- **Lo caro no es la pasarela, es el modelo**: hoy una fianza retenida se
  representa como un **cobro** con `paidAmount`, y una preautorización no es
  dinero que haya entrado. Toca `payment-summary.util.ts`, `isDepositSettled()`
  —lo que deja cerrar la reserva—, los informes y los tres PDF.

⚠️ **Bizum ya se puede probar sin tocar código**: la pantalla del comercio lo
ofrece en «Otras formas de pago» sin que la aplicación mande
`Ds_Merchant_PayMethods`, y el banco lo exige para el pase a producción. Lo que
está sin comprobar es el camino de **vuelta** —`Ds_ProcessedPayMethod: 68`—, y
una vía de cobro no está probada hasta que alguien paga por ella y la aplicación
se entera sin ayuda.

### El cliente paga desde su móvil

`getPaymentCheckout` es **pública** y la abre el cliente en `/pay/:paymentId`, ruta
declarada **antes** del bloque con `authGuard`. El id del pago es el secreto, como en los
enlaces `/d/…`.

⚠️ **Devuelve lo mínimo**: importe, moneda, concepto y marca. Nunca el pagador, el
cliente, el vehículo ni la reserva — quien abre un enlace reenviado no debe enterarse de
con quién trabajas. Un pago ya cobrado **no genera formulario**: reenviar el enlace
después de pagar cobraría dos veces. Un id inexistente y uno cancelado responden lo mismo.

La preparación del formulario (`prepareRedsysCheckout`) la comparten la vía pública y la
del backoffice, para no duplicar la firma, el formato del pedido ni la URL del webhook.

⚠️ **Redsys solo admite POST.** Abrir `paymentUrl` con un GET lleva a una pantalla de
error del banco; durante meses fue así y ningún cobro con tarjeta pudo completarse. El
POST vive en `RedsysPaymentService.openGateway()`, compartido por las dos pantallas.

⚠️ **Lo que se lleva a la pasarela es lo PENDIENTE, no `payment.amount`**
(`outstandingAmount` en `redsys-charge-core.ts`). Con el total, un concepto de
50 € del que ya se cobraron 20 € en efectivo generaba un enlace de **50 €** y el
cliente pagaba 70 € por algo que valía 50. Y el webhook remataba poniendo
`paidAmount = payment.amount`, así que esos 20 € reales desaparecían del
registro: el dinero en el banco y en los libros no. Ahora **se suma** lo que
cobró el banco, que lo dice `Ds_Amount` dentro de los parámetros firmados; sumar
es seguro porque el webhook sale antes si el pago ya está `paid`.

⚠️ **Un COBRO aceptado es `0000`–`0099`, y el webhook comprobaba
`/^0[0-9][0-9][0-9]$/`** — que llega hasta `0999`, o sea el rango de una
**devolución** aceptada. El comentario decía «0000-0099» y el código decía otra
cosa. Con la regla ancha, el aviso de una devolución aceptada entraba por la rama
de aprobado y dejaba el pago en `paid` con 0 pendiente: la devolución se deshacía
sola en los libros con el dinero ya fuera del banco. Se comprueba además
`Ds_TransactionType`, que viaja firmado.

⚠️ **En `Ds_Merchant_Parameters` no va NINGÚN dato personal.** Ese bloque se
serializa en base64 y se le entrega **al navegador** para que lo publique, así
que lo lee cualquiera que tenga el enlace con un `atob()`. Llevaba
`Ds_Merchant_Titular` con el nombre completo del arrendatario, de modo que un
`/pay/:id` reenviado revelaba a nombre de quién está la reserva — contradiciendo
lo que `getPaymentCheckout` se cuida de cumplir por el otro lado. La firma tapa
la manipulación, no la lectura.

⚠️ **Un cobro que ya entró no se cancela.** El resumen de la reserva descarta lo
cancelado (`p.status !== 'cancelled'`), así que cancelar un pago cobrado borraba
de los libros dinero que estaba en el banco. Lo que corresponde es devolverlo, o
—si el resto no se va a cobrar— **corregir el importe** a lo que entró, que
cierra la fila sin borrar nada.

### La ficha de la reserva enseña el dinero en UNA tarjeta

Eran **tres**, y ese era el problema entero: «Pendiente», «Precio total» y
«Resumen de pagos» contaban lo mismo desde tres fuentes distintas —la copia
desnormalizada de la reserva, el `pricingSnapshot` y las filas vivas—, así que
podían discrepar sin que nada fallara. Ninguna contestaba la pregunta del
mostrador —cuánto tiene que darme el cliente— y «Precio total» **no era el
total**: no llevaba fianza, ni entrega a domicilio, ni cargos de la devolución.
Lo dijo Dorel el 24 de septiembre de 2026 mirando la pantalla.

La regla que sustituye a las tres, y de la que cuelga todo lo demás: **toda cifra
de la cabecera es la suma de unas filas que están a la vista debajo.** Si no
cuadra, se ve dónde.

- Arriba, **Pendiente de cobro** en grande —la pregunta del mostrador—, y debajo
  **Ya entregado** y **Total de la reserva**, que suman a ella.
- Las filas se agrupan en cuatro bloques con su subtotal: alquiler, entrega y
  recogida, cargos extra y fianza. El agrupador es
  [payment-groups.util.ts](src/app/shared/utils/payment-groups.util.ts).
- El desglose del precio ya no es una tarjeta: va **plegado** dentro del bloque
  del alquiler, que es lo que explica.

⚠️ **El agrupador NO es una lista blanca, y eso está probado.** `collectedTotalsOf()`
enumera lo que **sí** es ingreso, así que un `PaymentType` nuevo que nadie añada
deja de contar **en silencio**; aquí un tipo sin clasificar cae en «otros» y **se
ve en la pantalla**. El test recorre `PAYMENT_TYPE_LABELS`, que el compilador
obliga a tener completo.

⚠️ **Una devolución y una retención de fianza se ENSEÑAN en su bloque pero no
suman al subtotal.** Llevan importe y van en dirección contraria: sumadas, una
fianza de 150 € cobrada y devuelta diría 300 €. Es el mismo error que Informes ya
tuvo que corregir contando una fianza dos veces.

⚠️ **Lo cancelado también se enseña y tampoco suma**, con la misma regla que
`calculateReservationPaymentSummary()`. Si las dos no coincidieran, el subtotal
del bloque no cuadraría con la cabecera — y entonces volveríamos a tener dos
cifras que se contradicen, que es lo que esto venía a quitar.

⚠️ **El importe pendiente de una fila se CALCULA, no se lee de
`payment.pendingAmount`.** El subtotal lo deriva con `calculatePendingAmount()`,
así que leer un campo guardado abre la puerta a que la fila diga «faltan 30 €» y
su bloque sume 10.

⚠️ **Y donde la fila ponía un MENOS, ahora pone palabras.** «50,00 €» arriba y
«-30,00 €» debajo, sin nada que dijera qué era, fue literalmente la primera
pregunta de Dorel al abrir la ficha: se lee como un descuento, como una
devolución o como un error. Ahora dice «50,00 € cobrados · faltan 30,00 €», que
ocupa lo mismo.

⚠️ **El reparto con el dueño del coche se queda FUERA**, en su propia tarjeta
debajo. Es otra cosa —lo que Velto le debe a un tercero, no lo que el cliente
entrega— y fundirlo dentro daría un cuarto significado de «total» en la misma
pantalla.

⚠️ **Y el tipo de cobro solo se imprime si añade algo al concepto.** La
aplicación siembra el concepto con el mismo texto que el rótulo del tipo, así que
salía «Fianza / Fianza», «Entrega a domicilio / Entrega a domicilio»… en casi
todas las filas. Es el mismo defecto que ya tuvo el recibo en PDF y se arregla
igual: comparando **el texto ya traducido**, no el campo.

### La fianza no se podía devolver, y la comprobación escrita para protegerla era la causa

⚠️ **`depositAvailable()` contestaba `0` SIEMPRE**, en los dos entornos y desde
que se escribió. La fianza cobrada se llama `depositPaid` en
`ReservationPaymentSummary` y `depositCollected` en `CollectedTotals`, y **los
dos llamadores reales pasan el segundo** —`depositAvailable(collectedTotalsOf(pagos))`—.
Como los tres campos de la firma eran **opcionales**, aquello compilaba,
`summary.depositPaid` salía `undefined`, caía a `0` por el `|| 0`, y
`depositMovementProblem()` rechazaba cualquier devolución con «el importe supera
la fianza disponible». La pantalla remataba proponiendo `0` en el campo.

Encontrado el 24 de septiembre de 2026. La firma es ahora una **unión con los dos
nombres reales y todos los campos obligatorios**, así que pasar un objeto que no
traiga la fianza cobrada es un **error de compilación**. Un `?` ahí no era
comodidad: era apagar al único que podía cazar esto.

⚠️ **Y `retainDeposit()` no tenía tope ninguno.** `depositAvailable()` se
documenta como «el techo de las dos operaciones a la vez», pero solo lo
preguntaba `refundDeposit`: se podía retener más fianza de la que el cliente
depositó. Añadido el mismo día. Probado de punta a punta contra desarrollo:
150 disponibles → retener 60 → quedan 90 → devolver 90 → quedan 0, y los dos
movimientos de más rechazados.

La regla general, que es la que hay que llevarse: **un parámetro con todos los
campos opcionales no valida nada.** TypeScript solo comprueba el exceso de
propiedades en objetos literales, así que un renombrado o un cambio de forma pasa
sin ruido y lo que falla es el comportamiento, no la compilación.

### `payment-edit.util.ts`: qué cobro se puede corregir

Un importe se teclea mal, y hasta el 15 de septiembre de 2026 la única salida era
cancelar la fila y crear otra, dejando dos apuntes donde había uno.

⚠️ **Corregir no es cobrar ni devolver:** cambia lo que se pide y **no toca
`paidAmount`**. Con 20 € cobrados de 50 corregidos a 35, el pago queda `partial`
con 15 € pendientes. Por eso no puede quedar por debajo de lo ya cobrado — eso
sería un pendiente negativo, y si hay que devolver dinero, eso es una devolución.

⚠️ **La señal, el resto y la fianza NO se corrigen desde el pago.** Son un
reparto del precio del alquiler: bajar la señal en la fila dejaría la reserva
pidiendo 50 € y el cobro 30, sin que nada las volviera a cuadrar. Eso se toca en
la edición de la reserva, que mueve las dos a la vez. La pantalla lo dice y
ofrece el salto.

⚠️ **UN PEDIDO NUEVO POR CADA FORMULARIO ENTREGADO, y aquí ponía lo contrario.**

Decía que el pedido «NO se regenera en cada llamada» y que lo decidía
`resolveOrder()` mirando si había llegado un aviso del banco. Esa función **ya
no existe**, y el centinela era falso: Redsys consume el pedido en cuanto acepta
el formulario de `realizarPago`, pero hay desenlaces que lo consumen y **no
notifican nunca** —un fallo de autenticación 3-D Secure no llega a autorización;
lo mismo si el cliente abandona la pasarela o caduca la sesión—. En esos casos
`responseCode` se quedaba vacío, se volvía a firmar el **mismo** pedido y la
pasarela lo rechazaba con **SIS0051**. Cada reintento, siempre.

⚠️ **Y no salía en ningún log**, que es lo que lo hizo durar: el rechazo lo da la
pasarela **antes** de crear la operación, así que no hay aviso al webhook ni
línea nuestra. Todo el síntoma vive en la pantalla del banco. Lo contó Dorel el
16 de diciembre de 2026 —«al volver a intentarlo sale en redsys como referencia
duplicada»— y el repositorio ya tenía la prueba escrita sin que nadie juntara las
dos piezas: `docs/tpv-bbva.md` § 3 bis mide, del 9 de noviembre, que un fallo de
3DS no notifica nada.

Las reglas, y las cuatro hacen falta:

- **El pedido se acuña en cada entrega de formulario** (`newOrder()`), dentro de
  una transacción y **fuera** de ella el propio `newOrder()` — Firestore reintenta
  una transacción que choca, y acuñarlo dentro quemaría un pedido por reintento.
- **Lo que sostiene F-32 es `redsys.issuedOrders`**, no conservar el pedido:
  guarda todos los emitidos y el webhook busca ahí con `array-contains` cuando el
  vigente no cuadra. Así una carrera entre pantallas no cuesta un cobro.
- ⚠️ **`redsys.order` es lo que se OFRECE y `redsys.chargedOrder` lo que el banco
  AUTORIZÓ**, y son campos distintos desde esto. Las devoluciones leen el
  segundo: devolver contra un pedido que el banco no autorizó no devuelve nada, y
  el rechazo se lee como un problema del certificado. El respaldo al primero es
  aditivo —las filas ya cobradas no se migran y para ellas coinciden.
- Un aviso sin pago al que aplicarse **se guarda** en `redsysOrphanNotifications/{pedido}`,
  no se descarta. Puede ser dinero cobrado de verdad, y sin rastro no hay forma de saberlo
  después.

⚠️ **El formulario se pide al PULSAR, no al cargar la pantalla.** Es la otra
mitad: con la emisión en la carga, cada apertura de `/pay/:id` y cada pulsación
de «Ya he pagado, actualizar» —el botón que el cliente más usa— quemaba un
pedido. Y el parámetro `emitirFormulario` **por defecto emite**, a propósito: un
bundle ya cargado en el móvil de quien abrió el enlace ayer llama sin la bandera
y tiene que seguir recibiendo su formulario, o se encontraría un botón muerto con
la tarjeta en la mano.

⚠️ **Y un SEGUNDO cobro aprobado sobre una fila ya saldada ya no se traga.**
Salía por un `return` mudo: dinero en la tarjeta del cliente y nada en la
aplicación que lo contara — el mismo agujero que `redsysOrphanNotifications` tapa
por la otra puerta. **No se puede prevenir** (un pedido entregado no se retira de
Redsys), así que se registra con `motivo: 'cobro-duplicado'` y se avisa por
Telegram con enlace a la ficha. **No se contabiliza**: sumarlo dejaría
`paidAmount > amount` en una fila cuya devolución solo sabe apuntar a un pedido.

Una denegación de un pedido superado se anota pero **no** marca el pago como fallido —el
cliente pudo ser rechazado con una tarjeta y estar pagando con otra—. Aprobado sí se
aplica siempre.

⚠️ **Y pedir un enlace ya no puede DESPAGAR un cobro.** El ternario que escribía
`status: 'pending'` desde cualquier estado que no lo fuera ya incluía `paid` y
`partial`; hoy lo decide `estadoAlEmitirFormulario()`, que solo asciende desde
`failed` — una fila que el cliente todavía puede pagar no debe leerse como muerta
en la lista de Pagos.

### Un cobro suelto se ASIGNA a su reserva, y el concepto es lo que hace que cuente

⚠️ **El mismo dinero se podía contar dos veces, y pasó en producción.** Medido el
16 de diciembre de 2026 en la reserva `JtUe6Uy13SX2Q2lop0eX`: 600 € cobrados de
verdad por Redsys como **cobro libre** (autorización `944976`) que se quedaron
sueltos, y la fila sembrada «Resto alquiler» marcada pagada **a mano** dos horas
después. Los libros decían **1.200 €** con **600 €** reales.

`payment-assign.util.ts` es la autoridad sobre qué cobro se puede atar a qué
reserva. Es el hermano general de `signal-adoption.util.ts` —aquél adopta la
señal de una pre-reserva **solo**, porque la solicitud guarda su
`signalPaymentId`; aquí no hay ningún vínculo y lo pone una persona—.

- ⚠️ **Asignar NO es solo escribir `reservationId`: es elegir el CONCEPTO.**
  `calculateReservationPaymentSummary()` suma por `type`, así que un cobro atado
  a la reserva con `type: 'free_payment'` sale en «otros» sin tocar
  `remainingPaid`, y la reserva **no se puede cerrar nunca**. Es el mismo fallo
  que D-5 con `rental_payment`.
- ⚠️ **`rental_payment` NO está entre los asignables**, y no es un olvido: ése
  significa «cóbralo todo de una vez» y se reparte entre dos filas. Aquí se mueve
  un **documento**, y un documento solo puede ser una fila.
- ⚠️ **La fila sembrada VACÍA se absorbe; la que ya tiene dinero, NO.** La
  tarjeta de dinero de la reserva suma los `amount` de las filas, así que dos
  filas de señal harían que dijera que exige el doble. Pero si la fila del
  concepto ya tiene dinero dentro, eso no estorba: **es el duplicado**, y ahí se
  para y se dice, porque cancelarla haría desaparecer de los libros un cobro que
  puede ser real.
- ⚠️ **Ningún permiso nuevo.** Asignar no mueve un céntimo: dice a qué alquiler
  pertenece un cobro que ya existe. `editPricing` dejaría al empleado del
  mostrador sin poder cuadrar un cobro.

#### Y «este cobro no fue dinero», que es lo único que SACA dinero de los libros

⚠️ **El caso de arriba no tenía ninguna salida en la aplicación.** Las tres
puertas estaban cerradas a la vez para esa fila: `canCancel()` exige 0 cobrado,
`canEditAmount()` rechaza lo `paid` **y** los conceptos gobernados por la
reserva, y devolver no vale porque por esa fila nunca pasó ningún cargo.

`canUndoCollection()` lo abre, y con sus frenos: **motivo obligatorio** (mín. 3
caracteres, como las excepciones del workflow), confirmación en rojo, autor y
fecha en las notas de la reserva, y el mismo permiso que cancelar
(`cancelReservations`), comprobado **también en el servicio**.

- ⚠️ **La fila vuelve a PENDIENTE, no se cancela.** El concepto sigue exigido —el
  alquiler vale lo que vale—; lo que deja de ser cierto es que se cobrara.
  Cancelándola, la reserva dejaría de pedir ese dinero y se podría cerrar sin
  cobrarlo.
- ⚠️ **Se NIEGA si el banco autorizó el cargo.** Un `authorizationCode` es prueba
  positiva de que el dinero se movió; ahí lo que corresponde es **devolver**, que
  deja rastro de las dos cosas. Un cobro en efectivo no tiene esa prueba y sí se
  puede desapuntar: lo único que sabe la aplicación es lo que alguien tecleó.
- ⚠️ **Y `paidAt` se borra con `deleteField()`, FUERA del mapa que se limpia.**
  Con `paidAt: null` el limpiador quita la clave y el `updateDoc` **deja intacta**
  la fecha: un cobro con 0 € cobrados y su fecha de cobro puesta.

### Datos de empresa

`functions/src/company-config.ts` es la única fuente. La razón social se guarda **en
mayúsculas** (`VELTO MOBILITY, S.L.`) en vez de pasarla a mayúsculas al pintar: así ninguna
plantilla se puede olvidar.

#### Marca o razón social: `brandName` por defecto

Hay **dos nombres**, y confundirlos se ve enseguida en lo que recibe el cliente:

| | Valor | Dónde |
|---|---|---|
| `brandName` | `VELTO MOBILITY` | Todo lo que le habla al cliente |
| `legalName` | `VELTO MOBILITY, S.L.` | **Solo junto al NIF** |

La regla, en una línea: **la razón social solo aparece donde la empresa comparece como
persona jurídica, es decir acompañada del NIF.** En el contrato son exactamente tres
sitios —bloque «Datos del arrendador», casilla de firma del arrendador y pie legal de cada
página— y en los tres el NIF va al lado. Todo lo demás —asunto del email, cuerpo, cabecera
de cualquier documento, metadatos del PDF, pantalla pública de firma— lleva la marca.

#### Y **dos direcciones**, por la misma razón

| | Valor | Dónde |
|---|---|---|
| `officeAddress` | `C/ María Zambrano, 4` | La **cabecera** de todos los documentos |
| `address` | `C/ Vereda del Melero, 3` | **Solo junto al NIF**, los mismos tres sitios que `legalName` |

`address` es el **domicilio social**, el del Registro Mercantil: junto al NIF y a la hoja
registral es un dato obligatorio de la S.L., y ahí no se puede sustituir. `officeAddress`
es **la oficina**, donde el cliente encuentra a alguien — y por eso va arriba, al lado del
teléfono y el correo, que siguen esa misma lógica. La cabecera llevaba la fiscal y mandaba
al cliente a una dirección donde no está la oficina (7 de septiembre de 2026).

⚠️ **`officeAddress` cae a `address` si no está configurada.** No es un parche de
compatibilidad: es que para una empresa cuya oficina es su domicilio social las dos son la
misma, y declarar dos veces lo mismo solo sirve para que un día diverjan.

El criterio es de Dorel y es de negocio, no de estilo: un cliente no sabe qué es una S.L.
ni tiene por qué saberlo, y meterlo en un «Gracias por confiar en…» suena a notaría.

⚠️ **`legalName` acaba en punto.** Cualquier plantilla que lo ponga al final de una frase
produce «Gracias por confiar en VELTO MOBILITY, S.L..». Ya pasó.

⚠️ `getContractForSigning` leía `VELTO_COMPANY_NAME` —la razón social— para la cabecera de
la pantalla de firma, y **coincidía de puro azar**: ese valor no está puesto en ningún
entorno, así que caía al literal `'VELTO MOBILITY'` escrito al lado. El día que alguien
configurase el secret, al cliente le habría salido la S.L. en la pantalla donde firma.

⚠️ **Los valores por defecto solo se aplican si el secret correspondiente NO está puesto.**
Si `VELTO_COMPANY_NAME` sigue valiendo «Velto Rent» en producción, el PDF seguirá diciendo
«Velto Rent» por mucho que el código diga otra cosa. Al cambiar datos de empresa hay que
revisar los secrets, no solo el código.

Y al revés, que es el caso de hoy: ningún `VELTO_COMPANY_*` está puesto en ningún entorno
—**ni declarado en las functions que los leen**, así que no llegarían aunque lo estuvieran—
y los documentos salen con los valores del código. Ver la tabla en «Secrets».

⚠️ **`brand.config.ts` no sirve para datos que cambien de entorno.** Se compila
dentro del bundle y la app se construye **igual** para desarrollo y producción,
así que su `email` y su `website` son los mismos en los dos. El pie de la
pantalla pública de firma llevaba `reservas@veltorent.com` escrito a mano y el
cliente de producción veía el correo de desarrollo justo debajo del botón de
firmar (F-33). Lo que distingue entorno vive en `functions/.env.<proyecto>`, y
si una pantalla lo necesita, **se lo sirve la function** — como hace ahora
`getContractForSigning` con `companyEmail`.

### Configuración por entorno: `functions/.env.<proyecto>`

Lo que **no es un secreto** pero cambia entre entornos vive en un fichero por
proyecto, que Firebase carga y sube al desplegar:

```
functions/.env.velto-store              → desarrollo
functions/.env.rentalcar-veltomobility  → producción
```

La ventaja sobre Secret Manager es la que costó descubrir: **estas variables no
hay que declararlas en ninguna function**. Llegan a `process.env` sin más, que es
justo lo que los `VELTO_COMPANY_*` nunca hicieron estando puestos como secrets.

⚠️ **`VELTO_INVOICING_ENABLED` dice si el entorno EMITE facturas**, y no es lo
mismo que `VELTO_VERIFACTU_ENABLED`, que dice si los registros se **remiten** a
la AEAT. Hoy, y esta combinación es la que importa:

| | Emite (`INVOICING`) | Remite (`VERIFACTU`) | Cobra la señal desde la web (`WEB_SIGNAL_PAYMENT`) |
|---|---|---|---|
| desarrollo | `true` | `true`, contra **preproducción** | `true` |
| producción | **`true`** desde el 17 sep 2026 | **`false`**, y ver abajo | **`true`** desde el 9 nov 2026 |

⚠️ **La última columna estuvo en `false` y cambió el 9 de noviembre de 2026**, el
mismo día que se concedió el TPV a nombre de VELTO. Las tres banderas van ya por
caminos distintos, que es exactamente para lo que cada una es suya: hoy
producción **emite** facturas, **no remite** a la AEAT y **sí cobra** la señal
desde la web.

⚠️ **VERIFACTU ESTÁ APARCADO HASTA 2027 Y NO HAY QUE RECORDARLO.** Decisión de
Dorel del **1 de diciembre de 2026**, con sus palabras: *«verifactu queda
aparcado hasta el año que viene. no me lo recuerdes más y protege para que no se
suban las funciones por error»*. O sea que **no se saca el tema, no se propone
desplegarlo y no se cuentan semanas** hasta que él lo reabra.

Lo que había detrás sigue siendo cierto y por eso se conserva: Hacienda anunció
el 5 de octubre de 2026 que llevaría VeriFactu a **octubre de 2028**, pero **no
está publicado** —lo que está en el BOE sigue siendo el RD-ley 15/2025, que deja
a las sociedades en el 1 de enero de 2027, y VELTO tributa por Sociedades—. Lo
único que mueve la fecha es un real decreto publicado, no un anuncio ni una nota
de la AEAT. El detalle, en
[docs/verifactu-alta.md](docs/verifactu-alta.md) § 0 bis.

⚠️ **Y la protección ya no es acordarse**: las cinco functions de la AEAT no
existen en el manifiesto de producción, y `deploy:prod:functions` exige nombres.
Ver «En producción, nunca `--only functions` a secas» más abajo.

⚠️ **Y aplazarlo no encoge el problema, lo agranda.** La fila de
`verifactuSubmissions` nace en la **misma transacción** que cada factura, sin
mirar la bandera, y el barrido busca `pendienteEnvio == true` **sin filtro de
fecha**. O sea que producción lleva acumulando registros pendientes desde el 17
de septiembre y seguirá: el día que se encienda la remisión, el barrido
intentará mandarlos **todos**. Es el paso 3 bis del guion, y cada mes de
aplazamiento le añade un mes de facturas.

⚠️ **La tercera es del 19 de octubre de 2026 y nació con su propia bandera, no
colgada de ninguna de las otras dos** — que es justo la lección del párrafo de
abajo. Y se compara contra la cadena `'true'`: un `=false` es una cadena **no
vacía**, así que un `!!process.env.X` lo daría por encendido. Esa clase de
descuido aquí enciende cobros con tarjeta en el entorno con dinero real.

⚠️ **Que las dos banderas dejaran de ir juntas rompió una pantalla el mismo
día.** Ajustes decidía si consultar la remisión mirando `invoicingEnabled`, y
funcionaba **de casualidad** mientras las dos estuvieron apagadas a la vez: al
encender solo la primera, llamó a `getVerifactuStatus` —que en producción no
está desplegada— y soltó «No se pudo consultar el estado de la remisión» justo
después de emitir la declaración responsable. Por eso `getComplianceStatus`
sirve **las dos**, `invoicingEnabled` y `verifactuEnabled`. Si aparece una
tercera bandera de este tipo, la regla es la misma: **cada pregunta se contesta
con su propia bandera**, aunque hoy coincidan.

Existe porque «producción todavía no factura» era un hecho real que no estaba
escrito en ninguna parte: la pantalla ofrecía «Emitir declaración» y el módulo de
Facturas entero con las functions que los sirven **sin desplegar**, o sea botones
que no hacen nada. Y no se puede deducir de que falte la function: un callable
ausente devuelve un error, y un error significa «algo va mal», no «esto aún no
toca» — son dos cosas distintas y la pantalla tiene que distinguirlas.

Con `false`, Ajustes no ofrece emitir la declaración responsable ni consulta el
estado de la remisión, y lo explica en vez de dar un error. `issueComplianceDeclaration`
lo comprueba **también en el backend**, porque una declaración emitida no se
puede borrar y una emitida por error se queda para siempre.

Llevan `VELTO_COMPANY_EMAIL` y `VELTO_PUBLIC_BASE_URL`, **distintos a propósito**:

| | Correo | Backoffice (`PUBLIC_BASE_URL`) | Escaparate (`WEB_BASE_URL`) |
|---|---|---|---|
| desarrollo | `reservas@veltorent.com` | `https://store.veltorent.com` | `https://dev.veltorent.com` |
| producción | `reservas@veltomobility.com` | `https://rentalcar.veltomobility.com` | `https://veltomobility.com` |

⚠️ **Son DOS dominios distintos del mismo proyecto y confundirlos manda al
cliente al sitio que no es.** `VELTO_PUBLIC_BASE_URL` es el **backoffice** —de
donde cuelgan `/pay/:id`, `/sign-contract/:token` y los `/d/…`— y
`VELTO_WEB_BASE_URL` es el **escaparate**, donde vive la política de
devoluciones que enlaza la pantalla de pago y la página de pagar la señal. Los
lee `public-url.ts`, que desde el 19 de octubre de 2026 es el único sitio que
los toca.

⚠️ **Y el escaparate de desarrollo era el `.web.app` hasta el 20 de octubre de
2026**, que es un resto de cuando `dev.veltorent.com` no existía —medido
NXDOMAIN el 25 de septiembre, responde desde el 5 de octubre—. Lo vio Dorel en
el pie de la pantalla de pago. El motivo de cambiarlo no es estético: en
producción ese enlace va al dominio propio **con Cloudflare delante**, y
probando contra el `.web.app` no se prueba ese camino, que es justo donde
aparecen los fallos de certificado, de redirección y de caché.

⚠️ **Esto NO contradice «mira el `.web.app` para saber si un despliegue ha
salido».** Son dos preguntas distintas: aquella es «qué hay publicado» y hay que
saltarse la caché a propósito; ésta es un enlace que lee una persona, y tiene
que ser el dominio de la casa.

`VELTO_PUBLIC_BASE_URL` gobierna **las dos URL que recibe el cliente**: el enlace
de firma del contrato y los enlaces cortos `/d/…` de presupuestos y
justificantes. Sin ella, los cortos caen al dominio `.web.app` del proyecto y el
enlace de firma sale relativo para que lo complete el frontend — funcionan, pero
lo que el cliente ve por WhatsApp no es el dominio de la empresa.

⚠️ **Hay un secret `VELTO_PUBLIC_BASE_URL` en Secret Manager, en desarrollo, que
no sirve para nada.** `signingLink` y `documentLink` lo leen de `process.env`
sin declararlo, así que nunca llegó al runtime: el enlace de firma llevaba meses
saliendo relativo con el secret puesto. Manda el `.env`. El secret puede
borrarse.

⚠️ **Ese correo hace dos cosas a la vez**: es el remitente de los emails de
Resend **y** el correo impreso en el contrato y en los documentos. Cambiarlo
cambia ambas.

⚠️ **Resend solo acepta remitentes de un dominio verificado.** Si
`veltomobility.com` no está verificado en la cuenta de Resend, el envío del
contrato en producción falla con un 403 — y el 403 no dice «dominio sin
verificar», dice «Error al enviar el email (403)».

Los dos dominios **están verificados** y el envío funciona en los dos entornos:
el contrato firmado llegó a su destinatario desde producción el 5 de septiembre
de 2026.

⚠️ **Estos ficheros están en el repositorio: aquí no van credenciales.** Nada que
no puedas enseñar. Las claves siguen en Secret Manager, declaradas con
`defineSecret`.

Verificado el 29 de agosto de 2026 poniendo un valor distinguible en desarrollo:
salió impreso en el PDF, se comprobó, y se devolvió el valor bueno.

⚠️ **El `.env` forma parte del hash de despliegue.** Cambiarlo actualiza las once
functions aunque no se haya tocado una línea de código; y a la inversa, un
`Skipped (No changes detected)` en las once significa que el fichero que tienes
delante es el que está desplegado.

⚠️ **Ese truco solo funciona con `--only functions` a secas.** Nombrando
functions —`--only functions:a,functions:b`— el CLI **no salta ninguna**: las
actualiza todas, porque nombrarlas es pedirlo explícitamente. Así que en
producción, donde nombrarlas es obligatorio, no hay forma de usar el
`Skipped` como comprobación; lo que vale es que cada una diga
`Successful update operation` y que `firebase functions:list --project prod`
siga dando **35** (medido el 7 de noviembre de 2026 al desplegar las dos del
recordatorio de devolución; ponía 33, del 2 de noviembre, y antes 32, del 8 de
octubre, que se quedó corta al subir `createSignalPayment` el 20).

⚠️ **Y contar a ojo esa lista no sirve.** La imprime con caracteres de tabla y
**códigos de color ANSI**, así que un `grep -c` sobre ella cuenta separadores o
no cuenta nada, según el patrón. **Lo que vale es `--json`**, que evita los
escapes del todo, y comparar los **nombres** contra los del manifiesto de
descubrimiento: ahí se ve qué falta, no solo cuántas hay — que es la pregunta
buena. Intentarlo con `sed` y `grep` sobre la tabla dio **38** donde hay 32.

⚠️ **Y el hermano de ese error, con los LOGS: `firebase functions:log` no da «lo
último».** Medido el 9 de noviembre de 2026 comprobando si las dos programadas
nuevas habían corrido solas: con `-n 300` devolvió una ventana **más vieja** que
sin bandera —la última línea era del 21 de octubre, y sin `-n`, del 5 de
noviembre—, así que **la última línea no es la última ejecución**. Es el mismo
patrón de siempre: una respuesta creíble y equivocada, que aquí lleva a dar por
muerta una function que está corriendo. Lo que sí contesta es pedir una con pocos
logs, que cabe entera (`--only sendReturnReminders`).

⚠️ **Y el visor de logs del MCP de Firebase lee el proyecto ACTIVO** —hoy
`velto-store`— y **no acepta `--project`**: lo que enseña es desarrollo aunque se
le pidan functions de los dos. Misma trampa que el `firebase use` de arriba.

⚠️ **Un log vacío puede ser el resultado bueno.** `sendReturnReminders` solo
escribe cuando hay devoluciones, así que una tarde sin ninguna deja únicamente el
arranque del contenedor. Lo que delata un fallo es una línea `error`; lo que
delata que la programada **no existe** es que no haya ni arranque a su hora.

### Secrets

Nunca en el frontend. Se configuran con `firebase functions:secrets:set`.

⚠️ **Poner el secret no basta: hay que DECLARARLO en la function que lo usa.**
Un secret que existe en Secret Manager pero no aparece en el `secrets: [...]` de
su callable **no se monta en el runtime**, así que `process.env.EL_SECRET` sale
`undefined` y el código se va por la rama del «no está configurado». Es
silencioso desde fuera: el secret está puesto, el despliegue va bien, y la
función responde que falta configuración.

El patrón correcto son tres piezas, y las tres hacen falta:

```ts
const RESEND_API_KEY = defineSecret('RESEND_API_KEY');       // 1. declarar

export const x = functions.https.onCall(
  { secrets: [RESEND_API_KEY] },                             // 2. montar
  async (request) => {
    const apiKey = RESEND_API_KEY.value();                   // 3. leer DENTRO
```

El paso 3 no es estilo: leer en el módulo (`const K = process.env.K`) se evalúa
antes de que el runtime resuelva los secrets (F-12).

⚠️ **Declarar un secret que no existe rompe el despliegue.** Si se añade a
`secrets: [...]`, tiene que existir **en los dos proyectos** o el deploy del que
falte se cae. Comprobar existencia sin imprimir el valor:

```bash
firebase functions:secrets:access NOMBRE --project prod >/dev/null 2>&1; echo $?   # 0 = existe
```

Inventario real (verificado el 29 de agosto de 2026; `RESEND_API_KEY` en
producción, el 5 de septiembre — antes no estaba y se puso después, así que
**comprueba antes de dar por buena una fila de esta tabla**):

| Variable | dev | prod | Declarada | Qué pasa si falta |
|---|---|---|---|---|
| `RESEND_API_KEY` | sí | sí | sí | `sendSignedContractEmail` no envía |
| `REDSYS_SECRET_KEY` | sí | sí | sí | — |
| `REDSYS_MERCHANT_CODE` / `_TERMINAL` / `_ENVIRONMENT` | sí | **no** | **no** | `createRedsysPaymentLink` dice «Redsys no está configurado» |
| `VELTO_PUBLIC_BASE_URL` | sí | **no** | **no** | enlaces de firma y cortos al dominio por defecto |
| `CONTRACT_LINK_EXPIRY_DAYS` | sí | **no** | **no** | caducidad por defecto (7 días) |
| `VELTO_COMPANY_*` | no | no | **no** | valores por defecto del código; `_EMAIL` se movió a `.env.<proyecto>` |
| `VELTO_SIGNING_CERT` | — | — | sí | el contrato **no se sella**: sale sin firma digital |
| `VELTO_SIGNING_CERT_PASSWORD` | — | — | sí | igual que el anterior |

⚠️ **El certificado de firma sí es material criptográfico.** `VELTO_SIGNING_CERT`
es el `.p12` de la FNMT **en base64** —Secret Manager guarda texto, no binario—
y su contraseña va aparte. Nunca al repositorio ni a un `.env`:

```bash
base64 -w0 certificado.p12 > cert.b64
firebase functions:secrets:set VELTO_SIGNING_CERT --project dev --data-file cert.b64
firebase functions:secrets:set VELTO_SIGNING_CERT_PASSWORD --project dev
rm cert.b64
```

Si no están puestos, `signContract` guarda el PDF **sin sellar** y el documento
**no imprime** la línea «Firmado digitalmente con certificado digital». Es
deliberado: el contrato no puede prometer una firma que no lleva.

`RESEND_FROM_EMAIL` **ya no existe**: el remitente es `companyConfig().email`, el
mismo que va impreso en los documentos. Un correo de empresa no es un secreto, y
tener dos sitios donde vivía la misma dirección solo servía para que divergieran.

Los `VELTO_COMPANY_*` nunca se llegaron a poner en ningún entorno, así que los
PDF salen con los valores por defecto de `company-config.ts`. Hoy son los
correctos; ojo con dar por hecho que un secret manda cuando quizá no está.

## Colecciones de Firestore

```
authorizedUsers  clients  contracts  contractSigningTokens  expenses
payments  reservations  settings  vehicles  inspections  vehicleMaintenance
vehicleBlocks
collaborators  collaboratorSales  collaboratorInvoices  reminders
bookingRequests
invoices  invoiceCounters  billingProfiles  verifactuDeclarations
verifactuSubmissions
```

⚠️ **`verifactuSubmissions` es la única de la facturación que se escribe muchas
veces**, y por eso está separada: la factura es inmutable y el estado de su
envío a la AEAT cambia con cada intento. Solo la escribe el backend —
`firestore.rules` deniega `create`, `update` y `delete` a todo el mundo—, porque
marcar una factura como aceptada a mano diría que está presentada ante la
Agencia cuando no lo está.

⚠️ **En `authorizedUsers` el id del documento ES el email en minúsculas**, y
`data()` **no lo incluye**. Quien lea uno tiene que añadirlo (`{ ...data, email:
snap.id }`) o se queda con un `email` vacío: es lo que hizo que la pantalla de
Ajustes dejara de reconocer al usuario en sesión y le ofreciera quitarse el
acceso a sí mismo (M-41). Mismo despiste que M-29 con `contract.id`.

⚠️ **Las dos bases de datos se vaciaron el 4 de septiembre de 2026**, por decisión de
Dorel, para empezar de cero: todas las colecciones **menos `authorizedUsers`**, en
desarrollo y en producción. Esa se salva siempre y no es un detalle: es donde vive la
autorización de acceso, y borrarla deja a todo el mundo fuera de la aplicación sin forma
de entrar a arreglarlo desde la propia app.

⚠️ **Y desarrollo se volvió a vaciar el 12 de septiembre de 2026**, esta vez
**solo `velto-store`** —producción no se tocó—, para empezar de cero con coches
de colaborador desde el principio. Otra vez todo menos `authorizedUsers`, que
conserva sus dos documentos: `veltorent@gmail.com` (admin) y `dbindea@gmail.com`
(employee, la cuenta con la que se prueban las reglas). Es lo que permitió hacer
`CollaboratorSale.kind` obligatorio: sin apuntes antiguos, no hay nada a lo que
dar compatibilidad.

⚠️ **Y producción se vació el 17 de septiembre de 2026**, por decisión de Dorel y
antes de empezar con datos reales. Tenía siete colecciones con datos —`clients`,
`contracts`, `contractSigningTokens`, `inspections`, `payments`, `reservations` y
`vehicles`— y quedó **solo `authorizedUsers`**, con su único documento
(`veltorent@gmail.com`, admin). Nunca llegó a haber `invoices` allí, que es lo
que hacía este borrado posible: una factura emitida no se borra ni se edita, así
que después del 1 de enero **esto ya no se podrá hacer**.

⚠️ **Y desarrollo se vació otra vez el 21 de septiembre de 2026**, con
producción ya en real y el frontend nuevo desplegado. Se borró todo menos
`authorizedUsers` —46 documentos y 8 ficheros de Storage, entre ellos un contrato
firmado y una firma manuscrita—, y con los ficheros **antes** que los documentos.

⚠️ **Quedaron 4 documentos en `contracts`, y no es un descuido:**
`firestore.rules` deniega `delete` en esa colección **a todo el mundo, incluido
el administrador**, así que no se pueden borrar con la sesión de la aplicación
por mucho que sea admin. Sus PDF y su firma sí se borraron. Para quitarlos hace
falta la consola de Firebase o el Admin SDK. Lo mismo vale para
`contractSigningTokens`, que ni siquiera se deja **listar** desde cliente.

⚠️ **Y para borrar Storage desde una sesión normal hay que ir por prefijo.**
Listar la **raíz** del bucket da 403 —el `match` final lo deniega todo— y
`vehicles/` también: la regla es `/vehicles/{vehicleId}/{allPaths=**}`, así que
el prefijo tiene que llegar hasta el id (`vehicles/<id>/`). Los ids se sacan de
Firestore **antes** de borrar los documentos, o se pierde el rastro de qué
ficheros había que borrar.

⚠️ **Esta vez sí se vació también Storage**, que es la mitad que se olvidó en los
borrados anteriores: siete ficheros —el contrato original y el firmado, la firma
manuscrita, un parte de inspección, un presupuesto y las dos fotos de un
vehículo—, versiones incluidas. Firestore y Storage son dos servicios distintos y
el CLI de Firebase no borra el segundo; se hizo con
`gcloud storage rm --recursive`, que sí se lleva las generaciones del versionado.
Dejar los ficheros habría sido dejar el DNI, el carné y la firma de una persona
con su token de descarga vivo y sin ninguna ficha que los nombrara.

Así que hoy están **todas vacías**, y las colecciones de arriba son las que el código
crea, no las que existen ahora mismo. `expenses` estuvo declarada en `firestore.rules`
desde el principio sin que nada la usara; desde el 4 de septiembre de 2026 la escribe el
módulo de Gastos.

⚠️ **Vaciar Firestore no vacía Storage.** Los PDF, las firmas y las fotos siguen ahí,
huérfanos y con su token de descarga vivo. Se limpian aparte, desde la consola de Firebase
o con el admin SDK; el CLI no tiene comando para ello.

## Índices de Firestore

`firestore.indexes.json` declara un índice compuesto por cada consulta que combina
`where('x','==')` con un `orderBy` de otro campo:

- `reservations`: `clientId + pickupDateTime desc` · `vehicleId + pickupDateTime desc`
- `payments`: `reservationId + createdAt asc` · `clientId + createdAt desc` · `vehicleId + createdAt desc`
- `inspections`: `reservationId + createdAt asc`
- `vehicleMaintenance`: `status + nextDueDate asc`
- `expenses`: `scope + date desc` · `vehicleId + date desc` · `reservationId + date desc`

⚠️ **Un `orderBy` deja fuera a quien no tenga ese campo.** Firestore excluye del
resultado los documentos que no lo llevan, sin avisar. `getMaintenanceByVehicle` ordenaba
por `nextDueDate` y **una reparación ya hecha sin próxima revisión programada
desaparecía de la ficha del coche** aunque estuviera guardada (M-40, 4 de septiembre de
2026). Cuando el campo por el que se ordena es opcional, se ordena en memoria.

Sin ellos la consulta **falla en tiempo de ejecución** la primera vez que se usa. Desplegar
con `firebase deploy --only firestore:indexes`.

⚠️ **El campo se declara con `order`, no con `arrayConfig`.** El fichero llevaba
`"arrayConfig": "CONTAINS"` en `clientId`, `vehicleId` y `status`, que es el índice de
`array-contains` — otra consulta distinta. Es decir: los índices declarados no servían a
ninguna de las consultas de la app, y las que funcionaban en producción lo hacían gracias a
índices creados a mano desde el enlace del error en consola, que no estaban en el repo.
Corregido el 28 de agosto de 2026, junto con el índice que faltaba de `inspections`.

## Estilo de código

- Standalone components, `skipTests: true` en los schematics
- Prettier: comillas simples, ancho 100, parser `angular` para HTML (config en `package.json`)
- SCSS; variables CSS para tema (`--bg-card`, `--text-primary`, `--border-color`, `--text-muted`)
- Servicios Firestore por feature en `features/<x>/services/`

### Controles nativos (`select`, fechas)

⚠️ **El calendario de un `input[type=date]` lo pinta el sistema operativo, no el CSS.**
Ninguna regla lo alcanza; el único mecanismo es **`color-scheme`**, declarado en `:root`
(claro) y `.dark` (oscuro) en `styles.scss`.

**Y por eso, desde el 22 de septiembre de 2026, en escritorio hay uno nuestro.** Dorel lo
pidió viendo que «los calendarios y las horas vienen en bruto»: no había forma de vestir
el del navegador, así que se pone otro delante.
[`DatePickerDirective`](src/app/shared/directives/date-picker.directive.ts) +
[`DatePickerPanelComponent`](src/app/shared/components/date-picker/date-picker-panel.component.ts),
con la aritmética aparte y con tests en `date-picker.util.ts`.

Cuatro decisiones, y las cuatro importan:

- ⚠️ **En móvil mandaba el nativo hasta el 24 de septiembre de 2026, y ya no. Es una
  REVERSIÓN y por eso está escrita.** El argumento de entonces sigue siendo bueno —la hoja
  a pantalla completa de iOS y Android está pensada para el pulgar y esta aplicación se usa
  en la calle— y lo tumbó un hecho que nadie había mirado: **el diálogo de fecha de Android
  no tiene forma de vaciar.** Solo trae «Cancelar» y «Aceptar». El de hora sí trae
  «Borrar»; el de fecha, no.
  Se tapó un tiempo con el aspa dentro del campo, y Dorel la quitó de ahí —«con el dedo se
  confunde» con el botón de abrir—. Sin aspa y sin «Borrar» en el diálogo del sistema, una
  fecha puesta por error no se podía quitar en un teléfono. Así que manda el panel propio
  en los dos sitios: es el único que tiene «Borrar», y de paso los dos se comportan igual.
  `prefersNativePicker()` se conserva devolviendo `false` a propósito: es el punto donde
  volver el día que el diálogo de Android aprenda a vaciar.
- ⚠️ **El campo sigue siendo un `input[type=date]` de verdad.** El panel solo escribe en
  él y dispara sus eventos, así que el valor, `min`, `max`, la validación y el teclado no
  cambian. Quitar la directiva de los `imports` devuelve todo a como estaba **sin tocar
  una plantilla**.
- ⚠️ **La directiva se aplica POR TIPO de campo**, sin atributo que recordar. Es la
  lección de `.form-control`, que pasó a global después de olvidarse cuatro veces.
- ⚠️ **Solo abre la zona del icono** (los 34 px de la derecha), que es exactamente lo que
  hace el navegador. Abriéndose con cualquier clic, taparía media pantalla cada vez que
  alguien va a teclear una fecha.
  ⚠️ El 23 de septiembre de 2026 esos 34 px tuvieron vecina —otros 34 para el
  aspa— y **duró un día**: el 24 el aspa salió de estos campos porque con el
  dedo se confunde con el botón de abrir. Hoy la banda del icono vuelve a estar
  sola, y lo que vacía es el botón «Borrar» del panel.
- ⚠️ **Un `input[type=date]` acepta el `min` como `yyyy-MM-dd`; un
  `datetime-local`, NO.** Necesita la hora (`yyyy-MM-ddTHH:mm`) y si no la lleva
  **ignora el atributo entero, sin avisar**. Al unificar el asistente, el `min`
  de la recogida se quedó un rato en el formato viejo y dejaba elegir fechas
  pasadas sin que nada fallara.

⚠️ **Y se cuelga del `<body>`, así que compite con TODO lo que flota.** Su
`z-index` era 200 «por encima de la cabecera pegajosa (50) y del menú (100)» —
cierto, y corto: los modales están en **1000** y el diálogo de confirmación en
**1100**, así que al programar una ITV desde la ficha del coche el calendario
salía **detrás** del modal y no había forma de elegir fecha. Hoy va en **1200**.
La escalera completa está escrita en `date-picker-panel.component.scss`, que es
lo que faltaba tener delante al elegir el número: al añadir una capa que flote,
mírala ahí en vez de inventar un valor mirando solo a la vecina.

Tres trampas que costaron un rato y que volverían a costarlo:

- **Enfocar el campo desplaza la página** si no está entero a la vista, y ese
  desplazamiento llegaba al oyente que cierra el panel: se abría y se cerraba en el mismo
  clic, sin error en consola. Lo arregla `focus({ preventScroll: true })`.
- **Un evento de desplazamiento no burbujea, pero sí baja en la captura.** El oyente que
  cierra va en captura —para enterarse de lo que se desplace en un modal— así que también
  cazaba el de la propia lista de horas al centrarla: el panel se cerraba a sí mismo.
- **`offsetTop` se mide contra el antepasado POSICIONADO**, que es el panel y no la
  columna. Centrar la hora funcionaba en el campo de hora sola y se iba 250 px en el de
  fecha **y** hora, que es el que casi no se mira.

### Fecha y hora van en UN campo, no en dos

⚠️ **Donde se piden las dos cosas, el control es `datetime-local`; donde solo se
pide una fecha, `date`. Y `type=time` ya no existe en la aplicación.**

Lo pidió Dorel el 24 de septiembre de 2026 viendo que la edición de reserva ya
lo hacía así: **una recogida es un instante**, no una fecha y aparte una hora.
Partida en dos controles hay que abrir dos selectores y cuadrarlos a mano, y el
móvil abría además dos diálogos del sistema distintos. El asistente de creación
era el único sitio que quedaba con el par separado —cuatro campos— y ahora son
dos.

⚠️ **Lo que llega a Firestore NO cambió, y se comprobó creando una reserva de
verdad y leyendo el documento.** Sigue siendo el mapa `{ seconds, nanoseconds }`
que escribe `toTimestamp()`, con el instante correcto en hora local y los
minutos incluidos. Lo único que cambió es el estado local del formulario: de
cuatro cadenas a dos. El reparto es el mismo que ya había entre `netPriceInput`
y `netPrice` — lo que se pinta y lo que se guarda son dos cosas.

⚠️ **La conversión vive en `reservation-date.util.ts`**, no copiada en cada
pantalla: `toDateTimeInput()` y `parseDateTimeInput()`. Estaba duplicada dentro
de `reservation-edit.component.ts` y lleva una nota que hay que respetar —**nada
de `toISOString()`**, que pasa a UTC: una recogida a las 00:30 de Madrid saldría
escrita como las 22:30 del día anterior.

⚠️ **Y el guard de «la devolución no puede ir antes» compara las CADENAS.**
`yyyy-MM-ddTHH:mm` ordena igual alfabéticamente que cronológicamente —por eso el
formato es ese—. Antes se comparaban solo las fechas y la hora quedaba fuera:
recoger a las 18:00 y devolver el mismo día a las 12:00 pasaba el guard.

### El aspa que vacía un campo

Es el **tercer** tratamiento global de un control nativo, después del chevron de
los `select` y del calendario: 27 componentes, todos los campos de texto, correo,
teléfono y URL. [`ClearInputDirective`](src/app/shared/directives/clear-input.directive.ts),
con la aritmética aparte y probada en
[`clear-input.util.ts`](src/app/shared/utils/clear-input.util.ts).

La pidió Dorel el 23 de septiembre de 2026 señalando la de Android. Y hacía
falta por algo más que comodidad: **los campos que más se reescriben son los que
traen un valor puesto**, como el lugar de recogida.

⚠️ **Los campos de FECHA Y HORA se quedaron fuera al día siguiente**, y la razón
es de uso con el pulgar: «el aspa al lado de la flecha de despliegue no tiene
mucho sentido porque uno con el dedo se confunde». Dos botones a pocos
milímetros, uno que abre el calendario y otro que destruye lo que hay, es una
trampa. Esos campos se vacían con el botón «Borrar» del panel —que es además el
sitio donde ya se estaba eligiendo la fecha— y por eso el panel propio pasó a
usarse también en el móvil: era el único que lo tiene.

⚠️ **La zona pulsable mide 44 px y el dibujo 18, y no es una incoherencia.**
Estuvo en 34 —el ancho del icono del calendario, copiado sin pensar— y Dorel la
encontró pequeña con el pulgar. Lo que crece para el dedo es **dónde se
acierta**, no el dibujo: una cruz de 44 px pintada gritaría en una fila de
formulario. Y el `padding-right` es otra medida distinta, 2,5 rem, que solo
tiene que apartar el texto — emparejarlo con los 44 px se sale de la escala de
espaciado y el guion lo caza con razón.

⚠️ **No envuelve el campo ni le mete un `<button>` al lado**, y esa decisión
sostiene todo lo demás. Son decenas de campos en rejillas, dentro de `<label>`
que los envuelven, en filas de flex con el `flex: 1` puesto **en el input**:
cualquier elemento nuevo o contenedor intercalado rompe la maquetación de unos
cuantos y no la de los demás, que es la peor forma de romperla. El aspa se
dibuja como **fondo del propio campo**, igual que el chevron y el calendario.

⚠️ **Mientras el aspa convivió con el calendario, los dos iconos iban en UNA
SOLA declaración `background-image`, de dos capas.** Dos reglas con `!important`
no se suman: gana una y la otra desaparece, así que declaradas por separado el
aspa **borraba el calendario**. Ya no hace falta —son campos distintos— pero
queda anotado porque el problema vuelve el día que alguien quiera dos iconos en
un mismo campo.

⚠️ **Cancelar `pointerdown` NO cancela el `click`, y darlo por hecho habría roto
todos los campos de fecha del móvil.** Pointer Events solo suprime los eventos
**de compatibilidad de ratón** —`mousedown` y `mouseup`—; `click`, `auxclick` y
`contextmenu` quedan expresamente fuera. Y eso importa porque en un
`input[type=date]` **el `click` es la activación que abre la hoja del sistema**:
tocar el aspa vaciaba la fecha y acto seguido se abría el calendario pidiendo la
que el operador acababa de quitar. Hace falta cancelar **también** el `click`,
con una bandera puesta en el `pointerdown` — para cuando llega el `click` el
campo ya está vacío, así que volver a preguntar por la zona contesta que no.

⚠️ **Y no se vio en escritorio**, que es donde se probó primero: allí
`picker-custom` esconde el indicador del navegador y el panel propio escucha
`mousedown`, que sí queda suprimido. No había nada que se abriera. La regla
general: **una comprobación con ratón no dice nada del caso táctil** cuando lo
que se está probando es quién abre un control nativo. Es la misma frontera que
ya obligó a poner un media query al `@supports` de los `select`.

⚠️ **Y el día SELECCIONADO se borraba al pasar el ratón.** `.picker-day:hover`
era un `background` a secas —que **sustituye** el relleno en vez de
superponerse— y encima ganaba **por especificidad y no por orden**: con su
`:not(:disabled)` mide (0,4,0) contra los (0,3,0) de `.is-selected`, así que da
igual que lo elegido esté escrito después. El relleno turquesa se cambiaba por
el tinte translúcido y el `color: #fff` sobrevivía: en tema claro, **blanco
sobre #F2F2F2, 1,12:1 — el día elegido desaparecía bajo el cursor**. Lo arregla
un `:not(.is-selected)`, y está comprobado con el ratón encima de verdad y con
su control: reinyectando el selector de antes, el fondo vuelve a
`rgba(0,0,0,0.05)`.

⚠️ **La prueba de que era un despiste está noventa líneas más abajo en el mismo
fichero**: `.picker-hour` lo hace bien —superpone con `background-image` y lo
anula en `.is-selected`— con un comentario que cita esta misma regla. Se aplicó
a la lista de horas y no a la rejilla de días.

⚠️ **El desplazamiento del aspa sigue a QUIÉN pinta el calendario, no al tipo
del campo.** La aplicación solo dibuja el suyo en escritorio; con el dedo manda
el del navegador, que vive **al final de la caja de contenido** — o sea que el
`padding-right` lo empuja hacia dentro en vez de dejarlo donde estaba. Mirando
solo el tipo, los 3,5 rem metían el icono del sistema 56 px hacia dentro y el
aspa acababa a su derecha, con la zona pulsable montada encima. Cada plataforma
los coloca al revés, y es correcto: en escritorio el calendario al borde y el
aspa a su izquierda; en el móvil al revés, porque ahí el sitio del calendario no
lo decidimos nosotros.

⚠️ **En un campo de fecha del móvil, el foco NO vuelve al campo tras vaciar.**
En los demás sí, para que el teclado siga abierto y se pueda escribir otra cosa;
pero en un campo de fecha no hay teclado que mantener y enfocar **abre el
selector** —en Safari basta el foco—, así que cancelar el `click` no bastaría.

⚠️ **`cursor: pointer` va en su propia clase, no en el campo entero.** El
calendario sí lo pone en todo el `input` —allí el campo entero se pulsa—, pero
aquí se teclea: un campo de texto con cursor de mano dice que no se puede
escribir en él. La directiva enciende `--hover` solo sobre la banda, y el
`mousemove` que lo decide corre **fuera de Angular**.

⚠️ **Y hay un efecto que no es de la directiva: un campo que ANTES no se podía
vaciar ahora sí.** Salió en dos sitios. El filtro de fechas de Informes
descartaba el vacío con un `if (!v) return`, así que el campo se quedaba en
blanco —y `[value]`, al ser binding de una vía, **no lo repintaba nunca**—
mientras todos los números seguían saliendo del rango viejo. Y en el
mantenimiento, vaciar no llegaba a Firestore (ver `deleteField()` arriba). Al
añadir el aspa a una pantalla, la pregunta es **qué pasa cuando ese campo queda
vacío**, no si el aspa funciona.

⚠️ **No es un control más:** no entra en el orden de tabulación y no lo anuncia
ningún lector de pantalla. Con teclado ya se vacía un campo seleccionándolo
todo, y una parada de tabulación por campo haría más lento justo a quien navega
con teclado.

⚠️ **El buscador global se queda fuera a propósito**: ya tiene una × que
**cierra la modal**, y dos aspas idénticas a pocos píxeles con significados
distintos son peores que una sola.

⚠️ **Y vaciar en pantalla no es vaciar en Firestore** — ver la nota de
`deleteField()` en «Firestore: `undefined` está prohibido». Es lo que hacía que
la fecha del mantenimiento «no se dejara borrar».

Con los `<select>` **eso dejó de ser cierto el 7 de septiembre de 2026**. Chrome 135+ trae
el *customizable select*: con `appearance: base-select` la lista sale del sistema y entra
en la página como `::picker(select)`, así que las `option` se estilizan como cualquier otro
elemento. Vive dentro de un `@supports` — donde no exista, el desplegable sigue siendo el
del sistema y legible gracias a `color-scheme`.

⚠️ **En móvil el desplegable del sistema es lo que se quiere.** El selector nativo de iOS
y Android —hoja a pantalla completa— es mejor que cualquier lista propia, y esta es una app
de móvil: se mejora el escritorio sin tocar el caso principal. Y el control **cerrado** no
cambia — el `::picker-icon` del navegador se esconde y se mantiene el chevron de siempre.

⚠️ **Y para que eso sea cierto hace falta una MEDIA QUERY: el `@supports` solo no basta.**
Del 7 al 22 de septiembre de 2026 no la hubo, porque esta misma nota daba por hecho que un
teléfono no soportaría `base-select`. **Chrome para Android sí lo soporta**, así que entraba
por el mismo `@supports` y el móvil dejó de abrir la hoja del sistema sin que nadie lo
decidiera. El síntoma con el que se descubrió no fue estético: **el desplegable dejó de
cerrarse al volver a tocar el campo** y obligaba a elegir una opción para salir — la hoja
del sistema se cierra tocando fuera, y la lista de la página es un `popover` que con el dedo
no se comporta igual. Ahora el bloque vive dentro de
`@media (hover: hover) and (pointer: fine)`.

La regla general, que vale para lo que venga: **`@supports` contesta si el navegador
*puede*, nunca si *conviene*.** Cuando la respuesta depende del aparato —dedo o ratón— hay
que preguntar por el aparato. Es la misma frontera que decide el calendario propio
(`prefersNativePicker()`), y por el mismo motivo.

⚠️ **Se comprueba emulando el puntero, no encogiendo la ventana.** Una ventana estrecha
sigue teniendo ratón: `pointer: fine` sigue siendo verdad y la regla entra igual. Lo que
cambia las media features es el modo dispositivo —`Emulation.setTouchEmulationEnabled` por
CDP—, y con él se ve lo que hay que ver: `appearance: base-select` con ratón y `none` con
dedo.

Tiene que ir en la clase del tema, **no** en el `<meta name="color-scheme">` de `index.html`:
el meta solo declara qué esquemas soportamos y luego sigue al sistema operativo, así que un
usuario con Windows en claro y la app en oscuro seguía viendo desplegables blancos. Era la
causa de que los selects parecieran «en bruto».

Lo que sí es nuestro —el control cerrado— se estiliza **globalmente** en `styles.scss`:
`appearance: none` + chevron SVG propio. Global a propósito: son 30 `select` y 9 campos de
fecha repartidos por 13 componentes.

⚠️ **El botón de calendario y el de reloj NO se retocan, y esa nota decía lo contrario
hasta el 22 de septiembre de 2026.** Aquí ponía «el icono del calendario invertido en tema
oscuro», y ese `filter: invert(0.75)` llevaba meses **escondiéndolos**: con `color-scheme:
dark` el navegador ya los dibuja claros, así que invertirlos los devolvía a gris oscuro
sobre un campo oscuro. El del calendario quedaba como una mancha y **el del reloj no se
veía en absoluto** — lo encontró Dorel mirando la pantalla, en los 24 campos de fecha y
hora de la aplicación a la vez.

La regla general, que vale para cualquier control nativo: **si `color-scheme` ya lo
resuelve, un filtro de color encima no lo mejora, lo rompe.** Y lo rompe solo en un tema,
que es donde menos se mira. Lo único que queda es el `cursor: pointer`, porque el
navegador no dice que el indicador se puede pulsar.

### Un botón que no hace nada es un fallo

⚠️ **Los botones de guardar NO se deshabilitan por datos que falten.** Solo se apagan
mientras guardan. Al pulsarlos con algo incompleto se marca el campo, se explica debajo y
—en los formularios largos— se resume junto al botón. Un botón apagado sin explicación
deja al operador pulsando sin que pase nada, que es literalmente lo que pasaba.

Las tres piezas, y las tres hacen falta:

1. **`validateX()` devuelve `FieldProblems`** —campo → clave de i18n— en
   [form-problems.util.ts](src/app/shared/utils/form-problems.util.ts). **Una sola función
   por formulario**: la misma que pinta la pantalla la llama el servicio antes de escribir.
   Dos acabarían discrepando, y entonces la pantalla deja guardar algo que el servicio
   rechaza.
2. **`<app-form-error>`** pinta el mensaje, bajo el campo o como resumen (`[summary]`).
   No decide nada: solo enseña lo que le dan.
3. **`submitted`** en el componente. Nada se marca en rojo hasta el primer intento: señalar
   un campo que el operador aún no ha tenido ocasión de rellenar es regañarle por no haber
   terminado de escribir.

El orden de las comprobaciones dentro de `validateX()` es el de los campos en la pantalla,
para que el resumen se lea de arriba abajo igual que el formulario.

⚠️ **El resumen solo en formularios largos.** En uno de tres campos con el botón al lado
repite el mensaje que ya está bajo el campo y es ruido. Va donde el campo en rojo puede
quedar fuera de la pantalla: vehículo (29 campos), cliente, inspecciones.

⚠️ **Los obligatorios llevan `class="required"` en la etiqueta**, nunca un `*` escrito a
mano. Si la etiqueta **envuelve** al campo, la clase va en el `<span>` del texto: sobre el
`<label>` el asterisco saldría debajo del input.

⚠️ **Y un botón apagado tiene que parecerlo** (M-46). El estilo global vive en
`styles.scss` y **lista las clases de botón una a una**: con la encapsulación de Angular
la regla del componente es `.btn-primary[_ngcontent-xxx]` (0,2,0) y un `button:disabled`
(0,1,1) pierde, así que el botón se queda encendido. Anteponer el elemento a la clase sube
a 0,2,1 y gana — igual que `.is-invalid`. Si creas una clase de botón nueva, añádela ahí o
volverá a verse pulsable estando deshabilitada.

### Las casillas de verificación son globales

⚠️ **`.checkbox-item` vive en `styles.scss`, y el control se estiliza por
elemento.** Son veinte casillas en cinco pantallas, y estilarlas una a una es
cómo acabaron con **cuatro nombres de clase** —`.checkbox-item`, `.check-item`,
`.check-inline`, `.checkbox-group`—, tres tamaños y dos radios distintos.

Y con una quinta que **no existía**: el «Lleva localizador GPS» de la ficha de
vehículo llevaba `class=checkbox-label`, que ningún SCSS declaraba, así que
salía como una casilla del sistema operativo al lado de otras con caja. Es el
mismo fallo que `.form-control` —compila, pasa los tests y solo se ve mirando
la pantalla—, y la razón por la que esta sí es global.

Dos variantes, y solo dos: `.multiline` alinea con la primera línea cuando el
texto es un párrafo, y `.plain` quita la caja para las casillas sueltas dentro
de una barra de acciones.

### Cada pantalla empieza por arriba

⚠️ **Angular conserva el scroll al navegar si no se le dice lo contrario.** En
un móvil eso significa abrir la entrega del coche a media página. Lo arregla
`withInMemoryScrolling({ scrollPositionRestoration: 'top' })` en
`app.config.ts`: una línea para toda la aplicación, y por eso no se había visto
— no hay ningún componente al que culpar.

Funciona porque **el scroll vive en el documento**. El día que el contenido se
meta en un contenedor con `overflow-y: auto`, el router deja de alcanzarlo y
hay que subir ese contenedor a mano.

### No perder el formulario al abrir la cámara

⚠️ **Android puede matar la pestaña mientras la cámara está abierta**, que es
lo más caro que abre un móvil. Al volver, el navegador recarga: Angular arranca
de cero y lo que el operador llevaba escrito ya no existe. No se puede impedir,
así que `FormDraftService` lo **sobrevive**: guarda el formulario cuando la
página pasa a segundo plano (`visibilitychange` + `pagehide`) y lo restaura al
volver.

Tres reglas:

- **`sessionStorage`, no `localStorage`.** El borrador muere con la pestaña: son
  datos de un cliente y no tienen por qué quedarse en el disco del móvil.
- **La clave lleva el sujeto dentro** (`pickup:<reservaId>`). Sin él, entrar en
  otra reserva restauraría datos ajenos.
- **Se limpia al guardar.** Un borrador que sobrevive a su guardado resucita un
  formulario ya archivado.

⚠️ El `DestroyRef` **se le pasa como parámetro**: `attach()` se llama desde
métodos `async`, que ya están fuera del contexto de inyección, y un `inject()`
ahí revienta en tiempo de ejecución.

Conectado en entrega, devolución y mantenimiento — los tres que abren la cámara.

### Cuando algo falla: `NotificationService`, nunca `alert()`

⚠️ **No queda ni un `alert()` ni un `confirm()` en la aplicación, y no debe volver
ninguno** (M-43, y los `confirm()` el 8 de septiembre de 2026). Los fallos de una llamada
—no la validación de campos, que es lo de arriba— se cuentan con
`notifications.error('clave.i18n')`, y salen en la pila de avisos de abajo a la derecha
que monta `<app-notifications>` en el **componente raíz**, para que las pantallas públicas
se comporten igual.

Y las preguntas de sí o no van por `ConfirmService.ask()`, que pinta
`<app-confirm-dialog>` en ese mismo componente raíz. **Los `confirm()` sobrevivieron a la
retirada de los `alert()`** —eran once— y tenían los tres defectos de siempre: los pinta el
navegador con «store.veltorent.com dice» encima, sus botones salen en el idioma del sistema
operativo aunque la pregunta esté en español, y **cuatro estaban escritos en español duro**
(«¿Eliminar esta foto?», «¿Cancelar este pago?»). El diálogo propio bloquea igual —fondo
que no deja pasar el clic, `Escape` cancela, foco en el botón que confirma— y además
distingue lo irreversible con `danger: true`, que borrar una foto y avisar de un dato que
falta no son la misma pregunta.

Cuatro reglas, todas con su motivo:

- **Un error no se retira solo**; los de éxito sí. Un error que se desvanece a los cinco
  segundos es uno que el operador se pierde, y entonces cree que la acción salió bien.
- **El mismo fallo no se apila**: tres clics en un botón roto darían tres avisos idénticos.
- **`retry` solo donde se pueda reintentar de verdad.** Un fallo de red, sí; «no hay
  importe que retener», no — ahí no ha fallado nada, falta un dato.
- **Siempre una clave i18n**, nunca texto literal. La mitad de los `alert()` estaban en
  español duro y un operador rumano leía castellano justo en el peor momento.

⚠️ **Un `catch` que solo hace `console.error` es peor que un `alert()`.** Retener y
devolver fianza lo hacían: si fallaba, el operador pulsaba, la fianza no se movía y la
pantalla no decía nada. Si una acción puede fallar, tiene que contarlo.

⚠️ **Firestore no rechaza por falta de red**: el SDK es offline-first y **encola** la
escritura, así que el `catch` ni se ejecuta y sale sola al volver la conexión. En lectura
pasa lo mismo por otro motivo: **sirve de su caché local**, así que una pantalla entera
puede cargar con todo el tráfico cortado. Para probar un camino de error hace falta algo
que rechace de verdad —un callable, un permiso denegado—; desenchufar la red no vale. Y
cortarla del todo tumba la sesión, porque el guard lee `authorizedUsers` de Firestore.

### `.form-control` NO es global — y `.btn-*` lo es solo a medias

⚠️ **La misma trampa, con los botones.** `.btn` traía el relleno y el radio, y
`.btn-primary` solo el color: un botón escrito `class="btn-primary"` en un
componente que no declarase la clase salía **como texto sobre fondo turquesa**,
sin caja ni esquinas. En la aplicación conviven las dos formas —21 con `btn`
delante y 29 sin él— y no hay forma de acordarse de cuál toca.

Desde el 9 de septiembre de 2026 la **forma** también es global, en
`.btn-primary`, `.btn-secondary`, `.btn-danger` y `.btn-ghost`. No pisa a quien
ya la declara: la regla del componente es `.btn-primary[_ngcontent-xxx]` (0,2,0)
y la global es (0,1,0). `.btn-icon` y `.btn-skip-step` quedan fuera a propósito,
porque su geometría no es esa.

Se descubrió con el botón «Emitir declaración» de Ajustes, que llevaba meses así
sin que se notara porque solo aparece cuando falta la declaración.

⚠️ **Y con `.detail-card` van SEIS.** La usaban cinco pantallas y la declaraban
cuatro —con las mismas cuatro líneas copiadas—, así que la quinta, Solicitudes,
salía **con las esquinas en pico** mientras el resto de la aplicación las lleva
redondeadas. Lo vio Dorel el 29 de septiembre de 2026 comparándola con una
reserva. Su `overflow: hidden` tampoco es cosmético: es lo que recorta la banda
de `.card-header` contra el radio.

⚠️ **Y con `.badge` van CINCO.** Quince pantallas declaran su propia chapa de
estado repitiendo a mano el relleno, el radio y el tamaño de letra —con **cuatro
radios distintos** entre ellas—, así que la dieciséis se escribió declarando
solo los colores: la pantalla de Solicitudes tenía los cuatro estados con su
color bien puesto y la chapa salía con `padding: 0`, `border-radius: 0` y
`display: block`, o sea una franja de color detrás del texto. Desde el 28 de
septiembre de 2026 la **forma** es global; el **color** no, porque depende del
enumerado de cada módulo — y una chapa sin color se ve, lo que no se ve es una
sin forma.

⚠️ **Esto no lo caza `css:audit`**, y por eso se repite: la clase *está*
declarada, y lo que falta es lo que esa declaración pone dentro. Es la variante
hermana de la que ya está documentada —la clase declarada bajo un antepasado que
no la envuelve—. Lo que vale es `getComputedStyle()` en la pantalla de verdad.
Comprobado que las quince siguen mandando sobre lo suyo: la chapa de Facturas
mide `999px` y 12 px después del cambio, igual que antes.

### `npm run spacing:audit` — la escala de espaciado

⚠️ **El problema no era un margen mal puesto: eran CUARENTA Y UN valores
distintos.** El 14 de septiembre de 2026 la aplicación declaraba 1750
espaciados con 41 valores diferentes —0,35 / 0,4 / 0,45 / 0,55 / 0,6 / 0,65 /
0,85 / 0,9 rem…—, todos casi iguales entre sí y ninguno alineado con el
siguiente. Por eso unas descripciones salían pegadas al campo y otras no, sin
que hubiera un culpable concreto al que ir.

La escala son **múltiplos de 2 px hasta 1 rem y de 4 px por encima**. El guion
lleva a la escala lo que se salga y **falla con código 1** si queda algo fuera.

⚠️ **`--fix` no mueve nada más de 2 px.** Sin ese tope, unificar deja de ser
alinear y pasa a ser recomponer: un `margin-left: 260px` que empareja con el
ancho de la barra lateral tiene su valor de escala más cercano en 96 px, y
llevarlo ahí mete el contenido debajo del menú. Lo que se pasa del tope se
**informa** para mirarlo a mano, y lo revisado va a `ACEPTADAS` con su motivo.

⚠️ **Y el ritmo vertical de los formularios es global** (`styles.scss`). Un
`.form-group` hijo directo de `.form-section` no estaba en ninguna `.form-row`,
así que se quedaba **sin margen ninguno**: es lo que hacía que la descripción de
un vehículo y la casilla de debajo se tocaran. Igual que con `.btn-primary`, no
pisa a quien ya lo declara.

### `npm run css:audit` — la clase que nadie declara

⚠️ **Es el fallo que más se repite aquí**, y siempre igual: compila, los tests
pasan, el despliegue va bien, y lo único que falla es lo que ve el operador. Ha
pasado con `.form-control`, con `.btn-primary`, con `.checkbox-label` y con las
cuatro clases de la tarjeta de mantenimiento del panel.

El guion busca clases usadas en una plantilla que **no declara nadie**, y separa
lo **roto** —ninguna clase del elemento tiene estilo— del **ruido** —hay otra
que sí, y esta solo nombra—. Hoy sale en cero. Lo revisado está anotado en
`ACEPTADAS`, dentro del propio script, con su motivo; si añades una clase que
solo nombra, va ahí, y si una empieza a tener que pintar algo, se saca.

⚠️ **Y el desbordamiento horizontal se mide, no se mira.** Recorrer las rutas a
390 px comprobando `scrollWidth > clientWidth` encontró que Facturas desbordaba
—dos declaraciones de `.invoice-row`, la segunda pisando a la primera y con ella
el media query de móvil—. Ninguna otra pantalla lo hacía.

⚠️ **Hay una variante que este guion NO caza: la clase declarada bajo un
antepasado que no la envuelve.** Salió el 22 de septiembre de 2026 en la ficha
de un pago: `.charge-actions` estaba escrita **dentro de `.refund-card`** y los
botones que la llevan viven en otra tarjeta, así que `display: flex` y su `gap`
no se aplicaban nunca — los dos botones salían como bloques sueltos, uno debajo
de otro y pegados. Para el auditor la clase **está declarada**, que es lo único
que él comprueba; lo que falla es dónde.

Lo que lo distingue es `getComputedStyle()` en la pantalla de verdad: ahí se ve
`display: block` donde el fichero dice `flex`. La regla práctica: **al anidar en
un SCSS de componente, comprueba que el antepasado envuelve de verdad a la
clase**, sobre todo en ficheros donde conviven varias tarjetas parecidas
(`.detail-card`, `.refund-card`, `.pricing-card`).

⚠️ **Y hay una TERCERA que tampoco caza, la más fácil de cometer: la clase que
declara OTRO componente.** El auditor comprueba que la clase esté escrita en
algún SCSS, no que ese SCSS **alcance** al elemento — y con la encapsulación de
Angular no alcanza casi nunca. Pasó el 29 de septiembre de 2026 con un
`class="btn-icon"` en Solicitudes: seis pantallas la declaran, esta no, el botón
salió sin forma y `css:audit` lo dio por bueno. **Antes de usar una clase que
hayas visto en otra pantalla, comprueba que la declara la tuya o `styles.scss`**
— y si la geometría que te hace falta no es la de aquella, ponle otro nombre:
la misma clase con dos formas es peor que dos nombres.

⚠️ **Y volvió a pasar el 24 de septiembre de 2026, con un mapa `*_COLORS`.**
`PAYMENT_STATUS_COLORS` produce seis clases y la ficha de la reserva solo
declaraba `.badge.status-pending`; las otras cinco existían, pero **dentro de
`.payment-icon`**, que pinta el cuadrito de la izquierda y no alcanza al badge.
Consecuencia medida: «Pendiente» salía en ámbar con su pastilla y «Pagado» y
«Parcial» como texto suelto a `rgb(0, 0, 0)` — **invisible en los tres temas
oscuros**. El auditor lo daba por bueno porque las clases estaban escritas.

De ahí la regla concreta: **al pintar con un `Record<Enum, string>` de clases,
declara el enumerado ENTERO bajo el selector que de verdad lo lleva.** Media
tabla estilada no da error en ninguna parte, y el estado que falta es siempre el
que nadie mira hasta que aparece.

⚠️ **Y había un SEGUNDO mapa en la misma pantalla, con las cuatro clases sin
declarar.** `getPaymentStatusClass()` produce `payment-pending`, `payment-partial`,
`payment-paid` y `payment-refunded` para la chapa de la **cabecera**, y las únicas
copias vivían dentro de `.payment-status-badge`, una tarjeta que ya no existe.
Medido: la pastilla salía con `background: rgba(0, 0, 0, 0)` heredando el gris del
rótulo, así que «DINERO **PARCIAL**» se leía como una sola frase gris. Lo señaló
Dorel en la captura, no lo cazó ninguna auditoría.

La lección práctica, más allá de la regla: **al borrar una tarjeta, comprueba qué
clases se llevaba por delante.** Esas cuatro dejaron de estar declaradas cuando se
retiró la tarjeta que las contenía, y el elemento que las usa vive en otro sitio.

⚠️ **Y una CUARTA, que no es de clases: el `z-index` que un antepasado encierra.**
Aquí la regla está escrita, alcanza al elemento y gana — y aun así no hace nada,
porque alguien puso `isolation: isolate` tres niveles más arriba. Aislar crea un
**contexto de apilado**, y dentro se queda atrapado cualquier `z-index` de dentro:
deja de competir con los hermanos del antepasado.

Pasó el 19 de octubre de 2026 en la web pública, al meter el vídeo del héroe. El
buscador de la portada cuelga medio cuerpo por debajo del héroe con un
`translateY(50%)` y pisa la sección siguiente gracias a su `z-index: 2`; con el
héroe aislado, esa sección pasó a pintarse encima. Dorel lo contó como **«el
calendario de seleccionar fechas ya no funciona»**, y no era el calendario: **el
clic no llegaba al campo**. `elementFromPoint` sobre la banda del icono devolvía
`SECTION.promesas-seccion`.

Tres cosas que lo hacen peor que un fallo de CSS normal, y por eso está aquí:

- **El síntoma no se parece a la causa.** Un formulario que no responde se lee
  como JavaScript roto, así que se busca donde no es.
- **No hay nada que mirar.** Ni error en consola, ni test rojo, ni nada torcido
  en la pantalla: todo está en su sitio y encima.
- **La causa está en otro fichero y en otro componente** que el que falla.

Lo que lo resuelve sin aislar es el par que ya usa `.con-humo` en la web
(`global.css`): el fondo **sin `z-index`** y el contenido con `1`. Y lo que lo
diagnostica es `elementFromPoint` sobre el punto que se pulsa — no leer el SCSS,
que dice la verdad y no sirve. El caso entero, en
[docs/video-del-heroe.md](docs/video-del-heroe.md).

⚠️ **Los textos de ayuda y los estados son globales desde el 12 de septiembre de
2026.** Había **once nombres** para lo mismo (`hint`, `field-hint`,
`section-hint`, `total-hint`…) en 44 sitios, y `.loading-state` usado 25 veces y
declarado 20: donde faltaba, la ayuda salía del tamaño del dato y el error **no
salía en rojo**. Los genéricos —`.hint`, `.field-hint`, `.section-hint`,
`.loading-state`, `.empty-state`, `.error-msg`— viven en `styles.scss` y **no
pisan** a quien ya los declara (0,1,0 contra 0,2,0). Los específicos se quedan
donde están.

⚠️ **`.form-control` ES global desde el 15 de septiembre de 2026.** Hasta
entonces la declaraba cada formulario —dieciocho copias— y esta misma sección
decía que así debía seguir. Eso dejaba «acordarse» como único mecanismo, y falló
por **cuarta vez** con la tarjeta de devolución: sus `input` salieron **sin caja
ni borde**, como texto suelto sobre el fondo, en una pantalla que mueve dinero.
Es la misma corrección que ya se hizo con `.btn-*` y `.checkbox-item`.

⚠️ **Y `css:audit` no lo cazaba, que es lo que lo hacía invisible.** Daba
`.form-control` por global porque `styles.scss` declara
`input.form-control.is-invalid`, que solo pinta el **estado de error** y no la
caja: una clase «declarada» que no dibuja nada es un falso negativo. Ahora la
caja está ahí de verdad, así que lo que afirma el auditor es cierto. Las
dieciocho declaraciones siguen mandando sobre lo suyo por especificidad —la del
componente lleva el atributo de encapsulación—; lo que cambia es que un
formulario nuevo ya no sale desnudo.

### `npm run lint` — lo genérico, y por qué llegó el último

⚠️ **Existe desde el 22 de septiembre de 2026, y hasta ese día este fichero
decía «no hay lint».** No fue un descuido: las cuatro auditorías propias cubren
muy bien lo de esta aplicación —claves sin traducir, clases sin declarar,
espaciados fuera de la escala, formularios en escalera— y **nada** de lo común.
Un import muerto, una promesa sin esperar o una celda que se pulsa con el ratón
y no se alcanza con el teclado no los ve ninguna.

La configuración es `eslint.config.mjs` y cada regla lleva escrito su motivo.
Tres decisiones que conviene conocer antes de tocarla:

- ⚠️ **No se extiende `tseslint.configs.recommended` entero.** Trae
  `no-explicit-any` como error y aquí hay decenas de `any` legítimos —las fechas
  de Firestore llegan como `Timestamp | {seconds} | string`—. Una regla que
  marca cien sitios correctos se apaga a la semana, y con ella se apaga el lint.
- ⚠️ **Dos niveles con significados distintos.** `error` es algo que se arregla
  hoy y **hace fallar el comando**; `warn` es una deuda reconocida que no
  bloquea. Medido el 1 de diciembre de 2026: **0 errores y 293 avisos**, que son
  en su mayoría promesas sin esperar —casi todas a propósito, un
  `router.navigate()` no se espera nunca— y accesibilidad en plantillas. Se
  repasan por tandas y entonces se suben a `error`; ponerlas en rojo el primer
  día es como se aprende a ignorar un lint.
- ⚠️ **`functions/` se queda fuera**, y no por olvido: su tsconfig **excluye**
  los `*.spec.ts` —y no se puede tocar, porque `firebase deploy` sube todo lo
  que haya en `lib/`— así que sus tests darían un error de análisis. Entrarán el
  día que se les ponga un tsconfig propio para el lint.

⚠️ **Y `no-undef` está apagado en TypeScript**, que parece temerario y no lo es:
no conoce el entorno del tsconfig y marcaba `document` y `console` como no
definidos. Quien comprueba que un identificador existe es el compilador, y ese
corre en cada `npm run build`.

**Lo que encontró la primera pasada**, que es la mejor defensa de tenerlo:

- **37 imports y variables muertos**, entre ellos cuatro `const … =
  toTimestamp(…)` calculados y nunca usados en la disponibilidad.
- **Un parámetro que mentía**: `getUpcomingMaintenance(withinDays, withinKm)`
  documentaba que filtraba por kilómetros y **no lo hacía** — el segundo
  argumento no aparecía en la consulta. Nadie lo llamaba con dos, así que
  quitarlo no cambió nada; pero el día que alguien lo hubiera llamado, se habría
  llevado la lista de siempre sin que nada avisara.
- **Tres `@Output()` con nombre de evento del DOM** (`close`, `cancel`), que
  chocan con el evento nativo que sube por el árbol. Renombrados a `closed` y
  `cancelled`, que es lo que ya hacía `receipt-dialog`.
- **Un `ngOnInit` vacío**, un escape inútil en una expresión regular y una
  inyección por constructor de las de antes.

⚠️ **Lo que el lint NO trae, a propósito: el plugin de RxJS.** En una
aplicación llena de suscripciones es lo primero que uno busca, pero su regla
principal —`no-ignored-subscription`— exige guardar la `Subscription` que
devuelve `.subscribe()`, y aquí el patrón correcto es el contrario:
`takeUntilDestroyed()` en el `pipe`, que no devuelve nada que guardar. Marcaría
como fallo justo lo que este fichero manda hacer.

### `npm run rows:audit` — el formulario en escalera

⚠️ **Es la cuarta auditoría, y nace de una lista enumerada a mano que se quedó
corta.** `styles.scss` le da a cada `.form-group` un `margin-top: 1rem` para
separarlo del hermano de arriba, y esa regla **no sabe en qué dirección coloca
el contenedor**: dentro de una rejilla horizontal el margen se lo come la
columna derecha, que baja 16 px y deja la fila torcida. La corrección —anular el
margen dentro de los contenedores horizontales— traía **cinco** nombres de clase
escritos a mano, y faltaban **cuatro**: `.form-grid-inner`, `.checklist`,
`.driver-form-grid` y `.line-regime`.

El que se vio fue el primero, el 18 de septiembre de 2026: en «Estado del
vehículo» de las inspecciones, «Nivel de combustible» salía 16 px por debajo de
«Kilometraje». Lo encontró Dorel mirando la pantalla — que es exactamente lo que
la nota anterior daba por suficiente («se encuentra volviendo a medir, no
leyendo plantillas»).

El guion recorre las plantillas con un **analizador de etiquetas**, no con una
expresión regular: eso es lo que permite saber quién es el padre de cada campo,
y es la parte que se daba por imposible. De cada contenedor con dos o más campos
mira el `display` en el SCSS —`grid` coloca en horizontal, y `flex` también
salvo que declare `flex-direction: column`— y **falla con código 1** si alguno no
está exceptuado. La lista la lee del propio `styles.scss`: copiarla aquí sería
una segunda fuente de verdad.

⚠️ **Y comprueba que cada exceptuado declara `gap`.** Es la condición que hace
seguro quitar el margen: sin `gap`, al bajar de línea en móvil las filas se
tocarían.

⚠️ **Lo que no puede saber:** un contenedor cuyo `display` venga de otro sitio
—una clase heredada, un estilo en línea—. Para eso sigue valiendo mirar la
pantalla y medir con `getComputedStyle()`.

### Tema y color

**Todas las variables de color viven en `src/styles.scss`**, con dos bloques: `:root`
(claro) y `.dark`. Ahí están tanto las de superficie (`--bg-card`, `--text-primary`,
`--border-color`, `--bg-input`) como las semánticas: `--success-*`, `--warning-*`,
`--error-*`, `--info-*`, `--danger-color`.

⚠️ Un `var(--x)` sin declarar **no falla, desaparece**: el navegador descarta la
declaración entera. Las once semánticas se usaron durante meses sin existir y los badges
de estado salían sin fondo. Si añades una variable nueva, decláralas en los dos bloques.

#### Las cuatro superficies del tema claro

⚠️ **Página, hueco, tarjeta y campo. Las cuatro tienen que distinguirse a ojo.**
En el tema claro no se distinguían: la página era `--gray-50` y la tarjeta
blanca —**1,06:1**, o sea el mismo color— y el campo era blanco **también**, así
que lo único que separaba un formulario de su tarjeta era una raya de 1 px.
Dorel lo dijo usándolo en el ordenador, que es donde se usa el claro: «todo es
demasiado blanqueado». Corregido el 23 de septiembre de 2026.

| | Claro | Qué es |
|---|---|---|
| `--bg-page` | `--gray-200` | la página. **Solo la usa el `body`** |
| `--bg-card` | `#FFFFFF` | la tarjeta, lo único blanco |
| `--bg-main` | `--gray-100` | el **hueco hundido** dentro de una tarjeta |
| `--bg-input` | `#EAF4F1` | el campo, con tinte |
| `--bg-header` | `#CEDEE0` | la **banda de cabecera** de una ficha |

⚠️ **Y una quinta, desde el 24 de septiembre de 2026: la cabecera no es un
hueco.** Se pintaba con `--bg-main`, o sea con el gris de las superficies
**hundidas**, y por eso no se leía como cabecera: a un paso del blanco de la
tarjeta, delimitada solo por un filete. Lo dijo Dorel —«es gris delimitada por un
border, ¿puedes poner otro color para que se vea como un header?»— y trajo el
tono en una maqueta.

⚠️ **El valor sale de su maqueta, MEDIDO píxel a píxel, y no de la rampa.** El
gris de rampa más cercano, `--gray-300`, deja el rótulo en **3,62:1**, por debajo
del 4,5:1 que pide un texto de 12,8 px; su tono, más claro y con más cian, lo
sube. Es el mismo caso que `--bg-input`, que tampoco es un valor de rampa sino un
tinte afinado a mano. La regla de «las rampas no se usan directamente» sigue
valiendo: lo que se prohíbe es pintar con `--gray-300` **desde un componente**,
no afinar un valor dentro de un bloque de tema.

⚠️ **En los tres temas oscuros la banda va al revés: MÁS CLARA que la tarjeta.**
En claro una cabecera se hunde respecto al blanco; en oscuro, un tono por debajo
del panel se lee como un agujero. Lo que se conserva es el **salto** —entre 1,26
y 1,39 de razón de luminancia contra la tarjeta—, no la dirección. Y `ocean`
sigue a su azul en vez de al verde de marca, que es lo que lo hace `ocean`.

⚠️ **El rótulo y el icono son variables propias** (`--text-header`,
`--icon-header`), por la misma razón que existe `--warning-on`: cuando la
superficie deja de ser el gris de siempre, su acompañante tiene que poder cambiar
con ella. Medido sobre la banda clara, los valores de antes **no llegaban**: el
`--text-muted` se quedaba en **4,12:1** y el turquesa del icono en **2,24:1**
—cuando un icono pide 3:1—. Un escalón más oscuro en cada uno lo resuelve sin
que se note el cambio: **6,23:1** y **4,24:1**. En los oscuros apuntan a los de
siempre, que ahí ya pasan.

⚠️ **La banda la llevan TRES familias de cabecera, no solo las fichas**
(24 de septiembre de 2026): `.detail-card .card-header` en las cinco fichas de
detalle, `.section-header` en los formularios largos —alta de cliente, entrega y
devolución— y `.modal-header` en los cinco modales. Las tres están en la regla
global y las copias de componente apuntan a las mismas variables, así que una
pantalla nueva sale igual sin que nadie se acuerde. Lo pidió Dorel: «unificar el
mismo aspecto en todas y para todos los temas».

⚠️ **El filete se quita SOLO en las fichas.** En una sección de formulario y en
un modal la banda toca el contenido que se rellena, y ahí el filete marca dónde
acaba el rótulo y empieza el campo; en una ficha de detalle el cambio de color ya
separa y la línea solo añade ruido.

⚠️ **Y una casilla dentro de una rejilla de formulario se alinea por ABAJO.** No
tiene rótulo encima, así que su control arranca donde los demás tienen la
etiqueta: medido en «Estado del vehículo», 28 px más arriba que el `select` de al
lado — justo lo que mide el rótulo con su margen. Se corrige con `align-self:
end` sobre la celda, **no** restando la altura del rótulo: restar ataría el
arreglo al tamaño de letra de cada formulario y la escalera volvería con el
primero que use otro.

⚠️ **La regla global lleva `.detail-card` delante a propósito.** El panel también
usa `.card-header`, pero allí no es una banda: es una fila de icono y rótulo
**dentro** de una tarjeta de estadística. El panel usa `.card` y las fichas
`.detail-card`, así que el prefijo separa los dos casos sin que nadie tenga que
acordarse. Y no gana a una copia de componente —**empata** en (0,2,0) y el orden
pone al componente detrás—, así que los cuatro ficheros de detalle se cambiaron
igualmente: la global es la red para la quinta pantalla, no el mecanismo.

⚠️ **Y una superficie nueva ROMPE LAS CHAPAS que van encima.** Es la
consecuencia que no se ve viniendo y que hay que arreglar en la misma pasada: en
los tres temas oscuros el fondo de una chapa es un **tinte translúcido**
—`rgba(color, 0.14)`— calculado para componerse sobre la tarjeta. Con una banda
más clara debajo, compone contra otra cosa y el texto pierde contraste. Medido
antes y después dentro de la propia cabecera:

| | antes | después de la banda | arreglado |
|---|---|---|---|
| ocean · «Cancelado» | 5,03 | **3,31** | 4,09 |
| forest · «Cancelado» | 4,78 | **3,41** | 4,26 |
| dark · «Cancelado» | 5,50 | **3,77** | 4,99 |
| ocean · «Pagado» | 6,31 | **4,08** | 5,08 |

**Un tinte translúcido solo es correcto sobre la superficie para la que se
calculó**, que es la misma lección que obligó a superponer `--bg-hover` en vez de
sustituirlo.

⚠️ **Se arregla redefiniendo las VARIABLES dentro de la cabecera, no con reglas
por clase.** Las chapas se llaman distinto en cada ficha —`status-*` en contratos
e inspecciones, `payment-*` en la de la reserva— y una regla por clase habría que
ampliarla cada vez que aparezca un estado nuevo. Cambiando qué significa
`--success-bg` **dentro** de la banda, el `background: var(--success-bg)` que ya
escribe cada componente coge el valor bueno sin tocar un solo fichero de
componente y sin pelear ninguna especificidad: **una variable se resuelve por
herencia, no por quién gana**. `color-mix(… 14%, var(--bg-card))` reproduce
exactamente el compuesto que se pretendía, pero opaco. Comprobado: dentro de la
cabecera las chapas miden ahora **lo mismo** que en el cuerpo de la tarjeta.

⚠️ **Ojo al medir: el navegador serializa un `color-mix` como
`color(srgb 0.20 0.14 0.14)`**, con flotantes de 0 a 1 y no de 0 a 255. Un
medidor escrito para `rgb()` lo lee como casi negro y da contrastes altísimos y
falsos —salieron 9,47 y 11,25 en los tres temas a la vez, idénticos, que es la
señal de que el parser está roto y no de que el CSS esté bien—.

⚠️ **`--bg-main` NO es la página, y creerlo costó una iteración entera.** Además
del `body`, ese valor pinta **87 sitios** que son superficies hundidas dentro de
una tarjeta: cabeceras de sección, miniaturas de foto, botones de subir,
cabeceras de modal, botones secundarios. Al oscurecerlo para oscurecer el fondo
se oscurecieron los 87 de golpe y el panel se quedó apagado. Por eso la página
tiene ahora variable propia. **Antes de tocar un color de superficie, mira
cuántos sitios lo usan y para qué.**

⚠️ **Un relleno gris liso significa «deshabilitado».** El primer intento puso el
campo en `--gray-200`, gris puro, y la respuesta fue inmediata: «los input parece
que no tienen vida». Es la convención universal, no una manía. El tinte teal de
la marca lo devuelve al lado de lo activo sin subir el contraste — y el campo
relleno sigue siendo la convención de Material: la caja se ve porque tiene
superficie propia, no porque alguien haya dibujado su contorno.

Eso deja los cuatro temas contando lo mismo, que antes no pasaba: **en los tres
oscuros el campo ya se separaba de la tarjeta** (`--gray-800` sobre
`--gray-900`), subiendo de tono en vez de bajar. El claro era el raro.

⚠️ **Cambiar el relleno obliga a recalcular el borde.** `--border-input` estaba
calculado contra un campo **blanco** (3,03:1) y sobre cualquier relleno con
cuerpo se queda corto — con `--gray-200` daba 2,40:1, por debajo del 3:1 que
WCAG 1.4.11 pide al contorno de un control. Y el arreglo se pasó al otro lado:
`--gray-600` daba 5,09:1, un contorno que pesaba más que el contenido de la
caja. Hoy `--gray-500`, **3,32:1**.

⚠️ **`--bg-hover` es un TINTE, no una superficie.** Es translúcido a propósito,
para componerse sobre lo que haya debajo; escrito como `background:` a secas
**borra** la superficie del elemento. Doce sitios lo hacían —incluido el
`.btn-secondary` global— y con la página casi blanca no se notaba: al oscurecer
el fondo, una tarjeta se volvía gris entera al pasar el ratón. Si el elemento
tiene fondo propio, se superpone:
`background-image: linear-gradient(var(--bg-hover), var(--bg-hover))`.

⚠️ **Y apareció el sitio TRECE el 24 de septiembre de 2026, o sea que aquella
pasada se quedó corta.** En la ficha de la reserva, un `&:hover` compartido por
`.btn-primary, .btn-secondary` le ponía el tinte al botón **turquesa**: al pasar
el ratón perdía su relleno de marca y se quedaba con **texto blanco sobre la
tarjeta blanca**. Lo encontró Dorel usándolo.

Dos cosas que lo hacían difícil de ver, y las dos se repetirán:

- **Lo tapaba un `filter: brightness(1.1)`** escrito en la regla de al lado. Son
  propiedades distintas, así que se aplicaban **las dos**, y aclarar un fondo casi
  blanco no se nota: parecía que el hover estaba resuelto.
- **Un selector compartido no comparte fondo.** Agrupar `.btn-primary` y
  `.btn-secondary` para la geometría está bien; darles el mismo `:hover` no,
  porque uno tiene un color de marca debajo y el otro la superficie de la tarjeta.

La regla completa, que es la que hay que aplicar una a una: **si el elemento
lleva un color de marca, el hover es ese color oscuro** (`--accent-hover`), no un
tinte gris encima; **si lleva una superficie**, el tinte se superpone con el
`linear-gradient`; y **si es transparente**, entonces sí vale `background` a
secas.

⚠️ **Se barrieron los 29 sitios el 24 de septiembre de 2026, y eran TRECE los
rotos, no uno.** Doce botones —`.btn-back` y `.btn-secondary` de contratos,
inspecciones y pagos, más el `.btn-clear` del lienzo de firma y la fila entera de
la lista de contratos— perdían su relleno al pasar el ratón. En claro se
**apagan** en vez de encenderse; en los tres oscuros `--bg-card` sobre `--bg-main`
está a un paso del negro, así que el control se borra. Los quince restantes son
correctos: pestañas, celdas del calendario, filas de menú y los botones del panel
de fechas, todos transparentes de base.

⚠️ **Y el arreglo del primero estuvo MUERTO una hora sin que se notara.** Este
fichero llegó a tener **tres** declaraciones de primer nivel de `.btn-secondary`,
así que el aspecto del botón salía de mezclar las tres — y el hover lo ponía la
que llevaba `:not(:disabled)`, que mide `(0,4,0)` contra `(0,3,0)`. El
`linear-gradient` nuevo no llegaba a aplicarse nunca. Se vio **pasando el ratón y
midiendo**: `background-color: rgba(0, 0, 0, 0.02)` con `background-image: none`.

De ahí la regla que vale para cualquier corrección de CSS en este proyecto:
**antes de arreglar una regla, comprueba que es la que gana.** Un fichero con la
misma clase declarada tres veces no tiene «la regla del botón», tiene tres, y la
que se ve es la que más pesa, no la última que uno editó. Se resuelve borrando,
no añadiendo una cuarta. Y **un hover solo está comprobado si se ha pasado el
ratón por encima**: medir el estado de reposo no dice nada del hover.

⚠️ **El tinte estuvo en el 2 % y no se veía. Desde el 24 de septiembre de 2026
es del 5 % en claro y del 7 % en los tres oscuros.** `rgba(0,0,0,0.02)` sobre
blanco daba `#FAFAFA` —razón **1,04**—, por debajo de lo que el ojo distingue: el
hover estaba escrito y aplicado en los treinta sitios, y no comunicaba nada. Era
la queja de Dorel, literal, y era cierta.

⚠️ **El arreglo es la VARIABLE, no los treinta sitios.** Todos leen
`var(--bg-hover)`, así que se cambia en los cuatro bloques de tema de
`styles.scss` y ya está. Lo que hay que hacer uno a uno es **comprobarlo**, que
es otra cosa.

⚠️ **Y se calibra por NIVELES sRGB, no por razón de contraste.** Medido con el
ratón encima, sobre la tarjeta: claro `#FFFFFF → #F2F2F2` (razón 1,12, **Δ 13**
niveles) y los oscuros con Δ 16 —razones de 1,21 a 1,24—. La razón **exagera** la
zona oscura, porque el `+0,05` del denominador pesa mucho cuando la luminancia es
casi cero: el salto del tema oscuro es diez veces menor en luminancia absoluta y
aun así su razón sale mayor. Igualando razones, los oscuros se habrían quedado
otra vez sin hover perceptible.

⚠️ **Un tinte de hover NO es una superficie, y alguien lo usó como tal.** La
chapa de la forma de pago en la lista de facturas tenía `background:
var(--bg-hover)` como fondo **permanente**. Mientras el tinte valió el 2 % no se
notaba —la chapa salía casi invisible, que ya era el defecto—, pero ataba su
aspecto a una variable que existe para otra cosa: al subir el hover se habría
oscurecido sin que nadie lo decidiera. Ahora usa `--bg-main`. Si necesitas una
superficie tenue, hay variables de superficie; `--bg-hover` es el estado.

⚠️ **Y no confundirlo con el fallo de la misma semana**: los trece sitios donde
el tinte, escrito como `background:` a secas, **borraba el relleno** del elemento
—un botón turquesa que al pasar el ratón se quedaba con texto blanco sobre fondo
blanco—. Eso era otra cosa y está corregido; comprobado al subir el tinte que no
queda ninguno (92 elementos × 4 temas, cero rellenos borrados).

⚠️ **Y el contorno de un control es `--border-input`, nunca `--border-color`.**
Aquel es el de las **separaciones** y puede ser sutil; este tiene que llegar a
3:1 contra el relleno del campo. Los dos filtros de Informes se quedaron **sin
borde ninguno** por usar el equivocado el día que el relleno dejó de ser blanco.

⚠️ **Las copias en duro del color se quedan viejas, y hay dos.** La miniatura de
cada tema en Ajustes › Apariencia y la pantalla de arranque de `index.html`
repiten los valores a mano —la primera porque dibuja los cuatro temas a la vez,
la segunda porque tiene que pintar antes de que llegue el CSS— y las dos llevan
un comentario que avisa de mantenerlas al día. Las dos se quedaron atrás igual:
la miniatura del claro enseñaba el tema **anterior** justo mientras se elegía
tema, y cada recarga parpadeaba de casi blanco a gris. Al tocar `:root` o
`.dark`, esos dos van en la misma pasada.

⚠️ **Lo que decide si un control está bien pintado NO es leer el SCSS**, porque
el color llega por tres caminos —la variable, la copia encapsulada del
componente, y la regla global con su `!important`—. Se mide: recorrer las rutas
y comparar el fondo pintado de cada `input`, `select` y `textarea` contra
`--bg-input`, subiendo al primer antepasado **opaco** cuando el campo es
transparente (los buscadores lo son: el borde y el fondo los pone su
`.search-box`). Así salieron los **doce** controles de filtro que seguían
blancos, repartidos por seis listas, que ninguna búsqueda de texto agrupaba.

⚠️ **Y al mover una superficie hay que medir el TEXTO que se apoya en ella**, no
solo la superficie. Es la comprobación que se olvidó: se midió texto en el campo
y en la tarjeta, y no sobre la página — donde `--text-muted` habría caído de
5,35:1 a **3,65:1**, por debajo del mínimo, en el pie, en los estados vacíos y en
las dos pantallas públicas. El recorrido que lo caza resuelve, para cada nodo de
texto, el primer antepasado con fondo **opaco** y compara contra 4,5:1 —o 3:1 si
es texto grande— en todas las rutas.

El único par que sigue por debajo es el turquesa de marca sobre blanco, **3,10:1**,
que es anterior a todo esto y es la concesión que la identidad ya tenía hecha.

⚠️ **Un campo de formulario se delimita con su BORDE, no con su relleno**, y ese
borde tiene su propia variable: `--border-input`. WCAG 1.4.11 pide **3:1** para
el contorno de un control, y un relleno 3:1 más claro que una tarjeta casi negra
sería gris medio — el formulario dejaría de parecer lo que es. `--border-color`
es el de las separaciones y sí puede ser sutil; son dos cosas distintas.

⚠️ **`.form-control` pintaba el relleno con `--bg-main`, el color de la
PÁGINA.** En el tema claro no se notaba —la página es gris y el campo blanco—,
pero en los **tres** temas oscuros `--bg-input` valía además exactamente lo mismo
que `--bg-main`: el campo y el fondo eran el mismo color, **1,00:1**, y lo único
que lo delimitaba era un borde a 1,33:1. En el tema casi negro eso lo dejaba
inutilizable, y lo encontró Dorel usándolo, no ninguna auditoría.

⚠️ **Y un fondo `var(--bg-card)` dentro de una tarjeta es igual de invisible**,
en todos los temas — en el claro es blanco sobre blanco. Varias de las dieciocho
copias encapsuladas de `.form-control` lo hacían.

### La aritmética de la especificidad, que es donde se falla

⚠️ **`input.form-control` NO gana a `.form-control[_ngcontent-xxx]`.** Es el
error que cuesta una iteración entera, y lo cometí:

| Selector | Cuenta | Especificidad |
|---|---|---|
| `.form-control` (global) | 1 clase | (0,1,0) |
| `.form-control[_ngcontent-xxx]` (componente) | 1 clase + 1 atributo | **(0,2,0)** |
| `input.form-control` | 1 elemento + 1 clase | (0,1,1) — **pierde** |
| `input.form-control.is-invalid` | 1 elemento + 2 clases | (0,2,1) — gana |
| `button.btn-primary:disabled` | 1 elemento + 1 clase + 1 pseudoclase | (0,2,1) — gana |

La regla en una línea: **la encapsulación de Angular vale una clase**, así que
para ganarle a una copia de componente hacen falta **dos** clases (o una clase y
una pseudoclase) más el elemento. Anteponer solo el elemento no basta, aunque lo
parezca. Cuando no hay una segunda clase real, repetirla —
`input.form-control.form-control`— es la forma legítima de llegar a (0,2,1).

⚠️ **Y vale una clase POR ELEMENTO del selector, no una por regla.** Es el matiz
que faltaba aquí y que costó un intento fallido el 24 de septiembre de 2026.
Angular no le cuelga el atributo a la regla: se lo cuelga a **cada** compuesto.

| Escrito en el componente | Lo que compila | Mide |
|---|---|---|
| `.form-control` | `.form-control[_ngcontent]` | (0,2,0) |
| `.form-group label` | `.form-group[_ngcontent] label[_ngcontent]` | **(0,3,1)** |
| `.card .title span` | tres compuestos, tres atributos | (0,5,2) |

O sea que **un selector de dos niveles cuesta el doble de ganar**. Contra
`.form-group label` no basta con `.form-group > label.checkbox-item.checkbox-item`
—empata en (0,3,1), y en un empate manda el orden, que pone al componente
detrás—: hace falta la tercera repetición para llegar a (0,4,1).

⚠️ **Y se comprueba en el navegador, no se deduce.** Las **tres** veces que esto
ha fallado, el CSS estaba escrito y desplegado y el valor calculado seguía siendo
el viejo. `getComputedStyle()` es la única respuesta que vale — y cuando no
cuadra, lo que hay que mirar es el `selectorText` de la regla que gana,
recorriendo `document.styleSheets`: ahí se lee el selector **ya compilado**, con
sus atributos, que es lo que de verdad se está contando.

#### Y al revés: cuando el color de marca es la TINTA, `--accent-strong`

⚠️ **El turquesa de marca como texto no llegaba al 4,5:1 en NINGUNA de sus
parejas**, y eso incluía la pestaña de filtro seleccionada —2,53:1 en claro, o
sea el texto menos legible de la pantalla siendo el que dice qué estás
mirando— y las chapas de estado, que fallaban en **los cuatro temas** porque
componen el tinte de marca sobre la tarjeta. Medido en el navegador con el
recorrido de contraste, no a ojo.

El patrón no hubo que inventarlo: es `--icon-header` generalizado —ya resolvía lo
mismo en la banda de cabecera, con sus números escritos— y **el nombre lo había
reservado el propio repositorio**, en el comentario del hover de
`.skip-suggestion`: «si algún día nace un `--accent-strong`, este es su sitio».
Nació el 30 de noviembre de 2026, y ese arreglo a mano —con su
`:host-context(.dark)`— se sustituyó por la variable.

| | claro | los tres oscuros |
|---|---|---|
| `--accent-color` (relleno, **no se toca**) | `--teal-500` | `--teal-500` |
| `--accent-strong` (tinta) | `--teal-700` | `--teal-400` |

Medido después del cambio, en las cuatro: la pestaña activa pasa de **2,53 → 4,80**
en claro, 4,91 → 5,86 en dark, 4,26 → 5,09 en forest y 4,47 → 5,34 en ocean. En
la pantalla de Pagos, los fallos de contraste del tema claro bajaron de **28 a 4**.

⚠️ **Y los cuatro que quedan son el MISMO par contado al revés: blanco sobre el
relleno de marca, 3,10:1.** Está en 42 sitios de texto pequeño —el botón
primario, la entrada activa del menú, el avatar— y ahí no hay arreglo sin mover
la identidad: o se oscurece el turquesa de los rellenos, o el texto deja de ser
blanco. **Es decisión de Dorel y está sin tomar**; el nombre ya está reservado
por el otro lado, `--text-on-accent`, que hoy se usa con respaldo en
`booking-requests.component.scss` **sin estar declarada en ninguna parte**.

⚠️ **Lo que NO se toca es el turquesa como relleno**: 43 fondos, el
`::selection`, el día elegido del calendario. Ahí está la marca.

⚠️ **Y hay que medir DESPUÉS de la transición.** `.tab` lleva
`transition: all 0.2s`, así que leer el color en el frame siguiente al cambio de
tema da un valor **a mitad de la interpolación**: salieron 3,59 y 3,96 donde hay
5,86 y 5,09. Dos `requestAnimationFrame` no bastan; hacen falta ~450 ms.

⚠️ **Y dos parejas más, que no son de marca y se arreglaron en la misma pasada**
porque el recorrido las enseñó: las chapas de «Pagado» y «Pendiente» en claro
estaban a **4,36 y 4,41** —24 elementos a una décima del umbral, porque el verde
y el ámbar se calcularon contra la tarjeta y la chapa los compone sobre su propio
tinte—, y la chapa «Cancelado» era **blanco sobre gris claro en los tres temas
oscuros, 2,34:1**: el peor par de la aplicación. Esa última es la lección de
`--warning-on` por tercera vez —`--text-muted` **se invierte con el tema**, así
que `background: var(--text-muted); color: white` acierta en claro y falla en
oscuro— y se resolvió igual, con `--muted-on`, en los **17** sitios que lo
escribían a mano.

⚠️ **Cuando un color de marca es el FONDO, su acompañante también es variable.**
`--warning-on` existe porque el ámbar cambia de tema —#9A6700 en claro, #F0B429
en oscuro— y cada uno pide lo contrario: blanco el primero (4,87:1), negro el
segundo (9,85:1). Estuvo escrito a mano con un `:root .btn-warning` y un
`.dark .btn-warning` corrigiéndolo, y **no funcionaba**: los dos correctores
miden (0,2,0), igual que el `.btn-warning[_ngcontent-xxx]` de un componente que
declare su propia copia, y en un empate manda el orden — que pone al componente
detrás. «Cancelar reserva» salía a **3,77:1** en tema claro. Con la variable, el
valor lo pone el bloque del tema y hasta una copia encapsulada sale bien.

El tema real de uso es el **oscuro**. Contraste mínimo 4,5:1 sobre `--bg-card` (#14181A).

**Los valores salen del Velto Design System**, el kit de la web pública, guardado en
[docs/design/](docs/design/) — el CSS extraído son 7,8 KB y es lo único que hay que leer.
Los neutrales son **grises fríos con tinte teal** (`--gray-950` … `--gray-50`), no la rampa
`slate` de Tailwind que había antes: sobre un azul marino el verde de marca flotaba.

⚠️ **Las rampas (`--gray-*`, `--teal-*`) no se usan directamente.** Están para que los
bloques de tema las mapeen a los nombres semánticos. Un componente que pinte con
`--gray-700` se salta el tema y no cambiará al alternar claro y oscuro.

⚠️ **Con UNA excepción, y es al revés de lo que parece: sobre una superficie de
marca hay que usar la rampa.** `--velto-black` no es un token de tema —es negro
en los cuatro—, así que el texto que se apoya en él tampoco puede cambiar: un
`--text-2` encima se volvería texto oscuro sobre negro en el tema claro. En la
web pública son el héroe y el pie, y sus trece usos directos de rampa están
**bien**. La pregunta no es «¿usa una rampa?» sino «¿cambia su fondo con el
tema?».

### La web pública contra el kit: contrastado el 28 de septiembre de 2026

Los **132** tokens del kit están los 132 en `web/src/styles/global.css`. De 24
diferencias aparentes, **23 son de formato** —el kit está minificado (`.875rem`,
`cubic-bezier(.4,0,.2,1)`) y la web formateada (`0.875rem`)—: mismo valor.

⚠️ **La única diferencia real es `--font-sans`, y la web tiene razón.** El kit lo
declara `"gotham","montserrat",…`, con Gotham **de cuerpo**; la web lo deja en
Montserrat y pone Gotham en `--font-display`, que es donde va. Si algún día se
regenera el kit, esta es la línea que no se copia tal cual.

Medido en el navegador alternando el tema, que es lo que lo prueba:

| | claro | oscuro | |
|---|---|---|---|
| héroe y pie | 13,44:1 sobre negro | 13,44:1 sobre negro | no cambian, y es correcto |
| cuerpo | negro sobre blanco | blanco sobre negro | cambia, y es correcto |

⚠️ **'Inter' no existe en este proyecto.** Se pedía como fuente de cuerpo en tres sitios
sin cargarla en ninguno —ni `@font-face` ni Google Fonts—, así que el cuerpo llevaba años
componiéndose en la fuente del sistema mientras el CSS decía otra cosa. El cuerpo es la
fuente del sistema **a propósito**: Gotham es de titular, y aquí el cuerpo son listados a
13-14 px. La marca la ponen los titulares y el color.

### Mobile-first en la práctica

Es una app de móvil, y la regla es **recolocar, nunca ocultar**: un `display: none` dentro
de una media query que se lleve por delante un importe, un estado o una fecha es un fallo,
no una adaptación. Para eso están las áreas de rejilla.

Dos trampas de CSS que ya han roto esta app entera:

- **`min-width: 0` en los flex items que contienen texto.** El valor por defecto es `auto`,
  que impide encoger por debajo del contenido. Sin él en `.main-wrapper`, cualquier
  elemento ancho estiraba toda la aplicación y las pantallas se veían tamaño escritorio.
- **`minmax(0, 1fr)` en vez de `1fr`** en rejillas cuyas celdas llevan texto sin partir.
  Es lo que hacía que el calendario midiera 1200 px.

Prosa larga (emails, matrículas, referencias): parte en dos líneas antes que truncar con
puntos suspensivos o forzar scroll horizontal. `body` ya lleva `overflow-wrap: break-word`
y las clases `.email` / `.mono` usan `anywhere`.

⚠️ **Un `<select>` NO puede partir su propia etiqueta**, así que la regla de arriba no le
aplica: o cabe, o se corta. En una fila con un buscador de `min-width: 200px` y dos
filtros, a cada filtro le quedaban 67 px de los 358 de un móvil y «Entregas y
devoluciones» necesitaba 91 — salía por fuera de su caja (Inspecciones, 22 de septiembre
de 2026). La corrección es la que ya llevaba la lista de vehículos: **el buscador se queda
con su fila y los selects con la suya**, y por debajo de 480 px una fila cada uno.

⚠️ **Y un panel desplegable no se mete DENTRO del botón que lo abre.** El menú «Más» de la
barra inferior vivía dentro de su `<div (click)="toggleMoreMenu()">`, así que al elegir una
opción el clic hacía las dos cosas: el enlace cerraba el menú y, al propagarse, el botón lo
**volvía a abrir**. Se navegaba bien —por eso costaba verlo— y el panel se quedaba encima
de la pantalla nueva. Sacarlo a hermano es todo el arreglo; la posición no cambia, porque
se colocaba contra `.mobile-nav` y no contra el botón.

⚠️ **Lo que cierra los menús de verdad es la NAVEGACIÓN** (`closeMenusOnNavigation`, en el
layout). Los cierres escritos enlace a enlace se olvidan: el menú lateral los tenía y la
barra inferior no, así que pulsar «Reservas» con el menú «Más» abierto navegaba y dejaba el
panel flotando. Colgado de `NavigationEnd` da igual por dónde se salga. Los `(click)` de
cada opción **se quedan igualmente**: pulsar la pantalla en la que ya estás no navega.

⚠️ **El orden del menú lo decide UN solo array** (`allMenuItems`, en el layout), y
la barra inferior del móvil sale de filtrarlo por `showInMobile`. Dos listas
serían dos fuentes de verdad para la misma prioridad, y la del móvil se quedaría
vieja la primera vez que alguien reordenara solo la lateral. El orden vigente es
de Dorel, del 23 de septiembre de 2026, y va de lo que más se abre a lo que
menos: **dashboard, reservas, eventos, calendario, coches, clientes, informes**, y
detrás el resto. Antes empezaba por calendario y dejaba coches y clientes por
debajo de Pagos.

⚠️ **La lista de Reservas se abre en «Todas»**, desde el mismo día. Estuvo
arrancando en `reserved` con el argumento de que «la pregunta del día a día es
qué tengo reservado», y era peor de lo que parecía: **una lista que se abre
recortada no se lee como un filtro puesto, se lee como que no hay más reservas**.
Con la flota entregada y devolviendo, la pantalla decía «Ninguna reserva con este
filtro» teniendo trabajo dentro.

### Los filtros se RECUERDAN, y por eso tienen que decir que están puestos

Desde el 16 de diciembre de 2026 la lista de Reservas filtra por cliente, coche,
estado, estado de pago y rango de fechas, y **conserva el filtro al volver de una
ficha**. Lo pidió Dorel: «si me voy a una reserva y vuelvo que esté ahí el filtro
persistente». La aritmética está aparte y con tests en
`reservation-filter.util.ts`, por lo mismo que el calendario de disponibilidad:
un filtro mal calculado tiene la misma pinta que uno bueno.

- ⚠️ **`sessionStorage`, NO `localStorage`** (`core/state/session-memory.service.ts`,
  que desde el 17 de diciembre de 2026 es el **único** sitio del frontend que lo
  toca; `filter-memory.service.ts` se queda con lo que no es genérico: el espacio
  de nombres `filtros:` y la fusión sobre el valor por defecto). Un filtro que
  sobrevive al cierre del navegador hace que la lista parezca **vacía al día
  siguiente**, y eso no se lee como un filtro puesto: se lee como que no hay
  reservas. Es exactamente lo que acaba de contar el párrafo de arriba. Misma
  elección que `FormDraftService`, y por el mismo motivo.
  ⚠️ **Y lo guardado NUNCA se lee con `!!`.** Lo que vuelve lo escribió otra
  versión de la aplicación o alguien a mano: medido con su control, cuatro de
  seis valores basura —`"si"`, `1`, `{}` y la **cadena** `"true"`— pasarían por
  verdaderos. De ahí `leerBooleano()`, el gemelo del filtrado por tipo que el
  filtro ya hacía campo a campo.
- ⚠️ **Y la mitad que lo hace seguro es que se DIGA.** «Quitar filtros (3)» con
  el recuento de resultados al lado, visible **siempre** que haya filtro y no
  solo en el estado vacío. Sin eso, recordar el filtro es recrear el fallo que
  motivó abrir la lista en «Todas».
- ⚠️ **No se usa la URL**, que era la otra opción. La ficha vuelve con
  `router.navigate(['/reservations'])` en cuatro sitios y la edición en más: por
  la URL habría que tocar todas esas llamadas, y la primera que se olvidara
  perdería el filtro sin que nada lo dijera. La URL es lo que haría falta el día
  que un filtro tenga que poderse **compartir**.
- ⚠️ **Lo guardado no se cree a ciegas**: se funde sobre el valor por defecto
  aceptando solo las claves que éste declara y con su mismo tipo. Lo que vuelve
  de `sessionStorage` lo escribió una versión anterior de la aplicación —o
  alguien a mano—, y detrás hay un `.filter()` que decide qué reservas se ven.
- ⚠️ **El rango de fechas es SOLAPE y la pantalla lo dice.** «Qué tengo en estas
  fechas»: con contención, un alquiler del 28 de noviembre al 3 de diciembre
  desaparecería al pedir diciembre.
- ⚠️ **Las opciones de cliente y coche se DERIVAN de lo cargado**, no de las
  colecciones. Es el razonamiento de `invoiceKinds()`: una opción que no puede
  encontrar nada es un desplegable que miente.
- ⚠️ **Y el tope se explica, no se sube solo.** Cuando hay filtro puesto y queda
  cola por detrás, la pantalla lo dice. Subirlo al filtrar convertiría un filtro
  en una descarga de la colección entera sin que nadie lo pida.
- ⚠️ **En móvil, DOS parejas se quedan al lado y una se parte**
  (`.filter-row--pair`, 17 de diciembre de 2026). Lo que decide es lo que cabe
  dentro, no la simetría: un cliente es «Marius Ionescu Pavel» y un coche «Dacia
  Duster · 1234JKL», y un `<select>` **no puede partir su propia etiqueta** —o
  cabe, o se corta—, mientras que «Entregado» y «31/12/2026» miden lo que miden.
  Medido a 390 px: dos columnas de **172 px** con 8 px de hueco, y el campo de
  fecha gasta 44 de relleno —12 a la izquierda y los 2 rem que el calendario
  propio reserva a la derecha— antes de empezar a escribir. A **320 px** siguen
  cupiendo (137 px) sin desbordar nada.
  ⚠️ Y el modificador lleva **la clase base repetida** (`.filter-row.filter-row--pair`):
  suelto empata en (0,2,0) con `.filter-row` y ganaría por orden, así que bastaría
  mover el bloque para que dejara de aplicarse sin que nada fallara.
- **«Estado» pasó a «Estado reserva»** el mismo día, a petición de Dorel: al lado
  de «Estado de pago» en la misma fila, un «Estado» a secas no dice de qué.

⚠️ **Y de paso se arregló la DIRECCIÓN del tope, que recortaba por el lado que no
era.** `getReservations(tope)` ordenaba `asc` y limitaba, o sea que traía las N
reservas **más antiguas** — y la pantalla las reordenaba después para enseñar las
recientes primero. Pasados los 50 alquileres, lo nuevo habría dejado de salir y
el botón de «cargar más antiguas» no podría traerlo. Hoy la dirección sigue al
tope: con él `desc`, sin él `asc`, porque el calendario, Eventos y la ficha de un
colaborador llaman sin tope y lo que necesitan es un recorrido cronológico. **No
mordía todavía** —13 reservas en producción el 16 de diciembre de 2026— y por eso
se arregló: cuando empiece a morder, lo hará en silencio.

### El localizador: el número que el cliente tiene delante

`R-JTUE6U`, los seis primeros caracteres del id en mayúsculas. **No es un campo
nuevo** —la reserva no guarda ningún número— y no hacía falta inventarlo: ya lo
imprimen el justificante, el parte de inspección y el recibo
(`functions/src/documents/locator.ts`). Desde el 16 de diciembre de 2026 sale
también en la cabecera de la ficha, con su botón de copiar.

- ⚠️ **El rótulo es «Localizador» porque es el que va IMPRESO.** Dorel lo pidió
  como «número de reserva»; usar esa tercera palabra dejaría al operador y al
  cliente mirando el mismo número con dos nombres.
- ⚠️ **Se copia el localizador, nunca el id.** Seis caracteres no reconstruyen
  los veinte, y el id es el secreto del enlace corto `/d/r{id}`.
- ⚠️ **La fórmula estaba copiada a mano TRES veces en la app y con dos
  prefijos**: `R-` en el formulario de gastos (una de ellas **persistida** en
  `expenseSnapshot.locator`) y `#` en el buscador global — que enseñaba
  `#JTUE6U` del mismo alquiler cuyo papel dice `R-JTUE6U`. Hoy sale de
  `reservation-locator.util.ts`, gemela de la de functions y con los **mismos
  casos en los dos specs**, que es lo único que impide que diverjan.
- ⚠️ **Y el localizador entra en el buscador global.** Publicar un número que el
  propio buscador no encuentra —pegándolo entero, con su `R-`— es peor que no
  publicarlo.

### «Datos de la reserva»: el asistente llega al paso del cliente de un salto

Entrando desde la ficha de un coche, el asistente fija el coche, busca y **salta**
al paso del cliente; la cinta que dice qué coche se fijó vive dentro del paso de
fechas y desaparece. El operador se encontraba «Seleccionar cliente» sin una sola
pista de qué reserva estaba haciendo. Lo pidió Dorel para atender al teléfono:
«para que de una lectura le pueda responder al cliente con él delante».

`features/reservations/components/reservation-draft/` lo pinta, y **no calcula
nada**: recibe cifras ya resueltas por los getters del asistente, que salen de
`resolveRentalPrice()`. Si alguna se calculara allí habría dos respuestas para el
mismo euro en la misma pantalla, y la de abajo es la que acaba en el contrato.

⚠️ **Y el bloque DICE que el total puede bajar.** El descuento de fidelidad
depende del cliente, que es justo lo que falta por elegir: un precio que se dicta
por teléfono y luego cambia es peor que no haberlo dado.

⚠️ **Se pliega, y se recuerda durante la sesión** (17 de diciembre de 2026, clave
`panel:reservation-draft`). Tres cosas suyas que no son adorno:

- **Nace DESPLEGADO.** Plegado por defecto devolvería la pantalla a lo que este
  bloque vino a arreglar —«Seleccionar cliente» sin una pista de qué reserva es—
  para quien no sabe que esto se despliega. Lo pliega quien ya lo ha leído.
- **Una sola clave para todo el asistente, no una por reserva.** Plegarlo es
  decir «esto ya me lo sé», no «esto de esta reserva ya me lo sé».
- ⚠️ **El `<h2>` ENVUELVE al botón**, que es el patrón de acordeón de ARIA: el
  contenido de un `<button>` es contenido de frase y un encabezado no lo es, así
  que con el `<h2>` dentro el HTML deja de ser válido. Y la banda entera es la
  zona pulsable —45 px de alto—, porque con el pulgar un chevron de 14 px en la
  esquina no se acierta. El chevron sigue la convención de la casa: **abajo
  abierto, derecha cerrado**, la misma que `.money-detail-toggle` en la ficha de
  la reserva.

### La pestaña del cliente no puede decir «Backoffice»

`index.html` es una cáscara única para las **cuatro** rutas de cliente, así que
su `<title>`, su `og:title` y el `name` del manifiesto los lee quien va a pagar.
Decían «VELTO MOBILITY · Backoffice». El título por pantalla vive hoy en
`Route.title` **como clave i18n** y lo resuelve `TituloDeLaPantalla`
(`core/routing/title.strategy.ts`); la cáscara se queda con la marca a secas,
porque es lo que se ve antes de que Angular arranque.

⚠️ **Y lo vigila `scripts/comprobar-cascara.js`, colgado de `build`** —no del
workflow, que `firebase init hosting:github` reescribe sin avisar—. Ninguna de
las comprobaciones que ya había mira esos dos ficheros: ni el build, ni el lint,
ni los tests, ni `i18n:audit`, ni `css:audit`. Sin él, «acordarse» volvía a ser
el único mecanismo.

⚠️ **El `og:*` NO se puede hacer por ruta**, y conviene saberlo para no
intentarlo: no hay SSR ni prerender y `firebase.json` reescribe `**` a
`index.html`, así que el rastreador lee siempre el mismo HTML. Un `Meta` de
Angular parecería arreglarlo y no arreglaría nada — **el rastreador de WhatsApp
no ejecuta JavaScript**. Medido el 17 de diciembre de 2026: siete rutas
—`/`, `/index.html`, `/dashboard`, `/pay/<id>`…— devuelven el **mismo md5** y
los mismos 13.121 bytes. Eso tiene un uso práctico: para probar la tarjeta sin
enseñarle a nadie un enlace de cobro, vale `/dashboard`.

⚠️ **Y la tarjeta NO salía, por un motivo que no era ése.** Hasta las 12:40 UTC
del 17 de diciembre de 2026, producción servía
`og:image="assets/brand/logo-on-light.svg"`: **relativa y en SVG**, y WhatsApp
no acepta ninguna de las dos. Leída desde `/pay/<id>`, una ruta relativa
resuelve a `/pay/assets/brand/logo-on-light.svg`, que el catch-all contesta con
**200 `text/html`** y la aplicación dentro. O sea que el rastreador pedía una
imagen y recibía una página. El arreglo es de dos días antes y tardó en llegar
por lo del cron que reconstruye desde `master`.

⚠️ **El bloque estaba a CUATRO etiquetas donde el escaparate tiene doce**, y
eso no solo afea la tarjeta: la nota de `web/src/layouts/Base.astro` ya avisaba
de que algunos rastreadores leen `og:image:secure_url` y **no** `og:image`, y la
que no esté «se queda sin tarjeta». Hoy están las doce, con las medidas leídas
del **IHDR del PNG servido** (1200×630) y no copiadas: un valor inventado ahí se
lo cree el rastreador y recorta.

⚠️ **`og:url` NO se declara, y `comprobar-cascara.js` lo IMPIDE.** Es el error
natural de quien venga a «completar» el bloque. La cáscara es **un solo
documento** para los dos entornos y las cuatro rutas de cliente, así que una
canónica fija apuntaría todos los enlaces de pago a la misma dirección: el
rastreador la trata como canónica, vuelve a pedir ESA y lee su tarjeta. Cuando
falta, Meta la infiere de la URL pedida, que es justo lo que aquí interesa. El
guardia exige además `og:title`, `og:description`, `og:image:secure_url` y las
dos medidas — **probado con su control**: pasa limpio y falla quitando cada una
y colando `og:url`.

⚠️ **Lo que sigue SIN medir es si Meta obedece el `X-Robots-Tag: noindex`** que
el backoffice manda en todo. Su documentación no lo menciona ni una vez —habla
solo de `robots.txt`— y MDN la atribuye a Google, Yahoo y Bing. **La pone
Firebase, no Cloudflare** (comprobado contra el `.web.app`, que no lo lleva
delante), así que si algún día hay que acotarla se hace en `firebase.json`. No
se toca a la ligera: hoy es lo único que mantiene el backoffice fuera de Google,
porque el `robots.txt` servido lleva el `Allow: /` de Cloudflare por delante.

⚠️ **Y la tarjeta la compone el MÓVIL DEL REMITENTE antes de enviar**, no un
servidor. Dos consecuencias prácticas: un mensaje enviado sin esperar al
recuadro sale sin ella **para siempre** —el destinatario no puede recuperarla—,
y WhatsApp cachea el resultado **por URL** entre 7 y 30 días, así que una URL
que ya falló no sirve para volver a probar. Lo que se descartó midiendo, para
que nadie lo vuelva a mirar: cloaking por user-agent, reto de Cloudflare,
redirecciones, `Content-Type`, compresión, `Range`, lentitud (0,040–0,053 s) y
`<head>` partido por el minificador.

## Continuidad: copias, emergencia y una sola cuenta

Tres documentos que no son de código y que conviene conocer antes de tocar nada
que afecte a producción:

- [docs/copias-de-seguridad.md](docs/copias-de-seguridad.md) — qué está
  protegido y cómo se restaura. Copias diarias y semanales, PITR, protección
  contra borrado y versionado de Storage están **activados en los dos
  proyectos** desde el 11 de septiembre de 2026.
- [docs/emergencia.md](docs/emergencia.md) — el sobre: cómo seguir alquilando
  sin la aplicación, qué parar y a quién llamar.
- [docs/dmarc.md](docs/dmarc.md) — el procedimiento para endurecer el DMARC del
  dominio, paso a paso y con calendario.

⚠️ **Los dos dominios tienen DMARC en `p=none`, que NO protege de nada**: solo
pide informes. Por ese dominio salen contratos para firmar y facturas con un
número de cuenta, así que mientras siga en `none` **cualquiera puede mandar un
correo que diga venir de `@veltomobility.com`** y a quien lo reciba no le saltará
nada. Lo que lo impide es `p=quarantine` y después `p=reject`.

⚠️ **Y el paso previo no se puede saltar: hay que mirar los informes.** El
reenvío **rompe SPF por diseño**, así que un dominio puede estar pasando DMARC
hoy gracias a SPF y romperse el día que se endurece; lo que hay que confirmar en
el panel de Cloudflare es que todo lo legítimo pasa por **DKIM**, que sí
sobrevive al reenvío.

⚠️ **Restaurar un estado anterior reintroduce números y huellas ya consumidos.**
Si se restaura la copia del día 15 el día 20, las facturas de esos días
desaparecen de Firestore pero **existen**: el cliente tiene su PDF y la AEAT su
registro con su CSV. El contador vuelve atrás y la siguiente factura reutiliza un
número ya emitido. Ante una pérdida de datos con facturas emitidas, lo primero es
**parar la emisión**, no restaurar.

⚠️ **`veltorent@gmail.com` es el único propietario de los dos proyectos y el
único usuario de la aplicación.** Si esa cuenta se pierde no hay forma de entrar,
restaurar ni desplegar. Está anotado como la primera acción pendiente del sobre;
mientras siga así, cualquier plan de recuperación depende de una sola persona.

⚠️ **En producción, nunca `--only functions` a secas.** Hay **35** desplegadas y
faltan **las cinco** de la AEAT. Medido el **7 de noviembre de 2026** con
`functions:list --project prod --json`, comparando los **nombres** y no la cifra
— que es lo que distingue qué falta de cuántas hay.

⚠️ **Desde el 1 de diciembre de 2026 eso ya no depende de acordarse, y son dos
capas.** Dorel lo pidió así al aparcar VeriFactu: *«protege para que no se suban
las funciones por error»*.

1. **Las cinco de la AEAT no existen en el manifiesto de producción.**
   `index.ts` las exporta como `undefined` cuando `GCLOUD_PROJECT` es
   `rentalcar-veltomobility`, y el cargador de `firebase-functions` solo recoge
   funciones con `__endpoint`, así que se las salta sin ruido. ⚠️ **Esa variable
   es lo ÚNICO con identidad que llega al DESCUBRIMIENTO**: los
   `functions/.env.<projectId>` se cargan **después** (`prepare.js` llama a
   `loadCodebases()` antes que a `loadUserEnvs()`), así que
   `VELTO_VERIFACTU_ENABLED` no vale como guardián. Y la comparación va contra
   el **projectId**, nunca contra el alias `prod`.
   ⚠️ **El modo de fallo es «no protege», jamás «borra las de desarrollo»**: sin
   `GCLOUD_PROJECT`, el `===` es falso y las cinco se exportan. La dirección
   contraria las haría desaparecer del manifiesto de desarrollo en silencio, y
   el siguiente despliegue **las borraría**. Lo fija el cuarto caso de
   `aeat-fuera-de-produccion.spec.ts`.
   **Medido contra el manifiesto real**: 40 endpoints con `velto-store` y
   **35 sin ninguna de la AEAT** con `rentalcar-veltomobility`.
2. **`npm run deploy:prod:functions` ya no es `--only functions` a secas**, que
   era el cañón cargado: bastaba ese script para crearlas. Ahora exige nombres
   (`-- generateContractPdf documentLink`) y si no se los das, se niega y
   explica por qué. El otro motivo es la cuota de CPU de Cloud Run, que tumba
   un despliegue completo.

⚠️ **Y el manifiesto deja de ser idéntico entre entornos.** La técnica de «si
sale igual, no cambia nada de lo que se despliega» que este fichero usa para dar
un cambio por bueno pasa a ser **por proyecto**: 40 en desarrollo y 35 en
producción. Quien compare los dos dará por roto un cambio correcto.

> Aquí ponía **31**, y que **28 corrían código viejo** con un guion pendiente.
> Las dos cosas habían caducado: el guion se cerró entero el 5 de octubre
> —24 functions en 13 órdenes, cero fallos de cuota— y `trackWebVisit` se creó
> ese día, que es la que faltaba para llegar a 32. Tercera vez que una cifra
> escrita a mano en este fichero envejece; lo que vale sigue siendo la
> comparación de nombres, y se saca así:
>
> ```bash
> npx firebase functions:list --project prod --json > fn.json
> # y comparar contra los `export … from` de functions/src/index.ts
> ```
>
> ⚠️ **Ojo con esa comparación**: un regex sobre `export { … } from` se traga
> los **comentarios** escritos dentro de las llaves y los cuenta como functions
> —salieron 41 donde hay 37—. Lo que delata el fallo es que los sobrantes
> llevan `//` dentro. Y por el otro lado se queda **corto**: quitando los
> comentarios de bloque antes que los de línea salen **24**, porque un `//` que
> contenga `/*` abre un bloque falso. Las dos veces la cifra es creíble. Lo que
> no falla es el manifiesto de descubrimiento, que las enumera.

El guion por tandas, que vale como plantilla para el siguiente, está en
[docs/despliegue-produccion.md](docs/despliegue-produccion.md): lo que cambia
cada vez es **qué functions llevan código nuevo**, y eso se mide recorriendo el
grafo de imports desde lo que se tocó.

⚠️ **Y las TRES públicas que escriben necesitan HOSTING además de la function.**
Sus rewrites —`/api/solicitud`, `/api/contacto` y, desde el 19 de octubre de
2026, `/api/pagar-senal`— viajan con el hosting, no con las functions: sin ellos
la petición cae en el catch-all de la web y devuelve HTML donde se esperaba
JSON, así que el visitante escribe seis líneas y ve un fallo de red. Es la
lección de `/d/**`, que estuvo escrita sin desplegar. **Los cuatro primeros
están puestos desde el 5 de octubre** y el de la señal también: aquí ponía que
estaba «solo en desarrollo, porque en producción esa vía está apagada», y era un
razonamiento equivocado además de un dato falso. ⚠️ **`firebase.json` es un solo
fichero para los dos proyectos, así que un rewrite no sabe de entornos**: entra
en los dos en cuanto se despliega hosting, lo lleve encendida la function o no.
Medido el 9 de noviembre de 2026 contra `veltomobility.com`. Se comprueban como
dice la sección de Cloud Functions: lo que delata uno ausente es `200 text/html`.

⚠️ **Y en desarrollo tampoco, aunque allí estén todas.** Con 38 functions, un
`--only functions` que las toque todas **agota la cuota de CPU de Cloud Run**:
medido el 28 de septiembre de 2026, entraron 15 y fallaron 19. Ver la nota de la
cuota arriba — hay que ir por tandas de dos o tres, y las últimas de una en una.

## Deuda técnica conocida

- **Redsys funciona de extremo a extremo** desde el 31 de agosto de 2026: probado contra la
  pasarela de test y **con dinero real en producción** (10 €, código de autorización
  379521). El webhook recibe, valida la firma y escribe el resultado.
  ⚠️ **El comercio PRESTADO se retiró el 9 de noviembre de 2026, y con él la última
  pieza que no era de VELTO.** Redsys concedió el alta de producción y los dos entornos
  cobran ya con el comercio **propio** —`370770240`, terminal `001`— con `test` en
  desarrollo y `live` en producción; el `361040215` prestado, terminal `1`, que llevaba
  cobrando desde el 31 de agosto, ya no está en ninguna parte. Se cambiaron **tres líneas
  y no una** —comercio, terminal y clave—, que es lo que impide que las firmas salgan con
  la clave de uno y el código de otro y la pasarela conteste `SIS0042`, que se lee como
  «la clave está mal».
  ⚠️ **Y ahora los dos entornos comparten el CÓDIGO de comercio**, así que lo único que
  separa un cobro de prueba de uno real son `REDSYS_ENVIRONMENT` y qué versión del secret
  tenga cada proyecto. Antes el número los distinguía de un vistazo en cualquier log.
  ✅ **Y el DINERO ya se movió: el primer cobro real con el comercio propio es del 1 de
  diciembre de 2026.** Lo confirmó Dorel —«primer pago en producción ya está realizado
  todo con éxito»— y se midió donde se puede medir: un `POST` a
  `redsysNotificationWebhook` desde **`195.76.9.187`** con
  `User-Agent: Java/1.8.0_441` —el servidor de Redsys, no un navegador—, respondido
  **200 en 2,74 s**. ⚠️ **Lo único que sigue sin ejercitarse en `live` es la
  DEVOLUCIÓN**, y no es un detalle de calendario: se lee con un rango de respuesta
  **distinto** (`0900`–`0999`), que es justo la trampa que ya hizo que una devolución
  correcta pareciera un error.
  ⚠️ **Lo desplegado está medido.** Las cuatro
  functions llevan el comercio, el terminal y el secret v3 —comprobado con
  `functions:list --json`, no a ojo— y producción sigue con 35. El procedimiento, las seis
  operaciones de test y la trampa de la clave —llega con una barra inicial que se pierde
  al copiarla, y sin ella son 23 bytes donde 3DES pide 24— están en
  [docs/tpv-bbva.md](docs/tpv-bbva.md) § 3 bis.
  ⚠️ **Y una DENEGACIÓN a propósito prueba gratis todo menos la captura**, que es la
  lección del 9 de noviembre de 2026: Dorel recorrió el flujo público de producción con
  una tarjeta que sabía denegada y el cobro quedó con `Ds_Response: 9673` y
  **notificación recibida en el mismo minuto**, comercio `370770240`, terminal `001`,
  `Pendiente` y pagado 0,00 €. Eso acredita el formulario firmado, la pasarela real, la
  **URL de notificación en `live`** —que este fichero daba por no comprobable sin
  cobrar—, que la firma cuadra en los dos sentidos (con la clave mal, `SIS0042` llega
  antes de la pantalla de la tarjeta; y el webhook valida antes de escribir) y que la
  rama de «no aprobado» no toca `paidAmount` ni manda Telegram. Lo que **solo** prueba un
  cargo real: una autorización `0000`–`0099`, el aviso de cobro y la **devolución** con
  el comercio nuevo. Para la próxima integración, la denegación va primero y no última.
  ⚠️ **Y la pantalla pública del móvil ya se ha registrado sola, en desarrollo.** Aquí
  ponía que «todavía no hay un pago por esa vía que se haya registrado solo» desde que
  perdió un cobro real el 4 de septiembre (F-32). Dejó de ser cierto el 2 de noviembre:
  pre-reserva en `dev.veltorent.com`, «Pagar la señal», 50 € pagados en la pasarela, y la
  aplicación se enteró **sin que nadie abriera el panel**. Una vía de cobro no está
  probada hasta que alguien paga por ella y la aplicación se entera sin ayuda — y ésta ya
  lo está en el entorno donde se puede probar con dinero de mentira.
  ⚠️ **Y ahí ponía «en producción esa vía sigue apagada», que es FALSO desde el 9 de
  noviembre de 2026**: está encendida, y ese mismo día se recorrió entera en producción
  con una tarjeta denegada. Lo único que no se ha hecho por ella con dinero real es
  cobrar.
- **Los cargos extra que la fianza no cubre quedan pendientes**, no cobrados. Antes nacían
  `paid` sin cobrarse y el exceso desaparecía (M-33). El reparto vive en
  `distributeRetentionAcrossCharges`, con tests.
  ⚠️ **`extrasTotal` es lo COBRADO, no lo que el cliente debe.** Pintarlo bajo la etiqueta
  «Cargos extra» ponía «0,00 €» con 145 € pendientes tres líneas más abajo (F-34). Para la
  deuda están `extrasRequired` (devengado) y `extrasPending`. Y **cerrar la reserva no los
  cobra ni los perdona**: `canCloseReservation()` no los mira, así que la pantalla pregunta
  antes con el importe delante.
- ⚠️ **`reservation.paymentSummary` es una COPIA, y las copias se quedan viejas.** La fuente
  de verdad del dinero es la colección `payments`; el resumen guardado en la reserva se
  escribe en ciertos momentos y **no falla cuando está desfasado: responde `0`**. Al añadir
  `extrasRequired`/`extrasPending`, una reserva anterior siguió enseñando «0,00 €» con 145 €
  pendientes. Si una pantalla necesita una cifra fina, que la **derive** con
  `calculateReservationPaymentSummary(payments, reservation)` en vez de leer la copia. Y al
  añadir un campo al resumen, mételo también en la comparación de
  `reconcileAfterExternalPayment()`, o la copia no se pondrá al día nunca: el resto cuadra.
- ~~Sin lint.~~ **Existe desde el 22 de septiembre de 2026** y está documentado
  arriba (`npm run lint`). La línea se quedó aquí tres semanas contradiciendo a
  su propio fichero: una lista de deuda técnica que no se tacha deja de leerse.
- `deploy.log` y `test-contract-{en,es,ro}.pdf` están en `.gitignore` y **ya no están en el
  índice** (comprobado con `git ls-files` el 7 de septiembre de 2026). La trampa que los
  puso aquí sigue siendo cierta para el siguiente: ignorar un fichero no deja de seguir uno
  ya seguido, hace falta `git rm --cached`.
- `CREDENTIALS.md` **sí está** en `.gitignore`, junto a `*.p12`, `*.pfx`, `*.key` y
  `cert.b64`.
- ⚠️ **El ESTADO del coche no decide la disponibilidad; las fechas sí.**
`fleetAvailability()` en `vehicle-availability.util.ts` es la única autoridad
sobre lo que el estado permite, y solo aparta `out_of_service`. Un coche
`rented` está fuera **ahora**, no en las fechas que se piden: quien contesta es
el cruce con las reservas que bloquean.

Salió en producción el 21 de septiembre de 2026: un coche alquilado hasta el 26
se ofrecía como «El vehículo no está disponible en la flota» al pedirlo para el
1 de octubre, cinco días después. Y se veía en **todos** los coches en curso,
porque el estado **sí se mueve solo**: lo pone `rented` el parte de entrega y lo
devuelve el de devolución (`inspection.service.ts`). Es decir, durante todo un
alquiler el coche estaba inalquilable para cualquier fecha futura.

⚠️ **La devolución no resucita lo que alguien apartó** (`statusAfterReturn()`).
Ponía `available` a secas, así que un coche marcado «Fuera de servicio» o «En
taller» durante el alquiler —que es cuando se rompen— volvía a la flota solo por
terminar el parte. Ahora `maintenance` y `out_of_service` se respetan.

⚠️ **Y las dos autoridades discrepaban**, que es lo que lo hacía difícil de ver:
`searchAvailability()` miraba el estado y `checkVehicleAvailability()` —el que
de verdad guarda la creación— **no lo miró nunca**. El asistente escondía un
coche que el servicio habría dejado reservar.

⚠️ **En mantenimiento se ofrece y se AVISA**, no se esconde. Quien atiende con
el cliente delante tiene que poder decidir, y lo que no puede es no saberlo.

⚠️ **La ITV y el seguro AVISAN y no bloquean, y esa raya se ha movido DOS
veces.** Las dos las pidió Dorel y las dos están escritas aquí, porque lo que
se repite es la pregunta:

| | qué hacía | quién |
|---|---|---|
| hasta el **21 sep 2026** | avisaba | — |
| del 21 sep al **1 dic 2026** | **bloqueaba** | *«que yo no pueda alquilar el coche pasada esta fecha hasta no hacer la itv»* |
| desde el **1 dic 2026** | avisa, **en rojo** | *«no bloqueamos por algo que a futuro se resuelve en una hora. que la gente reserve y luego ya yo pasaré la itv o pagaré el seguro renovado… no tiene sentido bloquear ni backoffice ni pública. avisar sí, con rojo»* |

⚠️ **Y lo que sustituye al bloqueo es `vehicleBlocks`**, que es el mecanismo que
él mismo describió: *«cuando caduca la itv, yo pongo un recordatorio y al mismo
tiempo bloqueo el día para esto»*. Apartar el día en que el coche va al taller
es una decisión por fechas; un papel caducado es un trámite pendiente. No son lo
mismo y ahora no se confunden.

⚠️ **Lo que NO cambió ninguna de las dos veces es la aritmética.**
`papelCaducado()` —antes `blockingMaintenance()`— es lo único del repositorio
que compara el vencimiento contra la fecha de **DEVOLUCIÓN** y por días. Con la
ITV caducando el 10 de octubre, un alquiler del 1 al 5 no tiene nada que decir y
uno del 8 al 12 sí, porque los días 11 y 12 el coche estaría en la calle sin
ella. Mirando solo el día de hoy —que es lo que hace el aviso genérico
`maintenanceOverdue`— se pierde justo esa distinción. Y **por días**, no por
instantes: devolver el día 10 a las diez de la mañana no es circular sin ITV.

⚠️ **El ROJO lo decide `avisoDeCoche()`, y solo lo encienden la ITV y el
seguro.** `PAPELES_DE_CIRCULACION` —antes `BLOCKING_MAINTENANCE_TYPES`— sigue
existiendo para eso. Pintando en rojo cualquier `warningMessage`, el coche en
taller y el cambio de aceite salen igual de alarmados que un coche sin ITV, y
una alarma que cubre todo deja de leerse: es el mismo fallo que ya se pagó en el
correo de las 9:00 y que `digest-email.spec.ts` vigila con su control.

⚠️ **Lo que se PIERDE hay que decirlo, porque no es poco.** La entrega era el
último portón —`completePickupInspection()` lanzaba, por delante de
`canWithException`— y el único punto que se enteraba de una ITV escrita
**después** de crear la reserva: una reserva de agosto para octubre con la fecha
puesta en septiembre. A partir de aquí, lo único que separa un coche sin papeles
de uno con ellos son el aviso rojo del buscador, el de la ficha y el correo de
las 9:00. Por eso el `bloquea` del correo se **retextuó** en vez de borrarse: es
lo que sigue separando la ITV del aceite.

⚠️ **Y el aviso del correo tuvo que cambiar por el OTRO lado.** Decía «este coche
no se puede alquilar hasta pasarla», y desde que la aplicación tampoco lo impide
esa frase volvió a quedarse sin respaldo — la misma trampa que ya tuvo cuando lo
decía de un cambio de aceite. Hoy dice «el coche saldría sin ella», que es lo que
de verdad pasa.

### Apartar días de un coche: `vehicleBlocks`

Lo pidió Dorel el 1 de diciembre de 2026: *«si tengo no disponible un coche
durante 3 días a futuro, por un mantenimiento o algo, no sé cómo marcar aquellos
días sin paralizar por el estado de mantenimiento todo el alquiler de este
coche»*. Se marcan en el calendario de la ficha del coche —pestaña **Reservas**—
y un botón los aparta.

⚠️ **Lo que hay hoy no sabía decirlo, y las tres salidas eran las tres malas.**
Medido en el código, no supuesto:

| intento | qué hace de verdad |
|---|---|
| una **reserva ficticia** | necesita un **cliente** ficticio, que entra en la lista y en cada `clientSnapshot`; después el resumen de las 9:00 anuncia una entrega que nadie va a hacer y el aviso de las 10:00 **redacta un WhatsApp de prórroga** a ese cliente inventado |
| `status: 'maintenance'` | en el backoffice **no bloquea** —se ofrece con aviso— y en la web **quita el coche del escaparate** (`PUBLIC_UNAVAILABLE_STATUSES`): desaparecen su ficha y su posicionamiento, con los tres días y con los trescientos |
| `status: 'out_of_service'` | bloquea en **todas** las fechas |

⚠️ **Y el estado no sobrevive a un alquiler**: el parte de entrega lo pone
`rented` y `statusAfterReturn()` lo devuelve a `available`. El estado es un hecho
de **hoy**; esto es una intención a **futuro**.

Las decisiones que no son adorno:

1. ⚠️ **El fin (`to`) es INCLUSIVO, y está escrito en el modelo** porque en este
   repositorio convive la convención contraria: `widenToFullDays()` usa el fin
   exclusivo, y esa diferencia ya costó un día de alquiler **dos veces**. La
   conversión a la ventana de la web —`{inicio, fin}` con fin exclusivo— se
   escribe **una sola vez**, en `ventanaDeBloqueo()`.
2. ⚠️ **`from` y `to` se escriben con `Timestamp.fromDate()`, nunca con
   `toTimestamp()`.** Aquél devuelve un **mapa** y Firestore ordena por tipo
   antes que por valor: con él, un `where` de rango devolvería cero documentos
   sin un solo error. Es lo que dejó el resumen diario dos meses sin entregas.
3. ⚠️ **Son CUATRO los consumidores** y ahí está todo el riesgo:
   `checkVehicleAvailability()` —que cubre de una vez crear, prorrogar y el
   commit—, `searchAvailability()`, `occupiedDays()` del calendario y
   `ventanasOcupadas()` en `functions/src/public/api.ts`, que cubre los tres
   caminos de la web. Enseñárselo a tres de los cuatro es exactamente cómo la
   ITV acabó bloqueando en el backoffice y no en la web.
4. ⚠️ **La regla vive en un util puro con tests y está DUPLICADA** en
   `functions/src/public/vehicle-block.ts`, como el IVA y la curva. La web no
   necesita tercera copia: su calendario pinta el `Set` que le da la API.
5. ⚠️ **El motivo NO sale a internet.** La API devuelve días; por qué un coche
   está apartado es asunto de la agencia.
6. ⚠️ **Un bloqueo no se pone encima de una reserva que bloquea**, y una reserva
   sobre un bloqueo se rechaza **sin excepción de workflow** — no porque sea
   ilegal como la ITV, sino al contrario: un bloqueo es una nota suya y lo que
   corresponde es borrarlo de un clic.
7. ⚠️ **En el calendario `apartado` es un estado PROPIO**, ámbar y no rojo. Los
   dos impiden elegir el día, pero uno lo ocupa un cliente y el otro lo apartó
   la agencia: pintados iguales no hay forma de saber cuál se puede deshacer,
   que es justo la pregunta delante del calendario.
8. ⚠️ **`rented_by_owner` NO es un alquiler de Velto.** Lo explicó Dorel: *«un
   coche de un colaborador se puede alquilar por cuenta del cliente porque el
   coche es suyo, o me puede decir de tal fecha a tal fecha lo tiene un amigo
   mío alquilado y yo no pinto nada en esto»*. Ahí no hay contrato nuestro, ni
   precio, ni filas de cobro, porque no hay ningún euro de Velto. Lo que **no**
   existe, y es deliberado, es un «lo alquilo yo sin reserva»: eso sí sería
   dinero fuera de los libros, y para «se lo lleva sin pagar» está la entrega a
   crédito.
9. ⚠️ **Borrar lo puede cualquier autorizado**, al revés que el resto de esa
   sección de `firestore.rules`. Si quien aparta unos días por error no los
   puede soltar, el coche se queda sin alquilar hasta que aparezca un
   administrador — que es lo que lleva a inventarse una reserva ficticia.
10. ⚠️ **El calendario emite `rangeChanged` además de `rangePicked`**, y hace
    falta: `pickDay()` se niega a cerrar un rango de cero días —un alquiler son
    bloques de 24 h— pero apartar **un solo día** es el caso más normal del
    taller. Quien aparta lee `hasta ?? desde`.

⚠️ **El recordatorio ya existía y no hizo falta construirlo.** El correo de las
9:00 (`sendDailyDigest`, desplegado en los dos proyectos) lista los vencimientos
de la flota con **30 días** de antelación, y la pantalla de Eventos los deriva
con `DEFAULT_EVENT_HORIZON = 7`. Lo que faltaba no era el aviso: era que el
aviso tuviera consecuencias.

✅ **Dos operadores reservando el mismo coche: CERRADO por decisión de Dorel**
  del 9 de octubre de 2026 —«nunca se va a dar, lo puedes dar por válido por mi
  parte»—, y tiene razón por donde importa: es el **único usuario** de la
  aplicación, así que el escenario pide dos personas que no existen. No se
  reabre como fallo. ⚠️ **Y su condición viaja con ella: el día que entre a
  trabajar un segundo operador, esto vuelve a la lista.**

  Queda el diagnóstico, que sigue siendo cierto: la disponibilidad se consulta y
  se escribe después, y entre medias cabe otra reserva. **No se puede cerrar
  desde el cliente** —el SDK web no permite consultas dentro de una transacción,
  solo lecturas por id—, así que haría falta una Cloud Function, donde el admin
  SDK sí admite `transaction.get(query)`. Y la mitigación ya está puesta: se
  comprueba otra vez a ras del `commit`, que deja la ventana en milisegundos.

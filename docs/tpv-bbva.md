# Alta del TPV Virtual de BBVA (PayGold)

Qué pide el banco, dónde está cubierto y qué falta. Escrito el 2 de octubre de
2026 al preparar la solicitud.

> ⚠️ **Esto lo ha redactado un programador, no un abogado.** Los artículos
> citados están comprobados contra la norma, pero la revisión legal sigue
> pendiente y está anotada como tal en el traspaso de sesión.

---

## 1. Qué es PayGold y por qué encaja aquí

PayGold es el producto de **pago por enlace** de Redsys que BBVA revende: el
comercio genera un enlace o un QR y se lo manda al cliente por SMS, correo o
WhatsApp, y el cliente paga en la pasarela del banco. No hace falta carrito ni
tienda online.

Es exactamente lo que Velto hace desde el 2 de octubre de 2026: el operador
pulsa «Cobrar la señal» en la ficha de una solicitud y manda el enlace
`/pay/{id}` por WhatsApp.

⚠️ **Hoy ese enlace NO es PayGold.** Lo que hay montado es el **TPV Virtual por
redirección** con un formulario propio: la aplicación genera la petición
firmada y la pantalla `/pay/:id` publica el formulario contra
`sis.redsys.es/sis/realizarPago`. PayGold haría que **Redsys** mandase el SMS o
el correo con su propio enlace, usando `Ds_Merchant_Customer_Mobile` y
`Ds_Merchant_Customer_Mail`.

Las dos cosas funcionan. La diferencia práctica, para decidir:

| | Lo que hay hoy | PayGold |
|---|---|---|
| Quién manda el enlace | Velto, por WhatsApp | Redsys, por SMS o correo |
| Qué ve el cliente | Una pantalla de Velto y luego el banco | Directamente el banco |
| Dominio del enlace | el del backoffice | el de Redsys |
| Trabajo pendiente | ninguno | integrar la petición PayGold |

**PayGold no sustituye a lo que hay: lo complementa.** Si lo que se quiere es
mandar por WhatsApp —que es el canal de esta empresa—, lo de hoy ya sirve y el
alta del TPV Virtual es lo único que hace falta.

---

## 2. Requisitos del banco sobre la web, y dónde están cubiertos

Lo que la entidad revisa antes de aprobar el alta:

| Requisito | Dónde está | Estado |
|---|---|---|
| Identificación completa del titular: razón social, NIF y domicilio | [`/aviso-legal`](https://veltomobility.com/aviso-legal), enlazado en el pie de todas las páginas | ✅ |
| Condiciones generales de contratación | [`/condiciones`](https://veltomobility.com/condiciones) | ✅ |
| **Política de cancelaciones, devoluciones y reembolsos** | [`/devoluciones`](https://veltomobility.com/devoluciones) | ✅ *(nueva, 2 oct 2026)* |
| **Derecho de desistimiento** | `/devoluciones#desistimiento` | ✅ *(nueva)* |
| Política de privacidad y cookies | [`/privacidad`](https://veltomobility.com/privacidad) | ✅ |
| Descripción del servicio y precios **con impuestos** | portada, `/flota`, ficha de cada coche | ✅ |
| Moneda | declarada en `/devoluciones#pagos` y en `/aviso-legal#pagos` | ✅ |
| Medios de pago aceptados | `/devoluciones#pagos` | ✅ |
| **Qué se paga con tarjeta** | [`/aviso-legal#pagos`](https://veltomobility.com/aviso-legal#pagos) | ✅ *(nueva, 17 oct 2026 — es la que falló)* |
| Datos de contacto y atención al cliente | [`/contacto`](https://veltomobility.com/contacto), con horario | ✅ |
| Nombre del comercio **y del titular** en la portada y **en la página de pago** | pie de la web y pie de `/pay/:id` | ✅ *(nueva)* |
| **Política de devoluciones enlazada desde la página de pago** | pie de `/pay/:id`, vía `VELTO_WEB_BASE_URL` | ✅ *(17 oct 2026 — estaba vacía en producción)* |
| HTTPS en todo el sitio | Firebase Hosting | ✅ |
| Entorno de pruebas superado antes de pasar a producción | `REDSYS_ENVIRONMENT=test` en desarrollo | ✅ |

### 2 bis. El rechazo del 17 de octubre de 2026, y qué faltaba de verdad

BBVA tumbó el alta con un motivo de una línea:

> En el aviso legal indicar lo que se pagará mediante tarjeta.

⚠️ **La información estaba escrita, pero en la página equivocada.** Las dos
filas de arriba —moneda y medios de pago— la daban por cubierta porque vivía en
`/devoluciones#pagos`. El banco la quiere en el **aviso legal**, que es la
página que identifica al prestador y la primera que abre un revisor.

⚠️ **Y el aviso legal decía lo contrario.** Su sección «Qué se ofrece aquí»
llevaba escrito, en negrita: *«No se contrata ni se paga desde aquí»*. O sea
que el revisor entra a aprobar una pasarela de pago y encuentra una declaración
de que ahí no se paga. La frase era cierta en lo que negaba —esta web no tiene
carrito, nadie teclea una tarjeta en `veltomobility.com`— y falsa en lo que
daba a entender: Velto cobra con tarjeta desde el 31 de agosto de 2026, sobre
un enlace `/pay/:id` que manda la agencia.

**Lo que se hizo:** sustituir esa frase por «No tiene carrito de compra» más un
párrafo que remite al bloque nuevo, y añadir `#pagos` con los cinco conceptos
que se cobran, la moneda, los impuestos, la pasarela y el 3-D Secure. Cada
línea contrastada contra el código, no contra lo que convendría cobrar.

⚠️ **De paso salió a la luz un tope que ninguna página decía**:
`suggestInitialPayment()` termina en `Math.min(propuesta, precio)`, así que un
alquiler de 20 € pide 20 € de señal y no 25. Las dos páginas decían «25 € si el
alquiler cuesta menos de 50 €» a secas. Ahora dicen «y nunca más que el propio
alquiler».

⚠️ **El domicilio del aviso legal tiene que coincidir con el del contrato del
TPV.** El banco lo compara. En `web/src/lib/empresa.ts` conviven dos
direcciones a propósito —el **domicilio social** y la **oficina**—; la que va
en el contrato es el **domicilio social**, que es el que publica
`/aviso-legal`.

---

## 3. Lo que hay que decirle al banco, y que no es obvio

### 3.1 Se declara solo `veltomobility.com`, y hay que saber qué asume eso

El contrato del TPV registra la o las páginas web desde las que se podrán
originar transacciones: **el comercio solo puede procesar pagos originados
desde las webs registradas**. Aquí hay dos sitios:

| Dominio | Qué es | ¿De ahí salen pagos? |
|---|---|---|
| `veltomobility.com` | el escaparate público | no, pero es donde están las políticas |
| `rentalcar.veltomobility.com` | el backoffice, y donde vive `/pay/:id` | **sí** |

**Decisión de Dorel (2 de octubre de 2026): declarar solo el principal.** Lo
habitual es que el alta cubra el dominio y sus subdominios, y
`rentalcar.veltomobility.com` lo es.

⚠️ **Pero conviene tenerlo escrito, porque si algo se tuerce será por aquí.**
Quien de verdad publica el formulario contra `sis.redsys.es` es el
**subdominio**, no el escaparate. Si en la revisión el banco pregunta de dónde
sale el pago, la respuesta es `rentalcar.veltomobility.com`, y las dos salidas
son: añadirlo al contrato —un trámite— o mover `/pay/:id` al escaparate, que es
rehacer esa pantalla en Astro. **No se adelanta trabajo por si acaso**; se deja
dicho para no tener que averiguarlo con el alta parada.

### 3.2 Qué se cobra, y cuándo

Tres conceptos, y conviene que el banco lo sepa porque cambian el perfil de
riesgo y la tasa de devoluciones:

1. **Señal** — 50 €, o 25 € si el alquiler cuesta menos de 50 €. Se cobra al
   reservar y **se descuenta** del precio. No reembolsable si cancela el
   cliente (ver 3.3).
2. **Resto del alquiler** — antes de entregar el coche.
3. **Fianza** — depósito en garantía, se devuelve tras la inspección.

⚠️ **La fianza se cobra y se devuelve casi siempre**, así que este comercio va
a tener un porcentaje de devoluciones alto **por diseño**. Dicho de antemano no
es un problema; descubierto por el banco en la monitorización, es una
retención de fondos.

### 3.3 Por qué la señal no se devuelve, y por qué eso es legal

El **art. 103.l del TRLGDCU** (RDL 1/2007) excluye del derecho de desistimiento
el alquiler de vehículos «si los contratos prevén una fecha o un periodo de
ejecución específicos». Una reserva del 10 al 14 lo es, así que **no hay 14 días
de desistimiento** y la señal puede no ser reembolsable.

⚠️ **Pero el art. 97.1.l OBLIGA a informar de que no lo hay**, y si no se
informa correctamente **el plazo de 14 días se convierte en 12 meses**. Por eso
`/devoluciones#desistimiento` lo dice en afirmativo, con el artículo delante, y
el pie de todas las páginas enlaza esa página.

⚠️ **Y por eso la política está escrita en los dos sentidos.** Una cláusula que
solo penaliza al consumidor es la que los **arts. 85 y 87.6 del TRLGDCU** dejan
sin efecto; una señal que funciona igual en ambas direcciones —el cliente la
pierde si anula, Velto la devuelve entera si no puede dar el coche— es la figura
de las **arras del art. 1454 del Código Civil** y se sostiene.

### 3.4 Plazos de abono

La devolución se ordena el mismo día, pero **cuándo aparece en la tarjeta lo
decide el banco emisor del cliente: entre 2 y 31 días**. Y una devolución a
tarjeta solo cabe sobre un cobro de los **últimos 120 días**; más allá, por
transferencia. Las dos cosas están publicadas en `/devoluciones#como`.

---

## 3 bis. El comercio de pruebas, y las operaciones que pidió el banco

⚠️ **El 2 de noviembre de 2026 BBVA entregó el entorno de pruebas del alta.** Es
el paso siguiente al expediente del § 4: el banco pide probar «varias
operaciones» contra su entorno de test y después se solicita el pase a
producción, con clave nueva.

| | Comercio | Terminal | Moneda | Clave |
|---|---|---|---|---|
| **desarrollo** (`velto-store`) | `370770240` | `001` | 978 | la **pública de test** de Redsys |
| producción (`rentalcar-veltomobility`) | `370770240` | `001` | 978 | la real de `live`, Secret Manager **v3** |

⚠️ **Aquí ponía que el comercio de producción «NO se tocó, y es deliberado»**, con
el `361040215` prestado y su terminal `1`. Dejó de ser cierto el **9 de noviembre
de 2026**: Redsys concedió el alta y producción pasó al comercio propio. Lo que se
hizo, y lo que se midió, está en «Lo que se hizo el día que concedieron
producción» más abajo.

⚠️ **Y desde ese día los dos entornos comparten el CÓDIGO de comercio.** Lo único
que separa un cobro de prueba de uno real son `REDSYS_ENVIRONMENT` y qué versión
del secret tenga cada proyecto. Antes el número de comercio los distinguía por sí
solo —se veía de un vistazo en cualquier log—; ahora no, así que ante un pedido no
se puede deducir el entorno del comercio.

⚠️ **La clave de desarrollo no hizo falta cambiarla, aunque el comercio sí.** El
banco asignó a este comercio de pruebas la clave que **Redsys publica en su
documentación**, que es la que ya estaba en Secret Manager. Comprobado
comparando huellas sin imprimir los valores: la de desarrollo coincidía y la de
producción es otra, que es lo que tiene que pasar. Sorprende leer que una clave
está en internet; en el entorno de test no hay nada que proteger.

⚠️ **Y lo que cambia en el repositorio es UN fichero**: `.env.velto-store`. El
código de comercio y el terminal no son secretos —viajan firmados dentro del
formulario que ve cualquier cliente— y viven ahí desde M-23.

### Las seis operaciones, medidas

Todas contra `sis-t.redsys.es:25443` con la tarjeta de pruebas
`4548 8120 4940 0004` (12/34, CVV 123) y el simulador EMV3DS 2.2.0. La pasarela
se identifica como **VELTO MOBILITY (SPAIN)**, terminal `370770240-1`, y su
pantalla sale con la marca **BBVA** — que es la confirmación de que el comercio
es el nuestro y no el prestado.

| # | Operación | Vía | Pedido | Resultado |
|---|---|---|---|---|
| 1 | Señal 50,00 € | **web pública** → `/pay/:id` | `9969DDD56F60` | autorizada, **401385** |
| 2 | Fianza 150,00 € | backoffice, ficha de reserva | `1960400B85A1` | autorizada, **055388** |
| 3 | Resto 197,95 € | backoffice | `4025599282AD` | **denegada** (autenticación 3DS) y después **SIS9915** al cancelar |
| 4 | Resto 197,95 €, reintento | backoffice | `8683E8CE6504` | autorizada, **055393** |
| 5 | Devolución parcial 50,00 € | ficha del cobro | sobre `1960400B85A1` | aceptada, **0900** |
| 6 | Devolución del resto 100,00 € | ficha del cobro | sobre `1960400B85A1` | aceptada, **0900** |

Lo que cada una demuestra, que es lo que no se ve en la tabla:

- **La 1 cierra una deuda vieja.** La pantalla pública del móvil «no tenía
  todavía un pago que se hubiera registrado solo» desde que perdió un cobro real
  el 4 de septiembre de 2026 (F-32). Ahora sí: el visitante hizo la pre-reserva
  en `dev.veltorent.com`, pulsó «Pagar la señal», pagó, y la aplicación se
  enteró **sin que nadie abriera el panel** — `/pay/:id` enseñaba «Pago recibido
  · 50,00 €» al recargar. En producción esa vía sigue apagada.
- **La 3 separa dos cosas que se confunden.** Un fallo de **autenticación**
  3-D Secure no llega a autorización, así que Redsys **no notifica nada** y el
  cobro se queda `Pendiente` y pagable — comprobado: ni un aviso en el webhook y
  la ficha sin cambiar. Lo que sí notifica es la **cancelación** (SIS9915), y
  ahí el cobro pasa a `Fallido`. Son dos pruebas, no una.
- **La 4 parecía proteger de `SIS0051` y estaba MAL ATRIBUIDA.** Aquí ponía que
  el pedido nuevo salía porque `resolveOrder()` lo emitía «en cuanto el anterior
  recibió aviso». Salió nuevo, sí, pero porque la **cancelación** de la
  operación 3 notificó — no la denegación. El caso de verdad peligroso es el de
  la viñeta de arriba: **un fallo de 3DS consume el pedido y no notifica**, así
  que el centinela se quedaba vacío, se volvía a firmar el mismo pedido y la
  pasarela lo rechazaba con `SIS0051` **en cada reintento, para siempre**. Lo
  reportó Dorel el 16 de diciembre de 2026 y `resolveOrder()` se retiró: hoy se
  acuña un pedido por cada formulario entregado, y quien sostiene que el aviso
  encuentre su pago es `redsys.issuedOrders`.
  ⚠️ **Y estas dos viñetas llevaban desde el 9 de noviembre una al lado de la
  otra describiendo el fallo sin que nadie las juntara.** La de arriba mide que
  3DS no notifica; ésta daba por bueno que el aviso era el centinela. La
  lección: una medición que contradice un mecanismo no se archiva al lado del
  mecanismo — se lleva a él.
- **La 5 y la 6 se leen con OTRA regla.** `0900` es devolución aceptada; con la
  regla del cobro (`0000`–`0099`) parecerían un error, y lo que sigue a un error
  es reintentar: dinero fuera dos veces. Y la parcial **no cambia el estado**:
  el cobro sigue `paid` con `refundedAmount: 50`, que es lo que hace que
  `sumPaid()` descuente en vez de mirar el estado.

⚠️ **Y el tope funciona.** Tras devolver los 150 € completos la sección de
devolver **desaparece** y la ficha dice «Este cobro está devuelto»:
`refundableAmount` es 0 y no hay forma de sacar más desde la aplicación.

⚠️ **Lo que NO se probó, y hay que decirlo:** una **denegación de autorización**
de verdad —fondos insuficientes, tarjeta caducada—. El simulador de este entorno
deniega en la **autenticación**, que es un paso antes, y para el otro caso hace
falta una tarjeta de pruebas concreta que el banco no ha dado. Si BBVA lo exige
en su lista, hay que pedírsela. Tampoco se probó **Bizum** — ver § 3 ter: la
pantalla del comercio **ya lo ofrece**, así que se prueba con el enlace de pago
de siempre.

### Dónde se ven estas operaciones, y por qué puede parecer que no están

Dorel dijo el 7 de noviembre de 2026 que **no le salían en la consola del
banco**. Las operaciones existen —las seis de arriba y la del 7 de noviembre,
pedido `01305154399C`, autorizada con código **239828**—, así que lo que falla es
dónde o cómo se consulta. Tres cosas, en el orden en que engañan:

1. ⚠️ **El portal de TEST es otro sitio, con puerto**:
   `https://sis-t.redsys.es:25443/portalBBVA`, usuario y contraseña `370770240`
   —los del email del alta—. El panel de producción (`canales.redsys.es`) **no
   tiene nada de esto**: el comercio `370770240` todavía no existe en el entorno
   real, que es justo lo que se va a pedir con «Pasar a producción».
2. ⚠️ **El filtro de fechas arranca en «hoy»**. Las seis operaciones son del **2
   de noviembre**, así que a partir del día 3 no salen sin ampliar el rango. Por
   eso se dejó una operación **con la fecha del día** al mirar esto.
3. **El terminal se muestra como `1`, no como `001`.** La pasarela se identifica
   `370770240-1` y así aparece en las consultas, aunque el parámetro que se manda
   sea `001`. Buscar por `001` puede no devolver nada.

⚠️ **El primer acceso puede pedir cambiar la contraseña**, y eso lo hace Dorel:
es su panel, y una contraseña cambiada por otro es una contraseña que él no
tiene. Si el usuario se bloquea por intentos, hay que llamar al 912 983 609.

### Lo que se hizo el día que concedieron producción (9 de noviembre de 2026)

Salió exactamente como lo dejaba escrito este documento —**tres líneas y cuatro
functions**— así que lo que queda aquí es lo que no estaba previsto.

```bash
# functions/.env.rentalcar-veltomobility
REDSYS_MERCHANT_CODE=370770240      # era 361040215
REDSYS_TERMINAL=001                 # era 1: tres dígitos, no uno
REDSYS_ENVIRONMENT=live             # se queda

firebase functions:secrets:set REDSYS_SECRET_KEY --project prod --data-file <fichero>
firebase deploy --only functions:createRedsysPaymentLink,functions:getPaymentCheckout --project prod
firebase deploy --only functions:redsysNotificationWebhook,functions:refundRedsysPayment --project prod
```

⚠️ **Son esas CUATRO functions y ninguna más.** Son las únicas que leen `REDSYS_*`;
tocar el `.env` cambia el hash de todas, pero en producción el despliegue va por
nombre y nunca `--only functions` a secas, que subiría las cinco de la AEAT que
allí no deben estar. **No hay que acordarse de cuáles son**: al crear la versión
del secret, el propio CLI las enumera —«4 functions are using stale version of
secret REDSYS_SECRET_KEY»— y esa lista es la buena.

#### ⚠️ La clave venía incompleta, y lo que la salvó fue una comprobación de longitud

Redsys manda **tres cosas** y solo una sirve aquí:

| Lo que llega | Qué es | Se usa |
|---|---|---|
| clave **SHA-256** | la de firma, 32 chars base64 → **24 bytes** (3DES) | **sí** |
| clave «SHA-512» | *en este caso*, una copia **truncada** de la anterior | no |
| **API KEY** `PROD_…` | base64 de `comercio_terminal_/clave`, las tres juntas | como fuente |

⚠️ **La clave empieza por `/`, y ese carácter se pierde al copiarla.** En el
fichero que llegó, la clave de 32 caracteres estaba escrita con 31: sin la barra
inicial. Eso decodifica a **23 bytes**, y 3DES necesita 16 o 24.

Lo que lo cazó es la comprobación de `deriveOperationKey()`, que no es decorativa:

```
REDSYS_SECRET_KEY debe decodificar a 16 o 24 bytes (son 23)
```

O sea que este fallo **es ruidoso**, no silencioso — pero solo si se llega a
firmar. Puesta en Secret Manager, la clave corta habría pasado el despliegue sin
una queja y habría reventado en el primer cobro real, con un cliente delante.
**Compruébalo antes de subirla**, que es un `Buffer.from(clave,'base64').length`.

⚠️ **La fuente que manda es la API KEY**, no el texto suelto. Lleva dentro el
comercio, el terminal y la clave **con su barra**, así que las tres cosas se leen
de un sitio que no se puede haber copiado a medias —y de paso confirma el terminal,
que es el otro dato que se escribe mal—. La aplicación **no la usa**: es para las
librerías de integración de Redsys, y aquí la firma se hace a mano.

⚠️ **Y que la «SHA-512» fuera un prefijo de la «SHA-256» delata un error de copia,
no dos claves.** Dos claves son azar: no comparten quince caracteres. Si vuelve a
pasar, no hay que elegir entre ellas — hay que volver a pedir el dato.

#### Lo que se comprobó, y lo que no

Medido con `firebase functions:list --project prod --json`, que es lo que dice qué
hay desplegado de verdad y no qué se quiso desplegar:

- las **cuatro** functions llevan `REDSYS_MERCHANT_CODE=370770240`,
  `REDSYS_TERMINAL=001`, `REDSYS_ENVIRONMENT=live` y el secret en **versión 3**;
- producción sigue con **35** functions, así que no se colaron las de la AEAT;

⚠️ **Y una lectura que parece un despliegue a medias y no lo es: las otras 31
functions siguen llevando `REDSYS_MERCHANT_CODE=361040215` en su entorno.**
Medido el mismo día: 31 con el viejo y 4 con el nuevo. El `.env` se sube **con
cada function**, así que las que no se redesplegaron conservan el de antes — y da
igual, porque **ninguna de ellas lo lee**. Entrará solo en el siguiente despliegue
de cada una. Lo que hay que mirar al auditar esto no es cuántas llevan cada
valor, sino que **las cuatro de `REDSYS_*`** lleven el nuevo.

- la clave nueva pasa por `signRedsysParameters()` real y da una firma de 44
  caracteres que `signaturesMatch()` acepta en base64 normal y URL-safe, **y
  rechaza con otra clave** — sin ese control, el round-trip pasaría solo.

⚠️ **Lo que NO está probado es que el dinero se MUEVA.** Una vía de cobro no está
probada hasta que alguien paga por ella y la aplicación se entera sin ayuda, y
aquí `live` significa dinero real: la primera operación se hace con un **importe
mínimo** y se **devuelve** desde la ficha del cobro, que de paso prueba el camino
de devolución con el comercio nuevo.

> Aquí ponía además que **la URL de notificación «solo se ve cobrando»**, y era
> falso: se ve igual de bien siendo **denegado**. Ver el apartado siguiente, que
> es de ese mismo día.

#### La denegación a propósito, que prueba gratis todo menos la captura

⚠️ **Dorel recorrió el flujo público entero en producción el 9 de noviembre de
2026 con una tarjeta que sabía denegada, para no generar un cobro real** — y eso
acredita cinco cosas que hasta ese momento estaban en el aire. Leído en la ficha
del cobro del backoffice de producción, que es donde se ve si la aplicación se
enteró:

| | |
|---|---|
| cobro | «Señal de la pre-reserva **P-7GFZJN**», cobro libre de 50,00 €, Ford Custom |
| creado | 09/11/2026 **19:04** · referencia interna `FRE-MW9KLS22-Q1P2` |
| pedido | `279531F8CF61` · comercio **370770240** · terminal **001** |
| respuesta | `Ds_Response` **9673** · **notificación recibida 09/11/2026 19:04** |
| estado | **Pendiente**, pagado **0,00 €**, y sigue pagable |

Qué prueba cada cosa, que es lo que no se lee en la tabla:

- ⚠️ **La URL de notificación FUNCIONA en `live`**, que era el único eslabón que
  esta sección daba por no comprobable sin cobrar. El aviso entró en el mismo
  minuto. Y la lección general es mejor que el dato: **una denegación recorre la
  cadena entera menos la captura, y no cuesta nada** — formulario firmado,
  pasarela real, aviso de vuelta, firma validada y escritura. Para la próxima
  integración, ésta es la primera prueba que hay que hacer, no la última.
- ⚠️ **La clave, el comercio y el terminal son coherentes entre sí.** Son dos
  comprobaciones encadenadas y las dos pasaron: con la clave equivocada la
  pasarela contesta `SIS0042` **antes** de enseñar la pantalla de la tarjeta, así
  que llegar a que la denieguen ya descarta eso; y el webhook **valida la firma
  antes de escribir**, de modo que haya `responseCode` y `notifiedAt` guardados
  es la prueba de que cuadró por el camino de vuelta. Es justo el fallo que se
  evitó cambiando las tres líneas y no solo la clave.
- **`createSignalPayment` corrió en producción desde la web pública**, o sea que
  la bandera está encendida de verdad y no solo en el fichero.
- ⚠️ **La rama de «no aprobado» hace lo correcto.** `9673` queda fuera de
  `0000`–`0099`, así que no se tocó `paidAmount`, no salió aviso de Telegram
  —solo se manda con el banco aceptando— y el cobro **se queda pagable**, que es
  lo que permite al cliente reintentar con otra tarjeta.
- ⚠️ **Y es la primera vez que ese bloque de la ficha se PINTA en producción.**
  El `@if` de «Notificación recibida» no se había entrado nunca, porque nunca
  había habido un aviso real: es el bloque donde el pipe `date` tumbaba la
  tarjeta entera al recibir un `Timestamp` de Firestore. Se pinta bien.

⚠️ **Lo que el código 9673 significa exactamente no se sabe aquí**, y se deja
dicho en vez de adivinarlo: se guarda en crudo con el aviso completo
(`redsys.rawNotification`) y su tabla es la del banco, no la de este
repositorio. Da igual para esta prueba —la tarjeta se eligió para que fallara—,
y lo que importa es dónde cae: fuera del rango de aceptado.

⚠️ **Y ese cobro de 50 € se queda con el pedido QUEMADO.** `279531F8CF61` ya
recibió aviso, así que un reintento desde el mismo enlace tiene que emitir uno
nuevo o la pasarela contesta `SIS0051`. **Desde el 16 de diciembre de 2026 eso
pasa siempre y sin depender del aviso**: cada formulario entregado lleva un
pedido recién acuñado, que es lo que cierra el caso que `resolveOrder()` dejaba
abierto —el desenlace que consume el pedido sin notificar—. Si se quiere dejar
la lista limpia, lo que corresponde es **cancelar** ese cobro —no entró dinero,
así que aquí sí se puede— y no corregir el importe.

Sigue sin probar, y solo lo prueba un cargo de verdad: que una autorización
`0000`–`0099` entre y deje el cobro en `paid`, el aviso de Telegram de cobro
recibido, y la **devolución** con el comercio nuevo.

### ⚠️ Y lo que de verdad hay que mirar antes: las fianzas del comercio viejo

**Una devolución se firma con el comercio y la clave de HOY, y con el pedido del
cobro de entonces.** `refundRedsysPayment` lee `REDSYS_MERCHANT_CODE` y
`REDSYS_SECRET_KEY` de `process.env` en cada llamada —no del documento del
pago— y manda `payment.redsys.order`, que se emitió bajo el comercio anterior.

Es decir: **en cuanto se cambie el comercio de producción, cualquier cobro ya
hecho con el `361040215` deja de poderse devolver desde la aplicación.** La
petición saldría diciendo que es del `370770240` con un pedido que ese comercio
no conoce, y el banco la rechaza. Y el pago que más probabilidades tiene de estar
en ese estado es justo el peor: **una fianza cobrada y todavía sin devolver**,
porque la fianza se devuelve casi siempre y se devuelve semanas después de
cobrarse.

⚠️ **No es un fallo del código, y por eso no tiene arreglo en el código.** El
documento del pago sí guarda su `redsys.merchantCode` y su `redsys.terminal`, así
que la función podría usarlos; lo que no puede recuperar es **la clave del
comercio viejo**, que es una sola en Secret Manager. Dos comercios vivos a la vez
pedirían dos claves, y eso es rehacer la configuración entera por un caso que
dura unas semanas.

Así que el cambio se **planifica**, no se hace a mitad de mes:

1. **Antes de tocar nada**, mirar en Pagos de producción si queda algún cobro con
   tarjeta sin devolver del todo — fianzas sobre todo.
2. Si queda alguno, o se **devuelve antes** del cambio, o se asume que esa
   devolución habrá que hacerla **desde el panel del banco** y no desde la
   aplicación.
3. Y dejar dicho a quien atienda: durante la transición, una fianza antigua que
   haya que devolver va por el panel.

⚠️ **El síntoma, si se olvida, no dice esto.** Lo que se verá es una devolución
que el banco rechaza sobre un cobro que está perfectamente registrado y pagado, y
lo primero que uno piensa es que la clave nueva está mal puesta.

#### Y se miró: el 9 de noviembre de 2026 no había ninguna

Comprobado en Pagos de producción antes de desplegar, filtrando por **Redsys
(online)**: de los trece cobros que hay, **uno solo** es de Redsys y está
**cancelado** con sus 50 € sin cobrar. Ninguna fianza, y ni un cobro con tarjeta
*online* pagado. Así que el cambio no dejó atrapada ninguna devolución y el paso 3
—avisar a quien atienda— no hizo falta.

⚠️ **«TPV físico» no es esto.** Hay dos cobros marcados así, y es el datáfono de
la oficina: otro aparato, otro contrato y ninguna relación con `REDSYS_*`. Contarlos
como cobros online habría convertido una comprobación limpia en un falso problema.

⚠️ **Y el 10 € real del 31 de agosto de 2026 ya no está**, porque producción se
vació el 17 de septiembre. Es lo que hizo que esta comprobación saliera vacía: el
comercio prestado llevaba meses configurado sin volver a cobrar nada por la
aplicación. Si se vuelve a cambiar de comercio con la base ya rodada, esto no será
tan fácil.

---

## 3 ter. La fianza retenida en la tarjeta: medido el 7 de noviembre de 2026

**La pregunta de Dorel**, literal: *«quiero poder bloquear en tarjetas como
preautorización el importe de las fianzas. ¿es posible esto con lo que tengo?
pre-autorizar y luego cobrar parte de ellas, total y desbloquear»*.

**La respuesta corta: la operativa existe y encaja exactamente con una fianza,
pero el comercio NO la tiene habilitada.** Y eso no se puede leer en ninguna
documentación: se mide contra el comercio.

### Lo que contestó la pasarela

Preautorización de 150 € contra `sis-t.redsys.es` con el comercio `370770240`,
terminal `001`, firma correcta:

```
Comercio: VELTO MOBILITY (SPAIN)   Terminal: 370770240-1
Pedido:   6566D6AF5E3A             Importe: 150,00 Euros
No se puede realizar la operación
Error en datos enviados. Contacte con su comercio. (SIS0256)
```

**SIS0256 es, literalmente en la tabla de Redsys, «El comercio no permite
operativa de preautorizacion».** El mensaje de pantalla dice «Error en datos
enviados», que lleva a buscar un parámetro mal puesto; no es eso.

⚠️ **Y está comprobado con su control, que es lo que lo hace creíble.** El
**mismo** formulario, el mismo comercio, la misma clave y el mismo guion,
cambiando **solo** `DS_MERCHANT_TRANSACTIONTYPE` de `1` a `0`, llega a la
pantalla de tarjeta y la operación sale **AUTORIZADA con código 239828** (pedido
`01305154399C`, 150 €, 07/11/2026 18:10). O sea: lo que falla es el **tipo de
operación**, no los datos ni la firma.

El guion está en
[probar-preautorizacion.js](probar-preautorizacion.js) y vive en `docs/` por lo
mismo que los de reglas: no es código de la aplicación. Sirve para repetir esto
el día que el banco conteste.

### Lo que hay que pedirle a BBVA, y son DOS cosas

1. **Habilitar la operativa de preautorización** en el comercio (y en el de
   producción cuando lo concedan, que es otro alta distinta).
2. **El plazo de validez del terminal, por escrito.** Y esto es lo que decide si
   sirve para este negocio, porque la propia documentación de Redsys se
   contradice:

   | Fuente | Plazo |
   |---|---|
   | la guía operativa de preautorizaciones | *«El plazo de validez de una operación de Preautorización es de treinta días»* |
   | la tabla de códigos de error (misma web) | **SIS0132**: la confirmación no puede superar en más de **7 días** a la preautorización. **SIS0530**: igual para la anulación |

   ⚠️ **Con 7 días, esto no vale para la mayoría de los alquileres de VELTO** —la
   tarifa llega a tramos de 31 días y más—: la retención caducaría **antes** de
   la devolución del coche y la fianza se liberaría sola. Con 30 días cubre casi
   todo, menos los de más de un mes. Hay un tipo **11, «preautorización de
   reemplazo»**, que es por donde se renovaría en un alquiler largo, y eso
   también hay que preguntarlo.

### Si lo habilitan, lo que la operativa da — y encaja

| Qué hace la agencia | Tipo | Detalle |
|---|---|---|
| retener la fianza | **1** Preautorización | bloquea el importe, **sin cargo en firme** |
| quedarse con una parte por daños | **2** Confirmación | importe **menor o igual**; *«la diferencia de importe, si la hubiera, se liberaría a favor del titular»* |
| quedarse con la fianza entera | **2** Confirmación | por el total |
| devolverla sin tocar nada | **9** Anulación | libera el bloqueo |

⚠️ **Una preautorización admite UNA confirmación** (`SIS0060`: «Ya existe una
confirmación asociada»). Así que no se puede ir cobrando a plazos: se decide una
vez, al cerrar la reserva, y lo no confirmado se libera. Para una fianza es justo
lo que hace falta.

⚠️ **Solo VISA y MasterCard**, dice la guía. Y hay un `SIS0257` para la tarjeta
que no lo admite, así que el camino de «esta tarjeta no puede» hay que
contemplarlo: la salida es cobrar la fianza como hoy.

### Y lo que costaría dentro de la aplicación, que es lo que no se ve

La pasarela es la parte fácil, y está medio hecha:

- `REDSYS_TRANSACTION_TYPE` **ya es una variable** (`redsys.ts`), hoy `0`.
- La firma y la vía **REST** ya están, probadas y con tests: la confirmación y la
  anulación se lanzan como la devolución (`redsys-refund.ts`), cambiando el tipo.
- ⚠️ **Pero la respuesta se lee con una TERCERA regla.** Un cobro aceptado es
  `0000`–`0099`, una devolución `0900`–`0999`, y una **anulación** responde
  `0400`. Es exactamente la trampa que ya costó que una devolución aceptada
  pareciera un error — y lo que sigue a un error es reintentar.

Lo caro es el **modelo**, y es una decisión de negocio, no de código: hoy una
fianza retenida se representa como un **cobro** (`payments` con `paidAmount`), y
una preautorización **no es dinero que haya entrado**. Eso toca
`payment-summary.util.ts`, `isDepositSettled()` —que es lo que deja cerrar la
reserva—, los informes (una retención no es ingreso, y hoy la fianza ya está
excluida por otra vía), el recibo, y los tres PDF que imprimen la fianza. Si
alguna vez se hace, el estado nuevo tiene que nacer **aditivo**, como manda la
regla de producción.

### Bizum: la pantalla ya lo ofrece

El email del banco pide probar *«tanto de cobros con tarjetas como con Bizum»*.
Medido en la misma pasada: la pantalla del comercio `370770240` enseña «Otras
formas de pago → **Bizum**» sin que la aplicación mande nada
(`Ds_Merchant_PayMethods` no se envía, así que el terminal ofrece lo que tenga
habilitado). O sea que **se puede probar con el enlace de pago de siempre**, sin
tocar código: se abre `/pay/:id` y se elige Bizum en vez de tarjeta.

⚠️ **Lo que no está probado es el camino de vuelta de un pago con Bizum**: el
webhook identifica el método en `Ds_ProcessedPayMethod` (`68` es Bizum) y la
aplicación no lo mira. Debería dar igual —lo que decide es `Ds_Response`—, pero
está sin comprobar, y una vía de cobro no está probada hasta que alguien paga
por ella y la aplicación se entera sin ayuda.

---

## 4. Lo que falta, y es de Dorel

⚠️ **A 20 de octubre de 2026 el expediente está EN MANOS DEL BANCO.** Lo que
rechazaron está corregido y publicado; lo que queda de esta tabla es amarillo y
ninguno de los tres bloquea volver a presentarlo. Y mientras no contesten, **el
pago de la señal desde la web sigue apagado en producción**
(`VELTO_WEB_SIGNAL_PAYMENT_ENABLED=false`): encenderlo es una decisión de Dorel
y son dos functions, no una.

> ⚠️ **El 2 de noviembre de 2026 el banco contestó con el entorno de pruebas**
> —ver § 3 bis—, así que el expediente ya no está parado. Lo que queda de esta
> tabla sigue vigente.
>
> ⚠️ **Y el 9 de noviembre de 2026 concedieron producción, así que las dos frases
> de arriba caducaron.** El expediente ya no está en manos del banco y el pago de
> la señal **está encendido** en producción (`=true`), con sus dos functions
> redesplegadas. Se deja el párrafo porque «son dos functions, no una» siguió
> siendo el detalle que había que acertar.

| Qué | Estado el 17 de octubre de 2026 |
|---|---|
| Que **`veltomobility.com` sirva de verdad** | ✅ **resuelto** — sirve desde el 5 de octubre de 2026, comprobado cargándolo |
| Que ese dominio **reciba correo** | ✅ **resuelto** — Email Routing de Cloudflare activo, comprobado con `Resolve-DnsName … -Type MX` |
| **Qué se paga con tarjeta, en el aviso legal** | ✅ **resuelto Y PUBLICADO** — `/aviso-legal#pagos`, escrito el 17 y vivo en **producción desde el 19 de octubre de 2026**. Es lo que falló |
| **Entidad de resolución de litigios** | 🟡 escrito como «no adherido»; falta que Dorel lo confirme |
| **Revisión por un abogado** | 🟡 en marcha, con un abogado y otra IA |
| **Decirle al banco lo de la fianza** | 🟡 pendiente — ver 3.2: tasa de devoluciones alta por diseño, y no hay rastro de que se dijera |
| **Cuenta de empresa en BBVA** | ✅ ya la tiene |
| **Ficha de Google Business Profile** | ✅ creada, enlazada desde el JSON-LD |

**Y desde el 7 de noviembre de 2026, dos peticiones más al banco** — las dos de
§ 3 ter, y las dos son suyas porque las contesta el banco y no el código:

| Qué pedir | Por qué, en una línea |
|---|---|
| **Habilitar la operativa de preautorización** en el comercio | hoy la pasarela contesta `SIS0256`, «el comercio no permite operativa de preautorización», medido |
| **El plazo de validez de la preautorización, por escrito** | la documentación de Redsys dice **30 días** en un sitio y **7** en otro, y con 7 esto **no sirve** para los alquileres largos de VELTO |

⚠️ **Y conviene pedirlas antes de «Pasar a producción», no después.** El pase es
un alta nueva del comercio en el entorno real: lo que no esté habilitado
entonces hay que volver a pedirlo con el TPV ya cobrando.

> ⚠️ **Aquí ponía que el dominio era el camino crítico y que no respondía.**
> Era cierto el 2 de octubre y dejó de serlo el 5. Esta tabla se quedó tres
> semanas diciendo que el banco «entra a mirar las políticas y no las
> encuentra», así que quien preparase la respuesta al rechazo leyendo esto
> habría ido a arreglar un problema que ya no existe —y habría dejado el que
> sí—. Es la cuarta vez que un inventario de dominios escrito a mano caduca en
> este repositorio: **antes de dar por fallido un dominio, vuelve a medirlo.**

---

## 5. El enlace a la política en la pantalla de pago: encendido

`VELTO_WEB_BASE_URL`, en `functions/.env.<proyecto>`. Lo lee
`getPaymentCheckout` y de ahí sale el `termsUrl` que pinta el pie de
`/pay/:id`; vacío, el `@if` no pinta nada.

⚠️ **Estuvo vacía en producción hasta el 17 de octubre de 2026**, y puesta en
desarrollo. O sea que la única pantalla de pago sin el enlace a la política de
cancelaciones era la única con dinero de verdad — y quien lo probara en
desarrollo veía el enlace y daba el asunto por cerrado. La condición que la
mantenía apagada («el día que el dominio responda») había caducado doce días
antes.

```bash
# functions/.env.rentalcar-veltomobility
VELTO_WEB_BASE_URL=https://veltomobility.com   # desde el 17 oct 2026
```

⚠️ **Tocar el `.env` cambia el hash de TODAS las functions.** En producción el
despliegue va por nombre y nunca `--only functions` a secas, que subiría las
cinco de la AEAT que allí no deben estar:

```bash
firebase deploy --only functions:getPaymentCheckout --project prod
```

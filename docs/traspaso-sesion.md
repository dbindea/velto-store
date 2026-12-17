# Traspaso de sesión — 17 de diciembre de 2026

> Pégalo entero al abrir la sesión nueva. Está escrito para alguien que **no ha
> visto nada de lo anterior**: dice dónde estamos, qué NO tocar, y cómo entra el
> trabajo a partir de ahora.
>
> **Orden de lectura:** **§ 2 duotricies**, que es lo último que pasó (**17 de
> diciembre**: el día que producción resultó estar ejecutando un `master` once
> commits por detrás, porque **un despliegue a mano no dura** —el cron de las
> 02:35 reconstruye desde `master` cada día— y porque **Cloudflare se salta el
> `no-cache`** y solo purga el camino del CI. Encima de eso, tres encargos de
> pantalla, el logo y el pie de la web pública, el **botón de copiar el enlace
> de un cobro libre** —que destapó una «Ref» que no encontraba nada— y el
> diagnóstico de por qué **WhatsApp no pintaba vista previa**, que no era culpa
> de Angular); después **§ 2 untricies** (**1 de
> diciembre**, el día entero: se publicó todo lo pendiente **en producción**, se
> construyó **`vehicleBlocks`** —apartar días de un coche sin reserva ficticia—,
> la **ITV dejó de bloquear** por segunda vez, **VeriFactu quedó aparcado hasta
> 2027 y protegido con dos capas**, se retiraron los **mínimos de días**, el
> texto sobre el turquesa dejó de ser blanco, el **anillo de foco resultó estar
> anulado** y el calendario de la web pasó a no escribirse y a **encadenar**
> recogida → devolución → precios); después **§ 2 tricies** (30 de
> noviembre por la noche: cuatro encargos más de la lista — el **Telegram del
> formulario de contacto**, que sale siempre y dice si el correo salió;
> **M-57** informativo, que destapó una **frase falsa en la ficha pública**;
> **N-41** medido y dejado listo para que lo haga él; y el **contraste**, donde
> apareció un fallo vivo: el día elegido del calendario se borraba al pasar el
> ratón); después **§ 2 novemvicies** (30 de
> noviembre por la tarde: Dorel pidió la lista de lo que queda y decidió sobre
> ella — se hicieron **M-65** (el contrato sustituido pisaba **tres** ficheros, no
> uno, y la copia tenía que ir doscientas líneas antes de donde parecía), los
> **cinco plazos de Resend**, **M-62** (los presupuestos se borran a los 90 días,
> y hubo que borrar **por generación** porque el versionado está encendido) y el
> cierre medido de **N-39**; y se descartaron el correo del webhook de cobro, el
> aviso de una devolución y VeriFactu); después **§ 2 octovicies** (30 de
> noviembre por la mañana: tres preguntas de Dorel sobre qué le avisa por Telegram, y la
> respuesta medida — de una pre-reserva solo correo, de una **firma nada en
> absoluto**, y del cobro sí pero solo si el banco aprueba. Se construyeron los
> tres que faltaban más uno que nadie había pedido: un **cobro aprobado que no
> cuadra con ninguna fila**, que es el único camino por el que puede haber un
> cargo en una tarjeta sin nada en la aplicación que lo cuente. Y por el camino
> salieron **dos fallos de fecha** en el correo de la pre-reserva: la devolución
> un día tarde —el mismo fallo que ya costó un día en el asistente— y la hora del
> precio en UTC); después **§ 2 septvicies** (27 de
> noviembre: el recordatorio de la prórroga movido a las **10:00** en los dos
> entornos y diciendo ya lo que falta cobrar, el saludo del cliente que
> **dependía del `cron` sin decirlo**, la entrega a crédito —que resultó estar ya
> construida— y dos fallos de CSS que **solo se vieron midiendo**: un token que
> no existe y un `.dark &` que no puede casar nunca); después
> **§ 2 sexvicies** (9 de
> noviembre: el TPV de producción a nombre de VELTO, la señal cobrable desde la
> web, el sobre que dice que un correo al cliente ya salió, y el `index.html`
> cacheado una hora que hacía correr el bundle **anterior** — un fallo cuyo
> síntoma es «mi cambio no ha salido»); después **§ 2 quinvicies** (7 de
> noviembre: el aviso de Telegram de las 17:00 con el WhatsApp de la prórroga ya
> redactado — y, construyéndolo, se vio que **el resumen diario de las 9:00
> llevaba dos meses saliendo sin una sola entrega ni devolución**, porque una
> fecha de reserva está guardada como **mapa** y Firestore no la compara por
> rango); después **§ 2 quatervicies** (6 de noviembre por la noche: cuatro
> peticiones de Dorel, y la cuarta destapó que «Asignar venta» solo sabía crear
> comisiones **de captación** — por eso el reparto de una furgoneta cedida quedó
> registrado en producción con el concepto y el porcentaje equivocados); después
> **§ 2 tervicies** (6 de noviembre por la tarde: el botón «Crear reserva»
> recorrido **en pantalla** por primera vez, y dos arreglos — la devolución de
> fianza a tarjeta que no llegaba a los libros, y el adelanto de la ficha pública
> que no servía nunca); después
> **§ 2 duovicies** (del 4 al 6: cinco cosas que vio Dorel usando la aplicación,
> con su despliegue de 16 functions); después **§ 2 unvicies** (2 de noviembre:
> BBVA entregó el entorno de pruebas del TPV y desarrollo pasó al comercio
> propio de VELTO); después **§ 2 vicies** (del 30 al 31 de octubre: el sitemap
> anunciaba fichas que no existían y el backoffice de producción resultó ser
> indexable); después **§ 2 ter**, que dice qué falta por desplegar —al cerrar
> el 7 de noviembre, **nada**: las functions del día están en los dos entornos y
> no hay frontend que publicar—; y luego **§ 5**, con los huecos que
> solo puede cerrar Dorel.
>
> ⚠️ **Al cerrar el 30 de noviembre por la tarde no queda NADA por desplegar.**
> Las **nueve** functions de la segunda parte del día están en los **dos**
> entornos —`generateContractPdf`, `getContractForSigning`,
> `sendSignedContractEmail`, `documentLink`, `createBookingRequest`,
> `createContactRequest`, `sendDailyDigest`, `previewDailyDigest` y
> `generateQuotePdf`—, además de las tres de la mañana. Medido con
> `functions:list --project prod --json`: producción sigue con **35** y
> **ninguna** de la AEAT. **No hay frontend que publicar**: lo único que cambia
> en `src/` son tres claves de i18n y la lista del auditor, y el bundle se
> publica solo al hacer merge.
>
> ⚠️ **Y `storage.rules` NO se ha desplegado a propósito**: lo único que cambia
> es un **comentario** —el que afirmaba en falso que la pantalla de firma no toca
> Storage—, así que el fichero del repositorio y las reglas desplegadas difieren
> solo en eso. Entra con el siguiente despliegue de reglas que haya por otro
> motivo.
>
> ⚠️ **Y el 1 de diciembre de 2026 ya está TODO en producción**: Dorel pidió
> subirlo («sube todo a producción y develop») y `master` pasó de `fb0a17b` a
> **`b7c773a`**, seis commits, con el CI en verde en los dos sitios. Lo que
> quedaba era solo frontend —el contraste, la ayuda del campo y la frase de la
> ficha pública—; las functions ya estaban en los dos entornos.
>
> Comprobado contra lo publicado: las dos claves nuevas de i18n en el `.web.app`
> **y** en el dominio propio (o sea que la purga de Cloudflare funcionó),
> `--accent-strong` y `--muted-on` en la hoja de producción, y el script de la
> ficha con **el mismo hash** que la build local. El detalle, en
> [mejoras-pendientes.md](mejoras-pendientes.md) § 1 de diciembre.
>
> ⚠️ **Y ahí se cometió la regla del ORDEN**, por primera vez en esta dirección:
> las functions que devuelven `contracts.errors.archiveFailed` subieron el 30 y
> el bundle que lo traduce el 1, así que hubo un día en que ese fallo se habría
> pintado **en crudo**. No se disparó, pero la lección es que **la regla se mira
> al desplegar las functions, no al hacer el merge**.
>
> ⚠️ **Y aquí ponía `0c37f1a` y luego `fb0a17b`, y las dos envejecieron.** Se
> comprueba con `git log --oneline -1 master`, no leyendo esta línea.
>
> ⚠️ **Al cerrar el 1 de diciembre de 2026 NO QUEDA NADA POR DESPLEGAR, y esta
> vez incluye producción.** Lo único que `master` no tiene es el commit de
> **documentación** del cierre, que no viaja en el bundle;
> producción lleva las reglas de Firestore con `vehicleBlocks`, **ocho**
> functions actualizadas —`publicVehicleDetail`, `checkPublicAvailability`,
> `publicVehicles`, `createBookingRequest`, `getPaymentCheckout`,
> `createRedsysPaymentLink`, `sendDailyDigest` y `previewDailyDigest`— y los dos
> sitios de hosting. Medido: **35 functions y ninguna de la AEAT**, y el chunk
> `buscador.*.js` servido por `veltomobility.com` con el mismo hash que la build
> local.
>
> ⚠️ **Lo único que sigue sin desplegarse a propósito es `storage.rules`**, que
> solo difiere en un comentario. Entra con el siguiente despliegue de reglas que
> haya por otro motivo.
>
> 📋 **Y por la tarde del 1 de diciembre entraron nueve decisiones suyas**, con
> N-49 y M-71 hechos. El detalle, en
> [mejoras-pendientes.md](mejoras-pendientes.md) § 1 de diciembre (tarde). Lo
> que hay que saber al retomar:
>
> - **`vehicleBlocks` existe**: se apartan días de un coche desde la pestaña
>   Reservas de su ficha, sin reserva ficticia y sin tocar su estado. Cuatro
>   consumidores preguntan a un util puro con su gemelo en functions.
> - ⚠️ **La ITV y el seguro ya NO bloquean** —segunda reversión de esa raya, las
>   dos pedidas por él—: avisan en rojo. Se pierde el último portón de la
>   entrega, que era lo único que se enteraba de una ITV escrita **después** de
>   crear la reserva.
> - ⚠️ **VERIFACTU ESTÁ APARCADO HASTA 2027 Y NO SE RECUERDA.** Palabras suyas:
>   *«no me lo recuerdes más y protege para que no se suban las funciones por
>   error»*. Las cinco de la AEAT **no existen en el manifiesto de producción** y
>   `deploy:prod:functions` exige nombres. Medido: 40 endpoints en desarrollo, 35
>   y ninguna de la AEAT en producción.
> - ⚠️ **El manifiesto ya NO es idéntico entre entornos**, así que la técnica de
>   «si sale igual, no cambia nada» pasa a ser por proyecto.
> - ⚠️ **Cloudflare bloquea a los rastreadores de IA DE VERDAD** —403, no un
>   `robots.txt` que se contradice como decía M-70—. ChatGPT y Claude sí pueden
>   leer la web (sus bots de búsqueda pasan); **Perplexity no**. Él quiere que
>   entren: es un interruptor de su panel, no del repositorio.
> - ⚠️ **Y recorrer el flujo en pantalla destapó un día de desfase** entre lo que
>   el operador aparta y lo que la web pinta: las fechas se guardaban a
>   medianoche local y la function las lee en UTC. Hoy se guardan a mediodía UTC.
>   Ningún test lo habría cazado; se vio mirando.
>
> ⚠️ **Lo primero que el barrido borrará en producción es UN presupuesto, el 23
> de diciembre de 2026** —el del 23 de septiembre, cumplidos sus 90 días—.
> Medido con la vista previa en ensayo contra producción: 0 hoy, 0 el día 21, 1
> el día 23 y los 7 el 1 de marzo. Dicho aquí para que nadie lo lea como una
> pérdida de datos cuando pase.
>
> ✅ **Y los dos avisos programados ya han corrido SOLOS.** Medido el 9 de
> noviembre: `sendReturnReminders` se disparó en **producción** el día 8 a las
> **17:00 de Madrid**, que es lo único que distingue «programado» de «programado
> y corriendo». ⚠️ **Esa hora ya no es la de hoy:** desde el 27 de noviembre sale
> a las **10:00** en los dos entornos (§ 2 septvicies).
>
> ⚠️ **Y que esos avisos lleguen VACÍOS estos días es lo correcto, no una
> recaída.** Los movimientos de la flota, medidos el día 7, son la **devolución
> del 14** y la **entrega del 16** —ésta con el contrato **sin firmar**—, así que
> el primer aviso de las 17:00 con contenido sale el **13**. Un correo del día 10
> diciendo «0 entregas» no es el fallo de vuelta: antes de tocar la consulta,
> pregúntale con `fecha` por el 13 y por el 15. El detalle, al final de
> **§ 2 quinvicies**.
>
> ⚠️ **Y una lección que vale más que el encargo del día: un aviso que no sale
> no se echa de menos.** El resumen diario «funcionaba» —llegaba cada mañana—
> mientras la mitad de su contenido estaba vacía por una consulta que no devuelve
> nada y no falla. Lo que lo destapó fue poder preguntarle «¿qué habrías mandado
> el día 26?», no leer el código.
>
> ⚠️ **Lo primero que hay que saber hoy: el TPV ESTÁ CONCEDIDO y producción ya
> cobra con el comercio propio.** Dorel lo trajo el **9 de noviembre de 2026** y
> ese mismo día se sustituyó: producción pasó del `361040215` **prestado**
> (terminal `1`) al `370770240` terminal `001` con su clave de `live`, y el
> prestado ya no está en ninguna parte. Son las cuatro functions de
> `REDSYS_*` —`createRedsysPaymentLink`, `getPaymentCheckout`,
> `redsysNotificationWebhook`, `refundRedsysPayment`— y están desplegadas y
> medidas con `functions:list --json`: comercio, terminal y secret **v3**, con
> producción todavía en 35 functions.
>
> ✅ **Y EL PRIMER COBRO REAL YA ESTÁ HECHO**, lo dijo Dorel el 1 de diciembre de
> 2026 —«primer pago en producción ya está realizado todo con éxito»— y se
> midió en lo desplegado y no de oídas: un `POST` a
> `redsysNotificationWebhook` desde **`195.76.9.187`** con
> `User-Agent: Java/1.8.0_441` —el servidor de Redsys, no un navegador—,
> respondido **200 en 2,74 s** a las **10:05 de Madrid**. O sea que la cadena de
> cobro está cerrada de punta a punta en producción con dinero real.
>
> ⚠️ **Lo único que NO se ha ejercitado en `live` es la DEVOLUCIÓN** con el
> comercio nuevo, que es la otra mitad de aquel plan. Y conviene no confundirla
> con lo demás: una devolución aceptada se lee con un rango de respuesta
> **distinto** (`0900`–`0999`), así que es el único tramo del que no se puede
> decir que esté probado. ✅ **El resto de la cadena ya estaba probado
> allí**, con una tarjeta **denegada a propósito** el mismo 9 de noviembre: aviso
> recibido en el mismo minuto, `Ds_Response 9673`, cobro `Pendiente` y pagado
> 0,00 €. **No había ninguna fianza atrapada** en el comercio
> viejo —comprobado antes de desplegar: de trece cobros en producción, uno solo
> es de Redsys y está cancelado sin cobrar—, así que no hay nada que devolver
> por el panel del banco. El detalle, en
> [docs/tpv-bbva.md](tpv-bbva.md) § 3 bis.
>
> ⚠️ **Y la clave llegó con una trampa que conviene conocer**: la de firma
> empieza por `/` y ese carácter se pierde al copiarla, dejando 23 bytes donde
> 3DES pide 24. La fuente que manda es la **API KEY** `PROD_…`, que lleva dentro
> comercio, terminal y clave sin posibilidad de copiarse a medias.
>
> ⚠️ **Y el pago de la señal desde la web quedó ENCENDIDO en producción el mismo
> día**, a petición de Dorel y con sus dos condiciones cumplidas. O sea que desde
> el 9 de noviembre de 2026 **la web pública puede cobrar de verdad**: un
> visitante cualquiera deja su pre-reserva, pulsa «Pagar la señal» y sale un cargo
> a su tarjeta. Es la única vía en la que no hay un operador con sesión de por
> medio; lo que la limita es `puedePagarSenal()`, y el importe lo pone
> `importeSenal(quoteSnapshot.gross)` y no la petición.
>
> ⚠️ **Se encendió ANTES del primer cobro mínimo de prueba.** Así que el primero
> que pagara por ahí podía ser un cliente real. Fue decisión de Dorel con esto
> sobre la mesa — y la ventana se cerró el **1 de diciembre**, con el primer
> cobro real hecho y medido.
>
> ✅ **Y el mismo día la recorrió él en producción con una tarjeta denegada**, que
> es lo que baja el riesgo de esa decisión casi a cero: lo único sin ejercitar en
> `live` es la **captura**, porque todo lo anterior —formulario, pasarela, aviso
> de vuelta y escritura— quedó acreditado sin mover un euro.
>
> **Cómo se mide la bandera sin escribir nada:** un `POST` a `/api/pagar-senal`
> con un id bien formado que no existe. `403 disabled` = apagado, `404 not-found`
> = encendido. Un id vacío no sirve: falla en la validación antes de llegar a la
> bandera.
>
> ⚠️ **Y lo segundo: la tarde del 6 de noviembre dejó dos cosas esperando y no
> queda NINGUNA.** `refundRedsysPayment` la desplegó Dorel esa misma noche y el
> resto —la web pública (M-50) y todo el frontend del día— salió con el merge a
> `master` (`0f382f4`), que el CI publicó en los dos targets. **Comprobado
> contra producción, no contra el log del CI**: `rentalcar.veltomobility.com`
> sirve ya las claves nuevas (`collaborators.editKind`) además del `.web.app`,
> o sea que Cloudflare no se quedó con la copia vieja, y
> `veltomobility.com/robots.txt` anuncia el sitemap, que es la marca del build
> real. Dorel lo recorrió entero en producción: **«probado y todo perfecto»**.
>
> ⚠️ **Y lo tercero, con fecha encima: VeriFactu está anunciado para octubre de
> 2028 y NO publicado.** Dorel trajo la noticia el 6 de noviembre. Hacienda
> anunció el 5 de octubre que llevaría las obligaciones pendientes a octubre de
> 2028, para que coincidan con la factura electrónica obligatoria; **pero lo
> que está en el BOE sigue siendo el 1 de enero de 2027** para sociedades, que
> es el caso de VELTO. **Decisión suya: no se despliega nada y en DICIEMBRE se
> vuelve a mirar el BOE.** Si para entonces la prórroga no está publicada,
> quedan cuatro semanas con fiestas dentro para validar y desplegar. El relato
> entero, con qué mirar exactamente, en
> [verifactu-alta.md](verifactu-alta.md) § 0 bis.
>
> ⚠️ **Y mide las ramas contra `origin/`, no contra la local: ha fallado DOS
> veces seguidas.** El 2 de noviembre la comparación dio **12** donde había
> **4**, y el 5 —con esta advertencia ya escrita— dio **20** donde había **12**,
> porque `master` en local iba 8 commits por detrás. Haz el `git fetch`.
>
> ⚠️ **Y si algo no compila nada más abrir, lee § 2 nonies antes de buscar el
> fallo en el código.** El 3 de octubre desaparecieron ficheros del espacio de
> trabajo al azar, `node_modules` incluido, y el síntoma parecía código roto.
>
> Las secciones anteriores (§ 2 a § 2 quindecies) son historia: se leen si algo
> no cuadra.
>
> Si lo que buscas es **el mensaje con el que abrir la sesión**, está aparte en
> [prompt-nueva-sesion.md](prompt-nueva-sesion.md): aquel dice *cómo se trabaja*
> y este *dónde estamos*. Son dos cosas distintas y por eso no están en el mismo
> fichero.

---

## 0. LO PRIMERO: esto ya no es un proyecto en construcción

⚠️ **El 17 de septiembre de 2026 la empresa empezó a trabajar en real sobre
producción.** Es la frase más importante de este documento y lo cambia todo lo
demás.

Hasta ese día `rentalcar-veltomobility` tenía datos desechables y estaba
permitido ensuciarlo para probar. **Ya no.** Lo que hay dentro son clientes,
reservas, cobros y facturas de verdad.

Lo que eso significa, en concreto:

| | Antes | Ahora |
|---|---|---|
| Cambiar la forma de un documento | se cambiaba y se borraban los datos | **campos aditivos y migración** |
| Renombrar un campo | en sitio | **tres despliegues**: escribir, migrar, borrar |
| Borrar una colección en producción | se hizo tres veces | **no** |
| Probar | valía producción | **solo `velto-store`** |

La regla larga, con sus motivos, está en CLAUDE.md § «Los datos de producción YA
SON REALES». Y hay un matiz que se olvida: **lo congelado no se migra**. Los
snapshots —`pricingSnapshot`, `ownerShareSnapshot`, `clientSnapshot`, el del
contrato— son histórico, y el código nuevo tiene que saber leer los viejos. Eso
no es un parche de compatibilidad: es la razón de ser de un snapshot.

---

## 1. Qué es esto

**Velto Store** — SPA de gestión de flota de alquiler. Angular 20 + Firebase.
Negocio real, pequeño: 2–10 coches en Torrejón de Ardoz. Se opera **desde el
móvil, en la calle**. El dueño se llama **Dorel** y es quien programa.

Lee **`CLAUDE.md`** entero antes de tocar nada: es largo y cada aviso está ahí
porque el fallo ya ocurrió. Y **`FUNCIONAL.md`** para el negocio.

Dos entornos, dos proyectos: `velto-store` (desarrollo, rama `develop`,
`store.veltorent.com`) y `rentalcar-veltomobility` (producción, rama `master`,
`rentalcar.veltomobility.com`).

---

## 2. Dónde quedó todo el 17 de septiembre

Fue un día largo y conviene saber qué se movió, porque casi todo fue en
producción.

**Producción se vació entera** antes de empezar en real: siete colecciones y los
siete ficheros de Storage, versiones incluidas. Quedó solo `authorizedUsers` con
`veltorent@gmail.com`. Fue el último borrado; ya no se puede repetir.

**Se desplegaron a producción** las cinco functions que se habían quedado atrás
—`generateContractPdf` con el archivado de contratos, `getContractVerification`
con el estado `superseded`, y las tres de Redsys con el importe pendiente, el
nombre del cliente fuera del base64 y la devolución que ya no se lee como
cobro—. Verificadas: las dos públicas responden bien.

**Y producción empezó a facturar.** `VELTO_INVOICING_ENABLED=true`,
`issueInvoice` e `issueComplianceDeclaration` desplegadas, y la declaración
responsable emitida (`verifactuDeclarations/1.0`). La primera factura será
`2026/0001`.

⚠️ **Emite pero NO remite.** `VELTO_VERIFACTU_ENABLED` sigue en `false`: los
registros se guardan con cada factura y no se envían a la AEAT hasta el 1 de
enero de 2027. Es legal —la obligación no empieza hasta entonces— y es lo que
mantiene apagados el QR y la leyenda, que es lo correcto mientras la sede no
tenga esas facturas.

**Estado de las functions** (verificado ese día): producción **22**, desarrollo
**27**. Las cinco que faltan son las que hablan con la Agencia, y faltan a
propósito.

**Reglas e índices de producción: al día.** Comprobado descargando el ruleset
desplegado y comparándolo — `firestore.rules` solo difiere en un comentario,
`storage.rules` es idéntico y los 13 índices declarados están los 13. La
advertencia de traspasos anteriores («las reglas nuevas están solo en
desarrollo») **ya no aplica**.

---

## 2 bis. Lo que se movió el 21 y el 22 de septiembre

Todo esto salió de **Dorel usando la aplicación en producción**, que es el modo
de trabajo que anunciaba el § 3. Ni una sola de estas cosas la encontró un test.
Van de más importante a menos.

**La ITV y el seguro ahora BLOQUEAN el alquiler** (`fd0db71`). Es una reversión
de una decisión escrita —antes solo avisaban— y el motivo es de Dorel: *«esta
app tiene que ser automática en muchos aspectos si no yo no me acuerdo»*. La
raya nueva es **qué impide circular**: `itv` y `insurance` bloquean, y el resto
de mantenimientos siguen avisando. Se compara contra la **fecha de devolución** y
por días. Lo miran los tres caminos por los que sale un coche —el buscador, el
servicio que crea o edita, y el parte de entrega— con una sola consulta
(`VehicleMaintenanceService.blockingFor()`) y la regla pura aparte
(`blockingMaintenance()`, con tests). **No admite excepción de workflow** y la
pantalla no ofrece «Saltar este paso».

⚠️ **El recordatorio de 7 días que pedía ya existía**: el correo de las 9:00
avisa con 30 días y la pantalla de Eventos con 7. Lo que faltaba no era el aviso,
era que tuviera consecuencias. Conviene saberlo para no construirlo otra vez.

**Un coche alquilado hoy ya se puede reservar para otras fechas** (`713ffe4`).
Fallo de producción: un coche alquilado hasta el 26 salía como «no está
disponible en la flota» al pedirlo para el 1 de octubre. El estado es un hecho de
hoy; la disponibilidad es una pregunta sobre un rango. Y el estado **sí se mueve
solo** —lo ponen los dos partes de inspección—, cosa que CLAUDE.md negaba.

**Calendario y reloj propios en escritorio** (`8dd487d`). El panel de un
`input[type=date]` lo dibuja el navegador y no hay CSS que lo alcance, así que
hay uno nuestro: `DatePickerDirective` + `DatePickerPanelComponent`, con la
aritmética aparte y 21 tests. **En móvil sigue mandando el nativo**, y el campo
sigue siendo un `input[type=date]` de verdad — quitar la directiva de los
`imports` lo devuelve todo a como estaba sin tocar una plantilla.

**ESLint, que no existía** (`4755be8`). `npm run lint`, con las reglas escogidas
a mano y su motivo escrito en `eslint.config.mjs`. Queda en **0 errores y 283
avisos**: los avisos son deuda reconocida —107 promesas sin esperar y 172 de
accesibilidad en plantillas—, así que **si sale un error nuevo es de lo que
acabas de tocar**. Encontró un parámetro que mentía
(`getUpcomingMaintenance(withinDays, withinKm)` decía filtrar por kilómetros y no
lo hacía) y tres `@Output()` con nombre de evento del DOM.

**Y seis arreglos de pantalla**, todos vistos por Dorel y todos verificados en el
navegador antes de darlos por buenos (`3602dbf`, `7c1015b`, `a5dbf63`,
`f1b7611`):

- Los **iconos de fecha y hora no se veían en tema oscuro**: un `filter: invert()`
  escrito antes de que existiera `color-scheme` los estaba oscureciendo.
- El **menú «Más» no se cerraba** al elegir una opción: el panel vivía dentro del
  botón que lo abre y el clic lo reabría al propagarse. Ahora **la navegación
  cierra todos los menús**.
- Los **filtros de Inspecciones** se salían de su caja en el móvil.
- La **papelera de conductores** salía pegada arriba en vez de centrada.
- Los **botones de cobro** no estaban «pegados»: estaban **sin estilo**, porque
  `.charge-actions` se había escrito dentro de `.refund-card` y los botones viven
  en otra tarjeta.
- El **subtítulo de Pagos explicaba el botón en vez del título**, porque a esa
  cabecera le faltaba el `display: flex`.
- Y **los `select` del móvil**: el *customizable select* entraba también en
  Android —`@supports` dice si el navegador *puede*, no si *conviene*— y el
  desplegable había dejado de cerrarse al tocar fuera. Ahora el bloque vive
  dentro de `@media (hover: hover) and (pointer: fine)`.

⚠️ **Dos de esos seis son la misma trampa y va a volver: una clase declarada que
NO se aplica**, porque el antepasado no la envuelve o porque la regla vive donde
no toca. `css:audit` **no la caza** —para él la clase está declarada— y lo único
que la distingue es `getComputedStyle()` en la pantalla de verdad.

---

## 2 quater. Lo que se movió el 23 de septiembre

Otra tanda salida de **Dorel usando la aplicación**, en un solo mensaje con ocho
peticiones. Ninguna la habría encontrado un test. De más importante a menos.

**La fecha del mantenimiento sí se deja borrar, y el fallo no estaba donde
parecía.** Dorel lo contó como «la fecha no me la permite borrar»; el campo se
vaciaba perfectamente y lo que fallaba era **la escritura**: el limpiador de
Firestore descarta `undefined` y `null`, y un `updateDoc` **sin la clave deja
intacto lo que hubiera**. Al recargar, la fecha volvía. Y no era una fecha: eran
los **diez** campos opcionales del mantenimiento, más otros tres en **Gastos**,
que nadie había mirado. Ahora un campo presente y vacío viaja como
`deleteField()`. Verificado de punta a punta con una recarga completa contra
Firestore.

**El aspa para vaciar un campo**, que Dorel pidió señalando la de Android.
`ClearInputDirective`, por tipo de campo y sin atributo que recordar, en 27
componentes. Se dibuja como **fondo del propio campo** —cero elementos nuevos,
cero riesgo de romper la maquetación de decenas de formularios— y en los campos
de fecha va **a la izquierda del calendario**, en una banda contigua del mismo
ancho. La aritmética está aparte y con tests, por la misma razón que el QR: un
aspa que no se puede pulsar tiene la misma pinta que una buena.

**La fianza ya se puede bajar a 0 borrando.** Al vaciar con retroceso se reponía
sola al valor por defecto, porque el manejador trataba «vacío» como «ilegible».
Son **tres** estados y no dos —sin tocar, con importe, y vacío— y hacía falta una
bandera aparte. El mismo fallo estaba en el precio acordado, donde vaciar «540»
para escribir «200» dejaba **540200**.

**Nueve campos que no normalizaban lo que se teclea**, todos nacidos fuera del
formulario al que pertenecen: el alta rápida de propietario («Daniel defoe»), el
DNI del alta rápida de cliente, la aseguradora, los conductores de la edición de
reserva, el DNI y el carné de los del detalle, el NIF del colaborador, y el
domicilio y el NIF del destinatario de una factura. Ojo: **el asistente de
creación no tiene conductores adicionales**; el campo que Dorel señaló es el de
la pantalla de edición.

**El lugar de recogida y el de devolución nacen escritos** («Oficinas Velto -
Arganda», `APP_DEFAULTS.DEFAULT_RENTAL_LOCATION`) **y ahora se pueden editar**.
Lo segundo es consecuencia de lo primero: hasta ese día no se podían corregir en
ninguna parte, y era inocuo porque el campo solía ir vacío; con defecto puesto,
**todas** las reservas llevan una frase impresa en el presupuesto, el
justificante y el contrato. Van en la lista de campos impresos de
`requiresNewContract()`.

**El formulario de mantenimiento, reordenado**: primero «Nuevo recordatorio»
—que es lo que de verdad hace algo: dispara el correo de las 9:00 y la fila de
Eventos— y debajo «Realización (opcional)». Y un aviso ámbar al vaciar la fecha
de una ITV o un seguro, porque eso **devuelve el coche a la flota en silencio**:
es el reverso de la reversión del día 21 y no lo había visto nadie.

**Y tres cosas de colocación**: el menú lateral reordenado por uso (dashboard,
reservas, eventos, calendario, coches, clientes, informes, y detrás el resto),
que gobierna también la barra del móvil desde el mismo array; la lista de
Reservas abierta en **«Todas»**, porque una lista recortada no se lee como un
filtro puesto sino como que no hay más; y el justificante y la factura movidos al
**final** de la ficha de reserva, que es cuando el cliente los pide.

⚠️ **Lo que conviene recordar de esta tanda**, porque va a volver: **vaciar un
campo en pantalla no es vaciarlo en Firestore**. Era un caso raro mientras había
que borrar a mano carácter a carácter; con un aspa en cada campo está a un toque,
y cualquier servicio con campos opcionales editables lo tiene.

**Y lo que encontró la revisión del propio cambio**, que es lo más instructivo:

- **Cancelar `pointerdown` no cancela el `click`** —Pointer Events solo suprime
  los eventos de compatibilidad de ratón—, y en un `input[type=date]` el `click`
  es lo que abre la hoja del sistema. O sea que en el móvil el aspa habría
  vaciado la fecha y abierto el calendario encima pidiendo la que se acababa de
  quitar. **Probado con ratón no salía**: en escritorio el panel propio escucha
  `mousedown`, que sí se suprime. Una comprobación con ratón no dice nada del
  caso táctil cuando lo que se prueba es quién abre un control nativo.
- **El desplazamiento del aspa seguía al tipo del campo y tiene que seguir a
  quién pinta el calendario.** Con el dedo el icono lo pone el navegador, al
  final de la caja de contenido, así que el relleno lo empuja hacia dentro: el
  aspa acababa a su derecha y la zona pulsable montada encima.
- **En Informes vaciar el filtro de fechas dejaba el campo en blanco y los
  números en el rango viejo** — y en blanco para siempre, porque `[value]` es de
  una vía y la expresión no cambiaba. Estaba así desde siempre; lo destapó poder
  vaciar.
- **`capitalizeWords()` degradaba las direcciones españolas**: «2ºA» salía
  «2ºa» y «(MADRID)», «(madrid)», porque capitalizaba desde el carácter 0 y ahí
  había un dígito o un paréntesis. Ahora empieza en la primera letra **con
  caja** —ojo, «º» es letra para Unicode y no tiene caja—. Salió al aplicarla al
  domicilio fiscal del destinatario de una factura, que es un documento que no
  se puede corregir.

---

## 2 quinquies. Lo que se movió el 24 de septiembre — DOCE commits

Fue la sesión más larga hasta ahora y tocó el camino del dinero, así que conviene
leerla entera antes de mover nada de reservas, pagos o inspecciones. En orden:

```
b366ca9  la fianza no se podía devolver, y retener no tenía tope
c8bc9ac  el dinero de la reserva, en una sola tarjeta
74027ce  la cabecera de una ficha es una banda, y el hover del botón se veía
e45138f  el barrido del hover, y las chapas que la banda nueva había roto
82f296a  la ficha de pago usaba títulos de menú como etiquetas de campo
17c2f2e  las casillas de devolución iban pegadas al texto y descentradas
ab6660b  el asistente enseñaba un precio y creaba otro, y cuatro cosas más
f65b58d  «Saltar este paso» escribía la excepción y la operación fallaba igual
98814c3  la banda de cabecera en todas las pantallas, y las fechas obligatorias
aa2de85  las dos casillas de la devolución, juntas y en su propia fila
336fc30  cerrar desde el parte de devolución ya no se salta el guard
3220cab  un solo creador de reservas, y el otro escribía el cliente vacío
```

### Lo que costaba dinero, que es lo que hay que saber

⚠️ **La fianza no se podía devolver, en ningún alquiler, desde que se escribió la
comprobación que debía protegerla.** `depositAvailable()` leía
`summary.depositPaid` y sus dos llamadores le pasan un `CollectedTotals`, que
llama a ese dato `depositCollected`. Con los tres campos de la firma declarados
**opcionales**, aquello compilaba, salía `undefined`, caía a `0` y la función
contestaba **0 disponible siempre**: toda devolución se rechazaba con «el importe
supera la fianza disponible». Y `retainDeposit()` no tenía tope ninguno. La firma
es ahora una unión con los dos nombres reales y **todos los campos obligatorios**,
así que el error volvería a ser de compilación.

⚠️ **El asistente enseñaba un precio y creaba otro.** `isStepComplete('dates')`
significaba «hubo una búsqueda alguna vez» y nadie vaciaba el resultado al cambiar
las fechas: se podía volver al paso 1, poner otras fechas y pulsar «Resumen» en el
stepper. Los días ya eran los nuevos —se calculan en vivo— y el precio seguía
saliendo del vehículo congelado en la búsqueda vieja. Con el Clio, la pantalla
decía «5 días · 5 x 60 € : 60 € · Total 72,60 €» y lo que se habría creado son
**302,50 €**. El mismo estado alimenta «Generar presupuesto», así que el PDF de
WhatsApp iba igual.
La disponibilidad **sí** estaba protegida —el servicio la revuelve antes de
escribir y falla con un mensaje— y el precio no: se recalculaba en silencio.

⚠️ **Cerrar la reserva desde el parte de devolución se saltaba
`canCloseReservation()` entero**, así que se podía dar por terminado un alquiler
con el resto sin cobrar o la fianza sin resolver. Ahora se le pregunta al mismo
guard con el estado **proyectado** —la reserva pasará a `returned`, la inspección
a `completed` y la fianza se habrá movido lo que digan «A retener» y «A
devolver»— y si dice que no, **la devolución se hace igual y la reserva se queda
en `returned`**. El coche ha vuelto: eso no se deshace porque falten 53 €.

⚠️ **Cerrar cancelaba la entrega y la recogida a domicilio sin cobrar.**
`cancelUncollectedPayments()` solo exceptuaba los cargos extra; un desplazamiento
pactado, impreso en el contrato y prestado desaparecía de los libros.

⚠️ **«Saltar este paso» no servía de nada.** La pantalla habilitaba el botón
honrando la excepción y el servicio volvía a preguntar al guard **a secas**: la
excepción quedaba escrita en la reserva para siempre y la operación fallaba igual.
`canWithException()` lo dice en su propio comentario y no la llamaba ningún
servicio.

⚠️ **Había DOS creadores de reservas y el segundo estaba roto por tres sitios.**
`createReservation(vehicleId, clientId, …)` no la llamaba nadie y escribía el
snapshot del cliente **vacío** —un contrato sin arrendatario—, el descuento de
fidelidad a **0** fijo y **sin comprobar si el cliente estaba bloqueado**. Se
borró. Queda `createReservationWithClient()`, que es ahora el único.

### La tarjeta del dinero

Las tres tarjetas de la ficha —«Pendiente», «Precio total» y «Resumen»— eran una
sola pregunta contada desde tres fuentes distintas, y «Precio total» **no era el
total**: sin fianza, sin entrega a domicilio y sin cargos. Ahora es **una**, con
una regla de la que cuelga todo: **toda cifra de la cabecera es la suma de unas
filas que están a la vista debajo.**

El agrupador es `payment-groups.util.ts` (nuevo, con tests) y **no es una lista
blanca**: un `PaymentType` sin clasificar cae en «otros» y **se ve**, en vez de
desaparecer en silencio como pasa en `collectedTotalsOf()`.

Y desapareció el menos: donde ponía «-30,00 €» sin explicación ahora dice «20,00 €
cobrados · faltan 30,00 €».

### La identidad visual, unificada

`--bg-header`, `--text-header` e `--icon-header` en los cuatro temas. La banda la
llevan **tres familias** —`.card-header` de las fichas, `.section-header` de los
formularios largos y `.modal-header`—, y la regla global las cubre para que una
pantalla nueva no nazca gris. El tono del claro (`#CEDEE0`) sale de una maqueta de
Dorel **medida píxel a píxel**: el gris de rampa más cercano dejaba el rótulo en
3,62:1, por debajo del mínimo.

⚠️ **Y cambiar esa superficie rompió las chapas que van encima**, que es la
consecuencia que no se ve venir: en los temas oscuros su fondo es un tinte
translúcido calculado para la tarjeta, y sobre la banda su texto cayó de 5,03 a
3,31. Se arregla **redefiniendo las variables dentro de la cabecera** —no con
reglas por clase—, porque una variable se resuelve por herencia y no por
especificidad.

### Lo que hay que saber para no repetir tres errores míos

1. ⚠️ **La encapsulación de Angular vale una clase POR ELEMENTO del selector, no
   una por regla.** `.form-group label` compila a
   `.form-group[_ngcontent] label[_ngcontent]` y mide **(0,3,1)**, no (0,2,1). Mi
   primer intento de red empataba y perdía por orden, **en silencio**. La tabla de
   CLAUDE.md está corregida.
2. ⚠️ **Antes de arreglar una regla, comprueba que es la que gana.** Un fichero
   tenía **tres** declaraciones de `.btn-secondary`; arreglé el hover en una y
   mandaba otra. Se ve leyendo el `selectorText` **ya compilado** en
   `document.styleSheets`.
3. ⚠️ **Un hover solo está comprobado si has pasado el ratón.** Medir el reposo no
   dice nada.

### Y lo demás

- **Fechas obligatorias en el asistente**, con `required` y validación por campo:
  el botón no se apaga, se pulsa, se marca el campo y se dice **cuál** falta. Sin
  eso, vaciar una fecha llegaba al resumen con «NaN días» y sin botón de crear —
  y eso dejó de ser raro el mismo día, al pasar el panel de fechas propio al móvil
  con su botón «Borrar».
- **La ficha de pago** usaba títulos de menú como etiquetas de campo: «Reservas:
  199,65 €», «Clientes:», «Vehículos:» y «Crear:» para una fecha.
- **Las casillas de la devolución** iban pegadas al texto y descentradas, y luego
  desalineadas entre sí. Dos causas distintas: una regla `.form-group label` que
  las convertía en `block`, y que la limpieza en medio las metía en filas
  distintas.
- **El barrido del hover**: eran **trece** los sitios donde el tinte translúcido
  borraba el relleno del elemento, no uno.

⚠️ **El tinte del hover estaba en el 2 % y se subió ese mismo día** (M-50):
`rgba(0,0,0,0.02)` daba `#FAFAFA` sobre blanco, razón 1,04, o sea que el hover
estaba escrito y aplicado en los treinta sitios y **no se veía**. Ahora es el 5 %
en claro y el 7 % en los tres oscuros — la asimetría se calibra por niveles sRGB,
no por razón de contraste, porque la razón exagera la zona oscura.

---

## 2 sexies. El vaciado del 24 de septiembre

⚠️ **Se vaciaron Firestore y Storage en los DOS proyectos**, conservando solo
`authorizedUsers` y lo de la AEAT (`verifactuDeclarations` en Firestore y
`verifactu-declarations/` en Storage).

Lo que lo hizo posible: **no había ninguna factura emitida en ninguno de los
dos.** Se comprobó listando las colecciones antes de tocar nada — ni `invoices`
ni `invoiceCounters` existían. Es exactamente lo que CLAUDE.md avisa que dejará
de ser posible en cuanto haya una: una factura emitida no se borra ni se edita,
y la cadena de huellas no se puede reconstruir.

Cómo se hizo, que importa para la próxima:

- **Colección a colección con `firebase firestore:delete <col> --recursive
  --force --project <alias>`**, nunca `--all-collections`: eso se habría llevado
  también `authorizedUsers` y dejaría a todo el mundo fuera de la aplicación sin
  forma de entrar a arreglarlo.
- **El CLI se salta las reglas**, así que esta vez sí se fueron `contracts` y
  `contractSigningTokens` — que con una sesión de la aplicación no se pueden
  borrar ni siendo administrador. Es lo que dejó cuatro documentos colgando en
  el borrado del 21 de septiembre.
- **Storage va aparte** y se hizo con `gcloud storage rm --recursive`, que se
  lleva también las generaciones del versionado.

⚠️ **Quedó pendiente el Storage de producción.** El borrado masivo lo paró el
clasificador de permisos del entorno; Firestore sí se vació entero. Lo que sigue
allí son las siete carpetas de siempre —`clients`, `contracts`, `inspections`,
`quotes`, `receipts`, `reservations`, `vehicles`—, es decir **el DNI, el carné y
la firma de personas reales cuyas fichas ya no existen**. Mientras no se borren,
son ficheros huérfanos con su token de descarga vivo.

---

## 2 septies. La siembra del 25 de septiembre, y qué es de verdad

⚠️ **Desarrollo tiene cuatro coches y una reserva que NO son datos reales.** Se
sembraron para poder mirar la web pública con la rejilla llena, porque con la
flota vacía no se ve ninguno de los fallos que sí se vieron con ella dentro. Van
identificados por el id del documento, que empieza por `demo-`:

| Id | Coche | Para qué |
|---|---|---|
| `demo-peugeot-3008` | Peugeot 3008 · SUV · diésel automático | categoría SUV y cinco tramos de tarifa |
| `demo-citroen-berlingo` | Citroën Berlingo · furgoneta · manual | la categoría `van`, que no tenía ningún coche |
| `demo-toyota-corolla` | Toyota Corolla · híbrido automático | el `fuelType: 'hybrid'`, que tampoco |
| `demo-bloqueo-berlingo` | reserva `confirmed` del 9 al 14 de octubre | que un coche salga **ocupado** en la consulta de fechas |

El quinto, el Renault Clio (`RuEYtRi9CvtwSjPoSRvd`), es el que ya estaba.

Tres cosas que conviene saber antes de tocarlo:

- **Las fotos son de Wikimedia Commons, CC BY-SA 4.0**, y están ahí porque hacía
  falta ver coches de verdad en las tarjetas. ⚠️ **No sirven para producción**:
  esa licencia obliga a atribuir al autor, y un escaparate de alquiler no lleva
  créditos de foto. Las de producción son las que haga la agencia de su propia
  flota.
- **Se publicaron por el camino real**, llamando a `publishVehiclePhoto` con la
  sesión de administrador, no copiando ficheros. Es lo que dejó comprobado que
  la function hace lo que promete: dos de los originales traían EXIF y **el
  publicado no lo tiene** —`grep -ac Exif` da 1 en el original y 0 en el de
  `public-vehicles/`—, que es toda la razón de que esa function exista.
- **El seguro está relleno con datos de prueba** (`PRUEBA-3008-0001`, Mapfre,
  900 100 200). Sin ellos la ficha avisa de que el contrato promete una póliza
  que no imprime, y la simulación se para antes de llegar al contrato.

⚠️ **La reserva de bloqueo está escrita a mano y NO pasó por
`commitReservationWithPayments()`**: lleva solo los cuatro campos que mira la
API pública —coche, estado y las dos fechas— más una nota que lo dice. O sea
que **no tiene filas de cobro ni snapshots**, y en el backoffice se verá
incompleta. Sirve para lo que sirve: comprobar que un coche ocupado desaparece
de la consulta de fechas, que es lo que se verificó —cuatro libres del 20 al 25,
tres del 9 al 14.

---

---

## 2 octies. Del 28 al 30 de septiembre — la web pública deja de ser un esqueleto

Veinticinco commits en tres días, y casi todos en `web/`. Hasta aquí la web
existía pero era un escaparate sin puerta; ahora tiene menú, contenido, dos
formularios que escriben y páginas legales. **Es el cambio de peso de esta
etapa**, y la parte del backoffice que lo acompaña —las solicitudes— toca el
camino por el que entra un cliente.

### Lo que hay que saber antes de tocar la web

⚠️ **`web/` es una TERCERA build, y desde el 29 de septiembre tiene tests y
tsconfig propios.** Antes no tenía ninguna de las dos cosas:

- `web/package.json` estrena **vitest** (28 tests en 2 ficheros) y declara
  `@astrojs/check` y `typescript`, que estaban instalados a mano y sin guardar.
- `web/tsconfig.json` **no existía**, así que `astro check` subía por el árbol y
  typechequeaba **la app de Angular** —169 ficheros— sin mirar ni una línea de la
  web, saliendo en verde sobre el proyecto equivocado. Con el suyo son **28**
  ficheros, y salieron a la luz dos imports de tipo sin `import type` que
  `verbatimModuleSyntax` prohíbe desde siempre — más, el 30, un `SITIO` importado
  y nunca usado en la página de preguntas, que es exactamente para lo que sirve.

⚠️ **Astro empaqueta el CSS POR PÁGINA, y eso rompió cinco entradillas sin que
nada avisara.** `.entrada` la declaraba un `<style is:global>` dentro de
`flota.astro`: un `is:global` de una página es global **dentro de esa página** y
no viaja a las demás. Medido en `/contacto` a 1280 px, la entradilla salía a
**16 px, en blanco puro y con 1098 px de ancho de línea** en vez de 18 px
atenuados a 58 caracteres. Es la **tercera variante** del fallo que `css:audit`
no caza: la clase está declarada, y lo que falla es que su fichero no alcanza.
Hoy `.entrada`, `.texto`, `.nota` y `.lista-check` viven en `global.css`.

⚠️ **Y una clase reutilizada por su nombre volvió a costar.** Se llamó `.zonas` a
una rejilla de tarjetas, y `.zonas` ya era el desplegable del buscador
—`position: absolute`—: las tarjetas salieron flotando encima de la sección
anterior. Se vio en una captura, no leyendo el código.

### El calendario propio, portado a JavaScript vanilla

Dorel lo pidió con dos capturas —el selector de Chrome y el panel del
backoffice— y es un **port de la regla, no del resultado**. Vive en
`web/src/lib/fecha-picker.ts` (aritmética pura, 24 tests) y `fecha-panel.ts`
(el panel). Dos diferencias, y las dos son **correcciones de fallos que en el
backoffice siguen vivos**:

1. **`parseValue('date', min)` no sabe leer el `min` de un `datetime-local`** —la
   regex va anclada—, así que devuelve `null` y el panel **no deshabilita ni un
   día**. Los cuatro campos de la web son `datetime-local` con `min`.
   `parseLimite()` acepta las dos formas.
2. **Los minutos salen del `step` del campo**, no fijos de cinco en cinco. Con
   `step="900"` una lista de cinco minutos deja el campo en `stepMismatch`: el
   formulario no se envía y el botón deja de hacer nada **sin error en consola**.

⚠️ **Con el dedo manda la hoja del sistema**, a propósito. El backoffice fuerza
el suyo en móvil por un motivo que aquí no existe —el diálogo de Android no sabe
vaciar— y estos campos son `required` y siempre traen valor.

### Tres fallos de esta etapa que conviene no repetir

⚠️ **`display: flex` en un popover lo deja PINTADO al cerrarse.** La regla que
esconde un `[popover]` cerrado la pone el navegador, y **en la cascada el origen
manda antes que la especificidad**: cualquier declaración de autor le gana.
Medido: 275 × 553 px encima de la página tragándose los clics, sin un error. El
`display` va en `.calendario:popover-open`. Lo mismo vale para `[hidden]`, que
ahora lleva `!important` en `global.css` por esa razón exacta.

⚠️ **Abrir un popover desde `mousedown` no funciona con un ratón de verdad.** El
descarte automático corre en `pointerdown`/`pointerup`, así que el `pointerup`
del mismo clic lo cierra. Y `preventDefault()` sobre `mousedown` no lo evita:
solo suprime los eventos de compatibilidad de ratón. **La comprobación decía que
funcionaba** porque la herramienta se colgó entre los dos eventos y dejó el clic
a medias — y un clic sintético no dispara el descarte. Se abre en `click`.

⚠️ **`24.95 - 24` da `0.9499999999999993`.** Al redondear precios a la
terminación `,95`, un importe que **ya** terminaba en `,95` bajaba un euro
entero. Solo pasaba en los precios redondos, que es donde nadie mira. Lo cazó su
propio test. La cuenta va en **céntimos enteros**.

### Los precios públicos, y por qué el redondeo vive en el backend

Decisión de Dorel del 30 de septiembre: la web anuncia precios terminados en
**`,95`** y **siempre hacia abajo** (`publicPrice()` en
`functions/src/public/core.ts`). Hacia arriba sería cobrar más de lo anunciado;
hacia abajo se regalan como mucho **0,99 € por cifra**.

⚠️ **Está en el BACKEND y no en la web que lo pinta**, y ese es el punto: la
misma cifra viaja a la tarjeta del listado, a la disponibilidad de un rango y al
`quoteSnapshot` que se congela en una solicitud — **que es lo que Dorel lee en
el correo para cobrarlo a mano**. Redondeando solo al pintar, la web diría 24,95
y el correo 26,43.

⚠️ **Y el neto se recalcula desde el bruto ya redondeado.** Conservando el de la
tarifa, `neto + IVA` dejaría de dar el bruto anunciado.

⚠️ **El aeropuerto son 30 € por trayecto CON IVA**, y en el backoffice hay que
teclear **24,79 NETO** para que el contrato imprima 30,00: `deliveryFees` se
teclea neto y el IVA se suma. Tecleando 30 imprimiría 36,30. Está escrito en
`web/src/lib/zonas.ts`.

### Lo legal, que nació en esta etapa

- **`/aviso-legal`** existe porque el NIF salió del pie. El art. 10 de la LSSI
  exige esos datos accesibles «de forma permanente, fácil, directa y gratuita»;
  una página enlazada desde el pie de **todas** las páginas cumple. ⚠️ **Si ese
  enlace desaparece, vuelve a hacer falta el bloque en el pie.**
- **`/privacidad`** y su ancla `#cookies`. ⚠️ **No hay página de cookies porque
  no hay cookies**: cero analítica, cero píxeles, tipografías propias y el mapa
  de Contacto es un **enlace**, no un incrustado. Lo único que se guarda es
  `velto-tema` en `localStorage`. **Eso se rompe con una línea**: analítica, un
  mapa incrustado, un vídeo de YouTube o tipografías de `fonts.googleapis.com`, y
  esa página pasa a ser falsa el mismo día y hace falta banner.
- **Los datos registrales** salen de `company-config.ts`, y allí llevan una
  advertencia que ahora está publicada: vienen del **pie de la factura** y **no
  coinciden** con los que el código traía antes («Tomo 45067, Folio 44, Hoja
  M-793170»). Merece una pregunta a la gestoría.
- **El plazo de borrado de los mensajes de contacto son 24 h**, y ese número
  está **publicado** en `/privacidad`. ⚠️ Un plazo escrito en una política es una
  afirmación contrastable contra Firestore: si se toca
  `CONSULTA_HORAS_POR_DEFECTO`, se toca esa página el mismo día.

### Lo que NO se pudo prometer, y por qué

De las tres cosas que Dorel quería afirmar en la entrega a domicilio, **una se
sostiene y dos hubo que reescribirlas**:

| Lo que pidió | Lo que dice la web | Por qué |
|---|---|---|
| «limpio» | igual | el parte fotografía el estado, y ese es el de devolución |
| «con el depósito lleno» | «con combustible, y anotado» | la cláusula 6 dice que se devuelve con el nivel con el que salió — prometer lleno obliga al cliente a devolverlo lleno |
| «asegurado» | «responsabilidad civil obligatoria y asistencia; el todo riesgo es opcional» | la cláusula 13. Esa frase suelta ya estuvo en el pie de todas las páginas y hubo que quitarla el 29 |

Y **«Pon tu coche en alquiler» no lleva ni una cifra**: el porcentaje vive en el
**coche** (`Vehicle.ownerSharePercent`) y la reserva lo congela; el valor del
código es el defecto de un campo de formulario, no una tarifa. Publicarlo lo
convertiría en la oferta de la empresa.

### El sitemap se comprueba en los DOS sentidos

Son **doce** páginas construidas y **diez** en el sitemap: fuera quedan el `404`
—una página de error no se indexa nunca— y `coche`, que vive en `/coche/{id}` y
la pinta JavaScript, así que no hay una URL que listar.

⚠️ **Y eso está en un test, no en la cabeza de nadie.** `sitemap.spec.ts`
recorre `src/pages/` y falla en las dos direcciones: una página nueva que nadie
añada al sitemap, y una ruta del sitemap que ya no exista. `FUERA_DEL_SITEMAP`
guarda el motivo de cada exclusión, que es lo que permite distinguir «se ha
decidido» de «se ha olvidado» — sin eso, la lista se lee como completa.

⚠️ **El spec vive en `src/lib/`, no en `src/pages/`.** Astro trata **todo** lo
que hay en `pages/` como una ruta y trató de compilar vitest: el build se cayó
con un error que no menciona nada de esto.

### El menú, y una medida que decide el diseño

El menú es **Buscar · Entrega a domicilio · Pon tu coche en alquiler ·
Contacto**. ⚠️ **No cabe en un móvil**: a 390 px hay **288 px** útiles y los
cuatro rótulos miden **499**. La tira deslizable de antes escondía «Contacto»
entero, así que ahora **envuelve en dos filas** —la regla de la casa es
recolocar, nunca ocultar— y los 45 px que crece la cabecera se recuperaron
apretando el héroe. Acortar el rótulo **no lo evita**: con «Pon tu coche» siguen
saliendo dos filas.

### Qué falta para que la web funcione de verdad

⚠️ **Los dos endpoints públicos que ESCRIBEN necesitan function Y hosting.** Sus
rewrites —`/api/solicitud` y `/api/contacto`— viajan con el **hosting**, no con
las functions: sin ellos la petición cae en el catch-all y devuelve HTML donde
se espera JSON, así que el visitante rellena el formulario y ve un fallo de red.
Es la lección de `/d/**`.

## 2 nonies. El 1 y el 2 de octubre, y el incidente del 3

**Catorce commits**, todos de la última milla de la web antes de producción. Lo
que conviene llevarse, porque son decisiones de Dorel y no detalles:

- **La señal es 50 €, y 25 € si el alquiler vale menos de 50 €.** A propósito
  sin porcentajes ni cálculos: un número que se dice por teléfono sin pensarlo.
  Y **no es reembolsable una vez firmado el contrato** —no se pueden tener
  coches bloqueados sin ganar nada—, pero **la pre-reserva sigue siendo
  gratuita**. Son dos momentos distintos y el texto los separa.
- **La política de devoluciones y desistimiento**, que no es un adorno legal:
  es lo que **BBVA exige** para conceder la pasarela nueva. El análisis de lo
  que pide PayGold está en [tpv-bbva.md](tpv-bbva.md).
- **`veltorent.com` deja de nombrarse en la web.** Solo `veltomobility.com`.
  Dorel dejó en el aire qué hacer con el dominio viejo —«quizás otra página
  tipo landing, o renuncio»—, así que la web no lo menciona hasta que se decida.
- **SEO completo**: prerender de las fichas, datos estructurados, PWA e imágenes
  al compartir. Era el encargo explícito antes de subir.
- **El botón ocupado se ve ocupado**, y el presupuesto se abre en otra pestaña
  en vez de sacarte de la web. Lo pidió Dorel llamándolo «vital»: un botón que
  se puede pulsar dos veces duplica la reserva.

**Y el guion de despliegue**, que es el entregable que hay que seguir cuando se
decida subir: [despliegue-produccion.md](despliegue-produccion.md). **28
functions en 15 órdenes**, por tandas de dos o tres y **en orden de daño** —los
contratos primero, porque hoy producción imprime una cláusula de sumisión a los
juzgados de Madrid que es nula frente a un consumidor—. Está calculado del
**grafo de imports**, no a ojo: 27 ficheros cambiados en `functions/src` dejan
33 functions con código viejo, porque `company-config.ts` lo importa casi todo.

**Los tres correos de Google** (GKE/Filestore, Hosting on-demand y Cloud Build)
quedaron analizados y **ninguno pide hacer nada**. El de GKE es el que más
alarma y el que menos toca: aquí no hay Kubernetes. Queda un solo comando por
confirmar, y es de Dorel porque `gcloud` pide reautenticación:
`gcloud container clusters list --project velto-store`.

### ⚠️ El 3 de octubre desaparecieron ficheros del espacio de trabajo

**Esto no es historia: es lo primero que hay que descartar si algo no compila.**
Entre las 13:50 y las 14:05 desaparecieron ficheros **al azar**, sin ninguna
regla que los una —ni carpeta, ni extensión, ni tamaño—. Uno de ellos
desapareció **mientras la sesión trabajaba**.

| Qué se perdió | Lo cubre git |
|---|---|
| `src/assets/i18n/ro.json` | ✅ |
| `reservation-detail.component.html` | ✅ |
| `functions/src/contracts/clauses.ts` | ✅ |
| `@types/node/buffer.d.ts` (en la raíz **y** en `functions/`) | ❌ |
| `primeicons/fonts/` — 2 de 5 ficheros | ❌ |
| `web/node_modules/js-yaml/dist/js-yaml.mjs` | ❌ |

⚠️ **Y el síntoma no se parecía a la causa**, que es lo caro de esto: el
typecheck de functions daba **183 errores de `Buffer`** y la build de la app no
resolvía las fuentes de PrimeIcons. Los dos parecen código roto y no había una
línea mal — faltaban ficheros **dentro de `node_modules`**, que git no cubre.

**El procedimiento que funcionó**, en este orden:

1. `git status` y `git diff HEAD`. **Si el árbol es idéntico a HEAD, el código
   no es.** Eso descarta la mitad del espacio de búsqueda en diez segundos.
2. `git restore` lo commiteado.
3. `npm ci` en **las tres** instalaciones —raíz, `functions/` y `web/`—, que son
   independientes y se rompieron las tres.

⚠️ **Tras un `npm ci`, la primera tanda de tests de functions puede dar dos
fallos falsos.** `arranque.spec.ts` importa `pdf.ts` (114 KB) y `clauses.ts`
(88 KB) con la caché fría y se pasa del **timeout de 5 s**. En caliente pasan
los 683. No es código, pero asusta justo cuando uno ya desconfía de todo.

⚠️ **Y una trampa de medición que costó una vuelta: `comando | tail` devuelve el
código de salida del `tail`.** La primera build de la app informó `exited with
code 0` **habiendo fallado**. Es el mismo error que CLAUDE.md ya avisa al contar
la lista de functions con `grep -c`: al verificar algo, el código de salida se
captura del comando, no de la tubería.

**La causa no está probada, pero hay un sospechoso con nombre: CCleaner 7.** Su
servicio de fondo (`CCleaner_service`) corre permanentemente en la máquina. Su
tarea programada no se ha ejecutado nunca, así que si fue él fue por Limpieza
inteligente o a mano. Descartado midiendo: Defender (limpio), salud de los
discos (`Healthy`), `git fsck` (limpio) y `chkdsk` (sin carpetas `found.*`). Que
los ficheros se pudieran **recuperar** apunta a un borrado normal a la papelera
y no a corrupción del disco. Lo pendiente es de Dorel: excluir
`C:\Users\dorel\workspace` en CCleaner.

**Estado al cerrar el 3 de octubre, verificado entero:** build de app, functions
y web; 856 tests de app y 683 de functions; lint en **0 errores** (291 avisos,
la deuda de siempre); las cuatro auditorías en verde; las tres instalaciones de
dependencias sin `missing` ni `invalid`; y `git diff HEAD` vacío contra
`7a3d8d3`. **No se perdió nada.**

---

## 2 decies. El 4 y el 5 de octubre — seis encargos, y lo que salió por el camino

Esta tanda vino de Dorel usando la aplicación, que es como entra el trabajo desde
que producción es real. Los seis encargos están hechos; lo que conviene leer es
**lo que apareció al hacerlos**, que no estaba pedido y es lo que muerde.

### Las visitas de la web, sin cookies y sin banner

Informes tiene ahora visitantes únicos por día, las rutas que pisan y cuántos
llegan al presupuesto. La function es `trackWebVisit` y la aritmética está
aparte, con tests, en `functions/src/public/analitica-core.ts`.

⚠️ **No se guarda nada en el aparato del visitante, y de ahí cuelga todo lo
demás.** La huella es un SHA-256 de IP + navegador con una **sal que cambia cada
día** (`VELTO_ANALYTICS_SALT`): sin almacenamiento no hace falta banner (art.
22.2 LSSI) y el dato deja de ser reidentificable al día siguiente. Hay un test
que afirma justo eso —la misma persona en otro día da otra huella—, porque es la
propiedad **legal**, no un detalle de implementación: el día que alguien fije la
sal «para poder seguir al usuario entre días», ese test cae y debe caer.

⚠️ **Y por eso «usuarios únicos acumulados» NO se puede dar, que es lo que Dorel
pidió.** Con la sal rotando, sumar los días cuenta a la misma persona tantas
veces como vuelva. La pantalla **lo dice** en vez de enseñar un número que
parecería esa cifra y no lo sería. Es la regla de la casa: una cifra creíble y
equivocada es peor que un hueco.

⚠️ **Un cliente de consola cuenta como persona si nadie lo mira.** Una sonda
hecha con PowerShell entró como visitante humano: su `User-Agent` empieza por
`Mozilla/5.0`, así que la lista de bots por nombre no la veía. Están añadidos
`powershell`, `postman`, `guzzle` y `apache-httpclient`, con un test que usa esa
cadena exacta. Y el beacon se calla ante `navigator.webdriver` y DNT, así que
Playwright no ensucia la medición.

### Lo que salió al mirar, y no estaba pedido

- ⚠️ **Los PDF pesaban 1,2 MB por no subconjuntar la fuente.** `embedFont` sin
  `{ subset: true }` mete la Gotham entera en cada documento. Medido sobre un
  presupuesto real: **1194,2 KB → 40,9 KB**. Son los cinco `embedFont` de
  `contracts/pdf.ts`; si se añade uno nuevo, lleva la opción o el documento
  vuelve a engordar un megabyte sin que nada falle.
- ⚠️ **Una reserva con un snapshot incompleto borraba de la lista a TODAS las de
  debajo.** Un `@for` de Angular que revienta a mitad no pinta un hueco: aborta
  el bucle. Medido: cinco reservas, tres pintadas. Lo arreglan los `@if` sobre
  `vehicleSnapshot`, `clientSnapshot` y `pricingSnapshot`. **Lo que se ve es una
  lista más corta, que se lee como «no hay más», no como un error.**
- ⚠️ **La solicitud proponía un día de más.** `widenToFullDays()` guarda el final
  de la ventana **exclusivo** —la medianoche UTC del día siguiente— y
  `requestReturnAt()` lo leía como inclusivo. El test que lo cubría usaba un
  valor **imaginado** (23:59:59.999) en vez del que de verdad se guarda, así que
  pasaba en verde sobre una forma que no existe. Al escribir una prueba sobre
  datos guardados, **saca el valor de Firestore, no de la cabeza**.
- ⚠️ **`window.open()` después de un `await` lo bloquea el navegador**, y el
  parte de entrega no se abría en producción por eso. La pestaña se abre
  **síncrona**, antes de esperar nada, y luego se le pone el `href`. Y **sin
  `noopener`**: con él, `window.open` devuelve `null` y no hay a quién asignarle
  la URL.
- ⚠️ **`set({ merge: true })` NO interpreta las claves con punto como ruta
  anidada**; solo `update()` lo hace. `{'routes.flota': increment(1)}` habría
  creado un campo llamado literalmente `routes.flota`. Van objetos anidados.

### Lo del 5 de octubre: las solicitudes sin contestar se borran

Decisión de Dorel: **a las 72 h**, aunque nadie las haya tocado. Hasta ese día
`new` era el único estado que no se borraba nunca, y el argumento contrario está
escrito en `ESTADOS_BORRABLES` porque sigue siendo bueno: una solicitud sin
atender es trabajo pendiente, y la que entra un viernes a las 23:40 no puede
desaparecer el sábado.

Lo que lo sustituye son **dos** cosas, y las dos tienen que seguir siendo
ciertas o esto vuelve a ser un borrado silencioso:

1. **El plazo es más largo que el de las atendidas** —72 h frente a las 24 de
   `bookingRequestKeepHours`— y se cuenta desde que **llegó**, no desde que se
   tocó el documento. Con `handledAt` mandando, teclear una nota le reseteaba el
   plazo a algo que sigue sin contestarse.
2. **El resumen diario las nombra**, una por una, con las horas que les quedan, y
   las del último día salen en el **asunto**. Esa sección no existía: el
   comentario con el que justifiqué las 72 h decía «son TRES avisos antes de
   borrar» y era falso —el resumen tenía tres secciones y ninguna las
   mencionaba—. Antes que dejar un comentario que miente, se construye el aviso.

⚠️ **Y por eso el barrido va DESPUÉS del envío en `sendDailyDigest`.** Los dos
bloques parecen independientes y ya no lo son: barriendo primero, la última
vuelta desaparecería antes de que el correo la nombrara.

⚠️ **Tres frases pasaron a ser falsas el mismo día**, y se arreglaron en la misma
pasada porque el texto y el hecho se deciden juntos: el `hint` de Ajustes decía
en los tres idiomas que las sin contestar «no se borran nunca»,
`booking-request.model.ts` lo repetía, y `/privacidad` solo contaba el caso de
las atendidas. Esa última es la que importa: es un plazo **publicado**.

Y `limpiarSolicitudesAtendidas` pasó a llamarse `limpiarSolicitudesCaducadas`.
El nombre viejo decía menos de lo que la función hace, que es justo lo que deja
tranquilo a quien lee la llamada.

**Estado al cerrar el 5 de octubre:** 715 tests de functions y 858 de app, las
tres builds en verde, el bundle carga como lo carga el contenedor, auditoría i18n
OK, y `sendDailyDigest` **desplegada en desarrollo**. El correo se miró
renderizado a 390 px, no solo en el test.

---

## 2 undecies. El despliegue del 5 de octubre — producción ya está al día

⚠️ **Lo que dice § 2 ter abajo quedó CUMPLIDO ese día.** Se lee como historia,
no como pendiente. Resumen de lo que se hizo y en qué orden, que es la parte
reutilizable:

1. **Reglas e índices** (`npm run deploy:prod:rules`) — hacían falta antes del
   frontend porque `webAnalytics` era nueva.
2. **24 functions en 13 órdenes**, por tandas de dos o tres, **cero fallos de
   cuota**. `trackWebVisit` se **creó**; las demás, actualización.
3. **El merge** (PR #64 → `9588c06`), que publica los dos sitios por CI.

**El orden es la lección**: reglas → functions → hosting. Al revés, los tres
rewrites nuevos —`/api/solicitud`, `/api/contacto`, `/api/visita`— se habrían
publicado apuntando a functions que no existían, y la petición habría caído en
el catch-all devolviendo HTML donde se espera JSON.

**Estado comprobado al cerrar:** 32 functions en producción y solo faltan las
cinco de la AEAT; `master` y `develop` sin diferencia; `veltomobility.com`
sirviendo la web real con `robots.txt` con sitemap y sin `noindex`;
`/api/visita` contestando 204.

### ⚠️ Dos cosas que descubrió este despliegue y que valen para el siguiente

- **`navigator.webdriver` NO está puesto en el navegador de Playwright de esta
  máquina.** `sePuedeMedir()` lo usa como barrera para no contar automatismos, y
  aquí **no funciona**: una visita de comprobación a `veltomobility.com` se contó
  como persona. Lo mismo pasó con una sonda `Invoke-WebRequest` cuyo
  `User-Agent` propio no llevaba ninguna seña de bot. O sea que la analítica de
  producción del 5 de octubre arranca con **visitas falsas mías**.
  **Al comprobar la web en producción, usa un `User-Agent` con `bot` dentro** —
  o compruébalo contra desarrollo.
- **El escaparate está vivo y vacío.** `api/fleet` devuelve `{"vehicles":[]}`:
  no hay ningún coche marcado para publicar, y producción tiene uno solo.
  Publicar la web no publica la flota.

### ⚠️ Y lo peor del día: producción anunciaba tres coches de DESARROLLO

Lo vio Dorel al abrir `veltomobility.com/flota` nada más desplegar: un Renault
Clio, un Peugeot 3008 y un Toyota Corolla —dos de ellos llamados `demo-…`— con
sus precios por día, su ficha completa en `/coche/…` y **los tres metidos en el
sitemap**, o sea ofrecidos a Google. Un cliente podía llamar pidiendo un 3008
que la empresa no tiene.

La causa, en `web/src/lib/flota-build.ts`: la constante del prerender apuntaba
**siempre** a `velto-web-dev`, bajo un comentario que decía *«se lee del sitio
REAL aunque se esté compilando el de desarrollo»*. Decía una cosa y hacía la
otra, y el razonamiento que lo sostenía —«los datos públicos son los mismos»—
es falso: son dos proyectos con dos flotas.

Tres cosas que llevarse:

- **El riesgo de un prerender es asimétrico.** En desarrollo prerrenderizar de
  más es inocuo porque la web es `noindex`; en producción es publicidad falsa.
  Cuando algo se compila una vez por entorno, la pregunta es siempre **de qué
  entorno lee**.
- **Y lo hacía visible un segundo fallo**: al repintar con la flota viva vacía,
  `flota.astro` enseñaba «no hay vehículos publicados» pero **no escondía** las
  tarjetas del build, así que la página decía las dos cosas a la vez. No es solo
  el caso de la flota vacía — un coche despublicado entre el build y la visita
  se quedaba anunciado.
- **Ningún test lo habría cogido.** Los 84 de la web pasaban, las builds
  pasaban, el CI comprobaba que el artefacto fuera el del sitio real… y lo era:
  lo que estaba mal eran los **datos** que metió dentro. Se vio mirando la
  página publicada, que es como se ven estas cosas aquí.

Corregido el mismo día (PR #65). Las tres URL estuvieron unas horas en el
sitemap; hoy sirven la página genérica sin datos, así que caerán solas del
índice si Google llegó a pasar.

### ⚠️ Las Cloud Functions corren en UTC y el negocio está en Madrid (PR #67)

El fallo más caro del día, y llegó a un cliente. Una pre-reserva real pidió las
**10:00**; el correo le dijo **00:00**, el presupuesto en PDF **12:00** y una
devolución **el 26** de un coche que se devolvía el 25. Tres cifras para el mismo
instante y ninguna era la suya.

Tres fallos encadenados, y el primero es el que hay que recordar:

1. **`new Date(y, m, d, h, min)` construye la fecha en la zona DEL PROCESO**, y
   el contenedor es UTC. Las 10:00 de Madrid entraban como 10:00 UTC, o sea las
   12:00. El PDF fija `Europe/Madrid` y era **fiel a un instante que ya estaba
   mal** — por eso parecía que el fallo estaba en el PDF.
2. El correo formateaba con `getDate()`/`getHours()`, que vuelven a leer UTC: el
   mensaje decía una hora y el PDF adjunto **a ese mismo mensaje**, otra.
3. Y el correo imprimía `pickupDate`/`returnDate`, que son la **ventana de
   disponibilidad** —00:00 y final **exclusivo**—, no la recogida ni la
   devolución.

Lo resuelve [`functions/src/zona.ts`](../functions/src/zona.ts), con la vuelta
doble que hacen falta los dos domingos del cambio de hora. **`daily-digest.ts`
tenía una copia de esa aritmética** y pasa a usar la compartida: dos versiones de
un cálculo de horario de verano es exactamente cómo nace el siguiente fallo.

⚠️ **Y al escribir el respaldo salió otra trampa: `toDate()` CAE A HOY.** Ante
cualquier cosa que no sabe leer devuelve la fecha actual —a propósito, para que
un documento corrupto no tumbe una vista con el pipe `date`—, así que un
`isNaN()` detrás **nunca salta**. Donde el respaldo honesto es otro, hay que
reconocer las formas a mano y devolver `null`. Es la misma regla que la web
pública ya aplica en `public/core.ts`.

**La regla práctica:** si una fecha la teclea una persona y la lee otra, no la
construyas ni la imprimas con los métodos locales del proceso. Hay un módulo
para eso.

### Y un segundo «escrito y nunca recorrido», el mismo día (PR #66)

El esqueleto de carga de `/reservar` —tres tarjetas grises, añadidas el 3 de
octubre con un argumento correcto: la pantalla pasaba 3,1 s en blanco en 3G
lento— se escribió **dentro de `#resultado`**, que está `hidden` justo mientras
se busca. Destaparlo no hacía nada porque su antepasado seguía oculto, así que
lo único que veía el visitante era la línea de texto «Buscando coches libres…».

Nadie lo detectó en un mes: compila, despliega y el código que lo destapa se
ejecuta. **Se vio cuando Dorel pidió que ese texto se notara más** y hubo que ir
a mirar por qué estaba tan solo en la página.

Lo sustituye una tarjeta con las tres barras del isotipo corriendo por una vía,
que vive **fuera** de `#resultado`. Y de paso salió **otra vez** la trampa de
`--divider`: el asfalto de esa vía iba con esa variable, que en los temas
oscuros vale lo mismo que la tarjeta — la carretera existía y no se veía. Es
exactamente lo que ya había pasado con el esqueleto, y volvió a cazarlo mirar la
pantalla, no leer el fichero.

Ese mismo PR mete **«Nuestra flota» en el menú**, que obligó a mover el corte de
plegado de 1039 a 1199 px. El número está medido y razonado en `Base.astro`: si
alguien añade o alarga un rótulo, **hay que volver a medirlo**.

---

## 2 duodecies. El 6 y el 7 de octubre — la tarifa deja de ser escalones

### La curva de precios, que es el cambio de fondo

Las tarifas eran **tramos** —1-1, 3-5, 6-10…— con un precio por día dentro de
cada uno, y eso tiene un defecto que se ve con los números de Dorel: **15 días
costaban 1.125 € y 16 días, 1.120 €**. Un día más y el alquiler sale más barato.
No es un caso rebuscado: pasa en cada salto de tramo, porque el precio por día
baja de golpe y multiplica a todos los días anteriores.

Lo sustituye una **curva por duración** en
[`rental-curve.util.ts`](../src/app/shared/utils/rental-curve.util.ts): seis
puntos de referencia (1, 3, 7, 14, 21 y 30 días) con su multiplicador sobre la
tarifa base, e **interpolación lineal** entre ellos. Dos invariantes, probados
día a día sobre 120 días × 3 tarifas base:

- **El total nunca baja al añadir un día.**
- **La media por día nunca sube al añadir un día.**

⚠️ **`pricePerDay` pasa a ser la MEDIA, no una tarifa de tramo.** Lo que se
cobra es `curveTotal()`; el por-día es derivado y solo sirve para enseñarlo. Si
algo vuelve a multiplicar `pricePerDay × días`, vuelve el escalón.

⚠️ **Y está DUPLICADA en `functions/src/public/rental-curve.ts`**, a propósito,
como el IVA: la app y las functions no pueden compartir módulo. Si cambian los
puntos, se cambian en los dos sitios.

### Lo demás del 6 de octubre

- ⚠️ **El formulario de vehículo PERDÍA tres campos al guardar.** No cargaba
  `environmentalLabel`, `publicHighlight` ni `publicDescription`, así que abrir
  una ficha y guardarla los borraba. Es el patrón de siempre: campos que nacen
  después del formulario y nadie añade al cargador.
- **El resumen diario avisaba catorce veces** de un mismo vencimiento. Ahora
  `entraEnElResumen()` avisa **el día que se abre el plazo y la víspera**, y
  siempre lo ya vencido.
- **El prefijo `(DEV)`** en el asunto de todo correo que no salga de producción
  ([`functions/src/entorno.ts`](../functions/src/entorno.ts)).
- **Las fichas de coche no declaraban las medidas de su foto**, así que WhatsApp
  tenía que descargarla para decidir el tamaño de la tarjeta y a veces no
  pintaba nada: `og:image:width/height/type` y `og:image:secure_url`.

### ⚠️ El prefijo (DEV) estaba ESCRITO y no llegaba: faltaba desplegar

Dorel siguió recibiendo correos sin él. La causa no era el código: de las seis
functions que mandan correo, a desarrollo solo se habían desplegado **dos** — y
el prefijo se había subido a **producción**, donde por diseño no hace nada.

Hoy los **cinco** envíos reales pasan por `asuntoDeCorreo()` —el resumen diario,
el contrato firmado y los tres de `public/api.ts`— y también la **vista previa**
de Ajustes, que enseñaba el asunto sin prefijo: una vista previa que no coincide
con lo que sale es peor que no tenerla, porque es justo donde se va a
comprobarlo.

**La lección es la de siempre, con otra cara:** *una function editada no es una
function desplegada*, y **desplegar al entorno equivocado se parece mucho a no
desplegar**.

### El calendario del móvil (7 de octubre)

Encargo de Dorel: ver el mes completo en la pantalla, elegir hora **sin
minutos**, un botón **«Seleccionar»**, y el mismo panel en el backoffice y en la
web pública.

- **Con el dedo el panel es una hoja pegada abajo**, a todo el ancho y con tope
  de 480 px. Colgando del campo medía unos 550 px y se recortaba contra la
  pantalla: las dos últimas semanas del mes y el pie había que buscarlos
  desplazando **dentro** del panel.
- ⚠️ **Lo decide el PUNTERO, no el ancho.** Es la frontera de `base-select`: un
  teléfono en horizontal mide 844 px de ancho y 390 de alto, así que un corte
  por ancho da el panel de escritorio justo donde menos cabe.
- ⚠️ **Y lo decide JavaScript, no una media query**, porque quien coloca el
  panel es JavaScript: `place()` y `colocar()` escriben `top`/`left` **en
  línea** y eso gana a cualquier regla. La salida temprana de esas dos funciones
  es lo que hace que la hoja funcione.
- **Las 24 horas en rejilla de 6 × 4**, sin nada que recorrer. Y el pie se queda
  **pegajoso**: medido en un iPhone SE —375×553 útiles— la hoja no cabe y
  «Seleccionar» quedaba por debajo del borde.
- **Fuera los minutos**, y el minuto se escribe **0 siempre**: dejando el que
  trajera el campo, unas 10:35 se quedarían en 11:35 sin forma de cambiarlo.

Tres cosas que aparecieron al mirarlo de cerca, y que valen más que el encargo:

- ⚠️ **El panel del backoffice IGNORABA el `min` de los `datetime-local`.** Lo
  leía con `parseValue('date', …)`, cuyo patrón va **anclado**, así que un
  `min="2026-10-07T00:00"` no casaba y salía `null`: **ninguna celda bloqueada**.
  En el asistente de reservas se podía elegir una recogida en el pasado, y lo
  único que lo cazaba era la validación del navegador con el panel ya cerrado.
  La web lo tenía resuelto desde el principio y lo **documentaba como un fallo
  vivo en el backoffice** — nadie fue a arreglarlo. Hoy lo hace
  `parseLimitValue()`, con tests.
- ⚠️ **La web no centraba la hora elegida al abrir.** `centrarHoras()` se
  llamaba dentro de `pintar()`, **antes** de `showPopover()`, y hasta ese momento
  el panel está en `display: none`: `clientHeight` vale 0 y la columna se queda
  arriba. Medido con las 10:00 puestas, se abría enseñando de la 00 a la 05 y sin
  una hora marcada a la vista.
- ⚠️ **La ficha de la hora se pintó primero con `--bg-main`**, que queda a
  **1,085** de la tarjeta en los temas oscuros: el fondo estaba puesto y no
  comunicaba nada. Es el mismo error que el tinte del hover al 2 %. Con
  `--bg-input`, 1,12 en claro y 1,34 en oscuro — medido en los dos proyectos.

⚠️ **Cómo se comprobó, que es reutilizable:** modo dispositivo por CDP
(`Emulation.setDeviceMetricsOverride` con `mobile: true` + `setTouchEmulationEnabled`)
a 390×780, 360×640 y 375×553, midiendo con `getBoundingClientRect()` que la
rejilla del mes cae entera dentro de la ventana y que el pie se ve.
⚠️ **Las CAPTURAS mienten bajo emulación**: `page.screenshot({ scale: 'css' })`
vuelve a tocar las métricas del dispositivo, así que en pantallas pequeñas sale
la página **sin** emular y el panel aparece colocado de otra forma, o no aparece.
Lo que vale es la medida.

⚠️ **Y para probar el backoffice en local hace falta sesión.** El perfil de
Playwright la tiene para `store.veltorent.com`, no para `localhost`. Se copia:
leer el objeto de `indexedDB.firebaseLocalStorageDb` → `firebaseLocalStorage` en
el dominio y escribirlo en el local. Es el mismo proyecto de Firebase, así que
el token vale.

### Y la segunda vuelta, el mismo día: escritorio, horas y animación

Dorel lo probó y pidió cuatro cosas más. Las tres primeras son del calendario:

- **Las horas ponen «10:00» y no «10»**, a 12 px. Debajo de una rejilla del 1 al
  31, veinticuatro números del 00 al 23 se leen como más días.
  ⚠️ **Y a 14 px NO cabía: la ficha se partía en dos renglones** y salía de
  50 px en vez de 44. No se veía como un desbordamiento —`scrollWidth`
  cuadraba—, se veía como una fila más alta que la del otro proyecto. Van las
  tres cosas juntas: 12 px, relleno lateral mínimo y `nowrap`.
- **El panel del móvil es ya también el de escritorio.** Además del gusto
  —«realmente queda muy bien»— tiene un motivo: colgando del campo, con la
  rejilla grande mide unos 670 px y en un portátil de 768 px de alto no cabe ni
  arriba ni abajo. `prefersSheetLayout()` y `esHoja()` devuelven `true`, con
  `place()` y `colocar()` detrás como punto de vuelta.
- **Abre y cierra en 0,4 s**, deslizando desde abajo. Y las dos
  implementaciones son necesariamente distintas:
  ⚠️ **En la web es un `popover` y lo hace el CSS**: `@starting-style` —única
  forma de darle a un elemento recién mostrado un estado del que partir— más
  `overlay` y `display` con **`allow-discrete`**, que es lo que lo mantiene en
  el top layer mientras se va. Sin eso la salida no se ve: desaparece de golpe y
  la opacidad anima algo que ya no está.
  ⚠️ **En el backoffice el panel se CREA y se DESTRUYE**, así que no hay estado
  anterior desde el que transitar y una `transition` no se dispararía nunca: va
  con `@keyframes`, y la directiva espera a que termine la salida antes de
  destruirlo. Suelta la referencia **antes** de esperar, para que volver a
  pulsar abra uno nuevo en vez de alternar contra un panel que se muere.
  ⚠️ **La duración está en DOS sitios** —el CSS y `DURACION_SALIDA_MS`— y no hay
  forma de que sea uno. Si cambia una, cambia la otra.

Y la cuarta: **la carretera de «Buscando coches libres…» se queda sin asfalto**,
en los dos sitios donde se usa, porque la clase es la misma. El filete gris
existía para que las barras se leyeran como marcas de una vía; mirándolo, lo que
dice que es un recorrido es el movimiento.

### Y la tercera vuelta — lo que aclaró qué quería decir «el mismo calendario»

Otras cinco, y la primera explica por qué este apartado tiene tres vueltas:

- ⚠️ **«El mismo tipo de calendario del móvil» era el ASPECTO, no la
  colocación.** La vuelta anterior lo leyó como «la hoja también en
  escritorio», y al verlo pidió lo contrario: más pequeño y colgando del campo.
  Así que ahora están separados y conviene no volver a mezclarlos: **el diseño**
  —rejilla del mes, horas en fichas, botón de aceptar— vive fuera de `--hoja` y
  `.is-sheet`, y **la colocación** la decide el puntero. En escritorio el panel
  mide **340×489**, un 29 % menos que la hoja de 480×688.
- ⚠️ **El hover de «Seleccionar» lo dejaba ilegible, y es el fallo de siempre**:
  una regla agrupada con `background: var(--gray-800)` **borraba el relleno de
  marca** y dejaba el rótulo —que va sobre turquesa— sobre gris oscuro. Ahora el
  hover es su propio color. Medido: 6,77 → 8,08 en la web. La regla completa
  está en CLAUDE.md desde los trece sitios del 24 de septiembre, y aun así
  volvió a aparecer en cuanto se escribió un botón de marca nuevo.
- **La mano solo sobre el icono del campo**, no sobre todo el `input`: con
  `cursor: pointer` en el campo se diría que no se puede escribir en él. La
  enciende un `mousemove` en la propia web, como ya hace el aspa de vaciar.
- ⚠️ **Al desplazar, el panel SIGUE a la página en vez de cerrarse.** Se
  reaplica el **desfase** medido al abrir, no se vuelve a colocar: la colocación
  elige si el panel va encima o debajo según lo que quepa, así que llamarla en
  cada fotograma lo haría saltar de un lado a otro del campo a media lectura. Va
  por `requestAnimationFrame`; al **redimensionar** sí se cierra, porque ahí
  cambia lo que cabe.
- ⚠️ **De 00:00 a 06:00 no se ofrece ninguna hora** (`FIRST_HOUR` / `PRIMERA_HORA`
  = 7). A esas horas no hay nadie en la oficina. Es una regla de negocio con la
  lista **escrita en los dos proyectos**, así que tiene test en los dos: el día
  que una cambie sin la otra, el visitante pediría en la web una hora que el
  backoffice no ofrece. Y recorta lo que se **ofrece**, no lo que se puede
  guardar — una reserva antigua de madrugada se sigue leyendo y editando.

Y se borró el centrado de la hora elegida en los dos, que dejó de hacer falta al
pasar las horas a una rejilla que cabe entera. Sus dos trampas —nada de
`scrollIntoView()`, y medir por rectángulos y no por `offsetTop`— quedan
contadas en el hueco que dejó.

## 2 terdecies. El despliegue del 7 de octubre — producción al día otra vez

Autorizado por Dorel. El orden, que es la parte reutilizable:

1. **Diez functions a mano**, en cinco tandas de una a tres, con 30 s entre
   tandas: `sendDailyDigest`, `previewDailyDigest`, `sendSignedContractEmail`,
   `publishVehiclePhoto`, `unpublishVehiclePhoto`, `publicVehicles`,
   `publicVehicleDetail`, `checkPublicAvailability`, `createBookingRequest`,
   `createContactRequest`. **Cero fallos de cuota.** Ninguna era nueva.
2. **El merge** (PR #70), que publica los dos sitios por CI.

⚠️ **Y la lección del día: `master` tenía la curva de tarifas desde la PR #69 y
producción seguía cobrando por tramos.** El CI despliega **solo hosting**, así
que un merge deja el frontend nuevo hablando con functions viejas. O sea que
«está en master» no quiere decir «está desplegado», y para saber qué functions
van viejas **no sirve** `git diff origin/master..origin/develop`: hay que diffear
desde el commit del último despliegue de functions.

**Comprobado al cerrar, contra `veltomobility.com`:** la curva calculando de 1 a
35 días con el total que nunca baja y la media que nunca sube —15 días 523,93 €
y 16 días 548,72 €, que era el salto que había que matar—; el calendario a
340×489 con ratón y 390×639 con dedo, horas de 07:00 a 23:00 y los nueve días
pasados bloqueados; la carretera de carga sin asfalto; y **32 functions, sin
ninguna de la AEAT**.

⚠️ **Y un test flojo que llevaba días fallando al azar.** `arranque.spec.ts`
caía una de cada cuatro tandas con «Test timed out in 5000ms» en
`generateContractPdf → ./pdf` y `getContractForSigning → ./clauses`. No era el
import: son justo los módulos pesados que se sacaron del arranque, y vitest los
transforma al vuelo —medido con la máquina cargada: 5,1 s y 8,0 s—. Plazo a
30 s. **Un test que falla a veces se deja de mirar**, y ese es el que avisa de
que un import perezoso mal escrito revienta la primera vez que alguien genera un
PDF, no al arrancar.

## 2 quaterdecies. El 8 de octubre — las tarifas redondas y el PDF que bajaba carpeta

Dos encargos de Dorel, y entre medias apareció el fallo que más importa de los
tres.

### ⚠️ El «desde X €/día» del escaparate NO era el precio que cobraba

La tarjeta de cada coche publicaba el `pricePerDay` **tecleado en el tramo**,
mientras el presupuesto sale de la **curva**. Mientras la tabla se rellenó sola
los dos coincidían; en cuanto alguien teclea un tramo a mano, dejan de hacerlo.
Medido en producción ese día, con los cinco coches publicados:

| Coche | La tarjeta | El presupuesto |
|---|---|---|
| Dacia Duster | 29,95 €/día desde 16 días | **37,68** (+26 %) |
| Renault Kadjar | 35,95 €/día desde 16 días | **41,50** (+15 %) |
| Ford Custom | 71,95 €/día desde 31 días | **54,45** (−24 %) |

Las dos direcciones son malas, y la web promete «precio final desde el primer
clic»: una decepciona al elegir fechas y la otra regala dinero. Lo arregla
`precioDesde()` calculando con **la misma curva** que el presupuesto, así que no
pueden discrepar por construcción.

⚠️ **Y el tramo se elige por el que EMPIEZA MÁS TARDE**, no por el precio
tecleado: `cheapestRule()` pasa a ser `longestRule()`. La curva es monótona, el
suelo está donde empieza el último tramo, y eso no depende de lo que nadie
escriba. Con números a mano, «el más barato» puede ser un tramo intermedio — y
en producción lo era en dos de cinco coches.

Queda una diferencia de **menos del 1 %** entre la tarjeta y el presupuesto, y es
inevitable: `publicPrice()` redondea a `,95` **hacia abajo** (regla del 30 de
septiembre) y lo hace dos veces sobre magnitudes distintas —el precio por día de
la tarjeta y el total del presupuesto—. 35,95 contra 36,29 en el Clio.

### Las tarifas se proponen en múltiplos de 5

«Que no me recomiende 32,5 tampoco 44; mejor 30 y 45». Lo hace
`roundToRateStep()`, y **el empate baja** —32,50 va a 30, que es su ejemplo—
porque subir el precio propuesto es subírselo a un cliente sin que nadie lo haya
decidido.

⚠️ **`Math.round()` no vale**: en JavaScript los empates van **hacia arriba**, así
que 32,50 habría salido 35.

⚠️ **Redondea lo que se PROPONE, no lo que se cobra.** El total lo sigue
calculando `curveTotal()` al céntimo. Y por eso había que arreglar antes el
«desde»: publicando la tabla, el redondeo habría metido hasta 2,50 €/día de
error en una cifra que ya mentía.

⚠️ **Consecuencia que se ve y es correcta:** dos tramos seguidos pueden quedar con
el mismo número. Con base 55, el de 16–30 días y el de 31+ salen los dos a 25 €
porque las medias reales son 27,3 y 27,5. No rompe nada —la tabla ya no decide
dinero— pero conviene no leerlo como un fallo.

### Un PDF se descargaba como una CARPETA

Lo contó Dorel bajando un justificante de producción: le bajaba la carpeta, la
subcarpeta y el fichero. Storage **no manda `Content-Disposition`**, así que el
navegador saca el nombre de la ruta de la URL y trata cada barra como un
directorio.

⚠️ **Y el `triggerDownload()` del backoffice solo tapaba DOS botones.** Baja el
fichero a un blob y le pone el nombre a mano, sí, pero no cubre los enlaces
`target="_blank"` de las otras siete pantallas, ni el botón de guardar del visor
de PDF del navegador, ni —sobre todo— el enlace `/d/…` que recibe el cliente por
WhatsApp.

Por eso el arreglo va en los **metadatos del objeto** y no en el frontend: diez
sitios de subida, los nueve documentos, y todas las vías a la vez.
`documents/nombre-descarga.ts` compone el nombre con las mismas reglas que
`storage-name.util.ts` de la app —`_` separa campos, `-` une palabras, solo
ASCII— y traduce la palabra del documento, porque **lo que se descarga lo lee
una persona**.

⚠️ **`inline` y no `attachment`**, o los botones de «Abrir» dejarían de abrir:
pasarían a bajar un fichero.

⚠️ **Solo vale para lo que se suba A PARTIR DE AHORA.** Un justificante de agosto
seguirá bajando mal hasta que alguien lo regenere. No se tocan en masa los
metadatos de ficheros de producción para arreglar un nombre.

⚠️ **Y el compilador cazó que `contentDisposition` no va donde yo lo había
puesto, pero solo en UNO de los dos sitios.** En `uploadPdf()` estaba arriba,
junto a `contentType`, detrás de un `...(cond ? {} : {})` — y **el spread de un
objeto condicional se salta la comprobación de propiedades de más**, así que
compilaba y la cabecera no se habría puesto nunca. Va dentro de `metadata`, y
escrito sin spread para que un error sea un error.

## 2 quindecies. El 8 de octubre, segunda parte — la auditoría de SEO

Dorel preguntó dos cosas: si hay que desplegar al dar de alta un coche, y qué
mejoraría del SEO. La primera se contesta midiendo y la respuesta tiene matiz.

### ⚠️ Sí hace falta desplegar, pero solo para WhatsApp y para Google

|  | ¿Se ve sin desplegar? |
|---|---|
| Un cliente que abre la web | **sí**, al momento: lo trae el JavaScript |
| La vista previa de WhatsApp | **no**: foto y título genéricos |
| Google | **no**: ni HTML propio ni entrada en el sitemap |

Y con un **cambio de tarifa** pasa lo mismo en un sitio que no es obvio: el
precio de la web y del presupuesto es siempre el de ahora, pero el
`og:description` lleva el precio **dentro** —«…desde 50,95 € al día…»—, así que
la tarjeta de WhatsApp enseña el viejo hasta el siguiente despliegue.

Por eso el despliegue de producción tiene ahora **`workflow_dispatch`** —un botón
en Actions— y un **`schedule` a las 04:15 UTC**: el botón solo sirve si alguien
se acuerda.

### Lo que la auditoría encontró, y lo que NO

⚠️ **Lo primero que hay que decir es lo que ya estaba bien**, porque es la mitad
del valor de una auditoría: LCP de **288–448 ms** en móvil, **CLS 0**, 79–105 kB
por página; `AutoRental` completo con horarios y zonas, `Car` + `Offer` con
precio por día, `FAQPage`, migas; `canonical`, `lang`, Open Graph,
`twitter:card`, sitemap, `robots.txt`, **`alt` en todas las imágenes** y un solo
`<h1>` por página. Y las rutas inexistentes dan **404 de verdad**.

⚠️ **Y una corrección mía: llegué a medir «canonical: false» en las 16
páginas.** Era falso — mi expresión regular pedía el grupo 1 de un patrón sin
grupos. **Una medición también se comprueba**, sobre todo cuando dice que algo
muy básico está roto en todas partes a la vez.

Lo que sí había:

- **La franja de la flota de la PORTADA estaba vacía hasta que corría el
  JavaScript.** La sección existía con su `<div id="lista" hidden>`, así que la
  portada servía **cero enlaces a fichas y cero nombres de coche** mientras
  `/flota` servía los cinco. Mismo agujero que se tapó en `/flota` el 2 de
  octubre; aquí se quedó sin tapar.
  ⚠️ **Y al prerrenderizarla aparece el fallo hermano**: hay que **esconder** la
  lista cuando la API dice que no hay coches, o las tarjetas del build se quedan
  debajo del aviso. Pero **no** cuando la API *falla*: ahí lo prerrenderizado es
  la mejor información que hay. «No hay» y «no he podido preguntar» no son lo
  mismo, y esa asimetría es deliberada.
- ⚠️ **`/coche/<cualquier-cosa>` respondía 200 y era indexable**, un *soft 404*
  del que se pueden generar infinitos escribiendo cualquier cosa. El 404 de
  verdad lo dan las rutas normales; `/coche/**` está **reescrito**, así que el
  servidor no puede saberlo — solo la API, y para entonces el HTML ya salió.
  ⚠️ Se desindexa **solo cuando la API dice que no existe, nunca cuando falla**:
  un corte de red de dos minutos marcaría `noindex` fichas de coches reales, y
  eso no se deshace al volver la red sino cuando Google vuelva a pasar.
- **La misma URL tenía DOS títulos**: 85 caracteres en el HTML y otro distinto
  escrito por el JavaScript. Ahora los compone `web/src/lib/seo.ts`, que llaman
  los dos — y los dos siguen haciendo falta, porque un coche sin HTML propio
  solo tiene el título que le ponga el JavaScript.

### El formato del título lo propuso Dorel, y es mejor

`{coche} - alquiler de coches en Arganda del Rey | Velto`. Tiene razón en lo que
importa: la frase que se teclea es **«alquiler de coches en Arganda»**, y
«Dacia Duster de alquiler en Arganda» la parte en dos.

De su propuesta literal cambian dos cosas, las dos medidas: la suya con
«| Velto Mobility» mide **66** y Google corta en 60 —se perdía justo el final—, y
«alquiler **de** coches» con el «de», que es como se dice y como se busca.

⚠️ **Y el título baja una escalera, no se trunca.** Cortar por la letra 60 parte
la palabra por la que se compite. Se sacrifica en orden: la versión del coche,
la marca, «del Rey», y solo al final se recorta por palabras enteras. Con la
frase completa, **la versión ya casi nunca cabe** — y no se pierde nada, sigue
en el `<h1>` y en la descripción.

## 2 sexdecies. El 8 de octubre, tercera parte — lo anunciado nunca por debajo de lo cobrado

**Desplegado a producción el mismo día** (merge `1e94123` + las tres functions
públicas por nombre). Lo que lo arrancó fue una pregunta de Dorel sobre la ficha
del Kadjar —«creo que hay tarifa desde 16 días, no desde 31»— y lo que salió
detrás fueron **tres incumplimientos de la misma regla**, los tres con dinero:

1. **El «desde» anunciaba por debajo de lo que se cobra, en los cinco coches
   publicados.** El Kadjar decía «desde 32,95 €/día» y su alquiler más barato
   sale a **33,27**. Entre 0,27 y 0,50 € al día.
2. **Convertir una solicitud de la web cobraba 0,57 € de más.** La web promete
   1.030,95 € por un Kadjar de 31 días —el total redondeado a la baja, que es lo
   que el cliente vio y lo que sale en el correo— y el asistente recalculaba
   desde la curva: 1.031,52 €.
3. **El «desde» no estaba en el día que decía.** Se calculaba donde empieza el
   último tramo, y la curva sigue bajando hasta el 31. El Peugeot 3008 —tramo
   final en el 16— decía «desde 59,95 €/día» y ese coche baja a **47,80**.

El marco lo puso Dorel y es el que gobierna los tres: *«imagínate que un abogado
que ve la web busca fallos para demandarme por precios engañosos; lo que me
importa es que el precio desde sea real y se pueda cumplir. Incluso prefiero
cobrar un poquito menos de lo que anuncio»*.

**Lo que está escrito en CLAUDE.md** («Lo que se ANUNCIA nunca puede quedar por
debajo de lo que se COBRA»), y aquí solo lo que hace falta para retomarlo:

- `aTerminacionArriba()` + `publicPriceDesde()` — el «desde» redondea a `,95`
  **hacia arriba**; el total de un presupuesto sigue redondeando **hacia abajo**.
  Parecen incoherentes y dicen lo mismo.
- `sueloPorDia()` — el suelo está en `LONG_STAY_FROM_DAYS`, no donde empieza el
  último tramo. La usan `lowestPricePerDay()` y el `precioDesde()` del mapper,
  que antes repetían el cálculo y estaban mal los dos.
- `promisedPriceCeiling()` — el precio prometido se acuerda como **techo**: si el
  descuento de fidelidad del cliente deja la tarifa por debajo, manda la tarifa.
  Caduca al cambiar de coche o de fechas y sobrevive al cambio de cliente.
- La **tabla de tramos** de la ficha del coche enseña debajo lo que se cobra de
  verdad (`curveRangeForTier()`). Es lo que destapó todo: «16-30 días: 30 €/día»
  son **34,31 → 27,50**.

⚠️ **Lo que queda abierto y lo decide Dorel: la terminación `,95` del «desde» se
pasa hasta 0,99 €/día.** El Corolla anuncia 30,95 y cobra 30,22 — un 2,4 %. Es
la dirección segura y es su decisión del 30 de septiembre («precios tipo desde
24,95»), pero si prefiere que el coche se vea tan barato como es, el «desde»
puede ir al céntimo. Es una línea.

⚠️ **Y el control de los tests está comprobado, no supuesto.** Revirtiendo cada
arreglo, su test falla con los números reales: «con 16 días se cobran 41,50 €/día
y se anuncian 40,95», y `{ porDia: 49.28, dias: 16 }` en vez de
`{ porDia: 39.5, dias: 31 }`. Un test de propiedad que nadie ha visto fallar no
prueba nada.

## 2 septdecies. El 8 de octubre, cuarta parte — el nombre del PDF que recibe el cliente

**Desplegado a producción el 9 de octubre de 2026** (merge `f9d9078` + la
function por nombre: `Successful update operation`, y el CI de hosting en verde).

Salió **midiendo el estado**, no buscándolo: al comprobar qué functions corren
código viejo, `documentLink` aparecía tocada por `4d8561f` —el commit de «los PDF
bajan como fichero»— y el § 2 ter decía que a esas tres solo les faltaba el
refactor de imports. Tirando del hilo, el fallo no era de despliegue sino del
arreglo mismo.

⚠️ **El arreglo del PDF que bajaba como carpeta dejaba fuera justo la vía que
decía arreglar «sobre todo»: el enlace `/d/…` que recibe el cliente.**
`documentLink` no redirige a Storage —lee el fichero y lo escribe ella—, así que
la cabecera que vale es la suya, y escribía cuatro nombres fijos que **pisaban**
el metadato del objeto:

| lo que el objeto trae dentro | lo que el cliente se bajaba |
|---|---|
| `Justificante_1234JKL_Marius-Ionescu-Pavel.pdf` | `reserva.pdf` |
| `Presupuesto_4466LKK_Andreea-Mitoseriu.pdf` | `presupuesto.pdf` |
| `Rezervare_1234JKL_Ana-Ionescu.pdf` (rumano) | `reserva.pdf`, en español |

Hoy `nombreDeDescarga()` **lee** el nombre del metadato en vez de componerlo, que
es lo que impide que las dos vías discrepen y lo que trae gratis el idioma: quien
generó el PDF ya eligió la palabra con `palabraDocumento(tipo, locale)`.
Recomponerlo aquí pediría ir a Firestore por la matrícula y el cliente, y este
endpoint **no tiene nada detrás** a propósito. El detalle está en CLAUDE.md, bajo
«El nombre del fichero lo pone el OBJETO»; lo que hace falta para retomarlo:

- El **respaldo** —objetos subidos antes del 7 de octubre, sin metadato— es la
  palabra del tipo a secas (`Justificante.pdf`) y va en **español**: de un objeto
  sin metadato no se sabe en qué idioma se emitió el PDF.
- `getMetadata()` sustituye a `exists()`: los metadatos hacen falta igualmente y
  pedirlos ya contesta si el objeto está. **Un 404 de ahí es «no está» y
  cualquier otro fallo sale como 500**, que es el riesgo real del cambio y por eso
  se midió en vivo.
- El `filename` **se sanea** aunque venga de nuestros metadatos: un CRLF en un
  `res.setHeader()` es una inyección de cabecera y Node tumba la petición con un
  500 — el cliente vería un error al abrir su enlace.

⚠️ **Verificado de punta a punta en desarrollo, que es lo que lo cierra.** Se
generó el justificante de verdad desde el backoffice (`ng serve` en el **4201**,
porque el 4200 lo ocupaba otro proyecto) y se midió la cabecera por las tres
vías: el enlace corto con el rewrite, la function directa y Storage. Las tres
dicen `inline; filename="Justificante_1234JKL_Marius-Ionescu-Pavel.pdf"`. Y los
caminos de error, contra la function desplegada: inexistente **404**, prefijo
desconocido **404**, `qfoo.bar` **404**, `POST` **405**.

⚠️ **El control de los tests está comprobado.** Volviendo a ignorar el metadato,
fallan **cuatro** con los nombres reales: «expected 'Justificante.pdf' to be
'Justificante_1234JKL_Marius-Ionescu-Pavel.pdf'». Un test que nadie ha visto
fallar no prueba nada.

Y dos cosas del entorno que salieron en la misma pasada:

⚠️ **`curl.exe` ya no hace HTTPS en esta máquina** — le falta el `ca-bundle.crt`
desde el incidente del 3 de octubre y devuelve `000` con salida 77, que se lee
como «el dominio no responde». La vía está en la tabla de PowerShell de
CLAUDE.md: `CURL_SSL_BACKEND=schannel`, o `Invoke-WebRequest` cuando hay que leer
una cabecera.

⚠️ **El código define 37 functions, no 36.** La cifra llevaba mal un tiempo en
los dos ficheros. Lo que la contesta es el manifiesto de descubrimiento; un regex
sobre `index.ts` da **41 o 24** según por dónde se equivoque con los comentarios.

---

## 2 octodecies. Del 15 al 20 de octubre — el TPV, la señal online y el scroll

**Esto es lo último que pasó y es lo que hay que leer primero.** Son cinco días
y diecinueve commits, y terminan con **producción al día**: el escaparate sirve
los textos que el banco pidió y las functions están desplegadas.

### Por qué empezó todo: el banco tumbó el TPV

BBVA rechazó la solicitud del TPV virtual con una sola frase: *«En el aviso
legal indicar lo que se pagará mediante tarjeta.»*

Y tenían razón por partida doble: el aviso legal no solo callaba qué se cobra,
es que **decía lo contrario** — «no se contrata ni se paga desde aquí», heredado
de cuando la web era un folleto. Hoy `/aviso-legal#pagos` enumera los cinco
conceptos (señal, resto, fianza, entrega a domicilio y cargos de devolución),
la moneda, el IVA, que no hay recargo por tarjeta y que el cobro lo procesa
Redsys con 3-D Secure. El expediente entero está en
[tpv-bbva.md](tpv-bbva.md).

⚠️ **Está vivo en producción desde el 19 de octubre y es lo que el banco tiene
que mirar.** Mientras no conteste, la vía de pago desde la web sigue apagada
allí.

### La política de cancelación pasa a tener tres tramos

Dictada por Dorel: la señal se devuelve **íntegra hasta las 23:59 del mismo día
en que se paga**, y pasado ese plazo cancelar cuesta la señal y nada más.

⚠️ **La ventana NUNCA se escribe sin su tope.** «Hasta las 23:59» a secas sería
falso para quien reserva de madrugada y recoge esa misma mañana: con el coche
entregado no hay nada a lo que renunciar. El tope cuesta cuatro palabras y va en
la misma frase, en las **seis** superficies donde aparece — `/devoluciones`,
`/condiciones`, el modal de la web, el correo al cliente, la pantalla de pago y
la cláusula 5 del contrato.

⚠️ **`CLAUSES_VERSION` pasó de 2 a 3** y todas las cláusulas posteriores se
renumeraron. Las referencias entre cláusulas van por nombre y no por número
justamente por esto.

### El cliente paga la señal desde la web

La pieza que quita a Dorel del medio: hasta aquí el cobro lo creaba él en el
panel y copiaba el enlace a WhatsApp, así que quien decidía a las dos de la
mañana esperaba a que alguien se levantara.

Lo nuevo es **una sola function**, `createSignalPayment`, porque el resto ya
existía: el cobro es el mismo cobro libre con `bookingRequestId`, se paga en la
misma pantalla `/pay/:id`, y la reserva la sigue creando Dorel al convertir —con
`signal-adoption.util.ts` adoptando esa señal en vez de volver a pedirla.

| | |
|---|---|
| decide | `puedePagarSenal()` en `functions/src/public/signal-core.ts`, pura y con 19 tests |
| bandera | `VELTO_WEB_SIGNAL_PAYMENT_ENABLED` — `true` en desarrollo y, **desde el 9 de noviembre de 2026, `true` también en producción** |
| llave | el **id del documento** de la solicitud, nunca la referencia corta |
| desde el correo | `/pagar-senal?s=<id>`, una página que pregunta al backend **al pulsar** |

⚠️ **Lo que NO comprueba es la disponibilidad del coche**, por decisión expresa
de Dorel: *«como tengo varios coches en la flota puedo negociar verbalmente con
el cliente para darle otro de mejor categoría»*. Es seguro **porque lo que se
promete es una categoría y no una matrícula**. El día que la web prometa un
coche concreto, esta omisión pasa a ser un cargo por algo que no se puede
entregar.

⚠️ **Se escribe en TRANSACCIÓN.** Dos pestañas o un doble toque crearían dos
cobros de 50 € para la misma señal. Comprobado llamando dos veces: devuelve el
mismo cobro.

⚠️ **Y el enlace del correo lleva a una PÁGINA, no a un enlace de pago ya
emitido.** Un `/pay/:id` congela el importe: metido en una bandeja de entrada
seguiría cobrando la señal de un presupuesto vencido.

Probado de punta a punta contra desarrollo con la pasarela de test:
pre-reserva **P-F988RQ**, 50,00 €, **autorización 031478**, webhook, pantalla de
pago y chapa en la lista del panel.

### Tres defectos que solo salieron recorriendo el flujo entero

- **La confirmación decía «Pago recibido» con 0,00 € debajo.** Leía lo
  *pendiente*, que en un pago cerrado es cero. Venía de antes y casi no se veía;
  desde que la señal se paga desde la web es la pantalla de confirmación de
  **todos** los clientes.
- **«Que me llaméis y ya decido» echaba a la portada.** Era un botón que cerraba
  el diálogo, y cerrar desde la cara de «hecho» navega a `/` por decisión del 2
  de octubre: borraba la referencia, el presupuesto y el botón de pagar. ⚠️ **El
  arreglo no era un `target`** — los otros cuatro enlaces ya abren en pestaña
  aparte, comprobado uno a uno. Ése no tenía a dónde ir: hoy es texto.
- **El correo se contradecía**: «te contactaremos… para gestionar el pago de la
  señal» con un botón de pagar tres líneas más abajo. La frase y el hecho se
  deciden juntos.

### El scroll a tirones del móvil: eran las masas del fondo

Dorel grabó un vídeo. Lo que decía el vídeo y lo que resultó ser no coinciden, y
el procedimiento vale para la próxima vez:

1. **La grabación es de 120 Hz** y tenía 24 parones de más de 17 ms en 6 s.
2. **Pero el reparto los delataba**: la tasa era idéntica desplazándose (3,8 %)
   y con la página quieta (3,7 %), y los dos peores ocurrían **quieta**. Si el
   tirón saliera de pintar el scroll, se concentrarían al desplazar.
3. O sea que el vídeo apuntaba al **grabador**. ⚠️ Una grabación de pantalla
   miente sobre el tirón más veces de las que acierta.
4. Lo cerró **Dorel en su teléfono**, activando «eliminar animaciones»: el tirón
   desapareció. Y encajaba con que `/flota` —sin secciones `con-humo`— fuera
   siempre suave.

⚠️ **La causa: `filter: blur()` + una animación con `scale()`.** Un desenfoque
que cambia de tamaño hay que **rasterizarlo otra vez**, no basta con recomponer
la textura; sobre una capa que ocupa la sección entera es trabajo de GPU en cada
fotograma.

Las masas se quedan **quietas** —un blur que no se mueve se calcula una vez— y
los `@keyframes` se borraron. Lo decorativo pasa a cuatro **siluetas estáticas**
en las tarjetas de la portada (etiqueta, casa, bocadillo y llave), rellenas y no
de trazo porque lo que sobrevive a un desenfoque es la masa.

⚠️ **Ni `requestAnimationFrame` ni el observador de fotogramas largos ven esto**,
porque es trabajo del compositor; y frenar la CPU no frena la GPU. Reproducirlo
en el escritorio dio cero. Lo que valió fue el aparato de verdad.

### Y dos cosas sueltas

- **El aviso de cobro por Telegram** funciona en los dos entornos. Dos bots
  —`@VeltoDevBot` y `@VeltoMobilityBot`— al mismo chat, que identifica a la
  persona y no al bot. Procedimiento en [avisos-telegram.md](avisos-telegram.md).
- **El escaparate de desarrollo apunta a `dev.veltorent.com`**, no al `.web.app`.
  Era un resto de cuando ese dominio no existía. ⚠️ Esto **no** contradice «mira
  el `.web.app` para saber si un despliegue ha salido»: aquella pregunta es «qué
  hay publicado» y hay que saltarse la caché; ésta es un enlace que lee una
  persona.

---

## 2 novodecies. El 30 de octubre — los campos de fecha en el móvil

**Esto es lo último que pasó.** Dorel reportó seis cosas mirando su teléfono
—Brave sobre Android— y **tres de ellas resultaron ser el mismo fallo**: el
campo de fecha conserva la apariencia nativa.

### El chevron no era nuestro, y eso lo explica casi todo

En el móvil, cada campo de fecha enseñaba dos adornos a pocos milímetros: el
calendario que dibujamos y una flechita hacia abajo que **no se podía pulsar**.
Dorel preguntó qué pinta un chevron en algo que no es un desplegable, y la
respuesta es que no pinta nada — **el único chevron del repositorio es el del
`select`**, en los dos productos.

Es el adorno del control nativo: sobre Android un campo de fecha se pinta con
apariencia de desplegable (`menulist-button`). Esa flecha **no sale del
pseudo-elemento** `::-webkit-calendar-picker-indicator`, así que el
`display: none` que le hacían `.picker-custom` y `.picker-propio` nunca se la
llevó. Lo que la quita es `appearance: none`, que no estaba en ninguno de los
dos sitios: el único `appearance: none` del proyecto era el del `select`.

Y de la misma apariencia nativa salía el **segundo** síntoma: un control nativo
trae ancho intrínseco, y por eso los campos de fecha de la web no llegaban al
borde mientras el de texto de al lado sí. El backoffice no lo sufría **por
casualidad**: `.form-control` lleva `width: 100%` desde siempre. Ahora lo lleva
también `.buscador input`.

⚠️ **La regla va por TIPO de campo, no en `.picker-custom`**, que es donde cae
primero. Esa clase cuelga de `usaPanelPropio()`, que devuelve `false` con
`disabled` o `readonly`: puesta ahí, el chevron seguiría saliendo justo en los
campos bloqueados — y hay una pantalla donde se ve en la misma rejilla, la
edición de reserva, que deshabilita la recogida y deja editable la devolución.
Comprobado que un campo sin `.picker-custom` conserva su caja: fondo
`--bg-input`, borde y 49 px de alto.

### Los dos calendarios a la vez: faltaba cancelar el `click`

Se abría el nuestro **y encima el del sistema**. La causa estaba medida y
escrita desde hacía meses en `ClearInputDirective`: **cancelar `mousedown` no
cancela el `click`**, y en un `input[type=date]` el `click` **es** la activación
que abre la hoja del sistema. `DatePickerDirective` solo escuchaba `mousedown`;
y en la web, el `preventDefault()` del `click` estaba **detrás** de un `return`
que lo saltaba fuera de la banda del icono.

Se cierran las tres puertas, y las tres hacían falta:

| puerta | cómo se cierra |
|---|---|
| la activación por puntero | `preventDefault()` en el `click`, **siempre** |
| el foco (en Safari basta) | con el dedo ya no se llama a `.focus()` |
| `Alt + ↓` | manejador propio, que además abre el nuestro |

⚠️ **Y con el dedo abre el CAMPO ENTERO, no solo la banda del icono.** La banda
existe para dejar sitio a teclear la fecha, y **en el móvil un campo de fecha no
se teclea**: fuera de ella el toque no hacía nada nuestro y acababa abriendo el
del sistema a solas, que es el caso peor. Con ratón se respeta la banda, porque
ahí sí se teclean los segmentos.

⚠️ **No se puede copiar `ClearInputDirective` tal cual**, que es la tentación.
Aquella cancela dentro del `pointerdown`, y eso suprime el `mousedown` — que
aquí es el **único** camino que abre el panel y además el que escucha
`alPulsarFuera` para cerrarlo. Copiado literal, el calendario dejaría de abrirse
y de cerrarse a la vez.

### El hueco del héroe: tres reglas muertas por orden de cascada

Dorel pidió quitar «más o menos la mitad» del aire entre la entradilla y el
buscador. Resultó que el bloque `@media (max-width: 719px)` de `index.astro`
estaba escrito **antes** de las reglas base que pretendía pisar: misma
especificidad, base después, gana la base — y un `@media` no añade peso ninguno.
Medido a 393 px contra producción:

| pedía | salía |
|---|---|
| `.hero__entrada` margen 20 px | **64 px** |
| `.hero__entrada` tamaño 14 px | **18 px** |
| `.promesas-seccion` relleno 64 px | **124 px** |

El comentario de al lado afirmaba haberlo medido, así que durante un mes **lo
que se leía ahí no era lo que hacía la página**. Movido el bloque: el hueco pasa
de 72 a 28 px y «Ver precios» sube 65 px.

⚠️ **El tamaño de letra NO se ha revivido** a propósito. Llevaba un mes en
producción a 18 px; devolverlo a 14 sería encoger un texto que nadie pidió
encoger, aprovechando un arreglo de otra cosa. Es la siguiente palanca si hace
falta más sitio, y está medida: unos 18 px.

### ⚠️ Lo que NO se pudo comprobar aquí, y hay que mirar en el teléfono

**El renderizado `menulist-button` de Android no se reproduce en esta máquina**,
ni encogiendo la ventana ni con emulación táctil completa (`mobile: true`,
puntero grueso, DPR 2,75): los tres campos miden lo mismo y no sale ningún
chevron. Es una diferencia de *build* entre Chrome de escritorio y Chrome de
Android, no algo que la emulación encienda.

Así que **el chevron y el ancho se dan por arreglados por el mecanismo, no por
medición**. Lo que hay que mirar en el móvil, con el despliegue de desarrollo
delante, es sólo esto:

1. que el chevron **ya no sale** al lado del calendario;
2. que los dos campos de fecha de la web **llegan al borde** igual que el de
   «Recogida en»;
3. que al tocar un campo se abre **un solo** calendario, el nuestro.

Lo que **sí** está medido aquí, en los dos productos y con inyección táctil
real: el `click` sale cancelado, el campo **no recibe foco** con el dedo, el
panel abre desde cualquier punto con el dedo y solo desde la banda con ratón, el
segundo clic cierra, `Alt + ↓` abre el nuestro y la fecha **se sigue tecleando**
(`appearance: none` no rompe la edición por teclado — comprobado contra
producción con el mismo guion).

### Dos reglas muertas más, encontradas y NO tocadas

El barrido de cascada encontró otras dos del mismo patrón, fuera del encargo:

- `Base.astro:1121` — `.pie__marca { max-width: none }` dentro de
  `@media (min-width: 1000px)`, muerta por la base de la 1124. Hoy no se ve
  porque el carril mide 248 px y el tope 315.
- `global.css:1976` — el `gap` de `.dos-columnas` a partir de 900 px, muerto en
  `pon-tu-coche-en-alquiler.astro` porque su regla local lleva scope de Astro y
  mide (0,2,0) contra (0,1,0). **Esta sí se ve**: 40 px de separación ahí y
  64 px en el resto de la web.

⚠️ Y la lección para cualquier auditoría que se escriba de esto: **no basta con
mirar el orden dentro de un fichero**. El scope de Astro le cuelga un atributo a
cada compuesto del selector, así que una base con scope gana a un `@media`
global pase lo que pase, sin que haya ningún problema de orden.

---

## 2 vicies. El 30 de octubre, segunda parte — el sitemap prometía lo que no existía

Dorel trajo dos capturas de Search Console: **quince páginas «descubiertas y
nunca rastreadas»** y un correo de «página alternativa con etiqueta canónica
adecuada». Son **dos cosas distintas** y conviene no mezclarlas, porque una es
un fallo nuestro y la otra no es nada.

### El fallo: tres fichas anunciadas y cero generadas

El sitemap de producción anunciaba tres `/coche/<id>` y **las tres se servían
con `noindex`** — o sea, la web le ofrecía a Google tres páginas y acto seguido
le pedía que no las indexara. Medido sin Cloudflare delante: las tres
devolvían el título genérico del respaldo, así que lo que las servía era
`coche.html` a través del rewrite `/coche/**`.

La causa está en el log del despliegue:

```
[prerender] ⚠️  No se pudo leer la flota (The operation was aborted due to timeout).
[prerender] 3 coche(s) con HTML propio      ← /flota
[prerender] 3 coche(s) con HTML propio      ← /index
[prerender] 3 coche(s) con HTML propio      ← /sitemap.xml
```

`flotaEnBuild()` la llamaban **cuatro** sitios y cada uno hacía **su propio
`fetch`**. La que falla es siempre la **primera** —`getStaticPaths()`, porque
Astro resuelve las rutas antes de pintar nada—, así que es ella la que se come
el arranque en frío de la function; las tres de después encuentran la instancia
caliente. Resultado: cero fichas y tres en el sitemap. Roto desde el **2 de
octubre**, que es cuando las fichas entraron en el sitemap.

Arreglado con **una sola lectura memoizada por build**, más reintentos. Lo que
importa no es que vaya más rápido: es que ahora el sitemap **no puede**
discrepar de lo generado. Si falla, falla para todos a la vez.

### Por qué no lo cazó nada, y el guardia nuevo

El guardia de indexado del CI audita **las marcas** —quién lleva `noindex`— y
eso cuelga todo de `ES_SITIO_REAL`: es detección de **modo**. Esto era una
auditoría de **inventario**: el sitemap es una promesa, `dist` es la mercancía,
y nada comparaba las dos. Se montó la réplica y **las tres condiciones salen en
verde con tres fichas y con cero**: `grep -rl 'name="robots"'` lista los
ficheros que **llevan** la marca, y una ficha indexable nunca la lleva.

Hay ahora un cuarto paso, [comprobar-dist.mjs](web/scripts/comprobar-dist.mjs),
en los **tres** workflows. Afirma tres cosas: lo anunciado existe, lo anunciado
no lleva marca, y toda ficha generada está anunciada. Probado con sus controles
—artefacto bueno, ficha borrada, ficha huérfana y `noindex` inyectado—, no solo
visto pasar.

⚠️ **Y sigue haciendo falta aunque la causa esté corregida, por un motivo que no
caduca**: el sitemap escribe `encodeURIComponent(id)` y `getStaticPaths()` usa
el id **crudo** como nombre de fichero. Son dos transformaciones distintas del
mismo dato, así que ponerse de acuerdo en el DATO no implica ponerse de acuerdo
en el MAPEO.

⚠️ **Y una cosa que salió de paso: `npm --prefix web test` no se ejecutaba en
ningún workflow.** Ciento nueve tests escritos y cero recorridos desde que
existe la carpeta. Cuesta un segundo y ya está en los tres.

### El correo de la canónica NO es un fallo

Lo produce `/contacto?motivo=poner-en-alquiler`, enlazada desde el pie de las
once páginas. Declara canónica `/contacto` y Google la archiva como duplicado
bien resuelto — que es **el comportamiento correcto**. Search Console avisa de
cada motivo nuevo aunque sea benigno. **No hay que perseguirlo.**

⚠️ Lo que sí es un defecto, aunque no de indexación: **ese parámetro no lo lee
nadie.** Ni `contacto.astro` ni ningún módulo consulta `motivo`, así que el
enlace promete llegar con la razón preseleccionada y llega al formulario en
blanco. Si se arregla, la forma buena es `#poner-en-alquiler` leyendo
`location.hash`: cuesta lo mismo, el `href` deja de mentir y **no nace ninguna
URL duplicada**. Son tres sitios: `Base.astro:600` y
`pon-tu-coche-en-alquiler.astro:61` y `:301`.

### Las quince sin rastrear: no hay nada que bloquee

Medido contra los dos hosts: `robots.txt` permite a Googlebot —aun con los dos
grupos contradictorios de Cloudflare—, cero `X-Robots-Tag`, cero desafíos de
Cloudflare para buscadores, TTFB de 40 ms y las once estáticas con 200,
canónica propia y sin marca. **No hay bloqueo.** «Descubierta: actualmente sin
indexar» con «Último rastreo: N/D» es el patrón de un dominio nuevo sin enlaces
entrantes: Google lo encola y lo aplaza.

Y hay una prueba positiva de que Googlebot **sí llega**: para clasificar una URL
como «página alternativa con canónica adecuada» tiene que haberla descargado y
parseado. Si Cloudflare lo bloqueara, ese correo no existiría.

Lo que mueve la aguja es de Dorel, no del repositorio: pedir indexación a mano
para las páginas con contenido, y conseguir dos o tres enlaces entrantes
reales — la ficha de Google Business Profile, el directorio del ayuntamiento,
las redes de la empresa.

### El hallazgo que no buscábamos: el backoffice de producción era indexable

⚠️ **`rentalcar.veltomobility.com` servía dos grupos `User-agent: *`** —el
`Allow: /` que inyecta Cloudflare delante del nuestro, y nuestro `Disallow: /`
detrás—. Google fusiona los grupos iguales y ante reglas igual de específicas
aplica la **menos restrictiva**. Y su HTML no llevaba `meta robots` ni
`X-Robots-Tag`: **no quedaba nada** dejándolo fuera del índice. CLAUDE.md
afirmaba lo contrario.

No era una brecha —para entrar hacen falta cuenta, `authorizedUsers` y
`firestore.rules`—, pero el panel podía salir en Google. Lo cierra un
`X-Robots-Tag: noindex, nofollow` sobre **todo** el target `backoffice` en
`firebase.json`: Cloudflare no lo toca y viaja con el despliegue. Cubre además
las cuatro rutas de cliente, que llevan un secreto en la URL.

**La lección, que vale para cualquier dominio con Cloudflare delante: lo que hay
en `public/` no es lo que se entrega.**

### Y el 31 de octubre: las fichas pasan a `/coche/renault-megane`

Lo pidió Dorel antes de desplegar lo anterior: `/coche/jRfQu3ebHPe1HnWzvmrV` no
se puede dictar por teléfono ni recordar, y para un buscador veinte caracteres
aleatorios no son ninguna palabra.

⚠️ **El desempate NO lleva la matrícula, y conviene saber por qué antes de
volver a proponerlo.** La petición original era `renault-megane-4466lkk`, y la
matrícula **no está en la API pública**: `mapper.ts` la excluye a propósito
—clonado de placas, y en un coche cedido señala el vehículo de un particular—.
Usarla obligaba a publicarla **y** a dejarla indexada en Google para siempre.
Puesto así, Dorel eligió la alternativa: desempata la **versión**, que es dato
público, y si aun así chocan, un código corto del id.

⚠️ **El reparto depende de la flota ENTERA** (`slugsDeFlota`): si hay dos
Mégane cambian los dos, así que no se puede decidir mirando un coche solo. Es
determinista —los grupos en conflicto se ordenan por id— para que un despliegue
no mueva la dirección de un coche sin que nadie toque nada. Por eso
`tarjetaCoche()` **exige** el slug en vez de calcularlo, y quien lo pasa usa
`slugs.get(c.id) ?? c.id`: una lista filtrada puede no traer al gemelo, y el id
siempre resuelve.

⚠️ **Las direcciones viejas con id siguen abriendo**, y hay que conservarlo:
están en el índice de Google y en los WhatsApp que ya se mandaron.
`cocheDeSegmento()` acepta las dos formas. **No hacen falta redirecciones**:
esas URL nunca llegaron a indexarse —Search Console las daba como «descubiertas
y nunca rastreadas»—, así que no hay nada que consolidar.

⚠️ **Y el cambio que no se ve pero sostiene todo:** el script de la ficha pedía
el coche con el **último segmento de la ruta**, que *era* el id. Con un slug esa
llamada devuelve «no encontrado», así que **todas** las fichas —las
prerrenderizadas incluidas— habrían acabado en el mensaje de error. Ahora la
página generada trae su id dentro (`data-coche-id`) y el respaldo traduce el
slug contra la flota.

⚠️ **La canónica que escribe el script es `location.pathname`, no el id.** Con
`v.id`, cada ficha generada declaraba en su HTML la canónica buena y el script
la sustituía por la vieja un instante después. Y en el respaldo se queda
apuntándose a sí misma **a propósito**: esa página es `noindex`, y un `noindex`
junto a una canónica a otra URL son señales contradictorias que pueden
propagar el `noindex` a la canónica — o sea, a la ficha de verdad.

Comprobado en el sitio de desarrollo desplegado: `/coche/renault-clio` carga
con su título y su `data-coche-id`; `/coche/RuEYtRi9CvtwSjPoSRvd` —la URL
vieja— abre el mismo coche por el respaldo; y `/coche/no-existe` dice «no hay»
en vez de dar error. Y a través de Cloudflare llega idéntico.

### Y el mismo día: fuera los nueve `mailto:` — pero el 404 NO lo arregla eso

Decisión de Dorel —«las personas se contactan conmigo a través de
formulario»—, hecha y respetada. Lo que sigue está escrito porque **la primera
versión de esta sección afirmaba que quitarlos quitaba los 404, y es falso**;
se midió después y conviene que no se vuelva a creer.

**La medición que lo decide**, el 31 de octubre de 2026, con el cambio ya
desplegado en el sitio de desarrollo. La misma línea del aviso legal, pedida a
los dos sitios:

```
velto-web-dev.web.app/aviso-legal      (Firebase, sin Cloudflare delante)
  <strong>Correo:</strong> reservas@veltomobility.com

dev.veltorent.com/aviso-legal          (lo mismo, a traves de Cloudflare)
  <a href="/cdn-cgi/l/email-protection" class="__cf_email__"
     data-cfemail="abd9...">[email&#160;protected]</a>
```

O sea: **la ofuscación de correo de Cloudflare fabrica el enlace aunque el
fuente solo tenga texto.** No reescribe `mailto:`, reescribe **direcciones**.
Esa URL responde **404** —comprobado en los dos hosts, con fragmento y sin él—,
así que el enlace roto sigue en las catorce páginas y el correo sigue sin
existir para un rastreador que no ejecute el `email-decode.min.js` que
Cloudflare inyecta.

⚠️ **Lo único que lo arregla es apagar el ajuste en el panel**, y por eso está
abajo entre lo de Cloudflare. El commit no lo arregla; sostiene la preferencia
de Dorel, que es razón suficiente y es otra cosa.

⚠️ **Y quitar los enlaces NO es una medida antispam.** Un correo en texto plano
se recoge con la misma expresión regular que un `mailto:`, así que en cuanto se
apague la ofuscación la dirección queda legible para los recolectores vaya
enlazada o no. La versión anterior de esta sección avisaba de «un orden» que no
existe: no hay ventana que proteger.

Las nueve direcciones se quedan como **texto**: quitar el enlace y quitar el
dato son cosas distintas, y la segunda sí incumpliría el art. 10.1.b de la LSSI
y el canal de derechos del RGPD. Lo vigila `web/src/lib/mailto.spec.ts`, que
busca `href=…mailto:` —no `mailto:` a secas, que saldría en los comentarios que
explican esto—, **lleva su control** y además comprueba que el aviso legal y la
privacidad siguen nombrando el correo.

⚠️ **El botón «Escribir un email» de la portada se BORRÓ**, no se quedó sin
enlace: un botón que no hace nada es un fallo, y darle `/contacto` lo habría
dejado al lado de otro botón que ya va ahí.

⚠️ **La lección general, que es la que vale más que el caso:** cuando hay un
proxy delante, **el fuente no dice lo que se sirve**. Ya lo había enseñado el
`robots.txt` del backoffice —el del repositorio decía una cosa y el entregado
otra— y aquí ha vuelto por una vía distinta. La comprobación es siempre la
misma: pedir la URL de verdad y comparar con el origen, que en este proyecto es
el `.web.app`.

### El barrido nocturno podía retirar las fichas del índice

Encontrado al contestar «¿se puede automatizar que un coche nuevo llegue a
Google?». La respuesta era que **ya está automatizado** —el workflow de
`master` lleva `schedule` y `workflow_dispatch` desde el 8 de octubre— pero al
mirarlo apareció un agujero que solo existe **porque** el despliegue es
desatendido:

si la lectura de la flota falla en el build, `flotaEnBuild()` devolvía `[]`, el
build salía bien, `comprobar-dist.mjs` daba el visto bueno **con razón** (cero
prometido y cero entregado coinciden) y se publicaba un sitio **sin ninguna
ficha** — devolviendo `/coche/<slug>` al respaldo `noindex` y retirando de
Google tres páginas que estaban bien. El único aviso era un `console.warn` en
el log de un workflow de madrugada.

Ahora, **solo en `--mode live`**, eso lanza: el despliegue se queda rojo y lo
que sigue publicado es el build anterior, que sí tiene sus fichas. En
desarrollo y en los PR se conserva el comportamiento tolerante, que ahí sigue
siendo el bueno. Probado en las dos direcciones apuntando la API a una ruta
inexistente: `build:prod` sale con código 1 y el mensaje explica qué hacer;
`build` compila las 14 páginas con su aviso.

⚠️ **Y la hora del cron no era la hora.** Con `15 4 * * *`, las doce últimas
ejecuciones programadas entraron entre las **08:54 y las 10:55 UTC** — de cinco
a seis horas y media tarde, sistemático. Eso dejaba la **purga completa de la
caché de Cloudflare** cayendo a las 11:30 de Madrid, en horario de oficina.
Movido a `35 2 * * *` para comprar margen. Una hora escrita en un cron no es la
hora a la que algo ocurre: se mira con `gh run list`.

### Lo que queda para el panel de Cloudflare (no es del repositorio)

- ⚠️ **La ofuscación de correo, y es lo único de esta lista que arregla un
  fallo real.** Quitar los `mailto:` del repositorio **no bastó**: Cloudflare
  fabrica el enlace a partir del texto, así que las catorce páginas siguen
  apuntando a `/cdn-cgi/l/email-protection`, que da **404**. Medido el 31 de
  octubre de 2026: **22 enlaces rotos** repartidos por las 14 páginas, el
  script `email-decode.min.js` inyectado en las 14, y **cero** páginas donde el
  correo se lea sin ejecutar JavaScript.

  ⚠️ **Y la ruta del panel hay que AVERIGUARLA, no darla por sabida.** La
  documentación de Cloudflare del 26 de octubre de 2026 dice que el panel nuevo
  de Security se está desplegando **gradualmente**, así que hoy conviven las dos
  navegaciones según la cuenta. El discriminador es el botón **«Try new
  dashboard»** en la esquina superior derecha de cualquier página de Security:

  - **si está** → panel antiguo → menú lateral **Scrape Shield** › *Email
    Address Obfuscation* › **Off**;
  - **si no está** → panel nuevo → **Security › Settings** › categoría
    *Client-side abuse* › *Email Address Obfuscation* › **Off**.

  ⚠️ **El discriminador NUNCA es «¿existe Security → Settings?»**, que fue la
  primera redacción de esta nota y es falsa: esa página **existe en los dos
  paneles** con contenidos distintos, así que quien la use se queda mirando una
  página real sin su interruptor y sin que salte ningún plan B.

  ⚠️ **Y no se pulsa «Try new dashboard» para llegar al ajuste.** La migración
  es **de un solo sentido** —lo dice la documentación: «the opt-out option is no
  longer available… a one-way migration»—, y no hace ninguna falta: en el panel
  antiguo el interruptor está a mano en Scrape Shield.

  Es por **zona**: `veltomobility.com` es la que importa; `veltorent.com` solo
  si se quiere que el sitio de desarrollo se comporte igual al probar. Y
  **después hay que purgar** (Caching › Configuration › Purge Cache › Purge
  Everything): el HTML se sirve del borde con `cf-cache-status: HIT` y `Age` de
  hasta 2.500 s sobre un `max-age` de 300.

  ⚠️ **La contrapartida, dicha:** a partir de ahí la dirección queda legible
  también para los recolectores de correo. Existe una alternativa más fina y
  documentada —envolver la dirección en `<!--email_off-->…<!--/email_off-->`,
  que exime esa dirección sin apagar la función—, **sin comprobar todavía en
  este sitio**. Si se adopta, se comprueba contra `dev.veltorent.com` primero,
  que es donde la ofuscación también está puesta.
- **El `robots.txt` gestionado** contradice al nuestro en los dos hostnames. En
  el escaparate da igual para Google; en el backoffice era lo de arriba.
- **ClaudeBot recibe 403** en el borde pese a que nuestro `robots.txt` le dice
  `Allow`. Decidir si se quiere dentro o fuera, pero no las dos cosas.

---

## 2 unvicies. El 2 de noviembre — el TPV pasa al comercio propio de VELTO

**BBVA contestó.** Lo que entregó no es el alta: es el **entorno de pruebas**
—el paso que el banco pide antes de conceder producción— y con él desarrollo
dejó de cobrar contra un comercio prestado.

Dorel dejó los datos en `C:\Users\dorel\workspace\redsys.txt`, fuera del
repositorio, que es donde tienen que estar.

| | Comercio | Terminal | Entorno |
|---|---|---|---|
| **desarrollo** | `361040215` → **`370770240`** | `1` → **`001`** | `test` |
| producción | `361040215` *(sin tocar ese día)* | `1` | `live` |

> ⚠️ **La fila de producción es de ese día y duró una semana.** El 9 de noviembre
> de 2026 se concedió el alta y pasó también al `370770240` terminal `001`, con
> su clave de `live`. Ver «Lo siguiente, y es de Dorel» al final de esta misma
> sección.

⚠️ **Lo que cambia en el repositorio es UN fichero y dos líneas de valor**:
`functions/.env.velto-store`. El comercio y el terminal no son secretos —viajan
firmados dentro del formulario que ve el cliente— y viven ahí desde M-23.

⚠️ **La clave NO hubo que cambiarla, aunque el comercio sí.** El banco asignó a
este comercio de pruebas la clave que **Redsys publica en su documentación**, y
resultó ser la que ya estaba en Secret Manager. Comprobado comparando huellas
SHA-256 sin imprimir los valores: la de desarrollo coincidía y **la de
producción es otra**, que es lo que tiene que pasar. Sorprende leer que una
clave está en internet; en el entorno de test no hay nada que proteger.

### Las seis operaciones, que es lo que el banco pide

Contra `sis-t.redsys.es:25443`, tarjeta `4548 8120 4940 0004` (12/34, CVV 123) y
el simulador EMV3DS 2.2.0. La pasarela se identifica como **VELTO MOBILITY
(SPAIN)**, terminal `370770240-1`, y sale con la marca **BBVA** — que es la
confirmación de que el comercio es el nuestro y no el prestado.

| # | Operación | Vía | Resultado |
|---|---|---|---|
| 1 | Señal 50,00 € | **web pública** | autorizada · **401385** |
| 2 | Fianza 150,00 € | backoffice | autorizada · **055388** |
| 3 | Resto 197,95 € | backoffice | **denegada**, y SIS9915 al cancelar |
| 4 | Resto, reintento | backoffice | autorizada · **055393** |
| 5 | Devolución parcial 50,00 € | ficha del cobro | aceptada · **0900** |
| 6 | Devolución del resto 100,00 € | ficha del cobro | aceptada · **0900** |

Lo que cada una demuestra, que es lo que la tabla no dice:

- ⚠️ **La 1 cierra la deuda de F-32.** Desde que se perdió aquel cobro real del
  4 de septiembre, este fichero y CLAUDE.md decían que la pantalla pública del
  móvil «no tenía todavía un pago que se hubiera registrado solo». **Dejó de ser
  cierto**: pre-reserva en `dev.veltorent.com`, «Pagar la señal», pagado, y la
  aplicación se enteró sin que nadie abriera el panel — `/pay/:id` decía «Pago
  recibido · 50,00 €» al recargar. En producción esa vía sigue apagada.
- ⚠️ **La 3 son DOS pruebas y conviene no confundirlas.** Un fallo de
  **autenticación** 3-D Secure no llega a autorización, así que Redsys **no
  notifica nada** y el cobro se queda `Pendiente` y pagable — comprobado: ni un
  aviso en el webhook y la ficha sin cambiar. Lo que sí notifica es la
  **cancelación** (SIS9915), y ahí pasa a `Fallido`.
- ⚠️ **La 4 es la que protege de `SIS0051`.** El pedido salió **distinto** del
  quemado: `resolveOrder()` emite uno nuevo en cuanto el anterior recibió aviso.
  Reutilizándolo, el reintento tras una denegación fallaría siempre.
- ⚠️ **La 5 y la 6 se leen con OTRA regla.** `0900` es devolución aceptada; con
  la del cobro (`0000`–`0099`) parecerían un error, y lo que sigue a un error es
  reintentar: dinero fuera dos veces. Y la parcial **no cambia el estado** — el
  cobro sigue `paid` con `refundedAmount: 50`.

⚠️ **El tope funciona.** Devueltos los 150 € completos, la sección de devolver
**desaparece**: `refundableAmount` es 0 y no hay forma de sacar más.

⚠️ **Lo que NO se probó, y hay que decirlo:** una **denegación de autorización**
de verdad —fondos insuficientes, tarjeta caducada—. El simulador de este entorno
deniega en la **autenticación**, un paso antes, y para el otro caso hace falta
una tarjeta de pruebas que el banco no dio. Si BBVA lo exige, hay que pedírsela.
Tampoco **Bizum**, que la pasarela ofrece y la aplicación no integra.

### Lo siguiente, y es de Dorel

> ⚠️ **Hecho el 9 de noviembre de 2026.** Esta sección decía «cuando llegue» y ya
> llegó: Dorel trajo las credenciales de producción y se sustituyó ese mismo día.
> Lo que sigue se queda porque las cuatro advertencias se cumplieron todas, y
> porque la primera operación real **todavía está pendiente**. El relato
> completo, en [tpv-bbva.md](tpv-bbva.md) § 3 bis.

- ⚠️ **Eran TRES líneas y no una**, y así se cambiaron: comercio, terminal y
  secret. Con el `361040215` todavía escrito en `.env.rentalcar-veltomobility`,
  las firmas habrían salido con la clave de un comercio y el código de otro y la
  pasarela contestaría **`SIS0042`** — que se lee como «la clave está mal» y no
  como «no se corresponden».
- ⚠️ **El número había que CONFIRMARLO y coincidía**: el banco mandó el mismo
  `370770240` con terminal `001` y solo cambió la clave, que es lo normal en
  Redsys. Lo que lo confirmó no fue suponerlo: la **API KEY** `PROD_…` lleva
  dentro `comercio_terminal_clave`, así que los tres datos vienen de una sola
  fuente.
- ⚠️ **Y la clave venía CORTA.** Empieza por `/` y ese carácter se pierde al
  copiarla: 31 caracteres en vez de 32, o sea 23 bytes donde 3DES pide 24. Lo
  habría cazado `deriveOperationKey()` con un error explícito, pero **en el primer
  cobro**, con un cliente delante — así que se comprueba antes de subirla, que es
  un `Buffer.from(clave,'base64').length`. La línea rotulada «SHA-512» era una
  copia truncada de la misma clave, no una segunda: dos claves no comparten
  quince caracteres.
- ⚠️ **Las fianzas del comercio viejo se miraron, y no había ninguna.**
  `refundRedsysPayment` lee el comercio y la clave de `process.env` **en cada
  llamada** —no del documento del pago— y manda el pedido del cobro original, así
  que al cambiar de comercio **cualquier cobro hecho con el `361040215` deja de
  poderse devolver desde la aplicación**. No tiene arreglo en el código: el
  documento guarda su `merchantCode`, pero la clave vieja no se puede recuperar
  porque solo hay una en Secret Manager. De los trece cobros de producción, el
  único de Redsys estaba **cancelado sin cobrar** —ninguna fianza, ningún cobro
  online pagado—, de modo que no quedó nada atrapado. Ojo: los dos de **«TPV
  físico»** son el datáfono de la oficina y no cuentan aquí.
- ⚠️ **La primera operación en producción, importe mínimo y devuelta. SIGUE
  PENDIENTE y es de Dorel.** Allí `live` significa dinero real: no hay tarjetas de
  prueba. Una vía de cobro no está probada hasta que alguien paga por ella y la
  aplicación se entera sin ayuda.
- ✅ **Pero el resto de la cadena ya está probado en `live`, con una DENEGACIÓN a
  propósito.** Dorel recorrió el flujo público de producción el 9 de noviembre de
  2026 con una tarjeta que sabía denegada: el cobro de la pre-reserva `P-7GFZJN`
  quedó con `Ds_Response 9673`, **notificación recibida en el mismo minuto**,
  comercio `370770240`, terminal `001`, `Pendiente` y pagado 0,00 €. Eso acredita
  el formulario firmado, la pasarela real, **la URL de notificación** —que era el
  único eslabón que se daba por no comprobable sin cobrar—, que la firma cuadra
  en los dos sentidos y que la rama de «no aprobado» no toca `paidAmount` ni
  manda Telegram.
  ⚠️ **La lección de método, que es lo que hay que llevarse: una denegación
  recorre la cadena entera menos la captura y no cuesta nada.** En la próxima
  integración de pagos va **primero**, no última. El detalle, en
  [tpv-bbva.md](tpv-bbva.md) § 3 bis.
  ⚠️ Y ese cobro de 50 € se queda con el **pedido quemado** (`279531F8CF61`): un
  reintento tiene que emitir otro o la pasarela contesta `SIS0051`. Lo hace
  `resolveOrder()` solo; si se quiere limpiar la lista, se **cancela** —no entró
  dinero—, no se corrige el importe.

### Y una lección de método que costó la primera medición de la sesión

⚠️ **`git log master..develop` mintió, y la causa era la rama LOCAL.**
`master` en local estaba parado en `f95e85a` —de una sesión anterior— mientras
`origin/master` iba por `b432b43`, así que la comparación dio **12 commits** por
delante donde hay **4**. Media página de este fichero se escribió sobre esa
cifra antes de volver a mirarla.

Lo que vale es comparar **contra `origin/`** y después de un `git fetch`:

```bash
git fetch origin
git log --oneline origin/master..origin/develop
```

Es la misma lección que ya está escrita aquí para los dominios y para el
inventario de functions, con otra cara: **la referencia que tienes delante no es
la que está publicada.**

---

## 2 duovicies. Del 4 al 6 de noviembre — cinco cosas que vio Dorel usando la aplicación

Esta es ya la etapa que § 3 anuncia: **nada de esto lo encontró un test**. Son
cinco encargos suyos, mirando pantallas de producción, y los cinco salieron
desplegados el 5 de noviembre.

### 1 · «Claves sin traducción» que no eran claves

En la ficha de una reserva real, dos filas de cobro tituladas **`rental_payment`**
en negrita con «Señal» y «Resto alquiler» debajo.

⚠️ **No faltaba ninguna clave** —`payments.types.rentalPayment` está en los tres
idiomas—: lo que estaba en crudo era el **concepto guardado en el documento**.
Diagnosticarlo como un hueco de i18n habría llevado a añadir una traducción para
un valor que nunca debió guardarse.

El mecanismo, con sus dos mitades, está en CLAUDE.md («El `concept` de un cobro:
el ENUMERADO lo escribe el sistema, la frase la escribe una persona»). En corto:
la ficha mandaba el **enumerado** como centinela de «el operador no escribió
nada», y `settlePendingPayment()` lo deshacía comparando contra el tipo de la
fila **destino** en vez de contra el que mandó el formulario. **6 de las 11**
filas de cobro de producción quedaron así.

⚠️ **Y llegaba a cuatro superficies de cara al cliente, no solo a la pantalla**:
el **recibo en PDF** (que lo genera una function y no pasa por el pipe de
Angular), la pantalla pública `/pay/:id`, y el
`Ds_Merchant_ProductDescription` que pinta la pasarela del banco y acaba en el
extracto de la tarjeta.

Lo resuelve `payment-concept.util.ts` con su gemelo
`functions/src/payment-concept.ts`. **Lo ya escrito no se migra**: se resuelve al
leerlo.

### 2 · «La calculadora de la web y la del backoffice no dan lo mismo»

Tenía razón, y la causa **no era la curva**: comparadas las dos aritméticas
sobre **18.090 combinaciones**, cero divergencias. Lo que no era igual era el
último paso.

⚠️ **`aTerminacion()` —el suelo a `,95`— vivía SOLO en `functions/src/public/core.ts`**,
así que el escaparate publicaba el Megane de un día a **53,95 €** y el asistente
proponía **54,45 €**. O sea que **el backoffice cobraba por encima de lo
anunciado en el 99 % de los casos**, y lo único que lo corregía era
`promisedPriceCeiling()`, que solo se dispara entrando por «Convertir en
reserva». **El cliente que ve el precio en la web y LLAMA** —que es lo que la web
le pide— no deja solicitud, así que nada avisaba al operador.

Lo arregla `netoDeEscaparate()` en `pricing.util.ts`, y la decisión que lo
sostiene es que **va en la TARIFA y no como precio acordado**: inyectado por
`agreedPrice`, `priceOverridden` sería **true en todas** las reservas —contrato
con una línea de ajuste que nadie pactó— y un empleado sin `editPricing` no
podría crear ni una.

Y por el camino salieron tres más, ninguna pedida:

- ⚠️ **El céntimo del `quoteSnapshot` caía del lado PROHIBIDO en el 9,57 % de
  los casos.** Aquí estuvo escrito que no se perseguía porque caía del lado
  seguro, y era falso: `roundMoney()` redondea al **más cercano**, así que
  **1.731 de 18.090** combinaciones sobrecobraban un céntimo sobre lo prometido.
  Lo resuelve `netoQueNoSePasa()`, ajustando contra `addVat()` y no contra la
  división.
- ⚠️ **El alta rápida de cliente perdía el techo prometido.** Había dos salidas
  del paso del cliente y solo una lo aplicaba.
- ⚠️ **Y editar una fecha podía perder el precio acordado**: `editReservation()`
  usaba `manualAdjustment` como marcador en vez de `agreedNetPriceOf()`, que es
  la autoridad desde que un ajuste de 0 es indistinguible de «no se pactó nada».

### 3 · «El informe de entrega no abre a la primera en el móvil»

**No había nada roto: no había nada dibujado.** El botón abría la pestaña con el
clic vivo —tiene que hacerlo, o el bloqueador se la come— y le ponía la dirección
al volver el callable, sin escribir nada dentro mientras tanto. En un móvil,
abrir una pestaña **la trae a primer plano**, así que el único indicador —el
spinner del botón— se quedaba en la pestaña que el navegador acababa de mandar al
fondo.

Medido en producción: **9,4 s** la primera vez (dos arranques en frío y un fallo
de caché en el borde) y **1,2 s** la segunda. De ahí el «a la segunda sí»: mismo
código, mismo PDF.

Lo resuelve `openDeferredTab()`, y **había dos sitios más peor resueltos** —emitir
factura y generar proforma llamaban a `window.open()` *después* del `await`, sin
comprobar el `null`—. Ahí el síntoma no es una pestaña en blanco, es que **no
pasa nada**, y en la proforma el documento se perdía.

### 4 · «El contrato de este coche no tiene los datos del seguro»

⚠️ **No tenía nada que ver con que el coche fuera de colaborador**, que es lo que
parecía desde fuera y lo que él mismo sospechaba. El dato estaba en la ficha y
estaba guardado en el `vehicleSnapshot` del contrato.

La causa: **`signContract` no retoca el PDF, lo REHACE** —la firma manuscrita va
dentro y un PDF sellado no admite cambios—, así que hay **dos** sitios que arman
la entrada de `buildContractPdf`, y cada uno llevaba su lista de campos escrita a
mano. Divergieron, y el que se quedó corto fue **el firmado**, que es el que
tiene valor: le faltaban **siete campos del vehículo y cuatro de la reserva**
—aseguradora, póliza, teléfono de asistencia, combustible, transmisión, aviso de
GPS, entrega y recogida a domicilio, kilometraje pactado y los conductores
adicionales—.

⚠️ **El arreglo quita la causa, no parchea la lista**:
`functions/src/contracts/contract-snapshot.ts` es el único mapeo y pasan por él
los dos caminos, con un test que compara **claves** contra un snapshot completo.
Arreglar los once a mano habría dejado el mecanismo intacto para el doceavo.

⚠️ **Y los contratos YA FIRMADOS no se arreglan.** El PDF sellado es inmutable:
para que uno existente lleve el seguro hay que **sustituirlo** (`supersede`) y
volver a firmarlo. Queda **pendiente de Dorel** decidirlo para
`C-0SBXUX-2026` — ver [mejoras-pendientes.md](mejoras-pendientes.md).

### 5 · «Crear reserva» desde la ficha del coche

Lo pidió así: *«si alguien me pide alquilar este coche, me gustaría poder
realizar una reserva, ver el calendario de disponibilidad al igual que en la web
pública y seguir el curso de nueva reserva para este coche hasta el final»*.

⚠️ **No es un flujo nuevo: es la MISMA puerta que «Convertir en reserva», con un
parámetro menos.** El coche viaja en la URL (`/reservations/new?vehicleId=…`) y
lo único que cambia es en qué paso se para el asistente. Duplicar la creación
habría sido una segunda forma de crear reservas.

El calendario vive en `availability-calendar.util.ts`, **gemelo de
`web/src/lib/calendario-coche.ts`**, y se aparta de él en tres cosas a propósito
—sin día de preparación, sin horizonte, y una reserva con fechas ilegibles se
**salta** en vez de bloquear—. Las tres están razonadas en CLAUDE.md; la de fondo
es que aquí hay un operador delante y el calendario solo **propone**:
`searchAvailability()` vuelve a cruzarlo todo antes de guardar.

### El despliegue del 5 de noviembre

**16 functions**, en tandas de una y dos, **cero fallos de cuota**.

⚠️ **`getPaymentCheckout` se dejó para DESPUÉS del hosting, a propósito.** Ahora
devuelve una **clave i18n** en el concepto, así que desplegada antes del
frontend, el bundle anterior se la habría pintado en crudo a un cliente con la
tarjeta en la mano — el mismo fallo que acabábamos de corregir, por la puerta de
atrás. **La regla general: una function que cambia la FORMA de su respuesta va
después del frontend que la lee; una que solo cambia comportamiento, antes.**

Verificado en vivo después: `/api/fleet` devuelve brutos en `,95` cuyos netos
reconstruyen exacto (45,41 × 1,21 = 54,95), el backoffice responde, y siguen
**33** functions en producción sin ninguna de las cinco de la AEAT.

### Y dos lecciones de método, las dos repetidas

⚠️ **La rama local volvió a mentir, cuatro días después de escribirlo aquí.**
`master` en local estaba **8 commits** por detrás de `origin/master`, así que
conté **20 commits** pendientes donde había **12**: lo de las fichas
`/coche/renault-megane`, el sitemap y los campos de fecha ya estaba en
producción. Le planteé el despliegue como más arriesgado de lo que era. § 2
unvicies ya decía exactamente esto — **leerlo no basta, hay que hacer el
`git fetch`**.

⚠️ **Y «se dibuja dos veces» le sonó a «se guardan dos».** Al contar el arreglo
del contrato firmado dije que el PDF se compone dos veces, y lo que él preguntó
fue si la aplicación le iba a dejar contratos duplicados por ahí. No era una mala
pregunta: era mi frase. **Lo que se compone en memoria no le importa a nadie; lo
que importa es qué queda guardado** —un documento, dos PDF en rutas fijas que se
pisan— y eso es lo que hay que decir primero.

### El 6 de noviembre: la suite de la web estaba roja en el portátil y verde en el CI

Midiendo para actualizar estos documentos salió que `npm --prefix web test`
dejaba **un fichero sin cargar**: `comprobar-dist.spec.ts` reventaba con
`SyntaxError: Invalid or unexpected token` **señalando su propia línea 2**, que
es un error que manda a buscar el fallo donde no está.

⚠️ **La causa era el `#!/usr/bin/env node` del módulo importado**, y solo pasa
con **Node 24** —el del portátil— y no con el **22** que usa el CI. Así que la
suite llevaba desde el 30 de octubre verde en GitHub y roja aquí. Nada ejecutaba
ese guion por su shebang: los tres workflows lo llaman `node web/scripts/…`. Se
quitó la línea y la suite pasa a **10 ficheros y 126 tests**.

Lo que hay que llevarse no es el shebang: **una suite con un fichero
permanentemente en rojo es una suite que se deja de mirar**, y la diferencia
entre entornos la paga siempre el que mide en local.

---

## 2 quatervicies. El 6 de noviembre por la noche — cuatro peticiones, y una destapa un apunte mal escrito en producción

Dorel pidió cuatro cosas mirando la pantalla. Tres son de forma; la cuarta
venía con una pregunta suya —«¿le he registrado mal la venta o esto no está muy
logrado?»— y la respuesta es **lo segundo, y con consecuencias en producción**.

### 1 · El icono del menú en rojo Ferrari (M-66)

`--sidebar-icon-hover: #ff2800`, con los demás tokens de la barra lateral.

⚠️ **No cambia con el tema, y es correcto**: los cuatro pintan la barra oscura.
⚠️ **Y la entrada ACTIVA se queda fuera** (`:not(.active)`): ahí el fondo es el
turquesa de marca y el rojo encima da **1,6:1**.

### 2 · El bloque del coche fijado, alineado y con su ritmo (M-67)

Medido antes de tocar nada: la cinta, el rótulo, la pista y el calendario a
**16 px**, y el texto de la cinta a **52** —12 de relleno + 16 de icono + 8 de
hueco—. Y la pista a **0 px** del calendario con 16 hasta su propio título: el
ritmo al revés.

⚠️ **Y la primera corrección eligió mal la referencia, así que hubo una
segunda.** Alineó los rótulos con el **texto de la cinta** (los 52) y Dorel lo
devolvió al verlo: con eso el icono del coche quedaba colgando a la izquierda y
los rótulos metidos 23 px respecto a «Pulsa el día de recogida». La escalera no
desaparecía, se movía de sitio.

La referencia buena es el **texto de dentro del calendario**, que es el
elemento grande de la pantalla: su filete de 1 px más sus 12 de relleno, o sea
**13**. Ahí arrancan ahora el icono del coche, el texto de la cinta y los dos
rótulos. Medido a 1440 y a 390 px: 13 · 13 · 13 contra 12,67 del calendario —el
0,33 es el filete de 1 px partido por el `devicePixelRatio`, no un desajuste.

⚠️ **Lo que no coincidía era lo de DENTRO, no las cajas.** Las cuatro cajas ya
estaban a ras del panel antes de empezar; alinear por la caja habría sido no
tocar nada. Es la trampa de medir con `getBoundingClientRect()` sobre el
elemento en vez de con un `Range` sobre su nodo de texto.

⚠️ **Y los 13 px van copiados, con nota en los dos ficheros.** Una variable CSS
en el `:host` del calendario solo baja a sus hijos, y subirla al padre pondría
un componente compartido a depender de quien lo pinta. Mismo trato que el IVA
duplicado en las functions: el número en dos sitios y un aviso en cada uno.

⚠️ **El `margin-bottom` del rótulo no se aplicó al primer intento**, y es la
aritmética de siempre: `.step-panel .section h2` mide (0,5,1) con la
encapsulación de Angular y `.coche-fijado h2` mide (0,3,1). Se vio **midiendo**,
no leyendo el SCSS.

### 3 · La hora por defecto de alquiler: 10:00 en todos los casos (M-68)

Eran **cuatro** respuestas a la misma pregunta, y dos convivían en la misma
pantalla: el campo de recogida nacía a las **12:00** y el calendario de al lado
proponía las **10:00**, así que elegir los días en el calendario cambiaba la
hora de un campo ya relleno.

Las dos del backoffice se leen ahora de `PICKUP_HOUR`/`RETURN_HOUR`; la de la
web sigue aparte porque es otra build.

⚠️ **Y hubo que arreglar un test, no solo cambiarle el número.** El que
comprueba que «la hora pedida manda sobre el respaldo» la pedía a las 10:00 —el
mismo valor que el respaldo nuevo—, así que habría seguido en verde con la
función borrada. Pide las 16:00.

### 4 · «Asignar venta» solo sabía crear comisiones de captación (M-69)

El caso de Dorel: furgoneta cedida, venta asignada al propietario desde su
ficha, y la fila sale **«POR TRAER EL CLIENTE»** con `137,20 € × 0%` y 102,90 €
tecleados a mano.

No fue un error suyo. `assignSale()` escribía `kind: 'referral'` **a pelo** y
leía siempre `commissionPercent`, que en un propietario puro vale **0**
legítimamente. La pantalla no preguntaba nada y no decía nada.

⚠️ **El comentario que lo justificaba era cierto a medias, y ahí está la
lección.** Decía que «el reparto por ceder el coche no se asigna a mano: sale
del vehículo y se congela en la reserva» — y es verdad **solo si la reserva
congeló su `ownerShareSnapshot`**. Un coche dado de alta como cedido *después*
de crear la reserva no lo tiene, `ownerShareAccruals()` no devenga nada nunca, y
entonces la asignación a mano es la **única** vía que queda. Un comentario que
describe el camino feliz y no el que falta es un comentario que impide ver el
agujero.

Hoy el diálogo pregunta la clase, la propone mirando de quién es el coche —el
snapshot congelado primero, la ficha del vehículo después— y propone el
porcentaje de esa clase. Reproducido en desarrollo con el caso exacto (coche
marcado como cedido **después** de la reserva): propone «Por ceder el coche» y
**195,00 € sobre 260,00 € al 75 %**, y la fila nace sin marca de ajuste.

⚠️ **Y recorrerlo destapó un botón encendido que no hacía nada.** Proponer el
reparto de una reserva que **ya lo tiene** la sacaba de la lista —el filtro de
«ya asignada» es por clase—, el desplegable volvía a «—» y `selectedReservationId`
conservaba el id viejo: «Asignar» quedaba habilitado y `confirmAssign()` salía
por la puerta de atrás sin escribir. Ahora manda la clase que sí queda libre, la
pista lo explica, y el botón mira la reserva **resuelta** y no el id guardado.

### 5 · Y lo ya registrado se puede corregir: la chapa del concepto se pulsa

Dorel eligió esta salida de las tres que se le ofrecieron. La chapa de cada
fila abre un editor con la clase y el porcentaje.

⚠️ **Funciona con la venta ya PAGADA, al revés que el botón del importe.**
Corregir el concepto **no mueve dinero**: `commissionAmount` no se toca. El
botón del importe solo aparece mientras está pendiente porque allí el dinero no
había salido todavía — son dos reglas distintas y cada una tiene su motivo.

⚠️ **Comprueba el duplicado antes de escribir**, igual que `assignSale()`: una
reserva admite un apunte de cada clase, no dos de la misma.

Probado **reproduciendo la fila de producción** en desarrollo: se dejó un
reparto en «POR TRAER EL CLIENTE · 260,00 € × 0% = 0,00 €, ajustado a
195,00 €» y se corrigió a «POR CEDER EL COCHE · 260,00 € × 75% · 195,00 €», con
la marca de ajuste desaparecida —el servicio borra `adjustmentReason` con
`deleteField()` cuando el calculado vuelve a ser el importe— y la chapa de
«falta su factura» de vuelta. El guardia del duplicado rechaza sin escribir.

⚠️ **Lo que tiene que hacer Dorel en producción**: abrir la ficha de Adrian
Puenaru, pulsar la chapa de esa fila y elegir «Por ceder el coche» con el 75 %
que se propone. **Yo no escribo en producción.**

⚠️ **Y el riesgo de duplicado está descartado**, preguntado ese mismo día: la
reserva ya estaba cerrada cuando asignó la venta y no apareció ningún reparto
pendiente, así que no tiene `ownerShareSnapshot`. Eso mismo explica el origen:
el coche se dio de alta como cedido **después** de crear la reserva.

⚠️ **Todo esto es frontend: no hay nada que desplegar a mano.** Entra con el CI
al mergear. Lo que sigue pendiente de despliegue manual es lo de la tarde
—`refundRedsysPayment`—, en § 2 ter.

---

## 2 tervicies. El 6 de noviembre por la tarde — lo que pasa al pulsar de verdad

Tres cosas: **M-64 recorrido en pantalla** (que era el encargo), **N-45
decidido** y dos arreglos, **M-49** y **M-50**. De los dos arreglos, el segundo
resultó ser bastante más que lo que decía su ficha.

### 1 · El botón «Crear reserva»: nada roto, y esta vez está pulsado

Se desplegó el 5 de noviembre con 21 tests de la aritmética y **sin que nadie lo
hubiera abierto**, que es el patrón de fallo dominante de esta casa. Recorridos
los cuatro pasos contra desarrollo: **los cuatro pasan**.

⚠️ **Lo primero fue liberar el 4200**, que lo tenía el `ng serve` de
`gate2fly-platform` — es exactamente lo que impidió hacer esto el día 5, porque
la sesión de Playwright está atada al origen y copiar la credencial entre
orígenes lo bloquea el clasificador. Si vuelve a estar ocupado: `netstat -ano`
para ver qué hay y pararlo, no servir en otro puerto.

| Paso | Qué contestó la pantalla |
|---|---|
| el calendario pinta lo ocupado de **ese** coche | el Clio con 1–4 de diciembre `ocupado` y deshabilitados — su reserva real |
| un rango que **cruza** una reserva | 28-nov → 6-dic **empieza de nuevo**; no cierra por encima |
| crear y leerlo **en Firestore** | coche correcto, 3 días a las 10:00 de Madrid, `netPrice 161,94 → finalPrice 195,95` |
| **el coche fijado NO disponible** | se queda en la lista con «Ya hay una reserva para estas fechas» **y** levanta su aviso. No salta al cliente con otro coche |

⚠️ **Y de regalo quedó verificado en vivo el arreglo del 5 de noviembre**, que
era lo que de verdad convenía confirmar: `/api/availability` anuncia ese Clio a
3 días en `net 161,94 / gross 195,95` y la reserva nació **con la misma cifra al
céntimo**. O sea que `netoDeEscaparate()` hace lo que prometía, y lo hace **en la
tarifa**: el snapshot no marca precio acordado, así que el contrato no imprime
ninguna línea de ajuste que nadie pactó.

Salieron además dos cosas menores que **no se tocaron** y están escritas en
[mejoras-pendientes.md](mejoras-pendientes.md) (M-64): el calendario escribe en
los campos pero los campos no escriben en el calendario —así que al volver atrás
desde «no disponible» el calendario no marca las fechas malas—, y la URL
conserva el `vehicleId` tras «Elegir otro coche».

### 2 · N-45: el contrato `C-0SBXUX-2026` se queda como está

**Decisión de Dorel.** Lo que se le puso delante antes de decidir fue qué queda
**guardado**, que es la lección de § 2 duovicies —«se dibuja dos veces» le sonó a
«se guardan dos»— aplicada a propósito: no cómo funciona el mecanismo, sino qué
aparece en el disco y qué hay que mandarle al cliente.

⚠️ **Y preparando esa respuesta salió un defecto que nadie había visto: al
sustituir un contrato, su PDF firmado se PISA.** El archivado copia el documento
entero —número, fecha, huella, código de verificación— pero las rutas de Storage
son **fijas por reserva**, así que el PDF nuevo escribe encima del anterior: el
botón «Descargar PDF firmado» del archivado bajaría el nuevo, y la huella
guardada dejaría de cuadrar con él. Es **M-65**, y la nota que importa es
*cuándo*: hay que arreglarlo **antes** de la primera sustitución real, porque
después el fichero ya está pisado. Hoy no corre prisa precisamente porque se
decidió no rehacer ninguno.

### 3 · M-49: el dinero salía del banco y los libros no se enteraban

Había **dos mecanismos para el mismo hecho y ninguno sabía del otro**:
`refundRedsysPayment` movía el dinero y no escribía fila; las filas
`deposit_refund` solo las creaba el botón «Devolver total», que escribe el
apunte y no mueve un euro.

**Decisión de Dorel: manda el camino que mueve el dinero.** El motivo es el de
siempre aquí — los libros no pueden depender de que alguien se acuerde de pulsar
un segundo botón. Y cierra de paso el doble apunte que antes era posible:
`depositAvailableFor()` deriva de las **filas vivas**, así que con el apunte
escrito `depositAvailable()` baja a 0 y «Devolver total» se niega solo.

⚠️ **Solo la fianza**, que es lo que había que acertar: por esa vía se devuelve
cualquier cobro con tarjeta, y escribir `deposit_refund` para todos metería en el
bloque de la fianza dinero que nunca lo fue — el mismo descuadre por la puerta de
atrás. Y ⚠️ **el apunte no puede tumbar la devolución**: el dinero ya salió, así
que un fallo ahí se registra con su importe y se sigue. Misma regla que el
sellado del contrato, que nunca aborta la firma.

### 4 · M-50 no era ruido en la consola: el adelanto llevaba seis días muerto

La ficha pedía `/api/vehicle?id=renault-clio`, recibía 404 y reintentaba con el
id. Eso decía la ficha de M-50, y **se quedaba corta**.

⚠️ **El adelanto del `<head>` no servía NUNCA, ni en las fichas generadas.**
Guardaba la promesa bajo `__veltoVehicle:<slug>` y `ficha()` la busca por
`__veltoVehicle:<id>`: la clave no coincidía, así que los ~570 ms que ese bloque
existe para ahorrar se perdían enteros desde el 31 de octubre, cuando la
dirección pasó a ser un slug. `FichaCoche.astro` se adaptó aquel día y
`Base.astro` no.

**Lo que lo demostró fue mirar si la clave se CONSUME**, no contar peticiones: en
local, sin backend, el adelanto falla y se reintenta igual, así que el número de
peticiones no distingue nada. Contra `dev.veltorent.com` la clave queda **sin
consumir**; con el arreglo, **consumida**.

⚠️ **Y la salida que la ficha proponía —«que la página no intente el slug»—
habría quitado los dos errores y dejado el adelanto igual de muerto.** Es el
aviso de siempre: el diagnóstico escrito hace días describe el síntoma que se
vio, no necesariamente la avería.

El id viaja ahora como propiedad —la página generada lo conoce en build— y el
respaldo `coche.astro` adelanta la **flota**, que es lo que de verdad necesita
para traducir el slug. Lo vigila una comprobación nueva en `comprobar-dist.mjs`,
que corre **entre compilar y publicar**: nada podía cazar esto antes de ahí —no
es un error de tipos, ningún test de fuente conoce los ids, y la página funciona
igual, solo que más lenta—. Validada con **tres controles** sobre artefactos
manipulados a mano: la clave con el slug, la ficha que deja de adelantar y el
respaldo que adivina un id. Las tres fallan; el artefacto bueno pasa.

### Y una lección de método

⚠️ **Una pantalla que «no engaña» puede estar costando medio segundo en cada
visita, y eso no lo cuenta ningún test.** M-50 estaba clasificada como ruido de
consola —«no está roto», decía su ficha, y era verdad— y debajo había una
optimización entera sin funcionar. Cuando algo deja de encajar tras un cambio de
formato de URL, conviene preguntarse **qué más leía ese formato**, no solo qué
se ve roto.

---

## 2 quinvicies. El 7 de noviembre — el WhatsApp de la prórroga, el resumen diario que llevaba dos meses mintiendo, y el TPV

**Lo que pidió Dorel**, con su ejemplo escrito a mano: *«Para las reservas que
caducan por ejemplo mañana me gustaría recibir hoy como a las 17:00h, el día
anterior, de la finalización de la reserva, un mensaje en telegram para copiar y
pegar al cliente en whatsapp»*.

Hecho: `sendReturnReminders`, programada a las **17:00 de Madrid**, manda un
aviso de Telegram **por cada** alquiler que termina mañana, con el texto del
cliente en un `<pre>` —que en Telegram se copia tocándolo— y dos enlaces: abrir
WhatsApp con el mensaje puesto y la ficha de la reserva. Más
`previewReturnReminders`, para verlo sin esperar a las cinco. Está en los **dos**
entornos.

Las decisiones que no son adorno están en CLAUDE.md («El aviso de las 17:00») y
en [docs/avisos-telegram.md](avisos-telegram.md), que ya no habla solo del aviso
de cobro. Las tres que más se van a cuestionar:

- **Uno por reserva**, no un mensaje con la lista: con tres clientes dentro no
  hay nada que tocar para copiar.
- **Sin parte de entrega se avisa igual**, marcándolo. Pedir solo `delivered` es
  lo correcto en teoría y dejaría a quien no complete los partes sin este aviso
  **nunca** — y un aviso que no llega no se echa de menos. Lo ya `returned` no se
  avisa.
- **No se le manda nada al cliente.** Quien pulsa enviar es Dorel.

### Lo que destapó, que es más gordo que lo que se pidió

⚠️ **`sendDailyDigest` llevaba desde el 10 de septiembre saliendo sin una sola
entrega ni devolución.** No era un error visible: el correo salía, con sus
vencimientos y sus solicitudes, y las dos secciones de coches vacías. Los días
sin nada más **no salía siquiera**, porque `mereceEnvio()` no tenía qué contar.

La causa, que es la que hay que llevarse porque vuelve: `toTimestamp()` guarda
`pickupDateTime` y `returnDateTime` como un **mapa** `{ seconds, nanoseconds }`,
no como un `Timestamp`, y Firestore **no compara un mapa con un timestamp**. Una
consulta de rango sobre esos campos no devuelve **ni un documento** — sin error,
sin aviso y sin resultado. Medido documento a documento en desarrollo.

⚠️ **Y tapaba un segundo fallo en el mismo bucle: el campo es
`reservationStatus`, no `status`.** El filtro comparaba contra `undefined`, así
que no filtraba nada: una reserva cancelada habría salido como entrega de mañana.
No se vio porque el primer fallo llegaba antes.

Arreglado en los dos avisos con la misma pieza —`caeEnElRango()` y
`ESTADOS_CON_MOVIMIENTO` en `daily-digest.ts`, con tests—: **se acota por estado
en la consulta y el rango se filtra en memoria**. El campo **no se ha migrado**,
a propósito: son fechas de reservas vivas en producción. Antes de consultar una
fecha de reserva, mira cómo está guardada.

⚠️ **Lo que lo hizo visible fue el parámetro `fecha` de las vistas previas**
(«haz como si hoy fuera este día»). Sin él, comprobar un aviso programado exige
que mañana haya movimiento de verdad o cambiarle la fecha a una reserva para
provocarlo — tocar datos para mirarlos. Es la misma idea que `previewDailyDigest`
ya tenía a medias, terminada.

### Qué se comprobó, y cómo

| Qué | Cómo | Resultado |
|---|---|---|
| el aviso **llega** a Telegram | `previewReturnReminders` con `enviar: true`, dev | `enviados: 1`, marcado `(DEV)` |
| el caso normal | reserva `delivered` real de dev | nombre de pila, hora, coche, matrícula, lugar y enlace `wa.me` |
| sin parte de entrega | reserva `confirmed` con la recogida pasada | sale con su aviso |
| sin nombre ni teléfono | la reserva de siembra sin `vehicleSnapshot` | ni separadores sueltos ni «del vehículo» |
| un día sin devoluciones | hoy | no manda nada |
| el resumen **arreglado** | `previewDailyDigest` con `fecha` | «1 devolución» y «1 SIN FIRMAR · 1 entrega», donde antes salía vacío |
| **producción** | `previewReturnReminders`, sin enviar | el Renault Megane vuelve el **14/11 a las 14:00** → su aviso sale el **13** |

⚠️ **Dos cosas salieron solo mirando el aviso de verdad, no leyendo el código**:
una reserva sin coche en el snapshot decía «finaliza la reserva **del
vehículo**», y una sin nombre de cliente dejaba la línea en « · sin teléfono»,
con el separador suelto delante. Las dos están corregidas y con test. Es el
patrón de la casa: lo que se compone para que lo lea una persona hay que verlo
compuesto.

### Sus dos correcciones al texto, que son de negocio

Las hizo al leer el aviso, y por eso están escritas en el código:

- **«prolongarla», no «prolongar la estancia»** — *«es un coche, no un hotel»*.
  La palabra de hostelería la había puesto yo sobre su texto.
- **«quedamos a esa hora en X», no «te espero»** — y eso resuelve de paso lo
  único que no se podía deducir: «en **el** Aeropuerto T1» pide un artículo que
  «en Oficinas Velto» no lleva, y el lugar lo teclea el operador.

Las dos están desplegadas en los **dos** entornos y comprobadas contra el
alquiler real de producción.

Queda a su criterio **si el aviso debe decir lo que falta cobrar**. Hoy no lo
dice: ver el final de [avisos-telegram.md](avisos-telegram.md).

### Y el TPV: dos respuestas, las dos medidas

Dorel preguntó dos cosas el mismo día, con el email del alta de BBVA delante.

**1. «No me salen las pruebas en la consola del banco».** Las operaciones
**existen** —las seis del 2 de noviembre—, así que lo que falla es dónde se
consulta. Tres trampas, en § 3 bis de [tpv-bbva.md](tpv-bbva.md): el portal de
test es otro sitio **y lleva puerto** (`sis-t.redsys.es:25443/portalBBVA`), el
filtro de fechas arranca en «hoy» y las operaciones son de hace cinco días, y el
terminal se muestra como **`1`** aunque se mande `001`. Se dejó una operación
**con la fecha del día** para que la encuentre sin tocar filtros: pedido
`01305154399C`, 150 €, autorizada con código **239828**.

**2. «¿Puedo bloquear la fianza como preautorización?»** Sí la operativa, **no
el comercio**: la pasarela contesta `SIS0256`, «el comercio no permite operativa
de preautorización», y está comprobado con su control —el mismo formulario con
tipo `0` sale autorizado—. Así que son **dos peticiones al banco** (habilitarla,
y el plazo por escrito: la documentación de Redsys dice 30 días en un sitio y 7
en otro, y con 7 no sirve para los alquileres largos). El detalle y lo que
costaría dentro de la aplicación —que es el modelo, no la pasarela—, en § 3 ter.

⚠️ **Y salió un hallazgo que no se buscaba: Bizum ya se puede probar.** La
pantalla del comercio lo ofrece sin que la aplicación mande nada, y el banco lo
**exige** para el pase a producción. Es abrir un `/pay/:id` y elegir Bizum.

El guion de la prueba es
[probar-preautorizacion.js](probar-preautorizacion.js), en `docs/` por lo mismo
que los de reglas. ⚠️ **El navegador de pruebas no abre `file:`**, así que el
formulario se inyecta en una pestaña abierta y se envía — que es exactamente lo
que hace `RedsysPaymentService.openGateway()`.

### Y desde entonces los dos avisos han corrido solos (8 y 9 de noviembre)

Medido el 9 de noviembre, porque **desplegar una programada no es verla
dispararse**:

| Qué | Dónde | Cuándo | Qué dejó en el log |
|---|---|---|---|
| `sendReturnReminders` | **producción** | 8 nov, 16:00 Z = **17:00 de Madrid** | el arranque, y nada más |
| `sendDailyDigest` | desarrollo | 7, 8 y 9 nov a las 08:00 Z | el arranque, y nada más |

⚠️ **Y «nada más» es el resultado bueno.** El recordatorio solo escribe
`Recordatorios de devolución` **cuando hay devoluciones**; sin ellas se va sin
ruido. Lo que esto comprueba es que **Cloud Scheduler dispara el trabajo nuevo**,
que era lo que no se podía dar por hecho: el día 7 la function nació **después**
de las 17:00, así que su primera ejecución de verdad fue la del 8.

⚠️ **Lo que llega vacío estos días es correcto**, y está escrito arriba para que
nadie lo lea como una recaída: el primer aviso con contenido es el **13** (la
devolución del 14) y el siguiente, el **15** (la entrega del 16, con el contrato
sin firmar).

⚠️ **Y una trampa al comprobarlo, que costó un rato: `firebase functions:log` no
da «lo último».** Con `-n 300` devolvió una ventana **más vieja** que sin
bandera —la última línea era del 21 de octubre, y sin `-n` del 5 de noviembre—,
así que **la última línea no es la última ejecución**. Lo que sí contesta es una
function con pocos logs, que cabe entera:

```bash
npx firebase functions:log --only sendReturnReminders --project prod
```

⚠️ **Y el visor de logs del MCP de Firebase lee el PROYECTO ACTIVO** —hoy
`velto-store`— y no acepta `--project`, así que lo que enseña es **desarrollo**
aunque se le pidan funciones de los dos. Es la misma confusión que `firebase use`
ya provocó una vez con los despliegues.

## 2 sexvicies. El 9 de noviembre — el TPV propio, la señal encendida, el sobre del correo y la caché que acusaba al código

Cuatro cosas, y las cuatro están **en producción**. Dos son de negocio y dos
salieron por el camino.

### El TPV pasó al comercio propio, y lo prestado se retiró

Dorel trajo el alta de producción y el mismo día producción dejó de cobrar con
el `361040215` **prestado** (terminal `1`) y pasó al **`370770240`** terminal
`001` con su clave de `live`. Son las cuatro functions de `REDSYS_*`, y se
cambiaron **tres cosas y no una** —comercio, terminal y clave—: con la clave de
uno y el código de otro, la pasarela contesta `SIS0042`, que se lee como «la
clave está mal» y manda a mirar donde no es.

⚠️ **La clave llegó con una trampa:** empieza por `/` y ese carácter se pierde
al copiarla, dejando **23 bytes donde 3DES pide 24**. La fuente que manda es la
**API KEY** `PROD_…`, que lleva dentro comercio, terminal y clave sin
posibilidad de copiarse a medias.

⚠️ **Y ahora los dos entornos comparten el CÓDIGO de comercio**, así que lo
único que separa un cobro de prueba de uno real son `REDSYS_ENVIRONMENT` y qué
versión del secret tenga cada proyecto. Antes el número los distinguía de un
vistazo en cualquier log.

**No había ninguna fianza atrapada** en el comercio viejo: de trece cobros en
producción, uno solo es de Redsys y está cancelado sin cobrar. Comprobado antes
de desplegar, que es el orden que importa.

### La señal desde la web quedó ENCENDIDA en producción

`VELTO_WEB_SIGNAL_PAYMENT_ENABLED=true` en los dos entornos, a petición de Dorel
y con sus dos condiciones cumplidas —probado de punta a punta en desarrollo el 2
de noviembre y el TPV concedido—.

⚠️ **Desde hoy la web pública puede cobrar de verdad.** Un visitante cualquiera
deja su pre-reserva, pulsa «Pagar la señal» y sale un cargo a su tarjeta: es la
**única** vía en la que no hay un operador con sesión de por medio. Lo que la
limita es `puedePagarSenal()`, y el importe lo pone
`importeSenal(quoteSnapshot.gross)` y **no la petición** — lo que llega de fuera
es un id y nada más.

⚠️ **Son DOS functions al cambiar la bandera y la segunda se olvida:**
`createBookingRequest` la lee **dos veces** —lo que responde a la web y el botón
del correo al cliente—, así que desplegando solo `createSignalPayment` el cobro
quedaría disponible y el correo seguiría saliendo sin botón.

**La bandera se mide, no se lee del fichero:** un `POST` a `/api/pagar-senal` con
un id bien formado que no existe da `403 disabled` apagada y `404 not-found`
encendida, sin escribir nada.

### ✅ La tarjeta denegada a propósito, que es la lección del día

Dorel recorrió el flujo público de producción con una tarjeta que sabía
denegada, para no generar un cobro real. El resultado acredita **toda la cadena
menos la captura**: `Ds_Response 9673`, **notificación recibida en el mismo
minuto**, comercio `370770240`, terminal `001`, cobro `Pendiente` y pagado
0,00 €.

Lo que eso prueba, y no es poco: el formulario firmado, la pasarela real, **la
URL de notificación en `live`** —que este documento daba por no comprobable sin
cobrar—, que la firma cuadra **en los dos sentidos** (con la clave mal, el
`SIS0042` llega antes de la pantalla de la tarjeta; y el webhook valida antes de
escribir) y que la rama de «no aprobado» **no toca `paidAmount` ni manda
Telegram**.

⚠️ **Lo que solo prueba un cargo real:** una autorización `0000`–`0099`, el
aviso de cobro y la **devolución** con el comercio nuevo. Sigue pendiente y es
de Dorel: importe mínimo y devolverlo desde la ficha del cobro.

> **Para la próxima integración: la denegación va PRIMERO, no última.** Recorre
> casi todo y no cuesta un euro.

### ✅ N-47 · El sobre que dice que ese correo al cliente ya salió

Empezó como una pregunta de Dorel —*«¿le llega automáticamente el contrato
firmado?»*— y la respuesta es **no**: `signContract` sella el PDF y no envía
nada; el envío es `sendSignedContractEmail`, un callable con `auth` que lanza un
botón. Y lo que pidió a renglón seguido fue el indicador: *«en todos los sitios
donde se ha enviado un correo automático o manual me gustaría poder ver este
simbolito para no duplicar envíos»*.

⚠️ **El hueco estaba en la ficha de la RESERVA**, que tiene el mismo botón y no
decía nada: desde ahí se podía mandar el contrato dos veces sin enterarse. Y la
causa de fondo es la de siempre — `contractInfo.emailedAt` lo escribía la
function desde el **29 de agosto** y el modelo **no lo declaraba**, así que el
dato estaba en Firestore sin poder leerse. **Tercer caso igual en estos dos
modelos.**

El otro correo al cliente —la confirmación de pre-reserva, que **sí** es
automática— no se guardaba en ninguna parte. Ahora `createBookingRequest`
escribe `clientEmailedAt` después de enviarlo, y **su fallo no tumba la
solicitud**: el correo ya salió y lo que falta es la anotación.

Lo decide [`email-sent.util.ts`](../src/app/shared/utils/email-sent.util.ts),
con 10 tests. Las tres decisiones que no son adorno están en CLAUDE.md § «Al
cliente le escriben DOS correos»; la que más importa: **no usa `toDate()`**, que
ante un valor ilegible cae a HOY — diría «enviado hoy» de un correo cuya fecha
nadie puede leer.

⚠️ **Y el correo del contrato se queda A MANO por decisión de Dorel**, el mismo
día: *«lo envía una persona»*. No es una automatización pendiente.

**Lo primero que enseñó en producción:** de **6** contratos firmados, solo **2**
tienen el correo enviado. Lo que la aplicación afirma es que el **botón** no se
usó en los otros cuatro; si salieron por WhatsApp, eso no consta.

### ✅ F-37 · El HTML se servía con `max-age=3600`, y el síntoma acusaba al código

Verificando el sobre, la ficha de un contrato lo enseñaba y la lista **no**, con
el elemento ausente del DOM. La plantilla estaba bien y el componente estaba en
`dist`. Lo que pasaba: la página corría **`main-ZA5WZFRI.js`** mientras el
servidor ya entregaba **`main-C57FIF5W.js`**, porque `index.html` se cacheaba una
hora **y la caché va por URL** — así que una ruta puede correr el bundle nuevo y
otra el viejo en la misma pestaña.

⚠️ **El síntoma es «mi cambio no ha salido» y lleva derecho a buscar el fallo en
el código.** Es la misma trampa que las traducciones cacheadas, un nivel más
arriba: allí el bundle era nuevo y el JSON viejo; aquí el bundle entero es el de
antes.

⚠️ **Y ya había mordido:** la nota de F-35 lo despachó como «era el chunk lazy
viejo en la caché» y concluyó «fuerza la recarga antes de concluir que no ha
llegado» — un apaño para la persona, no un arreglo de la causa.

⚠️ **El `3600` no estaba escrito en ninguna parte: es el DEFECTO de Firebase
Hosting**, así que no se encontraba buscándolo. Hoy el bloque `backoffice`
declara `no-cache` en `/index.html` y en `**/!(*.*)`, y el glob **excluye lo que
tiene extensión a propósito**: las cabeceras se evalúan contra la URL pedida, no
contra el fichero que sirve el rewrite, así que un `**` habría matado la caché de
los bundles — que no la necesitan, porque llevan la huella en el nombre.

⚠️ **Las reglas de `headers` se ACUMULAN** (medido: las seis rutas salen con su
`Cache-Control` **y** con el `X-Robots-Tag` del `**` anterior). Aun así van
declaradas **después** de aquella: si solo se aplicara la primera coincidencia, lo
que no entraría es el `no-cache` y el `noindex` se conservaría — fallar del lado
que no descubre el backoffice.

⚠️ **El precio no es un `304`.** Firebase **no responde `304`** a un
`If-None-Match` con el etag exacto: devuelve `200` con el cuerpo. Son **10,7 KB**
por carga de pantalla.

⚠️ **Y no toca el SEO, que fue la pregunta de Dorel** —«no quiero al arreglar
esto perjudicar el otro»—. Medido **antes** de escribir nada: los dos backoffices
iban a `3600` **con `noindex, nofollow`** (o sea fuera del índice, donde esto no
cuenta) y la web pública ya declaraba `public, max-age=300` en su propio bloque.
Son dos `target` separados con sus `headers` dentro: **su bloque no se ha
tocado**, y se volvió a medir después del despliegue.

### Un falso positivo que conviene no repetir

Reporté que las solicitudes de la web proponían la recogida a las **00:00** y
**era mi propio dato de prueba**: creé las solicitudes llamando a
`/api/solicitud` con `from: "2026-12-01"` a secas, y `parseFecha` lee una hora
ausente como medianoche. La web real nunca manda eso — `comoCampo()` compone
siempre `YYYY-MM-DDTHH:MM` con `HORA_RECOGIDA = 10`, y el buscador normaliza
cualquier fecha sin hora a `T10:00`, con test de ello.

> **Al fabricar datos de prueba, mándalos con la misma forma que los manda la
> web.** Un fixture que se salta la normalización del cliente produce un fallo
> que no existe, y cuesta el tiempo de desmentirlo.

---

## 2 septvicies. El 27 de noviembre — el aviso por la mañana y la entrega a crédito

Dos peticiones de Dorel. La primera era un cambio de hora; la segunda resultó
estar **ya construida**, y eso también es un resultado — lo que se construyó
encima fue lo que le faltaba para repetirse bien.

### El recordatorio pasó de las 17:00 a las 10:00

*«Quiero reprogramar este mensaje a las 10 de la mañana del mismo día … así puedo
actuar con antelación»*. El **día no cambia** —sigue siendo el anterior a la
devolución, que es lo que hay que conservar si vuelve a moverse—; lo que se gana
es una **jornada hábil entera** para que el cliente conteste y se formalice la
prórroga, en vez de una tarde.

Hecho: `schedule: '0 10 * * *'` en `sendReturnReminders`, desplegada en los dos
proyectos, y **comprobado en Cloud Scheduler**, que es lo único que prueba que la
hora cambió de verdad:

| Proyecto | Trabajo | Antes | Ahora |
|---|---|---|---|
| `velto-store` | `firebase-schedule-sendReturnReminders-europe-west1` | `0 17 * * *` | **`0 10 * * *`** |
| `rentalcar-veltomobility` | el mismo | `0 17 * * *` | **`0 10 * * *`** |

⚠️ **La hora NO vive en el código que corre: vive en el trabajo de Cloud
Scheduler**, que se actualiza al desplegar. Editar la cadena y no desplegar deja
el aviso saliendo a la hora vieja en los dos entornos y **nada en el repositorio
lo delataría** — el `git diff` diría que ya está cambiado.

⚠️ **Y al comprobarlo, la trampa de siempre y una nueva.** `gcloud` iba con la
cuenta **`reservas@gate2fly.com`** —la del otro negocio— y contestaba «reauthenticate»
sobre proyectos que existen; se resuelve con `--account veltorent@gmail.com` por
comando, que no cambia la cuenta activa de la máquina. La nueva: el `gcloud` de
esta máquina no arranca desde este shell porque `python3` resuelve al **stub de
la Microsoft Store**; va con
`CLOUDSDK_PYTHON=".../google-cloud-sdk/platform/bundledpython/python.exe"`.

### Lo que salió por el camino: el saludo dependía del `cron` sin decirlo

El texto del cliente empezaba por **«Buenas tardes»**, escrito a mano cuando el
aviso salía a las cinco. Cambiada la hora y sin leer esa línea, el WhatsApp
habría llegado **a las diez de la mañana dándole las buenas tardes** — y el test
que había afirmaba «Buenas tardes», así que habría seguido pasando en verde.

> **Al cambiar una hora programada, busca qué frases la daban por supuesta.** No
> las encuentra el compilador, no las encuentra el test que ya existía, y la que
> se queda falsa aquí la lee **un cliente**.

Ahora lo decide `saludoDe()` con la hora de **Madrid** en que se compone el
mensaje. ⚠️ **La raya está en las 15:00 y no en las 14:00**, a propósito:
`diaDeReferencia()` parte del **mediodía UTC** —13:00 en Madrid en invierno,
14:00 en verano—, así que con la raya en las 14:00 el mismo ensayo de
`previewReturnReminders` saludaría distinto en enero y en julio. Hay test de las
dos mitades del año.

Comprobado **contra la function desplegada** en desarrollo, no solo en los tests:
`previewReturnReminders` con `fecha: '2026-12-03'` devuelve el aviso de la
devolución del 4, y el bloque que se copia empieza por **«Buenos días Andreea,»**.

### La entrega sin pago ya existía; lo que faltaba era dejar rastro uniforme

La segunda petición —*«necesito poder realizar la entrega sin pago en casos muy
excepcionales»*, los clientes de gate2fly, que pagan al final— **no necesitaba
mecanismo nuevo**: es la **entrega a crédito** que ya está construida y que el
propio `skipStepHint` describe con esas palabras («entregar el coche a un cliente
de confianza que pagará más tarde»). Tres piezas ya conectadas: «Saltar este
paso» con motivo obligatorio sobre `startPickup`, el guard honrando la excepción
**en la pantalla y en el servicio**, y la deuda viva en `rentalDebtOf()` +
`canCloseReservation()`.

Lo que sí se hizo, con su elección delante (§ 5 bis): **motivos sugeridos**
(M-73) y **lo que falta cobrar en el aviso de las 10:00** (M-72). Y lo que **no**
se hizo, a propósito: una marca de «cliente a crédito» que deje pasar el guard
sola.

### Dos fallos de CSS que solo aparecieron midiendo, los dos recién escritos

Salieron comprobando en el navegador la fila de motivos sugeridos, y los dos se
leen bien en el SCSS:

1. ⚠️ **`var(--primary-color)` NO EXISTE en este proyecto.** El token es
   `--accent-color`. Escrito así, el `color` del hover era inválido y el
   navegador lo resolvió a **negro puro** — ilegible en los tres temas oscuros,
   mientras el reposo se veía perfecto. Lo destapó `getComputedStyle()` **con el
   ratón encima**: la variable contestaba cadena vacía.
2. ⚠️ **`.dark &` dentro de un componente NO PUEDE CASAR NUNCA.** Angular estampa
   el atributo de encapsulación también en el `.dark` y compila
   `.dark[_ngcontent-xxx] .foo[_ngcontent-xxx]`, que exige ese atributo en el
   `<html>`. Lo correcto es **`:host-context(.dark)`**, que compila a
   `.dark [_nghost-xxx] .foo[_ngcontent-xxx]`. Se vio leyendo el `selectorText`
   **ya compilado**, no el fuente. ⚠️ `login.component.scss` lleva el mismo
   `.dark &` desde antes: si algo se ve raro allí en oscuro, es esto.

Y una trampa al **medir** que conviene no repetir: un bucle que cambia
`documentElement.className` y lee `getComputedStyle()` **en el mismo tick**
devuelve el valor de antes para las reglas que dependen de un antepasado. Los
cuatro temas salían idénticos y parecía que el arreglo no funcionaba. **Una
llamada para poner el tema, otra para medir.**

Las tres medidas del hover, que explican por qué el ink va por tema (0,72rem, o
sea AA pide 4,5): `--accent-color` en todos → light **3,1**; `--accent-hover` en
todos → forest **3,66** y ocean **3,49**; lo que quedó —`--teal-700` en claro y
`--accent-color` en oscuro— → **5,87 / 5,76 / 4,94 / 4,71**.

---

## 2 octovicies. El 30 de noviembre — tres preguntas sobre avisos, y lo que había detrás

Dorel preguntó tres cosas, no pidió nada: *«cuando recibo una pre-reserva,
recibo también un mensaje telegram? cuando firman un contrato, recibo también
telegram? si no hay que armarlo para recibir. cuando se realiza un pago tpv
recibo también un aviso telegram? hay que hacerlo»*.

Lo primero fue **medirlo**, porque `docs/avisos-telegram.md` describía dos avisos
y el documento no vale como medida:

| | Lo que había | Lo que se midió |
|---|---|---|
| pre-reserva | correo a la agencia | **no hay Telegram**: `createBookingRequest` ni montaba el secret del bot |
| contrato firmado | nada | **nada en absoluto**: ni correo, ni Telegram, ni trigger — solo una línea de log |
| cobro por el TPV | aviso de Telegram | **sí, pero solo si el banco APRUEBA** |

⚠️ **Y la tercera explica por qué no había visto ninguno.** El aviso de cobro
existe desde el 18 de octubre, y el único paso real por la pasarela de producción
fue la **denegación a propósito** del 9 de noviembre — que no avisa, por diseño.
O sea que la respuesta a «¿me llega?» era «sí, y todavía no ha habido ocasión».

### Lo que sí hay medido: el canal funciona, y en producción

Esto era lo que de verdad había que comprobar antes de construir encima, y se
hizo **sin imprimir ningún secreto**:

- `TELEGRAM_BOT_TOKEN` existe en los **dos** proyectos, con 46 caracteres y forma
  `id:secreto`. El relleno en blanco que este documento y `telegram.ts` seguían
  describiendo **ya no está** — y se podía haber deducido: `sendReturnReminders`
  se desplegó a producción el 7 de noviembre declarando ese secret, y el CLI
  valida los del codebase entero antes de subir nada.
- `getMe` contesta `ok` con los dos: `@VeltoDevBot` y `@VeltoMobilityBot`.
- ⚠️ **`getChat` también**, que es el fallo que nadie había comprobado: un bot
  **no puede escribirle a quien no lo haya arrancado**, así que el de producción
  podía tener el token perfecto y fallar con un 403 el día del primer cobro.
- Y hay un **envío real y automático**: `sendReturnReminders` de producción
  registró `{"enviados":1}` el 27 de noviembre, y esa cifra solo sube cuando la
  API de Telegram acepta el mensaje.

⚠️ **Del aviso de cobro no hay ni puede haber evidencia en los logs**, y conviene
saberlo antes de concluir que no funciona: `redsys.ts` no tiene **una sola**
llamada a `logger`, así que el camino de éxito no escribe nada. Solo se vería un
fallo, y no hay ninguno en ningún entorno.

### Los tres avisos que faltaban, y el cuarto que nadie había pedido

Los tres primeros son el **mismo agujero tapado tres veces**: las tres functions
son públicas —las dispara un desconocido o un cliente desde su móvil, a cualquier
hora—, las tres eran lo único que sabía que algo había pasado, y lo que dejaban
era un correo, una línea de log y nada.

El cuarto no estaba en la lista y es el más caro de no tener: **un cobro aprobado
que no cuadra con ninguna fila**. Se guardaba en `redsysOrphanNotifications` y no
sonaba nada — una colección sin pantalla, que solo se mira cuando alguien ya
sospecha que falta dinero. Es la forma exacta del cobro real que se perdió el 4 de
septiembre (F-32), y el único camino del sistema por el que puede haber **un cargo
en una tarjeta sin nada en la aplicación que lo cuente**.

Cinco decisiones que no son adorno:

1. ⚠️ **El plazo baja a 4 s donde hay una PERSONA esperando** —la firma y la
   pre-reserva— y se queda en 8 para el webhook y el programador. Las dos
   functions con alguien delante tienen un límite propio de **60 s**: una firma
   lenta —arranque en frío, PDF, sellado— más ocho segundos de una petición
   colgada puede pasarse de ahí, y entonces el cliente ve un **error de una firma
   que sí se guardó**; lo siguiente que hace es volver a firmar, y eso contesta
   «el contrato ya está firmado».
2. ⚠️ **Se ESPERA el aviso.** Un `void` sin `await` parece lo considerado y es lo
   que hace que no llegue: el contenedor puede congelarse en cuanto se contesta a
   la llamada, y el trabajo pendiente se descarta sin un error en ninguna parte.
3. ⚠️ **El huérfano solo avisa si el banco aprobó.** Uno denegado no mueve un
   céntimo ni pide ninguna acción: avisar de él sería el aviso que enseña a no
   leer los demás.
4. ⚠️ **El aviso de la firma NO dice lo que falta por cobrar**, y hay un test que
   lo fija. Después de firmar queda siempre el resto, así que la línea saldría en
   casi todos; y `pendienteDeCobro()` excluye la **fianza** a propósito, mientras
   lo que impide entregar son las dos cosas. «Pendiente de cobro: 250 €» sin
   contar la fianza se lee como «cobro eso y entrego»: media verdad sobre dinero.
5. ⚠️ **La firma avisa si el sello digital FALLÓ.** `signContract` guarda sin
   sellar antes que perder la firma del cliente —y hace bien—, pero eso se
   quedaba en el log: el PDF sale sin la línea «Firmado digitalmente» y nada lo
   decía. La pregunta es si se **intentó y falló**, no si está configurado.

Y uno de coherencia: **N-43**, el enlace a la ficha en el aviso de cobro, que
llevaba meses en la lista. Con dos avisos nuevos llevando enlace, dejar el tercero
sin él es la divergencia entre piezas hermanas que este proyecto evita a propósito.

### Lo que salió por el camino: el correo de la pre-reserva llevaba DOS fallos de fecha

Ninguno pedido, los dos en el aviso por el que preguntaba:

- ⚠️ **La devolución, un día tarde** — en el cuerpo **y en el asunto**. Usaba
  `returnDate`, que es el fin **exclusivo** de la ventana de `widenToFullDays()`:
  una solicitud del 2 al 9 se guarda con `returnDate = día 10 a las 00:00`. Es
  **el mismo fallo** que le costó un día al asistente el 3 de octubre, arreglado
  allí y no aquí.
- ⚠️ **La hora del precio garantizado, una hora antes**, por imprimirla con
  `getHours()` — que en una Cloud Function es UTC. Es justo el fallo que el
  encabezado de `zona.ts` cuenta que descuadró una pre-reserva de punta a punta:
  se arregló el instante que se guarda y no la pieza que lo pinta.

Ese renderizador **no tenía ni un test**. Ahora tiene ocho, y cada uno afirma
además lo que decía la versión anterior: sin ese control habrían pasado igual sin
arreglar nada.

⚠️ **Y CLAUDE.md llevaba la frase que lo hacía invisible:** decía que `returnDate`
son «las 23:59:59.999». Esa frase ya había hecho que el test del asistente diera
por buena una forma que el backend no escribe — o sea que **el comentario
sobrevivió al fallo que describía mal**. Corregida, con el aviso de que la forma
del dato se lee en `widenToFullDays()` y no en la documentación.

### Dos sorpresas de herramienta, por si vuelven

- ⚠️ **`Intl` ignora `'2-digit'` cuando le pides SOLO día y mes**: `es-ES`
  resuelve el patrón a `d/M` y devuelve `2/11`. Con el año dentro sí rellena, así
  que la misma opción se comporta distinto según lo que la acompañe. Lo cazó el
  test del correo al compararlo con lo que se imprimía antes.
- ⚠️ **`/tmp` no es el mismo sitio para Git Bash y para Node** en esta máquina:
  aquel lo mapea a la carpeta temporal del usuario y Node lo lee como `C:\tmp`,
  que no existe. Un `curl -o /tmp/x.json` seguido de un `node -e require('/tmp/x.json')`
  falla con «Cannot find module» y **parece que el fichero no se creó**.
- ⚠️ **El MCP de Firestore no se puede usar hoy**: contesta «The requested
  'read_time' cannot be in the future». Para leer Firestore hay que ir por otra
  vía; el visor de **logs** del MCP sí funciona, pero solo contra el proyecto
  activo (desarrollo).

### Verificación

- `npx tsc --noEmit` limpio; la suite de functions en **888 tests / 37 ficheros**,
  todos pasando (incluido `arranque.spec.ts`, que comprueba que los imports
  perezosos nuevos resuelven).
- El **manifiesto de descubrimiento** sigue dando **40** functions —no se ha
  creado ninguna— y `TELEGRAM_BOT_TOKEN` se monta ahora en **cinco**:
  `createBookingRequest`, `signContract`, `redsysNotificationWebhook`,
  `sendReturnReminders` y `previewReturnReminders`.
- ⚠️ **El aviso de la pre-reserva está recorrido de punta a punta en
  desarrollo**: solicitud **`P-YTP6TY`** creada con un `POST` real a
  `dev.veltorent.com/api/solicitud`, con los logs limpios de las cuatro líneas de
  fallo que escribe el transporte.
- ⚠️ **Y el del cobro HUÉRFANO también**, que es el que nunca se iba a disparar
  solo: se le mandó al webhook de desarrollo un aviso **firmado** de un pedido
  inexistente (`PRUEBAAVISO1`, con `Ds_Response: '0000'`), contestó `200`, el log
  dice `No payment found for order` y **ninguna** línea de fallo detrás. El
  documento de prueba se borró.
  Para repetirlo: `signRedsysParameters(b64, pedido, clave)` —ojo al **orden** de
  los dos últimos, que puesto al revés da el error «debe decodificar a 16 o 24
  bytes» y parece un problema de la clave—, y la clave se lee por `stdin` sin que
  toque el disco.
- ⚠️ **El de la firma NO está recorrido**, y se dice en vez de darlo por hecho:
  fabricar un contrato para firmarlo deja en `contracts` un documento que
  `firestore.rules` **no deja borrar ni al administrador**. Queda cubierto por los
  tests de composición, por el secret montado en lo desplegado y por el mismo
  transporte que acaba de probarse en vivo por dos vías. Se recorre la próxima vez
  que se firme un contrato en desarrollo.
- ⚠️ **Y lo que encontró la revisión adversarial no lo había encontrado ninguna
  otra comprobación**: el aviso de cobro anunciaba el **acumulado de la fila** en
  vez de lo que cargó el banco (un resto de 30 € sobre una señal de 20 € en
  efectivo salía como «50,00 €»). Pasaba el typecheck, los 888 tests y las dos
  pruebas en vivo, porque las dos funciones implicadas son **correctas** y lo
  equivocado era la llamada — y el comentario de la línea afirmaba justo lo
  contrario de lo que hacía.

## 2 novemvicies. El 30 de noviembre, segunda parte — Dorel decide sobre la lista

Pidió «una lista de las cosas a realizar para ver qué hacemos a continuación» y
decidió sobre ella en el mensaje siguiente. Hacer cuatro cosas, descartar tres, y
una de las cuatro con una condición que había que **medir** antes de contestarla.
El detalle de cada una está en [mejoras-pendientes.md](mejoras-pendientes.md),
«Estado a 30 de noviembre de 2026 (tarde)»; aquí va lo que hay que saber para
retomarlo.

### Lo que se hizo

**M-65 · los tres ficheros del contrato sustituido.** Archivar copiaba el
documento de Firestore y dejaba los ficheros donde estaban, así que el contrato
nuevo pisaba los del anterior y la huella archivada dejaba de cuadrar con lo
descargable. Dos cosas que la entrada de la lista no decía:

- **Son TRES objetos**: el PDF firmado, el PDF **sin firmar** —que lo pisa la
  propia llamada de sustitución— y la **firma manuscrita** del cliente.
- **La copia va antes de componer el PDF**, doscientas líneas por encima del
  bloque de archivado. Un arreglo escrito «donde toca» habría copiado el fichero
  nuevo, y el resultado tiene exactamente la misma pinta que el bueno.

Recorrido con **dos sustituciones reales en desarrollo**: los tres ficheros bajo
`v1/` con los bytes idénticos siete segundos antes de que el nuevo pisara la ruta
fija, y el SHA-256 del PDF archivado descargado coincidiendo con su
`signedPdfSha256`. Eso último es la propiedad entera de M-65.

**Los cinco `fetch` a Resend, con plazo.** Lo que costaba no era el correo: un
envío colgado se come los 60 segundos de la function y **lo que va detrás no se
ejecuta**. Cada uno con el suyo según qué queda si se corta, y el del resumen
como **parámetro** porque lo comparten la programada y la vista previa.

**M-62 · los presupuestos se borran a los 90 días.** Con el suelo de lo que el
papel promete, desde un barrido colgado del resumen de las 9:00, borrando **por
generación** —el versionado está encendido y sin eso no borraría nada— y con un
modo de **ensayo** para poder ejecutarlo hoy, que es lo que evitó dejar código
escrito y nunca recorrido hasta finales de diciembre.

**N-39, cerrado con una medición.** Su condición era «si para los futuros enlaces
no hay riesgo de apertura de enlaces, lo dejamos como está». Se cumple: seis
functions públicas en todo el repositorio y **una sola** devuelve una URL privada,
la del contrato de quien va a firmarlo. Lo que sí se arregló es que la entregaba
**sin mirar el estado del enlace** —cancelar un enlace no retiraba lo que daba—.

### Lo que NO se hace, y por decisión suya

- **N-44**, el correo del webhook de cobro: «dejamos solo Telegram, sin correo».
- **El aviso de una devolución** a tarjeta: «no es necesario que avise».
- **VeriFactu**: «no hacemos VeriFactu». ⚠️ Queda el dato, que no es opinable: la
  fecha del BOE sigue siendo el **1 de enero de 2027** para sociedades y el
  aplazamiento a 2028 está anunciado y **sin publicar**. La cola de
  `verifactuSubmissions` crece desde el 17 de septiembre sin mirar la bandera.

⚠️ **Y lo que no se pidió y entró igual, porque el barrido lo exigía:** el 404 de
`documentLink` eran tres palabras en Times New Roman dentro de WhatsApp, iguales
para «tu documento se retiró» y «te has equivocado al teclear». Borrando
presupuestos, ése pasa a ser el final normal de **todos** sus enlaces.

### Y la revisión del diff encontró NUEVE, con todo en verde

Es el argumento de tenerla: el cambio pasaba el typecheck, los 919 tests y cinco
comprobaciones en vivo contra desarrollo. Los dos importantes eran mensajes que
le mienten a quien los lee —un fallo de conexión contado como «el correo puede
haber salido», y la página de «caducado» hablando de **presupuestos** servida
para los cuatro tipos de documento—, y los otros cinco arreglados son de la misma
familia: un borrado que aborta el barrido entero, el suelo del plazo calculado con
el ajuste de hoy en vez de con lo que el papel promete, tres campos de
`contractInfo` que sobrevivían a una sustitución, el error del flujo entregado
**como si fuera el PDF**, y un comentario que afirmaba ser «el único sitio»
teniendo cuatro copias. El detalle está en
[mejoras-pendientes.md](mejoras-pendientes.md).

⚠️ **Y queda uno abierto a propósito, porque es una decisión y no un arreglo:**
un **correo de contacto que falle destruye el mensaje** —la web dice «enviado»,
nada lo marca, no hay segundo canal y el barrido lo borra a las 24 h—. Es
preexistente; lo que hay que decidir es qué se escribe cuando el aviso falla.

### Tres cosas medidas que conviene no volver a deducir

1. **Los dos buckets tienen versionado y NINGUNA regla de ciclo de vida.** Borrar
   un objeto vivo no borra nada: lo pasa a versión no actual.
2. **Producción tiene 7 presupuestos en `quotes/`** (el más viejo del 23 de
   septiembre) y desarrollo 39. La lista decía «tres carpetas».
3. **`gcloud` necesita `--account=veltorent@gmail.com`**: la cuenta activa en esta
   máquina es otra, y sin la bandera contesta «does not have permission», que se
   lee como un problema de permisos del bucket y no de quién pregunta.

## 2 tricies. El 30 de noviembre, tercera parte — cuatro encargos más de la lista

Dorel decidió sobre la lista otra vez: el correo de contacto con un Telegram, el
mínimo de alquiler informativo, el DMARC «indícame qué hacer» y el contraste a mi
criterio con el hover mirado. Lo que hay que saber:

- **El aviso del formulario de contacto sale SIEMPRE**, no solo cuando el correo
  falla. Un aviso que solo se dispara en un fallo es uno que nadie ha visto
  funcionar —no se puede provocar un fallo de Resend a demanda—, y así se tapa de
  paso que una consulta de madrugada no sonaba. ⚠️ Y `enviarCorreo()` **devuelve**
  qué pasó: la falta de clave salía por un `return`, así que «no saltó el
  `catch`» nunca significó «el correo salió».
- **M-57 tenía la premisa a medias**, y eso era lo importante: cuando la tabla de
  tramos empieza en el mínimo, el mínimo **sí** se exige —por el precio, no por el
  campo— y la ficha pública le decía al cliente que «esas fechas acaban de
  ocuparse». Falso, y contradicho por la tabla de datos de su propia página.
- **N-41 está medido y es suyo.** Los dos dominios tienen la DKIM de Resend
  publicada y el SPF solo cubre el reenvío, así que el correo de la aplicación
  pasa DMARC **por DKIM** — la condición que hace seguro endurecer. Y el primer
  paso del documento ya estaba hecho. Ver [dmarc.md](dmarc.md) § 2.
- **Del contraste salió un fallo VIVO**: el día seleccionado del calendario se
  borraba al pasar el ratón, 1,12:1 en claro. El hover sustituía el relleno en vez
  de superponerse **y ganaba por especificidad**, así que daba igual el orden.

⚠️ **Dos cosas de método que costaron un intento cada una:**

1. **Un contraste se mide DESPUÉS de la transición.** `.tab` lleva
   `transition: all 0.2s`: leer el color en el frame siguiente al cambio de tema
   da un valor a mitad de la interpolación —salieron 3,59 y 3,96 donde hay 5,86 y
   5,09—. Hacen falta ~450 ms, no dos `requestAnimationFrame`.
2. **Y el tema se cambia donde lo cambia la aplicación.** Leer
   `--accent-strong` en `documentElement` contestaba el valor nuevo mientras el
   `color` del elemento seguía en el viejo: la variable se resolvía y el estilo no
   se había recalculado. Lo que vale es esperar y volver a leer.

⚠️ **Y lo que queda de estos cuatro está en
[mejoras-pendientes.md](mejoras-pendientes.md)**, con una decisión suya dentro:
el **blanco sobre el relleno de marca** sigue en 3,10:1 en 42 sitios, y arreglarlo
es mover la identidad.

## 2 untricies. El 1 de diciembre de 2026 — el día entero

El día más largo en mucho tiempo, y en tres partes: por la mañana se **publicó
en producción** todo lo que quedaba y se construyó **`vehicleBlocks`**; por la
tarde Dorel decidió sobre la lista entera —**nueve** decisiones—; y por la noche
cayeron el color, el anillo de foco y el calendario de la web. Al cerrar, **no
queda nada por desplegar y las dos ramas están en el mismo commit**.

La tabla de sus decisiones, con lo que salió de cada una, está en
[mejoras-pendientes.md](mejoras-pendientes.md) § 1 de diciembre (tarde). Aquí va
lo que hay que llevarse.

### Apartar días de un coche (N-49) — y las tres salidas que parecían valer

Lo pidió así: *«si tengo no disponible un coche durante 3 días a futuro, por un
mantenimiento o algo, no sé cómo marcar aquellos días sin paralizar por el estado
de mantenimiento todo el alquiler de este coche»*. Lo importante no es la
colección nueva, es **por qué ninguna de las tres cosas que ya había servía** —y
está medido, no supuesto:

| lo que uno intenta | qué hace de verdad |
|---|---|
| una **reserva ficticia** | necesita un **cliente** ficticio, que entra en la lista y en cada `clientSnapshot`; después el resumen de las 9:00 anuncia una entrega que nadie hará y el aviso de las 10:00 **redacta un WhatsApp de prórroga** a ese cliente inventado |
| `status: 'maintenance'` | en el backoffice **no bloquea** —se ofrece con aviso— y en la web **quita el coche del escaparate**: desaparecen su ficha y su posicionamiento, con tres días y con trescientos |
| `status: 'out_of_service'` | bloquea en **todas** las fechas |

⚠️ **Y el estado no sobrevive a un alquiler**: el parte de entrega lo pone
`rented` y `statusAfterReturn()` lo devuelve a `available`. El estado es un hecho
de **hoy** y esto es una intención a **futuro**.

Lo que hay hoy: se marcan en el calendario de la pestaña **Reservas** de la ficha
del coche, con motivo y nota. ⚠️ **Son CUATRO los consumidores**, y ahí está todo
el riesgo: `checkVehicleAvailability()`, `searchAvailability()`, `occupiedDays()`
del calendario y `ventanasOcupadas()` en la API pública. Enseñárselo a tres de
los cuatro es exactamente cómo la ITV acabó bloqueando en el backoffice y no en
la web.

⚠️ **`rented_by_owner` es un motivo de negocio, no un relleno de la lista.** Lo
explicó él: *«un coche de un colaborador se puede alquilar por cuenta del cliente
porque el coche es suyo, o me puede decir de tal fecha a tal fecha lo tiene un
amigo mío alquilado y yo no pinto nada en esto»*. Ahí no hay contrato nuestro, ni
precio, ni filas de cobro. **Lo que NO existe, y es deliberado, es un «lo alquilo
yo sin reserva»**: eso sería dinero fuera de los libros, y para «se lo lleva sin
pagar» ya está la entrega a crédito.

⚠️ **Y recorrer el flujo en pantalla destapó un DÍA de desfase que ningún test
habría cazado.** Apartados el 10, 11 y 12 desde Madrid, la web pintaba ocupados
el **9, 10 y 11**: `Timestamp.fromDate(medianoche local)` es
`2026-12-09T23:00:00Z` y la Cloud Function corre en **UTC** y lee las partes con
`getFullYear/Month/Date`. Hoy se guarda a **mediodía UTC**, que cae en el mismo
día natural leído desde cualquier huso. Misma razón que el mediodía de
`diaDeReferencia()`.

⚠️ **Y mi primer test del lado de las functions estaba MAL**: afirmaba
`getUTCDate()`, que solo se cumple si quien lee está en UTC — y vitest corre en
Madrid. Un test que pasa por donde corre no prueba nada del huso. El control de
verdad vive en el spec de la app.

### La ITV deja de bloquear (M-71) — segunda reversión de la misma raya

Palabras suyas: *«no bloqueamos por algo que a futuro se resuelve en una hora.
que la gente reserve y luego ya yo pasaré la itv o pagaré el seguro renovado… no
tiene sentido bloquear ni backoffice ni pública. avisar sí, con rojo»*. Y la
alternativa la puso él mismo: *«cuando caduca la itv, yo pongo un recordatorio y
al mismo tiempo bloqueo el día para esto»* — que es justo N-49.

⚠️ **Es la SEGUNDA vez que esta raya se mueve, y las dos las pidió él**: avisaba
hasta el 21 de septiembre, bloqueó del 21 de septiembre al 1 de diciembre, y
hoy avisa en **rojo**. La tabla con las tres etapas está en `CLAUDE.md`, porque
lo que se repite es la pregunta.

⚠️ **Lo que se PIERDE hay que decirlo, porque no es poco.** La entrega era el
último portón —`completePickupInspection()` lanzaba— y el único punto que se
enteraba de una ITV escrita **después** de crear la reserva. A partir de aquí lo
único que separa un coche sin papeles de uno con ellos son el aviso rojo del
buscador, el de la ficha y el correo de las 9:00.

⚠️ **Y el aviso del correo tuvo que cambiar por el otro lado**: decía «este coche
no se puede alquilar hasta pasarla», que volvió a quedarse sin respaldo. Hoy dice
«el coche saldría sin ella». Es la misma trampa que ya tuvo cuando lo decía de un
cambio de aceite: **un aviso que el sistema no respalda se deja de creer, y
arrastra a los que sí**.

### VeriFactu, aparcado y protegido — y la trampa del descubrimiento

Palabras suyas, que valen como instrucción permanente: *«verifactu queda aparcado
hasta el año que viene. no me lo recuerdes más y protege para que no se suban las
funciones por error»*. ⚠️ **No se saca el tema, no se propone desplegarlo y no se
cuentan semanas** hasta que él lo reabra.

Son **dos capas**, y la primera tiene un detalle que cuesta descubrir:

1. **Las cinco de la AEAT no existen en el manifiesto de producción**: `index.ts`
   las exporta como `undefined` cuando `GCLOUD_PROJECT` es el de producción, y el
   cargador de `firebase-functions` solo recoge lo que tenga `__endpoint`.
   ⚠️ **`VELTO_VERIFACTU_ENABLED` no vale como guardián**: `prepare()` llama a
   `loadCodebases()` **antes** que a `loadUserEnvs()`, así que el `.env` del
   proyecto **no está cargado** en el descubrimiento. Lo único con identidad que
   llega es `GCLOUD_PROJECT`, y trae el **projectId**, nunca el alias `prod`.
   ⚠️ **Y el modo de fallo es «no protege», jamás «borra las de desarrollo»**:
   sin la variable el `===` es falso y las cinco se exportan. La dirección
   contraria las haría desaparecer del manifiesto de desarrollo en silencio y el
   siguiente despliegue **las borraría**. Hay un test del cuarto caso.
2. **`deploy:prod:functions` ya no es `--only functions` a secas**, que era el
   cañón cargado: ahora exige nombres y si no se los das, se niega.

⚠️ **Medido contra el manifiesto real**, que es lo que lo hace creíble: **40**
endpoints con `GCLOUD_PROJECT=velto-store` y **35 sin ninguna de la AEAT** con
`rentalcar-veltomobility`.

⚠️ **Consecuencia que hay que tener en la cabeza: el manifiesto ya NO es idéntico
entre entornos.** La técnica de «si sale igual, no cambia nada de lo que se
despliega» que este documento usa para dar un cambio por bueno pasa a ser **por
proyecto**. Quien compare los dos dará por roto un cambio correcto.

### Los mínimos de días, retirados — y la data manda

*«Desactivamos avisos del mínimo. si alguien quiere un día, pues lo concedemos sin
problema. si quieres desactiva del backoffice esta opción de mínimos de días para
ser coherente»*. Ya no está en el formulario, ni en la ficha, ni en la tabla de
datos de la web; el campo **se conserva en los documentos** y el formulario se lo
sigue pasando al validador mientras quede algún coche cuya tabla empiece después
del día 1, o su ficha no se podría guardar ni para cambiar una foto.

⚠️ **Lo importante es que quitarlo NO basta: lo que impide alquilar un día es la
TABLA de tramos.** Medido en producción con la API pública: **el Ford Custom no
sale a 1 día y sí a 2**, por 200,95 €, porque su primer tramo empieza en el
**2**. El campo no decidía casi nada, y lo poco que decidía era al revés de lo
que parece — era el **permiso** para que la tabla empezara después del día 1.

⚠️ **Y por el camino salió una afirmación pública FALSA**: la ficha del Ford
anunciaba «Alquiler mínimo · 3 días» mientras la web vendía 2. Esa fila se
retiró por eso, no por limpieza.

### La noche: el color, el foco y el calendario de la web

- **M-58 · el texto sobre el turquesa deja de ser blanco.** Decisión suya tras
  ver las capturas. De **3,10 a 5,76:1** en 43 sitios, con `--text-on-accent`.
- ⚠️ **El anillo de foco no estaba flojo: NO SE PINTABA.** `styles.scss` declara
  `input:focus-visible { outline: … }` —(0,1,1)— y **dieciocho** componentes
  declaran `.form-control:focus { outline: none }`, que con la encapsulación mide
  **(0,3,0)**. Lo único que marcaba el foco era el borde de 1 px, a **2,76:1** en
  tema claro. Hoy va por borde y halo, con regla global a (0,3,1): 5,23 / 5,15 /
  4,49 / 3,99 en los cuatro temas.
- ⚠️ **El hover del calendario público borraba el día elegido**, el mismo fallo
  que ya se corrigió en el backoffice y que vuelve porque `background`
  **sustituye**: el número quedaba a **1,57:1**. Medido después, **5,36:1**.
- **El campo de fecha de la web es `readonly`**, abre con toda su superficie y
  **encadena**: «Seleccionar» en la recogida cierra con fundido y abre la
  devolución con una **semana** preseleccionada a las 10:00, y «Seleccionar» allí
  cierra y pasa a precios. ⚠️ **Solo se funde el paso encadenado**: abrir un
  calendario a mano sigue siendo instantáneo, porque lo que la animación explica
  es que una cosa lleva a la otra.

⚠️ **El `readonly` cambió TRES decisiones anteriores a la vez**, y por eso está
escrito: la banda de 34 px que era lo único que abría con el ratón, el
`cursor: pointer` que se reservaba al icono «porque el campo se puede escribir»,
y el teclado, que antes tecleaba la fecha y ahora necesita `Enter` y `Espacio`.

⚠️ **Y la duración del fundido vive en UN sitio.** Dorel la bajó de 600 a
**400 ms** editando `FUNDIDO_MS`, y el CSS tenía los 600 escritos a mano: el
panel se habría ocultado a mitad de la animación. Hoy el TypeScript se lo pasa al
CSS (`--fundido`), así que el número está una sola vez.

### Lo que salió al medir, y no estaba en ninguna lista

- ⚠️ **La pantalla pública de pago podía DESHACER un cobro.**
  `getPaymentCheckout` escribía en el documento en cada consulta, y entre otras
  cosas `status: 'pending'`: se lee el pago, el webhook escribe `paid` un instante
  después y la consulta lo devuelve a `pending` **con el dinero ya cobrado**. Hoy
  solo escribe si el estado cambia de verdad. Importaba arreglarlo **antes** de
  que a alguien se le ocurriera reconsultar en bucle para que la pantalla se
  entere sola.
- ⚠️ **El panel de visitas de Informes no seguía al filtro de fechas.** Todo el
  dinero se recalcula en memoria al mover el rango, pero las visitas son la única
  consulta acotada en Firestore y solo se pedían al cargar: la pantalla decía
  «junio» y enseñaba los visitantes de todo el año.
- ⚠️ **`payments.paidAt` tiene DOS tipos de Firestore dentro de producción ahora
  mismo**: 13 filas con un mapa y **una** con un `Timestamp` de verdad —la del
  primer cobro con tarjeta—, porque la escribe el webhook con
  `serverTimestamp()`. Un `where('paidAt','>=',…)` devolvería 1 de 14. Es la
  razón de fondo por la que M-56 no se arregla como su título sugiere.
- ⚠️ **Cloudflare bloquea a los rastreadores de IA DE VERDAD, con 403.** M-70
  concluyó que «manda el `Allow`» razonando solo sobre el fichero, y es falso:
  **GPTBot, ClaudeBot, CCBot y PerplexityBot reciben 403**; `OAI-SearchBot`,
  `ChatGPT-User`, `Claude-SearchBot`, Bingbot y Googlebot, 200. Para su objetivo
  —salir en los GPT— la noticia es mixta: ChatGPT y Claude ya pueden citarle y
  **Perplexity no le ve en absoluto**. No hay nada que cambiar en el repositorio:
  es un interruptor de su panel.

### Dos cosas de método, cada una con su precio pagado

1. ⚠️ **Edit antes que reemplazo con script.** Dos sustituciones hechas con
   `node -e` **fallaron en silencio** —comillas y CRLF— y solo las cazó
   `npm run build`, con un error que señalaba a otra cosa («Argument of type
   'Event' is not assignable to 'DateRange'»). En un repositorio con CRLF y
   plantillas llenas de comillas, el reemplazo scriptado es una herramienta que
   no dice cuándo no ha hecho nada.
2. ⚠️ **Un test que pasa solo y falla en la tanda puede ser un PLAZO, no un
   fallo.** `aeat-fuera-de-produccion.spec.ts` cayó a los **5.018 ms**: carga el
   manifiesto de verdad dos veces, y eso no cabe en el plazo por defecto. Leído
   como fallo lógico, lleva a buscar un error que no existe.

## 2 duotricies. El 17 de diciembre de 2026 — el día que producción resultó ser otra

Empezó con una pregunta suya —«¿por qué, habiendo hecho Ctrl+F5, me siguen
saliendo las claves de los textos?»— y terminó con el botón de copiar un cobro
y la vista previa de WhatsApp. Lo que hay que llevarse del día no son los
encargos: es **cómo producción puede estar ejecutando algo que nadie subió**.

### Lo primero, y lo que más cuesta volver a aprender: un despliegue a mano NO DURA

`firebase-hosting-merge.yml` lleva un `schedule` (`cron: '35 2 * * *'`) y su paso
de despliegue **no está condicionado por el evento**. Así que cada día reconstruye
el backoffice y la web pública de producción **desde `master`**, haya habido merge
o no. Son **dos escritores del mismo sitio** sin nada que los coordine, y gana el
último — que es siempre el cron.

El 16 de diciembre se desplegaron seis cosas a producción a mano desde `develop`.
Llevaban dieciocho horas vivas y las borró el run de las **08:43 UTC** del día
siguiente, reconstruyendo desde un `master` **once commits por detrás**.

⚠️ **Y la cifra que lo prueba sin discusión son los bytes**: el `es.json` que
servía el dominio de producción pesaba **99.536**, exactamente los mismos que
`git show origin/master:src/assets/i18n/es.json`, frente a los 103.849 de
`develop`. No era «una versión anterior»: era `master`.

⚠️ **Y los diez commits no estaban ni empujados.** Vivían solo en el disco de
esta máquina: `origin/develop` no los tenía. O sea que producción estuvo
ejecutando código que no existía en ningún otro sitio. Lo contesta
`git log origin/develop..develop` en un segundo, y hay que mirarlo.

### El segundo escritor: Cloudflare se salta el `no-cache`

El síntoma era claves de i18n en crudo en la pantalla de Reservas. La causa
tenía **dos mitades**, y la segunda contradecía lo que este fichero afirmaba:

⚠️ **El borde ignora el `Cache-Control: no-cache` del origen.** Medido:
`cf-cache-status: HIT` con `Age: 7446` sobre una respuesta que el origen manda
con `no-cache`, o sea más de dos horas sin revalidar. La cabecera llega intacta
al navegador y el navegador obedece; quien no obedece es el salto de en medio.
**Por eso Ctrl+F5 no lo alcanza** — comprobado mandando `no-cache` a mano aguas
arriba: el borde contesta `HIT` igual. Y se salta también `no-store`, así que
alcanza a las cuatro rutas de cliente.

⚠️ **Lo que falta no es la cabecera: es la PURGA, y solo existe en un camino.**
El workflow de `master` tiene un paso «Vaciar la caché de Cloudflare»; **ninguno
de los ocho scripts `deploy:*` purga nada**. Es un control compensatorio con un
agujero de cobertura, no una regla que nadie acotó.

⚠️ **`/` y `/index.html` son DOS entradas de caché distintas**, y ese día
servían **dos aplicaciones diferentes**: `/` entregaba el `index.html` de
`master` apuntando a un bundle que **ya no existía en el origen** —vivo solo por
estar cacheado— mientras `/reservations` servía el nuevo. La raíz iba camino de
una pantalla en blanco en cuanto su JS caducara antes que su HTML.

⚠️ **Y un romper-caché con `?v=…` SÍ sirve para mirar el origen a través del
borde** —da `MISS` y trae el fichero nuevo—; lo que no sirve es como arreglo,
porque cada valor nuevo se cachea a su vez. Aquí se afirmaba lo contrario.

**La salida fue empujar y mergear**, que es el único camino que purga. Después
hay que medir **el dominio propio** y no el `.web.app`: aquel es lo publicado,
este es lo publicado **más la caché**. Lo que distingue un borde sano de uno que
sirve pasado es el par `cf-cache-status` + `Age`.

### Los encargos de pantalla

- **Lista de Reservas en móvil**: estado + estado de pago en una fila y las dos
  fechas en otra (`.filter-row--pair`). Cliente y coche se quedan a lo ancho
  porque un `<select>` **no puede partir su propia etiqueta**: o cabe, o se
  corta. Y «Estado» pasó a «Estado reserva», que al lado de «Estado de pago» no
  decía de qué.
- **«Datos de la reserva» se pliega**, con memoria de sesión
  (`panel:reservation-draft`). Nace **desplegado**: plegado por defecto
  devolvería la pantalla a lo que ese bloque vino a arreglar.
- ⚠️ **Lo guardado NUNCA se lee con `!!`.** Medido con su control: cuatro de
  seis valores basura —`"si"`, `1`, `{}` y la **cadena** `"true"`— pasarían por
  verdaderos. De ahí `leerBooleano()` en `session-memory.service.ts`, que desde
  hoy es el único sitio del frontend que toca `sessionStorage`.

### La web pública: el logo y el pie

- **Cabecera 185 → 200** en escritorio y **160 → 168** en móvil. Ese 5 % del
  móvil es el **techo**, no una elección: a 390 px la fila mide 335 y el logo
  solo crece hasta chocar con el teléfono. Con 168 quedan 3 px; con 176 el botón
  del menú se cae a una segunda fila.
- **Pie: logo +60 %** (296 base, 256 en móvil) y el aire simétrico, 32 arriba y
  32 abajo, contra los 128/20 de antes. Muere el invariante de que la marca mide
  lo mismo arriba y abajo, que estaba escrito — ahora dice por qué dejó de valer.
  ⚠️ El 60 % solo se cumple entero en el móvil: la columna de marca lo topa en
  251 en escritorio y en **204 a 768 px**. No se toca la rejilla para arreglarlo
  porque daría un pie **más alto**, que es lo contrario de lo otro que pidió.
- **El cierre del pie ya no nombra el dominio**: `© 2026 Velto Mobility`.
- **La píldora de «Cambiar» y el formulario se tocaban a 0 px.** Lo separa un
  `gap` de rejilla, no un margen: plegado el formulario está `hidden` y no es
  elemento de la rejilla, así que no deja hueco fantasma.
  ⚠️ **Y la columna va `minmax(0, 1fr)`**: sin declararla, la rejilla la sizea a
  `max-content` y el resumen lleva `white-space: nowrap` — la píldora se fue a
  400 px y desbordó la página. La misma trampa que ya midió el calendario.

### El cobro libre: el enlace se copia donde nace

Lo pidió así: «cuando creo un link de cobro libre, al confirmarme el link creado
me pones un botón de Copy Link». **El enlace no salía por ninguna parte en esa
pantalla**: la tarjeta solo ofrecía «Abrir pasarela», que es para cobrar con el
cliente delante. Para mandárselo había que ir a la lista, encontrar el cobro,
abrir su ficha y copiarlo allí.

⚠️ **Y la «Ref» que se enseñaba al confirmar no era la referencia de nada.**
Eran los ocho primeros caracteres del id en mayúsculas, mientras el documento
guardaba un `FRE-…` — y es por ése por el que busca la lista. Medido contra
desarrollo **con su control**: la vieja encuentra **0** cobros y la nueva **1**.

⚠️ **El bloque va dentro de la rama de TARJETA.** Un cobro en efectivo nace
pagado y `getPaymentCheckout` no entrega formulario para un pago cobrado:
ofrecer ahí el enlace sería mandarle al cliente una pantalla que dice «Pago
recibido». Comprobado creando los dos.

Tres cosas rotas alrededor, arregladas de paso: `paymentLink()` sustituye las
**tres** copias a mano de `${origin}/pay/${id}`; la ficha del cobro copiaba con
`navigator.clipboard` a pelo, sin el respaldo de `execCommand` que necesita un
navegador embebido; y el error de la pantalla **solo se pintaba en la rama del
formulario**, así que `openRedsys()` podía fallar en silencio.

### La vista previa de WhatsApp: no era culpa de Angular

Dorel probó un `/pay/…` y no salió tarjeta. Su conclusión fue «si no se puede
por ser Angular, pues es lo que hay», y **no era eso**: la cáscara ya llevaba
etiquetas `og`, así que si el rastreador pidiera la página saldría al menos la
genérica. Que no saliera **ninguna** señalaba a algo nuestro.

⚠️ **Lo que probó no es lo que se sirve.** Hasta las **12:40 UTC de ese día**
producción servía `og:image="assets/brand/logo-on-light.svg"`: **relativa y en
SVG**, y WhatsApp no acepta ninguna de las dos. Leída desde `/pay/<id>` resuelve
a `/pay/assets/brand/logo-on-light.svg`, que el catch-all contesta con **200
text/html** y la aplicación dentro. Lo arregló `f52c526` el 16 de diciembre y
tardó un día en llegar — por lo del cron de arriba.

El bloque estaba además a **cuatro etiquetas donde el escaparate tiene doce**.
Se completaron las seis que acompañan a la imagen más las dos de twitter, con
las medidas **leídas del IHDR del PNG** (1200×630) y no copiadas.

⚠️ **`og:url` NO se declara, y el guardia ahora lo IMPIDE.** Es el error natural
de quien venga a completar el bloque: la cáscara es **un solo documento** para
las cuatro rutas de cliente, así que una canónica fija apuntaría todos los
enlaces de pago al mismo sitio — el rastreador la trata como canónica, pide ESA
y lee su tarjeta. Cuando falta, Meta la infiere de la URL pedida.

Lo que quedó **descartado con medición**, para que nadie lo vuelva a mirar:
cloaking o WAF por user-agent (cuatro agentes reciben el mismo md5), reto de
Cloudflare, redirecciones, `Content-Type`, compresión, `Range`, lentitud
(0,040–0,053 s), tamaño y posición de las etiquetas, y `<head>` partido.

Lo que **no se pudo cerrar**: si `facebookexternalhit` obedece
`X-Robots-Tag: noindex` —la documentación de Meta no la menciona ni una vez y
MDN la atribuye a Google, Yahoo y Bing—. Esa cabecera la pone **Firebase, no
Cloudflare** (medido contra el `.web.app`), así que si algún día hay que
acotarla, se hace en `firebase.json`. **No se tocó**: hoy es lo único que
mantiene el backoffice fuera de Google.

⚠️ **Y cómo se vuelve a probar, que importa el cómo.** WhatsApp cachea la
previsualización **por URL** entre 7 y 30 días, así que la que ya falló no se
recupera; y **la tarjeta la compone el móvil del REMITENTE antes de enviar**, no
un servidor, así que enviar sin esperar al recuadro deja el mensaje sin ella
para siempre. Para probar sin exponer ningún id de cobro vale
`https://rentalcar.veltomobility.com/dashboard`: medido, **el mismo md5 y los
mismos 13.121 bytes** que `/pay/<id>`.

## 2 ter. Qué hay sin subir y qué falta por desplegar

⚠️ **A 17 de diciembre de 2026, al cerrar: NADA DE CÓDIGO.** Las dos ramas en
el mismo commit, los dos sitios de hosting de producción publicados **por el
CI** —que es el único camino que purga Cloudflare— y desarrollo al día por los
dos caminos. **No se tocaron functions, reglas ni índices en todo el día**, así
que no hubo tandas ni orden de despliegue que respetar.

⚠️ **Y la lección del día va justo aquí, porque es donde se lee:** antes de dar
por desplegado nada de producción, mira `git log origin/develop..develop` —lo
que solo esté en el disco no existe— y después mide **el dominio propio** con
`cf-cache-status` + `Age`, pidiendo `/` **y** `/index.html`, que son dos
entradas de caché distintas y ese día servían dos aplicaciones diferentes.

⚠️ **El 17 de diciembre también se mergeó el commit de cierre**, al revés que
otras veces: Dorel pidió expresamente «sube a prod, lánzalo, despliega y
actualiza todo». Así que las dos ramas acaban en el mismo sitio. Lo que no
cambia es la regla: **un merge a `master` es un despliegue y lo decide él**.
Se comprueba con `git log --oneline origin/master..origin/develop`, no leyendo
esta línea.

Lo que se desplegó a mano el **1 de diciembre**, que sigue vigente:

- **Reglas de Firestore**, con `vehicleBlocks`, en los dos proyectos.
- **Ocho functions por nombre y en cuatro tandas** —`publicVehicleDetail`,
  `checkPublicAvailability`, `publicVehicles`, `createBookingRequest`,
  `getPaymentCheckout`, `createRedsysPaymentLink`, `sendDailyDigest` y
  `previewDailyDigest`—, todas con `Successful update operation`.

⚠️ **En tandas de dos, no las ocho de golpe**, que es la regla de la cuota de
CPU de Cloud Run. Y en producción **por nombre obligatoriamente**, que desde hoy
lo exige el propio script.

- **Comprobado en lo desplegado**, que es la regla de esta casa:
  `functions:list --project prod --json` da **35** y **ninguna** de la AEAT; el
  CSS del backoffice de producción contiene `--text-on-accent`, `--focus-ring` y
  `bloque-campos`; y el chunk `buscador.*.js` que sirve `veltomobility.com`
  tiene **el mismo hash** que la build local, con `picker-propio--todo`,
  `calendario:seleccionado` y `readOnly` dentro.

⚠️ **El orden se respetó: ninguna de las ocho cambia la FORMA de su respuesta.**
Las públicas solo añaden los días apartados a una lista que ya existía, así que
un bundle anterior los ignora sin romperse.

⚠️ **Lo único que sigue sin desplegarse a propósito es `storage.rules`**, que
difiere del desplegado **solo en un comentario** — el que afirmaba en falso que
la pantalla de firma no toca Storage. Entra con el siguiente despliegue de reglas
que haya por otro motivo.

⚠️ **A 30 de noviembre de 2026, al cerrar: NADA.** Las tres functions del día
están en los dos entornos y no hay frontend que publicar — el cambio es todo de
`functions/` y de comentarios.

- **Los dos entornos, hechos.** `createBookingRequest`, `signContract` y
  `redsysNotificationWebhook`, en una sola tanda por nombre:

```bash
npx firebase deploy --only functions:createBookingRequest,functions:signContract,functions:redsysNotificationWebhook --project dev
npx firebase deploy --only functions:createBookingRequest,functions:signContract,functions:redsysNotificationWebhook --project prod
```

- **Comprobado en lo desplegado y no en el fuente**, que es la regla de esta
  casa: `velto-store` **40** functions y `rentalcar-veltomobility` **35**, con
  **cero** de la AEAT, y el secret `TELEGRAM_BOT_TOKEN` montado en **cinco** en
  los dos —las tres de arriba más `sendReturnReminders` y su vista previa—.

⚠️ **No cambian la FORMA de ninguna respuesta**, así que el orden contra el
frontend daba igual: lo único que se añade es un mensaje de Telegram y, en el
correo de la pre-reserva, dos fechas que ahora son ciertas. La regla de «la
function que cambia la forma va después del frontend que la lee» no aplicaba.

⚠️ **Y el secret ya existía en producción con la forma buena**, medido ese día,
así que el despliegue no se cayó por el aviso que da este documento sobre
declarar un secret que no existe.

⚠️ **Se desplegó DOS veces a propósito**, y conviene saber por qué: la primera
tanda llevaba el código que una revisión adversarial posterior encontró con un
fallo de dinero —el aviso de cobro anunciando el acumulado de la fila— y la
segunda lo corrige. O sea que si se compara el historial con los logs de
despliegue, las dos vueltas son esperadas y la buena es la segunda.

⚠️ **A 27 de noviembre de 2026, al cerrar: las functions SÍ, el frontend NO.**

- **Functions, hechas en los dos proyectos.** `sendReturnReminders` y
  `previewReturnReminders` llevan la hora nueva y el pendiente de cobro.
  Comprobado por nombres y no por la cifra: producción da **35** functions,
  **cero** de la AEAT, y las dos de hoy dentro. Y Cloud Scheduler dice
  `0 10 * * *` `Europe/Madrid` en los dos.
- **Frontend, pendiente del merge a `master`.** Los motivos sugeridos (M-73) son
  cambio de aplicación y los publica el CI al mezclar. ⚠️ **Desarrollo ya los
  tiene**, porque se desplegó `deploy:dev:hosting` varias veces para comprobarlos
  en pantalla; o sea que `velto-store.web.app` corre una build de `develop` hasta
  el próximo merge.

Cómo salió lo de functions:

```bash
# Las dos juntas, por nombre y en los dos proyectos.
npx firebase deploy --only functions:sendReturnReminders,functions:previewReturnReminders --project dev
npx firebase deploy --only functions:sendReturnReminders,functions:previewReturnReminders --project prod
```

⚠️ **A 9 de noviembre de 2026, al cerrar: NADA.** El árbol estaba limpio y todo el
trabajo del día —las cuatro cosas de § 2 sexvicies— en los dos entornos.
`master` quedó en **`0c37f1a`** con todo el código, y lo que `develop` llevaba por
encima era **solo documentación**, que es el estado normal aquí: lo que publica el
CI es código, y los `.md` no necesitan despliegue.

Cómo salió, que vale como plantilla:

```powershell
# 1. La function primero: solo cambia comportamiento (escribe un campo mas).
firebase deploy --only functions:createBookingRequest --project prod
# 2. El frontend y la cabecera de caché, con el merge a master -> CI.
git checkout master; git merge --ff-only develop; git push origin master
```

⚠️ **NUNCA `npm run deploy:prod:functions`**, que es el error fácil al tener
prisa: ese script lleva `--only functions` a secas y subiría **las cinco de la
AEAT** a producción. Por nombre, siempre.

Comprobado después **por nombres y no por la cifra**, que es lo que distingue
qué falta de cuántas hay: producción da **35** functions, **cero** de la AEAT y
`createBookingRequest` dentro.

Y comprobado **contra producción, no contra el log del CI**: el backoffice sirve
el bundle `main-HCKTWVVF.js` con el sobre dentro —la ficha del contrato
`C-0SBXUX-2026` lo enseña al lado de «FIRMADO» y la ficha de su reserva añade
«Enviado por correo: 04/11/2026 19:23»—, las cuatro rutas de HTML salen con
`no-cache`, y el escaparate sigue en `public, max-age=300` con su `robots.txt`
anunciando el sitemap. El CI vació además la caché de Cloudflare, así que el
cambio de cabecera está vivo ya en el dominio propio.

> Histórico del 7 de noviembre: `master` lo publicó el merge **`68d10f3`** a
> petición de Dorel.
⚠️ **No llevaba ni una línea de frontend** —el diff contra `src/`, `web/`,
`angular.json` y `package.json` salía **vacío**—, así que el CI republicó el
mismo bundle; el merge sirve para que la rama de producción tenga el código que
producción ya ejecutaba. **Comprobado contra el dominio, no contra el log del
CI**: el pie del backoffice dice `VELTO v1.0 68d10f3` en
`rentalcar.veltomobility.com` —o sea que Cloudflare no se quedó con la copia
vieja— y el `robots.txt` del escaparate sigue anunciando el sitemap, que es la
marca del modo `live`.

⚠️ **Y las marcas de subida de las functions se miraron una a una**, que es lo
que distingue «desplegado» de «creo que lo desplegué»: las cinco llevan la fecha
del día 7 (`source.storageSource.generation`, que son microsegundos). Hubo que
volver a subir `previewDailyDigest` por un cambio que era **solo un comentario**
—no cambiaba nada— para que el bundle desplegado y el repositorio no divergieran
ni en eso.

> Histórico del 6 de noviembre, que queda como ejemplo — **no lo creas, vuelve a
> medirlo con los comandos del final**:

| Qué | Cómo salió | Por qué |
|---|---|---|
| ~~**`refundRedsysPayment`**~~ | ~~a mano, por nombre~~ | **DESPLEGADA** por Dorel. M-49 cerrado de punta a punta |
| ~~**el hosting**~~ | ~~con el merge a `master`~~ | **PUBLICADO** en `0f382f4`: la web pública (M-50) y el frontend del día, los dos targets |

⚠️ **Y lo publicado se comprobó CONTRA PRODUCCIÓN, no contra el log del CI.**
Un `success` dice que el CI terminó, no que el dominio sirva lo nuevo — que es
justo donde se cuela la caché de Cloudflare. Lo que lo contesta es pedir un
fichero que haya cambiado: `assets/i18n/es.json` va con `no-cache` y hoy traía
claves nuevas, así que `grep editKind` sobre los **dos** hosts —el `.web.app` y
el dominio propio— distingue «publicado» de «publicado y servido». Los dos lo
traían. Para el escaparate vale `robots.txt`, que solo anuncia el sitemap en
modo `live`.

```powershell
# M-49. Una sola function: no hace falta tanda. Hecho el 6 de noviembre.
firebase deploy --only functions:refundRedsysPayment --project prod
```

⚠️ **El orden entre las dos da igual aquí, y conviene saber por qué**: la regla
de la casa es que una function que cambia la **forma** de su respuesta va
después del frontend que la lee. `refundRedsysPayment` devuelve exactamente lo
mismo que antes —`refunded`, `remaining`, `authorizationCode`, `responseCode`—
y solo escribe una fila de más, así que es un cambio de **comportamiento**. Y el
de la web no toca ninguna function.

⚠️ **Y `refundRedsysPayment` es la que saca dinero.** Antes de desplegarla,
comprueba el bundle como lo carga el contenedor
(`cd functions && node -e "require('./lib/index.js')"`) — hecho el 6 de
noviembre: carga, y el manifiesto responde **200 en 0,56 s con las 38**.

El despliegue del **7 de noviembre**, que vale como plantilla de tandas, con el
bundle verificado delante y el manifiesto en **200 en 0,43 s con las 40**:

```powershell
# Las dos nuevas primero: crean el trabajo de Cloud Scheduler.
firebase deploy --only functions:sendReturnReminders,functions:previewReturnReminders --project dev
firebase deploy --only functions:sendDailyDigest,functions:previewDailyDigest --project dev
firebase deploy --only functions:redsysNotificationWebhook --project dev
# y lo mismo con --project prod
```

⚠️ **`redsysNotificationWebhook` entró aunque en producción no cambie nada**: la
marca `(DEV)` no se aplica allí, así que su comportamiento es idéntico. Se
despliega igual para que el repositorio y producción no divergan — un fichero
editado y no desplegado es la trampa de siempre.

**No te fíes de la tabla de arriba — vuelve a preguntarlo, porque envejece cada
sesión:**

```bash
git log --oneline origin/master..HEAD                # develop por delante de produccion
git log --oneline origin/develop..HEAD               # lo que ni siquiera esta subido
git diff --stat origin/master..HEAD -- functions/    # vacio = no hay que desplegar functions
```

⚠️ **Y mídelo desde el último despliegue de FUNCTIONS, no desde `master`.** El
CI solo publica hosting, así que un merge puede dejar el frontend nuevo contra
functions viejas sin que ningún `git diff` contra `master` lo diga. Lo que lo
contesta de verdad es la marca de tiempo de cada una:

```bash
npx firebase functions:list --project prod --json > fn.json
# source.storageSource.generation son MICROsegundos: /1000 da la fecha
```

### El estado medido

**Vuelto a medir el 6 de noviembre de 2026 por la tarde**, con `git fetch`
delante:

| | |
|---|---|
| `origin/master` | **`3e8a899`** — desplegado y verificado el 5 de noviembre |
| `origin/develop` | **cinco** commits por delante: tres de documentación y el shebang (ninguno toca el bundle) **y los dos arreglos de la tarde** |
| ¿hay que desplegar algo? | **sí**: `refundRedsysPayment` a mano y el hosting de la web con el merge. Ver la tabla del principio de esta sección |
| functions en producción | **33** de las **38** que define el código |
| cuáles faltan | **solo las cinco de la AEAT**, a propósito hasta el 1 de enero |
| rewrites de la web | los cinco responden. ⚠️ Aquí ponía que `/api/pagar-senal` estaba «solo en desarrollo» y es falso: `firebase.json` es un fichero para los dos proyectos, así que un rewrite no sabe de entornos. Medido el 9 de noviembre de 2026 contra `veltomobility.com` |
| las dos más viejas | `syncAuthClaims` y `onAuthorizedUserChanged`, del **25 de septiembre** — les falta solo el refactor de imports (M-60) |

> Aquí ponía, esa misma mañana, que **no faltaba nada**. Siguió siendo cierto
> unas horas. Es la sexta vez que esta sección envejece, y la única frase que no
> lo hace es la de arriba: vuelve a medirlo.

⚠️ **Las 16 del 5 de noviembre se ven en la marca de tiempo, y es la forma de
contestar «¿está desplegado mi arreglo?»** sin fiarse de ninguna frase de este
fichero:

```bash
npx firebase functions:list --project prod --json > fn.json
node -e "const l=JSON.parse(require('fs').readFileSync('fn.json','utf8')).result;
 l.map(f=>[new Date(Number(f.source.storageSource.generation)/1000).toISOString().slice(0,16),f.id])
  .sort().forEach(r=>console.log(r.join('  ')))"
```

⚠️ **El 2 de noviembre esa misma cifra salió desfasada en CLAUDE.md** —decía
**32** y que faltaba además `createSignalPayment`, que estaba desplegada desde el
20 de octubre, apagada por su bandera, que es otra cosa—. Es el patrón de
siempre: **la cifra escrita a mano en un sitio no se entera de lo que se midió en
otro.** Por eso aquí hay un comando y no solo un número.

⚠️ **Y un `git diff` contra `master` puede decir que `functions/` cambió sin que
haya nada que subir.** Tocar un `.env` cambia el hash de **todas**, y un cambio
en el `.env` de **desarrollo** —o un comentario en el de producción— aparece
igual en el diff. Lo que separa un cambio real de uno escrito es mirar solo las
líneas de valor:

```bash
git diff origin/master..origin/develop -- functions/.env.rentalcar-veltomobility \
  | grep -E "^[+-][A-Z_]+="        # vacio = solo comentarios = nada que desplegar
```

⚠️ **Y mide contra `origin/`, no contra la rama local — ha fallado DOS veces
seguidas.** El 2 de noviembre `master` en local estaba en `f95e85a` y la
comparación dio **12** donde había **4**; el 5 de noviembre estaba **8 commits**
por detrás y dio **20** donde había **12**. La segunda vez esta advertencia ya
estaba escrita aquí: **leerla no basta, hay que hacer el `git fetch`.**

> Aquí ponía **33 de 38** y «`master` y `develop` sincronizados», medido el 20 de
> octubre. La cifra de functions estaba mal por lo de siempre —se contó a ojo— y
> lo de las ramas caducó con el trabajo de los días siguientes. **Quinta vez que
> esta sección envejece.** La frase que no envejece sigue siendo la de arriba:
> vuelve a medirlo.

⚠️ **Cómo se midió, porque la cifra sola no vale**: comparando los **nombres**
de `firebase functions:list --project prod --json` contra los del manifiesto de
descubrimiento. Contar a ojo la tabla con colores ANSI dio **38 donde hay 33**
la última vez que alguien lo intentó.

⚠️ **Y producción NO corre un código, corre treinta y tres.** Medido el 6 de
noviembre de 2026: las 33 functions tienen **33 subidas distintas**, una cada
una, porque desplegar por nombre y en tandas sube el bundle por separado. Aquí
ponía «catorce hashes» y la idea era la correcta con el número equivocado: el
hash **no agrupa nada**, así que la pregunta «¿corre esta function mi arreglo?»
solo la contesta su marca de tiempo —la del comando de arriba— o volver a
desplegarla. El reparto de hoy, por días: **16** del 5 de noviembre, 4 del 19 de
octubre, 6 del 8, 2 del 5, 1 del 7, 2 del 3, y **2 del 25 de septiembre**.

> Aquí ponía **32 de 37**, medido el 9 de octubre. Las cifras de este fichero
> envejecen cada sesión: es la cuarta vez que pasa. La frase que no envejece es
> la de arriba — vuelve a medirlo.

El `/d/**` de producción se comprobó sin tocar ni un dato: un id inexistente da
**404 con `Content-Length: 23`** —que son exactamente los caracteres de
«Documento no encontrado», el texto que escribe la function— y un `POST`, **405**.
Lo que delataría un rewrite ausente es el **200** que da cualquier otra ruta, que
es el catch-all de la SPA.

Los rewrites se comprueban con un `POST` de cuerpo vacío, que es lo que separa
uno que existe de uno que no: `/api/solicitud` y `/api/contacto` dan
**`400 application/json`** —llegan a su function y ella los rechaza—,
`/api/fleet` da 405 porque es de GET y `/api/visita` 204. **Lo que delataría un
rewrite ausente es `200 text/html`.**

✅ **`documentLink` ya está en producción** (9 de octubre de 2026), con el
arreglo del nombre del PDF del enlace corto — § 2 septdecies.
⚠️ **Pero solo arregla los documentos NUEVOS.** Los justificantes y presupuestos
que ya estaban generados en producción no llevan metadato, así que pasan de
`reserva.pdf` a `Justificante.pdf` —mejor, pero sin matrícula ni cliente— hasta
que se regeneren desde su ficha, que es un clic. Los metadatos de ficheros de
producción no se tocan en masa: mucho riesgo para muy poco.

⚠️ **Y las otras DOS siguen corriendo código anterior al 28 de septiembre**:
`syncAuthClaims` y `onAuthorizedUserChanged`, desplegadas el 25. Lo único que les
falta es el refactor de imports (`0194ec0`), que es de **arranque en frío y no de
comportamiento** —el manifiesto de descubrimiento salió idéntico—, así que no
corrigen ningún fallo: solo arrancan más lentas y con más memoria. Se ponen al
día cuando toque otra tanda.

> Aquí ponía que las **tres** estaban igual y que a las tres «solo les falta el
> refactor de imports». Era verdad para dos y falso para `documentLink`: el
> commit `4d8561f` tocó `storage.ts`, del que depende, y al tirar de ese hilo
> salió que el arreglo del nombre ni siquiera llegaba a esa vía. Una lista de
> «esto es menor» conviene volver a comprobarla antes de creérsela.

> Aquí había media página diciendo qué faltaba por subir: catorce functions, el
> merge, los dos rewrites, `trackWebVisit`, la cláusula de jurisdicción. **Todo
> eso se desplegó** entre el 5 y el 8 de octubre. Es la cuarta vez que esta
> sección se queda vieja, y por eso ahora empieza por cómo volver a medirla en
> vez de por una lista.

## 3. Cómo entra el trabajo a partir de ahora

El desarrollo por tandas se cierra aquí. Lo que venga vendrá de **Dorel
trabajando en producción**: un fallo que le salga, algo que le estorbe, o una
funcionalidad que eche en falta con clientes delante.

Cuando llegue uno de esos, el orden que ha funcionado:

1. **Reproducirlo, no imaginarlo.** El patrón de fallo dominante aquí es código
   escrito y nunca ejecutado; el segundo es código que sí se ejecutó pero en el
   otro entorno.
2. **Preguntarse si es de producción o del código.** El 17 de septiembre, un
   «User code failed to load» del despliegue no era el código —cargaba en 1,2 s—
   sino la máquina ocupada; y un «No se pudo consultar el estado de la remisión»
   sí era el código, pero no donde parecía.
3. **Arreglarlo en `develop`, probarlo en desarrollo, y luego a `master`.** El
   CI despliega hosting; **las functions van a mano**.
4. ⚠️ **Los despliegues de functions a producción los lanza Dorel.** A mí me los
   bloquea el clasificador de permisos, así que lo que hago es dejarle el
   comando exacto, con `--only` explícito y por tandas.

---

## 4. Lo que NO se toca

- **Producción no se usa para probar.** Ni una reserva de prueba, ni un cobro:
  allí Redsys está en `live` y cobra de verdad.
- **No se borran colecciones en producción.** Nunca más.
- **`invoices` es inmutable.** `update` y `delete` denegados a todo el mundo,
  administrador incluido. Un error se corrige con una rectificativa.
- **La declaración responsable tampoco se borra.** Hay una por versión del
  sistema y ya existe la 1.0.
- **`VELTO_VERIFACTU_ENABLED` en producción solo lo enciende Dorel**, con el
  guion del 1 de enero delante.
- **`veltorent@gmail.com`** es el único propietario de los dos proyectos y el
  único usuario. Si se pierde esa cuenta no hay forma de entrar, restaurar ni
  desplegar. Sigue siendo el primer punto pendiente del sobre
  ([emergencia.md](emergencia.md)).

---

## 5. Lo que queda pendiente

La lista viva está en [mejoras-pendientes.md](mejoras-pendientes.md). Lo que hay
que tener en la cabeza al retomar:

### Lo que está esperando a alguien de FUERA — y es lo primero

| Qué | A quién espera | Qué desbloquea |
|---|---|---|
| ~~El pase a producción del TPV~~ | ✅ **concedido el 9 de noviembre y COBRANDO DE VERDAD desde el 1 de diciembre de 2026** | producción cobra con el comercio **propio** (`370770240`/`001`/`live`, secret v3) y el `361040215` prestado se retiró. El **primer cobro real está hecho** —lo confirmó Dorel y se midió: `POST` del servidor de Redsys (`195.76.9.187`, `Java/1.8.0_441`) respondido **200 en 2,74 s**—. ⚠️ Lo único sin ejercitar en `live` es la **devolución** con el comercio nuevo, y no es un detalle: se lee con otro rango de respuesta (`0900`–`0999`) |
| ~~Rehacer `C-0SBXUX-2026`~~ | ✅ **decidido el 6 de noviembre: NO se rehace** | queda en pie la condición, no la tarea: ese PDF remite a unos datos del seguro que no imprime, así que **si hay un siniestro con ese alquiler**, esto se reabre. Los contratos nuevos ya salen bien |
| ~~Encender el pago de la señal~~ | ✅ **encendido el 9 de noviembre de 2026**, a petición de Dorel | la web pública cobra ya de verdad. Redesplegadas `createSignalPayment` y `createBookingRequest` —las **dos**, porque la segunda lee la bandera también para el botón del correo—. No hizo falta hosting: el rewrite ya estaba. ⚠️ Se hizo **antes** del primer cobro mínimo de prueba, así que el primero que pague puede ser un cliente real — mitigado el mismo día recorriendo la vía en producción con una tarjeta **denegada** |
| Que lo legal lo mire un abogado | un abogado | está escrito y es honesto, pero lo firma una empresa real |
| Reseñas en la ficha | Dorel, pidiéndoselas a clientes | pesa más que todo el JSON-LD junto para «alquiler de coches Arganda» |
| **La entrega a crédito de gate2fly: ¿se deja a mano o se le pone marca al cliente?** | Dorel | **hoy ya se puede entregar sin cobrar**, con «Saltar este paso» y motivo escrito (§ 2 septvicies), así que no hay nada bloqueado. Lo que está en su mano es si eso basta para un cliente que **repite** el acuerdo: tres opciones, de menos a más, en § 5 bis |
| ~~**M-70** · ¿los rastreadores de IA entran o no?~~ | ✅ **decidido el 1 de diciembre de 2026: que entren** | *«dejamos a los rastreadores de IA que hagan su función. nos interesa salir en los GPT»*. ⚠️ **Y el análisis de M-70 era FALSO**: Cloudflare no inyecta un `robots.txt` que se contradiga, **devuelve 403** — GPTBot, ClaudeBot, CCBot y PerplexityBot lo reciben; `OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot`, Bingbot y Googlebot pasan. O sea que ChatGPT y Claude **ya** pueden citarle y **Perplexity no le ve**. Nuestro `robots.txt` ya dice `Allow` a todos: no hay nada que tocar en el repositorio, es un **interruptor de su panel** |
| **El primer tramo de tarifa del Ford Custom** | Dorel | su tabla empieza en el día **2**, así que ese coche **no se puede alquilar un día** — y eso ya no lo arregla ningún campo, porque los mínimos se retiraron el 1 de diciembre. Bajarlo a **1** abre el día suelto a **107,95 €** y **no mueve ningún precio** ya cotizado. Si ese importe no es el que quiere cobrar, lo que hay que mover es el `pricePerDay`, y **eso sí** cambia todos los precios de ese coche |

✅ **La ficha de Google está completa y cuadra con la web.** Contrastada el 31
de octubre de 2026 contra el JSON-LD que sirve la web, enumerando las filas del
panel en vez de buscar la que se esperaba — que es lo que distingue «no está»
de «mi selector es malo»:

| | Ficha | Web | |
|---|---|---|---|
| nombre, dirección, coordenadas, horario, categoría | — | — | coinciden |
| sitio web | `https://veltomobility.com/` | `url` | ✓ |
| teléfono | `623 76 61 81` | `+34 623 766 181` | ✓ |

⚠️ **El teléfono faltaba y lo puso Dorel ese mismo día**, con Google
pidiéndolo expresamente en la ficha. Queda escrito porque es el dato que más
rinde ahí —el botón de «Llamar» resuelve en este negocio más consultas que la
web— y porque, si algún día vuelve a faltar, tenerlo en los dos sitios
diciendo cosas distintas es lo que debilita la correspondencia entre la web y
el negocio.

⚠️ **Y ojo al medirlo: `telefonosEnTexto` salió VACÍO con el teléfono puesto.**
La ficha lo escribe `623 76 61 81` y la expresión regular buscaba
`6dd ddd ddd`. Leída sola, esa medición habría dicho que no hay teléfono
cuando sí lo hay. Lo que contestó bien fue enumerar las filas.

⚠️ **Lo que SÍ está atado: son la misma entidad.** El `sameAs` de
`empresa.ts` (`maps.app.goo.gl/cAwZQU2H8s8vxUtv7`) y el enlace de compartir que
trajo Dorel resuelven los dos a `/g/11nw7vphy6`. Si algún día se recrea la
ficha, ese `sameAs` hay que rehacerlo o quedará apuntando a una entidad que ya
no es la del negocio — y entonces los datos de las dos compiten en vez de
confirmarse, que es justo lo que el campo existe para evitar.

⚠️ **Encender la bandera son DOS functions, no una.** La lee
`createSignalPayment` —que decide si cobra— y `createBookingRequest`, que es
quien le dice a la web si pinta el botón. Con una sola, o el botón no sale o
sale y no cobra.

### 5 bis. La entrega a crédito de gate2fly — RESUELTA el 27 de noviembre de 2026

Planteado por Dorel ese día: los clientes de gate2fly se llevan el coche **sin
pago inicial** y pagan al terminar, y necesita poder entregar sin cobrar «en
casos muy excepcionales».

⚠️ **Lo primero, porque cambia la pregunta: ya se podía, y sin tocar nada.**
Son dos cosas distintas y solo una necesitaba algo:

| | Cómo se hace hoy | ¿Hace falta excepción? |
|---|---|---|
| **sin pago inicial** (la señal) | señal a **0** al crear la reserva → nace `waived` y la reserva, `confirmed` | **no**, es el camino normal |
| **sin cobrar NADA** (todo al final) | «Saltar este paso» sobre la entrega, con motivo | sí, y es lo correcto |

Y la deuda **no se perdona**: `rentalDebtOf()` la mantiene en el panel con el
rótulo que toca —«Alquiler pendiente · El coche ya está entregado y sin cobrar»—
y `canCloseReservation()` no deja cerrar el alquiler hasta cobrarlo.

Lo único flojo era que el motivo se tecleaba desde cero cada vez, así que el
**mismo** acuerdo quedaba escrito distinto en cada alquiler y «¿cuántas entregas
a crédito llevamos?» no se podía contestar. De las tres opciones que se le
plantearon, **Dorel eligió la segunda**: motivos sugeridos en el diálogo.

Lo construido (M-73): `skipReasonSuggestions()` en el util, con tests, y una fila
de botones bajo «Motivo». ⚠️ **Van por lo que BLOQUEA, no por la acción**, y ese
es el detalle que lo hace fiable: `canStartPickup()` deniega por cuatro razones
en orden, así que indexar por la acción pondría «Contrato firmado en papel» a un
clic cuando lo que falta es el dinero — una frase falsa, firmada con nombre y
fecha, sobre por qué salió un coche sin cobrar. ⚠️ **Y no se rellenan solos.**

⚠️ **Lo que se descartó, y conviene que siga descartado:** la tercera opción, una
marca de «cliente a crédito» que deje pasar el guard sola. Convierte la excepción
en el camino normal y borra la decisión **por alquiler** —motivo, autor, fecha—,
que es lo único que permite saber después cuántos coches salieron sin cobrar. Es
el razonamiento de `canCreateReservationForClient()`. Y nótese que son clientes
de **otra empresa del mismo dueño**: el día que gate2fly se retrase, lo que hará
falta es ver cuántos coches hay fuera sin cobrar, no que la aplicación haya
dejado de preguntar.

⚠️ **Y aquí la segunda pregunta se juntó con la primera.** El aviso de las 10:00
**no decía lo que falta cobrar**, por decisión escrita en
[avisos-telegram.md](avisos-telegram.md). Dorel la cambió el mismo día (M-72):
con entregas a crédito, el día antes de la devolución es justo cuando hace falta.
La condición se conservó entera — va en la **cabecera**, nunca en el texto del
cliente, con test de que no se cuela ni por el enlace de `wa.me`.

### Lo que queda del pago de la señal, y no bloquea nada

- **El justificante en la pantalla de confirmación.** Dorel lo pidió —«posibilidad
  de bajar justificante»— y está sin hacer **a propósito**: el recibo lleva el
  nombre del pagador dentro, y `/pay/:id` es un enlace que se reenvía. Ponerlo
  sin más filtraría a quién pertenece la reserva, que es justo lo que
  `getPaymentCheckout` se cuida de no revelar. La salida limpia es generar el
  recibo al confirmarse el cobro y servirlo tras su propio id aleatorio
  (`/d/c…`), que ya existe.
- **El aviso de Telegram sin enlace a la solicitud.** Hoy lleva la referencia
  dentro —que se copia tocándola— pero no un enlace directo a
  `/booking-requests/:id`. El enlace profundo ya sobrevive al login desde el 29
  de septiembre, así que es poco trabajo.
- **El correo del webhook.** Telegram es el pitido; falta el registro escrito
  que se puede buscar dentro de seis meses. Reutiliza la cáscara de
  `functions/src/alerts/email-shell.ts`.

### Dos que salieron probando el TPV, y una pide una decisión de Dorel

Las dos son **previas** al cambio del comercio y están en
[mejoras-pendientes.md](mejoras-pendientes.md) con el detalle medido.

⚠️ **M-49 · Devolver una fianza a la tarjeta no la da por devuelta en los
libros.** Hay dos mecanismos para el mismo hecho y ninguno sabe del otro:
`refundRedsysPayment` mueve el dinero y **no escribe fila `deposit_refund`**;
«Devolver total» escribe el apunte y **no mueve un euro**. Medido: devuelta la
fianza entera de 150 €, la cabecera de la reserva seguía diciendo «Ya entregado
397,95 €» y «En depósito, se le devuelve al cliente: 150,00 €». La causa está
localizada —`collectedTotalsOf()` suma `paidAmount` y no descuenta
`refundedAmount`, al revés que `sumPaid()`—.

**No puede salir dinero dos veces**: el tope de `refundableAmount` queda a 0. Lo
que puede pasar es un descuadre de libros. ⚠️ **Y lo que hay que decidir antes
de tocarlo es cuál de los dos manda, que es de Dorel y no de código**: o la
devolución a tarjeta escribe también su apunte, o la pantalla avisa de que falta
darla por devuelta. Arreglar solo `collectedTotalsOf()` cuadraría la cabecera y
daría la fianza por resuelta sin que nadie lo haya decidido.

⚠️ **M-50 · La ficha de cada coche pide el vehículo por el slug y recibe un
404**, en los **dos** entornos, producción incluida. Se recupera sola con el id
real, así que **no está roto** —el precio se calcula y la pre-reserva se puede
hacer—: deja una petición desperdiciada y dos errores en la consola de cada
visita, que es el ruido que hace que un error de verdad no se vea.

### Y una que puede volver

⚠️ **Si el scroll del móvil sigue dando tirones**, el siguiente sospechoso está
identificado: las masas de `.humo` conservan `filter: blur(60px)` aunque ya no
se muevan. Quietas deberían costar **una** rasterización, pero si el teléfono
las sigue pagando al desplazar, se quitan — las siluetas de las tarjetas ya
sostienen la decoración por sí solas.

### Lo que bloqueaba publicar la web — quedan DOS, no seis

⚠️ **Medido el 9 de octubre de 2026, y esta tabla llevaba cuatro filas de
más.** Dorel avisó de que «muchas de esas cosas ya están hechas», y al
comprobarlas una a una lo estaban: eran nueve, luego seis, y hoy son **dos**.
La web ya está publicada, así que los dos despliegues que encabezaban esta
sección tampoco faltan.

| Qué falta | Dónde muerde |
|---|---|
| Si hay ficha de Google Business Profile | pesa más que todo el JSON-LD junto para «alquiler de coches Arganda». **No se puede medir desde aquí** |
| Que lo legal lo mire un abogado | está escrito y es honesto, pero lo firma una empresa real |

**Los cuatro que se cerraron, con cómo se comprobó cada uno** —porque la próxima
vez la pregunta será la misma:

- **La resolución de litigios.** Ya no hay ningún `[PENDIENTE]` publicado:
  `/aviso-legal` está escrito como **no adherido**, que es el estado por
  defecto, informando de la existencia de entidades acreditadas porque el
  título III de la Ley 7/2017 obliga a informar **aunque no se esté adherido**.
  ⚠️ Y **no** enlaza la plataforma europea de ODR, que dejó de operar el 20 de
  julio de 2025 (Reglamento (UE) 2024/3228): ese enlace, obligatorio durante
  años, hoy está muerto. Si aparece en una plantilla copiada, está vieja.
- **El aeropuerto.** `/entrega-a-domicilio` dice Barajas con suplemento fijo y
  el punto de encuentro en la zona de **Salidas**, y ⚠️ **no nombra una terminal
  concreta a propósito**: poner un número mandaría a alguien a la T1 cuando
  aterriza en la T4, que a ciertas horas es media hora de tren. Lo dice el
  cliente al reservar.
- **La política de cancelación.** Existe `/devoluciones` desde el 2 de octubre
  de 2026 —antes estaba a medias dentro de `/condiciones`—, y lo más importante
  de la página es que **no hay desistimiento**: no es una licencia que se tome
  Velto, es el art. 103.l del TRLGDCU, que excluye el alquiler de vehículos con
  fecha de ejecución determinada.
- **El correo entrante.** `veltomobility.com` **ya recibe**: tiene los tres MX
  de Cloudflare Email Routing (`route1/2/3.mx.cloudflare.net`), igual que
  `veltorent.com`. Se comprueba con `Resolve-DnsName veltomobility.com -Type MX
  -Server 8.8.8.8`. Aquí ponía «no tiene ni un registro MX», y era lo que
  dejaba sin canal los derechos RGPD que nombran las dos páginas legales.

**Los tres que se cerraron**, con lo que hay que saber de cada uno:

- **Las localidades.** Gratis **Arganda y Rivas**; el aeropuerto a su tarifa; y
  para todo lo demás una cuarta opción, **«Prefiero especificar…»**, que vacía
  el campo y deja escribir —con la localidad capitalizándose sola, porque es un
  nombre propio—. Nació como «Otra» y duró unas horas: dejaba la palabra «Otra»
  escrita en el campo, o sea que quien vive en Cuenca acababa con un formulario
  que no nombra Cuenca.
  ⚠️ **Y «Madrid capital» pasó a «Comunidad de Madrid»** en la lista de la
  página de entrega: singularizar la capital entre pueblos del corredor se lee
  como que la empresa llega a Madrid y **no** a Alcalá.
- **El horario:** L-V 10-14 y 17-20, sábado 10-14, domingo cerrado, **con
  entrega fuera de horario y sin precio publicado**. Vive una sola vez en
  `empresa.ts` y de ahí salen la tarjeta y el `openingHoursSpecification`.
- **El coche cedido:** seguro, ITV y mantenimiento son del propietario, en
  exclusiva.
  ⚠️ **Lo que NO se publicó fue la exoneración general** que pedía la misma
  frase —«no nos responsabilizamos de nada absolutamente»—: frente a un
  particular es nula (arts. 82 y 86 TRLGDCU, y 1102 CC), así que **no protege**,
  y contradice lo que la propia página promete cuatro secciones más arriba.
  Está contado en el comentario de cabecera de `/pon-tu-coche-en-alquiler`.

⚠️ **Y la que estaba publicada mal en `/condiciones` ya está arreglada**
(`7e33201`, 30 de septiembre de 2026). La sumisión a los juzgados de **Madrid
capital** era nula —art. 54.2 LEC en un contrato con condiciones generales— y
abusiva frente a un consumidor (art. 90.2 TRLGDCU). Estaba en **tres** sitios y
no en uno: la cláusula 15 en los tres idiomas, el resumen de `HIGHLIGHTS` —que
lo decía **sin** la salvedad del consumidor y es el que se enseña en la pantalla
pública de firma— y la página. Ahora manda la regla legal: si el arrendatario es
consumidor, el juzgado de su domicilio.
✅ **Ya está en producción.** Aquí ponía que faltaba desplegarlo, y había
caducado: el commit es del 30 de septiembre y las tres functions que lo imprimen
se subieron después —`getContractForSigning` el 3 de octubre,
`generateContractPdf` y `signContract` el día 8—. Medido el 8 de octubre con la
marca de tiempo de cada una (`source.storageSource.generation`), que es lo único
que contesta esto: las functions van a mano y ningún `git diff` contra `master`
lo dice.

### Lo de siempre

**Con fecha, y es lo único con fecha:** ⚠️ **ahora son DOS fechas, y la primera
es una revisión, no una entrega.**

**En diciembre de 2026 — mirar el BOE.** VeriFactu está **anunciado** para
octubre de 2028 y **no publicado**: lo vigente sigue siendo el 1 de enero de
2027 para sociedades, que es VELTO. Decisión de Dorel del 6 de noviembre: no se
adelanta trabajo y se revisa en diciembre. Lo único que mueve la fecha es un
**real decreto en el BOE** que modifique la disposición final cuarta del RD
1007/2023 — ni un anuncio, ni una nota de la AEAT, ni una noticia. Qué mirar y
en qué orden, en [verifactu-alta.md](verifactu-alta.md) § 0 bis.

⚠️ **Y si en diciembre NO está publicada, lo de abajo pasa a ser urgente**, con
cuatro semanas y las fiestas dentro.

**El guion del 1 de enero de 2027**
([verifactu-alta.md](verifactu-alta.md) § 5 bis). Incluye un paso nuevo —el 3
bis— que no existía y que lo crea haber empezado a facturar antes: **qué se hace
con las facturas de 2026** cuando se encienda la remisión. El barrido se lleva
todas las filas pendientes **sin filtro de fecha**, así que si no se decide
nada, en enero intentará remitir meses de facturas que nunca estuvieron
obligadas. Las dos salidas están escritas y **hay que probarlas contra
preproducción desde desarrollo, antes de enero**.

⚠️ **Ojo con una lectura fácil y equivocada del aplazamiento:** aunque se
publique, **el paso 3 bis no desaparece**, solo se mueve. Las facturas que se
vayan emitiendo hasta 2028 seguirán acumulando filas pendientes en
`verifactuSubmissions`, así que el día que se encienda la remisión habrá **dos
años** de registros esperando en vez de unos meses. Cuanto más se aplaza, más
grande es ese problema, no menos.

**Decisiones de Dorel, sin prisa:** el turquesa `#20A48F` como texto se queda en
3,10:1 y hace falta 4,5:1 —haría falta un tono propio para texto—; la fianza
automática a clientes conocidos (M-21); y consultar VIES antes de emitir, que
hoy no se hace y una factura con un NIF-IVA que la AEAT no reconozca no se puede
remitir nunca.

**Deuda técnica que ahora sí puede morder:** Informes se trae **cinco**
colecciones enteras y filtra en memoria —`payments`, `reservations`, `vehicles`,
`expenses` y `vehicleMaintenance`; solo `collaboratorSales` va con un `where`—, y
es lo primero que se rompe cuando crezcan los datos. Lo del lint **ya no
aplica**: existe desde el 22 de septiembre.

✅ **Y la carrera de dos operadores sobre el mismo coche está CERRADA, por
decisión de Dorel del 9 de octubre de 2026**: «nunca se va a dar, lo puedes dar
por válido por mi parte». Y tiene razón por donde importa — es el **único
usuario** de la aplicación, así que el escenario pide dos personas que no
existen. Queda escrito para que nadie lo reabra como fallo, y con su condición
dentro: **el día que entre a trabajar un segundo operador, esto vuelve a la
lista**. Lo que sigue siendo cierto es el diagnóstico técnico —el SDK web no
permite consultas dentro de una transacción, así que haría falta una Cloud
Function con el admin SDK— y la mitigación que ya está puesta: la segunda
comprobación a ras del `commit`, que deja la ventana en milisegundos.

### Lo que dejó el repaso del 24 de septiembre — CERRADO ese mismo día

Salieron de un repaso del flujo reserva → entrega → devolución hecho antes de
subir a producción: trece hallazgos confirmados, siete arreglados en la primera
tanda y **los otros cuatro en la segunda** (M-49, commit `e4d9ab9`). Ya no queda
ninguno abierto. El detalle está en
[mejoras-pendientes.md](mejoras-pendientes.md) § M-49; lo que hay que llevarse:

1. **Una foto dejaba la entrega a medias y sin salida.** La primera foto crea la
   inspección en `draft`, y la ficha y el timeline miraban la **existencia** del
   documento. La reserva parecía entregada y no había botón para volver al parte.
   Ahora la ficha tiene **tres ramas** —hecha, a medias, sin empezar— y el
   timeline compara contra `'completed'`, como los guards.
2. **Un hueco entre tramos alquilaba el coche a 0 €.** `validatePricingRules()`
   exige cubrir de 1 a infinito y terminar abierto. ⚠️ Y salió algo peor de lo
   apuntado: **esos errores no impedían guardar nada**, ni los que ya existían.
   Hacen falta **tres capas**, porque un coche ya guardado con la tarifa rota
   seguía alquilando gratis — el buscador salía a 0,00 € y, al ordenar por
   precio, **el primero de la lista**.
3. **Español duro**, y eran más de los apuntados: también un `aria-label` en
   castellano en la **pantalla pública de firma**, la que ve el cliente.
4. **El código muerto con el `prompt()`**, borrado. Además de lo apuntado,
   devolvía fianza **sin tope**.

⚠️ **Y un hallazgo nuevo, visto y NO arreglado:** `minimumRentalDays` del vehículo
**no lo comprueba nadie** al crear una reserva. Se rellena en la ficha, se guarda
y no hace nada. Es lo que obliga a que la tarifa cubra desde el día 1.

**M-50, hecho:** el tinte del hover pasa del 2 % al **5 % en claro y 7 % en los
tres oscuros**. Estaba en razón 1,04 —por debajo de lo que el ojo distingue—, así
que el hover existía en los treinta sitios y no comunicaba nada. Se cambia en la
**variable**, no sitio a sitio; lo que hubo que hacer uno a uno fue comprobarlo:
92 elementos × 4 temas, con el ratón encima de verdad, sin que ningún texto baje
de 4,5:1 ni ningún relleno se borre. Por el camino salió una chapa de Facturas
que usaba `--bg-hover` como **superficie fija**, ahora con `--bg-main`.

⚠️ **Y una trampa de medición que va a volver:** recorriendo los cuatro temas en
bucle, el puntero se queda encima del elemento entre iteraciones, así que
«reposo» y «hover» son la misma lectura — sale un salto de 1,000 y parece que el
CSS no se aplica. **Hay que apartar el ratón antes de leer el reposo.** Y la
primera muestra de una lista suele ser la **activa**, cuyo fondo propio gana al
hover: también da 1,000 y tampoco es un fallo.

**Sin cerrar desde hace tiempo:** un cobro por la vía pública del móvil que se
registre solo en **producción**. En desarrollo ya ocurrió; una vía de cobro no
está probada hasta que alguien paga por ella y la aplicación se entera sin
ayuda.

### Lo que dejó abierto la sesión del 22 de septiembre

Tres cosas que hay que retomar, y ninguna es código a medias:

1. ⚠️ **Confirmar en un Android de verdad que el `select` ya se cierra.** El
   arreglo está verificado emulando el puntero por CDP —`base-select` con ratón,
   `none` con dedo— pero **nadie lo ha abierto en un teléfono**. Es lo primero
   que hay que preguntarle a Dorel al retomar.
2. ✅ **`store.veltomobility.com` YA redirige** a
   `rentalcar.veltomobility.com`. Medido el 9 de octubre de 2026: **301 Moved
   Permanently**. Aquí ponía «no está hecho» y la tabla de dominios de CLAUDE.md
   ya lo daba por bueno desde el 5 de octubre — dos sitios diciendo cosas
   distintas del mismo hecho, que es lo que pasa con un inventario escrito a
   mano. Lo que sigue valiendo es el aviso: añadir un dominio es reversible y
   **retirar el viejo no**, porque los contratos firmados llevan impreso un QR
   que apunta a `/v/…` del dominio con el que se generaron.
3. **Los avisos del lint**, que a 9 de octubre de 2026 son **291** —eran 290 el
   día 30 y 283 el 22—. Son deuda reconocida, no ruido: promesas sin esperar —la
   mayoría a propósito— y accesibilidad en plantillas (`<div (click)>` que no se
   alcanzan con el teclado). Se repasan por tandas y **entonces** se suben a
   `error`.
   ⚠️ **Lo que importa es que sigan siendo 0 errores**: si sale un error, es de
   lo que acabas de tocar.
4. ✅ **El Storage de producción ya NO tiene huérfanos.** Aquí ponía que seguían
   allí «el DNI, el carné y la firma de personas reales cuyas fichas ya no
   existen». Comprobado carpeta por carpeta el 9 de octubre de 2026 contra la
   consola —que es por donde se puede, porque `gcloud` pide reautenticación
   interactiva y el MCP de Firebase no conecta—: las tres que llevan datos
   personales **cuadran una a una** con Firestore.

   | Carpeta | En Storage | En Firestore |
   |---|---|---|
   | `clients/` | 1 (`HgyWic6A…`) | ese mismo, y es el único cliente |
   | `contracts/` | 1 (`KamNxLhL…`) | ese mismo, y es el único contrato |
   | `inspections/` | 1 (`VRRlkUPJ…`) | esa misma |

   ⚠️ **`quotes/` tiene tres carpetas sin documento detrás, y eso es correcto**:
   un presupuesto **no persiste nada** en Firestore por diseño, así que no hay
   ficha con la que cuadrarlo. Lo que sí conviene saber es que esos PDF llevan
   dentro el nombre del cliente y su precio, su enlace `/d/q…` es el secreto —y
   **no caducan nunca**. Si algún día estorba, eso es una limpieza por fecha, no
   un huérfano.

Y dos cosas menores que quedaron sin ejercitar en su pantalla real, por no haber
datos en desarrollo: el panel de **fecha y hora juntas** (solo existe en editar
reserva; se probó el mismo código cambiándole el tipo a otro campo) y la
**galería de fotos**, cuyo `(closed)` se renombró y se comprobó por grep y por
compilación pero no abriendo una foto.

---

## 6. Cómo se trabaja aquí

Esto no es estilo, es lo que hace que la aplicación no mienta:

1. **Antes de dar algo por bueno**: `npm run build` (comprueba las plantillas,
   cosa que `tsc --noEmit` no hace), `npm test`, `npm --prefix functions test`,
   `npm run lint` y las cuatro auditorías — `i18n:audit`, `css:audit`,
   `spacing:audit` y `rows:audit`. Hoy el lint queda en **0 errores**: si sale
   uno, es de lo que acabas de tocar.
2. **Y además abrir la pantalla.** El patrón de fallo dominante es **código
   escrito y nunca ejecutado**. Los fallos más caros de septiembre no los habría
   cazado ninguna auditoría — y los seis del día 22 los encontró Dorel mirando,
   no un test.
3. **Mirar también el móvil**, a 390 px. Es una aplicación de móvil.
   ⚠️ **Y encoger la ventana NO es un móvil.** Una ventana estrecha sigue
   teniendo ratón: `pointer: fine` sigue siendo verdad. Para lo que dependa del
   dedo hay que emular el puntero (`Emulation.setTouchEmulationEnabled` por CDP),
   que es lo que destapó lo de los `select`.
4. **Medir, no deducir.** Vale para el CSS —`getComputedStyle` es la única
   respuesta buena, y la especificidad de Angular engaña— y vale para los
   despliegues: el 17 de septiembre, dos errores seguidos acusaban al código y
   ninguno era del código.
   ⚠️ **Y «declarado» no es «aplicado».** Dos veces en el mismo día: una clase
   escrita bajo un antepasado que no la envuelve no pinta nada, y el auditor de
   CSS la da por buena porque existe.
5. **El texto y el hecho se deciden juntos.** Ha mordido cinco veces: el
   contrato afirmaba una firma que no tenía, el presupuesto decía «IVA incluido»
   sobre un desglose que lo sumaba…
6. **Nada de texto en español dentro del código.** Todo clave i18n, en los tres
   idiomas.
7. **Un botón que no hace nada es un fallo**, y un permiso denegado se explica.
8. **Cada pregunta se contesta con su propia bandera**, aunque hoy dos coincidan.
   Es la lección de `invoicingEnabled` contra `verifactuEnabled`: coincidieron
   durante meses y el día que se separaron rompieron una pantalla.
9. **Commits en español**, formato convencional, contando **por qué**. Se puede
   commitear en `develop`; **`master` necesita el visto bueno de Dorel**, y
   ahora con más razón: merge a `master` es desplegar sobre datos reales.

⚠️ **Y lo más importante de todo:** cuando algo no cuadre, **decirlo**. La regla
de esta casa es que una cifra creíble y equivocada es peor que un error.

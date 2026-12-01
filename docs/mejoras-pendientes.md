# Mejoras pendientes

Lista viva de mejoras sobre lo **ya programado**, salida de las pruebas end‑to‑end
con datos reales del 21 de agosto de 2026. No son bugs —esos van en
[pruebas-modulos-2026-08-21.md](pruebas-modulos-2026-08-21.md) y ya están
corregidos— sino cosas que funcionan pero se pueden hacer mejor.

Marca con `[x]` lo que se cierre y añade la fecha.

Dos numeraciones, para no mezclar cosas distintas:

- **`M-N`** — mejoras sobre algo que ya existe y funciona.
- **`N-N`** — funcionalidades **nuevas**, que hay que construir desde cero.
  Van al final del documento.

---

## Estado a 1 de diciembre de 2026 (noche) — el color decidido y el calendario de la web

| qué | su decisión | estado |
|---|---|---|
| el botón de apartar, pegado a los campos | «revisa esto» | ✅ 16 px, en la escala |
| **M-58** · el blanco sobre la marca | «el texto deja de ser blanco» | ✅ 3,10 → 5,76:1 en 43 sitios |
| **el anillo de foco** | «adelante» | ✅ y resultó estar **anulado**, no solo flojo |
| el calendario de la web | no se escribe, abre entero, y encadena | ✅ recorrido en las dos páginas |

⚠️ **El anillo de foco no estaba flojo: NO SE PINTABA.** `styles.scss` declara
`input:focus-visible { outline: 2px solid … }` —(0,1,1)— y dieciocho
componentes declaran `.form-control:focus { outline: none }`, que con la
encapsulación mide **(0,3,0)**. Lo único que marcaba el foco era el borde de
1 px, a **2,76:1** en tema claro. Hoy el indicador va por el borde y un halo,
con regla global a (0,3,1): **5,23 / 5,15 / 4,49 / 3,99** en los cuatro temas.

⚠️ **Y el hover del calendario público borraba el día elegido**, que es el mismo
fallo que ya se corrigió en el `.picker-day` del backoffice y que vuelve porque
`background` **sustituye**: el turquesa se cambiaba por gris y el número
—negro, porque está pensado para ir sobre la marca— quedaba a **1,57:1**. Medido
después: **5,36:1**, con el relleno intacto y un tinte del 12 % encima.

⚠️ **El campo de fecha de la web es `readonly` desde hoy, y eso cambia tres
decisiones anteriores a la vez**: la banda de 34 px que era lo único que abría
con el ratón (ahora abre todo el campo), el `cursor: pointer` que se reservaba
al icono «porque el campo se puede escribir» (ya no), y el teclado, que antes
tecleaba la fecha y ahora necesita `Enter` y `Espacio` para abrir.

⚠️ **El encadenado cuesta 0,8 s**, y está en una constante (`FUNDIDO_MS`) por
eso: Dorel lo estimó en 600 ms al pedirlo y lo bajó a **400** el mismo día. El
recorrido en pantalla se midió con los 600 —salida a los 650 ms, la devolución
entrando a los 800 con **una semana** preseleccionada a las 10:00, lista a los
1.400—, así que esos tiempos son los de entonces y hoy van un tercio más
rápidos. En la portada «Seleccionar» en la devolución navega a `/reservar`; en
resultados vuelve a buscar sin recargar. Las dos recorridas.

⚠️ **Y la duración vive en UN sitio por un fallo que ese cambio destapó.** La
animación la pinta el CSS y los 600 ms estaban escritos a mano allí, así que al
bajar la constante el panel se habría **ocultado a mitad de la animación** —a los
400, con el fundido corriendo hasta los 600—. Hoy el TypeScript le pasa
`--fundido` al CSS. Es la clase de desajuste que no da ningún error: solo se ve
como un parpadeo.

⚠️ **Y solo se funde el paso ENCADENADO.** Abrir un calendario a mano sigue
siendo instantáneo y pulsar fuera lo cierra de golpe: lo que la animación
explica es que una cosa lleva a la otra, no que el panel aparezca.

### Al cerrar la sesión: todo desplegado, producción incluida

| | |
|---|---|
| ramas | **todo el código** en las dos; en `develop` queda solo el commit de documentación del cierre |
| hosting | los dos sitios, publicados por el CI en verde |
| reglas de Firestore | los dos proyectos, con `vehicleBlocks` |
| functions | **ocho** por nombre y en cuatro tandas, todas `Successful update operation` |
| producción | **35** functions y **ninguna** de la AEAT, medido con `--json` |
| tests | app **1.050** en 43 ficheros · functions **949** en 41 · web **137** en 11 |
| auditorías | i18n, css, espaciado y filas, las cuatro en verde |
| lint | **0 errores**, 293 avisos |

⚠️ **Comprobado en lo publicado y no en el fuente**: el CSS del backoffice de
producción contiene `--text-on-accent`, `--focus-ring` y `bloque-campos`, y el
chunk `buscador.*.js` que sirve `veltomobility.com` tiene **el mismo hash** que
la build local, con `picker-propio--todo`, `calendario:seleccionado` y
`readOnly` dentro.

⚠️ **Lo único sin desplegar, a propósito, es `storage.rules`** — difiere solo en
un comentario. Entra con el siguiente despliegue de reglas que haya por otro
motivo.

---

## Estado a 1 de diciembre de 2026 (tarde) — nueve decisiones suyas, y lo que salió al medirlas

| qué | su decisión | estado |
|---|---|---|
| **N-49** · apartar días de un coche | «comenzamos con el plan» + «alquilado fuera de Velto» | ✅ hecho |
| **M-71** · la ITV en la web | «no bloqueamos ni backoffice ni pública. avisar sí, con rojo» | ✅ hecho — es la **segunda** reversión de esa raya |
| **VeriFactu** | «aparcado hasta el año que viene, no me lo recuerdes más, y protege» | ✅ protegido en dos capas, medido |
| **mínimos de días** | «solo informativo… si quieres desactívalo del backoffice» | ✅ retirado — y la data manda, ver abajo |
| **N-42** · la pestaña del pago | «¿no se podría hacer esto automático?» | ✅ hecho |
| **M-56** · Informes | «no sé qué debo hacer, ¿qué sugieres?» | 📋 **no tocar todavía**, con su umbral |
| **M-70** · rastreadores de IA | «que hagan su función, nos interesa salir en los GPT» | ⚠️ le toca a él: Cloudflare los bloquea **de verdad** |
| **N-38** · cobro libre a una reserva | «se queda así» | ⛔ cerrado |
| **M-61** · documentos antiguos | «se quedan así, los nuevos con la nueva nomenclatura» | ⛔ cerrado, ya era el comportamiento |

⚠️ **Lo primero: el bloqueo de rastreadores de IA de Cloudflare NO es un
`robots.txt` que se contradice — devuelve 403.** M-70 concluyó que «manda el
`Allow`» razonando solo sobre el fichero, y es falso. Medido hoy contra
`veltomobility.com`: **GPTBot, ClaudeBot, CCBot y PerplexityBot reciben 403**;
`OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot`, Bingbot y Googlebot, 200.
Para su objetivo —salir en los GPT— la noticia es mixta: **ChatGPT y Claude ya
pueden leerle y citarle**, y **Perplexity no le ve en absoluto**. Nuestro
`robots.txt` ya dice `Allow` a todos, así que no hay nada que cambiar en el
repositorio: es un interruptor del panel de Cloudflare.

⚠️ **Y el primer cobro real en producción está medido, no solo contado.** Hoy a
las 10:05 de Madrid, un `POST` a `redsysNotificationWebhook` desde
`195.76.9.187` (`User-Agent: Java/1.8.0_441`, el servidor de Redsys) con
respuesta **200 en 2,74 s**.

### Lo que salió al medir, y no estaba en ninguna lista

- ⚠️ **La pantalla pública de pago podía DESHACER un cobro.**
  `getPaymentCheckout` escribe en el documento cada vez que se consulta, y entre
  ellas `status: 'pending'`. La carrera: se lee el pago, el webhook escribe
  `paid` un instante después, y la consulta lo devuelve a `pending` **con el
  dinero ya cobrado**. Hoy solo se escribe si el estado de verdad cambia, así
  que en el caso normal no hay escritura y la carrera desaparece. Importaba
  arreglarlo **antes** de que a alguien se le ocurriera reconsultar en bucle
  para que la pantalla se entere sola.
- ⚠️ **El anillo de foco no es solo flojo: está ANULADO.** `styles.scss` declara
  `input:focus-visible { outline: 2px solid … }` y cada formulario declara
  `.form-control:focus { outline: none }`, que pesa más. Lo único que marca el
  foco es el borde de 1 px, a **2,76:1** en tema claro.
- ⚠️ **El panel de visitas de Informes no seguía al filtro de fechas.** Todo el
  dinero se recalcula en memoria al mover el rango, pero las visitas son la
  única consulta acotada en Firestore y solo se pedían al cargar: la pantalla
  decía «junio» y enseñaba los visitantes de todo el año. Corregido con un
  `effect()` sobre el rango.
- ⚠️ **`payments.paidAt` tiene DOS tipos de Firestore dentro de producción ahora
  mismo**: 13 filas con un mapa y **una** con un `Timestamp` de verdad —la del
  primer cobro con tarjeta de esta mañana, que escribe el webhook con
  `serverTimestamp()`—. Un `where('paidAt','>=',…)` devolvería 1 de 14. Es la
  razón de fondo por la que M-56 no se puede arreglar como su título sugiere.
- ⚠️ **El Ford Custom anuncia «Alquiler mínimo · 3 días» y la web vende 2**, por
  200,95 €. Medido con la API pública.

### M-56 — la respuesta, con números

**No hay que hacer nada todavía, y no es por pereza: el arreglo que el título
sugiere —acotar las consultas por fecha— hoy no se puede escribir.** Las fechas
de reserva están guardadas como **mapa**, así que un `where` de rango devuelve
cero documentos sin error, y `paidAt` tiene los dos tipos mezclados. Arreglarlo
de verdad empieza por migrar esos campos sobre reservas vivas, contra una copia
y en dos despliegues — mucho riesgo para ahorrar 41 lecturas.

**Y el número dice que no urge.** Medido hoy en producción: **88 lecturas por
apertura** de Informes (19 cobros + 8 reservas + 5 coches + 1 de gastos + 7 de
mantenimiento + 1 comisión + 47 días de visitas). La cuota gratuita son 50.000
al día, o sea **568 aperturas diarias** antes de pagar un céntimo.

⚠️ **La ironía que cambia la conclusión:** las cinco colecciones «sin filtrar»
que denuncia M-56 son 41 de esas 88 lecturas. La consulta que **sí** está bien
acotada —`webAnalytics`— son **47**, más de la mitad, y crece 365 documentos al
año haga lo que haga la agencia. El título señala la mitad pequeña.

**El umbral: 1.000 reservas.** Lo que se romperá primero no es la factura sino
la descarga en el móvil —una reserva mide unos 4,5 KB porque lleva seis
snapshots dentro—. A 3,7 reservas al mes son unos 22 años; multiplicando por
diez el negocio, unos 2. **El disparador es el número de reservas, no una
fecha.**

⚠️ **Y entonces el arreglo NO será acotar por fecha**, por dos razones que no se
arreglan migrando nada: el gráfico de este año contra el pasado necesita dos
años naturales completos de cobros haga lo que haga el filtro, y el reparto a
los propietarios se deriva de **todas** las reservas cerradas. Lo que
corresponde es un **resumen mensual precalculado**. Su precio hay que decirlo
ahora: sería una **segunda fuente de verdad sobre qué cuenta como ingreso**, que
es justo lo que `analytics.util.ts` existe para evitar, y la app y las functions
no pueden compartir módulo. Ése es el motivo de fondo para no hacerlo hoy.

**Lo que sí se hizo hoy, y no es M-56:** el panel de visitas siguiendo al filtro
(era un fallo) y `vehicles` contado con `getCountFromServer()` en vez de
traerse los documentos para usar solo `.size`.

### Lo que queda, y le toca a él

- ⬜ **El Ford Custom no se puede alquilar un día.** Su primer tramo empieza en
  el **2**. Para concederlo hay que bajarlo a **1** en su ficha; no mueve ningún
  precio ya cotizado —la base de la curva es el `pricePerDay` de ese tramo— y
  abre el día 1 a **107,95 €** IVA incluido. Si ese importe no es el que quiere
  cobrar, lo que hay que mover es el `pricePerDay`, y **eso sí** cambia todos
  los precios de ese coche. Lo mismo con el Toyota Corolla de desarrollo, que
  empieza en el 3.
- ⬜ **El interruptor de Cloudflare**, si quiere que Perplexity y los
  rastreadores de entrenamiento entren. Hoy ChatGPT y Claude ya le leen por sus
  bots de búsqueda; **Perplexity no le ve en absoluto**.
- ✅ ~~**El blanco sobre el relleno de marca**~~ — vio las capturas esa misma
  noche y dijo «adelante con ello, cámbialos». Hecho y en producción.

---

## Estado a 1 de diciembre de 2026 — publicado en producción, y apartar días de un coche

**Todo lo del 30 de noviembre está ya en producción.** `master` pasó de
`fb0a17b` a `b7c773a` —seis commits— y el CI publicó los dos sitios, con su paso
de «el artefacto de la web es el del sitio real» en verde y la caché de
Cloudflare vaciada. Lo que faltaba era **solo frontend**; las functions estaban
en los dos entornos desde el día anterior.

Comprobado contra lo publicado y no contra el log del CI, por los dos caminos
que CLAUDE.md distingue —el `.web.app` es lo que hay publicado y el dominio
propio es eso más la caché de Cloudflare—:

| qué | `.web.app` | dominio propio |
|---|---|---|
| `archiveFailed` y `emailUnconfirmed` en `es.json` | sí | sí |
| `--accent-strong` y `--muted-on` en la hoja | — | sí |
| la frase nueva de la ficha, en el script de Astro | sí | sí |

⚠️ **Y el script de la ficha sale con el MISMO hash que la build local**
(`FichaCoche…BQX8Sivn.js`), que es la comprobación que de verdad cierra el
asunto: el nombre lleva la huella del contenido, así que coincidir no es un
parecido, es el mismo fichero. Dentro están **las dos** ramas —la nueva y la de
«esas fechas acaban de ocuparse»—, como debe ser: aquélla sigue siendo cierta
cuando los días están ocupados de verdad.

### ⚠️ Y se cometió la regla del ORDEN, en su dirección mala

Las dos claves que devuelven las functions nuevas —`contracts.errors.archiveFailed`
y `emailUnconfirmed`— se desplegaron **el 30 de noviembre**, y el bundle que las
traduce **hoy**. O sea que durante un día un fallo al archivar un contrato en
producción se le habría pintado al operador en crudo. Es justo el caso que la
regla describe: *«una function que cambia la FORMA de su respuesta va DESPUÉS
del frontend que la lee»*.

No llegó a dispararse —no hubo ninguna sustitución de contrato ni ningún envío
fallido en ese día— así que el coste fue cero. Lo que queda es la lección, que
no es nueva pero sí es la primera vez que se cae en ella por este lado: **la
regla se mira al desplegar las functions, no al hacer el merge.** Para entonces
ya es tarde; lo único que queda es acortar la ventana.

### ⬜ N-49 · Apartar días de un coche sin paralizarlo entero

Lo pidió Dorel el 1 de diciembre de 2026: *«si tengo no disponible un coche
durante 3 días a futuro, por un mantenimiento o algo, no sé cómo marcar aquellos
días sin paralizar por el estado de mantenimiento todo el alquiler de este
coche»*. Y propuso la pantalla, que es la buena: **el calendario de la ficha del
coche, se marcan los días y un botón los aparta.**

**Hoy no hay forma de decirlo**, y las tres salidas que uno intenta son las tres
malas. Medido en el código, no supuesto:

| intento | qué hace de verdad |
|---|---|
| una **reserva ficticia** | necesita un **cliente** ficticio (`createReservationWithClient()` no admite otra cosa), que entra en la lista de clientes y en cada `clientSnapshot`; y después el resumen de las 9:00 anuncia una entrega y una devolución que nadie va a hacer, y el aviso de las 10:00 **redacta un WhatsApp de prórroga** para ese cliente que no existe |
| `status: 'maintenance'` | en el backoffice **no bloquea**: se ofrece con un aviso, así que no aparta ningún día. Y en la web **quita el coche entero del escaparate** —`PUBLIC_UNAVAILABLE_STATUSES` lo incluye a propósito—, o sea que desaparecen su ficha y su posicionamiento, con los tres días y con los trescientos |
| `status: 'out_of_service'` | bloquea en **todas** las fechas, que es exactamente lo que él dice que no quiere |

⚠️ **Y el estado no sobrevive a un alquiler.** El parte de entrega lo pone en
`rented` y `statusAfterReturn()` devuelve `available`: una marca puesta a mano
hoy se pierde en la siguiente entrega. El estado es un hecho de **hoy** y esto
es una intención a **futuro** — la misma distinción que ya costó el fallo del 21
de septiembre de 2026.

#### Lo que propongo

Una colección propia, **`vehicleBlocks`**, con la regla en un util puro y la
pantalla dentro del calendario que ya existe:

```ts
type VehicleBlockReason = 'maintenance' | 'repair' | 'own_use' | 'other';

interface VehicleBlock {
  id?: string;
  vehicleId: string;
  /** Primer día apartado, a medianoche local. */
  from: any;
  /** Último día apartado, **INCLUSIVO**. */
  to: any;
  reason: VehicleBlockReason;
  notes?: string;
  createdAt?: any;
  createdBy?: string;
}
```

Las decisiones, que es lo que hay que acertar antes de escribir una línea:

1. ⚠️ **El fin es INCLUSIVO y va escrito en el campo.** `widenToFullDays()` usa
   el fin **exclusivo**, y esa diferencia ya costó un día de alquiler **dos
   veces** —el asistente abriendo cuatro días donde se pidieron tres, y el correo
   de la pre-reserva anunciando la devolución un día tarde hasta el 30 de
   noviembre—. Se elige inclusivo porque es lo que el operador marca en el
   calendario y lo que ya usa `occupiedDays()`; la conversión a la ventana
   pública (`{inicio, fin}` con fin exclusivo) se escribe **una vez**, dentro del
   util.
2. ⚠️ **No es una reserva y no es el estado**, por lo de arriba. Y **no es un
   `vehicleMaintenance`** aunque sea lo más parecido: `nextDueDate` significa
   «hay que hacerlo antes de», no «el coche está fuera ese día». Dos significados
   en el mismo campo es el problema que ya se evitó con `vatExempt` —*dos datos
   para el mismo hecho son dos datos que pueden discrepar*—, y además no todo
   bloqueo es taller: «o algo», dijo él. Ese formulario pide coste, proveedor,
   factura y kilómetros; esto pide dos fechas y un motivo.
3. ⚠️ **La regla vive en UN util puro con tests** (`vehicle-block.util.ts`), y
   **son cuatro los consumidores** que tienen que preguntarle:
   `checkVehicleAvailability()` —el que de verdad guarda—, `searchAvailability()`
   —el buscador del asistente—, `occupiedDays()` en
   `availability-calendar.util.ts` —el calendario del backoffice— y
   `ventanasOcupadas()` en `functions/src/public/api.ts`, que cubre de una vez
   los tres caminos de la web. Enseñárselo a tres de los cuatro es exactamente
   cómo la ITV acabó bloqueando en el backoffice y no en la web (ver M-71).
   El util queda **duplicado** en `functions/`, como el IVA y la curva, con los
   dos tests afirmando los mismos casos. La web **no** necesita copia: su
   calendario pinta el `Set` de días que le da la API.
4. ⚠️ **El motivo NO sale a internet.** La API pública devuelve **días**, nunca
   el motivo: por qué un coche está apartado es asunto de la agencia, y es la
   misma regla de lista blanca de `public/mapper.ts`.
5. ⚠️ **Un bloqueo no se pone encima de una reserva que bloquea**: se rechaza
   nombrando la reserva. Un coche simultáneamente apartado y alquilado hace que
   el calendario diga dos cosas, y lo honesto es cancelar la reserva.
6. ⚠️ **Y una reserva sobre un bloqueo se rechaza con su motivo al lado, SIN
   excepción de workflow.** No por lo que pasa con la ITV —ahí es que el coche no
   puede circular— sino por lo contrario: un bloqueo es **una nota suya**, y lo
   que corresponde es borrarlo de un clic, no saltárselo con un motivo firmado
   con nombre y fecha. Un atajo aquí convertiría la excepción en el camino
   normal.
7. ⚠️ **No se comprueba en la ENTREGA.** La reserva se creó antes del bloqueo y a
   esas alturas el coche está delante del cliente: pararlo ahí no arregla nada y
   lo que hay es un bloqueo mal puesto, que se ve en el calendario.
8. ⚠️ **Sin «Marcar alquilado»**, que es lo único de su propuesta que no
   recomiendo. Un alquiler sin reserva no tiene contrato, ni precio, ni cliente,
   ni filas de cobro: es dinero fuera de los libros y un coche que vuelve sin que
   nada lo registre. Si se alquila, es una reserva — y para «se lo lleva sin
   pagar» ya está la entrega a crédito, que es una decisión por alquiler y queda
   anotada. Lo que un bloqueo cubre con verdad es **«no está para alquilar»**.
9. **La pantalla**: el calendario de la ficha (el que se añadió para «Crear
   reserva»), `pickDay()` ya devuelve el rango. Un botón «Apartar estos días» con
   su motivo, y debajo la lista de bloqueos con su aspa. ⚠️ **Los días apartados
   se pintan DISTINTOS de los ocupados por reserva, con leyenda**: pintados
   igual, no hay forma de saber cuál se puede deshacer.
10. **Aditivo**: un coche sin bloqueos se comporta exactamente como hoy. Reglas
    como `vehicleMaintenance` —lee y escribe cualquier autorizado, borra solo el
    administrador— salvo que Dorel diga otra cosa.

Lo que **no** entra en la primera vuelta: enseñar los bloqueos en Eventos
(derivados, no guardados) y un bloqueo que se repita.

### ⬜ M-71 · La web pública no comprueba la ITV ni el seguro

Salió midiendo lo de arriba, y es una discrepancia entre las dos
disponibilidades que no estaba escrita en ninguna parte:

| | ITV caducada el 10 de febrero | un `critical` con fecha el 10 de febrero |
|---|---|---|
| backoffice | **bloquea** cualquier alquiler que devuelva después del 10 | se ofrece, con aviso |
| web pública | aparta **solo el día 10**; del 11 en adelante ofrece el coche | aparta el día 10 |

En el backoffice manda `blockingMaintenance()`, que compara el vencimiento
contra la **fecha de devolución** y bloquea `itv` e `insurance`. En la web manda
`ventanaDeMantenimiento()`, que aparta **un día** —el de `nextDueDate`— de
cualquier mantenimiento `high` o `critical`, y no sabe nada de la ITV. Las dos
direcciones fallan: un coche sin ITV se anuncia disponible, y un cambio de
aceite urgente aparta un día en el que el coche se puede alquilar
perfectamente.

⚠️ **Lo que lo limita es que la web promete una CATEGORÍA y no una matrícula**
—es la decisión que sostiene `puedePagarSenal()`, que a propósito no mira la
disponibilidad—, así que un visitante que deje su pre-reserva de un coche sin
ITV recibe otro coche y no una negativa. O sea que no se incumple ninguna
promesa; lo que se contradice es su propia regla —*«que yo no pueda alquilar el
coche pasada esta fecha hasta no hacer la ITV»*— justo del lado donde no hay
nadie que lo cace.

Se arregla en el mismo sitio que N-49 —`ventanasOcupadas()`— y conviene hacerlo
en la misma pasada: el día que esa función aprenda a preguntar «qué deja este
coche sin alquilar», la respuesta tiene que incluir los papeles.

---

## Estado a 30 de noviembre de 2026 (noche) — cuatro encargos más de la lista

| qué | su decisión | estado |
|---|---|---|
| **el correo de contacto que se tragaba el mensaje** | «para el correo fallido con un Telegram me vale» | ✅ hecho, y sale **siempre** |
| **M-57** · `minimumRentalDays` | «solo informativo sin bloqueo» | ✅ hecho — y destapó una frase falsa en la web |
| **N-41** · DMARC | «indícame qué hacer y lo hago» | 📋 medido y escrito: le toca a él |
| **M-52 y M-58** · contraste, «mira el hover también» | a mi criterio | ✅ hecho y medido en los cuatro temas |

⚠️ **El aviso de contacto sale SIEMPRE y no solo cuando el correo falla**, que
era la decisión fácil. Un aviso que solo se dispara en un fallo es un aviso que
nadie ha visto funcionar —no hay forma de provocar un fallo de Resend a demanda—
y además así se arregla el otro agujero: una consulta que entra de madrugada no
sonaba, saliera el correo o no. Y `enviarCorreo()` tuvo que **devolver** qué
pasó: la falta de clave salía por un `return`, así que «no saltó el `catch`»
nunca significó «el correo salió».

⚠️ **M-57 tenía la premisa a medias y eso era lo importante.** «Nadie rechaza una
reserva más corta» es falso cuando la tabla de tramos **empieza en el mínimo**:
ahí no hay tarifa y las cuatro capas lo paran. Y la ficha pública, con una sola
rama para «no vino el coche», le decía al cliente que **«esas fechas acaban de
ocuparse»** — falso, contradicho por la tabla de datos de la misma página, y
mandándole a probar rangos cortos que iban a fallar igual. Era el único perjuicio
real de todo el asunto y entró en la misma pasada.

⚠️ **Y del contraste salió un fallo VIVO que no estaba en la lista**: el día
seleccionado del calendario **se borraba al pasar el ratón** —blanco sobre
#F2F2F2, **1,12:1** en tema claro—, porque el hover sustituía el relleno en vez
de superponerse y ganaba por especificidad. La prueba de que era un despiste
está noventa líneas más abajo en el mismo fichero, donde la lista de horas lo
hace bien y lo explica.

### Lo que queda de estos cuatro

- ⬜ **El blanco sobre el relleno de marca: 3,10:1 en 42 sitios de texto
  pequeño** —el botón primario, la entrada activa del menú, el avatar—. Es el
  mismo par de M-58 contado al revés, y ahí no hay arreglo sin mover la
  identidad: o se oscurece el turquesa de los rellenos, o el texto deja de ser
  blanco. **Decide Dorel.** El nombre ya está reservado: `--text-on-accent`, que
  hoy se usa con respaldo y sin estar declarada.
- ⬜ **El mensaje del asistente cuando un coche tiene mínimo.** Dice «Este
  vehículo no tiene tarifa para esa duración. Revisa los tramos de precio en su
  ficha», o sea manda al operador a arreglar unas tarifas que están bien. Pide
  una clave nueva y **no puede llevar el número**, porque `conflictMessage` se
  pinta con `| translate` sin parámetros.
- ⬜ **La chapa «Fallido» en forest y ocean**, a 4,10 y 4,24. Es el rojo de error
  sobre su tinte, y queda a 0,3 del umbral; pedía un valor por tema y lo dejé
  fuera para no abrir una cuarta familia de color en la misma pasada.
- ⬜ **El anillo de foco** sigue en el turquesa de marca, 2,46–3,10 contra el 3:1
  que pide. Afecta a *todo* lo enfocable y merece su propia vuelta.
- ⚠️ **Y no comprobé la fila «Alquiler mínimo» de la ficha pública**: al medir, la
  tabla de datos solo me enseñó cuatro filas de las diez que debería. Puede ser
  mi selector; no lo perseguí.

## Estado a 30 de noviembre de 2026 (tarde) — la lista, y lo que Dorel decidió de ella

Pidió la lista de lo que quedaba y decidió sobre ella en el mismo mensaje. Lo que
dijo, y lo que se hizo con cada cosa:

| qué | su decisión | estado |
|---|---|---|
| **M-65** · el PDF del contrato sustituido se pisa | hacerlo | ✅ hecho y recorrido en desarrollo |
| **el `fetch` a Resend sin plazo** | hacerlo | ✅ los cinco envíos |
| **M-62** · los presupuestos no caducan | «hay que borrarlos después de un cierto tiempo» | ✅ a los 90 días |
| **N-39** · enlaces firmados de corta vida | «si para los futuros enlaces no hay riesgo de apertura de enlaces, lo dejamos como está» | ✅ cerrado, **medido antes** |
| **N-44** · el webhook de cobro no manda correo | «dejamos solo Telegram, sin correo» | ⛔ no se hace |
| **el aviso de una devolución a tarjeta** | «no es necesario que avise» | ⛔ no se hace |
| **VeriFactu** · la revisión de diciembre | «no hacemos VeriFactu» | ⛔ aparcado — ver abajo |

⚠️ **Y M-65 eran TRES ficheros, no uno.** La entrada de esta lista solo nombraba
el PDF firmado; se pisan también el original —en la **propia** llamada de
sustitución— y la **firma manuscrita** del cliente. Peor: la copia tenía que ir
doscientas líneas por encima del bloque de archivado, porque el `file.save()` del
PDF nuevo escribe sobre la ruta fija mucho antes. Un arreglo escrito «donde toca»
habría copiado el fichero nuevo y nadie se habría enterado.

⚠️ **Esta entrada también describía mal la consecuencia.** Decía que el botón del
archivado «bajaría el PDF nuevo», y no: al pisarse el objeto cambia su token, así
que la URL archivada deja de validar y la descarga **falla** con el respaldo de
abrir en otra pestaña. Es menos grave de lo que ponía y más difícil de
diagnosticar.

⚠️ **N-39 se cerró con una medición, no con una impresión**, que es lo que su
condición pedía: hay **seis** functions sin autenticación en todo el repositorio
y **solo una** devuelve una URL privada —el contrato de quien va a firmarlo—. No
hay fuga de un documento ajeno ni acceso a carpeta. Lo que sí salió, y se
arregló, es que ese `pdfUrl` se entregaba **sin mirar el estado del enlace**: uno
`used`, `expired` o `cancelled` seguía sirviendo una URL viva, o sea que cancelar
un enlace no retiraba lo que daba. Y el comentario de `storage.rules` que
afirmaba que «la pantalla de firma no toca Storage» era falso y llevaba a dar la
vía por cerrada.

⚠️ **De VeriFactu queda dicho el dato, no la decisión:** la fecha del BOE sigue
siendo el **1 de enero de 2027** para sociedades (RD-ley 15/2025) y el
aplazamiento a 2028 está anunciado y **no publicado**. Producción emite facturas
desde el 17 de septiembre y la cola de `verifactuSubmissions` crece sola, sin
mirar la bandera. Es su decisión y está tomada; lo que la cambiaría es un real
decreto publicado. Ver [verifactu-alta.md](verifactu-alta.md) § 0 bis.

### Y tres cosas que salieron al hacerlo

- ⚠️ **El versionado está encendido en los dos buckets y no hay ninguna regla de
  ciclo de vida.** Eso cambia el diseño de M-62: borrar el objeto vivo **no borra
  nada**, lo pasa a versión no actual. Por eso el barrido borra por generación.
  Medido, no leído — y corrige de paso a esta lista, que decía «tres carpetas en
  `quotes/`» cuando producción tiene **7** y desarrollo 39.
- ⚠️ **El 404 de `documentLink` eran tres palabras en Times New Roman**, servidas
  como HTML dentro de WhatsApp, iguales para «tu documento se retiró» y «te has
  equivocado al teclear». Al borrar presupuestos ése pasa a ser el final normal de
  todos sus enlaces, así que entraba en la misma pasada.
- ⚠️ **`contractInfo.emailedAt` de la reserva sobrevivía a una sustitución**, así
  que el sobre decía que el contrato ya se le había mandado al cliente teniendo
  delante uno nuevo y sin firmar. Cuarto caso del mismo patrón: `set(merge: true)`
  funde los mapas anidados.

### Lo que encontró la revisión del diff, y ninguno lo cazaba un test

Nueve hallazgos confirmados sobre un cambio que ya tenía el typecheck limpio, 919
tests en verde y **cinco comprobaciones en vivo contra desarrollo**. Los dos
primeros son de los que no se ven mirando:

1. ⚠️ **El `catch` del plazo le decía «puede haber salido» a un fallo de
   conexión.** Un fallo de DNS o de red rechaza con `TypeError: fetch failed`
   **sin mandar un byte**, y recibía el mismo mensaje que un plazo agotado. O sea
   que el arreglo de hoy producía el consejo contrario al correcto: llamar al
   cliente por un correo que no existe y **no volver a pulsar**. Se distinguen
   por el nombre del error.
2. ⚠️ **La página de «caducado» hablaba de PRESUPUESTOS y se servía para los
   cuatro tipos.** El enlace `/d/…` sirve presupuesto, justificante, recibo e
   informe de inspección, y el barrido solo toca `quotes/`: un recibo con un
   carácter de menos en el id le decía al cliente que «los presupuestos se
   guardan un tiempo limitado y este ya se ha retirado». El tipo estaba resuelto
   tres líneas antes y no se usaba.
3. **Un borrado que falle con algo distinto de un 404 abortaba el barrido** y
   dejaba sin borrar todo lo que viniera detrás — para siempre, porque el listado
   llega en orden y mañana tropezaría igual.
4. **El suelo del plazo se calculaba con el ajuste de HOY**, así que bajar
   `quoteValidityDays` podía borrar un PDF cuyo «Válido hasta» impreso sigue en el
   futuro: el único caso en que el barrido se llevaba un papel vigente. Hoy la
   fecha viaja en los metadatos del objeto.
5. **Sobrevivían tres campos más de `contractInfo`** a una sustitución
   —`signedAt`, `signedPdfUrl` y `signingUrl`—, con el mismo razonamiento que
   justificó borrar `emailedAt`. Hoy no los lee nadie; se cierran igual.
6. **Si el flujo del PDF falla, el error se le entregaba al cliente COMO si fuera
   el PDF**: las cabeceras están puestas antes de abrir el flujo, así que el visor
   no enseña ningún mensaje — dice que el PDF está dañado. Preexistente, y el
   barrido **abre esa ventana de verdad** (el objeto puede desaparecer entre
   mirar los metadatos y leerlo).
7. **El comentario de `firebaseDownloadUrl` afirmaba ser «el único sitio»** y
   quedan cuatro copias a mano. Corregido el comentario, no el código: migrarlas
   obliga a redesplegar `signContract` y los seis generadores de PDF.

⚠️ **Y uno queda abierto porque es preexistente y es una decisión, no un
arreglo:** un **correo de contacto que falle destruye el mensaje**. El `catch`
solo registra una línea, la web contesta «enviado» con su referencia, nada marca
el documento, no hay segundo canal —ese formulario no manda Telegram— y el
barrido lo borra a las 24 horas. El plazo nuevo de 12 s le añade un disparador
rutinario a lo que antes solo producía un 403 de Resend. Lo que hay que decidir
es qué se escribe cuando el aviso falla: marcarlo y no barrerlo, o reintentarlo.

### Lo que NO se hizo, y conviene que esté dicho

- **El `fetch` de `redsys-refund.ts` sigue sin plazo**, a propósito: ahí un corte
  no es un aviso perdido sino la duda de si el banco aceptó la devolución.
- **`sendSignedContractEmail` escribe los dos `emailedAt` DESPUÉS del envío**, así
  que un corte deja el correo posiblemente entregado y sin constancia. El plazo no
  lo arregla —abortar no deshace nada— y por eso el mensaje dice «no se pudo
  **confirmar**». Arreglarlo de verdad es decidir qué se escribe cuando no se sabe.
- **`generateContractPdf` acuña un token NUEVO en cada regeneración** en vez de
  reutilizarlo como hace `uploadPdf()`, así que cualquier `pdfUrl` del contrato sin
  firmar que ya se haya compartido muere en cada regeneración. Contradice la regla
  escrita en ese mismo helper. Encontrado al mirar, no tocado.
- **`quoteUrl` de una solicitud de la web no está declarado en el modelo**, así que
  el backoffice no puede leerlo — y el comentario que dice «así el operador puede
  reenviar el mismo papel que recibió el cliente» describe algo que hoy no se puede
  hacer. Quinto caso del patrón de `contractInfo.emailedAt`.

## Estado a 30 de noviembre de 2026 — los tres avisos que faltaban

Dorel preguntó tres cosas: si le llega un Telegram cuando entra una pre-reserva,
cuando un cliente firma un contrato y cuando entra un pago por el TPV. Medido
antes de tocar nada: **correo pero no Telegram** la primera, **nada en absoluto**
la segunda, y la tercera **sí, pero solo si el banco aprueba** — que es por lo
que no había visto ninguno en producción: el único paso real por la pasarela fue
la denegación a propósito del 9 de noviembre.

Cerrada **N-48**: los tres avisos que faltaban, más uno que no se había pedido y
era el más caro de no tener.

- **Pre-reserva nueva** → `createBookingRequest`. El correo ya salía; faltaba el
  pitido, y detrás de una pre-reserva hay una persona esperando una llamada con
  un precio que caduca.
- **Contrato firmado** → `signContract`. No avisaba **nada**: ni correo, ni
  Telegram, ni un trigger. Lo único que quedaba era una línea de log, y el correo
  con el contrato firmado lo manda una persona pulsando un botón.
- **Cobro aprobado SIN FILA a la que aplicarlo** → el mismo webhook. Éste no
  estaba en la lista de Dorel y es el único camino del sistema por el que puede
  haber **un cargo real en una tarjeta sin nada en la aplicación que lo cuente**:
  se guardaba en `redsysOrphanNotifications` y no sonaba nada. Es la forma exacta
  del cobro que se perdió el 4 de septiembre de 2026 (F-32).

Cerrada **N-43**: el aviso de cobro ya lleva el salto a la ficha. Se cerró por
coherencia, no por capricho — con dos avisos nuevos llevando enlace, dejar el
tercero sin él es justo la divergencia entre piezas hermanas que esta casa evita.

⚠️ **Y salieron DOS fallos de fecha en el correo de la pre-reserva, ninguno de
los dos pedido.** El correo a la agencia anunciaba la devolución **un día tarde**
—en el cuerpo y en el asunto— porque usaba `returnDate`, que es el fin
**exclusivo** de la ventana de `widenToFullDays()`; y la hora del precio
garantizado **una hora antes**, por imprimirla con `getHours()`, que en una Cloud
Function es UTC. El primero es el mismo fallo que ya le costó un día al asistente
el 3 de octubre, arreglado allí y no aquí. Ese renderizador **no tenía ni un
test**; ahora tiene ocho, cada uno con su control.

⚠️ **Lo que NO se hizo, y es una decisión:** el aviso de la firma **no dice lo
que falta por cobrar**. Después de firmar queda siempre el resto del alquiler, así
que la línea saldría en casi todos los avisos; y `pendienteDeCobro()` excluye la
**fianza** a propósito, mientras lo que impide entregar son las dos cosas. Un
«Pendiente de cobro: 250 €» que no cuenta la fianza se lee como «cobro eso y
entrego». Hay un test que fija la decisión.

Sigue abierta **N-44** (el webhook de cobro no manda correo), que es la otra
mitad: Telegram es el pitido, el correo es el registro que se puede buscar dentro
de seis meses.

## Estado a 27 de noviembre de 2026 — el aviso por la mañana y la entrega a crédito

Cerrada **M-71**: `sendReturnReminders` sale a las **10:00** de Madrid y no a las
17:00. Lo pidió Dorel ese día —*«así puedo actuar con antelación»*— y el **día no
cambia**: sigue siendo el anterior a la devolución. Lo que se gana es una jornada
hábil entera para que el cliente conteste y se formalice la prórroga.

⚠️ **Y salió una lección que no se pedía: el saludo dependía del `cron` sin
decirlo en ninguna parte.** El texto del cliente empezaba por «Buenas tardes»
escrito a mano, de cuando el aviso salía a las cinco. Cambiada la hora y sin leer
esa línea, el WhatsApp habría llegado a las diez de la mañana dándole las buenas
tardes — una frase de cliente que se quedó falsa por tocar una cadena de
programación. Ahora lo deriva `saludoDe()` de la hora de Madrid en que se
**compone** el mensaje, con sus tests.

> La lección general: **al cambiar una hora programada, buscar qué frases la
> daban por supuesta.** No las encuentra el compilador ni las encuentran los
> tests que había — el de arriba afirmaba «Buenas tardes» y habría seguido
> pasando.

⚠️ **La hora vive en Cloud Scheduler, así que el cambio pide DESPLIEGUE.** Editar
el `schedule` y no desplegar deja el aviso saliendo a la hora vieja en los dos
proyectos, sin nada en el repositorio que lo delate.

Cerradas también **M-72** y **M-73**, las dos del mismo día y de la misma
conversación: Dorel preguntó cómo entregar sin pago a los clientes de la agencia,
que pagan al terminar.

✅ **M-72 · El aviso dice lo que falta cobrar.** En la **cabecera** —«💰 Pendiente
de cobro: 149,65 €»—, nunca en el texto que se copia al cliente, y solo si hay
deuda. Revierte una decisión escrita (no decirlo, para no mezclar un aviso
comercial con uno de cobro) porque con entregas a crédito el dato deja de ser un
extra. ⚠️ **Y la prueba en desarrollo enseñó por qué la fuente importa:** la
reserva tenía `paymentSummary.totalPending: 0` mientras debía 149,65 €. Esa copia
se queda vieja **respondiendo `0` en vez de fallar**.

✅ **M-73 · Motivos habituales al saltarse un paso.** Entregar sin cobrar **ya se
podía** —«Saltar este paso» con motivo obligatorio—, así que no hacía falta
mecanismo nuevo. Lo que fallaba es que el motivo era texto libre desde cero, y el
mismo acuerdo quedaba escrito distinto cada vez. Ahora el diálogo ofrece el
motivo que corresponde a **lo que bloquea** el paso, hay que pulsarlo y queda
editable.

⚠️ **Lo que NO se hizo, y es la decisión que más vale escribir:** una marca de
«cliente a crédito» en la ficha que deje pasar el guard sola. Convertiría la
excepción en el camino normal y borraría la decisión por alquiler —con su motivo,
su autor y su fecha—, que es lo único que permite saber después cuántos coches
salieron sin cobrar. Mismo razonamiento que `canCreateReservationForClient()`.

⚠️ **Y dos fallos de CSS que solo aparecieron midiendo en el navegador**, los dos
en código recién escrito y los dos invisibles leyendo el SCSS:
`var(--primary-color)` **no existe** en este proyecto —el hover se resolvía a
negro puro, ilegible en los temas oscuros—, y `.dark &` dentro de un componente
compila a `.dark[_ngcontent-xxx] …`, o sea una regla que **no puede casar nunca**
porque exige el atributo de encapsulación en el `<html>`. Lo correcto es
`:host-context(.dark)`. ⚠️ `login.component.scss` tiene el mismo `.dark &`.

---

## Estado a 9 de noviembre de 2026 — el TPV propio, la señal encendida y el sobre del correo

**Todo lo de este día está en producción**, functions y frontend: `master` en
`0c37f1a`, producción con **35** functions y sin ninguna de la AEAT. El relato
entero, en [traspaso-sesion.md](traspaso-sesion.md) § 2 sexvicies.

Tres cosas cerradas y una abierta.

✅ **El TPV de producción pasó al comercio propio de VELTO** (`370770240`,
terminal `001`), y con él se retiró el `361040215` prestado que llevaba
cobrando desde el 31 de agosto. **Y el pago de la señal desde la web quedó
ENCENDIDO en producción**, a petición de Dorel: desde hoy un visitante
cualquiera puede cerrar su pre-reserva pagando, sin operador de por medio. El
relato y las seis operaciones de prueba, en [tpv-bbva.md](tpv-bbva.md) § 3 bis.

⚠️ **Lo único que falta ahí es el primer cobro real, y es de Dorel.** El resto
de la cadena quedó acreditado el mismo día **con una tarjeta denegada a
propósito**, que es la lección que conviene llevarse: una denegación recorre el
formulario firmado, la pasarela real, la URL de notificación en `live`, la
firma en los dos sentidos y la rama de «no aprobado», y **no cuesta nada**. Lo
que solo prueba un cargo de verdad es la captura, el aviso de cobro y la
devolución. **La próxima integración empieza por la denegación, no la deja para
el final.**

✅ **N-47 · El sobre que dice que ese correo al cliente ya salió.** Lo pidió
Dorel —«en todos los sitios donde se ha enviado un correo automático o manual
me gustaría poder ver este simbolito para no duplicar envíos»— y empezó siendo
una pregunta: *¿le llega automáticamente el contrato firmado?* **No.**
`signContract` sella el PDF y no envía nada; el envío es un botón.

Al cliente le escriben exactamente dos correos y solo uno dejaba rastro:

| correo | cuándo | se veía antes |
|---|---|---|
| contrato firmado | a mano, botón | solo en la ficha del **contrato** |
| confirmación de pre-reserva | automático | **en ningún sitio** — no se guardaba |

⚠️ **El hueco de verdad estaba en la ficha de la RESERVA**, que tiene el mismo
botón de enviar y no decía nada: desde ahí se podía mandar el contrato dos
veces sin enterarse. Y la causa de fondo es la de siempre —
`contractInfo.emailedAt` lo escribía la function desde el **29 de agosto** y el
modelo no lo declaraba, así que el dato estaba en Firestore sin poder leerse.
**Tercer caso igual en estos dos modelos.** Al añadir un campo en una function,
añádelo al modelo en la misma pasada.

Lo decide [`email-sent.util.ts`](../src/app/shared/utils/email-sent.util.ts), y
sus tres decisiones están en CLAUDE.md § «Al cliente le escriben DOS correos».
La que más importa: **no usa `toDate()`**, que ante un valor ilegible cae a HOY
— diría «enviado hoy» de un correo cuya fecha nadie puede leer.

⚠️ **Y lo primero que enseñó al llegar a producción:** de **6** contratos
firmados, solo **2** tienen el correo enviado. Lo que la aplicación afirma es
que el **botón** no se usó en los otros cuatro; si salieron por WhatsApp, eso no
consta en ninguna parte.

⚠️ **El correo del contrato se queda a mano por decisión de Dorel**, ese mismo
día: *«lo envía una persona»*. No es una automatización pendiente — que nadie lo
lea como un hueco y lo «mejore».

✅ **F-37 · El HTML del backoffice se servía con `max-age=3600`, así que una
pestaña podía correr el bundle ANTERIOR durante una hora** — y una ruta sí y
otra no, en la misma sesión, porque la caché va por URL. Salió verificando el
sobre: la ficha de un contrato lo enseñaba y la lista no, con el elemento
ausente del DOM. No era el componente: la página corría `main-ZA5WZFRI.js`
mientras el servidor ya entregaba `main-C57FIF5W.js`.

⚠️ **Y ya había mordido antes, en esta misma lista.** La nota de F-35 dice «era
el chunk lazy viejo en la caché del navegador» y concluye *«fuerza la recarga
antes de concluir que no ha llegado»*: un apaño para la persona, no un arreglo
de la causa. Ahora el HTML revalida.

⚠️ **El `3600` no estaba escrito en ninguna parte: es el DEFECTO de Firebase
Hosting.** Por eso no se encontraba buscándolo en el repositorio, y por eso el
arreglo hay que **escribirlo**. Hoy el bloque `backoffice` declara `no-cache` en
`/index.html` y en `**/!(*.*)` —las rutas de la SPA—, y el glob excluye lo que
tiene extensión a propósito: las cabeceras se evalúan contra la **URL pedida**,
no contra el fichero que sirve el rewrite, así que un `**` se habría llevado por
delante la caché de los bundles. Medido en producción: `no-cache` en las cuatro
rutas de HTML, `/assets/i18n/es.json` como estaba y el bundle sin tocar.

⚠️ **El precio está medido y no es un `304`.** Firebase **no responde `304`** a
un `If-None-Match` con el etag exacto: devuelve `200` con el cuerpo. Son
**10,7 KB** por carga de pantalla. Los megas siguen cacheados por huella.

⚠️ **No toca el SEO, y la pregunta de Dorel era legítima.** Son dos `target`
separados en `firebase.json` con sus `headers` dentro: los dos backoffices van
con `noindex, nofollow` —fuera del índice— y la web pública ya declaraba
`public, max-age=300` por su cuenta. **Su bloque no se ha tocado**, y se
comprobó después del despliegue: portada, flota y condiciones siguen en 300, el
`robots.txt` anuncia el sitemap y ninguna de esas páginas lleva `meta robots`.

### 🚧 M-70 · El `robots.txt` de la web sirve dos bloques que se contradicen

Visto de paso el 9 de noviembre de 2026, **sin urgencia y sin tocar nada**:
Cloudflare inyecta su bloque gestionado **por delante** del nuestro con
`Disallow: /` para `GPTBot`, `ClaudeBot`, `Google-Extended` y
`Applebot-Extended`, y el nuestro, detrás, les dice `Allow: /`.

Como los grupos se **fusionan** por user-agent y entre reglas igual de
específicas gana la **menos restrictiva**, manda el `Allow`: **el bloqueo de
rastreadores de IA que está puesto en el panel de Cloudflare no surte efecto**
para los que nombramos. Es el mismo mecanismo que ya destapó que el backoffice
de producción era indexable (§ 2 vicies del traspaso), y la misma lección: **lo
que hay en `public/` no es lo que se entrega.**

**Para Google no cambia nada** —`User-agent: *` sale `Allow: /` por los dos
lados y el sitemap se anuncia—, así que el posicionamiento está bien. Lo que hay
es una decisión tomada en dos sitios que se contradicen. Si se quiere que los de
IA queden fuera de verdad, se resuelve **en el repositorio**, no en Cloudflare.
Queda a criterio de Dorel: puede que quiera justo lo contrario —aparecer en las
respuestas de los asistentes es tráfico—, y por eso no se ha cambiado.

---

## Estado a 7 de noviembre de 2026 — el WhatsApp de la prórroga

Cerrada **N-46** (nueva): el aviso de Telegram de las **17:00** con el mensaje
para el cliente ya redactado, por cada alquiler que termina mañana. Desplegado en
los dos entornos; el relato, en [traspaso-sesion.md](traspaso-sesion.md)
§ 2 quinvicies y las decisiones en CLAUDE.md.

⚠️ **Y de paso cerró un fallo que nadie había pedido arreglar porque nadie lo
había visto: el resumen diario de las 9:00 llevaba desde el 10 de septiembre
saliendo sin una sola entrega ni devolución.** Las consultas de rango sobre
`pickupDateTime`/`returnDateTime` no devuelven nada —esas fechas están guardadas
como **mapa**, no como `Timestamp`— y el filtro de estados preguntaba además por
`status`, que no existe en el documento. Las dos cosas fallan **en silencio**: el
correo llegaba cada mañana con esas dos secciones vacías.

> La lección, que vale para la lista entera: **un aviso que no sale no se echa de
> menos.** Lo que lo destapó fue poder preguntarle al resumen «¿qué habrías
> mandado el día 26?» —el parámetro `fecha` de las vistas previas—, no leer el
> código.

Queda a criterio de Dorel el **texto** del mensaje (es el suyo casi literal, con
dos faltas corregidas) y si el aviso debe decir lo que falta cobrar; hoy no lo
dice, y el por qué está en [avisos-telegram.md](avisos-telegram.md).

---

## Estado a 6 de noviembre de 2026 (noche) — cuatro peticiones de Dorel

Cerradas las cuatro: **M-66** (el icono del menú en rojo Ferrari al pasar el
ratón), **M-67** (el bloque del coche fijado, alineado y con su ritmo),
**M-68** (la hora por defecto de alquiler, 10:00 en todos los casos) y
**M-69** (asignar una venta ya pregunta **por qué** se le debe y propone el
porcentaje que toca). El relato está en
[traspaso-sesion.md](traspaso-sesion.md) § 2 quatervicies.

**Las cuatro están en producción** desde el merge `0f382f4` de esa noche, y
Dorel las recorrió allí: «probado y todo perfecto». M-67 llevó **dos** intentos
—la primera alineación eligió la referencia equivocada—, y eso está contado en
su ficha porque es la parte que enseña algo.

⚠️ **Lo único que no podía hacer yo era la corrección del apunte**: el de
102,90 € del Ford Custom nació como «Por traer el cliente» con un 0 %, y
arreglarlo es escribir en producción. El botón que lo permite ya está allí —se
pulsa la chapa del concepto—. Ver M-69.

### ✅ M-69 · «Asignar venta» solo sabía crear comisiones de captación *(6 nov 2026)*

Lo vio Dorel en producción: alquiló una furgoneta cedida, le asignó la venta al
propietario desde su ficha y la fila salió **«POR TRAER EL CLIENTE»** con
`137,20 € × 0%` y un importe tecleado a mano de 102,90 €.

No fue un error suyo: `assignSale()` escribía `kind: 'referral'` **a pelo** y
leía siempre `commissionPercent`, que en un propietario puro vale **0**
legítimamente. La pantalla no preguntaba nada y no decía nada.

El comentario que lo justificaba —«el reparto por ceder el coche no se asigna a
mano: sale del vehículo y se congela en la reserva»— era cierto **solo si la
reserva congeló su `ownerShareSnapshot`**. Un coche dado de alta como cedido
*después* de crear la reserva no lo tiene, así que `ownerShareAccruals()` no
devenga nada nunca y la asignación a mano era la única vía que quedaba — la
única, y escribía el concepto equivocado.

Hoy el diálogo pregunta la clase, la **propone** mirando de quién es el coche
—el snapshot congelado primero y la ficha del vehículo después— y propone el
porcentaje de esa clase. Comprobado en pantalla reproduciendo el caso: coche
marcado como cedido después de la reserva, la pantalla propone «Por ceder el
coche» y **195,00 € sobre 260,00 € al 75 %**, y la fila nace sin marca de
ajuste y entra en «pendiente de recibir factura».

⚠️ **Y salió un agujero al recorrerlo**: proponer el reparto de una reserva que
**ya lo tiene** la sacaba de la lista, el desplegable volvía a «—» y el botón
«Asignar» se quedaba **encendido sin hacer nada**. Ahora manda la clase que sí
queda libre y la pista lo cuenta.

#### ✅ Y se puede corregir lo ya registrado *(decisión de Dorel, 6 nov 2026)*

Le ofrecí tres salidas para el apunte de producción y eligió **añadir el
botón**, que es la única que deja el histórico coherente y sirve el día que
vuelva a pasar.

La chapa del concepto —«POR TRAER EL CLIENTE»— **se pulsa** y abre un editor con
la clase y el porcentaje. Dos cosas suyas:

- ⚠️ **Funciona con la venta ya PAGADA**, al revés que el botón de cambiar el
  importe, que solo aparece mientras está pendiente. La diferencia tiene
  motivo: corregir el concepto **no mueve dinero** —`commissionAmount` no se
  toca—, y allí el dinero sí había salido.
- ⚠️ **Comprueba el duplicado antes de escribir.** Una reserva admite un apunte
  de cada clase pero no dos de la misma; pasar éste a una clase que ya existe
  dejaría al colaborador con el doble, con las dos filas igual de creíbles.

Probado de punta a punta contra desarrollo **reproduciendo la fila de
producción**: se dejó un reparto en «POR TRAER EL CLIENTE · 260,00 € × 0% =
0,00 €, ajustado a 195,00 €» —la misma forma que la suya— y se corrigió a «POR
CEDER EL COCHE · 260,00 € × 75% · 195,00 €», con la marca de ajuste
desaparecida y la chapa de «falta su factura» de vuelta. Y el guardia del
duplicado rechaza con «Esa reserva ya está asignada a un colaborador» sin
escribir nada.

**Lo que tienes que hacer tú**: abrir la ficha de Adrian Puenaru en producción,
pulsar la chapa de esa fila, elegir «Por ceder el coche» y dejar el 75 % que se
propone.

#### Por qué había que corregirlo

La fila de 102,90 € del Ford Custom tiene el dinero **bien** —se pagó lo que se
pactó— y tres cosas mal:

- dice «Por traer el cliente» cuando es un reparto por ceder el coche;
- dice `× 0%`, así que la cifra **no se puede explicar** dentro de seis meses;
- al no ser `vehicle_owner`, **no entra en «pendiente de recibir factura»**: su
  justificante no lo va a reclamar nadie, y en Informes se cuenta como comisión
  y no como reparto a propietario.

⚠️ **El riesgo de duplicado se preguntó y está DESCARTADO.** Si esa reserva
hubiera llevado `ownerShareSnapshot` y no estuviera cerrada, al cerrarla el
devengo automático habría creado un **segundo** apunte de 102,90 € —el filtro
de «ya reconocido» solo mira los de clase `vehicle_owner`, y aquél es
`referral`—. Dorel confirmó el 6 de noviembre que la reserva **ya estaba
cerrada** cuando asignó la venta y que no apareció ningún reparto pendiente: no
hay snapshot, así que no hay nada que se vaya a duplicar.

⚠️ **Y eso mismo explica por qué no había devengo que recoger**, que es el
origen de todo: el coche se dio de alta como cedido **después** de crear la
reserva.

### Lo de la mañana del 6 de noviembre de 2026

Los cuatro puntos abiertos de la mañana están cerrados: **M-64** recorrido en
pantalla, **N-45** decidido, **M-50** y **M-49** arreglados. El relato está en
[traspaso-sesion.md](traspaso-sesion.md) § 2 tervicies.

⚠️ **De lo que quedaba por desplegar ya solo falta el hosting.**
`refundRedsysPayment` (M-49) la subió Dorel a producción la noche del 6; el
hosting de la web (M-50) viaja con el merge a `master`. Ver § 2 ter del
traspaso.

Y sale **una pendiente nueva**, encontrada al preparar N-45:

### ✅ M-65 · Al sustituir un contrato firmado, su PDF se pisa — hecho el 30 de noviembre de 2026

**Hecho y recorrido en desarrollo con dos sustituciones reales**, antes de la
primera de verdad, que es lo que esta entrada pedía. Lo que sigue es el
planteamiento original, y hay que leerlo sabiendo que se quedó corto en dos
cosas: eran **tres** ficheros y no uno —también el PDF sin firmar y la firma
manuscrita—, y la copia tenía que ir **antes de componer el PDF**, no en el
bloque de archivado. El detalle está en CLAUDE.md, «Y el archivado conservaba los
DATOS y no los FICHEROS».

<details>
<summary>El planteamiento original</summary>


⚠️ **El archivado conserva los DATOS y no el FICHERO.** `generateContractPdf`
con `supersede` copia el contrato entero a `contracts/{reservaId}-v{n}` —número,
fecha de firma, huella SHA-256, código de verificación y los snapshots—, pero
las rutas de Storage son **fijas por reserva**
(`contracts/{id}/contract-signed.pdf`, en `signContract.ts`), así que al volver
a firmar el fichero nuevo **pisa** al anterior.

Consecuencias, y la segunda es la que importa:

- El botón «Descargar PDF firmado» del contrato archivado —la ficha los enseña
  a propósito, «uno que no se ve en ninguna parte es, para quien usa la
  aplicación, uno borrado»— bajaría el PDF **nuevo**.
- Y su **huella archivada dejaría de cuadrar** con lo que se descargue, que es
  justo lo que esa huella existe para poder afirmar. La verificación pública no
  se rompe —`getContractVerification` devuelve datos, no el fichero— pero diría
  una huella que ya no corresponde a ningún PDF alcanzable.

El original sobrevive solo como **generación antigua** del objeto (el versionado
de Storage está activo desde el 11 de septiembre), recuperable con `gcloud` y no
desde la aplicación.

El arreglo son unas quince líneas: al archivar, **copiar** el objeto a
`contracts/{id}-v{n}/contract-signed.pdf` con `file.copy()` y apuntar ahí el
`signedPdfPath` y el `signedPdfUrl` del archivado. Hay que desplegar
`generateContractPdf`.

⚠️ **Hoy no urge porque no hay ningún contrato que sustituir** —N-45 se decidió
que no—, pero esto hay que hacerlo **antes** de la primera sustitución real, no
después: después el fichero ya está pisado.

</details>

### ✅ M-68 · La hora por defecto de alquiler eran TRES horas distintas *(6 nov 2026)*

«La hora por defecto de alquiler hay que ponerla a 10:00 en todos los casos, web
y backoffice», dijo Dorel. Lo que había eran **cuatro** respuestas a la misma
pregunta y dos de ellas convivían en la misma pantalla:

| Dónde | Antes | Ahora |
|---|---|---|
| la web (`HORA_RECOGIDA`) | 10:00 | 10:00 |
| el calendario del asistente (`PICKUP_HOUR`) | 10:00 | 10:00 |
| el campo de recogida del asistente (`getDefaultPickupDateTime`) | **12:00** | 10:00 |
| el respaldo de una solicitud sin hora (`DEFAULT_REQUEST_HOUR`) | **12:00** | 10:00 |

⚠️ **La tercera era visible sin buscarla**: el asistente abría con «06/11/2026
12:00» en el campo y el calendario de al lado proponía las 10:00, así que elegir
los días **cambiaba la hora** de un campo que ya estaba relleno.

⚠️ **Y no se copia el 10 en cuatro sitios.** Las dos del backoffice se leen de
`PICKUP_HOUR`/`RETURN_HOUR`, que es lo único que impide que vuelvan a separarse;
la de la web sigue aparte porque es otra build, como el IVA y la curva, y lo
afirma su propio test.

⚠️ **Y había que arreglar un test, no solo cambiarlo de número**: el que
comprueba que «si la solicitud trae la hora pedida, manda ella» la pedía a las
10:00 — o sea el mismo valor que el respaldo, así que habría seguido en verde
con `horaPedida()` borrada. Pide las 16:00.

### ✅ M-67 · El bloque del coche fijado salía en escalera *(6 nov 2026)*

Medido en pantalla: la cinta, el rótulo «Disponibilidad de este coche», su pista
y el calendario estaban todos a **16 px** salvo el texto de la cinta, que cae a
**52** —12 de relleno, 16 de icono y 8 de hueco—. Y la pista pegaba con el
calendario a **0 px** mientras dejaba 16 hasta su propio título: el ritmo al
revés.

⚠️ **Y hubo que corregirlo DOS VECES el mismo día, porque la primera referencia
era la equivocada.** El primer intento alineó los dos rótulos con el texto de la
cinta —los 52— y Dorel lo devolvió al verlo: así el icono del coche quedaba
colgando a la izquierda y los rótulos metidos 23 px respecto a «Pulsa el día de
recogida», que es el texto con el que se comparan de verdad. La escalera no
desaparecía, **se movía de sitio**.

La columna buena es la de **dentro del calendario** —su filete de 1 px más sus
12 de relleno, o sea 13—, porque el calendario es el elemento grande y el que
manda. Hoy el icono del coche, el texto de la cinta, el rótulo y la pista
arrancan los cuatro ahí, en la misma vertical que la pista del calendario y su
leyenda. Medido: 13 · 13 · 13 contra 12,67 del calendario, que es el píxel del
filete partido por la pantalla.

⚠️ **La referencia es el TEXTO del calendario, no su caja.** Las cuatro cajas
—cinta, rótulos y calendario— ya estaban a ras del panel desde el principio: lo
que no coincidía era lo de dentro, y alinear por la caja habría sido no cambiar
nada.

⚠️ **Y los 13 px son un número COPIADO, con su nota en los dos ficheros.** No
hay forma de leerlos: una variable CSS declarada en el `:host` del calendario
solo baja a sus hijos, y subirla al padre pondría un componente compartido a
depender de quien lo pinta. Mismo trato que el IVA duplicado en las functions.

⚠️ **Y el `margin-bottom` del rótulo no se aplicaba al primer intento.**
`.step-panel .section h2` mide (0,5,1) con la encapsulación de Angular y
`.coche-fijado h2` mide (0,3,1): **pierde**. Lleva `.step-panel .section`
delante. Comprobado midiendo, no leyendo: 16 px antes, 4 px después.

### ✅ M-66 · El icono del menú, en rojo Ferrari al pasar el ratón *(6 nov 2026)*

Pedido por Dorel. `--sidebar-icon-hover: #ff2800`, junto a los demás tokens de
la barra lateral.

⚠️ **No cambia con el tema, y es correcto**: los cuatro pintan la barra oscura,
así que el rojo compone contra un fondo casi negro en todos (4,8:1 sobre el más
claro de los cuatro, por encima del 3:1 que pide un icono).

⚠️ **La entrada ACTIVA se queda fuera.** Ahí el fondo es el turquesa de marca y
el rojo encima da **1,6:1** —ilegible— además de chillón. Su icono sigue blanco.

### ✅ N-45 · El contrato `C-0SBXUX-2026` se queda como está — decidido el 6 de noviembre de 2026

**Decisión de Dorel: no se rehace.** Se le expuso qué quedaría guardado y qué
habría que mandarle al cliente, incluido el hallazgo de M-65 (el PDF firmado
anterior se habría pisado), y decidió dejarlo.

⚠️ **Lo que queda en pie es la condición, no el riesgo de hoy:** ese PDF remite
a una sección de datos del seguro que él no imprime, así que **si hay un
siniestro con ese alquiler**, la cláusula de accidentes se apoya en un dato que
no consta en el papel del cliente. Si eso llega a pasar, esto se reabre.

Lo arreglado el 5 de noviembre (`contract-snapshot.ts`) vale para todos los
contratos **nuevos**, que es lo que importaba cerrar.

<details>
<summary>Lo que se midió antes de decidirlo</summary>

### ⬜ N-45 · El contrato `C-0SBXUX-2026` sigue sin los datos del seguro

⚠️ **Lo arreglado vale para los contratos NUEVOS, y ese ya está firmado.** El PDF
sellado es inmutable: no hay forma de añadirle la aseguradora, la póliza y el
teléfono de asistencia que le faltan. La única salida es la que la aplicación ya
tiene para esto: **sustituirlo** (`supersede: true` con motivo), que lo archiva
como `contracts/{reservaId}-v1` con estado `superseded`, y volver a firmarlo.

Lo que hay que saber antes de decidir:

- **El papel que tiene el cliente deja de ser el acuerdo vigente**, y su QR se lo
  dirá: `getContractVerification` contesta `superseded` —ni «no encontrado» ni
  «válido»—, así que hay que mandarle el nuevo.
- **Hay que volver a pedirle la firma**, con su enlace nuevo.
- **El archivado no se borra nunca**, así que quedan dos documentos para esa
  reserva. Es lo correcto —un error no se borra, se corrige con un documento
  nuevo—, pero conviene saberlo porque Dorel preguntó expresamente por los
  contratos que «se quedan por ahí».
- ⚠️ **Y lo que está en juego es un cobro**: la cláusula de accidentes dice que
  la póliza «consta en la sección Datos del vehículo», y en ese PDF no consta. Es
  el mismo defecto que ya obligó a reescribir esa cláusula una vez.

**Decide Dorel.** Si dice que no, no pasa nada mientras no haya un siniestro con
ese alquiler; si dice que sí, son dos clics y un WhatsApp.

</details>

### ✅ M-64 · Recorrido en pantalla — 6 de noviembre de 2026, los cuatro pasos pasan

Hecho con el navegador contra desarrollo, con el 4200 liberado (lo tenía
`gate2fly-platform`). **Nada roto**, y es la primera vez que alguien lo pulsa.

| Paso | Qué se midió |
|---|---|
| 1 · el calendario pinta lo ocupado de **ese** coche | el Clio sale con 1–4 de diciembre `ocupado` y deshabilitados, que es su reserva real; los pasados deshabilitados, «mes anterior» apagado |
| 2 · un rango que cruza una reserva | 28-nov → 6-dic **empieza de nuevo**: suelta el 28 y deja el 6-dic como inicio nuevo. No cierra por encima |
| 3 · crear y leerlo en Firestore | `vehicleId` el del coche de la ficha, 3 días exactos a las 10:00 de Madrid, `netPrice 161,94 → finalPrice 195,95` |
| 4 · **el coche fijado NO disponible** | se queda en el paso 2 con «Ya hay una reserva para estas fechas» al lado, y además levanta el aviso «Este coche no está disponible en esas fechas». No salta al cliente con otro coche |

Tres cosas más que salieron por el camino:

- **El calendario lee en vivo**: creada la reserva del 6 al 9, al volver a
  entrar esos cuatro días ya salían ocupados.
- **La fijación sobrevive a volver atrás** —la cinta «Reserva para este coche»
  y el calendario del Clio siguen ahí— y **«Elegir otro coche» la suelta** de
  verdad.
- ⚠️ **Y el precio cuadra con lo anunciado, medido contra la web**: `/api/availability`
  da ese Clio a 3 días en `net 161,94 / gross 195,95` y la reserva nació con
  exactamente eso. Es `netoDeEscaparate()` del 5 de noviembre funcionando en
  vivo, y además **en la tarifa**: el snapshot no marca precio acordado, así
  que el contrato no imprimirá ninguna línea de ajuste.

La reserva de prueba se borró, comprobado en Firestore.

#### Dos observaciones menores, no tocadas

Ninguna engaña sobre disponibilidad —`searchAvailability()` vuelve a cruzarlo
todo antes de guardar— así que se dejan escritas en vez de arregladas:

- ⚠️ **El calendario escribe en los campos, pero los campos no escriben en el
  calendario.** Escribiendo las fechas a mano —o volviendo atrás desde «no
  disponible»— el calendario dice «Pulsa el día de recogida» con las fechas ya
  puestas debajo. No confirma lo elegido, justo cuando el operador acaba de
  corregir unas fechas malas. Arreglarlo es sincronizar en los dos sentidos, que
  tiene riesgo de bucle: si se hace, con cuidado.
- La URL conserva `?vehicleId=…` después de «Elegir otro coche», así que una
  recarga vuelve a fijar el coche. Es defendible —recargar esa URL es volver a
  entrar por ese coche— y se anota por si algún día molesta.

### ✅ M-49 · La devolución a tarjeta deja ya su apunte — 6 de noviembre de 2026

**Decisión de Dorel: manda el camino que mueve el dinero.** `refundRedsysPayment`
escribe ahora la fila `deposit_refund` cuando lo devuelto era una fianza, así
que la cabecera deja de decir «En depósito, se le devuelve al cliente: 150,00 €»
de un dinero que ya salió.

Y cierra el doble apunte que antes era posible: `depositAvailableFor()` deriva
de las **filas vivas**, así que con el apunte escrito `depositAvailable()` baja
a 0 y «Devolver total» se niega solo.

⚠️ **Solo la fianza**, que es el matiz que había que acertar: por esa vía se
devuelve cualquier cobro con tarjeta, y escribir `deposit_refund` para todos
metería en el bloque de la fianza dinero que nunca lo fue. Lo decide
`refundLeavesDepositEntry()`, pura y con su control de nueve tipos.

⚠️ **Y el apunte no puede tumbar la devolución**: el dinero ya salió del banco,
así que un fallo ahí se registra y se sigue. Misma regla que el sellado del
contrato. **Pendiente de desplegar.**

### ✅ M-50 · Los dos 404 de la ficha pública — 6 de noviembre de 2026

Y no era solo ruido en la consola. El adelanto del `<head>` guardaba la promesa
bajo `__veltoVehicle:<slug>` y `ficha()` la busca por `__veltoVehicle:<id>`:
**la clave no coincidía ni en las fichas generadas**, así que los ~570 ms que
ese bloque existe para ahorrar se perdían enteros desde el 31 de octubre.
Medido contra `dev.veltorent.com`: la clave queda **sin consumir** y la petición
buena se hace entera después.

El id viaja ahora como propiedad (la página generada lo conoce en build) y el
respaldo `coche.astro` adelanta la **flota**, que es lo que de verdad necesita
para traducir el slug. Lo vigila una comprobación nueva en
`comprobar-dist.mjs`, validada con **tres controles** sobre artefactos
manipulados. **Pendiente de desplegar** (viaja con el hosting de la web).

---

## Estado a 2 de noviembre de 2026 — el comercio propio del TPV

BBVA entregó el entorno de pruebas del alta y desarrollo pasó al comercio de
VELTO (`370770240` / `001`). Las seis operaciones probadas —dos autorizaciones,
una denegación, un reintento y dos devoluciones— están en
[tpv-bbva.md](tpv-bbva.md) § 3 bis. **Producción no se tocó.**

Dos cosas que salieron por el camino y que **no son del cambio**: estaban antes y
siguen estando.

### ✅ M-49 · Devolver una fianza a la tarjeta no la da por devuelta en los libros

> **Arreglado el 6 de noviembre de 2026** — ver arriba. El diagnóstico de abajo
> era correcto; lo que faltaba era decidir cuál de los dos mecanismos manda, y
> Dorel eligió que lo haga el que mueve el dinero.

⚠️ **Hay dos mecanismos para el mismo hecho y ninguno sabe del otro.**
`refundRedsysPayment` mueve el dinero —`update` sobre el cobro, subiendo
`refundedAmount`— y **no escribe ninguna fila `deposit_refund`**; esas solo las
crea el botón «Devolver total» de la ficha de la reserva
(`payment.service.ts:846`), que escribe el apunte y **no mueve un euro**.

Medido ese día: devuelta la fianza entera de 150 € a la tarjeta, la ficha del
cobro dice «Este cobro está devuelto» y la cabecera de la reserva sigue diciendo
**«Ya entregado 397,95 €»** y **«En depósito, se le devuelve al cliente:
150,00 €»**. Las dos cifras son falsas: ese dinero ya salió.

La causa está localizada y es de una línea: `collectedTotalsOf()` suma
`paidAmount` y **no descuenta `refundedAmount`** —filtra solo lo `cancelled`, y
un cobro `refunded` sigue contando entero—, y `depositReturned` mira únicamente
las filas de tipo `deposit_refund`. Es justo lo contrario de `sumPaid()` en
`analytics.util.ts`, que sí descuenta.

⚠️ **No puede salir dinero dos veces, y por eso esto no es urgente.** El tope de
`refundableAmount` queda a 0 y la aplicación no deja sacar más. Lo que sí puede
pasar es que el operador pulse después «Devolver total» y los libros apunten una
devolución que ya ocurrió — un descuadre, no una pérdida.

⚠️ **Lo que hay que decidir antes de tocarlo es cuál de los dos manda**, y es
una decisión de Dorel, no de código: o la devolución a tarjeta escribe también
su apunte, o la pantalla avisa de que falta darla por devuelta. Arreglar solo
`collectedTotalsOf()` cuadraría la cabecera y dejaría la fianza contando como
resuelta sin que nadie lo haya decidido.

### ✅ M-50 · La ficha de cada coche pide el vehículo por el slug y recibe un 404

> **Arreglado el 6 de noviembre de 2026** — ver arriba. ⚠️ **Y el diagnóstico de
> abajo se quedaba corto**: no era «una petición desperdiciada», era que el
> adelanto del `<head>` **no servía nunca**, ni en las fichas generadas, porque
> la clave tampoco coincidía. La salida que proponía —«que la página no intente
> el slug»— habría quitado los dos errores y dejado el adelanto igual de muerto.

⚠️ **Pasa en los DOS entornos, producción incluida.** Al abrir
`/coche/renault-clio` la página llama a `/api/vehicle?id=renault-clio` —el slug—
y la function contesta **404**; acto seguido resuelve el id real
(`RuEYtRi9CvtwSjPoSRvd`) y repite la llamada, que sale `200`. O sea que **no
está roto**: el precio se calcula, el calendario se pinta y la pre-reserva se
puede hacer.

Lo que deja es una petición desperdiciada y **dos errores en la consola de cada
visita a una ficha**, que es el ruido que hace que un error de verdad no se vea.
Comprobado el mismo día contra los dos hosts con `curl.exe`: los dos 404.

La salida barata es que la página no intente el slug —ya resuelve el id ella
misma—; la cara, que `publicVehicleDetail` acepte slug además de id. La primera
basta.

---

## Estado a 20 de octubre de 2026 — lo que dejó la semana del TPV

Cinco días de trabajo (del 15 al 20 de octubre) que terminan con producción al
día: el aviso legal dice qué se cobra con tarjeta, la política de cancelación
tiene sus tres tramos y el cliente puede pagar la señal desde la web —apagado en
producción—. El relato está en
[traspaso-sesion.md](traspaso-sesion.md) § 2 octodecies.

Lo que **queda abierto** de ahí, y ninguno bloquea nada:

### ⬜ N-42 · El justificante en la pantalla de confirmación del pago

Dorel lo pidió al diseñar la vía —«posibilidad de bajar justificante»— y está
sin hacer **a propósito**, no por olvido.

⚠️ **El problema es de privacidad, no de trabajo.** El recibo lleva dentro el
nombre del pagador, y `/pay/:id` es un enlace que se reenvía: colgarlo ahí
revelaría a nombre de quién está la reserva, que es justo lo que
`getPaymentCheckout` se cuida de no decir devolviendo solo importe, concepto y
marca. Es el mismo razonamiento por el que el id del recibo es **aleatorio** y
no el del pago.

La salida limpia: generar el recibo cuando el webhook confirma el cobro, y
devolver su enlace `/d/c…` —que tiene su propio secreto— en la respuesta de
`getPaymentCheckout` **solo cuando el pago está `paid`**.

### ✅ N-43 · El aviso de cobro ya lleva enlace a la ficha — hecho el 30 de noviembre de 2026

Llevaba la referencia en `<code>`, que en Telegram se copia tocándola —y sigue
estando, porque es lo que se teclea en el buscador—; lo que faltaba era no tener
que buscar. `mensajeCobro()` recibe ahora el **id** de la solicitud o de la
reserva y pinta «Ver la solicitud» o «Ver la reserva».

⚠️ **Son los ids y no la referencia:** `P-4K7M9X` se dicta por teléfono y no es
una dirección. En la práctica son excluyentes —una señal pagada desde la web
tiene solicitud y aún no tiene reserva—, y sin `VELTO_PUBLIC_BASE_URL` no se
pinta ningún enlace, igual que en los otros tres avisos.

Se cerró **por coherencia**: el mismo día nacieron dos avisos con enlace, y
dejar el tercero sin él es la divergencia entre piezas hermanas que este
proyecto evita a propósito.

### ⛔ N-44 · El webhook de cobro no manda correo — descartado por Dorel el 30 de noviembre de 2026

**«Dejamos solo Telegram, sin correo.»** Queda dicho lo que se renuncia, que es
el argumento que había a favor: Telegram es el pitido y el correo es el registro
escrito que se puede buscar dentro de seis meses. Si algún día un cobro se
discute y el aviso se perdió, esto se reabre — y entonces reutiliza la cáscara de
`functions/src/alerts/email-shell.ts`, como el resumen diario.

### ⛔ El aviso de una devolución a tarjeta — descartado por Dorel el mismo día

**«No es necesario que avise.»** Y tiene su lógica: la lanza una persona con
permiso `refundPayments`, así que quien la hace ya lo sabe. Era el único camino
por el que sale dinero sin pitido.

### ✅ N-46 · El WhatsApp de la prórroga, el día antes — hecho el 7 de noviembre de 2026

Lo pidió Dorel ese día: un aviso de Telegram por cada alquiler que termina
**mañana**, con el mensaje para el cliente redactado y listo para pegar.
`sendReturnReminders` + `previewReturnReminders`, desplegadas en los dos
entornos. Las decisiones están en CLAUDE.md («El aviso de las 10:00») y en
[avisos-telegram.md](avisos-telegram.md); el relato, en
[traspaso-sesion.md](traspaso-sesion.md) § 2 quinvicies.

⚠️ **Nació a las 17:00 y sale a las 10:00 desde el 27 de noviembre de 2026**
(M-71, arriba). El día es el mismo; la hora la movió él para tener la jornada por
delante. Y de ahí salió el saludo derivado: «Buenas tardes» estaba escrito a mano
y se quedó falso al cambiar el `cron`.

Tres cosas de ahí que conviene no deshacer sin leerlas: va **uno por reserva**
—porque el bloque `<pre>` se copia tocándolo y con tres clientes dentro no hay
nada que tocar—, **la cabecera queda fuera** del bloque que se copia, y **sin
parte de entrega se avisa igual**, marcándolo, porque pedir solo `delivered`
dejaría sin aviso —**para siempre y sin ruido**— a quien no complete los partes.

⚠️ **Y destapó que el resumen diario llevaba dos meses incompleto.** Ver el
estado del 7 de noviembre, arriba: una consulta de rango sobre una fecha de
reserva no devuelve nada, porque está guardada como mapa. Arreglado con la misma
pieza que usa el aviso nuevo.

### ✅ N-48 · Los tres avisos de Telegram que faltaban — hecho el 30 de noviembre de 2026

Lo preguntó Dorel ese día, y la respuesta medida era: de una **pre-reserva** solo
correo, de una **firma** nada en absoluto, y de un **cobro** sí pero solo si el
banco aprueba. Los tres eran el mismo agujero: las tres functions son públicas
—las dispara un desconocido o un cliente desde su móvil, a cualquier hora—, las
tres eran lo único que sabía que algo había pasado, y lo que dejaban era un
correo, una línea de log y nada.

Añadidos `mensajeSolicitud()`, `mensajeContratoFirmado()` y
`mensajeCobroHuerfano()` en `functions/src/alerts/telegram.ts`, los tres puros y
con tests. Enganchados en `createBookingRequest`, `signContract` y
`redsysNotificationWebhook`, cada uno **después** de la escritura que tiene que
sobrevivir y en su propio `try`.

Cinco decisiones que conviene no deshacer sin leerlas:

- **El plazo baja a 4 s donde hay una PERSONA esperando** —la firma y la
  pre-reserva—, y se queda en 8 para el webhook y el programador. Las dos
  functions con alguien delante tienen un límite propio de 60 s: ocho segundos
  más de una petición colgada pueden pasarse de ahí, y entonces el cliente ve un
  **error de una firma que sí se guardó** — y vuelve a firmar, que contesta «el
  contrato ya está firmado».
- **Se ESPERA el aviso, no se lanza y se olvida.** Un `void` sin `await` parece
  lo considerado y es lo que hace que no llegue: el contenedor puede congelarse
  en cuanto se contesta, y el trabajo pendiente se descarta sin un error en
  ninguna parte.
- **El huérfano solo avisa si el banco APROBÓ.** Un huérfano denegado no mueve un
  céntimo y no pide ninguna acción: avisar de él sería el aviso que enseña a no
  leer los demás.
- **El aviso de la firma no habla de dinero**, y hay un test que lo fija. El
  motivo está en el estado del 30 de noviembre, arriba.
- **La firma avisa si el sello digital FALLÓ**, que es un fallo que hasta ahora
  solo quedaba en el log: el PDF sale sin la línea «Firmado digitalmente» y nada
  lo decía. La pregunta es si se **intentó y falló**, no si está configurado.

⚠️ **Y el aviso de la pre-reserva está probado de punta a punta en desarrollo**
(solicitud `P-YTP6TY`, creada contra `dev.veltorent.com`), con los logs limpios de
las cuatro líneas de fallo que el transporte escribe. El de la firma está probado
al nivel de la composición y del despliegue, **no recorrido**: fabricar un
contrato para firmarlo deja en `contracts` un documento que `firestore.rules` no
deja borrar ni al administrador. Se recorre la próxima vez que se firme uno en
desarrollo.

### ⬜ M-63 · Las masas de `.humo` conservan `blur(60px)` aunque ya no se muevan

El scroll a tirones del móvil eran las **animaciones** de esas capas, y se
quitaron el 20 de octubre: un desenfoque que cambia de tamaño hay que
rasterizarlo en cada fotograma. Quietas deberían costar **una** rasterización y
después ser una textura.

⚠️ **Esto solo se abre si Dorel vuelve a notar tirones.** Si los nota, se quitan
las masas: las cuatro siluetas de las tarjetas ya sostienen la decoración por sí
solas. No se puede medir desde el escritorio —frenar la CPU no frena la GPU, y
ni `requestAnimationFrame` ni el observador de fotogramas largos ven el trabajo
del compositor—, así que lo contesta su teléfono.

---

## Estado a 9 de octubre de 2026 — la lista, medida una a una

Dorel pidió la lista de lo que queda y avisó de que **muchas cosas ya estaban
hechas**: al comprobarlas lo estaban **seis**. Esta sección es lo que sobrevivió
a esa comprobación, para retomarlo más adelante — su frase fue *«de momento creo
que ya es estable»*, y lo medido ese día le da la razón: build, 904 + 758 + 98
tests, las cuatro auditorías y 0 errores de lint, con producción al día.

⚠️ **Lo que vale de esta sección no son los títulos, es cómo se comprueba cada
uno.** La lista anterior tenía seis puntos caducados porque se leyeron en vez de
medirse, así que cada ⬜ de aquí lleva su comando o su sitio.

### ✅ M-55 · El PDF del enlace `/d/…` bajaba con nombre genérico *(hecho el 8-9 oct 2026)*

`documentLink` escribía cuatro nombres fijos —`reserva.pdf`, `presupuesto.pdf`,
`parte.pdf`, `recibo.pdf`— que **pisaban** el `contentDisposition` de los
metadatos del objeto, así que el arreglo del 7 de octubre dejaba fuera justo la
vía que decía arreglar «sobre todo»: la del cliente. Desplegado a producción el 9
de octubre. Está contado en CLAUDE.md, «El nombre del fichero lo pone el OBJETO».

### ⬜ M-61 · Los documentos ya generados en producción siguen con nombre genérico

Consecuencia de M-55 y **no se arregla con código**: los objetos subidos antes
del 7 de octubre no llevan metadato, así que bajan `Justificante.pdf` —mejor que
`reserva.pdf`, pero sin matrícula ni cliente— hasta que alguien **regenere** el
documento desde su ficha, que es un clic. Los metadatos de ficheros de producción
no se tocan en masa: mucho riesgo para muy poco. Si un cliente pide su
justificante, se regenera y ya sale bien.

### ⬜ M-56 · Informes se trae CINCO colecciones enteras y filtra en memoria

`analytics.service.ts` hace `getDocs(collection(...))` sin filtro sobre
`payments`, `reservations`, `vehicles`, `expenses` y `vehicleMaintenance`; solo
`collaboratorSales` lleva un `where`. Hoy no se nota y es lo primero que se rompe
cuando crezcan los datos — y crecen con cada alquiler. Se mide abriendo Informes
y mirando el número de documentos leídos en la consola de Firebase.

### ✅ M-57 · `minimumRentalDays` no impide nada al reservar — cerrado el 30 de noviembre de 2026

**Decisión de Dorel: «solo informativo sin bloqueo».** Lo que se arregló es que
el campo no mintiera —su ayuda dice que no rechaza nada **y** qué sí lo impide—,
más la frase falsa que esto destapó en la ficha pública. El detalle, en el
«Estado a 30 de noviembre (noche)» de arriba. Lo que sigue abierto es el mensaje
del asistente, que acusa a unas tarifas correctas.

<details>
<summary>El planteamiento original</summary>

### ⬜ M-57 · `minimumRentalDays` no impide nada al reservar

Se rellena en la ficha del coche, la web lo **enseña** («Alquiler mínimo N días»)
y `validatePricingRules()` ya lo usa para validar la tabla de tarifas, pero
**nadie rechaza una reserva más corta**: no aparece en `reservation.service.ts` ni
en la comprobación de disponibilidad. Es decir, un campo que el operador rellena
creyendo que hace algo. Dos salidas: que bloquee de verdad, o que la ficha diga
que es informativo.

</details>

### ✅ M-58 · El turquesa de marca como TEXTO se queda en 3,10:1 — hecho el 30 de noviembre de 2026

Misma variable que M-52: eran el mismo problema. ⚠️ **Y el enunciado se quedaba
corto por el lado que más superficie tiene**: 3,10:1 es también el blanco sobre
el relleno de marca, en 42 sitios, y eso no se puede arreglar sin mover la
identidad — decide Dorel.

<details>
<summary>El planteamiento original</summary>


Hace falta 4,5:1, así que pide un tono propio para texto —el de fondo se queda
como está—. Es la única pareja de color de toda la aplicación por debajo del
mínimo, y es anterior a la unificación de temas. Se mide con el recorrido de
contraste descrito en CLAUDE.md, «Tema y color».

</details>

### ⬜ M-59 · Los avisos del lint

**293 el 1 de diciembre de 2026**, y la cifra se mide, no se lee: nació como 283
y el título de esta misma sección llegó a decir 291.

Deuda reconocida, no ruido: promesas sin esperar —la mayoría a propósito, un
`router.navigate()` no se espera nunca— y accesibilidad en plantillas (`<div
(click)>` que no se alcanza con el teclado). Se repasan por tandas y **entonces**
se suben a `error`. ⚠️ Lo que importa es que sigan siendo **0 errores**: si sale
uno, es de lo que se acaba de tocar.

### ⬜ M-60 · Dos functions corren código del 25 de septiembre

`syncAuthClaims` y `onAuthorizedUserChanged`. Solo les falta el refactor de
imports (`0194ec0`): **arranque en frío, no comportamiento** —el manifiesto salió
idéntico—, así que no corrigen ningún fallo. Entran en la próxima tanda que toque
producción. Se mide con `source.storageSource.generation` del
`functions:list --project prod --json`.

### ✅ M-62 · Los presupuestos de `quotes/` no caducan nunca — hecho el 30 de noviembre de 2026

Decisión de Dorel: **«hay que borrar los presupuestos después de un cierto
tiempo.»** Se borran a los **90 días**, con el suelo de lo que el papel promete
(`max(90, quoteValidityDays)`), desde un barrido colgado del resumen de las 9:00.
El por qué de cada decisión —el plazo, el mecanismo, el borrado por generación y
el modo de ensayo— está en CLAUDE.md, «Los documentos que no son el contrato».

⚠️ **La primera vez que esto borre algo en producción será el 23 de diciembre de
2026, y será UN presupuesto** —el del 23 de septiembre, cumplidos sus 90 días—.
Medido con la vista previa en ensayo contra producción: 0 hoy, 0 el día 21, **1**
el día 23 y los 7 el 1 de marzo. Queda escrito para que nadie lo lea como una
pérdida de datos cuando pase.

⚠️ **Y esta entrada decía «tres carpetas en `quotes/`», que había envejecido**:
medido el 30 de noviembre, producción tiene **7** y desarrollo **39**. El
diagnóstico sí era bueno: esos PDF llevan dentro el nombre del cliente y su
precio, su enlace `/d/q…` es el único secreto, y se quedaban ahí para siempre
mientras la política de privacidad borra el nombre y el teléfono de esa misma
persona a las 72 horas.

### ✅ N-39 · Servir los ficheros privados con enlaces firmados — cerrado por Dorel el 30 de noviembre de 2026

**Su condición: «si para los futuros enlaces no hay riesgo de apertura de
enlaces, lo dejamos como está; los que ya se abren son míos y los controlo yo».**
Se midió antes de contestarle, superficie por superficie, y la condición se
cumple: hay **seis** functions sin `request.auth` en todo el repositorio y **solo
una** devuelve una URL privada —`getContractForSigning`, el contrato de quien va
a firmarlo—. Nada de lo que llega a un cliente lleva dentro una URL de Storage: el
contrato firmado va **adjunto**, `documentLink` **sirve los bytes** en vez de
redirigir y las fotos públicas no llevan token. **No hay fuga de un documento
ajeno ni acceso a carpeta.**

⚠️ **Lo que sí se arregló es lo que sí dependía de nosotros:** ese `pdfUrl` se
entregaba sin mirar el estado del enlace de firma, así que uno `used`, `expired`
o `cancelled` seguía sirviendo una URL viva — **cancelar un enlace no retiraba lo
que ese enlace daba**. Hoy solo sale con el enlace `active`.

El diagnóstico de fondo sigue siendo cierto y por eso se conserva: `getDownloadURL()`
devuelve una URL con `?token=` que **se salta `storage.rules`**, y quedan tokens
vivos de ficheros cuyas fichas ya se borraron. Lo que cambia es que eso ya no es
una tarea abierta, es un hecho conocido y aceptado.

### ⬜ N-40 · Consultar VIES antes de emitir una factura

No existe en el código (comprobado con un grep por `VIES` en `functions/src` y
`src/app`: cero resultados). Una factura con un NIF-IVA que la AEAT no reconozca
**no se puede remitir nunca**, y una factura emitida no se edita ni se borra, así
que el momento de comprobarlo es antes de consumir número — igual que el país
obligatorio, que ya se valida ahí.

### ⬜ N-41 · Endurecer el DMARC: `p=none` → `quarantine` → `reject`

Medido el 9 de octubre: los dos dominios siguen en **`p=none`**, que no protege
de nada, solo pide informes. Por ahí salen contratos para firmar y facturas con
número de cuenta, así que cualquiera puede mandar un correo que diga venir de
`@veltomobility.com` sin que al receptor le salte nada. ⚠️ **El paso previo no se
salta**: hay que mirar los informes de Cloudflare y confirmar que todo lo
legítimo pasa por **DKIM**, porque el reenvío rompe SPF por diseño. Procedimiento
y calendario en [dmarc.md](dmarc.md).

### Con fecha: primero una revisión en DICIEMBRE, y detrás el guion de enero

⚠️ **VeriFactu está anunciado para octubre de 2028 y NO publicado** (6 de
noviembre de 2026). Hacienda lo anunció el 5 de octubre para hacerlo coincidir
con la factura electrónica obligatoria, pero en el BOE sigue el RD-ley 15/2025:
**1 de enero de 2027** para sociedades, que es VELTO. **Decisión de Dorel: no
se adelanta trabajo y en diciembre se mira el BOE.** Lo único que mueve la
fecha es un real decreto publicado — ni un anuncio, ni una nota de la AEAT.
Qué mirar y en qué orden: [verifactu-alta.md](verifactu-alta.md) § 0 bis.

⚠️ **Si en diciembre no está publicada, lo de abajo pasa a ser urgente** con
cuatro semanas y las fiestas dentro.

### El guion del 1 de enero de 2027

[verifactu-alta.md](verifactu-alta.md) § 5 bis. Dentro va el **paso 3 bis**, que
no existía y que lo crea haber empezado a facturar antes: **qué se hace con las
facturas de 2026** al encender la remisión, porque el barrido se lleva todas las
filas pendientes **sin filtro de fecha**. Si no se decide nada, en enero
intentará remitir meses de facturas que nunca estuvieron obligadas. Las dos
salidas están escritas y **hay que probarlas contra preproducción desde
desarrollo, antes de enero**.

⚠️ **Y un aplazamiento NO lo hace desaparecer, lo agranda.** La fila de
`verifactuSubmissions` nace en la misma transacción que cada factura **sin
mirar la bandera**, así que producción acumula registros pendientes desde el 17
de septiembre pase lo que pase. Con la remisión en 2028 serían **dos años** de
cola esperando el día que se encienda, en vez de unos meses. Este paso hay que
decidirlo igual; lo único que cambia es cuánta cola tiene delante.

Hoy: desarrollo emite y remite contra preproducción; producción **emite y no
remite** (`VELTO_VERIFACTU_ENABLED=false`), y eso **solo lo cambia Dorel**.

### Lo que solo puede cerrar Dorel

| Qué | Por qué no se puede medir desde aquí |
|---|---|
| La ficha de **Google Business Profile** | pesa más que todo el JSON-LD junto para «alquiler de coches Arganda» |
| Que lo **legal lo mire un abogado** | está escrito y es honesto, pero lo firma una empresa real |
| Abrir un `select` en un **Android de verdad** | el arreglo está verificado emulando el puntero por CDP, pero nadie lo ha abierto en un teléfono |
| Un **cobro por la vía pública del móvil** que se registre solo en producción | en desarrollo ya ocurrió; una vía de cobro no está probada hasta que alguien paga por ella y la aplicación se entera sin ayuda |
| El **«desde» a `,95`** se pasa hasta 0,99 €/día | el Corolla anuncia 30,95 y cobra 30,22, un 2,4 %. Es la dirección segura y es su decisión del 30 de septiembre; si prefiere que el coche se vea tan barato como es, el «desde» puede ir al céntimo. Es una línea |
| La **fianza automática a clientes conocidos** | es M-21, y sigue siendo una decisión de negocio |

### Dos cosas que no son del producto

- ⬜ **`curl.exe` perdió su `ca-bundle.crt`** el 3 de octubre, con el incidente de
  los ficheros desaparecidos: devuelve `000` con salida 77 contra HTTPS, que se
  lee como «el dominio no responde». Ya está documentada la vía
  (`CURL_SSL_BACKEND=schannel`, o `Invoke-WebRequest` para leer una cabecera), así
  que restaurarlo es comodidad y no bloqueo.
- ⬜ **Una reserva de DESARROLLO con «Vehículo sin datos / Cliente sin datos»**,
  vista de pasada el 8 de octubre en la lista: snapshots vacíos. Puede ser basura
  de una siembra. No investigada, y no afecta a producción.

### Y dos que quedaron sin ejercitar en su pantalla real

Por no haber datos en desarrollo, no por estar a medias: el panel de **fecha y
hora juntas** —solo existe en editar reserva; se probó el mismo código
cambiándole el tipo a otro campo— y la **galería de fotos**, cuyo `(closed)` se
renombró y se comprobó por grep y por compilación pero no abriendo una foto.

---

## Estado a 3 de octubre de 2026 — el repaso del ciclo entero con el navegador

Recorrido completo de las dos caras —web pública y backoffice— simulando el
viaje del cliente de principio a fin: buscar, elegir coche, pre-reservar,
recibir el presupuesto, y por el otro lado atender la solicitud y convertirla
en reserva. Lo corregido va en cuatro commits (`037485d`, `6f8d6a4`, `7dac85e`,
`dfe2de2`); aquí queda **lo que no se tocó y por qué**.

### ⬜ N-38 · Asignar un cobro libre a una reserva — HOY NO SE PUEDE

> ⚠️ **Esta entrada ENVEJECIÓ y lo de abajo ya no describe el estado.** El caso
> real que la justificaba —la señal de una pre-reserva cobrada dos veces— lo
> cerró `signal-adoption.util.ts` el **18 de octubre de 2026**: al convertir, la
> reserva **adopta** ese cobro en vez de sembrar una segunda fila. Nadie volvió a
> esta entrada, así que durante seis semanas la lista de pendientes describió como
> vivo un fallo ya corregido, con sus dos citas del código incluidas. Comprobado
> el 30 de noviembre contra `reservation.service.ts`, que lee `adoptSignal` y
> actualiza el cobro adoptado en el mismo `writeBatch`.
>
> **Lo que sigue abierto es el caso genérico**: un cobro libre que **no** viene de
> una pre-reserva no se puede asignar después a una reserva. Eso no lo resuelve la
> adopción, que es específica de `bookingRequestId`.

Dorel preguntó el 3 de octubre de 2026 si un cobro libre de un importe
cualquiera se puede asignar después a una reserva con su concepto. **No existe.**
No hay pantalla, ni servicio, ni método: `createManualPayment()` escribe el
`reservationId` al crear y nadie lo cambia nunca.

⚠️ **Y no es un hueco teórico: lo necesita un flujo que ya está en marcha.** El
código lo da por hecho **en dos sitios**, con estas palabras:

- `booking-requests.component.ts`: «Ese cobro va a vivir suelto en la lista de
  Pagos **hasta que se asigne a una reserva**».
- `booking-request.model.ts`: «El cobro nace suelto y **se asigna después, al
  crear la reserva**».

Pero el asistente de creación lee `fromRequest`, llama a `markConverted()` y
**no toca `signalPaymentId`**; el servicio de reservas no sabe nada de
`bookingRequestId`. O sea que es el patrón de la casa: escrito y nunca recorrido
hasta el final.

**La consecuencia, en el caso real:** el cliente paga 50 € de señal desde el
enlace de la pre-reserva, el operador convierte la solicitud en reserva, y
`commitReservationWithPayments()` siembra su propia fila de señal **pendiente**.
Resultado: el cliente ha pagado y la reserva dice que debe 50 €. El dinero queda
en un cobro libre que no cuenta para `remainingPaid`, así que la reserva no se
puede cerrar bien.

Qué hay que decidir antes de construirlo:

- **¿Se asigna sola al convertir, o a mano?** Automática resuelve el caso real
  sin que nadie se acuerde; a mano cubre además el cobro libre que no venía de
  una solicitud.
- **Qué pasa con la fila sembrada.** Lo coherente es que la señal de la reserva
  nazca ya cobrada con ese dinero, no que convivan dos apuntes de 50 €.
- **El concepto se reescribe o se conserva.** Hoy dice «Señal de la pre-reserva
  P-XXXX», que es informativo y conviene no perder.
- ⚠️ **Y mueve dinero entre libros**: un cobro que pasa de libre a una reserva
  cambia lo que esa reserva dice deber. Va con la misma prudencia que las
  devoluciones.

### ✅ M-51 · Un cobro DENEGADO deja el enlace de pago muerto *(hecho el 3 oct 2026)*

`getPaymentCheckout` manda a `state: 'unavailable'` todo pago con
`status === 'failed'`, así que al cliente al que le deniegan la tarjeta le sale
«Pago no disponible. Ponte en contacto con nosotros» y **el enlace de WhatsApp
ya no le sirve**. No puede reintentar con otra tarjeta: tiene que llamar.

⚠️ **La maquinaria para reintentar ya existe**: `resolveOrder()` sabe emitir un
pedido nuevo cuando el anterior ya recibió aviso —justo el caso de una
denegación, que si no la pasarela rechaza con `SIS0051`—, y el webhook ya
distingue que *«una denegación de un pedido superado no marca el pago como
fallido, porque el cliente pudo ser rechazado con una tarjeta y estar pagando
con otra»*. Es decir: el sistema ya entiende que una denegación no es el final,
y esta pantalla no.

**Corregido el 3 de octubre de 2026** con el visto bueno de Dorel —«se debe
poder reintentar realizar el pago, claro que sí»—. No hizo falta tocar nada más
que esta pantalla: el resto ya lo contemplaba. Probado de punta a punta
desplegando la function a desarrollo: el cobro que decía «Pago no disponible»
ofrece ahora «Pagar con tarjeta · 50,00 €».

### ✅ M-52 · La pestaña activa es el texto menos legible — hecho el 30 de noviembre de 2026

Arreglado con , y no era una pestaña: eran **dos idénticas**, una
tercera sin tinte, **seis chapas de estado que fallaban en los cuatro temas** y
el hover de una sugerencia que ya lo resolvía a mano. Medido: 2,53 → **4,80** en
claro. Ver el «Estado a 30 de noviembre (noche)».

<details>
<summary>El planteamiento original</summary>


En **Pagos y tema claro**, la pestaña de filtro seleccionada mide **2,53:1**:
turquesa de marca sobre un tinte del mismo turquesa al 8 %, que oscurece el
fondo y empeora el contraste en vez de mejorarlo. Está por debajo incluso de la
concesión de marca ya aceptada (3,10 del turquesa sobre blanco). En tema oscuro
la misma pestaña mide **4,92** y está bien.

Es al revés de lo que debería: la pestaña activa es la que dice qué estás
mirando. **No se ha tocado** porque cambiar la tinta de marca es decisión de
Dorel; el precedente de cómo se resuelve está en `--warning-on`, que existe
exactamente para esto —cuando un color de marca y su acompañante tienen que
cambiar juntos según el tema—.

</details>

### ⬜ M-53 · El tamaño del logo lo decide cada pantalla

Corregido el síntoma —las tres pantallas de cliente ya miden 160×44 como la web
pública— pero no la causa: `<app-brand-logo>` centraliza el dibujo y la tinta, y
**deja el tamaño al que lo usa**, así que hay cinco declaraciones sueltas (tres
iguales, dos distintas). Es el mismo patrón que ya obligó a hacer globales
`.form-control`, `.btn-*`, `.checkbox-item`, `.detail-card` y `.badge`: la sexta
pantalla inventará un sexto tamaño. La forma en idioma de la casa sería un
`size` en el componente.

### ⬜ M-54 · El campo trampa del formulario no está oculto para un lector de pantalla

El *honeypot* de la pre-reserva está bien resuelto —fuera de pantalla,
`tabindex="-1"`, `autocomplete="off"` y con el rótulo «No rellenar»— pero le
falta `aria-hidden="true"`. Un lector de pantalla en modo lectura lo encuentra;
si alguien lo rellena, su solicitud se descarta **en silencio**. El rótulo lo
mitiga, por eso es menor.

### Lo que se comprobó y estaba bien

Conviene decirlo para no volver a mirarlo:

- **La web pública no desborda** a 390 ni a 1280 px en sus 13 páginas, sin
  imágenes rotas, sin `alt` ausentes, un solo `h1` por página y todas con título
  y descripción.
- **El «IVA incluido» de la web es cierto.** El API devuelve `net` y `gross` y
  la web pinta el bruto — que además es lo que la ley exige en precio al
  consumidor. No es el caso de F-36.
- **Las fotos de coche se sirven bien**, con `<picture>`, `srcset` de 400/800/
  1600 y `object-fit: cover`. El `0x0` que aparece al medir es carga perezosa
  sin disparar, no una imagen rota.
- **El ciclo público entero funciona**: pre-reserva → `200` con referencia,
  precio garantizado 24 h, PDF servido por el enlace corto y correo enviado.
- **El calendario y Solicitudes no se rompen** con la reserva sin snapshot que
  sí tumbaba la lista de Reservas: resuelven el hueco con «—».

---

## Estado a 30 de septiembre de 2026 — la web pública, y lo que deja abierto

Del 25 al 30 de septiembre el trabajo se fue a `web/`, que pasó de esqueleto a
diez páginas. Lo hecho está en [traspaso-sesion.md](traspaso-sesion.md)
**§ 2 octies**; aquí va solo lo que **queda abierto**, que es para lo que sirve
este documento.

### ⬜ N-37 · Publicar la web — y no es un despliegue, son tres cosas

- [x] **Las dos Cloud Functions, subidas** el 30 de septiembre de 2026:
  `createContactRequest` a desarrollo (yo) y a producción (Dorel), más
  `createBookingRequest`, las tres públicas de lectura —que llevan el redondeo a
  `,95`— y `sendDailyDigest` con el barrido de 24 h. Medido por **nombres contra
  el manifiesto**, no a ojo: desarrollo **36 de 36**, producción **31**, y las
  cinco que le faltan son las de la AEAT, que no van hasta el 1 de enero.
  Probados de punta a punta por el rewrite de desarrollo: `/api/contacto`
  devuelve `200` con su referencia y `/api/solicitud` un `400` en JSON.
- [x] **Los dos rewrites, en producción** desde el merge del 5 de octubre de
  2026. Medido el 8 y el 9 de octubre contra `veltomobility.com`, que es lo que
  distingue un rewrite que existe de uno que no: `/api/solicitud` y
  `/api/contacto` dan **`400 application/json`** —llegan a su function y ella los
  rechaza—, `/api/fleet` da 405 porque es de GET y `/api/visita` 204. Lo que
  delataría uno ausente es `200 text/html`.
- [x] **Cuatro de los seis datos de negocio, cerrados.** Comprobados uno a uno el
  9 de octubre de 2026, porque esta lista llevaba cuatro filas de más:
  - **La resolución de litigios**: `/aviso-legal` ya no tiene ningún
    `[PENDIENTE]`. Está escrito como **no adherido**, informando igualmente
    porque el título III de la Ley 7/2017 obliga a ello aunque no se esté
    adherido, y **sin** enlazar la plataforma europea de ODR, que dejó de operar
    el 20 de julio de 2025.
  - **El aeropuerto**: `/entrega-a-domicilio` dice Barajas con suplemento fijo y
    el punto de encuentro en la zona de **Salidas**, y no nombra terminal a
    propósito — un número mandaría a alguien a la T1 cuando aterriza en la T4.
  - **La política de cancelación**: existe `/devoluciones` desde el 2 de octubre,
    y lo importante de la página es que **no hay desistimiento**, por el art.
    103.l del TRLGDCU y no por decisión de la casa.
  - **El correo entrante**: `veltomobility.com` **ya recibe**, con los tres MX de
    Cloudflare Email Routing. Se comprueba con
    `Resolve-DnsName veltomobility.com -Type MX -Server 8.8.8.8`.
- [ ] **Quedan DOS**, los dos fuera del repositorio: la ficha de **Google
  Business Profile** y una **revisión de abogado**.
  ⚠️ **Cerrados el 30 de septiembre de 2026 por Dorel:** las localidades
  gratuitas (Arganda y Rivas, con el aeropuerto a tarifa y «Prefiero
  especificar…» para todo lo demás), el **horario de la oficina** —con entrega
  fuera de horario, sin precio— y **quién paga en un coche cedido**: el seguro,
  la ITV y el mantenimiento son del propietario, en exclusiva.
- [x] **La cláusula de jurisdicción, arreglada** el 30 de septiembre de 2026
  (`7e33201`). Era **nula** por partida doble —art. 54.2 LEC en un contrato con
  condiciones generales, y abusiva frente a un consumidor (art. 90.2 TRLGDCU)—
  y estaba en **tres** sitios, no en uno: la cláusula 15 en los tres idiomas, el
  resumen de `HIGHLIGHTS` —que lo decía **sin** la salvedad del consumidor, y es
  el que se enseña en la pantalla pública de firma— y `/condiciones`.
  ✅ **Y ya está en producción**, aunque aquí ponía que faltaba: las tres
  functions que lo imprimen se subieron después del commit —`getContractForSigning`
  el 3 de octubre, `generateContractPdf` y `signContract` el 8—. Medido el 9 de
  octubre con la marca de tiempo de cada una, que es lo único que lo contesta:
  las functions van a mano y ningún `git diff` contra `master` lo dice.

⚠️ **Y lo que la web afirma queda atado al código.** Un precio, un plazo de
borrado o una cobertura escritos en una página son afirmaciones contrastables: si
se toca `publicPrice()`, `CONSULTA_HORAS_POR_DEFECTO` o una cláusula, la página
que lo cuenta se toca **el mismo día**.

---

## Estado a 24 de septiembre de 2026 — doce commits y un repaso del flujo

Sesión larga que tocó **el camino del dinero**. Lo hecho está en
[traspaso-sesion.md](traspaso-sesion.md) § 2 quinquies; aquí va solo lo que
**queda abierto**, que es para lo que sirve este documento.

### ✅ M-49 · Lo que dejó el repaso del flujo — cerrado el 24 de septiembre de 2026

Un repaso de reserva → entrega → devolución hecho antes de subir a producción dio
trece hallazgos confirmados. Siete se arreglaron el mismo día y estos cuatro
quedaron abiertos. Los cuatro están arreglados, con tests que **fallan con el
código anterior** y verificados en el navegador contra desarrollo:

- [x] **La foto que dejaba la entrega a medias.** La primera foto crea la
  inspección con `status: 'draft'`, y tanto la ficha como el timeline decidían si
  la entrega estaba hecha por la **existencia** del documento. La reserva parecía
  entregada y **no había botón para volver al parte**, porque el de empezar vivía
  en el `@else` que ya no se pintaba.
  La ficha tiene ahora **tres ramas y no dos**: hecha, a medias y sin empezar. La
  de en medio dice en ámbar que el parte está sin terminar y ofrece «Continuar la
  entrega», que lleva al mismo formulario —ya recuperaba el borrador— y **no
  ofrece el PDF del parte**: un papel que acredita en qué estado salió el coche,
  a medias, no acredita nada. El timeline compara contra `'completed'`, igual que
  los guards del mismo fichero.
  ⚠️ Y de paso salió que **el respaldo al estado de la reserva solo estaba en la
  entrega**: una reserva `returned` sin inspecciones cargadas —las tarjetas del
  panel— enseñaba los dos hitos sin dar. Ahora está en los dos.
- [x] **Un hueco entre tramos de tarifa alquilaba el coche a 0 €.**
  `validatePricingRules()` gana la cobertura: los tramos tienen que **empezar en
  el día 1, encadenar sin huecos y terminar abiertos** (`maxDays: null`), que es
  la única forma de que `findPricingRuleByDays()` no pueda contestar `null`.
  ⚠️ **Y salió algo peor que lo apuntado: esos errores se pintaban en rojo y no
  impedían guardar nada.** Se podía guardar un coche con tramos solapados o con
  un precio a 0. Ahora entran en `problems` y el guardado se para con su resumen
  junto al botón.
  Y hay **tres capas**, porque un coche ya guardado con la tarifa rota seguiría
  alquilando gratis: el buscador lo marca no disponible **con su motivo** —antes
  salía a 0,00 € y, al ordenar por precio, **el primero de la lista**—, y crear o
  reprogramar una reserva sin tramo aplicable se rechaza.
  Los mensajes pasaron a claves i18n: estaban en español dentro del código.
- [x] **Español duro**, y eran más de los apuntados. El consejo de las cuatro
  fotos y los dos `title="Eliminar"`, más un `aria-label` en castellano en la
  **pantalla pública de firma** —la del cliente—, un `aria-label="Close"` en
  inglés y tres `placeholder` de correo. Verificado cambiando el idioma.
- [x] **Código muerto con un `prompt()` del navegador.** `retainDeposit()` y
  `refundDeposit()` de `inspection-return.component.ts`, borrados. No los llamaba
  nadie, llegaban al servicio por `this.inspectionService['paymentService']`
  saltándose el `private`, uno abría un `prompt()` —prohibido desde M-43— y
  **devolvían fianza sin tope**, que es justo lo que se cerró ese mismo día.

Y dos cosas que aparecieron por el camino y van en el mismo cambio: «No hay parte
de devolución» estaba escrito **dos veces** en la misma rama de la plantilla, y la
interpolación de `{parámetros}` sobre un texto traducido estaba duplicada en dos
componentes — ahora es `i18n-params.util.ts`, con tests.

⚠️ **Lo que quedó visto y no arreglado:** `minimumRentalDays` del vehículo **no lo
comprueba nadie** al crear una reserva. Se rellena en la ficha, se guarda y no
hace nada. Es lo que obliga a que la tarifa cubra desde el día 1; si algún día se
hace valer, esa comprobación se revisa.

### ✅ M-50 · El hover ahora se ve — hecho el 24 de septiembre de 2026

- [x] **Subido: 5 % en claro, 7 % en los tres oscuros.** Estaba en el 2 %
  (`rgba(0,0,0,0.02)`, `#FAFAFA` sobre blanco, razón **1,04**), por debajo de lo
  que el ojo distingue — el hover estaba escrito y aplicado en los treinta sitios
  y no comunicaba nada.

**El arreglo es la variable, no los treinta sitios**: todos leen
`var(--bg-hover)`, así que se cambia en los cuatro bloques de tema de
`styles.scss`. Lo que hubo que hacer uno a uno fue **comprobarlo**.

⚠️ **Se calibra por niveles sRGB, no por razón de contraste**, y por eso los
oscuros llevan más porcentaje. Medido con el ratón encima, sobre la tarjeta:

| tema | reposo → hover | razón | Δ niveles |
|---|---|---|---|
| light | `#FFFFFF` → `#F2F2F2` | 1,12 | 13 |
| dark | `#14181A` → `#24282A` | 1,21 | 16 |
| forest | `#1D2725` → `#2D3634` | 1,24 | 16 |
| ocean | `#1E293B` → `#2E3849` | 1,24 | 16 |

La razón **exagera** la zona oscura —el `+0,05` del denominador pesa mucho cuando
la luminancia es casi cero—, así que igualar razones habría dejado los temas
oscuros otra vez sin hover perceptible.

**Comprobado**: 92 elementos × 4 temas en 10 rutas, con el ratón encima de
verdad. 84 cambian; los 8 que no son pestañas y filas **activas**, cuyo fondo
propio gana al hover, que es lo correcto. Ningún texto baja de 4,5:1 sobre el
hover nuevo y **ningún relleno se borra**.

⚠️ **Y salió un uso equivocado de la variable**: la chapa de la forma de pago en
la lista de facturas la usaba como **fondo permanente**. Con el tinte al 2 % no
se notaba —salía casi invisible, que ya era el defecto—, pero ataba su aspecto al
estado de hover: al subirlo se habría oscurecido sin que nadie lo decidiera.
Ahora usa `--bg-main`. `--bg-hover` es un estado, no una superficie.

⚠️ **No confundirlo con lo que se arregló en la tanda anterior**: los **trece**
sitios donde el tinte, escrito como `background:` a secas, **borraba el relleno**
del elemento. Aquello era un fallo distinto y ya estaba corregido; este barrido
confirma que no queda ninguno.

### ✅ Lo que se cerró ese día

Siete de los trece hallazgos, más el trabajo pedido. En una línea cada uno,
porque el detalle está en el traspaso y en CLAUDE.md:

- **La fianza no se podía devolver** en ningún alquiler, y `retainDeposit()` no
  tenía tope. `depositAvailable()` contestaba 0 siempre.
- **El asistente enseñaba un precio y creaba otro** al cambiar las fechas sin
  volver a buscar. Diferencia medida: 72,60 € contra 302,50 €.
- **Cerrar desde el parte de devolución** se saltaba `canCloseReservation()`.
- **Cerrar cancelaba la entrega a domicilio** sin cobrar.
- **«Saltar este paso»** escribía la excepción y la operación fallaba igual.
- **Había dos creadores de reservas** y el segundo escribía el cliente vacío, el
  descuento de fidelidad a 0 y sin mirar si el cliente estaba bloqueado.
- **La ficha de la reserva enseñaba el dinero en tres tarjetas** que se
  contradecían. Ahora es una.

Y de interfaz: la banda de cabecera unificada en las tres familias y los cuatro
temas, las fechas obligatorias del asistente, las casillas de la devolución, las
etiquetas de la ficha de pago y el barrido del hover.

---

## Estado a 17 de septiembre de 2026 — producción en real

⚠️ **Ese día se cerró la etapa de construcción y la empresa empezó a operar
sobre producción.** Lo que sigue en este documento se escribió antes; sigue
sirviendo como historial y como lista de pendientes, pero **la regla de los
datos está invertida** desde entonces: campos aditivos, migración en despliegues
separados, nada de borrar colecciones y **nada de probar en producción**. Ver
CLAUDE.md § «Los datos de producción YA SON REALES» y
[traspaso-sesion.md](traspaso-sesion.md), que es el documento que hay que leer
al retomar.

Lo que se movió ese día, en corto:

- Producción **vaciada** —siete colecciones y siete ficheros de Storage,
  quedando solo `authorizedUsers`— y acto seguido puesta en real. Fue el último
  borrado posible.
- Desplegadas las **cinco functions atrasadas** (archivado de contratos, estado
  `superseded` y las tres de Redsys).
- Producción **emite facturas** desde ese día: `VELTO_INVOICING_ENABLED=true`,
  `issueInvoice` e `issueComplianceDeclaration` desplegadas y declaración
  responsable emitida (`verifactuDeclarations/1.0`). La primera será
  `2026/0001`.
- ⚠️ **Emite pero no remite.** La remisión a la AEAT sigue apagada hasta el 1 de
  enero de 2027, y eso creó un paso nuevo en el guion —el 3 bis— sobre qué hacer
  con el atraso de 2026.
- Separar esas dos banderas **rompió una pantalla el mismo día**: Ajustes
  consultaba la remisión si el entorno *facturaba*. Corregido; la lección está
  en CLAUDE.md.
- Comprobado que **reglas e índices de producción están al día**, descargando lo
  desplegado y comparándolo. La advertencia de traspasos anteriores sobre reglas
  sin desplegar ya no aplica.

---

## Estado a 4 de septiembre de 2026

**El ciclo del alquiler está completo y probado de extremo a extremo**, en
desarrollo y en producción: presupuesto → reserva → señal → contrato → firma →
email → entrega → devolución con daños y cargos → fianza → cierre. Y también la
cancelación, el mantenimiento de vehículos y las excepciones de workflow.

**Cobros**: Redsys funciona en los dos entornos, incluido un cobro real de 10 €
en producción. El cliente puede pagar **desde su móvil** con un enlace, sin que
el operador esté delante.

⚠️ **La vía del móvil perdió un cobro real el 4 de septiembre** (F-32): el
pedido se regeneraba en cada consulta y el aviso de Redsys llegaba huérfano.
Arreglado y desplegado el mismo día, pero **la vía pública sigue sin un cobro
que haya cerrado el círculo entero por sí solo**. Hasta que eso pase, no está
probada.

**Devoluciones a la tarjeta desde la aplicación**, sin entrar al panel del
banco, y solo administrador. Probadas con dinero real en producción el 14 y el
15 de septiembre de 2026: tres cobros de 1 € devueltos, respuesta `0900` en los
tres (C-36).

⚠️ **Y desde el 15 de septiembre los cobros se refrescan solos.** Tres pantallas
—la lista de Pagos, la ficha del pago y la ficha del contrato— leían una sola
vez lo que cambia desde fuera, así que el operador tenía que pulsar F5 para ver
un cobro que acababa de ver pagar al cliente delante. La regla que queda: un
método que escucha se llama `watch…` y **no se vuelve a llamar para refrescar**
—eso abre una suscripción más, no actualiza la que hay—; el que lee una vez se
llama `get…`.

**Contrato**: se sella con el certificado FNMT de la empresa.

**Contrato en papel**: lleva QR y Código Seguro de Verificación desde el 4 de
septiembre de 2026 (N-9), con página pública propia en `/v/:codigo`.

⚠️ **Las dos bases de datos se vaciaron el 4 de septiembre de 2026**, por
decisión de Dorel: todo menos `authorizedUsers`, en desarrollo y en producción.
No hay coches, ni clientes, ni reservas. Se empieza de cero. **Los ficheros de
Storage siguen ahí** —vaciar Firestore no los borra— y se limpian desde la
consola de Firebase.

**Ya no queda ningún módulo en construcción**: Gastos y Ajustes se construyeron
el 4 de septiembre de 2026. La clave `common.moduleInProgress` se ha retirado
porque no la usaba nadie.

**Lo que falta**, por tamaño:

| | Qué es |
|---|---|
| ~~N-5~~ | Pre-reserva: **se hace en la web pública**, otro proyecto (7 sep 2026) |
| **D-1…D-6** | Seis decisiones de Dorel pendientes |
| resto | Mejoras menores: M-5, M-6, M-10, M-11, M-13, M-21 |

**Cerrado**: la copia del `.p12` de `public/` está borrada (4 sep 2026). El
certificado vive solo en Secret Manager, que es su sitio.

---

## ✅ M-48 · Seis arreglos de pantalla — 21 y 22 de septiembre de 2026

Todos los encontró **Dorel mirando la aplicación**, ninguno un test, y todos
están verificados en el navegador antes de darse por buenos.

- **Los iconos de fecha y hora no se veían en tema oscuro.** Un
  `filter: invert(0.75)` escrito cuando el navegador los pintaba en negro — que
  dejó de ser cierto al declarar `color-scheme`. Afectaba a los 24 campos.
- **El menú «Más» no se cerraba al elegir una opción.** El panel vivía **dentro**
  del botón que lo abre, así que el clic lo cerraba y, al propagarse, el botón lo
  reabría. Ahora la **navegación** cierra todos los menús: los cierres escritos
  enlace a enlace se olvidan, y la barra inferior no tenía ninguno.
- **Los filtros de Inspecciones se salían de su caja** en el móvil: el buscador
  se quedaba 200 px de los 358 y a cada `select` le sobraban 67 para un texto de
  91. Un `<select>` nativo no parte su etiqueta.
- **La papelera de conductores salía pegada arriba** en vez de centrada.
- **Los botones de cobro no estaban «pegados»: estaban sin estilo.**
  `.charge-actions` se había escrito dentro de `.refund-card` y los botones viven
  en otra tarjeta.
- **El subtítulo de Pagos explicaba el botón y no el título**, porque a esa
  cabecera le faltaba el `display: flex`: 4 px arriba y **cero** abajo.
- **Los `select` del móvil no se cerraban al volver a tocarlos.** El
  *customizable select* entraba también en Chrome para Android, así que el
  teléfono había dejado de abrir la hoja del sistema.

⚠️ **Dos de ellos son la misma trampa, y es nueva: una clase DECLARADA que no se
APLICA.** `css:audit` no la caza —para él existe— y lo único que la distingue es
`getComputedStyle()` en la pantalla. Queda documentada en CLAUDE.md y en la
propia excepción del auditor que la tapó.

⚠️ **Y una lección de método: encoger la ventana no es un móvil.** Sigue habiendo
ratón, así que `pointer: fine` sigue siendo verdad. Lo de los `select` solo se ve
emulando el puntero.

---

## ✅ N-36 · ESLint, que no existía — 22 de septiembre de 2026

`npm run lint`, con las reglas escogidas **a mano** y cada una con su motivo en
`eslint.config.mjs`. No se extiende `tseslint.configs.recommended` entero porque
trae `no-explicit-any` como error y aquí hay decenas de `any` legítimos: una
regla que marca cien sitios correctos se apaga a la semana.

Queda en **0 errores y 283 avisos**, y esa diferencia es el diseño: los avisos
son deuda reconocida —107 promesas sin esperar, la mayoría deliberadas, y 172 de
accesibilidad en plantillas— así que **un error nuevo es de lo que acabas de
tocar**. Se repasan por tandas y entonces suben a `error`.

Lo que encontró la primera pasada: 37 imports y variables muertos, **un parámetro
que mentía** (`getUpcomingMaintenance(withinDays, withinKm)` documentaba filtrar
por kilómetros y no lo hacía), tres `@Output()` con nombre de evento del DOM, un
`ngOnInit` vacío y un escape inútil.

⚠️ **Sin plugin de RxJS a propósito**: su regla principal exige guardar la
`Subscription` de `.subscribe()`, y aquí el patrón correcto es el contrario
—`takeUntilDestroyed()` en el `pipe`—. Marcaría como fallo lo que CLAUDE.md
manda hacer.

⚠️ **`functions/` queda fuera**, porque su tsconfig excluye los `*.spec.ts` —y no
se puede tocar— así que sus tests darían error de análisis. Entra el día que se
le ponga un tsconfig propio para el lint.

---

## ✅ N-35 · Calendario y reloj propios en escritorio — 22 de septiembre de 2026

El panel que abre un `input[type=date]` lo dibuja el navegador y **no hay
selector de CSS que lo alcance**. Para que tenga la cara de la aplicación hay que
poner otro delante: `DatePickerDirective` + `DatePickerPanelComponent`, con la
aritmética aparte y 21 tests.

- **En móvil sigue mandando el nativo** (`prefersNativePicker()`), decidido por
  **puntero** y no solo por ancho.
- **El campo sigue siendo un `input[type=date]` de verdad**: valor, `min`, `max`,
  validación y teclado son los del navegador. Quitar la directiva de los
  `imports` lo devuelve todo a como estaba sin tocar una plantilla.
- **La directiva se aplica por TIPO de campo**, sin atributo que recordar — la
  lección de `.form-control`, que se olvidó cuatro veces.
- Los nombres de meses y días salen de `Intl`: 87 cadenas por idioma que el
  navegador ya sabe.

Tres trampas documentadas donde vuelven a morder: enfocar el campo **desplaza la
página** y eso cerraba el panel en el mismo clic; un evento de desplazamiento no
burbujea **pero sí baja en la captura**, así que el panel se cerraba a sí mismo
al centrar la hora; y `offsetTop` se mide contra el antepasado **posicionado**.

---

## ✅ N-34 · La ITV y el seguro impiden alquilar — 21 de septiembre de 2026

⚠️ **Es una reversión de N-25, y conviene leerla como tal.** Aquella dejó la ITV
vencida como **aviso** en el buscador, razonando que quien está en el mostrador
tiene que poder decidir. Dorel lo revocó el 21 de septiembre: *«esta app tiene
que ser automática en muchos aspectos si no yo no me acuerdo»*.

Lo que cambia:

- **`itv` y `insurance` bloquean**; el resto de mantenimientos siguen avisando.
  La raya es **qué impide circular**, no qué conviene hacer.
- Se compara contra la **fecha de devolución** y **por días**. Con la ITV hasta
  el 10 de octubre, del 1 al 5 se alquila y del 8 al 12 no.
- Lo comprueban **los tres caminos** por los que sale un coche: el buscador, el
  servicio que crea o edita la reserva y el **parte de entrega** — este último
  porque una reserva de agosto para octubre no sabe nada de una ITV escrita en
  septiembre.
- **No se puede saltar.** La entrega no ofrece «Saltar este paso» cuando falta
  un papel: el servicio se negaría igual y un botón que no hace nada es un fallo.

⚠️ **El recordatorio no hubo que construirlo: ya existía.** El correo de las
9:00 avisa con 30 días y Eventos con 7. Lo que faltaba era que el aviso tuviera
consecuencias.

Salieron dos cosas por el camino, las dos por mirar el código de verdad:

- **La devolución resucitaba coches apartados.** Ponía `available` a secas, así
  que un coche marcado «Fuera de servicio» durante el alquiler volvía a la flota
  solo por terminar el parte (`statusAfterReturn()`).
- **El estado del coche NO era manual**, como decían CLAUDE.md y un comentario
  escrito el día anterior: lo mueven los dos partes de inspección. Corregido en
  los dos sitios — una nota que afirma algo falso es peor que no tenerla.

Verificado en desarrollo con un coche de prueba y la ITV al 10 de octubre: 1–5 se
ofrece, 8–12 sale bloqueado con el mensaje y la fecha, mover las fechas de una
reserva ya creada se rechaza con el mismo texto, y la entrega queda deshabilitada
sin ofrecer el salto. Los datos de prueba se borraron después.

---

## 🚧 N-33 · Coches de colaborador y reparto — EMPEZADO el 12 de septiembre de 2026

Velto alquila también vehículos que no son suyos: un colaborador cede su coche y
cobra una parte del alquiler.

⚠️ **Velto sigue siendo quien alquila y quien factura.** El cliente recibe una
factura de VELTO MOBILITY por el importe total, sea el coche propio o cedido; el
propietario no aparece en ninguna parte de cara al cliente. Lo que hay detrás es
otra relación: Velto le debe su parte por la cesión.

### Las cuatro decisiones de Dorel

| | Decisión |
|---|---|
| **Extras** | **No se reparten**: son de Velto. Combustible, limpieza, daños, km de más y multas cubren un coste o un perjuicio que pone la agencia |
| **Devengo** | **Al cerrar la reserva**, cuando los importes ya son definitivos |
| **Porcentaje** | **En cada coche**, con el del colaborador como propuesta |
| **Factura** | **La manda el propietario y Velto la registra.** Nada de autofacturación por ahora |

### Entrega 1, hecha: el modelo y la aritmética

`owner-share.util.ts` es la única autoridad sobre la base del reparto: el
alquiler **sin IVA y solo el alquiler**. Con el test de que 100 y 121 no dan lo
mismo — el mismo que protege las comisiones, porque son dos cálculos distintos
que pueden equivocarse por separado.

⚠️ **Y un fallo que salió al escribir su test:** `Number(null)` es `0`, no `NaN`,
así que un porcentaje sin rellenar pasaba como reparto del **0 %** — que aquí es
un valor legítimo, o sea que nada habría chirriado. Al propietario se le habría
liquidado cero por cada alquiler hasta que se quejara.

- `Vehicle`: `ownership`, `ownerCollaboratorId`, `ownerSharePercent` —y
  `ownerCollaboratorName`, añadido en la entrega 2—. Ausente vale «propio».
- `Reservation`: `ownerShareSnapshot`, **congelado al crear** como el precio.
- `Collaborator`: `ownerSharePercent`, **distinto** de `commissionPercent`.
- `CollaboratorSale`: `kind` (`referral` | `vehicle_owner`) y `balanceByKind()`.

⚠️ **`kind` es la petición de «no mezclar ni duplicar».** El mismo colaborador
puede traer el cliente **y** poner el coche de la **misma** reserva: son dos
apuntes, no uno mayor. Se pactan, se calculan y se justifican distinto, y uno
lleva factura de cesión detrás y el otro no.

### Entrega 2, hecha: el alta del coche y el congelado automático

- **Ficha del vehículo**: sección «De quién es el coche», con el selector de
  colaborador y el **alta rápida** desde ahí. Solo con `viewCollaborators`.
- **`Vehicle.ownerCollaboratorName`**, copiado al coche a propósito: la reserva
  necesita el nombre para el snapshot y `firestore.rules` **no deja leer
  `collaborators` a un empleado**. Yendo a buscarlo allí, un empleado que crea
  la reserva de un coche cedido recibiría un error de permisos a media
  operación, o se guardaría el reparto sin nombre.
- **`commitReservationWithPayments()`** congela `ownerShareSnapshot`. Recibe el
  vehículo para que **ninguno de los dos creadores pueda olvidarse**.
- **Ficha de la reserva**: de quién es el coche, la base, lo del propietario y
  lo de Velto. Con el aviso de que es una **previsión** hasta el cierre.
- **`firestore.rules`**: `ownerShareSnapshot` queda protegido igual que
  `pricingSnapshot` — un empleado no puede moverlo por la API REST. Decide
  dinero exactamente igual que el precio y se había quedado fuera.
- **`CollaboratorSale.kind` es obligatorio** y `kindOf()` ya no existe: al
  vaciarse la base de desarrollo no quedan apuntes antiguos, así que el campo se
  exige y el compilador obliga a contestarlo.
- **El 0 % de comisión de captación pasa a ser válido** y significa «no trae
  clientes» (decisión de Dorel, 12 de septiembre de 2026). Sin eso, dar de alta
  a alguien que solo cede un coche obligaba a inventarle una comisión.

### El devengo: se DERIVA, no se guarda

Decisión de Dorel del 12 de septiembre de 2026, tomada ante un choque real:
**cerrar una reserva no pide ningún permiso** —lo hace el empleado que termina la
devolución en la calle— pero `collaboratorSales` es de administrador en
`firestore.rules`. Escribiendo el apunte al cerrar, ese cierre fallaría por
permisos, o peor, se tragaría el error y el propietario no cobraría sin que nadie
se enterase.

Así que lo devengado **se deriva de las reservas cerradas**
(`ownerShareAccruals()`), que ya llevan dentro su reparto y su precio congelados:

- No hay segunda fuente de verdad que se quede vieja. Misma regla que «los
  eventos próximos se derivan, no se guardan».
- Da igual quién cierre la reserva.
- No hay duplicados posibles.

⚠️ **`unsettledAccruals()` quita lo ya liquidado, y sin eso se cuenta dos
veces.** Al liquidar, el reparto pasará a ser un `CollaboratorSale` con su
importe congelado; si la derivación siguiera contando esa reserva, el
propietario aparecería con el doble de lo que se le debe — y sería una cifra
creíble, que es la peor clase de error con dinero. Hay test.

⚠️ **El apunte se escribirá al LIQUIDAR** (entrega 3), que siempre lo hace un
administrador. Hasta entonces, la ficha del colaborador enseña lo devengado en su
propia caja, **sin sumarlo** al balance de comisiones: son dos conceptos que se
pactan, se liquidan y se justifican distinto.

⚠️ **Y ojo con `saleForReservation()`: su `kind` es obligatorio a propósito.** Una
misma reserva puede tener legítimamente los dos apuntes. Preguntando «¿esta
reserva ya está asignada?» a secas, el reparto de un coche cedido haría que la
comisión de captación de esa misma reserva se rechazara con «ya está asignada» —
exactamente lo que se separó al crear `kind`. La pantalla de asignar filtra
igual, y los dos sitios tienen que decir lo mismo.

⚠️ **Y una consecuencia que hay que decir en voz alta:** `ownerShareSnapshot`
vive dentro de la reserva, y `reservations` la puede **leer** cualquier usuario
autorizado. Es decir: un empleado puede ver por la API REST de quién es el coche
y qué porcentaje se lleva, aunque la pantalla se lo esconda. Es el mismo caso que
`payments` —no se puede cerrar sin romper la operación diaria, porque la reserva
se lee entera— y no el de `invoices`, que sí era un descuido. Escribirlo sí está
cerrado. Si algún día molesta, la salida es sacar el reparto a una colección de
administrador, no endurecer esta regla.

### Entrega 3, hecha: liquidar, pagar y la factura del propietario

**Tres cosas distintas, y la aplicación confundía dos**: decía «liquidar» donde
hacía «pagar». Ahora:

- **Reconocer lo devengado** convierte el reparto derivado en un apunte con su
  importe **congelado**. En un `writeBatch`, y comprobando otra vez lo que hay
  escrito: entre cargar la ficha y pulsar caben otra pestaña y otro operador.
- **Pagar** deja de ser todo o nada: se elige qué entra y **cuándo salió el
  dinero**. Una fecha futura se rechaza (`paidAtProblem()`, con tests).
- **La factura** vive en `collaboratorInvoices`, colección propia porque una sola
  suele cubrir varias reservas. Su importe **no tiene que cuadrar** con lo que
  cubre —el IRPF retenido es el caso normal—: la diferencia se enseña.

⚠️ **«Pendiente de recibir factura» NO es «no hay que facturar»**, y el texto lo
dice con esas palabras. Solo la esperan los apuntes de `vehicle_owner`.

⚠️ **No escribe en `expenses`**, igual que las comisiones (decisión de Dorel del
12 de septiembre de 2026). Los cuatro datos para convertirlo en gasto ya están
guardados el día que se quiera.

⚠️ **Y dos fallos que solo salieron mirando la pantalla**, los dos de
reactividad: `invoiceDifference` era un `computed()` que leía
`invoiceForm.amount` —una propiedad de `ngModel`, no una señal—, así que se
quedaba con el valor de la primera evaluación y el aviso de descuadre enseñaba
siempre el total de los repartos. Y `invoiceCandidates()` leía `editingInvoiceId`
igual: funcionaba de rebote, cuando se movía otra señal. **Un `computed` que lee
algo que no es señal no se entera de nada**, y compila igual.

### Entrega 4, hecha: el reparto en el resultado de Velto

`collaboratorOutgoings()` lo cuenta como una salida más, en su propia línea y no
fundido con las comisiones.

⚠️ **Y lo cuenta ESTÉ O NO reconocido.** Es lo que sostiene el beneficio: un
reparto devengado vive derivado de su reserva cerrada hasta que se apunta, así
que mirando solo `collaboratorSales` no se restaba y Velto aparecía ganando una
parte del alquiler que no es suya.

### N-33 está COMPLETO — las cuatro entregas

⚠️ **Lo único que queda de N-33 no es código: es desplegar las reglas a
producción.** `collaboratorInvoices` y la protección de `ownerShareSnapshot` se
desplegaron a `velto-store` el 12 y el 14 de septiembre de 2026; en
`rentalcar-veltomobility` **no están**. Sin ellas, esa colección y ese campo
quedan con las reglas viejas el día que producción tenga datos.

### Lo que falta

### La fecha de operación — HECHA a medias, y hay que saber cuál mitad

`suggestOperationDate()` la **propone y la explica**, y el campo se sigue
pudiendo cambiar. Antes el formulario ponía siempre la fecha de devolución, que
es justo lo que Dorel avisó que no se hiciera.

Lo que cubre hoy:

- **Cobrado entero antes de entregar** → la fecha de ese cobro. El IVA de un
  anticipo se devenga al cobrar (art. 75.Dos LIVA), no al terminar el alquiler.
- **En otro caso** → la fecha de finalización, con su explicación.
- **Anticipo parcial** → no mueve la fecha, pero **avisa**: esa parte ya devengó
  el día que se cobró y no se devenga otra vez.

⚠️ **Los cobros se derivan de `payments`, no de `paymentSummary`**: el resumen es
una copia que se queda vieja y que no trae las fechas.

⚠️ **Lo que NO cubre, y no es un olvido:**

- **«Si se exige al entregar → esa fecha».** No hay ningún campo que diga qué se
  pactó, así que la aplicación no puede distinguir «exigible al entregar» de
  «exigible al finalizar». Por eso propone desde lo único que consta —cuándo se
  cobró— y deja que el operador la cambie. Inventarse esa certeza sería poner una
  fecha fiscal creíble y equivocada en un documento que no se puede corregir.
  Si algún día hace falta, lo que toca es **pactarlo en la reserva**, no
  adivinarlo aquí.
- **Las mensualidades.** No existen alquileres por meses en el modelo; cuando
  los haya, cada período tendrá su vencimiento y su factura.

Lo que pidió Dorel, para cuando se retome:

- Regla general: la fecha en que el precio resulta **exigible** según lo pactado.
- Pago al entregar → fecha de entrega. Pago al finalizar → fecha de fin.
- **Anticipo cobrado antes** → la fecha de cobro para ese importe, y no volver a
  contarlo en la factura final.
- Mensualidades → el vencimiento de cada período.
- Y **una explicación breve** de la fecha propuesta, para poder revisarla.

⚠️ **No usar la fecha de emisión ni la de devolución para todos los casos**, que
es justo lo que haría lo fácil.

---

## ✅ N-32 · Cuatro tandas de repaso — 11 y 12 de septiembre de 2026

Repaso pedido por Dorel antes de lanzar producción: estilos en escritorio y en
móvil, y las casuísticas de flota, colaboradores, pagos y devoluciones. Salieron
**unos treinta fallos**. Los que enseñan algo:

**Con dinero:**

- ⚠️ Se podía **devolver o retener más fianza de la cobrada**, y las dos cosas a
  la vez: devolver 300 y retener 300 de una fianza de 300 son dos operaciones que
  por separado parecen bien y juntas entregan el doble. Y el descuadre no salía
  por ningún sitio, porque una devolución no cuenta como ingreso.
- ⚠️ **Un vehículo con reservas se borraba**, aunque hubiera contratos firmados
  que acreditan haberlo alquilado.
- ⚠️ En la devolución, con cargos de 50 € y fianza 0, «A retener» y «A devolver»
  ponían los dos **0,00 €** — correcto y engañoso: el operador cerraba viendo
  ceros con 50 € sin cobrar. Es F-34 otra vez.
- **Cancelar una reserva con dinero ya cobrado** no decía nada.

**Estructurales:**

- ⚠️ **Dos declaraciones de `.invoice-row`** en el mismo SCSS: la segunda pisaba
  a la primera y con ella el media query de móvil dejó de aplicarse a nada.
  Facturas **desbordaba en horizontal** y el badge se montaba sobre el nombre.
- ⚠️ **Once nombres para «texto de ayuda»** (44 apariciones) y `.loading-state`
  usado 25 veces y declarado 20. Los genéricos pasan a `styles.scss`.
- La tarjeta de mantenimiento del panel usaba cuatro clases que nadie declaraba.

**Texto:** el calendario salía **siempre en español** —leía
`document.documentElement.lang`, que no lo escribe nadie—, «Septiembre **De**
2026», «1 días» en seis sitios, y una quincena de literales en castellano dentro
de plantillas, siete de ellos en las pantallas de entrega y devolución.

### Y dos herramientas, que es lo que queda

- **`npm run css:audit`** — clases que una plantilla usa y nadie declara,
  separando lo roto del ruido. De 26 hallazgos a 0; los revisados quedan
  anotados en el script con su motivo.
- **Medir el desbordamiento**, que se puede medir: las 14 rutas principales a
  390 px, ninguna desborda.

⚠️ **Lo que el barrido de texto NO encuentra:** «A retener» y «A devolver» se le
escaparon por empezar con una «A» suelta. Encuentra mucho, no lo encuentra todo.

---

## ✅ N-31 · El sobre de emergencia — 11 de septiembre de 2026

[emergencia.md](emergencia.md). Salió de la pregunta que ninguno de los dos
documentos se había hecho: **¿qué pasa si Dorel no está mañana?** No como teoría
dramática, como operación: alguien tiene que poder seguir alquilando coches y no
romper nada.

### Lo que encontró, que es peor que la falta del documento

Comprobado contra los dos proyectos: **`veltorent@gmail.com` es el único
propietario de Google Cloud y el único usuario de la aplicación, en desarrollo y
en producción.** Una sola cuenta para todo.

Si esa cuenta se pierde —no está, se bloquea, se pierde el móvil del segundo
factor— nadie puede entrar en la aplicación, restaurar una copia, parar la
facturación, renovar el certificado ni desplegar. El negocio se queda sin sistema
**y sin forma de recuperarlo**.

⚠️ **Un sobre que dice «entra en Firebase» a alguien que no puede entrar no sirve
de nada.** Por eso el documento abre con las tres acciones que solo puede hacer
Dorel y que no son programar: un segundo propietario en los dos proyectos, un
segundo administrador en la aplicación, y el `.p12` de la FNMT guardado **fuera**
de Google — está en Secret Manager, que vive dentro del mismo proyecto que se
puede perder.

### Lo que el documento aporta y no es evidente

- **Seguir alquilando en papel.** Contrato impreso firmado a mano, fotos del
  coche con el móvil, km y combustible anotados. Vale igual: lo que obliga es la
  firma y el texto, no que lo genere un ordenador.
- ⚠️ **No emitir una factura fuera de la aplicación. Nunca.** Consume un número
  que la aplicación volverá a usar, rompe la cadena de huellas de todas las
  siguientes, y no se arregla borrando porque una factura emitida no se borra. Si
  el cliente la pide y la aplicación no va, se le dice que se la envías luego.
- ⚠️ **Al parar los cobros, se cortan los que GENERAN y se deja vivo el que
  RECOGE.** Borrar `redsysNotificationWebhook` haría que un cobro ya cargado en
  la tarjeta no se registrara en ninguna parte — que es exactamente lo que costó
  un cobro real el 4 de septiembre.
- **Qué tiene que haber en el sobre de papel**, empezando por los códigos de
  recuperación del segundo factor, que son los que salvan cuando se pierde el
  móvil.

Falta producir **el contrato impreso en blanco** para el modo manual: hoy el
generador solo hace contratos de una reserva concreta.

---

## 📋 N-30 · RD 933/2021 · registro ante Interior — APARCADO por Dorel

⚠️ **Es una obligación que ya está corriendo, no un riesgo futuro.** Decisión de
Dorel del 11 de septiembre de 2026: se deja para más adelante. Queda escrito
para que sea una decisión y no un olvido.

El alquiler de vehículos a motor **sin conductor** está nombrado expresamente en
el RD 933/2021, exigible desde el **2 de diciembre de 2024** tras la entrada en
vigor formal de abril de 2022 y dos prórrogas.

| | |
|---|---|
| **Art. 5** | registro informático con los campos del **Anexo II** |
| **Art. 6.3** | comunicación **inmediata, y como máximo en 24 h** desde la reserva o el contrato |
| **Art. 6.4** | por procedimientos telemáticos |
| **Art. 4.2** | **hoja de servicios**, firmada por el arrendatario |
| **Art. 5.3** | conservación **tres años** desde que termina el servicio |

Sanción: infracción leve de la LO 4/2015 por carecer del registro o comunicar
fuera de plazo.

**Los datos ya los tenemos casi todos.** `Client` guarda documento, dirección,
fecha de nacimiento y carné con país, número y validez; `Vehicle` guarda
matrícula, color, **bastidor** y GPS; la reserva guarda recogida, devolución y
los conductores adicionales con su carné. Falta poco: **nacionalidad**, la hoja
de servicios como documento, y la comunicación en sí.

⚠️ **Y el art. 5.3 rompe el principio 2 de este proyecto.** Hoy la regla es «los
datos son desechables: se borran y se vuelven a crear», y las dos bases se han
vaciado enteras dos veces. Con esto encima, **una reserva no se puede borrar en
tres años**. Deja de ser una decisión de diseño.

De paso resuelve la política de retención que quedaba abierta: para el registro
de alquiler, el plazo lo da el propio decreto.

**Lo primero cuando se retome**: preguntar a la gestoría el alta en la plataforma
del Ministerio, y si **el contrato firmado que ya se genera puede valer como hoja
de servicios**. Si vale, la mitad del trabajo está hecha.

---

## ✅ N-29 · Un empleado no ve la cuenta de resultados — 11 de septiembre de 2026

Petición de Dorel: **un usuario que no sea administrador no puede ver
información financiera de la empresa.** Lo primero fue mirar qué veía de verdad,
no qué se suponía que veía.

### Lo que ya estaba cerrado

Informes, Gastos, Facturas y Colaboradores, en las tres capas: el menú no los
pinta, `permissionGuard` corta la ruta con un aviso, y `firestore.rules` deniega
las ocho colecciones del dinero a quien no sea administrador. Verificado con el
rol de empleado forzado: `/reports` devuelve al panel con «Tu rol no tiene acceso
a esa sección», y el menú pierde los cinco apartados.

### Lo que faltaba: el libro de cobros

Un empleado podía listar **todos** los cobros del negocio en `/payments`. No hay
totales en la pantalla, pero no hacen falta: con las filas delante, sumar el año
es cuestión de un rato — la misma cifra que `viewReports` protege, servida fila a
fila.

Decisión de Dorel: **que vea el módulo, pero no el histórico.** Sin
`viewPaymentHistory` la lista enseña solo lo **abierto** —`pending`, `partial` y
`failed`, que es con lo que se trabaja— y la pestaña «Cobrado» ni se ofrece,
porque saldría siempre vacía y un botón que no hace nada es un fallo. Los cobros
de una reserva o de un cliente concretos se siguen viendo en su ficha, que es
donde hacen falta. La regla vive en `payment-scope.util.ts`, con tests.

⚠️ **El recorte se aplica al cargar, no al filtrar.** Puesto en el filtro de la
pantalla, cambiar de pestaña volvería a enseñarlo todo.

### Y lo que hay que decir en voz alta

⚠️ **Esta restricción es interfaz, no seguridad, a diferencia de las otras
cuatro.** `payments` no se puede cerrar en `firestore.rules`: la ficha de la
reserva y la del cliente necesitan leer los pagos **cobrados** para su resumen, y
una regla no distingue si quien lee llegó desde una reserva o desde una consulta
suelta. Un empleado con la consola del navegador abierta puede listar los cobros
y sumarlos.

Lo que sí lo impide de verdad es que los **gastos** y las **comisiones** sean de
administrador en las reglas: sin ellos hay ingresos, no beneficio. Está escrito
en `firestore.rules`, en `permissions.util.ts` y en el guion de comprobación,
para que nadie vea `payments` abierto y lo tome por un descuido como el de
`invoices`.

### Lo demás que se miró, y por qué se queda

| Qué ve un empleado | Se queda porque |
|---|---|
| El importe pendiente de una reserva, en el panel | es el cobro que tiene que hacer hoy |
| El resumen de pagos de un cliente | es a quien está atendiendo |
| El coste de una reparación en la ficha del coche | decisión de Dorel: es quien lleva el coche al taller |
| Los recordatorios de Eventos | decisión del 10 de septiembre: es trabajo de su gente |
| La búsqueda global | solo mira clientes, vehículos, contratos y reservas |

Y se corrigió el rótulo del rol, que llevaba dos módulos sin actualizar: decía
«No ve informes ni gastos» cuando tampoco ve facturas ni colaboradores. **La
frase y el hecho se deciden juntos**, también aquí.

### Lo que queda por probar

⚠️ **Las reglas con una cuenta de empleado de verdad.** La pasada de hoy se hizo
con el rol forzado en memoria —que prueba la aplicación, no las reglas— y con
sesión de administrador, donde todo sale 200 y no prueba nada. Las ocho
colecciones usan el mismo `callerIsAdmin()` cuyo 403 sí quedó demostrado el 7 y
el 8 de septiembre para `expenses` e `invoices`, pero **eso es un argumento, no
una prueba**. Hace falta una segunda cuenta de Google dada de alta como
`employee` en el `authorizedUsers` de desarrollo y pasarle
[comprobar-reglas-financieras.js](comprobar-reglas-financieras.js). Bajar el rol
de la cuenta propia **no vale aquí**: `authorizedUsers` solo lo escribe un
administrador, así que después no habría forma de volver desde la aplicación.

---

## ✅ N-28 · La salud del negocio de un vistazo — 10 de septiembre de 2026

Informes deja de ser cuatro cifras de los últimos seis meses. El rango por
defecto va del 1 de enero a hoy, y encima se pintan el beneficio, la base
imponible, el IVA cobrado y las salidas; debajo, el año en curso contra el
pasado, el reparto por medio de cobro, los ingresos por coche, la ocupación de
la flota y los mejores clientes con sus días acumulados.

### Lo importante no es el panel: es la definición de «ingreso»

⚠️ **El informe anterior sumaba TODO pago cobrado sin mirar su tipo.** Una fianza
de 300 € cobrada y devuelta contaba **600 €** de «ingresos»: 300 al cobrarla y
300 al devolverla, porque la devolución también es un pago con importe. No daba
error, daba una cifra creíble y equivocada — con dinero, la peor clase de fallo,
y a partir de ahí todo lo demás mentía igual.

`analytics.util.ts` es ahora la única autoridad sobre qué cuenta:

| | ¿Ingreso? | Por qué |
|---|---|---|
| Señal, resto, cobro libre, cargo extra | **sí** | es dinero del alquiler |
| Fianza | **no** | es dinero del cliente en custodia |
| Devolución de fianza | **no** | y contarla lo inflaba por segunda vez |
| **Retención** de fianza | **sí** | esa no vuelve al cliente |

### Las bases no son la misma en todo, y se dice

Decisión de Dorel, por prudencia: **los ingresos y los gastos se cuentan cuando
el dinero se mueve; las comisiones, cuando se devengan** aunque no estén pagadas.
Mezclar dos criterios es legítimo mientras el número lleve al lado qué está
midiendo, y por eso la cifra grande tiene su explicación debajo en vez de
aparecer sola.

⚠️ **El beneficio se calcula sobre la base SIN IVA.** Restar gastos de un importe
con IVA sin quitárselo a los ingresos infla el resultado un 21 %. Y la base es
**estimada** —los cobros sin reserva y los cargos extra no tienen tipo propio—,
así que la pantalla lo dice: para lo fiscal están las facturas.

Lo pendiente de cobrar y lo pendiente de pagar a colaboradores van en su propia
franja, **fuera** del beneficio: es dinero que se espera, no que se tiene.

### Cuatro cosas que solo se vieron mirando la pantalla

Ninguna la coge un test, y las cuatro estaban en código que compilaba:

1. ⚠️ **El `viewBox` fijo de 720 encogía el texto a la mitad en un móvil.** Las
   etiquetas del eje salían a 5 px y el gráfico aplastado a la mitad de alto.
   Ahora el `viewBox` sigue al ancho real, así que un `font-size="10"` mide 10 px
   en los dos sitios — y en pantalla estrecha se enseñan **menos meses**, no los
   mismos más pequeños. Es recolocar en vez de esconder, aplicado a un eje.
2. ⚠️ **`<app-donut-chart>` es `display: inline`.** El elemento del componente es
   el que entra en la rejilla, no la figura de dentro: la celda se estiraba y la
   tarjeta no, así que dos gráficos uno al lado del otro acababan con la caja más
   corta flotando en su hueco.
3. **El desglose de salidas decía «0 + 0 + 0 €»** — tres cifras sin decir de qué,
   y el mantenimiento **no está en Gastos**: se lee de `vehicleMaintenance`, así
   que sin nombrarlo nadie sabe que cuenta.
4. **Los meses del eje estaban escritos en español dentro del componente.** Los
   da `Intl`, como el selector de países: son 36 cadenas que no hay que mantener.

Y una quinta de la misma familia: `LineChartComponent` traía `'Ver tabla'` como
valor por defecto de un `@Input`. Un literal en español dentro de un componente
compartido atraviesa el pipe sin cambios; ahora nace vacío y el botón no sale si
no se lo dan.

### Los gráficos son propios

Tres componentes en `shared/components/charts/`, sin dependencia nueva. Las
reglas que siguen, y que valen para cualquiera que se añada:

- **Un solo eje, siempre.** Dos escalas en un dibujo permiten hacer que dos
  líneas parezcan lo que uno quiera moviendo un cero.
- **Leyenda con dos o más series**, y tabla con los mismos números: un valor que
  solo se lee pasando el ratón no existe para quien imprime o usa el teclado.
- **La paleta se valida con el guion**, no a ojo. El candidato `#33B39E` falló la
  banda de luminosidad; `#20A48F` pasa. El conjunto final pasa contra el fondo
  oscuro (`#14181A`) y el claro.
- **Hueco de 2 px entre porciones, no una línea de borde.** El borde añade tinta
  que no es dato.

Se retira `core/reports/reports.service.ts`, que es donde vivía la suma
equivocada, y sus dos claves i18n huérfanas.

---

## ✅ N-27 · Filtrar las facturas — 10 de septiembre de 2026

Por año, por tipo —ordinaria, rectificativa, simplificada— y por rango de fechas.
`invoice-filter.util.ts`, con tests.

⚠️ **El «hasta» incluye el día entero.** Comparar contra la medianoche deja fuera
todo lo del día que se acaba de teclear, que es justo el día que uno busca. La
misma regla está en el filtro de comisiones y en el de Informes.

---

## ✅ N-26 · Colaboradores y sus comisiones — 10 de septiembre de 2026

Los agentes que traen clientes. **No tienen acceso a la aplicación**: son una
ficha, no un usuario. Se les asigna una reserva y nace la comisión sobre el
**neto pactado**, pendiente hasta que se paga en efectivo o por transferencia.

⚠️ **Esto es interno y no queda registrado fiscalmente en ninguna parte.**
Decisión de Dorel, dicha con esas palabras. No genera facturas, no toca
`payments` y no entra en la contabilidad: es su control de a quién le debe qué.

Tres cosas que salieron al construirlo:

- ⚠️ **El importe se puede cambiar a mano.** «A veces les pago más, a veces menos
  o redondeo para calcularlo más fácil». El porcentaje propone; lo que manda es
  lo que se decida, y queda anotado que se ajustó y en cuánto.
- ⚠️ **La comisión se anula si la reserva se cancela.** La comprobación miraba
  `status` en vez de `reservationStatus`, un campo opcional que en la práctica
  dejaba pasar una reserva cancelada. El campo pasó a ser obligatorio en el tipo:
  así el compilador lo exige en vez de fallar en silencio.
- **Las liquidaciones no son una colección.** Se derivan de las comisiones, como
  los eventos y como el resumen de pagos. Guardarlas sería una segunda fuente de
  verdad para el mismo euro.

Visibilidad: **los recordatorios los ve todo el equipo; los colaboradores, solo
Dorel.**

---

## ✅ N-25 · Eventos próximos — 10 de septiembre de 2026

La pantalla que faltaba para N-21. Mezcla en una sola lista las entregas, las
devoluciones, los mantenimientos que vencen, las facturas que se salen de plazo y
los **recordatorios a mano** —pagar una deuda, apuntar un cobro en efectivo,
comprar ambientadores, limpiar coches, pagar incentivos—. Horizonte de 7 días por
defecto, estrechable a hoy y ampliable a un mes.

⚠️ **No hay colección `events`.** Todo se deriva de lo que ya existe, así que un
evento no puede quedarse viejo: desaparece cuando desaparece su causa. Lo único
que se guarda son los recordatorios, porque esos no se derivan de nada.

⚠️ **Lo vencido entra siempre**, sea cual sea el horizonte. Un mantenimiento que
venció hace tres días no deja de hacer falta porque el filtro diga «hoy».

---

## ✅ N-24 · El correo de las 9:00 — 10 de septiembre de 2026

`sendDailyDigest`, programada a las **9:00 de la mañana del día anterior**, con lo
que hay que preparar para mañana. Decisión de Dorel: a las 20:00 es muy tarde, y
si hay que hacer algo antes ya no da tiempo.

- **Si no hay nada, no se manda correo.** Un resumen diario que llega vacío se
  deja de leer, y entonces tampoco se lee el día que trae algo.
- **La zona horaria es Madrid, no UTC.** «Mañana» calculado en UTC se equivoca de
  día durante dos horas cada noche en verano.
- Los plurales van con clave propia: «2 devoluciónes» y «1 DÍAS» salieron los dos.

⚠️ **Encontró un fallo que llevaba desde el 8 de septiembre**: la ITV programada
no aparecía porque su fecha se guardaba **como texto** (`"2026-09-11"`) en vez de
como fecha. Lo cazó `npm run build` —la comprobación de plantillas—, **no**
`tsc --noEmit`. Los mantenimientos de producción guardados así siguen invisibles
hasta que se vuelvan a guardar.

---

## ✅ N-22 · La remisión a la AEAT, probada contra preproducción — 9 de septiembre de 2026

Emitir y remitir quedan **separados**: `issueInvoice` no llama a la Agencia, y el
envío reintenta por su cuenta desde `sweepVerifactuRecords` cada cinco minutos.
Una factura se emite aunque el servicio esté caído; un envío que solo ocurre al
pulsar un botón depende de que alguien se acuerde, y la norma pide remisión
inmediata.

**Probado contra `prewww1.aeat.es`, no simulado.** El certificado de representante
de la FNMT autentica **desde la Cloud Function** —que es lo que entrar en la sede
con el navegador no demuestra—, las facturas se aceptan con su CSV y la sede
responde «Encontrada» al cotejar el QR. El barrido programado remitió una factura
**él solo**, sin que nadie pulsara nada.

### Los cuatro fallos que encontró, y por qué ningún test podía cogerlos

En los cuatro el XML era **válido contra el esquema oficial** y lo que estaba mal
era qué significaba el campo. Es el patrón a recordar: validar contra el `.xsd` no
prueba casi nada.

1. **NIF-IVA extranjero en el campo `NIF`** (error `1100`). `NIF` es solo para
   identificadores españoles; el resto va en `IDOtro` con su país y tipo. El test
   que lo cubría usaba un NIF **español** como destinatario de una entrega
   intracomunitaria — una combinación que no existe en la realidad, y por eso
   pasaba mientras la realidad fallaba.
2. **Falta el país** cuando el identificador no es un NIF-IVA (error `1111`). El
   esquema lo declara opcional y el servicio lo exige. Afecta al caso **más
   común** de un alquiler: un turista con pasaporte. Ahora lo pide el formulario
   antes de consumir número, porque después no tiene arreglo.
3. **El registro estaba congelado dentro de una factura inmutable**, así que un
   registro rechazado no se podía corregir **nunca**: arreglar el código no servía
   de nada y la cadena se quedaba muerta. Ahora se **reconstruye al enviar** y la
   huella se **comprueba**, no se copia.
4. **El QR medía 21,9 mm** y el art. 21 lo fija entre 30×30 y 40×40, con el rótulo
   «QR tributario:» encima y la frase debajo, ambos a tamaño igual o superior al
   resto de datos de la factura. Faltaba todo eso.

Y uno más, que salió al reenviar una factura ya registrada: la respuesta de
**duplicado no trae CSV**, y escribir ese vacío **borraba el acuse** de la
remisión buena.

### Lo que queda de la prueba

- [x] Escanear el QR con un **móvil sobre papel impreso**. *(17 sep 2026, dado
      por hecho por Dorel)* Es lo único que prueba el tamaño: un lector por
      software descifra el símbolo aunque esté fuera de norma, así que el test
      mide milímetros, no descifra.
- [ ] Una **rectificativa por sustitución** (`S`) y una con **inversión del sujeto
      pasivo** (`S2`). Validan contra el esquema; falta mandarlas.

### Y una decisión pendiente de Dorel

⚠️ **Una factura con un NIF-IVA que la AEAT no reconozca no se puede remitir
nunca.** El identificador se valida por formato, pero no se consulta **VIES**, que
es lo que sostiene de verdad la exención del art. 25. Si el número no está
registrado, la factura sale bien, el registro se rechaza y esa factura se queda
sin remitir para siempre — porque no se puede editar. Pasó en desarrollo con
`2026/0002`. La opción es consultar VIES **antes** de emitir; está sin decidir.

---

## 📋 N-23 · Producción todavía no factura, y ahora lo dice — 9 de septiembre de 2026

⚠️ **El CI despliega hosting, no functions**, así que producción tenía el frontend
nuevo llamando a functions que allí no existían: «Emitir declaración» sin
`issueComplianceDeclaration`, y un error al consultar la remisión. Un botón que no
hace nada es un fallo, y un error donde no hay avería manda a buscar lo que no
está roto.

Debajo había un hecho que no estaba escrito en ninguna parte: **producción todavía
no emite facturas**. Ahora es explícito, `VELTO_INVOICING_ENABLED` en
`functions/.env.<proyecto>`.

⚠️ **No es lo mismo que `VELTO_VERIFACTU_ENABLED`.** Aquella dice si los registros
se **remiten**; esta, si la aplicación **emite** facturas en este entorno. Son dos
interruptores y **dos decisiones separadas**, las dos de Dorel.

Y no se deduce de que falte la function: un callable ausente devuelve un error, y
un error significa «algo va mal», no «esto aún no toca».

**Desplegado a producción** ese mismo día, lo que no escribe facturas:
`generateInspectionReport` —al que el contrato de producción **ya remite cuatro
veces**—, `generateReceipt`, `generateProforma` y `getComplianceStatus`. Y
`documentLink`, que estaba **obsoleto** allí: no conocía los prefijos del parte ni
del recibo, así que sus enlaces cortos habrían dado 404 nada más generarlos.

### Lo que falta para facturar en producción, en orden

1. Confirmar que **el 1 de enero de 2027 sigue en pie** — ya se aplazó una vez— y
   que las especificaciones de `docs/aeat/` siguen siendo las vigentes.
2. `VELTO_INVOICING_ENABLED=true` y desplegar `issueInvoice` e
   `issueComplianceDeclaration`.
3. **Emitir la declaración responsable** antes de la primera factura.
4. `VELTO_VERIFACTU_ENABLED=true` con `ENV=live` y desplegar las cinco de la
   remisión.

⚠️ El paso 2 es el **punto de no retorno** de `invoices`: la primera factura
emitida no se puede borrar ni editar.

---

## ✅ N-21 · Avisos con antelación — propuesto el 8, hecho el 10 de septiembre de 2026

**Resuelto por las dos vías a la vez**, que era la condición: el correo de las
9:00 (N-24) y la pantalla de Eventos próximos (N-25). Lo que sigue es el
planteamiento original, y las cuatro decisiones que había que tomar quedaron
tomadas así: se ve **en los dos sitios**, el horizonte por defecto es de 7 días y
se estrecha a hoy desde la propia pantalla, lo calcula una **function programada**
para el correo y la pantalla para lo que se mira en vivo, y no se guarda nada de
«ya avisado» porque no hay lista que marcar como leída — el aviso desaparece
cuando desaparece su causa.

⚠️ **Sin esto, el mantenimiento a futuro está muerto.** Es de Dorel y es
exacto: se puede programar «ITV en 7 días» o «cambio de aceite en 5», y hoy
**no hay ningún sitio donde eso aparezca** hasta que alguien entra a la ficha
del coche a mirar. Un recordatorio que no recuerda nada es un campo de
formulario, no una función.

Y no es solo el mantenimiento. La misma pieza sirve para lo que ya existe y
tampoco avisa:

| Qué vence | Cuándo hay que saberlo | De dónde sale |
|---|---|---|
| Mantenimiento programado | `nextDueDate` a N días | `vehicleMaintenance` |
| Próxima revisión por km | `nextDueKm` cerca del `currentKm` | `vehicleMaintenance` + `vehicles` |
| **Factura fuera de plazo** | destinatario empresa y pasa del día 16 del mes siguiente | `invoices` + `reservations` |
| Contrato sin firmar | entrega mañana y `contractStatus` no es `signed` | `reservations` |
| Fianza sin resolver | reserva devuelta hace días con fianza retenida | `payments` |
| Cargos extra sin cobrar | reserva cerrada con `extrasPending` | `payments` |

### Lo que hay que decidir antes de programar

1. **Dónde se ve.** Tres opciones y no son excluyentes: una tarjeta en el
   panel, una campana con contador en la cabecera, y un email diario. La
   tarjeta es la barata y la que resuelve el 80 %; la campana obliga a decidir
   qué es «leído»; el email necesita una function programada.
2. **Con cuánta antelación**, y si es configurable en Ajustes. Siete días para
   una ITV y dos para un contrato sin firmar no son el mismo aviso.
3. ⚠️ **Quién lo calcula.** Si lo hace el frontend al abrir el panel, un aviso
   solo existe si alguien entra — que es justo el problema que se quiere
   resolver. Un aviso de verdad necesita una **Cloud Function programada**, y
   entonces hay que decidir dónde se guarda lo ya avisado para no repetirlo.
4. **Qué NO es un aviso.** Todo lo que ya se ve en la pantalla donde se
   trabaja. Duplicarlo en una lista de avisos hace que la lista se ignore, y
   una lista de avisos ignorada es peor que no tenerla.

⚠️ **Lo que no se puede hacer es la mitad**: una tarjeta en el panel que solo
mire mantenimientos deja fuera las facturas fuera de plazo, que son las que
tienen sanción —el 2 % del importe—. Por eso va como tarea propia y no colgada
de otra.

---

## ✅ N-20 · Recibo de cobro — 8 de septiembre de 2026

Lo que Dorel hacía a mano en Word cuando alguien le daba la señal. Estaba
planificado en la fase 1 de facturación y se había quedado fuera; el detalle
completo —decisiones, diseño y fallos— está en
[facturacion.md](facturacion.md#-fase-1--recibo-de-cobro--construido-el-8-de-septiembre-de-2026).

Botón **Recibo** en cada fila de pago con dinero cobrado, en la ficha de la
reserva y en la del pago —que es la única puerta de un **cobro libre**, porque
sin reserva no hay otra pantalla desde la que llegar—.

Tres cosas que conviene no repetir:

1. ⚠️ **Un identificador que ya es secreto en un sitio no se reutiliza como
   dirección en otro.** El enlace corto del recibo lleva un id aleatorio y no el
   del pago: ese id es el secreto de `/pay/:paymentId`, y quien tuviera el
   enlace de pago reenviado se habría bajado un PDF con el nombre del cliente.
2. ⚠️ **Las condiciones sobre dinero necesitan mirar la dirección, no solo el
   importe.** Una devolución de fianza tiene `paidAmount` mayor que cero, así
   que «solo si se ha cobrado algo» la dejaba pasar — y el recibo habría dicho
   «recibido de» sobre dinero que salió.
3. ⚠️ **Los tests de maquetación siguen sin comprobar que el texto sea cierto.**
   Los tres fallos del PDF —la etiqueta que no se pintaba, el concepto repetido
   y el pendiente colocado como un sumando— pasaron los cuatro invariantes.
   Ahora hay dos tests de **contenido** sobre el recibo: que el aviso de «no es
   una factura» esté impreso y que no haya ni un desglose de impuesto.

Probado en desarrollo con cobros reales: señal de 50 € en efectivo, fianza
cobrada a medias por transferencia y el mismo recibo en rumano.

⚠️ **Desplegado solo en desarrollo**, como el resto de facturación. Producción
sigue con trece functions.

---

## ✅ N-19 · Cuatro temas — 8 de septiembre de 2026

El oscuro se volvió **casi negro** (`#0B0F0E`) al adoptar la rampa del design
system, y Dorel lo dijo claro: cansa la vista. En vez de retocarlo —y dejar a
medias a quien sí lo prefiera— se abrió la elección a cuatro paletas: `light`,
`dark`, `forest` (intermedio verdoso) y `ocean` (intermedio azulado, que es la
rampa slate que la aplicación tenía antes).

Selector en **Ajustes › Apariencia**, con cada muestra pintada con **sus propios
colores en duro**: con `var(--bg-card)` las cuatro saldrían idénticas, que es lo
que hace inútil un selector de paletas.

Dos cosas que no son evidentes:

- ⚠️ **`isDark()` significa «fondo oscuro», no «tema dark».** Con tres temas
  oscuros, preguntar `theme() === 'dark'` habría dejado el logo negro sobre
  fondo negro en `forest` y en `ocean`.
- ⚠️ **La clase `dark` se mantiene en los tres oscuros** y las nuevas solo
  redefinen superficies encima. Es la clase que ya usan decenas de reglas de
  componente y la que lleva el `color-scheme: dark` del que dependen los
  desplegables y los calendarios nativos.

Los cuatro superan 4,5:1 en todos los pares; el más justo es el verde de marca
sobre `ocean` (4,71), que es el que la aplicación ya tenía.

---

## 📋 N-18 · Facturación desde la reserva — aprobado el 8 de septiembre de 2026

Dorel hace hoy las facturas a mano en Word y quiere emitirlas desde la reserva.
**Es la siguiente tarea grande**, y trae dos condicionantes que él mismo señaló:
una numeración válida que no dé problemas al modificar, y dejar el sistema
preparado para **VeriFactu**.

El análisis completo está en **[facturacion.md](facturacion.md)**: marco legal
contrastado con el BOE y la sede de la AEAT, las cinco decisiones —**ya tomadas
el mismo día**— y el plan en tres fases.

Decidido: numeración **`2026/0001`**, emisión **en cualquier momento y solo a
petición**, forma de pago según lo que quede pendiente, y modalidad
**VERI\*FACTU** con envío a la AEAT.

⚠️ **El alcance creció el mismo día** y ya no es «una factura de la reserva»:
son **cinco documentos**, y solo dos son fiscales —factura y rectificativa—.
Los otros tres (proforma, recibo de cobro y el presupuesto que ya existe) **no
llevan numeración fiscal ni entran en VeriFactu**, y esa separación es lo que
los hace baratos. Además la factura **no cuelga de la reserva**: Velto tiene
varios CNAE y factura también ventas de coches, limpiezas y cambios de aceite.

Los tres titulares del análisis:

- ⚠️ **Le aplica el 1 de enero de 2027**, no el 1 de julio: VELTO MOBILITY es una
  S.L. y tributa por Sociedades. Menos de cuatro meses.
- ⚠️ **La huella SHA-256 encadenada es obligatoria en las dos modalidades** de
  VeriFactu, no solo en la que envía a la AEAT. Hay que encadenar desde la
  primera factura o la cadena arrancará en 2027 sobre un histórico que nadie
  puede acreditar.
- ⚠️ **Con las facturas se acaba la regla de «los datos son desechables»**. Una
  factura emitida no se borra ni se edita: se rectifica. La colección `invoices`
  será el primer dato de la aplicación que no se puede tirar.

Su pregunta sobre emitir con fecha pasada tiene respuesta y es cómoda: **no se
retrodata la expedición, se consigna la fecha de la operación**, que puede ser
anterior. Su factura de ejemplo ya lo hace bien —expedida el 10/08 para un
periodo 01/06–01/08— sin saber que estaba usando la figura correcta.

---

## ✅ N-17 · Parte de entrega y de devolución — 8 de septiembre de 2026

⚠️ **Cambió de forma antes de construirse, y el cambio es de Dorel:** en vez de
hacer que el cliente firme el parte, **se quitan del contrato las frases que
obligan a firmarlo**. Su razón, literal: *«es molesto para el cliente ponerle
que firmar tanto»*. Con una cuadrilla de cuatro conductores —que es el caso real
del negocio— la cláusula 2 pedía seis firmas seguidas en un móvil, de pie en la
calle.

Lo que **no** se podía quitar es la remisión al parte: el kilometraje y el
combustible de salida no caben en el contrato, que se firma **antes** de la
entrega. Así que se hicieron las dos mitades a la vez:

1. **Cuatro remisiones reescritas**, en tres idiomas: fuera «que ambas partes
   firman», «firmado por las partes» y «firmar el parte de entrega»; dentro, que
   el parte se **documenta con fotografías**, lo conserva el arrendador y se
   pone a disposición del cliente **a su solicitud**.
2. **El parte existe**: `generateInspectionReport`, con enlace corto
   `/d/i{id}`. Entrega y devolución, en los tres idiomas.

⚠️ **Se cambia prueba por comodidad, y conviene saberlo.** La firma del cliente
es lo que hace difícil discutir un cargo. Sin ella, lo que sostiene el cobro de
combustible, kilómetros y dotación son **las fotos con su fecha** y el propio
parte. Es coherente con lo que Dorel ya había decidido —no penalizar a
familiares y socios— y es una decisión de negocio, no técnica.

**No se manda solo**: el operador copia el enlace cuando el cliente lo pide.

### Tres fallos que solo se vieron mirando el PDF

- **En la devolución salía «Sin marcar: identidad del cliente verificada, fianza
  depositada, contrato firmado…»**, que son comprobaciones de la entrega. El
  parte venía a decir que no se había identificado al cliente. El checklist se
  filtra ahora por fase.
- **«Arrendatario: —» y el vehículo en blanco**: no toda inspección guardó sus
  snapshots. Se respaldan con los de la reserva.
- **La primera redacción remitía a la sección «Conductores adicionales»** y el
  PDF la titula «Conductores **autorizados** adicionales», y solo la imprime si
  hay alguno. Es el mismo fallo que N-17 venía a arreglar, cometido al
  arreglarlo. Ahora remite al contrato entero.

⚠️ Los contratos ya firmados **conservan su texto**: el PDF está sellado y cada
contrato vale con las cláusulas que tenía el día de la firma. El texto nuevo
rige para los que se generen a partir de ahora.

---

## 📋 N-17 (planteamiento original) · Parte de entrega firmado — aprobado el 8 de septiembre de 2026

Aprobado por Dorel el mismo día, **con un requisito que cambia el diseño**:

⚠️ **La firma es opcional y la decide el agente.** No todos los clientes son
iguales: a un familiar o a un socio no se le penaliza por un rasguño ni por
traer el depósito vacío. La firma existe **para cuando el cliente no es de
fiar**, y quien lo determina es quien entrega el coche.

Eso descarta hacerla obligatoria en el workflow. El parte se puede completar sin
firma —y entonces vale como registro interno con fotos— o con firma, y entonces
es el documento al que el contrato remite cuatro veces.

⚠️ **Y ese es el motivo por el que esto es urgente**: N-14 arregló tres cláusulas
que remitían a datos inexistentes **haciéndolas remitir al parte de entrega**, un
documento que no existe. El contrato dice hoy «el parte de entrega, que ambas
partes firman y que forma parte inseparable de este contrato» y ese parte no se
genera, no se entrega y no se firma. Se cambió «remite a una sección vacía» por
«remite a un parte que nadie firma», que es más sutil y no mejor.

Lo que cuelga de él son los tres cargos que se cobran de la fianza: combustible
no repuesto, kilómetros extra y dotación faltante.

Piezas que ya existen: `signature-pad`, el `PdfBuilder` y las fotos de la
inspección. Falta la firma en el modelo `Inspection` y el PDF del parte.

---

## ⛔ Descartado o aplazado por Dorel — 8 de septiembre de 2026

- **Dos operadores reservando el mismo coche**: no se aborda. «No será el caso de
  duplicar reservas a milisegundos.» Queda la mitigación actual.
- **Croquis de daños**: no hace falta, se usan fotos.
- **Cobro desde el móvil**: lo prueba él con el primer caso real en producción.

---

## ✅ F-36 · El presupuesto decía que los precios incluían IVA — 7 de septiembre de 2026

Encontrado **mirando un presupuesto real recién generado en producción**, no
leyendo código: el pie decía «Los precios incluyen IVA al tipo vigente en la
fecha de emisión» tres líneas debajo de un desglose que decía lo contrario.

```
BASE IMPONIBLE      165,00 €
IVA (21 %)           34,65 €
TOTAL ALQUILER      199,65 €

Los precios incluyen IVA al tipo vigente…     ← falso
```

El mismo documento afirmaba que 55 €/día ya llevaba impuesto **y** le sumaba un
21 % encima. Un cliente que discuta el importe tiene el argumento impreso y
firmado por la empresa.

Es un resto de cuando la tarifa era con IVA incluido, convención retirada el 28
de agosto de 2026 junto con `tariffIncludesVat`. **La aritmética se corrigió y la
frase que la describe se quedó** — que es la forma más silenciosa en que
sobrevive una convención vieja: no falla ningún test, no rompe ninguna cifra, y
solo se ve leyendo el documento como lo lee un cliente.

Ahora dice las dos cosas que hacen falta y no se contradicen: **el precio por día
se indica sin IVA** y **el total indicado es el importe final a pagar**.
Corregido en los tres idiomas y desplegado en los dos entornos.

⚠️ **La lección, que ya es la tercera vez**: el contrato no puede remitir a un
dato que no imprime, y un documento no puede describir una aritmética que no
hace. Los tests de maquetación comprueban que el texto **quepa**, nunca que sea
**cierto**. Eso solo lo ve alguien leyendo el PDF.

---

## Ciclo completo en producción — 5 de septiembre de 2026

Recorrido entero con datos reales, **dejado montado en producción** para que
Dorel lo revise: conciliación del euro cobrado → contrato → firma del cliente →
sellado FNMT → verificación por QR → email → entrega → devolución con daños →
mantenimiento → cierre.

Lo que quedó verificado de verdad:

| | |
|---|---|
| Liquidación del pago sembrado | una sola fila «Pagado», sin duplicar (M-14) |
| Sellado FNMT en producción | `digitallySealed: true` |
| Huella del contrato | `be2ed32a…` coincide **al byte** con el PDF de Storage |
| Página `/v/:codigo` | verifica sin filtrar un solo dato personal |
| Enlace de firma | sale con el dominio propio, no con `.web.app` |
| Validación de formularios (M-42) | tres campos en rojo, mensaje y resumen |
| Mantenimiento sin próxima revisión | **aparece** en la ficha del coche (M-40) |
| Gastos | lee el coste del mantenimiento sin duplicarlo |
| Km del vehículo | 25.000 → 25.350 tras la devolución |

Y tres fallos que solo se ven recorriéndolo. Los tres están arreglados; los dos
de frontend necesitan que subas la rama.

### ✅ F-33 · El cliente veía el correo de desarrollo al firmar

El pie de la pantalla pública de firma decía **`reservas@veltorent.com`** en
producción, justo debajo del botón de firmar — mientras el contrato adjunto
traía `reservas@veltomobility.com`. Dos correos distintos en el mismo trámite,
y el equivocado en el sitio donde el cliente decide fiarse.

La causa es de las que se repiten: el dato estaba **escrito a mano en la
plantilla**, y su respaldo (`BRAND_CONFIG.email`) tampoco valía, porque
`brand.config.ts` se compila dentro del bundle y **la app se construye igual
para los dos entornos**. El correo sí cambia por entorno, y vive en
`functions/.env.<proyecto>`.

Ahora lo sirve `getContractForSigning` junto al resto de la vista. Verificado
contra las dos functions desplegadas:

```
prod -> marca: VELTO MOBILITY | correo: reservas@veltomobility.com
dev  -> marca: VELTO MOBILITY | correo: reservas@veltorent.com
```

`brand.config.ts` se queda con un aviso encima: **es la referencia de la marca,
no una fuente para lo que ve el cliente**.

### ✅ F-34 · Se podía cerrar un alquiler debiendo 145 € sin un solo aviso

La devolución generó tres cargos —combustible 15 €, limpieza 10 €, daños 120 €—
que nacieron **Pendientes**, como debe ser (M-33). Pero:

1. La tarjeta del resumen decía **«CARGOS EXTRA · 0,00 €»** con las tres filas
   sumando 145 € tres líneas más abajo. Enseñaba `extrasTotal`, que es lo
   **cobrado**. Un cero que significa «aún nada cobrado» y otro que significa
   «no se debe nada» se pintaban igual.
2. `canCloseReservation()` mira estado, inspección, resto y fianza —**no los
   cargos extra**—, así que el botón cerró la reserva sin decir nada.

Juntos hacen que el alquiler desaparezca de la lista de trabajo con la deuda
viva y la pantalla afirmando que no hay cargos. Es exactamente cómo se pierde
ese dinero.

Arreglado en las dos mitades: el resumen expone `extrasRequired` (devengado) y
`extrasPending`, la tarjeta enseña lo devengado con un aviso ámbar de lo que
falta, y cerrar con cargos pendientes **pregunta primero, con el importe
delante**. Tres tests nuevos fijan la distinción.

⚠️ **No bloquea el cierre, y es deliberado**: reclamar un cargo puede llevar
semanas y la agencia necesita cerrar la operación mientras tanto. Lo que no
puede es no enterarse. Si prefieres que bloquee, se cambia en una línea.

**Y el arreglo tuvo una segunda mitad, que solo apareció al verificarlo.** Con
el código nuevo desplegado, la ficha **seguía** diciendo «0,00 €»: los getters
leían `paymentSummary`, que es una **copia desnormalizada** guardada en la
propia reserva, y esa copia se había escrito antes de que los campos
existieran. El dato estaba —`totalPending: 145`—, pero los dos campos nuevos no.

Es la trampa de fondo de cualquier copia: se queda vieja y nadie se entera,
porque no falla, responde `0`. Arreglado por los dos lados:

- La pantalla **deriva de `payments`**, que es la fuente de verdad declarada del
  dinero, usando la misma función que produce la copia. Así no puede
  contradecir a los pagos por mucho que la copia vaya con retraso.
- La reconciliación de M-32 **compara también estos dos campos**. Antes no
  detectaba nada porque todo lo demás cuadraba, así que la copia se habría
  quedado incompleta para siempre —y con ella cualquier otra pantalla que la
  lea.

No es un parche para datos viejos: es dejar de depender de una copia para algo
que la fuente sabe responder.

**Verificado en producción el 5 de septiembre de 2026**, las dos mitades: la
ficha enseña «CARGOS EXTRA · 145,00 € · Pendiente de cobro: 145,00 €», y la copia
guardada se puso al día sola en la primera visita (`extrasRequired: 145`,
`extrasPending: 145`). Una segunda visita **no** volvió a escribir —el
`updateTime` no se movió—, así que la reconciliación converge y para, que es lo
que su comentario promete y nadie había comprobado.

⚠️ Al verificar F-35 el botón salió **todavía apagado**: era el chunk lazy viejo
en la caché del navegador, no el despliegue. Con recarga forzada, correcto. Al
comprobar un cambio de frontend recién subido, fuerza la recarga antes de
concluir que no ha llegado.

### ✅ F-35 · El botón de mantenimiento estaba apagado, con la validación ya escrita

`vehicle-maintenance-form` **ya tenía** las tres piezas de M-42 —`FieldProblems`,
`<app-form-error>`, `submitted`— y no servían de nada: el botón llevaba
`[disabled]="saving || !form.title.trim()"`, así que con el formulario vacío no
se podía pulsar y el mensaje no llegaba a aparecer nunca.

Es el fallo que M-42 vino a quitar, sobreviviendo **dentro** del componente que
lo arreglaba. Ahora solo se apaga mientras guarda.

Barrido del resto: los demás `[disabled]` con condición son guards de workflow o
de permisos, y esos sí llevan su razón escrita al lado. Este era el único.

✅ **El email del contrato firmado llegó** (confirmado por Dorel el 5 de
septiembre de 2026). Con eso queda probado en producción todo lo que rodea a
Resend: el secret está puesto, `veltomobility.com` **está verificado** como
dominio remitente y el adjunto sale con el correo bueno.

### Pendiente de que lo mires tú

- **M-45**: la pantalla de contrato **no enseña el código de verificación**. Si
  un cliente llama leyendo el `VLT-…` de su papel, el operador no puede buscarlo
  desde la aplicación. Hoy solo está dentro del PDF y en Firestore.

Datos que quedan en producción, para borrar cuando empieces a usar la
plataforma de verdad: vehículo `BW8A1BR7ZB4ioHD4BkZJ` (Renault Clio 0001PRB),
cliente `dukWvwIQwJojo5rZEPw9`, reserva `KPPlsVPWUiZShOH06Fdv` con su contrato
`C-KPPLSV-2026` (código `VLT-7M63-EE55-THDK`), cuatro pagos y un mantenimiento.

---

## ✅ F-32 · Un cobro real que la aplicación no registró *(4 sep 2026)*

**Un pago de 1 € en producción se cobró y la reserva siguió diciendo «pendiente».**
No fue Redsys: el aviso llegó, con su firma válida, a las 22:06:50. Lo que el
log dijo fue nuestro:

```
No payment found for order { order: '93247C7C67BC' }
```

El pago existía. Lo que ya no existía era ese pedido.

**La causa.** `prepareRedsysCheckout()` generaba un pedido nuevo **en cada
llamada** y lo sobrescribía en el documento. Hasta ahí, defendible: lo llamaba
solo el botón del operador. Pero desde que existe la pantalla pública
`/pay/:id`, la llama también `getPaymentCheckout` — y esa pantalla es la que el
cliente refresca **para ver si su pago ya consta**. Cada mirada al estado
cambiaba la referencia del pago que estaba en vuelo.

La secuencia, con las horas del log:

| | |
|---|---|
| 21:45 | se crea el pago |
| ~22:05 | se abre el checkout → pedido `93247C7C67BC`, y con él se paga |
| 22:06:50 | Redsys avisa de `93247C7C67BC` → no lo encuentra → descartado |
| 22:13:55 | se reabre la pantalla → pedido `5678997A390A`, machaca al anterior |

Ni siquiera hacía falta refrescar en mitad del pago: basta con volver a la
pantalla, que es exactamente lo que hace quien acaba de pagar.

**Lo que se ha arreglado**, en tres piezas, porque las tres fallaron:

1. **El pedido se reutiliza** mientras nadie haya intentado pagar con él
   (`resolveOrder()`). Si ya llegó un aviso —una denegación— se emite uno
   nuevo: la pasarela rechaza un pedido ya procesado con SIS0051.
2. **Se guardan todos los pedidos emitidos** en `redsys.issuedOrders`, y el
   webhook busca ahí cuando el vigente no cuadra. Una carrera entre pantallas
   deja de costar un cobro.
3. **Un aviso sin pago al que aplicarse ya no se tira**: se guarda en
   `redsysOrphanNotifications/{pedido}`. Es lo que faltó anoche — el código de
   respuesta y el de autorización del cobro se perdieron con el `console.warn`,
   así que hoy no se puede saber desde aquí si aquel euro llegó a cobrarse.

Una denegación de un pedido superado se anota pero **no** marca el pago como
fallido: el cliente pudo ser rechazado con una tarjeta y estar pagando con otra.
Aprobado sí se aplica siempre, venga del pedido que venga: el dinero está cobrado.

Cubierto por tests (`resolveOrder`, `newOrder`) y verificado en producción: tres
consultas seguidas al checkout devuelven ahora el mismo pedido, y `arrayUnion`
no lo duplica.

⚠️ **Queda una cosa por cerrar, y es de Dorel**: mirar en el panel de Redsys si
el cobro de 1 € del 4 de septiembre (pedido `93247C7C67BC`, comercio `361040215`,
22:06) quedó autorizado. El pago `DTCCE0Phi2w0RaSdXdCm` sigue en `pending`.

**Lo que este fallo dice del resto.** El módulo de pagos estaba «probado de
extremo a extremo», y lo estaba: el cobro de 10 € del 31 de agosto se hizo desde
el botón del operador, la única vía que existía entonces. La pantalla pública
llegó después y reutilizó la misma función sin que nadie recorriera el flujo
entero desde el móvil de un cliente. Es el patrón de siempre —código escrito y
nunca ejecutado— pero esta vez con dinero: **una vía de pago nueva no está
probada hasta que alguien paga por ella y la aplicación se entera sola**.

---

## ✅ N-10 · Módulo de Gastos *(hecho el 4 sep 2026)*

Dejaba de ser un placeholder. Es la contraparte de Pagos: **lo que sale**.

**Decisiones de Dorel:**

- Un gasto se imputa **a un vehículo, a una reserva o a la empresa**. Los tres,
  no uno.
- **El mantenimiento se lee, no se duplica.** Una reparación se sigue
  registrando en `vehicleMaintenance` —que es donde además vive el aviso de la
  próxima ITV y de la próxima revisión por km— y Gastos suma su coste. Se
  descartó absorberlo, que habría costado esos avisos, y también dejarlos
  separados, que habría hecho que un cambio de aceite de 180 € estuviera en la
  aplicación y no en el total de gastos.

⚠️ **El IVA de un gasto se EXTRAE del total; el del alquiler se SUMA al neto.**
No es una incoherencia: en un alquiler el número que se negocia es el neto, y en
un gasto lo que tienes en la mano es una factura con su total. Por eso la
aritmética vive en `expense.util.ts` y no en `pricing.util.ts`, con la nota
escrita en los dos sitios. Confundirlas no da un error: da una cifra creíble y
equivocada.

**Lo construido:** modelo con snapshot de vehículo o reserva congelado,
`expense.util.ts` con **21 tests**, servicio, listado con totales y formulario
con desglose en vivo. Categorías distintas según a qué se impute —dieciocho en
un desplegable no las lee nadie— y **la multa propone 0 % de IVA**, porque es una
sanción repercutida y no un servicio, igual que la fianza del otro lado.

**Los totales no cuadran a propósito, y la pantalla lo dice.** El bruto incluye
el mantenimiento; la base y el IVA solo las filas que traen desglose, porque el
coste de una reparación se teclea como un importe suelto y suponerle un 21 %
sería fabricar una base imponible que la gestoría daría por buena. La tarjeta
pone «IVA soportado · sobre 1/3» en vez de enseñar tres números que no encajan.

**Probado en el navegador**, no solo compilado: gasto general de 121 € guardado y
releído desde Firestore con su desglose intacto, la multa poniendo el IVA a 0
sola, la validación rechazando un gasto de vehículo sin vehículo, y un
mantenimiento de 180 € apareciendo en la lista con su matrícula, su proveedor y
la etiqueta «Mantenimiento».

Falta por probar: gasto imputado a una reserva —no había ninguna tras vaciar las
bases— y la subida de la factura a Storage.

- [x] **M-40 · Un mantenimiento sin próxima revisión desaparecía de la ficha
  del coche.** *(4 sep 2026)*
  `getMaintenanceByVehicle` ordenaba por `nextDueDate`, y **Firestore excluye
  del resultado los documentos que no tienen el campo por el que se ordena**.
  Una reparación ya hecha y sin próxima revisión programada —el caso más normal
  de todos: un cambio de aceite que se paga y se olvida— se guardaba
  correctamente y la pestaña decía «Sin registros de mantenimiento para este
  vehículo».

  Llevaba ahí desde que existe el módulo. No se vio el 31 de agosto porque
  aquella prueba rellenó la próxima revisión. **Salió construyendo Gastos**: el
  mismo registro aparecía en la lista de gastos, leído de la misma colección, y
  no en la ficha del coche.

  El orden se hace ahora en memoria, por fecha de realización, próxima revisión
  o creación —la primera que exista— para que ninguna ficha pueda quedar fuera
  por no tener un campo.

---

## ⚠️ Revisar tras el cambio de IVA (27 ago 2026)

- [x] **Repasar las tarifas de los vehículos.** *(27 ago 2026 — decidido: no se
  tocan.)* Desde el 27 de agosto el `pricePerDay` es **neto** y el IVA se suma
  encima. Las tarifas no se han cambiado, así que **lo que se cobra por el mismo
  alquiler sube un 21 %**: 7 días a 50 €/día pasan de 350 € totales a
  350 € + 73,50 € = **423,50 €**.

  Decisión de Dorel: **se dejan como están**. La tarifa pasa a ser el precio
  neto que se negocia y el IVA va encima; el ingreso sube. No hay nada que
  programar.

- [x] **Comprobar una reserva antigua** después de desplegar. *(27 ago 2026,
  23:30 — hecho contra las functions ya desplegadas.)* Contrato regenerado de
  una reserva del 26 de agosto: 37,19 + 7,81 = **45,00 €**, los mismos números
  que antes. La dirección congelada en `tariffIncludesVat` aguanta.

## Prioridad alta

- [x] **M-1 · Un cliente `blocked` no bloquea nada.**
  `ClientTrustLevel` tiene `risk` y `blocked`, se muestran con color, y el
  workflow los ignora por completo: se puede crear una reserva a un cliente
  marcado como «no alquilar». Decidir si `blocked` impide crear la reserva o
  solo avisa con confirmación. Es la §10.1 del documento funcional.

  **Resuelto el 28 de agosto de 2026.** Decisión de Dorel: `blocked` **impide**
  crear la reserva, `risk` **solo avisa**. `canCreateReservationForClient()` y
  `clientTrustWarning()` viven en el workflow util, con 9 tests. La UI deshabilita
  el botón y explica por qué; el servicio rechaza la llamada igualmente.
  **Sin excepción de workflow**: la salida es cambiarle el nivel al cliente en su
  ficha, que queda registrado.

- [x] **M-33 · Los cargos extra nacían «pagados» sin que nadie los cobrara.** *(31 ago 2026)*
  Al completar la devolución, cada cargo se creaba con `status: paid` y
  `paidAmount = amount` — el código lo admitía en un comentario:
  `// assumed already paid`. Nadie había cobrado nada.

  Con 172,50 € de cargos contra 150 € de fianza, la reserva salía **PAGADA** y
  los 22,50 € de diferencia desaparecían. Con **fianza a 0** —lo normal en un
  cliente conocido— se daba por cobrado el cargo entero sin cobrar un céntimo.

  **Eran cuatro agujeros, no uno.** Los tres últimos aparecieron al tapar el
  primero:

  1. Los cargos nacen ahora `pending`, no `paid`.
  2. La retención de fianza los **liquida de verdad**, de mayor a menor y hasta
     donde alcance (`distributeRetentionAcrossCharges`, util puro con 5 tests).
     Lo que no cubre queda pendiente y se cobra con el botón de tarjeta.
  3. **`cancelUncollectedPayments` los cancelaba al cerrar la reserva.** Estaba
     pensado para limpiar filas sembradas que nunca se usaron; un cargo extra
     nace de un hecho —un daño, kilómetros de más— y es deuda del cliente. Sin
     esto, el arreglo solo cambiaba la etiqueta con la que se perdía el dinero.
  4. **`paymentStatus` solo miraba señal y resto**, así que una reserva con
     160 € de cargos sin cobrar seguía anunciándose como **PAGADA**. No se veía
     porque los cargos nacían pagados.

  **Verificado en el caso peor**, reserva con fianza a 0 y 160 € de cargos
  (120 daños + 40 limpieza):

  ```
  antes:  los dos cargos → «Pagado», reserva PAGADO, 160 € perdidos
  ahora:  los dos cargos → «Pendiente» con botón de cobro
          reserva PARCIAL, y siguen ahí después de cerrarla
  ```

- [x] **M-36 · No se podía cancelar una reserva confirmada.** *(31 ago 2026)*
  El botón «Cancelar reserva» salía **deshabilitado y sin explicar por qué**
  (`title=""`) en cuanto se cobraba la señal.

  Había **dos reglas contradictorias en el mismo fichero**: `canCancel()`, que
  copiaba la regla a mano y solo admitía `reserved`, y `canCancelReservation()`,
  que delega en el workflow —la única autoridad— y también admite `confirmed`.
  El template usaba la primera; el `title` lo pedía a la segunda, que no tenía
  nada que objetar, y por eso salía vacío.

  Es justo lo que CLAUDE.md prohíbe: duplicar reglas del workflow en un
  componente. Retirado `canCancel()`; el template usa el workflow. Verificado:
  se cancela una reserva confirmada, la señal cobrada se conserva como `paid` y
  el resto y la fianza pasan a `cancelled`.

- [x] **M-37 · El estado de un pago salía en inglés.** *(31 ago 2026)*
  Al cancelar una reserva, sus pagos aparecían como **`cancelled`** en crudo.

  `getPaymentStatusLabel()` resolvía contra `RESERVATION_PAYMENT_STATUS_LABELS`
  —el estado de pago **de la reserva**, que solo conoce `pending`, `partial` y
  `paid`— en lugar de `PAYMENT_STATUS_LABELS`, que es el de **un pago** y sí
  tiene `cancelled`, `failed` y `refunded`. Al no encontrar la clave caía al
  respaldo, que es el valor crudo. **La traducción existía desde siempre.**

  De paso se quitó un `| translate` redundante: el getter ya devuelve el texto.

- [x] **M-38 · La etiqueta del tipo de mantenimiento salía como clave.** *(31 ago 2026)*
  El formulario pintaba **`maintenance.type.oil_change`** sobre el desplegable.
  Dos errores en la misma línea: se construía la clave con el **valor
  seleccionado** en vez del nombre del campo, y las claves de
  `maintenance.type.*` están en camelCase (`oilChange`) mientras el valor llega
  en snake_case (`oil_change`), así que no resolvía nunca.

  Añadida `maintenance.fields.type` en los tres idiomas.

- [x] **M-39 · Los kilómetros de mantenimiento se guardan como texto.** *(1 sep 2026)*
  `performedAtKm` y `nextDueKm` acaban en Firestore como `"44200"`, mientras
  `cost` sí es número. Hoy no molesta porque solo se pintan, pero cualquier
  orden o comparación por kilómetros saldría mal: como texto, `"9000"` es mayor
  que `"44200"`. `nextDueDate` va también como cadena `"2027-08-31"` en vez de
  fecha; ordena bien por ser ISO, pero no es una fecha.

- [x] **N-7 · Excepciones de workflow, conectadas por fin.** *(1 sep 2026)*
  `buildWorkflowException()`, `hasWorkflowException()` y `canWithException()`
  estaban escritas y cubiertas por tests desde el principio, y **nadie las
  llamaba**. Se podían escribir excepciones en el modelo y el workflow las
  respetaba en teoría, pero ninguna pantalla las consultaba ni había forma de
  crear una: un cliente que firmaba en papel dejaba la entrega bloqueada sin
  salida, y el único arreglo era entrar a Firestore a mano.

  **Decisiones de Dorel:** admiten excepción **todos los pasos menos alquilar a
  un cliente bloqueado**, y basta con el **motivo escrito** que ya exigía
  `buildWorkflowException` (mínimo 3 caracteres).

  Lo construido:

  - `EXCEPTIONABLE_ACTIONS` en el workflow, que es donde vive la lista y donde
    queda escrito por qué `createReservationForClient` **no** está.
  - `ReservationService.addWorkflowException()`, que persiste con `arrayUnion` y
    el objeto ya limpio de `undefined` — el centinela no se puede limpiar
    después.
  - Las cinco decisiones de la ficha pasan por `canWithException()`, que es lo
    que hace que registrar una excepción sirva de algo.
  - Botón **«Saltar este paso»** bajo el motivo del bloqueo, visible solo cuando
    el paso está bloqueado, y con trazo discontinuo: es la salida de emergencia,
    no una alternativa al camino normal.
  - Tarjeta **«Pasos saltados»** con acción, motivo, autor y fecha. Solo aparece
    si hay alguna.

  **Verificado**: motivo vacío → rechazado con su explicación; con motivo → la
  entrega se desbloquea, la excepción aparece en la ficha y queda en Firestore
  con `action`, `reason`, `createdBy` y `createdAt`.

  El prefijo dinámico `workflow.` quedó registrado en `DYNAMIC_KEY_SETS`; el
  auditor lo detectó y falló hasta hacerlo, que es exactamente su trabajo.

- [x] **M-34 · El cargo por km extra: se avisa, no se rellena.** *(31 ago 2026)*
  El vehículo lleva `includedKmPerDay` y `extraKmPrice`, y la inspección conoce
  los km de salida y de entrada, pero el campo se dejaba a 0 sin más y la cuenta
  la hacía el operador a mano.

  **Decisión de Dorel, y el criterio es suyo:** el primer año **no se cobra** el
  kilometraje extra, para captar clientela. Y aunque se cobrara, prerrellenar el
  campo es peligroso — *«si se me olvida lo guardo sin querer»*—: un importe
  puesto por la aplicación acaba cobrándole al cliente algo que no querías
  cobrarle. Un texto no se guarda solo.

  Así que el campo **sigue a 0** y debajo aparece un aviso:

  ```
  Cargo por km extra  [ 0 ]
  ⓘ Sin cobrar. Exceso detectado: 600 km · 150,00 €
  ```

  La aritmética vive en `suggestExtraKmCharge()` (`pricing.util.ts`), con
  5 tests: el caso real, el límite exacto de los km incluidos, el kilometraje de
  entrada menor que el de salida —un error de tecleo no puede producir un cargo—
  y la ausencia de cualquier dato, que **no propone nada** en vez de inventar
  una cifra.

  Queda pendiente lo mismo para el **combustible**, que necesita antes un precio
  por depósito o por cuarto en la ficha del vehículo: ese campo no existe.

- [x] **M-35 · «Registrar cobro» nace en Señal con importe 0.** *(1 sep 2026)*
  Con la señal ya cobrada, el formulario sigue abriendo en `initial_payment` y
  a 0 €. Al elegir el tipo sí autocompleta el importe pendiente —eso funciona—,
  así que basta con que arranque en **el primer tipo que quede pendiente**.

- [x] **M-2 · `TranslateService` no cae al español.** *(1 sep 2026)*
  Si una clave falta en `ro.json`, el usuario rumano ve la clave en crudo aunque
  el español exista. Hoy la paridad está al 100 %, así que no se manifiesta,
  pero es un fallo latente de una línea. Añadir fallback a `es`.

- [x] **M-3 · Falta el índice compuesto de `inspections`.**
  `inspection.service.ts` consulta `reservationId ==` + `orderBy('createdAt')`,
  que exige índice compuesto y no está en `firestore.indexes.json`. La colección
  está vacía, por eso no ha saltado. Saltará en la primera inspección real.

  **Resuelto el 28 de agosto de 2026**, junto con M-12: el fichero entero estaba
  mal, no solo faltaba este índice.

- [x] **M-22 · Los secrets no llegaban a las functions que los usan.** *(29 ago 2026)*
  `sendSignedContractEmail` leía `process.env.RESEND_API_KEY` **sin declarar el
  secret** en las opciones del callable. En Cloud Functions v2 un secret que no
  aparece en `secrets: [...]` no se monta en el runtime: la variable sale
  `undefined` y la función abortaba con «Resend no está configurado» aunque el
  secret estuviera puesto. **El envío del contrato firmado por email no ha
  funcionado nunca en ninguno de los dos entornos.**

  Corregido: `defineSecret('RESEND_API_KEY')`, declarado en `secrets: [...]` y
  leído **dentro** del handler con `.value()` — en el módulo se evalúa antes de
  que el runtime resuelva los secrets (F-12).

  De paso, el remitente deja de ser un secret: `RESEND_FROM_EMAIL` no existía en
  ningún proyecto y era la dirección de la empresa duplicada. Ahora sale de
  `companyConfig().email`, igual que la razón social del asunto y de la firma.

  **Falta por tu parte:** crear `RESEND_API_KEY` en producción
  (`firebase functions:secrets:set RESEND_API_KEY --project prod`). Sin él el
  despliegue de producción **falla**, porque el secret ya está declarado.

- [~] **M-24 · El capitalizado escribe «Del» con mayúscula.** *(29 ago 2026)*
  «oficina arganda del rey» sale «Oficina Arganda **Del** Rey», porque
  `capitalizeWords()` no distingue preposiciones.

  **Descartado por Dorel el mismo día: «es insignificante el error».** No se
  toca. Si algún día se retoma, el arreglo es una lista de partículas que no se
  capitalizan salvo en primera posición, cuidando de no romper `dCi` / `TCe`,
  que sí están cubiertos por tests.

- [x] **M-25 · La dirección del cliente no se transforma.** *(29 ago 2026)*
  Es el único campo de texto que se guarda tal cual se teclea, aunque se imprime
  en el contrato como domicilio del arrendatario.

  **Decisión de Dorel: se queda como está, «a elección del cliente».** Una
  dirección lleva abreviaturas, números y códigos postales; automatizarla tiene
  más formas de salir mal que de salir bien.

- [x] **M-26 · La razón social se colaba donde tocaba la marca.** *(29 ago 2026)*
  `VELTO MOBILITY, S.L.` salía en el asunto del email, en el «Gracias por
  confiar en…» —con el punto doble de regalo, porque `S.L.` ya acaba en punto—,
  en la cabecera de los tres PDF, en sus metadatos y en la pantalla pública de
  firma.

  **Criterio de Dorel:** la razón social solo donde la empresa comparece como
  persona jurídica, o sea **acompañada del NIF**. Todo lo demás, la marca: el
  cliente no sabe qué es una S.L. ni tiene por qué saberlo.

  Resuelto con `brandName` en `CompanyConfig`, separado de `legalName`. Quedan
  con razón social exactamente cuatro sitios, los cuatro con NIF al lado: bloque
  de datos del arrendador, «Razón social:» de la página 2, casilla de firma del
  arrendador y pie legal de cada página. Verificado sobre el PDF real desplegado.

- [x] **M-27 · La constancia de firma salía en la casilla del arrendador.** *(29 ago 2026)*
  «Firmado el 29/08/2026, 13:18 por Dorel Bindea» se pintaba **debajo de la
  columna izquierda**, la de la empresa: leía como si hubiera firmado el
  arrendador con el nombre del cliente.

  La causa era de maquetación, no de datos: la línea se dibujaba como texto
  normal **después** del bloque de firmas, y el texto normal del builder arranca
  en el margen izquierdo. Ahora viaja dentro de `signatureBlocks()` como
  `renterSignedNote` y se pinta en la columna del arrendatario, partida en
  líneas en vez de truncada — lleva dentro el nombre del firmante.

  **Cubierto por un test**: `layout.spec.ts` renderiza el contrato **firmado** y
  comprueba que la constancia cae en la mitad derecha y el arrendador en la
  izquierda, en la misma página.

- [x] **M-28 · Correo distinto en cada entorno.** *(29 ago 2026)*
  Producción pasa a `reservas@veltomobility.com`; desarrollo se queda en
  `reservas@veltorent.com`.

  Resuelto con `functions/.env.<proyecto>`, que Firebase inyecta **sin declarar
  nada** — al contrario que los secrets. Es además la salida natural para el
  resto de `VELTO_COMPANY_*` y para lo pendiente en M-23 y M-4: ninguno de esos
  valores es un secreto.

  **Verificado, no supuesto**: se puso un correo distinguible en desarrollo, se
  desplegó, se generó un justificante y salió impreso `prueba-env@veltorent.com`
  en el PDF. Después se devolvió el valor bueno y se redesplegó.

  ⚠️ **Pendiente por tu parte: verificar `veltomobility.com` en Resend.** Sin
  eso, el envío del contrato en producción falla con 403. Y el 403 no explica
  por qué.

- [x] **M-29 · `sendSignedContractEmail` devuelve `contractId: null`.** *(1 sep 2026)*
  La función lee el contrato con `snap.data()`, que **no incluye el id del
  documento**, y luego devuelve `contractId: contract.id` — siempre `undefined`,
  que viaja como `null`. Visto en la respuesta real de producción:

  ```json
  {"contractId":null,"emailedAt":"2026-08-31T12:26:58.263Z","to":"dbindea@gmail.com"}
  ```

  Hoy no rompe nada: el email se envía, `emailedAt` se escribe y el nombre del
  adjunto usa `contractNumber`. Pero el mismo `contract.id` es el **fallback**
  del nombre del fichero, así que un contrato sin número se adjuntaría como
  `contrato-firmado-undefined.pdf`. Arreglo de una línea: usar `snap.id` (o el
  `contractId` que ya llega en la petición). Va en el próximo despliegue de
  functions, no merece uno para él solo.

- [x] **M-30 · El botón de pago hacía GET a Redsys, que solo admite POST.** *(31 ago 2026)*
  `openRedsys()` hacía `window.open(paymentUrl)`, es decir un **GET** a
  `https://sis-t.redsys.es:25443/sis/realizarPago` **sin ningún parámetro**. El
  importe, el pedido y la firma viajaban en `formData`, que el componente
  recibía, guardaba… y no usaba nunca. El cliente llegaba a una pantalla de
  error del banco: **ningún cobro con tarjeta podía completarse**.

  Ahora se construye un formulario efímero con los tres campos
  (`Ds_SignatureVersion`, `Ds_MerchantParameters`, `Ds_Signature`), se autoenvía
  por POST y se retira del DOM.

  Retirado también el botón **«Copiar enlace»**: copiaba esa misma URL sin
  parámetros, idéntica para todos los cobros. Pegada en un WhatsApp no llevaba a
  ningún pago. Para eso hace falta una página pública de pago — ver N-6.

- [x] **M-31 · Cobrar con tarjeta una fila pendiente de la reserva.** *(31 ago 2026)*
  Hasta ahora `redsys` era solo una opción del desplegable de método: registraba
  el cobro **como si ya estuviera hecho**, sin abrir ninguna pasarela. Cobrar la
  señal con tarjeta desde la reserva era imposible.

  Cada fila pendiente (señal, resto, fianza) lleva ya un botón **Cobrar con
  tarjeta** que pide el enlace para *ese* pago y abre la pasarela. No crea un
  pago nuevo: liquida el que ya estaba sembrado, con su importe y su concepto.

  El POST vive ahora en `RedsysPaymentService.openGateway()`, compartido con el
  cobro libre, para que el fallo de M-30 no se pueda repetir en un sitio y en el
  otro no.

  En móvil el botón **baja a una línea propia** en vez de desaparecer: la celda
  de estado se oculta a 640px, y meterlo ahí lo habría escondido justo en la
  pantalla donde se cobra con el cliente delante.

- [x] **M-32 · Un cobro por Redsys dejaba la reserva desincronizada.** *(31 ago 2026)*
  Encontrado al probar M-31 de punta a punta. El webhook marcaba el pago como
  `paid` —correctamente— pero la reserva se quedaba así:

  ```
  reservationStatus: reserved      ← debería ser confirmed
  paymentStatus:     pending
  initialPayment:    pending, paidAmount 0
  ```

  Es decir: **el dinero entraba y el workflow no se enteraba**. La fila decía
  «Pagado» y el resumen «pendiente» a la vez. Con la señal cobrada, la reserva
  no llegaba a `confirmed`, así que no se podía emitir el justificante ni
  avanzar.

  La causa es de reparto: el webhook solo escribe en `payments`, y los campos
  que la reserva lleva embebidos los calcula el frontend.

  **No se ha duplicado la aritmética en la function.** Habría creado una segunda
  fuente de verdad para el dinero, que es justo lo que el proyecto prohíbe. En
  su lugar, `reservation-detail` compara al cargar los pagos reales contra lo
  que dice la reserva y, **solo si difieren**, llama a la reconciliación que ya
  existía (`syncReservationPaymentStatus`). Converge y para: una visita normal
  no escribe nada.

  ⚠️ **Esto cuadra la reserva cuando alguien la abre.** Basta mientras el
  operador esté delante del cobro. El día que un cliente pague solo desde la web
  (N-5), el cálculo tendrá que vivir en la Cloud Function: nadie garantiza que
  alguien abra la pantalla.

- [x] **M-23 · Redsys funciona de extremo a extremo.** *(31 ago 2026)*
  Resuelto lo que era mío: `REDSYS_MERCHANT_CODE`, `REDSYS_TERMINAL` y
  `REDSYS_ENVIRONMENT` viven ya en `functions/.env.<proyecto>`, que llegan sin
  declarar nada. Ni el código de comercio ni el terminal son secretos: viajan
  firmados dentro del formulario que ve el cliente.

  | | Comercio | Terminal | Entorno |
  |---|---|---|---|
  | desarrollo | 361040215 | 1 | `test` |
  | producción | 361040215 | 1 | `live` |

  > ⚠️ **Esa tabla es del 31 de agosto y HOY no queda viva ninguna de sus dos
  > filas.** Desarrollo pasó a `370770240` / `001` el 2 de noviembre de 2026, con
  > el comercio propio que BBVA entregó para probar el alta, y **producción pasó
  > al mismo comercio el 9 de noviembre**, cuando se concedió el pase: el
  > `361040215` estaba prestado y ya no se usa en ninguna parte. Se deja como
  > estaba porque es el registro de aquel día; lo vigente está en
  > [tpv-bbva.md](tpv-bbva.md) § 3 bis.

  **Probado contra la pasarela real de test.** `createRedsysPaymentLink`
  devuelve `200` —ya no aborta con «Redsys no está configurado»— con importe,
  pedido de 12 caracteres, comercio, terminal y el webhook apuntando a
  `europe-west1`. El POST llega y **Redsys reconoce el comercio**: pinta
  `Terminal: 361040215-1` en su propia pantalla.

  Con la primera clave se quedaba en `SIS0042` (error de firma). Dorel puso las
  claves buenas el mismo día — las dos con formato válido (24 bytes) — y el
  ciclo pasó entero:

  | Paso | Resultado |
  |---|---|
  | Pasarela | «Pantalla de pago Redsys», 9,90 € |
  | Tarjeta de prueba + 3DS | **OPERACIÓN AUTORIZADA, código 002329** |
  | Webhook | notificación recibida y validada |
  | Firestore | `status: paid` · `responseCode: 0000` · `authorizationCode: 002329` |

  El código de autorización guardado coincide con el del ticket del banco, que
  es la prueba de que la notificación asíncrona es la que manda.

  Comprobado además que el webhook es **públicamente accesible** en los dos
  proyectos, que es condición para que Redsys pueda notificar: responde `400` a
  un POST vacío y `405` a un GET — respuestas nuestras, no un `403` de Google.

- [x] **N-6 · El cliente paga desde su móvil, sin ti delante.** *(2 sep 2026)*
  Hasta ahora solo se podía cobrar con tarjeta desde el backoffice y con el
  cliente al lado, porque abrir la pasarela exige un POST firmado.

  **Decisión de Dorel:** ruta pública propia, no Paygold.

  Lo construido:

  - `getPaymentCheckout`, Cloud Function **pública** que devuelve el formulario
    firmado. Comparte con `createRedsysPaymentLink` la preparación del pago
    (`prepareRedsysCheckout`), para no duplicar la firma, el formato del pedido
    ni la URL del webhook — tres cosas que ya han estado mal alguna vez.
  - Ruta pública `/pay/:paymentId`, **antes** del bloque con `authGuard`: pedirle
    a un cliente que inicie sesión para pagar es pedirle que no pague.
  - Pantalla pensada para el móvil, que es como llega el enlace: el importe
    grande y primero, botón de 52 px, y la marca de la empresa arriba.
  - Botón **«Copiar enlace de pago»** en cada fila pendiente de la reserva.

  **Lo que devuelve y lo que no.** Solo importe, concepto y marca. Nunca el
  nombre del pagador, su email, el cliente, el vehículo ni la reserva: quien
  abre un enlace reenviado no debe enterarse de con quién trabajas. Comprobado
  llamando a la function sin ninguna cabecera de autenticación.

  Un pago **ya cobrado no genera formulario**: devuelve `paid` y la pantalla lo
  dice. Sin eso, reenviar el enlace después de pagar cobraría dos veces. Un id
  inexistente y uno cancelado responden lo mismo, para no confirmar desde fuera
  si un identificador es real.

  `Ds_Merchant_UrlOK` y `UrlKO` apuntan ya a la propia pantalla de pago, que
  consulta el estado. Y como la notificación de Redsys puede llegar un instante
  después que el navegador, hay un **«Ya he pagado, actualizar»**: en vez de
  fingir que sabemos el resultado, se vuelve a preguntar.

  **Probado de extremo a extremo** en desarrollo: enlace → pantalla en móvil →
  tarjeta de prueba → 3DS → «Pago recibido», y la reserva pasó sola a
  **Pagado: 199,65 €** por el webhook.

  ⚠️ Falta desplegar `getPaymentCheckout` **en producción**.
  `createRedsysPaymentLink` declara `REDSYS_SECRET_KEY` pero lee
  `REDSYS_MERCHANT_CODE`, `REDSYS_TERMINAL` y `REDSYS_ENVIRONMENT` de
  `process.env` sin declararlos. Salen `undefined` y la función responde «Redsys
  no está configurado» **en los dos entornos**, aunque en dev los tres secrets
  existen.

  No se ha arreglado a la vez que M-22 a propósito: en producción **no existe
  ninguno de los tres**, y declarar un secret inexistente tumba el despliegue.
  El orden es crearlos en prod y después añadirlos al `secrets: [...]`.

  Alternativa a decidir: ninguno de los tres es un secreto de verdad —el código
  de comercio y el terminal van en el formulario que ve el cliente— así que
  encajarían mejor en `functions/.env.<proyecto>`, que Firebase inyecta sin
  declarar nada. Solo `REDSYS_SECRET_KEY` necesita Secret Manager.

- [x] **M-4 · `VELTO_PUBLIC_BASE_URL` no llegaba a ninguna function.** *(31 ago 2026)*
  En producción no estaba puesta. En desarrollo estaba puesta **como secret sin
  declarar**, así que tampoco llegaba: el enlace de firma llevaba meses saliendo
  relativo y los cortos apuntando al dominio `.web.app`. El secret existía, y eso
  bastaba para dar el asunto por resuelto sin estarlo.

  Resuelto por la misma vía que M-28, `functions/.env.<proyecto>`:

  | | Dominio |
  |---|---|
  | desarrollo | `https://store.veltorent.com` |
  | producción | `https://rentalcar.veltomobility.com` |

  **Verificado en desarrollo de punta a punta**: la respuesta de
  `generateBookingConfirmationPdf` trae ya
  `pdfUrl: https://store.veltorent.com/d/rtuKt8s4DW2ivAOBZru65`, y ese enlace
  responde `200 application/pdf`.

  El rewrite `/d/**` está activo en **los dos dominios propios**: con un id
  inexistente responden `404`, no `200 text/html`, que es lo que devolvería la
  SPA si el rewrite faltara.

  ⚠️ Queda el secret `VELTO_PUBLIC_BASE_URL` en Secret Manager de desarrollo,
  inútil pero inofensivo. Se puede borrar con
  `firebase functions:secrets:destroy VELTO_PUBLIC_BASE_URL --project dev`.

- [x] **M-14 · Los cobros manuales duplican los pagos preparados.** *(24 ago 2026)*
  Al crear una reserva, `createInitialPaymentsForReservation` siembra tres
  documentos de pago en estado `pending` (señal, resto, fianza). Pero
  «Registrar cobro» **creaba documentos nuevos** en vez de liquidar aquellos.

  Resultado observado al cerrar la reserva de prueba: seis filas donde debería
  haber tres, y tres pagos que se quedaban en «Pendiente» para siempre sobre una
  reserva ya cerrada. El resumen derivado sí era correcto —la reserva quedaba
  `paid` y `closed`— pero la lista que veía el operador decía lo contrario.

  **Decisión: se mantienen los placeholders y el cobro los liquida.** Se
  descartó eliminarlos porque son lo único que da contenido a la pestaña
  «Pendientes» del módulo de pagos y lo que conserva el vencimiento del resto
  como fila accionable. Lo aplicado:

  - `selectSettleablePayment` / `applySettlement` en `payment-summary.util.ts`
    (lógica pura, 11 tests nuevos). El importe **se acumula**, no se sustituye:
    dos cobros parciales cierran la misma fila. Un cobro de más sube el `amount`
    de la fila en vez de dejar un pendiente negativo.
  - `PaymentService.registerReservationPayment()` busca la fila abierta del tipo
    elegido y la liquida; solo crea documento nuevo si no hay nada que liquidar
    (cargos extra, `rental_payment`, o un cobro sobre un concepto ya pagado).
  - Cerrar o cancelar una reserva cancela sus pagos sembrados que nunca
    cobraron un euro (`cancelUncollectedPayments`). Los parciales se respetan:
    cancelarlos borraría su `paidAmount` del resumen.

- [~] **M-17 · No hay pluralización en ningún sitio.** *(descartado el 1 sep 2026)*
  El asistente y el detalle escriben «1 días» porque concatenan el número con
  `reservations.fields.totalDays`, que es una cadena fija en plural. Pasa en
  la tarjeta del vehículo del paso 2, en el resumen y en el detalle de la
  reserva. Decidir el enfoque: claves `_one` / `_other` por idioma —el rumano
  además tiene forma *few*, «2 zile» frente a «21 de zile»— o un pipe propio.
  No es solo cosmético: son tres idiomas con reglas distintas.

- [x] **M-18 · El vehículo no disponible muestra el estado en inglés.** *(1 sep 2026)*
  En el paso 2 del asistente, un coche ocupado se etiqueta «Reservado
  (reserved)»: `conflictMessage` compone el texto traducido y añade entre
  paréntesis el valor crudo del enum. Decidir si el paréntesis aporta algo al
  operador o se quita.

- [x] **M-19 · El paso «Resumen» del asistente nace marcado como completado.** *(1 sep 2026)*
  `isStepComplete('summary')` devuelve `true` siempre, así que el cuarto paso
  aparece con el check verde desde que se abre el formulario, cuando todavía
  no se ha creado nada. Decidir si el último paso debe considerarse completo
  solo tras crear la reserva, o si el check ahí no significa nada y conviene
  no pintarlo.

- [x] **M-20 · Las fotos se subían y se servían a tamaño completo.** *(1 sep 2026)*
  La caja de la tarjeta mide 140 px y se descargaba el original: en una lista de
  flota, varios megas por pantalla. Pero el problema tenía **dos mitades**, y la
  que nadie había medido era la otra: el operador **subía** 3-5 MB por foto,
  desde la calle y con la cobertura que hubiera.

  **Decisión de Dorel:** reducir **en el navegador antes de subir**, y guardar
  solo la versión reducida. Es lo único que arregla las dos mitades a la vez, y
  no añade infraestructura ni coste — frente a la extensión `Resize Images` o
  una Cloud Function con `sharp`, que solo habrían mejorado la descarga.

  Se guardan dos ficheros: la versión de uso (máx. 1600 px) y una miniatura
  (máx. 400 px). Medido con una foto de 4032×3024:

  | | Peso | Dimensiones |
  |---|---|---|
  | Entrada | 2.527 KB | 4032×3024 |
  | Guardada | 906 KB | 1600×1200 |
  | Miniatura | **74 KB** | 400×300 |

  La lista de flota pasa de 2,5 MB por coche a **74 KB**. Y la imagen de prueba
  era ruido, el peor caso para JPEG: una foto real comprime bastante más.

  Aplicado también a las **fotos de inspección**, donde importa más todavía:
  son varias seguidas, en la calle y con el cliente delante.

  Detalles que no se ven pero cuestan si faltan:

  - Si el navegador no sabe reducir el fichero —HEIC, por ejemplo— se sube el
    original y se sigue. **Una miniatura que falla no puede costar la foto.**
  - El borrado se lleva las **dos**, o la miniatura se queda huérfana en Storage
    para siempre. Verificado: tras borrar, ninguna de las dos responde.
  - `size` y `contentType` describen lo que se guarda, no el original: si
    dijeran 4 MB estarían describiendo un fichero que no existe.
  - Los `ImageBitmap` se cierran. Con varias fotos seguidas desde el móvil, no
    hacerlo es la diferencia entre que la pestaña aguante o se recargue sola.

  La aritmética está en `image-resize.util.ts` con **11 tests** —incluido que
  una imagen pequeña no se amplía y que una panorámica no acaba con un lado de
  0 px—. El redimensionado en sí usa `canvas`, que jsdom no implementa: eso se
  verificó subiendo una foto de verdad.


- [x] **M-16 · Los `alert()` de la pantalla de reserva están en español duro.** *(1 sep 2026)*
  `registerPayment()` y `processDeposit()` avisan con
  `alert('Error al registrar el pago')` y `alert('Error al procesar la fianza')`,
  sin pasar por i18n. Son cadenas escritas a mano, el mismo problema que F-13
  pero en código en vez de plantilla. Decidir si se traducen o si se sustituyen
  los `alert` por un aviso en pantalla.

- [x] **M-15 · «Total pagado» suma la devolución de fianza como ingreso.**
  Tras cerrar la reserva mostraba 693 €, que es
  350 + 150 + 18 + 25 + 43 + 107: mete en el mismo saco el alquiler, la fianza,
  los cargos extra, la retención **y la devolución** —dinero que sale—. El
  documento funcional dice que la fianza no debe contar como ingreso de
  alquiler. Separar ingresos reales de movimientos de fianza.

  **Resuelto el 28 de agosto de 2026.** El resumen ya lo calculaba bien; era el
  detalle de la reserva el que sumaba por su cuenta todos los `paidAmount`.
  `collectedTotalsOf()` en `payment-summary.util.ts` separa ingresos
  (alquiler + extras + cobro libre) de movimientos de fianza, con la reserva
  cerrada del 21 de agosto como caso de prueba. La retención **no** cuenta como
  ingreso: es cómo se pagaron los cargos extra, no dinero adicional. La etiqueta
  pasa a ser «Cobrado (sin fianza)», porque el número cambió de significado.

- [ ] **M-21 · Eximir la fianza automáticamente a clientes conocidos.**
  Hoy la fianza es editable y puede ponerse a 0 con motivo, pero la decisión es
  manual en cada reserva. Lo natural sería que un cliente con `trustLevel`
  distinto de `new` viniera ya con la fianza a 0 y un motivo propuesto. **No se
  ha hecho a propósito**: es un cambio de lógica de negocio —quién paga fianza y
  quién no— y esa decisión es tuya, no del código. Si se hace, el motivo debe
  seguir quedando registrado, porque es lo que permite cerrar la reserva.

## ✅ N-14 · Endurecer el contrato — 7 de septiembre de 2026

Salió de comparar el contrato de Velto con uno real de Record Go (Palma, julio
2026). Lo que apareció no fue tanto lo que le faltaba frente a ellos como que
**el contrato se contradecía a sí mismo**.

⚠️ **Los textos legales los debe validar la gestoría antes de emitirlos a
clientes reales.** Los huecos son verificables en el código; la redacción no es
asesoramiento jurídico.

### Cláusulas que remitían a datos inexistentes

- **La póliza no constaba.** La cláusula de accidentes dice que la aseguradora,
  el número de póliza y el teléfono de asistencia «constan en la sección Datos
  del vehículo». No constaban: `insurancePolicy` era un dato de empresa, se
  pintaba en el bloque del arrendador y estaba vacío. Ahora se imprimen **en esa
  sección**.
  ⚠️ **Y son del coche, no de la empresa** — corregido el 7 de septiembre de
  2026, ver N-16 más abajo. La primera versión los puso en `company-config.ts`
  y en los dos `.env`, y era un error de modelo que se habría visto con el
  segundo vehículo de la flota.
- **«Estado del vehículo» no existía al firmar.** Esa sección solo se dibuja si
  hay inspección, y el contrato se firma **antes** de la entrega. Si luego se
  cobraba combustible, el documento firmado no decía con qué nivel salió el
  coche. Ahora remite al **parte de entrega**, que es donde el dato existe.
- **La dotación se enumeraba sin acreditarse.** Ahora la cláusula dice que el
  detalle y el estado se recogen en el parte de entrega firmado.
- **Baliza V16** añadida a la dotación: obligatoria en España desde el 1 de enero
  de 2026 y no se mencionaba. **Confirmar el alcance con la gestoría.**

### El kilometraje: se podía cobrar sin haberlo pactado

El hueco más caro, y era doble. `Vehicle` tenía `includedKmPerDay` y
`extraKmPrice`, la devolución los usaba para sugerir el cargo… y el contrato
**no mencionaba el kilometraje ni una vez**. Además **no viajaban al snapshot**:
cambiar los kilómetros de un coche recalculaba el cargo de alquileres cerrados
— el mismo fallo que `pricingSnapshot` resolvió para el precio.

Ahora se congelan con el precio, se imprimen en «Precio y fianza» (kilometraje
del alquiler completo y €/km) y hay **cláusula 5 propia**. El cargo de la
devolución lee del snapshot, **sin respaldo a la ficha del vehículo**: una
reserva sin kilometraje congelado es una reserva donde no se pactó, y ahí no hay
nada que cobrar.

### Los dos puntos de RGPD

- **«Irrevocable» fuera.** El párrafo declaraba la autorización «previa, amplia e
  irrevocable» invocando los arts. 6.1.c) y 6.1.f) — que **no son
  consentimiento**, así que se contradecía solo. Reescrito como información: la
  comunicación no se basa en el consentimiento sino en obligación legal e
  interés legítimo, y por eso se hace con independencia de la voluntad del
  cliente, sin tocar sus derechos.
- **Consentimiento en bloque, separado por base jurídica**: ejecución del
  contrato (6.1.b), obligación legal (6.1.c) e interés legítimo (6.1.f). No hay
  marketing, así que no hace falta casilla; el día que lo haya, separada.

### Coherencia y añadidos

- **Cesión a terceros** armonizada con los conductores adicionales: «salvo los
  conductores expresamente declarados en este contrato». Se contradecían.
- **Referencia cruzada por nombre**, no por número. El PDF numera por posición
  (`clause()` descarta el prefijo del título), así que insertar la cláusula de
  kilometraje habría roto «la cláusula 6» en silencio.
- **Geolocalización informada**: los coches llevan GPS. Párrafo propio en la
  cláusula de datos y línea en «Datos del vehículo». El campo `hasGpsTracker`
  es del vehículo y viaja al snapshot: afirmarlo sin ser cierto sería peor que
  callarlo.
- **Sin franquicia**, dicho en «Precio y fianza». Las cláusulas la mencionaban
  tres veces sin que hubiera cifra ni aclaración.
- **Autorización expresa de cargo** en el medio de pago, con el compromiso de
  comunicar y justificar todo cargo posterior a la devolución — que es lo que
  hace defendible un importe no tarifado de antemano (decisión de Dorel: sin
  tarifar).
- **Desistimiento** (art. 103.l TRLGDCU) y **hojas de reclamaciones**. **Ambos a
  validar con la gestoría.**

`CLAUSES_VERSION` sube a 2. **Los contratos ya firmados no se mueven**: cada uno
guarda su copia del bundle y el sellado FNMT los hace inmutables.

### Verificación

Los tres invariantes de maquetación pasan en **es/en/ro** con el fixture
ampliado a propósito: aseguradora de nombre largo, GPS, kilometraje pactado y
una **cuadrilla de cuatro conductores** con diacríticos rumanos
(`Gheorghe Ștefănescu`). Sin eso, «96 tests en verde» no habría dicho nada del
texto nuevo.

Contrato real generado en desarrollo y **leído**: kilometraje incluido 1.500 km
(500 × 3 días), kilómetro adicional 0,25 €/km, «sin franquicia», baliza V16 en
la dotación, cláusula 5 de kilometraje, bases jurídicas separadas, párrafo de
geolocalización, desistimiento y reclamaciones. 9 páginas en vez de 8.

### Lo que sigue fuera

- **Tarifar las penalizaciones** — decisión de Dorel: caso por caso.
- ⛔ **Anexo de daños con croquis** al estilo de Record Go — **descartado** por
  Dorel el 8 de septiembre de 2026: se documenta con fotos, que es lo que la
  inspección ya hace.
- **Firma en el parte de entrega**, que la cláusula 2 exige: hoy ninguna
  inspección lleva firma, ni la del arrendatario. Ver N-17.
- **Rellenar aseguradora, póliza y teléfono de asistencia de cada coche**, en su
  ficha. Ya no van en los `.env`: ver N-16.

---

## ✅ N-15 · Que el contrato no parezca hecho por una máquina — 7 de septiembre de 2026

Dorel lo pidió así: *«que no parezca típico PDF creado por una IA sino que tenga
más tacto humano, letras de dimensiones más adecuadas, párrafos, saltos de
línea»*. Mirando el PDF con esa pregunta delante, lo que delataba la máquina no
era el tipo de letra: eran **tres hábitos que un maquetador no tiene**.

### La justificación no tenía tope

El texto legal iba justificado, que está bien, pero **sin límite**: una línea con
pocas palabras estiraba los espacios hasta donde hiciera falta y abría ríos de
blanco verticales. Es el defecto más visible de la composición automática.

Ahora, si el hueco que habría que repartir pasa de **dos espacios**, la línea se
queda en bandera. Se ve dentro de un párrafo justificado y **es lo correcto**:
una línea suelta más corta se lee como composición cuidada, un río no.

- Interlineado **1,38 → 1,5**. A 9,2 pt y a línea completa, 1,38 junta tanto los
  renglones que el ojo pierde el sitio al saltar.
- Separación entre párrafos **0,75× → 0,95×** el cuerpo. Estaba por debajo de un
  renglón, así que un párrafo nuevo no se distinguía de una línea nueva.
- **Viudas y huérfanas.** Ni un título de cláusula solo al pie, ni una línea
  suelta arrastrada a la página siguiente: se reserva sitio para el título más
  dos renglones, y cada línea pide sitio para dos mientras queden dos.

### Repetía datos y desperdiciaba páginas

Dos cosas que ningún contrato compuesto a mano hace:

- **La ficha del arrendador salía tres veces**: en la cabecera de la portada, en
  un bloque propio debajo, y otra vez en REUNIDOS una página después — razón
  social, NIF, domicilio, teléfono y correo, idénticos. Se quitó el bloque de la
  portada. La póliza que colgaba de ahí no se pierde: está en «Datos del
  vehículo», que es donde la cláusula del seguro dice que está.
- **Las firmas iban en hoja nueva por decreto** (`newPage()` incondicional), así
  que las notas finales acababan a un tercio de página, se gastaba la hoja
  entera para no poner nada y las firmas quedaban solas en la siguiente. Ahora
  fluyen a continuación, y lo que se protege es que **el grupo no se parta**:
  epígrafe, párrafo de aceptación y casillas van juntos o saltan juntos.

**El contrato pasó de 10 páginas a 9**, sin quitar una sola línea de texto legal.

### Dos detalles que solo se ven mirando

- **«Domicilio:» era la única etiqueta gris** de una lista de etiquetas negras.
  No era un criterio: `twoColumn` pinta en tinta de cuerpo las etiquetas que
  acaban en dos puntos y `twoColumnWrap` no aplicaba esa regla — y el domicilio
  es el único dato que envuelve, así que era el único que pasaba por ahí.
- **Las tres notas finales iban pegadas** (`gap: 2`, un sexto de línea): se leían
  como un párrafo corrido.

### Lo que se midió en vez de adivinar

Había dos números escritos a ojo que decidían saltos de página (`if (b.y < 200)`
y la altura del bloque de firmas). Un número fijo acierta en español y falla en
rumano, que compone más largo. Ahora `heightOfText()` mide el texto con el mismo
salto de línea que usa `text()`, y el sitio se reserva con esa cifra.

### Verificación

- 96 tests de functions, incluidos los tres invariantes de maquetación en es/en/ro.
- Contrato regenerado en desarrollo y **mirado página a página**: sin ríos, sin
  títulos huérfanos, sin la hoja en blanco, y con kilometraje, «sin franquicia» y
  la baliza V16 en su sitio.

⚠️ **Lo que sigue sin verse porque no hay datos**: aseguradora, póliza y teléfono
de asistencia sólo se imprimen si están puestos, y hay que ponerlos **coche a
coche** en su ficha (N-16).

---

## ✅ N-16 · El seguro es del coche, no de la empresa — 7 de septiembre de 2026

N-14 metió la aseguradora, la póliza y el teléfono de asistencia en
`company-config.ts` y en los dos `.env`, como datos de empresa. Dorel lo corrigió
en cuanto lo vio: **cada vehículo tiene su póliza**, no siempre con la misma
compañía, y se renuevan en fechas distintas.

Era un error de modelo, no un valor pendiente de rellenar. Con un único valor de
empresa, **el segundo coche de la flota ya habría salido con la póliza del
primero** — en un contrato que promete esos datos en su cláusula de accidentes.

### Dónde viven ahora

Tres campos opcionales en `Vehicle`: `insurerName`, `insurancePolicy` y
`roadsideAssistancePhone`. Sección propia en el formulario del vehículo, con una
nota que dice para qué son —quien rellena la ficha tiene que saber que eso acaba
en un documento legal y no en el inventario— y visibles en la ficha sin entrar a
editar. Fuera de `company-config.ts` y fuera de los dos `.env`.

### La decisión que no es obvia: **no se congelan**

Todo lo demás del vehículo llega al contrato por `reservation.vehicleSnapshot`,
congelado al crear la reserva, porque describe lo que se alquiló: la marca y la
matrícula de ese día.

**El seguro no es eso.** Es la póliza que cubre el coche, y se renueva. Lo que el
contrato tiene que imprimir es la vigente **el día que se firma**: si el cliente
llama al teléfono de asistencia en mitad del alquiler, tiene que responder la
compañía que le cubre hoy, no la que hubiera cuando se creó la reserva.

Así que `generateContractPdf` los lee de la **ficha del coche**, con una lectura
extra de `vehicles/{id}`. Una reserva creada en enero y firmada en marzo, con una
renovación por medio, sale con la póliza de marzo. Los contratos **ya firmados no
se mueven**: el PDF sellado es inmutable.

Si el coche ya no existe —lo borraron—, no se imprime nada. Mismo comportamiento
que con los campos vacíos, y mejor que inventarse un dato.

### Un coche sin seguro se ve

La ficha del vehículo avisa cuando los tres están vacíos, en tinta de
advertencia: «Sin datos de seguro. El contrato los promete en la cláusula de
accidentes». No bloquea —el coche existe y se puede alquilar— pero quien mire la
ficha se entera **ahí**, y no cuando el cliente esté en el arcén buscando un
teléfono que el contrato dijo que estaba impreso.

### Verificación

Recorrido entero en desarrollo: se rellenó la ficha del Kia Ceed (Mapfre,
`0912-4471822`, `+34 902 123 456`), se regeneró el contrato y los tres salen en
«Datos del vehículo», con el teléfono de asistencia en negrita. 96 tests de
functions y 244 de la app en verde; el fixture de maquetación se movió al bloque
del vehículo conservando el nombre largo de aseguradora, que es lo que empuja la
columna de valores contra el margen.

---


## ✅ N-13 · Conductores adicionales en el contrato — 7 de septiembre de 2026

Un cliente pidió añadir un segundo conductor. Al mirarlo apareció lo importante:
**el contrato ya lo exigía y la aplicación no sabía cumplirlo.** La cláusula 2,
`authorized_drivers`, dice desde siempre:

> «El ARRENDATARIO es el único conductor autorizado por defecto. Únicamente
> podrán conducir el vehículo las personas expresamente declaradas por el
> ARRENDADOR al inicio del alquiler, **que deberán ser identificadas
> nominalmente** y firmar el parte de entrega del vehículo.»

No había dónde declararlas. Es decir: cualquier alquiler con dos conductores
incumplía su propio contrato.

**El caso real no es el segundo conductor puntual.** Dorel alquila a cuadrillas
de obreros que comparten un coche y se turnan al volante. Por eso es una lista
con tope de cuatro, y por eso lo normal es **elegirlos de la lista de clientes**:
una cuadrilla que repite ya está dada de alta, así que en el caso habitual no se
teclea nada. Si alguno no está, se escribe a mano.

**Lo que se pide de cada uno** sale de la propia cláusula: nombre —«identificadas
nominalmente»—, documento y carné, porque el arrendatario garantiza en esa misma
cláusula que quien conduce está habilitado.

**Tres decisiones, y las tres son limitaciones a propósito:**

- ⚠️ **Con el contrato firmado, no se tocan.** Los conductores van impresos y se
  le enseñan al arrendatario antes de firmar: su firma **es** el acuerdo sobre
  quién conduce. Cambiarlos después dejaría el documento diciendo una cosa y la
  aplicación otra, y un PDF sellado no se puede regenerar. La pantalla lo dice y
  ofrece la salida real: un anexo en papel.
- ⚠️ **Cambiarlos no regenera el contrato solo**, y la pantalla avisa. Entregar
  un contrato que no nombra a quien va a conducir es exactamente lo que la
  cláusula prohíbe, y no se nota hasta que alguien lee el PDF.
- **Se guardan como snapshot**, no como referencia: si mañana esa ficha de
  cliente cambia, el contrato firmado no se mueve. Misma regla que el
  `clientSnapshot` del arrendatario.

**Verificado de extremo a extremo en desarrollo**, no solo compilado:

| | |
|---|---|
| Validación en vacío | los tres campos en rojo con su mensaje |
| Buscar entre clientes | rellena nombre, documento y carné ya normalizados |
| El arrendatario no se ofrece | ya es conductor por defecto; declararlo dos veces sería un error |
| Contrato generado | «Conductores autorizados adicionales · Miguel Ángel Ruiz: DNI/NIE 87654321X · Permiso B7654321» |
| Pantalla de firma | «Además de ti, estas personas podrán conducir el vehículo. Al firmar, lo autorizas.» |

11 tests sobre el util. Las etiquetas del PDF y de la pantalla de firma se
componen **en el idioma del contrato**, no en el de quien mira: un contrato
emitido en rumano se firma en rumano aunque el navegador esté en español.

### Lo que queda fuera, y conviene saberlo

- [x] ~~**La cláusula pide que los conductores «firmen el parte de entrega».**~~
  **Ya no lo pide** —se quitó el 8 de septiembre de 2026 al construir el parte—
  y el apunte se había quedado viejo. Comprobado el 14 de septiembre contra
  `clauses.ts`: la cláusula de conductores dice que solo conducen los declarados
  **nominalmente en el contrato** y que **el ARRENDATARIO garantiza** que cumplen
  los requisitos. No hay ninguna firma que recoger.

  ⚠️ **Y así es como quiere funcionar Dorel** (14 de septiembre de 2026): los
  conductores adicionales pueden firmar el papel impreso si se tercia, pero es
  **opcional**, porque la responsabilidad es del conductor principal. El motivo
  es práctico y decide el diseño: ante un radar **no hay forma de saber quién
  conducía**, así que la multa se le repercute al arrendatario y es él quien
  identifica al conductor ante la DGT. El contrato ya lo sostiene: la cláusula de
  multas prevé repercutirle el importe íntegro, y la de colaboración con
  autoridades le obliga a facilitar los datos del conductor.
- [ ] **Contrato ya firmado: sigue siendo papel.** Un anexo firmable desde la
  aplicación reutilizaría el enlace de firma, el sellado y el QR que ya existen.
  Decidido dejarlo fuera hasta ver si pasa a menudo.
- [ ] **No se cobra por conductor adicional.** La cláusula de seguros lo
  menciona como cobertura contratable que «se reflejará en la sección Precio y
  fianza». Si algún día se cobra, entra por `pricing.util.ts`, que es la única
  autoridad sobre el precio: sumarlo por fuera descuadraría el IVA.

---

## ✅ Permisos de empleado, probados de verdad — 7 de septiembre de 2026

N-11 llevaba desde el 4 de septiembre construido y **sin que hubiera entrado
nunca un empleado**. Se probó bajando el rol de la propia cuenta a `employee` en
el `authorizedUsers` de **desarrollo** y recorriendo la aplicación, sin
necesidad de una segunda cuenta de Google.

**La pantalla**, con rol de empleado: el menú pierde Gastos, Informes y Ajustes.
Entrando por URL directa, las tres rutas devuelven al panel.

**Las reglas de Firestore**, que es lo único que impide de verdad. Se atacaron
**saltándose la aplicación entera**: se sacó el token de la sesión de IndexedDB
y se llamó a la API REST de Firestore a pelo, que es exactamente lo que haría
alguien con la consola del navegador abierta.

| Intento | |
|---|---|
| Leer gastos | **403** |
| Leer la lista de usuarios | **403** |
| **Ascenderse a administrador** | **403** |
| Borrar un vehículo | **403** |
| Borrar una reserva | **403** |
| **Mover el `pricingSnapshot` de una reserva** | **403** |
| Leer reservas | 200 — debe poder |
| Escribir una nota en una reserva | 200 — debe poder |

Las dos filas en negrita son las que importaban: un empleado no puede darse
permisos a sí mismo ni tocar el precio pactado. Y las dos últimas confirman que
la restricción no le impide trabajar, que era el otro riesgo.

### Dos cosas que salieron al probarlo

- [x] **La ruta prohibida devolvía al panel en silencio.** Quien tecleaba
  `/reports` acababa en otra pantalla sin saber si se había equivocado, si la
  aplicación fallaba o si no tenía acceso. Contradecía la regla que el propio
  proyecto declara —«un permiso denegado se explica»— y que ya se cumplía en los
  botones. Ahora el guard levanta un aviso: «Tu rol no tiene acceso a esa
  sección».

- [x] **El texto de Ajustes prometía algo ya hecho.** Decía que «los límites
  finos —tocar precios, borrar o cancelar— llegan en una tarea aparte», y esa
  tarea era N-11, terminada tres días antes. Un texto que miente sobre lo que la
  aplicación hace es peor que no tenerlo: alguien podría dar de alta a un
  empleado creyendo que puede cambiar precios.

---

## ✅ M-47 · Limpiar desde la aplicación — 7 de septiembre de 2026

Ni las reservas ni los clientes se podían borrar: `deleteReservation` **no
existía siquiera como método** y `deleteClient` no tenía botón, aunque las
reglas de Firestore sí permiten las dos cosas a un administrador. Quitar una
reserva de prueba exigía entrar a la consola de Firebase y borrar a mano el
documento, cada uno de sus pagos y cada inspección.

**Borrar una reserva** se lleva sus pagos, sus inspecciones y las fotos que esas
inspecciones subieron a Storage. El borrado de Firestore va en un `writeBatch`,
por el mismo motivo que la creación: que no quede una reserva sin sus pagos ni
unos pagos sin su reserva. Las fotos se borran antes — si Storage falla, los
documentos siguen ahí y se puede reintentar.

**Dos decisiones de Dorel, y las dos limitan a propósito:**

- ⚠️ **Una reserva con contrato firmado no se borra.** Es la única postura
  coherente con la regla que impide borrar un contrato incluso siendo
  administrador: ese documento acredita un alquiler que ocurrió, y borrar la
  reserva lo dejaría apuntando al vacío. Para esas está cancelar. El botón ni
  aparece.
- ⚠️ **Un cliente con reservas no se borra.** Su nombre y su documento siguen
  dentro del `clientSnapshot` de cada reserva y de cada contrato, así que quitar
  la ficha no borraría sus datos: solo dejaría un cliente al que el histórico
  apunta y que ya no se puede abrir. Sin historial sí es un borrado de verdad, y
  cubre lo que hacía falta — limpiar pruebas y altas duplicadas.

  Si algún día hace falta un borrado real de datos personales, la vía es
  **anonimizar**: reescribir los snapshots de reservas y contratos. Es bastante
  más trabajo y se decidió no hacerlo ahora.

**Verificado en el navegador, los tres casos:**

| | |
|---|---|
| Cliente con reservas | rechazado, con el motivo en pantalla |
| Reserva sin firmar | borrada, y **los pagos bajaron de 12 a 9** — sus tres exactos |
| Reserva con contrato firmado | el botón no aparece |

De paso: `deleteVehicle()` en el componente **no capturaba errores** —el mismo
`catch` mudo que M-43 vino a quitar— y en el modal de cancelar había un
«Volver» en español duro.

---

## Crear una reserva es todo o nada — 7 de septiembre de 2026

El `TODO` más antiguo del proyecto («usar transacción o Cloud Function para las
operaciones atómicas») era **dos problemas distintos**, y solo uno se puede
cerrar desde el cliente.

### ✅ La reserva y sus pagos entran juntos

Eran **hasta cuatro escrituras sueltas**: la reserva y una fila por concepto
(señal, resto, fianza). Si fallaba cualquiera menos la primera quedaba una
reserva creada **sin nada que cobrar**, mientras la pantalla decía que no se
había podido crear. El operador la creaba otra vez y acababa con dos — la
segunda, además, bloqueando el coche. Y desde M-43 el aviso ofrece
«Reintentar», que hacía ese duplicado aún más fácil.

Ahora van en un `writeBatch`, que es atómico por contrato: entra todo o no entra
nada. El id se pide antes con `doc(collection)` porque las filas de pago lo
llevan dentro; `addDoc` no sirve, ya que solo devuelve el id **después** de
escribir.

La construcción de las filas se ha extraído a `buildInitialPaymentRows()` en el
util, donde se puede probar sin Firestore. **Un concepto a 0 no genera fila**:
una fianza exenta no es una fianza pendiente de 0 €, es que no hay fianza —
sembrarla dejaría una fila incobrable que impediría dar la reserva por pagada.
6 tests nuevos.

### ⚠️ Dos operadores reservando el mismo coche: reducido, no cerrado

Esto **no se puede resolver desde el cliente**, y conviene que quede escrito
para no volver a intentarlo: el SDK web **no permite consultas dentro de una
transacción**, solo lecturas por id. No hay forma de preguntar «¿hay alguna
reserva que solape?» y escribir de forma atómica. Cerrarlo de verdad pide una
Cloud Function, donde el admin SDK sí admite `transaction.get(query)`.

Lo que sí se ha hecho es **volver a comprobar la disponibilidad a ras del
commit**. Entre la comprobación del asistente y la escritura había una lectura
del vehículo y el cálculo del precio: cerca de un segundo de ventana. Ahora son
milisegundos.

**Verificado con una carrera real**, no razonando sobre ella: dos pestañas
preparadas hasta el último paso con el mismo coche y las mismas fechas, y luego
creando una detrás de otra. La primera crea; la segunda no escribe nada.

### El aviso también estaba mal, y era la mitad del problema

En la primera prueba de la carrera, la segunda pestaña dijo **«No se pudo crear
la reserva. Inténtalo de nuevo»** con un botón de **Reintentar** — que iba a
fallar exactamente igual, porque hay que cambiar de coche o de fechas, no
repetir.

La causa: las comprobaciones de disponibilidad lanzaban
`'Vehicle no longer available for these dates'`, **inglés duro**, así que la
capa de avisos no podía distinguirlo de un fallo cualquiera. Ahora lanzan la
clave i18n que ya existía, y la pantalla enseña el motivo real —«Ya hay una
reserva para estas fechas»— **sin ofrecer reintentar**. Verificado repitiendo la
carrera.

Es el mismo patrón que M-43: un fallo que no se explica es la mitad del fallo.

---

## Limpieza antes de los datos reales — 7 de septiembre de 2026

- [x] **Borrar un registro se lleva sus ficheros de Storage.**

  Firestore y Storage son dos servicios distintos: borrar el documento no
  toca los ficheros. Con datos de prueba eso era desorden —así quedaron
  huérfanos al vaciar las bases el 4 de septiembre—, pero con clientes reales
  cambia de naturaleza: lo que se queda en `clients/{id}/documents/` es **el
  DNI y el carné de una persona**, con su token de descarga vivo, después de
  que se haya pedido borrar su ficha.

  `StorageService.deleteFolder()` lo resuelve en un sitio. Storage **no tiene
  borrado recursivo**, así que lista y borra uno a uno, bajando también por
  los prefijos: los documentos de un cliente cuelgan de
  `clients/{id}/documents/`, un nivel por debajo del que se pide borrar.

  Conectado en vehículos, clientes y mantenimiento; los gastos ya borraban su
  factura. Dos decisiones que conviene no deshacer:

  - **Los ficheros van antes que el documento.** Si Storage falla, la ficha
    sigue ahí y se puede reintentar; al revés se pierde el rastro de qué había
    que borrar.
  - **No lanza si un fichero se resiste.** Dejar la ficha a medio borrar es
    peor que quedarse con un huérfano, y el fallo se registra.

  La ruta del mantenimiento lleva el vehículo dentro
  (`vehicle-maintenance/{vehicleId}/{maintenanceId}/…`), así que hay que leer
  el documento **antes** de borrarlo: después no se sabe de qué coche era.

  **Verificado con control**, que es lo que hace la prueba honesta: se subió una
  foto a un vehículo, se borró el vehículo desde la aplicación y su foto pasó a
  responder **403**; el documento de un cliente que **no** se borró seguía
  respondiendo **200** en la misma comprobación. Sin ese segundo dato, el 403
  podría haber sido cualquier otra cosa.

  ⚠️ **`deleteClient()` no lo llama nadie.** Salió al ir a probarlo: el método
  existe, ahora borra bien, y **no hay ningún botón en la aplicación que borre
  un cliente**. Es el patrón de siempre —código escrito y nunca ejecutado—, y
  aquí tiene una consecuencia concreta: si un cliente ejerce su derecho de
  supresión, hoy hay que entrar a la consola de Firebase. Queda como decisión
  tuya si quieres ese botón (ver M-47).

- [x] **M-47 · ¿Debe poder borrarse un cliente desde la aplicación?** *(resuelto el 7 sep 2026 — ver arriba)* Hoy no se
  puede, y el borrado ya está resuelto por debajo. A favor: el RGPD reconoce el
  derecho de supresión y hacerlo por consola es incómodo y sin registro. En
  contra: un cliente borrado deja reservas y contratos apuntando a un nombre que
  ya no existe, y **el contrato firmado no se puede borrar** —es el documento
  que acredita el alquiler—, así que la supresión nunca sería completa. Puede
  que lo correcto sea **anonimizar** en vez de borrar. Decisión tuya.

- [x] **`deploy.log` y los `test-contract-*.pdf` fuera del repositorio.** 563 KB
  y ~3,4 MB de salidas de trabajo que se regeneran solas y cuya historia no le
  sirve a nadie; en el repositorio solo engordan cada clon. Añadidos al
  `.gitignore`.

  ⚠️ **Falta sacarlos del índice**, y eso es tuyo porque toca git:

  ```bash
  git rm --cached deploy.log test-contract-en.pdf test-contract-es.pdf test-contract-ro.pdf
  ```

  El `.gitignore` solo evita que se añadan ficheros nuevos: uno que ya está
  seguido se sigue siguiendo. Los ficheros se quedan en tu disco.

- [x] **`CREDENTIALS.md` ya estaba en `.gitignore`.** El apunte de `CLAUDE.md`
  decía que no; estaba desactualizado y se ha corregido.

---

## Lote de pulido — 7 de septiembre de 2026

Seis cosas pequeñas que se notan a diario, hechas de una vez. Cinco están
**verificadas en el navegador**; la sexta no se ha podido reproducir y se dice
por qué.

- [x] **M-5 · Varias fotos de una vez en las inspecciones.** El apunte decía que
  faltaba en los dos formularios; el de vehículo ya lo tenía desde hace tiempo.
  Faltaba donde de verdad duele: la inspección pide **ocho fotos** y son dos
  inspecciones por alquiler, así que eran dieciséis viajes al selector con el
  cliente delante.

  El botón de **galería** acepta varias; el de **cámara sigue de una en una**,
  porque así funciona hacer una foto. Suben en serie y no en paralelo: son fotos
  de móvil que se redimensionan en el propio navegador, y ocho a la vez con mala
  cobertura compiten por el ancho de banda y bloquean el hilo del canvas.

  Una foto que no vale —formato raro, demasiado grande— **no cancela el lote**:
  se avisa de ella y suben las demás. Rechazarlo entero obligaría a repetir la
  selección.

  Verificado: tres fotos de una sola selección, y el input de cámara sin
  `multiple`.

- [x] **M-6 · El recorte ya no se come el coche.** También aquí el apunte estaba
  a medias: la mitad del peso —«se descarga la imagen completa para pintarla a
  347 px»— ya estaba resuelta, porque se generan miniaturas al subir y la
  galería pinta `thumbnailUrl`.

  Lo que seguía mal era el encuadre. Las fotos salen del móvil en vertical
  (1086×1448) y la caja es apaisada: con `object-fit: cover` se escalaban hasta
  llenarla y **se recortaba el coche**. La imagen principal pasa a `contain`
  sobre fondo neutro, que es lo que ya hacía la galería grande. Las miniaturas
  se quedan con `cover` a propósito: ahí la foto es un botón para abrir la
  grande, no el sitio donde se mira el coche.

  Verificado con una imagen de prueba con franjas arriba y abajo: antes se
  perdían, ahora se ven.

- [x] **M-45 · El código de verificación, visible y buscable.** El caso es un
  cliente que llama con el papel delante y dicta el `VLT-…`. El código lo
  escribía la function y **el modelo del frontend ni siquiera tenía el campo**,
  así que no se podía ni ver ni buscar.

  Ahora sale en la cabecera del contrato, con botón de copiar, y **el buscador
  global lo encuentra**. `parseVerificationCode()` acepta las cuatro formas en
  que llega: impreso con guiones, tecleado de corrido, en minúscula y copiado a
  trozos con espacios. Traduce `0`→`O` y `1`→`I`, que no existen en el alfabeto:
  se dicta por teléfono, así que un cero tecleado es casi seguro una O mal oída,
  y rechazarlo dejaría al operador convencido de que el código es falso.

  ⚠️ **Solo consulta si lo tecleado puede ser un código.** Es una igualdad
  exacta sobre 12 caracteres; sin ese filtro se pagaría una lectura de Firestore
  por cada tecla.

  Un test destapó un fallo real: con un espacio delante —lo que deja copiar y
  pegar— el prefijo `VLT` no se quitaba y el código salía de 15 caracteres.
  Primero se limpia, después se quita el prefijo.

  Verificado contra un contrato firmado de verdad en desarrollo, en las cuatro
  formas, y comprobando que un término normal («Dorel») no dispara la consulta.

- [x] **M-46 · Un botón apagado ya lo parece.** «Iniciar entrega» salía en verde
  primario, idéntico a uno activo, estando `disabled`. Ahora baja a 0,45 de
  opacidad, se dessatura y pierde el `:hover`.

  ⚠️ **La lista de clases del selector no es por gusto.** Con la encapsulación
  de Angular la regla del componente es `.btn-primary[_ngcontent-xxx]` (0,2,0),
  así que un `button:disabled` (0,1,1) pierde y el botón se queda verde.
  Anteponer el elemento sube a 0,2,1 y gana — el mismo motivo por el que
  `.is-invalid` va precedido de `input`. **Una clase de botón nueva que no esté
  en la lista volverá a verse encendida.**

- [x] **M-11 · Una reserva cancelada ya no anuncia un cobro pendiente.** El
  saldo dejaba de ser exigible al anular y seguía pintado en rojo, invitando a
  perseguirlo. En una **cerrada sí se sigue enseñando**: ahí el pendiente son
  cargos extra reales, y cerrar no los perdona.

  De paso salieron dos cosas del mismo sitio: la tarjeta tenía **«días» y
  «pendiente» en español duro**, y `getPendingAmount()` sumaba solo señal y
  resto, así que una devolución con 145 € en daños aparecía en la lista como si
  no se debiera nada — el mismo agujero que F-34 tenía en la ficha. Ahora sale
  de `paymentSummary.totalPending`, que los incluye.

- [x] **M-10 · El dashboard ofrece reintentar**, en el estado de error y en el
  aviso de carga parcial, sin recargar la página entera.

  ⚠️ **No he conseguido reproducir el estado de error para verlo en pantalla**, y
  conviene saber por qué: cortar la red no basta, **Firestore sirve de su caché
  local y no rechaza** — el dashboard cargó igual con todo el tráfico abortado.
  Y cortarlo del todo tumba la sesión, porque el guard lee `authorizedUsers`.
  Es la misma lección que dejó M-43. El botón está dentro del bloque
  `@if (loadFailed)` y llama al mismo método que `ngOnInit`, pero **el estado de
  error sigue sin haberse visto nunca con ojos**.

---

## Decisiones tuyas *(resueltas el 5 de septiembre de 2026)*

Salieron de crear los dos coches y los dos clientes desde cero. Ninguna era un
fallo… salvo D-5, que resultó serlo.

- [x] **D-1 · Las preposiciones van en minúscula.** «Arganda del Rey», no
  «Arganda **Del** Rey», que es lo que salía impreso en el presupuesto y en el
  contrato. En un documento que firma un cliente se lee como una falta.

  La regla vive en `LOWERCASE_WITHIN_NAME`, dentro de `capitalizeWords()`, y se
  aplica **también a la dirección del cliente**, que antes se guardaba tal cual
  se tecleara: había dos reglas conviviendo y las dos salen impresas.

  ⚠️ **`el` se ha dejado fuera de la lista a propósito.** Forma parte de
  topónimos donde sí lleva mayúscula —«San Lorenzo de El Escorial»— y sin un
  diccionario no hay forma de distinguirlo. Equivocarse por dejarlo fuera pasa
  en menos casos que al revés.

  Dos tests que congelaban el comportamiento viejo («Vereda **Del** Melero»)
  se han actualizado: eran exactamente lo que esta decisión cambia.

- [x] **D-2 · La versión del coche llega al contrato.** «Dacia Duster Journey
  TCe 130», igual que la oferta que el cliente aceptó.

  Curioso: **el backend ya estaba entero**. `generateContractPdf`, el
  justificante y el presupuesto leían y pintaban `version`; el único eslabón que
  faltaba era que `Reservation.vehicleSnapshot` la guardase. No hace falta
  desplegar functions. Solo afecta a reservas nuevas.

- [x] **D-3 · Un coche nuevo nace con aire acondicionado.** En una flota de 2026
  lo raro es el que no lo lleva, y no es un extra cualquiera: alimenta la letra
  del código ACRISS, que viaja a los documentos. Naciendo a `false`, un despiste
  al dar de alta imprimía «N» —sin aire— en algo que ve el cliente. Es el único
  del equipamiento marcado de salida.

- [ ] **D-4 · Números en inglés fuera del español.** Sin cambios: el formato es
  el español (9.200 km · 423,50 €) porque `LOCALE_ID` se decide al arrancar y no
  puede seguir al selector de idioma. El rumano comparte convención; **en inglés
  se seguirán viendo números españoles**. Se revisará el día que haya un
  operador que trabaje en inglés — hacerlo dinámico es bastante más trabajo.

- [x] **D-5 · «Pago completo del alquiler» no era una convención: era una
  trampa.** El concepto existía en el desplegable de cobro y `rental_payment`
  **no tiene fila sembrada propia**, así que el cobro creaba un documento aparte
  y las de señal y resto se quedaban pendientes para siempre.

  Lo peor no era el desorden. El dinero **sí** contaba como ingreso —está en
  `RENTAL_TYPES`, sale en informes y en «Cobrado»— pero **no** para el estado de
  pago ni para `remainingPaid`, que es justo lo que `canCloseReservation()`
  exige. Es decir: cobrabas el alquiler entero por ese concepto, el dinero
  constaba, y **la reserva no se podía cerrar nunca** sin saltarse un paso del
  workflow con una excepción.

  Ahora `distributeRentalPayment()` lo reparte entre las dos filas sembradas, en
  el orden del alquiler: señal primero, resto después. Lo que sobre **no se
  descarta** —es dinero que el cliente ha entregado— y abre fila propia. 9 tests
  nuevos, incluido el que comprueba que tras el reparto la reserva queda pagada
  y se puede cerrar, que es la razón de ser del arreglo.

- [x] **D-6 · Confirmar la subida de fotos en tu móvil.** *(17 sep 2026, dado
  por hecho por Dorel)* Solo la podía hacer él: al unificar el control se quitó `capture="environment"`,
  que forzaba la cámara e impedía subir un documento de la galería. Ahora abre
  el selector del sistema, que ofrece las dos cosas.

Las cuatro resueltas están **verificadas en el navegador**, no solo compiladas:
«Avenida de la Constitución 45» y «José María de la Cruz» según se teclean,
«Arganda del Rey» en el lugar de recogida, y el aire marcado de salida con el
resto del equipamiento sin marcar.

⚠️ Salió otra vez lo de siempre: `npx tsc --noEmit` dio el visto bueno a un
`(input)="onAddressInput()"` sin argumento. **Las plantillas de Angular solo las
valida el build.**

## Prioridad media

- [x] **M-5 · Subida de fotos de una en una.** *(7 sep 2026 — ver «Lote de pulido»)*
  Los dos `input[type=file]` tienen `multiple: false`. El documento funcional
  pide 8 fotos por inspección (frontal, trasera, laterales, interior, cuadro,
  combustible, daños): son 8 ciclos de abrir el selector. Permitir selección
  múltiple desde galería, manteniendo la cámara de una en una.

- [x] **M-6 · Las fotos de vehículo se recortan mal.** *(7 sep 2026 — ver «Lote de pulido»)*
  Una foto vertical de 1086×1448 se muestra en una caja de 347×180: el recorte
  se come el coche. Además se descarga la imagen completa para pintarla a 347 px.
  Generar miniaturas al subir, o al menos servir tamaños responsivos.

- [x] **M-7 · El formulario de cobro empieza en 0 €.** *(24 ago 2026, con M-14)*
  «Registrar cobro» abría con importe y pagado a 0, cuando la pantalla ya sabe
  que faltan 300 € de resto y 150 € de fianza. Cerrado como parte de M-14, donde
  además pasó a ser obligatorio: con el modelo de liquidar la fila pendiente, un
  formulario a 0 la habría saldado con 0 €. `onPaymentTypeChange()` prerrellena
  importe y pagado con lo que falta del concepto elegido, y `registerPayment()`
  rechaza los importes a 0.

- [x] **M-8 · El PDF del contrato no lleva logo.** *(ya estaba resuelto)*
  `pdf.ts` no dibuja ninguna imagen de marca. El documento que firma el cliente
  sale sin identidad visual. Ahora que los SVG están ordenados es fácil de
  añadir.

- [x] **M-9 · `capitalizeWords` no trata los guiones.**
  «madrid-barajas» se queda en «Madrid-barajas». Capitalizar también tras
  guion y apóstrofo. ⚠️ **Sube de prioridad:** desde N-1 esto ya no se queda en
  el formulario — el 27 de agosto salió impreso en un presupuesto real como
  «Aeropuerto Adolfo Suárez Madrid-barajas, Terminal 4».

  **Resuelto el 28 de agosto de 2026.** Las dos copias privadas —asistente y
  formulario de vehículo— se sustituyen por `shared/utils/text-case.util.ts`,
  que respeta guiones, barras y apóstrofos. 7 tests.

## Prioridad baja

- [x] **M-10 · El dashboard no ofrece reintentar.** *(7 sep 2026 — ver «Lote de pulido»)*
  Cuando la carga falla ya se avisa correctamente, pero la única salida es
  recargar la página. Un botón de reintento es barato.

- [x] **M-11 · Reservas canceladas con «pago pendiente».** *(7 sep 2026 — ver «Lote de pulido»)*
  El listado muestra reservas canceladas con su saldo pendiente en rojo, lo que
  invita a perseguir un cobro que ya no toca. Decidir si se ocultan esos
  importes o se marcan como no exigibles.

- [x] **M-12 · Producción tiene 4 índices que no están en el repo.**
  Lo avisó el despliegue de índices. Revisar si sobran (y borrarlos) o si
  faltan en `firestore.indexes.json`. Uno identificado al revisar M-14:
  `getPaymentsByReservation` consulta `reservationId ==` + `orderBy('createdAt')`
  y funciona en producción, luego el índice existe allí pero no está declarado.

  **Resuelto el 28 de agosto de 2026, y era peor de lo que decía esta nota.** Los
  cinco índices declarados usaban `"arrayConfig": "CONTAINS"` en `clientId`,
  `vehicleId` y `status`, que es el índice de `array-contains` — otra consulta
  distinta. Ninguno servía a las consultas de la app: las que funcionaban lo
  hacían con índices creados a mano desde el enlace del error de la consola. El
  fichero se ha reescrito con los ocho que las consultas piden de verdad,
  declarados con `order`. **Hay que desplegarlos:**
  `firebase deploy --only firestore:indexes`.

- [ ] **M-13 · Avisos de `Cross-Origin-Opener-Policy` en el login.**
  Los emite el popup de Google Auth en el servidor de desarrollo. No afectan a
  producción, pero ensucian la consola y esconden avisos reales.

---

## Pendiente de probar

El ciclo completo del alquiler está ejercitado de principio a fin: vehículo,
cliente, cliente rápido, reserva, contrato, firma, entrega, devolución con
cargos extra, resolución de fianza y cierre. Queda:

- [x] Cobro libre con Redsys contra el entorno de test real — **probado el 31 de
      agosto de 2026**: pago autorizado (código 002329), webhook recibido y
      pago en `paid` en Firestore. También probado el cobro de una fila
      pendiente desde la reserva (M-31), con la reserva pasando a `confirmed`.
- [x] Redsys **en producción, con dinero real** — *31 de agosto de 2026*. Cobro
      libre de 10,00 € contra `sis.redsys.es`, pedido `14182A8C727F`:

      ```
      status: paid · paidAmount: 10
      responseCode: 0000 · authorizationCode: 379521
      notifiedAt: 2026-08-31T17:27:55.981Z
      ```

      El webhook de producción recibió la notificación, validó la firma con la
      clave real y escribió el resultado. **Quedan 10 € cobrados de verdad a
      GATE2FLY: devolver desde el panel de Redsys.**

      ⚠️ Aquel día la pasarela se abrió lanzando el POST **a mano desde la
      consola**, porque el hosting de producción servía aún el bundle anterior.
      **Dorel lo da por bueno el 4 de septiembre de 2026**: ha probado el botón
      ya desplegado hasta la pasarela, sin llegar a finalizar el cobro. Queda
      cerrado; si alguna vez falla, el sitio donde mirar es
      `RedsysPaymentService.openGateway()`, que es el POST compartido por las
      dos pantallas.
- [x] Envío del contrato firmado por email con Resend — **probado de extremo a
      extremo el 29 de agosto de 2026** en `velto-store`, ciclo completo desde
      cero: vehículo → cliente → presupuesto → reserva → señal → contrato →
      link de firma → firma del cliente → email. Contrato `C-TUKT8S-2026`,
      `emailedAt: 2026-08-29T11:20:03.933Z` en Firestore, que solo se escribe si
      Resend devolvió `ok`. Remitente `reservas@veltorent.com`, destinatario
      `dbindea@gmail.com`. **Repetido en producción el 31 de agosto** (C-23):
      contrato `C-1342VA-2026`, remitente `reservas@veltomobility.com`,
      respuesta `200` y no `403` — que es lo que prueba que Resend tiene el
      dominio verificado.
- [x] Módulo de mantenimiento de vehículos — **probado el 31 de agosto de 2026**:
      alta completa (tipo, estado, prioridad, coste, proveedor, próxima revisión)
      y guardado en `vehicleMaintenance`, que hasta hoy estaba vacía. Salieron
      M-38 y M-39.
- [x] Subida de fotos dentro de una inspección — **probada el 31 de agosto de
      2026**: sube a Storage bajo `inspections/` y se muestra en la ficha.
- [x] Registro de daños en la devolución — **probado el 31 de agosto de 2026**:
      zona, gravedad y descripción quedan registrados en la inspección.
- [x] Cancelación de una reserva — **probada el 31 de agosto de 2026**. Sacó
      M-36 (no se podía cancelar una reserva confirmada) y M-37 (el estado del
      pago en inglés).
- [x] Excepciones de workflow desde la UI — **implementadas y probadas el 1 de
      septiembre de 2026** (N-7): motivo obligatorio, el paso se desbloquea y
      queda registrado con autor y fecha en la ficha de la reserva.
- [x] **N-4 end-to-end** *(4 sep 2026: descuento del 10 % congelado en el snapshot)*: poner un 10 % a un cliente, crear reserva y comprobar
      que el snapshot congela el porcentaje; luego retirárselo y verificar que
      la reserva anterior no se mueve
- [ ] **N-4 + bloqueo**: marcar `blocked` a un cliente con descuento y
      comprobar que se retira y queda anotado en el histórico
- [x] **N-3 en el PDF real**, tras desplegar las functions a mano.
      *(27 ago 2026, 23:30)* Desglose correcto en presupuesto y contrato, en las
      dos direcciones de IVA.
- [x] **N-1 end-to-end** *(4 sep 2026: enlace corto abierto sin sesión, 200 application/pdf)*: generar un presupuesto, abrir el enlace y comprobar
      que se ve desde un móvil sin sesión
- [x] **N-2 end-to-end** *(4 sep 2026: regenerado, el enlace del cliente sigue vivo)*: cobrar la señal, emitir el justificante, regenerarlo
      y verificar que **el primer enlace sigue funcionando**
- [x] **Fianza a 0** — **probado el 31 de agosto de 2026**: no siembra fila de
      fianza, la marca «Exenta» con su motivo, y el motivo es obligatorio en el
      asistente. Usada además como caso peor de M-33.
- [x] **El presupuesto en los tres idiomas**, cambiando el idioma de la
      plataforma antes de generarlo. *(27 ago 2026, 23:30)* es/en/ro correctos
      contra la function desplegada; el rumano con `ă ș ț` y `€` sin cajas
      vacías. Falta repetirlo con el **justificante** y el **contrato**.
- [x] **Los tres PDF abiertos en un visor real.** *(27 ago 2026, noche)* Vistos
      en el visor del navegador, en español. El logo, los filetes y el turquesa
      salen bien. De mirarlos salieron dos correcciones que las medidas no
      detectaban: el título del presupuesto al doble de tamaño que el del
      contrato y las etiquetas «Lugar de entre…» recortadas. Falta repetirlo en
      **en** y **ro**.
- [x] **Elegir y conectar el dominio de los enlaces al cliente.** *(17 sep 2026)*
      Decidido por Dorel: **`store.veltorent.com`** en desarrollo y
      **`rentalcar.veltomobility.com`** en producción. Ya era lo que decían los
      dos `functions/.env.<proyecto>` —la línea de producción está ahí desde el
      31 de agosto— y los dos dominios responden `200`. Comprobado además que el
      `/d/…` de producción **lo contesta la function y no la SPA**: devuelve
      `404` a un id inventado, que es lo correcto; si lo hubiera capturado el
      catch-all, la respuesta habría sido `200` con el `index.html` y el cliente
      habría acabado en la pantalla de login.

      ⚠️ **No apuntar la raíz de `veltorent.com` a este hosting.** La §11 del
      documento funcional reserva ese dominio para la **web pública** de coches
      y deja la app interna en `store.veltorent.com`. Este proyecto de Firebase
      sirve el backoffice: si se le cuelga la raíz, se cierra la puerta a la web
      pública. Usar un subdominio (`store.` o uno propio para documentos).
      `veltomobility.com` sirve igual; la elección es comercial, no técnica.
- [x] **Probar un enlace corto desde el móvil**, fuera de la sesión del
      operador. *(17 sep 2026, dado por hecho por Dorel)*
- [x] **Revisar los secrets de empresa** antes de dar por buena la marca.
      *(17 sep 2026)* **Ninguno de los cuatro existe en producción** —
      `VELTO_COMPANY_NAME`, `_ADDRESS`, `_PHONE` y `_REGISTRY` dan error al
      accederlos—, así que manda `company-config.ts` y lo que imprimen los PDF
      es lo que dice el código. Era la duda al revés de la que había: el riesgo
      era que un secret viejo tapara al código, y no hay ninguno.
- [x] **Confirmar los datos registrales con la gestoría.** *(17 sep 2026)*
      Dorel confirma que el bueno es **M-893718**, el de la factura. Ya es lo
      que lleva `company-config.ts` desde el 7 de septiembre y, por lo de
      arriba, lo que sale impreso.

---

# Funcionalidades nuevas

Anotadas el **26 de agosto de 2026**. No son mejoras de algo existente: hay que
construirlas. Cada una lleva lo que ya hay en el código y **lo que falta decidir
antes de programar**.

**Las cuatro están construidas.** N-3 y N-4 el 26 de agosto de 2026, porque
modificaban el mismo sitio —`pricingSnapshot`— y el mismo PDF; N-1 y N-2 el 27,
por la misma razón entre ellas: los dos son documentos cortos que comparten
plantilla, subida a Storage y enlace.

Nota transversal: todo lo que se guarde en el snapshot es **histórico
congelado**. Si mañana cambia el IVA o se le retira el descuento a un cliente,
los contratos ya emitidos tienen que seguir cuadrando.

✅ **Desplegado el 27 de agosto de 2026.** Las cuatro están en producción:
`generateQuotePdf`, `generateBookingConfirmationPdf` y `generateContractPdf`
responden (verificado: devuelven `UNAUTHENTICATED` a una llamada sin sesión, no
404), y el hosting sirve ya la app con la marca nueva.

## Estado de despliegue — 27 de agosto de 2026, tarde

✅ **Verificado en vivo:** el rewrite `/d/**` ya funciona
(`velto-store.web.app/d/q…` devuelve `200 application/pdf`). Los enlaces
cortos de presupuesto y justificante están operativos.

⚠️ **Todo lo commiteado el 27 por la tarde está SIN desplegar.** Comprobado
leyendo el CSS vivo: no contiene el `aspect-ratio` del logo nuevo, así que el
hosting es anterior a esa tanda. Hacen falta **los dos** despliegues:

```bash
npm --prefix functions run deploy   # PDF: IVA, tipografía, firmas, títulos
firebase deploy --only hosting      # logo, precio neto en el asistente
```

Sin el de functions, los PDF siguen saliendo con el formato viejo **y con el
IVA en la dirección antigua**, que ahora ya no coincide con lo que enseña la
app: la app mostraría neto + IVA y el PDF extraería el IVA del total.

Los dos despliegues siguen pendientes al cierre del 27 por la noche, y ahora
arrastran además lo de esa noche: el ajuste manual en negativo y la pantalla de
reserva reordenada (hosting), y la escala tipográfica del presupuesto y del
justificante (functions). Ver
[pruebas-modulos-2026-08-21.md](pruebas-modulos-2026-08-21.md), C-2 a C-4.

Para comprobar que el rewrite sigue vivo tras cualquier despliegue de hosting:

```bash
curl -s -o /dev/null -w "%{http_code} %{content_type}
" https://velto-store.web.app/d/qXXXX
# application/pdf → bien | text/html → el rewrite no está
```

---

## ✅ N-1 · PDF de presupuesto, antes de cerrar la reserva *(27 ago 2026)*

Botón **«Generar presupuesto»** en el resumen del asistente, justo encima de
«Crear reserva», porque es el paso que va antes en una conversación real.

**Decisiones tomadas:**

1. **Efímero.** No se crea documento en Firestore, no existe el estado `quote`,
   y el coche **sigue disponible** para cualquier otro. El PDF lo dice con esas
   palabras, para que el cliente no crea que tiene el coche apartado.
2. **Validez de 7 días**, impresa como «Válido hasta». Es un compromiso
   comercial, no técnico: sin persistencia no hay nada que respete ese precio
   automáticamente.
3. **Se comparte por enlace**, pensado para pegar en WhatsApp.

**La tensión, y cómo se resolvió.** «Efímero» y «enlace para WhatsApp» se
contradicen a medias: un enlace exige que el archivo viva en algún sitio. El PDF
se sube a Storage y se devuelve su URL, pero no se escribe **nada** en
Firestore. Es efímero en lo que importa —no hay presupuesto que gestionar,
caducar ni limpiar—; lo único que queda es el archivo.

**Lo aplicado:**

- `generateQuotePdf` (callable, auth). Cada presupuesto va a
  `quotes/{uuid}/quote.pdf`: dos presupuestos del mismo coche el mismo día son
  ofertas distintas, y sobrescribir una con otra cambiaría un documento ya
  enviado.
- A diferencia de la reserva, **no recalcula el precio**: no hay reserva de la
  que derivarlo y duplicar el motor de tarifas en functions daría dos copias que
  mantener. Es aceptable porque el documento no es vinculante y quien llama es
  un operador autenticado que ya puede pactar cualquier precio a mano.

**Rastro pendiente:** sigue habiendo CSS `.status-quote` en cuatro componentes
para un estado que ahora ya sabemos que **no va a existir**. Es CSS muerto.

## ✅ N-2 · PDF de la reserva confirmada, sin contrato firmado *(27 ago 2026)*

**Justificante de reserva**: documento corto y propio —localizador, coche,
fechas, importes, estado de los pagos y qué falta por hacer—. Se descartó
mandar el contrato sin firmar: por muy marcado que fuera, es un contrato en las
manos del cliente antes de tiempo.

**Decisiones tomadas:**

1. **Documento propio**, no el contrato en estado `generated`.
2. **Solo desde `confirmed`.** Antes de cobrar la señal, un papel titulado
   «justificante de reserva» afirmaría algo que no ha pasado. Lo comprueban las
   dos capas: la tarjeta no aparece en la UI y la function lo rechaza con
   `failed-precondition`.
3. **Se comparte por enlace**, igual que el presupuesto.

**Lo aplicado:**

- `generateBookingConfirmationPdf` (callable, auth), que lee la reserva y
  **no escribe nada de vuelta**. Ni `contractStatus`, ni `contractInfo`, ni
  cambio de estado. Es la salvaguarda que pedía el planteamiento: que el cliente
  tenga este PDF no puede acercar la entrega ni un paso. Los guards siguen
  siendo lo único que decide.
- El PDF dice explícitamente **«NO es el contrato de alquiler»**, y la lista de
  «qué falta por hacer» se adapta: firmar, pagar el resto, dejar la fianza,
  traer la documentación — solo aparece lo que de verdad está pendiente.
- Al regenerarlo se **reutiliza el token de descarga** del archivo anterior, así
  que el enlace que el cliente ya tiene en su chat sigue funcionando. Escribir un
  token nuevo lo habría roto en silencio.

**Localizador:** `R-XXXXXX` a partir del id, misma convención que el número de
contrato, para que los dos documentos de un alquiler se citen igual.

## ✅ N-3 · Desglose del IVA en el contrato *(26 ago 2026)*

El precio mostraba solo el total con IVA incluido. Ahora el contrato, el
asistente y el detalle de la reserva enseñan base imponible, IVA y total.

**Decisiones tomadas:**

1. **21 % fijo en constante**, `DEFAULT_VAT_RATE = 0.21` en `pricing.util.ts`.
   Se descartó hacerlo configurable en Ajustes —que sigue siendo un
   placeholder— y por vehículo, que solo tendría sentido con flota en Canarias.
2. **Se ve en el PDF y en la app** (resumen del asistente y detalle de la
   reserva), no solo en el contrato: el operador ve lo mismo que el cliente.
3. **La fianza no lleva IVA** y las multas tampoco; combustible, limpieza,
   kilómetros y daños sí.

**Lo aplicado:**

- `extractVat()` en `pricing.util.ts`. El IVA se calcula **por resta**
  (`vat = total − base`), no multiplicando la base, para que `base + vat` sea
  exactamente el total: redondear las dos partes por separado desviaba un
  céntimo con frecuencia suficiente como para que se notara en un contrato.
- `pricingSnapshot.vatRate` congela el tipo al crear la reserva. Una reserva
  anterior a este campo cae al tipo general vía `resolveVatRate()`, que es el
  que su precio ya incluía —el campo registra el tipo, nunca lo cambió—.
- El PDF imprime base, IVA y «Total alquiler (IVA incl.)», y etiqueta la fianza
  como **«no sujeta a IVA»**. Etiquetas en los tres idiomas en `pdf.ts`. La
  cláusula 4 ya decía que el precio «figura desglosado»; ahora es cierto.
- En functions la constante y la aritmética están **duplicadas a propósito**:
  app y functions compilan con tsconfigs distintos y no pueden compartir módulo.
  Va comentado en ambos lados.

**Verificado** renderizando el PDF en local en tres escenarios —sin descuentos,
con los dos descuentos, y una reserva antigua sin `vatRate`—: los tres imprimen
289,26 + 60,74 = 350,00 y 413,22 + 86,78 = 500,00 respectivamente.

**Queda fuera:** los cargos extra de la inspección de devolución no se
desglosan. El contrato se genera antes de que existan, y tocarlo implicaba
entrar en la lógica de pagos recién estabilizada en M-14.

## ✅ N-4 · Descuento de fidelidad por cliente *(26 ago 2026)*

Un porcentaje en la ficha del cliente que se aplica a sus reservas nuevas.

**Decisiones tomadas:**

1. **Separados y acumulativos.** Tarifa → descuento de fidelidad → ajuste
   manual encima. `loyaltyDiscount` y `manualAdjustment` viven como campos
   distintos del snapshot, ambos con signo. Fundidos en un solo número, el
   desglose de N-3 no habría podido justificar cada línea.
2. **Se asigna a mano**, no se gana por umbrales. Independiente de
   `trustLevel`, salvo que **bloquear a un cliente retira el descuento**.
3. **Tope del 30 %** y registro de cada cambio con autor y fecha.

**Lo aplicado:**

- `resolveRentalPrice()` en `pricing.util.ts` es ahora **la única autoridad
  sobre el precio**: la usan el asistente y `reservation.service.ts`, que lo
  recalcula en vez de fiarse de la cifra que enseñó la UI. 22 tests nuevos.
- El `manualAdjustment` mide contra el precio **ya descontado**, no contra la
  tarifa. Cambiar de cliente en el asistente descarta un precio acordado
  previo: la base sobre la que se pactó ya no es la misma.
- `Client.loyaltyDiscountPercent` + `loyaltyDiscountHistory[]`, append-only con
  autor, fecha y motivo, al estilo de `workflowExceptions[]`. El histórico se
  reconstruye en JS y **no** con `arrayUnion()`: `cleanData()` recorre el
  payload con `Object.entries()` y habría aplanado el centinela a `{}`, que es
  exactamente cómo `stripUndefined()` corrompió los timestamps en F-4.
- El formulario recorta al tope mientras se escribe, para que nadie teclee 50 y
  guarde 30 sin enterarse. La ficha del cliente muestra el descuento como badge.
- El contrato imprime tarifa, descuento con su porcentaje y ajuste acordado,
  **solo cuando movieron el precio**: un alquiler sin descuentos se lee igual
  que antes.

**Queda fuera:** el descuento no se aplica a reservas ya creadas, por diseño —
el snapshot es histórico congelado.

## ⛔ N-5 · Pre-reserva desde la web pública — **fuera de este proyecto**

⚠️ **Decisión de Dorel del 7 de septiembre de 2026: esto NO se construye aquí.**
La pre-reserva vivirá en la **web pública de coches**, que es un proyecto
aparte, y se enlazará con este backoffice desde allí.

Lo que sigue se conserva porque describe el flujo que ese otro proyecto tendrá
que implementar, y porque marca **qué tendrá que ofrecer este lado**: crear la
reserva, cobrar la señal y autocancelar lo que no se pague. Ahí es donde
aparecerá la frontera entre los dos sistemas —seguramente una Cloud Function
con su propia autenticación—, y conviene tenerlo pensado antes de abrirla.

*(Planteamiento original, anotado el 29 ago 2026:)*

El cliente elige coche en una web pública, recibe por WhatsApp un enlace de
pre-reserva con **validez de 3 horas**, y en ese plazo paga la señal por TPV o
contacta para pagarla en efectivo. Si es conocido y es horario de oficina,
Dorel puede darla por confirmada **sin señal**. Lo que no se paga, se
autocancela.

**Lo que se propuso, y por qué.** Una colección aparte, `preReservations`, y no
un estado más dentro de `reservations`:

- Una pre-reserva **no tiene cliente** — alguien de la web deja un teléfono y
  poco más. Meterla en `reservations` obliga a inventar clientes fantasma.
- Sus reglas de Firestore son distintas: la lee un desconocido con un token.
- Al caducar se queda donde está y **no ensucia** el listado de reservas ni los
  informes, como sí hace hoy una `cancelled`.
- Al pagar **se convierte**: nace la reserva de verdad y el flujo arranca en el
  paso 1, sin que el workflow sepa que existió la pre-reserva.

Forma tentativa: vehículo y precio congelados como en la reserva, `contact`
suelto, `status`, **`expiresAt`**, `token`, `holdMinutes`, y `confirmedBy` /
`confirmedReason` para cuando se confirma a mano sin cobro.

⚠️ **Lo delicado es la disponibilidad.** `searchAvailability()` tendría que
mirar también las pre-reservas vivas, y con una regla escrita: *una caducada no
bloquea aunque el trigger todavía no la haya marcado*. Fiarse solo del trigger
deja una ventana en la que el coche está bloqueado por algo muerto.

El trigger sería una function **programada** (`onSchedule`, cada 10-15 min) —
la primera del proyecto, hoy todas son llamables o webhooks — y trae consigo
Cloud Scheduler, que hay que habilitar en los dos proyectos.

**Cuatro decisiones antes de tocar nada:**

1. ¿La pre-reserva **bloquea** el coche de verdad durante las 3 horas, o pueden
   convivir varias y gana quien paga? Lo primero es honesto, lo segundo vende.
2. Al confirmar a mano sin señal, ¿la reserva nace `confirmed` con señal 0 y
   motivo obligatorio —como la fianza exenta— o `reserved` esperando cobro?
3. Si el pago por TPV llega **dos minutos después** de caducar, ¿se acepta o se
   devuelve? Redsys puede confirmar tarde.
4. El PDF: ¿un cuarto documento, o el presupuesto con una caja de «válido hasta
   las HH:MM»? Lo segundo reaprovecha plantilla, precios e IVA.

## ✅ N-8 · Sellar el contrato con el certificado FNMT *(hecho el 4 sep 2026)*

Funcionando en los dos entornos. El contrato firmado sale con firma PKCS#7 del
certificado de la empresa: `/ByteRange`, `Adobe.PPKLite`, `adbe.pkcs7.detached`
y el motivo «Contrato de alquiler C-…».

**El hueco de la firma se quedó corto en el primer intento.** Reservé 8192 bytes
«porque una firma ronda los 3-4 KB» y el certificado real falló con *Signature
exceeds placeholder length: **11916 > 8192***: el certificado FNMT de
representante incrusta la cadena completa de la autoridad. Ahora son 32 KB, con
margen para cuando se renueve y la cadena crezca.

⚠️ **Y ese fallo destapó un error de diseño mío.** La primera versión decidía si
imprimir «Firmado digitalmente con certificado digital» **antes** de intentar
sellar, así que el contrato de prueba salió afirmando una firma que no llevaba:
justo el problema que N-8 venía a arreglar, pero intermitente y silencioso.
Corregido: si el sellado falla, **el PDF se reconstruye sin la frase**. La
promesa y la realidad se deciden juntas.

El sellado **nunca aborta la firma**: si falla se guarda sin sellar, porque
perder el sello es un problema y perder la firma que el cliente acaba de hacer
es uno mucho peor.

**Sobre las dependencias.** El paquete habitual `@signpdf/placeholder-plain`
arrastra `pdfkit` → `crypto-js` con vulnerabilidades **críticas**, y ni siquiera
se usaría: el contrato se genera con `pdf-lib`. Se usa
`@signpdf/placeholder-pdf-lib`, que solo depende de `@signpdf/utils`. Auditoría
de lo añadido: cero vulnerabilidades.

⚠️ **Seguridad, 4 de septiembre de 2026.** Aparecieron el `.p12` y su base64 en
`public/` del repositorio. No llegaron a commitearse ni a publicarse —hosting
sirve `dist/`— pero un `git add .` los habría subido. Añadidas reglas a
`.gitignore` para `*.p12`, `*.pfx`, `*.key` y `cert.b64`. **Quien tenga ese
fichero y la contraseña puede firmar contratos en nombre de la empresa**: la
copia local hay que borrarla, el sitio del certificado es Secret Manager.

Sin sellado de tiempo, por decisión: la firma acredita quién y qué, no la fecha
ante un tercero. Se puede añadir después sin rehacer nada.

## N-8 (planteamiento original) *(anotado el 2 sep 2026)*

Dorel ya tiene el certificado FNMT de representante de la empresa. La idea es
sellar con él el PDF del contrato, después de que el cliente firme.

⚠️ **Hoy el contrato afirma algo que no es cierto.** En la casilla del
arrendador se imprime «Firmado digitalmente con certificado digital», y el
código lo reconoce en un TODO de `pdf.ts`:

> *apply the actual certificate to the generated PDF. Until then this states the
> intent; the note is not a substitute for the signature.*

Es una frase que va al cliente afirmando una firma que no existe. **Si N-8 se
retrasa, esa línea debería quitarse mientras tanto.**

**Qué implica.** El sellado va como último paso, después de incrustar la firma
manuscrita del cliente: un PDF firmado no se puede tocar sin romper la firma.
Son cuatro pasos —reservar el hueco de firma, calcular el hash, firmar con la
clave privada del `.p12`, reinsertar— y `pdf-lib` no firma, así que entra
`@signpdf` con `node-forge`. Las dos son JavaScript puro, sin binarios que
compilar. El `.p12` va a Secret Manager en base64, nunca al repositorio.

**Coste: prácticamente cero.** Librerías libres, certificado ya comprado, y
firmar son milisegundos de CPU. Lo único que puede costar es el **sellado de
tiempo**, que acredita *cuándo* se firmó; se puede empezar sin él y añadirlo
después.

**Complejidad: media, un par de días.** La mayor parte del tiempo se va en
comprobar que Adobe Reader valida la firma, que es donde esto suele fallar.

Tres cosas que vigilar:

- El certificado FNMT de representante **caduca a los dos años**. Si expira sin
  renovar, los contratos nuevos dejan de firmarse.
- El **orden importa**: sellar antes de incrustar la firma del cliente
  invalidaría el documento.
- Probarlo en los dos entornos.

**Lo que NO arregla, y conviene tener claro.** El certificado firma *como la
empresa*: acredita que el documento no se ha alterado y que lo emitiste tú. La
firma **del cliente** sigue siendo un trazo en un canvas —firma electrónica
simple, válida pero con poco peso probatorio si él la niega—. Sellar con el
certificado de la empresa no la convierte en cualificada. Para eso haría falta
un prestador de servicios de confianza, que cobra por firma y es otro
desarrollo.

## ✅ N-9 · QR de verificación en el contrato *(hecho el 4 sep 2026)*

En la casilla del arrendador van ahora **un QR y un código corto legible**,
`VLT-8QPB-YNT4-9AXJ`, junto a la línea «Firmado digitalmente con certificado
digital».

**Qué problema resuelve, y cuál no.** Un QR **no puede validar una firma
electrónica** — eso lo hace Adobe Reader o VALIDe abriendo el PDF. Lo que
resuelve es el **papel**: quien tiene una copia impresa no podía comprobar nada.
Con un CSV, como los de la Administración, confirma que el contrato existe, que
está firmado y —comparando la huella— que su fichero es el que emitimos. Los
textos del PDF y de la página dicen exactamente eso y no más.

**Decisiones de Dorel:**

- QR a una **página pública propia**, no al PDF suelto ni a VALIDe.
- La página **no muestra datos personales**: número de contrato, fecha de firma,
  matrícula, estado y huella SHA-256. Quien escanee un contrato olvidado en un
  mostrador no debe ver el nombre ni el DNI de nadie.
- **El QR no sustituye a la frase, convive con ella.** Son dos hechos distintos
  y cada uno es cierto por su cuenta: la frase dice que el PDF lleva el sello
  del certificado de la empresa, el QR sirve para comprobar el papel. Si el
  sellado falla, desaparece la frase y el QR se queda.

**Lo construido:**

- `verification.ts` — el código (12 caracteres sobre un alfabeto **sin `I`, `L`,
  `O`, `U`, `0` ni `1`**, porque se dicta por teléfono y se copia de un papel),
  su formato impreso y la huella. El sorteo va con **muestreo con rechazo**:
  `byte % 30` habría favorecido a los seis primeros símbolos.
- `qr.ts` — la matriz y **los rectángulos que se dibujan**, separados del dibujo
  a propósito (ver abajo). Vectorial, no un PNG: nítido al imprimir y sin un
  mega de imagen en un PDF que ya pesa.
- `getContractVerification`, function **pública** que devuelve cinco datos y
  ninguno personal. Un código mal formado ni siquiera consulta Firestore.
- Ruta pública `/v/:codigo` —y `/v` para teclearlo a mano— **antes** del bloque
  con `authGuard`.

**Las dos trampas, y cómo se resolvieron:**

- El QR va **dentro** del PDF que se sella, así que el código se decide antes de
  construirlo: un PDF firmado no admite cambios y no hay segunda oportunidad.
- La huella se calcula sobre **los bytes que se guardan**, después de sellar y
  después de la posible reconstrucción sin la frase. Calcularla antes daría un
  valor que no coincide con ningún fichero real, y la página le diría al cliente
  que su contrato está alterado.

**Un QR que no se lee tiene la misma pinta que uno que sí.** Por eso la
geometría vive fuera del dibujo y hay un test que **rasteriza los rectángulos
reales y los descifra con un lector** (`jsqr`): un índice de fila invertido o la
zona de silencio olvidada dan un cuadrado de aspecto normal que ningún móvil
entiende, y eso no se ve mirando el PDF.

**Verificado de extremo a extremo en desarrollo**, ciclo completo: reserva nueva
→ contrato → link de firma → firma del cliente → PDF sellado. Y sobre el fichero
real, no sobre la pantalla:

| Comprobación | Resultado |
|---|---|
| QR del PDF firmado, descifrado del render real | `https://store.veltorent.com/v/8QPBYNT49AXJ` |
| `sha256sum` del PDF descargado | `879a6d7c…8ff00272` |
| Huella que enseña la página | **la misma** |
| Sellado | `adbe.pkcs7.detached` presente · la página dice «Sí, con certificado digital» |
| Function sin cabecera de autenticación | cinco datos, ni nombre ni documento ni importe |
| Código inexistente y basura (`../../contracts`) | responden lo mismo |

Desplegada en los dos entornos el 4 de septiembre de 2026: **trece functions**.

⚠️ **Los contratos firmados antes de hoy no tienen código**, así que su QR no
existe y la página responde «no encontrado» si alguien inventa uno. Es lo
correcto y no se migra nada: los datos siguen siendo desechables.

---

## ✅ N-12 · Ajustes *(hecho el 4 sep 2026)*

El último placeholder. Dos pestañas, según lo que decidió Dorel: **valores por
defecto de la operación** y **usuarios autorizados**. Se descartaron los datos de
empresa —hoy los leen las Cloud Functions de `company-config.ts` y los `.env`, y
moverlos a Firestore es otro trabajo— y los textos del contrato, que son texto
legal y editarlos sin control se lamenta después.

**Los cinco ajustes, y hasta dónde llega cada uno:**

| Ajuste | A qué afecta |
|---|---|
| Fianza propuesta | Con la que abre el asistente y nace un vehículo nuevo. Manda la del coche si la tiene |
| IVA general | Reservas nuevas. **Se congela en cada una** |
| Validez del presupuesto | El «Válido hasta» del PDF. Lo lee la Cloud Function |
| Caducidad del enlace de firma | Los enlaces ya emitidos conservan la suya |
| Km incluidos por día | Con los que nace un vehículo nuevo |

⚠️ **Todo son valores por defecto para lo que se cree a partir de ahora.** Ni una
reserva hecha, ni un contrato firmado, ni un enlace enviado se mueven: cada uno
lleva los suyos congelados. Es lo que hace que sea seguro tener el IVA
configurable, y la pantalla lo dice antes de que nadie se lo pregunte.

**Las dos que viven en el backend** —validez del presupuesto y caducidad del
enlace— las lee `functions/src/settings.ts` del mismo documento. Sin eso, la
pantalla habría ofrecido dos campos que no cambiaban nada del PDF.

**Probado de extremo a extremo**: con la validez puesta a 15 días, un presupuesto
generado el 4 de septiembre salió con «Válido hasta: 19/09/2026»; con la fianza a
250, el asistente y el alta de vehículo la propusieron. Después se devolvieron a
7 y 150.

**Usuarios**: alta por correo de Google, rol, quitar y dar acceso, y borrar solo
lo ya desactivado. El email **se normaliza a minúsculas** —es el id del
documento, y `AuthService` lo busca por id exacto: guardado con mayúsculas, la
persona queda dada de alta y sin poder entrar—. Y **nadie puede desactivarse ni
degradarse a sí mismo**: el único administrador que se quite el acceso ya no
puede volver desde la aplicación.

- [x] **M-41 · `authorizedUser().email` salía siempre vacío.** *(4 sep 2026)*
  `AuthService` guardaba `userDoc.data()`, y **`data()` no incluye el id del
  documento** — que aquí *es* el email. Cualquier documento que no repitiera el
  email dentro dejaba la señal sin él.

  Se vio a la primera en la pantalla de Ajustes: la fila del propio usuario salía
  sin la marca «Tú» y **con el botón de quitarse el acceso a uno mismo**, que es
  justo la acción de la que no se puede volver. Es el mismo despiste que M-29 con
  `contract.id`.

---

## N-11 · Permisos por rol, hasta el último botón *(anotado el 4 sep 2026)*

Dorel quiere dar de alta a **compañeros de agencia con permisos reducidos**. La
mitad está hecha; esta tarea es la otra mitad.

**Ya funciona** (N-12): `permissions.util.ts` es la única autoridad, con la tabla
de rol → permisos y 12 tests. El menú y los guards de ruta la consultan, así que
un empleado **no ve ni entra** en Informes, Gastos ni Ajustes. Las reglas de
Firestore ya distinguen administrador para `authorizedUsers` y `settings`.

**Falta lo fino**, que es lo que gobierna botones dentro de una pantalla. Los
permisos ya están **declarados** en la tabla —`editPricing`, `grantDiscounts`,
`waiveDeposit`, `deleteRecords`, `cancelReservations`— y todavía no los consulta
nadie:

1. **Precios y descuentos.** El precio acordado del asistente, el descuento de
   fidelidad en la ficha del cliente y la exención de fianza. Es donde se regala
   dinero sin que se note.
2. **Borrar y cancelar.** Borrar vehículos, clientes o gastos, y cancelar
   reservas.
3. **Las reglas de Firestore que lo respalden.** Sin esto lo anterior es
   decoración: un guard oculta un botón, no impide una escritura. Hoy cualquier
   usuario autorizado puede escribir en `reservations`, `clients`, `vehicles` y
   `expenses`.

**Tres decisiones antes de tocar nada:**

- ¿Un empleado **ve** el precio y no puede cambiarlo, o tampoco lo ve? Lo primero
  es lo normal —tiene que decírselo al cliente— pero deja el margen a la vista.
- ¿Y los **gastos de un vehículo** dentro de su ficha? Hoy Gastos entero le queda
  cerrado, pero la pestaña del coche es otra puerta a lo mismo.
- ¿Hace falta un **tercer rol**? Con «administrador» y «empleado» no hay sitio
  para alguien que lleve la caja pero no la configuración.

⚠️ **Un permiso denegado tiene que explicarse.** Un botón que desaparece sin más
hace que el compañero llame preguntando qué le pasa a la aplicación. Igual que el
workflow dice «Falta contrato firmado», esto debería decir «Tu rol no permite
cambiar precios».

⚠️ **Y la tabla y las reglas tienen que decir lo mismo.** Son dos ficheros que
se editan por separado y nada los ata: cuando se añada un permiso, hay que tocar
los dos. Es la misma pareja UI/servicio que ya sostiene el workflow.

---

## ✅ M-42 · Un botón que no hace nada, en toda la aplicación *(4 sep 2026)*

Con el formulario de usuarios vacío, «Dar acceso» **no hacía nada**: el botón
estaba deshabilitado y nada decía por qué. El mismo patrón estaba repartido por
media aplicación, y en el resto la explicación era un `alert()` del navegador
—una ventana que hay que cerrar para poder ver el campo que te está señalando— y
casi siempre **en español duro, sin traducir**.

**Decisiones de Dorel:** el botón se pulsa siempre y es él quien dice qué falta,
con el campo marcado en rojo suave; y los obligatorios llevan asterisco desde que
se abre el formulario. Se descartó el toast, «molesto a la larga».

**Lo aplicado**, en una sola pieza para los diez formularios:
`FieldProblems` —campo → clave de i18n—, `<app-form-error>` y los estilos de
estado en `styles.scss`.

⚠️ **Una sola función de validación por formulario**, no dos: la que pinta la
pantalla es la que llama el servicio antes de escribir. Con dos, la pantalla
acaba dejando guardar algo que el servicio rechaza.

⚠️ **El resumen junto al botón solo donde hace falta.** En el formulario de
vehículos, con 29 campos, es lo único que sirve: el campo en rojo puede quedar a
dos pantallas de scroll. En uno de tres campos repite lo que ya está debajo del
campo y es ruido.

**Formularios cubiertos** (10): ajustes de operación, alta de usuario, gasto,
cliente, vehículo, mantenimiento, cliente rápido del asistente, cobro libre,
inspección de entrega, inspección de devolución —y dentro de ella el alta de
daño— y el registro de cobro de la ficha de reserva.

**Ocho `alert()` de validación retirados**, entre ellos tres seguidos en la
inspección de entrega: se arreglaba el primero, se volvía a pulsar y aparecía el
segundo. Ahora salen los tres a la vez. Uno decía `'Title required'` **en
inglés**, en una aplicación que se usa en tres idiomas y donde ninguno es ese.

**Un fallo de CSS que solo se veía mirando.** El campo se marcaba en la clase
pero seguía del mismo color: `.form-control` la declara cada componente y con la
encapsulación de Angular su regla empata en especificidad con
`.form-control.is-invalid`, así que ganaba la del componente por orden de
inyección. Se resolvió subiendo la especificidad con el elemento
(`input.form-control.is-invalid`).

- [x] **M-43 · Los 27 `alert()` de errores de operación.** *(5 sep 2026)*

  No eran validación de campos —esos ya no existen tras M-42— sino fallos de una
  llamada: «Error al generar el contrato», «Error al subir la foto». Tenían dos
  problemas a la vez, y solo uno era el idioma:

  1. **Eran ventanas del navegador.** Modales: hay que cerrarlas para poder
     mirar la pantalla de la que hablan, no caben dos a la vez y no ofrecen
     hacer nada al respecto.
  2. **La mitad estaban en español duro**, así que un operador con la aplicación
     en rumano leía castellano justo en el peor momento.

  Ahora hay un `NotificationService` y una pila de avisos abajo a la derecha,
  montada en el componente raíz —no en el layout privado— para que las pantallas
  públicas tengan el mismo comportamiento.

  **Las reglas, y el porqué de cada una:**

  - **Un error no se retira solo.** Uno que se desvanece a los cinco segundos es
    uno que el operador se pierde mientras mira otra cosa, y entonces cree que la
    acción salió bien. Los de éxito sí se van: nadie necesita cerrar una buena
    noticia.
  - **El mismo fallo no se apila.** Quien pulsa tres veces un botón roto tendría
    tres avisos idénticos tapándose entre sí. Verificado: tres clics, un aviso.
  - **Reintentar donde se puede reintentar.** Un fallo de red generando un PDF,
    sí; «no hay importe que retener», no — ahí no ha fallado nada, falta un dato.
  - **Se cierra antes de reintentar.** Si vuelve a fallar aparece uno nuevo y se
    ve que ha pasado algo; dejándolo abierto, un segundo fallo idéntico no
    cambiaría nada en pantalla y parecería que el botón no hace nada.

  **Dos cosas que aparecieron al recorrerlo, y son peores que los `alert()`:**

  - **Retener y devolver fianza tenían el `catch` mudo**: solo `console.error`.
    Si fallaba, el operador pulsaba, la fianza no se movía y **la pantalla no
    decía nada**. Un botón mudo con dinero de por medio. Ahora avisa y ofrece
    reintentar.
  - Un `confirm()` y un `prompt()` en español duro (cancelar enlace de firma,
    motivo de la retención). Traducidos. Siguen siendo ventanas del navegador:
    convertirlos en formularios propios es otra tarea, no esta.

  Verificado en el navegador con la llamada real fallando —no simulando el
  aviso—, en los tres idiomas: «Error al generar el contrato / Could not generate
  the contract / Nu s-a putut genera contractul», con su botón de reintentar
  traducido. 10 tests nuevos sobre el servicio.

  ⚠️ **Firestore no rechaza por falta de red.** Al cortarla para provocar el
  fallo, la escritura **se encoló** y salió sola al volver la conexión: el `catch`
  de crear reserva ni llegó a ejecutarse. El SDK es offline-first, y eso
  significa que ese camino solo se prueba con un error que rechace de verdad
  —un callable, un permiso denegado—, no desenchufando la red.

- [x] **M-46 · Un botón deshabilitado que no lo parece.** *(7 sep 2026 — ver «Lote de pulido»)* Salió al mirar la
  captura de M-43: «Iniciar entrega» se pinta en verde primario, igual que uno
  activo, aunque esté `disabled` y lleve debajo su «Falta firma del contrato».
  Se lee como un botón que no responde. Es el primo del problema de M-42: allí
  el botón no explicaba nada; aquí explica, pero no parece apagado.

---

## ✅ N-11 · Permisos por rol, hasta el último botón *(hecho el 4 sep 2026)*

La otra mitad de lo que dejó N-12. Un empleado ya no puede tocar precios,
conceder descuentos, borrar ni cancelar — ni desde la pantalla ni llamando al
servicio ni escribiendo directo en Firestore.

**Decisiones de Dorel del día:**

- **El coste del mantenimiento lo ve.** Quien lleva el coche al taller sabe lo
  que costó porque pagó él. No se toca la ficha del vehículo.
- **Eximir la fianza sí puede.** Exige motivo desde que existe y queda con autor
  y fecha; la fianza a 0 es **lo normal** con un cliente conocido, no la
  excepción, y pedir permiso convertiría cada uno de esos alquileres en una
  llamada. Por eso `waiveDeposit` pasó a la lista del empleado.
- **Dos roles bastan.** Nada de un tercero «por si acaso».

**Las tres capas, y las tres hacen falta:**

1. **La tabla** en `permissions.util.ts`, única autoridad, con `PermissionsService`
   encima para que ningún componente escriba su propia consulta.
2. **La pantalla**: el precio queda en solo lectura, el descuento deshabilitado,
   y borrar y cancelar desaparecen. ⚠️ **Siempre con el porqué al lado** —«Tu rol
   no permite cambiar el precio»—: un botón que se esfuma sin explicación hace
   que el compañero llame preguntando qué le pasa a la aplicación.
3. **El servicio**, que rechaza igualmente. Cualquier camino que no pase por ese
   botón —una pantalla nueva, un atajo— se saltaría el permiso.

**Y las reglas de Firestore, que es lo único que impide de verdad.** Todas las
colecciones tenían `allow write`, que **incluye borrar**: un empleado podía
vaciar la flota desde cualquier cliente de Firestore por mucho que la pantalla le
escondiera el botón. Ahora:

| Colección | Cambio |
|---|---|
| vehicles, clients, payments, inspections, vehicleMaintenance | `delete` solo administrador |
| expenses | lectura y escritura solo administrador — si no, ocultar el menú era decoración |
| contracts | `delete` **denegado a todos**: es el documento que acredita el alquiler |
| reservations | `update` no puede mover `pricingSnapshot` salvo administrador |

⚠️ **Lo que las reglas NO cubren, y conviene saberlo:** el precio con el que una
reserva **nace**. Al crear no hay valor anterior con el que comparar, así que
ahí manda la comprobación del servicio. Un empleado con conocimientos y la
consola del navegador podría crear una reserva al precio que quisiera; no puede,
en cambio, cambiar el de una que ya existe.

**Probado en el navegador forzando el rol en memoria** —sin tocar Firestore, para
no perder el propio acceso de administrador—:

| Comprobación | Resultado |
|---|---|
| Menú | Desaparecen Gastos, Informes y Ajustes; el pie dice «Empleado» |
| Navegar a `/expenses`, `/reports`, `/settings` | Los tres devuelven al **dashboard**, no al login: la sesión es válida, la sección no es suya |
| `/reservations` | Entra, como debe |
| Descuento de fidelidad | Deshabilitado, con «Tu rol no permite conceder descuentos» |
| Precio del asistente | Solo lectura, con «Se aplica el de tarifa» |
| Fianza | **Editable**, según lo decidido |
| Rol real tras la prueba | Sigue siendo `admin` |

⚠️ **Lo que no se ha podido probar: las reglas con un empleado de verdad.** Haría
falta iniciar sesión con una segunda cuenta de Google. Están desplegadas en los
dos entornos y leídas con cuidado, pero no ejercitadas — que en este proyecto no
es lo mismo.

- [x] **M-44 · Adjuntar una factura a un gasto fallaba siempre.** *(4 sep 2026)*
  `storage/unauthorized`: a `storage.rules` le faltaba la regla de `expenses/`,
  así que la ruta caía en el «default deny». Se construyó el módulo con la
  subida como lo único sin probar, y estaba rota desde el primer día.

  **Y arrastraba uno peor.** El gasto se crea antes de subir la factura —su ruta
  de Storage lleva el id dentro—, así que al fallar la subida el gasto quedaba
  guardado, el operador se quedaba en el formulario viendo un error y **volver a
  pulsar creaba un segundo gasto idéntico**. Ahora se recuerda el id para que el
  reintento actualice el mismo, y el aviso distingue «no se ha guardado» de «se
  ha guardado sin la factura».

---

## Lo que quedó fuera de la tanda del 23 de septiembre de 2026

Ocho peticiones de Dorel en un mensaje —el aspa de borrado, el formulario de
mantenimiento, la fianza, los lugares por defecto, la capitalización, el filtro
de reservas, el orden de las tarjetas de la ficha y el menú— están **hechas y
verificadas en el navegador**; el relato está en
[traspaso-sesion.md § 2 quater](traspaso-sesion.md). Aquí va solo lo que se vio
por el camino y **no** se tocó, para que no se busque dos veces.

- [ ] **`resetDeposit()` sigue sin enlazar a ningún botón.** Era código muerto
  antes y lo sigue siendo, pero ahora tiene sentido: desde que vaciar la fianza
  significa 0, quien la vacía por error tiene que acordarse del importe del
  coche. Un «volver al valor del coche» al lado del campo lo resolvería. No se
  añadió porque nadie lo ha pedido y es interfaz nueva.
- [ ] **Varias tarjetas de la ficha de reserva llevan un `grid-column: 1 / -1`
  que no hace nada.** `.detail-grid` cierra mucho antes que ellas —comprobado
  contando la anidación—, así que la declaración es inofensiva y falsa. Se
  quitó de las dos que se movieron; las demás siguen. Si alguien mete una
  tarjeta nueva copiando a la de al lado, copiará también esto.
- [ ] **`reservation-detail.component.scss` se pasa del presupuesto de 20 kB**
  (23,4 kB). Es un aviso de la compilación, no un error, y viene de antes.
- [ ] **El panel propio de fecha no tiene botón de «Vaciar», y no hace falta.**
  Se planteó al arreglar el mantenimiento y se descartó: el aspa cubre ya los
  campos de fecha, hora y fecha-hora, **y además funciona en el móvil**, que es
  donde de verdad no había forma de vaciar una fecha. Anotado para que no se
  construya la segunda mitad de una solución que ya está entera.
- [ ] **Vaciar campos sigue sin arreglarse en el resto de servicios.** Se
  corrigió donde se vio —`vehicle-maintenance.service.ts` y
  `expense.service.ts`—, pero cualquier `updateDoc` con un limpiador que
  descarte `undefined`/`null` tiene el mismo agujero: la clave desaparece y el
  valor anterior sobrevive. Con el aspa en todos los campos, esto pasó de raro
  a estar a un toque. Al tocar un servicio con campos opcionales editables,
  comprobarlo.

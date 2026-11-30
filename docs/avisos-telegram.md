# Los avisos de Telegram

Cómo dar de alta el bot de Telegram, qué avisos salen por él y qué hay que saber
antes de desplegarlos.

Escrito el 18 de octubre de 2026 para el aviso de cobro. Ampliado el 7 de
noviembre de 2026, cuando dejó de haber uno solo, y **el 30 de noviembre de
2026** con los dos que faltaban:

| Aviso | Cuándo | Lo manda |
|---|---|---|
| **Nueva pre-reserva** | al instante, cuando alguien pide que le llamen | `createBookingRequest` |
| **Contrato firmado** | al instante, cuando el cliente firma en su móvil | `signContract` |
| **Cobro recibido** | al instante, cuando el banco confirma | `redsysNotificationWebhook` |
| **Cobro sin fila a la que aplicarlo** | al instante, si el banco aprueba y ningún cobro cuadra | `redsysNotificationWebhook` |
| **Mañana termina un alquiler** | **10:00** de Madrid, todos los días | `sendReturnReminders` |

⚠️ **Los cuatro primeros son el MISMO agujero, tapado cuatro veces.** Las tres
functions que los mandan son **públicas** —las dispara un desconocido o un
cliente desde su móvil, y a cualquier hora—, eran lo único que sabía que algo
había pasado, y lo que dejaban era un correo, una línea de log y nada. La frase
de Dorel con la que nació el primero vale para todos: *«hasta que no vea el email
o entre no me entero»*.

⚠️ **Y el último no es de la misma familia**: no avisa de algo que ha pasado,
sino de algo que va a pasar mañana, y trae el texto que hay que escribirle a una
persona. Por eso tiene módulo propio y los otros cuatro comparten
[telegram.ts](../functions/src/alerts/telegram.ts).

⚠️ **Y desde ese día los avisos llevan `(DEV)` fuera de producción.** La marca la
pone `avisarPorTelegram()` —donde se **envía**, igual que `asuntoDeCorreo()` en
los correos—, así que la llevan los dos y la llevará el que se añada mañana. Hoy
desarrollo escribe por `@VeltoDevBot` y producción por `@VeltoMobilityBot`, pero
`TELEGRAM_CHAT_ID` es **el mismo número** en los dos `.env` y lo único que
separaba los avisos era una decisión que no estaba escrita en el código.

---

## Por qué existe

`redsysNotificationWebhook` era la **única** pieza del sistema que sabía que un
cobro había entrado, y **no avisaba a nadie**. Lo contó Dorel: *«hasta que no
vea el email o entre no me entero»*.

Mientras los enlaces de pago los mandaba él por WhatsApp, el agujero era
molesto: ya sabía que había mandado el enlace. Con la vía de pago desde la web
pasa a ser caro — un cliente paga la señal a las dos de la mañana y la noticia
espera a que alguien abra el panel.

## Por qué Telegram y no SMS

Las tres opciones se midieron el mismo día:

| | Coste | Trabajo | Llega |
|---|---|---|---|
| **Telegram** | **gratis, sin límite** | ~1 h | segundos, con sonido |
| SMS (LabsMobile) | ~0,04 €/mensaje · **< 2 €/mes** a este volumen | ~2 h + alta de cuenta | segundos, sin apps ni datos |
| Push en la PWA | gratis | el mayor: no hay service worker ni FCM | segundos |

Decisión de Dorel: **Telegram**. Y hay un motivo técnico que lo acompaña:
**no añade ni una dependencia**. `fetch` es global en Node 22, así que el
módulo pesa lo que pesa `firebase-functions/logger`, que ya estaba cargado.
Eso importa más de lo que parece — `index.ts` se evalúa entero en cada arranque
en frío, así que una librería de SMS la pagaría también una petición de
`/api/fleet` desde la web pública.

---

## Darlo de alta

### 1. Crear el bot (lo hace Dorel, en el móvil)

1. Abrir Telegram y buscar **`@BotFather`**.
2. `/newbot`, y darle un nombre y un usuario que termine en `bot`.
3. BotFather devuelve un **token** con esta pinta:
   `8123456789:AAE_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`. Ese token **es la llave**:
   quien lo tenga puede mandar mensajes como el bot.

> ⚠️ **El token son las DOS mitades, con los dos puntos en medio — y esto ya
> salió mal.** El 19 de octubre de 2026 los dos secrets se guardaron con solo
> la parte de **después** de los dos puntos: 35 caracteres en vez de 46. Se
> detectó comprobando la forma sin imprimir el valor, y `getMe` lo confirmó al
> reconstruirlo.
>
> ⚠️ **Y el número de delante es el ID DEL BOT, no tu chat.** Se pasaron
> `8831857807` y `8944806803` como «chat id de desarrollo y de producción» y
> eran los ids de `@VeltoDevBot` y `@VeltoMobilityBot`. Un bot **no puede
> escribirse a sí mismo**: con eso puesto, Telegram habría contestado
> `chat not found` en cada cobro y el aviso no habría llegado nunca.
>
> Para comprobar la forma sin que el token aparezca en ninguna parte:
>
> ```bash
> V=$(firebase functions:secrets:access TELEGRAM_BOT_TOKEN --project dev | tail -1 | tr -d '[:space:]')
> printf '%s' "$V" | grep -qE '^[0-9]{8,12}:[A-Za-z0-9_-]{30,}$' && echo OK || echo MAL
> ```

### 2. Saber a qué chat escribir

Un bot no puede escribirle a nadie que no le haya hablado antes. Así que:

1. Abrir una conversación con el bot recién creado y pulsar **Iniciar**.
2. Sacar el id del chat, abriendo esto en el navegador con el token dentro:

   ```
   https://api.telegram.org/bot<TOKEN>/getUpdates
   ```

   En la respuesta, `result[0].message.chat.id`. Es un número, a veces negativo
   (los grupos lo son).

> ⚠️ **Si `getUpdates` devuelve una lista vacía**, es que no se ha pulsado
> Iniciar o que ya se ha consumido la actualización. Se manda cualquier mensaje
> al bot y se vuelve a pedir.

### 3. Guardar el token y el chat

El token es lo **único** secreto. El id del chat no lo es, así que vive en el
fichero de entorno, que está en el repositorio.

```bash
# El token, en los DOS proyectos. Ver el aviso de abajo.
firebase functions:secrets:set TELEGRAM_BOT_TOKEN --project dev
firebase functions:secrets:set TELEGRAM_BOT_TOKEN --project prod
```

Y el chat, a mano, en `functions/.env.velto-store` y en
`functions/.env.rentalcar-veltomobility`:

```
TELEGRAM_CHAT_ID=123456789
```

> ⚠️ **Que no sea el mismo chat en los dos entornos.** En desarrollo se cobra
> contra la pasarela de pruebas: un aviso de dev mezclado con los reales enseña
> una cifra que no ha entrado en ningún sitio. Dos bots, o dos chats del mismo
> bot.

### 4. Desplegar

Las que hablan con Telegram son **cinco**, y cada una monta el secret por su
cuenta:

```bash
# El aviso de cobro y el del cobro huérfano
firebase deploy --only functions:redsysNotificationWebhook --project dev
# El recordatorio de las 10:00 y su vista previa
firebase deploy --only functions:sendReturnReminders,functions:previewReturnReminders --project dev
# La pre-reserva y el contrato firmado (30 de noviembre de 2026)
firebase deploy --only functions:createBookingRequest,functions:signContract --project dev
```

⚠️ **La lista cerrada de lo que puede mandar un Telegram se lee en el
MANIFIESTO, no contando a ojo.** Lo que hay que mirar es
`secretEnvironmentVariables`, y no buscar «TELEGRAM» en el JSON de
`functions:list`: `TELEGRAM_CHAT_ID` viaja en el `.env` a **todo** lo que se
despliegue, así que sale en 17 de las 40 functions de desarrollo y en 22 de las
35 de producción. Buscar la cadena da un falso positivo enorme.

```bash
cd functions
FUNCTIONS_CONTROL_API=true PORT=8377 node node_modules/firebase-functions/lib/bin/firebase-functions.js . &
curl -s http://127.0.0.1:8377/__/functions.yaml -o "$TEMP/manifiesto.json"
node -e "const e=require(require('os').tmpdir()+'/manifiesto.json').endpoints;for(const[n,v]of Object.entries(e))if((v.secretEnvironmentVariables||[]).some(s=>s.key==='TELEGRAM_BOT_TOKEN'))console.log(n)"
curl -s http://127.0.0.1:8377/__/quitquitquit
```

⚠️ **Ojo con `/tmp` en esta máquina**: Git Bash lo mapea a la carpeta temporal
del usuario y **Node lo lee como `C:\tmp`**, que no existe. El `curl` escribe el
fichero y el `node` siguiente falla con `Cannot find module` — y parece que el
manifiesto no se generó, cuando sí. De ahí el `os.tmpdir()`.

Y lo mismo con `--project prod`. ⚠️ **Nunca `--only functions` a secas en
producción**: subiría las cinco de la AEAT, que no van allí todavía.

---

## Lo que hay que saber antes de desplegar

⚠️ **Declarar un secret que no existe ROMPE EL DESPLIEGUE DE TODAS LAS
FUNCTIONS, no solo de la suya.** Esto es peor de lo que parecía y está medido:
el 19 de octubre de 2026, intentando desplegar `generateContractPdf` —que no
tiene nada que ver con Telegram— el CLI abortó con

```
Error: In non-interactive mode but have no value for the secret: TELEGRAM_BOT_TOKEN
```

El CLI valida los secrets del **codebase entero** antes de subir nada, así que
nombrar otras functions no esquiva el problema. Para comprobarlo sin imprimir
el valor:

```bash
firebase functions:secrets:access TELEGRAM_BOT_TOKEN --project prod >/dev/null 2>&1; echo $?   # 0 = existe
```

⚠️ **Por eso en desarrollo estuvo dado de alta EN BLANCO**, con un espacio,
desde ese mismo día. No era un descuido ni una credencial de mentira: era lo que
desbloqueaba el resto de los despliegues mientras el bot no existía. Si vuelve a
hacer falta, el relleno se pone así:

```bash
printf ' ' | firebase functions:secrets:set TELEGRAM_BOT_TOKEN --project prod --data-file -
```

> ⚠️ **Aquí ponía que en producción «todavía NO está» el secret, y era FALSO.**
> Medido el 30 de noviembre de 2026 **sin imprimir ningún valor**: existe en los
> dos proyectos, los dos tokens tienen 46 caracteres con la forma `id:secreto`,
> son **distintos** entre sí, y `getMe` contesta `ok` en los dos —
> `@VeltoDevBot` en desarrollo y `@VeltoMobilityBot` en producción—. Tenía que
> ser así por fuerza y se podía haber deducido: `sendReturnReminders` se
> desplegó a producción el 7 de noviembre declarando este secret, y el CLI
> valida los secrets del **codebase entero** antes de subir nada, así que ese
> despliegue no habría pasado. Otra tabla de inventario escrita a mano que
> envejeció.

⚠️ **Y el otro fallo posible estaba sin comprobar: un bot no puede escribirle a
quien no lo haya arrancado.** El token puede ser perfecto y la entrega fallar con
un 403 «bot can't initiate conversation with a user». Comprobado el mismo día con
`getChat` sobre el chat de los `.env`: los **dos** bots responden `ok` y tipo
`private`, así que la conversación existe de verdad en los dos lados. Y lo
corrobora un envío real: el recordatorio de las 10:00 de producción registró
`{"enviados":1}` el 27 de noviembre, y esa cifra solo sube cuando la API de
Telegram acepta el mensaje.

⚠️ **Lo que separa un entorno del otro NO es el chat.** `TELEGRAM_CHAT_ID` es
**el mismo número** en los dos `.env`: los avisos de desarrollo y los de
producción llegan a la misma persona, por dos bots distintos, y lo único que los
distingue dentro del mensaje es el `(DEV)` que pone `textoDeEntorno()`.

⚠️ **Y la versión del secret se clava en el despliegue.** `defineSecret` monta la
que fuera la última ese día, así que rotar el token **no llega** a una function
hasta que se redespliega. Hoy están todas en la última (producción v2,
desarrollo v3), medido con `functions:secrets:get` y `functions:list --json`. Si
algún día se cambia el token, hay que volver a desplegar las cinco functions que
lo montan.

⚠️ **Sin configurar no falla: se calla.** Si el token o el chat están vacíos,
`avisarPorTelegram()` registra una línea en `info` y sigue. No es un error —
es que no está dado de alta—, y meterlo en los logs como `error` haría que los
logs dejaran de mirarse.

⚠️ **El aviso NUNCA puede tumbar el webhook.** `avisarPorTelegram()` no lanza
nunca y la llamada va además envuelta en su `try`. El orden de prioridades no
admite discusión: cuando esto corre, el dinero ya está en el banco y a la
pasarela hay que contestarle `200` — lo que no se le contesta, lo reintenta.
Perder el aviso es un problema; perder el registro de un cobro real es uno
mucho mayor. Es la misma regla que sella el contrato: antes guardarlo sin
sellar que perder la firma.

⚠️ **Y lleva plazo.** La petición a Telegram va con `AbortSignal.timeout`. Sin
él, una petición colgada dejaría la function esperando hasta su propio timeout, y
Redsys sin respuesta.

⚠️ **El plazo NO es el mismo en los cuatro avisos, y la raya es «¿hay alguien
esperando?»**:

| Quien espera la respuesta | Plazo | Por qué |
|---|---|---|
| Redsys (el webhook) · Cloud Scheduler (las 10:00) | **8 s** | nadie mira una pantalla, y perder el aviso de un cobro es caro |
| un cliente firmando · un visitante pidiendo precio | **4 s** | las dos functions tienen un límite propio de **60 s** |

Lo que compra el plazo corto es no convertir un aviso en un **error de algo que
sí salió bien**: una firma lenta —arranque en frío, PDF, sellado— más ocho
segundos de una petición colgada puede pasarse de los 60 s, y entonces el cliente
ve un error de una firma que **está guardada**; lo siguiente que hace es volver a
firmar, y eso contesta «el contrato ya está firmado». Cuatro segundos son más de
ocho veces lo que tarda esta API cuando está sana, así que no se pierde ningún
aviso de verdad: lo que se recorta es la cola.

---

## El aviso de cobro: qué llega, y por qué así

```
💳 Cobro recibido

50,00 € · Señal de la reserva P-4K7M9X
Solicitud P-4K7M9X
De Marius Ionescu Pavel
Citroën Berlingo
```

- **Lleva dentro todo lo que hace falta para decidir sin abrir nada**, que es la
  misma regla que gobierna el correo de una solicitud nueva. Un aviso que
  obliga a entrar en la aplicación para saber de qué va es un aviso que se mira
  más tarde — y más tarde el cliente ya ha llamado.
- **La referencia va en `<code>`**: en Telegram se copia tocándola, y es lo que
  se teclea después en el buscador.
- **Un cobro parcial se dice que es parcial.** `status` queda en `partial`
  cuando entra menos que el total; enseñarlos igual haría dar por cobrado lo que
  no lo está.
- **Solo cuando el banco acepta.** Una denegación no merece un pitido de
  madrugada, y el aviso de una **devolución** aprobada no entra por aquí:
  anunciar «cobro recibido» cuando el dinero ha salido sería contarlo al revés.

El texto lo compone `mensajeCobro()` en
[functions/src/alerts/telegram.ts](../functions/src/alerts/telegram.ts), que es
**pura y tiene tests** — separada del envío por la misma razón que
`email-shell.ts`: el patrón de fallo que más se repite aquí es el código que se
escribe y nunca se ejecuta, y un mensaje que solo se puede ver mandándolo es un
mensaje que nadie mira.

⚠️ **El escape del HTML no es cosmético.** El nombre del pagador llega de un
formulario **público**. Con `parse_mode: 'HTML'`, un `<` sin escapar hace que
Telegram conteste `400 can't parse entities` y **el aviso no llegue** — o sea,
quedarse sin enterarse del cobro, que es justo lo que esto viene a arreglar.
Hay test.

### Y el hueco que tenía al lado: el cobro HUÉRFANO

⚠️ **Un aviso de la pasarela que no cuadra con ninguna fila de cobro no sonaba.**
Se guardaba en `redsysOrphanNotifications/{pedido}` —con su código de respuesta y
su autorización— y el webhook contestaba `200`. Eso está bien y no basta: es una
colección **sin pantalla**, que solo se mira cuando alguien ya sospecha que falta
dinero, y para entonces el cliente ha llamado. De todos los caminos del webhook,
éste es el único en el que puede haber un cargo real en una tarjeta **sin nada en
la aplicación que lo cuente** — es la forma exacta del cobro que se perdió el 4
de septiembre de 2026 (F-32), con la diferencia de que entonces tampoco se
guardaba.

```
⚠️ Cobro sin fila a la que aplicarlo

50,00 € aprobados por el banco
Pedido 000012345678
Autorización 379521

En la aplicación no hay ningún cobro con ese pedido, así que ese dinero
puede estar cargado en una tarjeta y no constar. El aviso queda guardado
en redsysOrphanNotifications.
```

- ⚠️ **Solo si el banco APROBÓ.** Un huérfano denegado no mueve un céntimo y no
  pide ninguna acción; avisar de él sería el aviso que enseña a no leer los
  demás.
- ⚠️ **Dice qué hacer**, al revés que los otros tres. Es el único que nadie va a
  saber interpretar por sí solo, y lleva dentro los dos datos con los que se
  busca la operación en el portal del banco: el pedido y la autorización.
- ⚠️ **El importe sale de `Ds_Amount`, que viene en CÉNTIMOS.** La conversión
  está en `eurosDeDsAmount()` (`redsys-charge-core.ts`) y la comparten este aviso
  y el cálculo de lo cobrado: una segunda división suelta es cómo un aviso acaba
  anunciando **5.000 €** de un cobro de cincuenta. Y si el aviso no trae importe,
  el mensaje **se calla la cifra** en vez de escribir «0,00 €», que diría que no
  se cobró nada.

### Lo que el cobro sigue sin avisar, a propósito

| Caso | ¿Avisa? | Por qué |
|---|---|---|
| cobro aprobado, completo o parcial | **sí** | el parcial lo dice, que cambia lo que hay que hacer después |
| cobro aprobado sin fila | **sí**, desde el 30 nov 2026 | arriba |
| **denegado** | no | no mueve dinero y no pide acción |
| **devolución aprobada** | no | «cobro recibido» con el dinero saliendo contaría al revés lo que pasó |
| fila ya `paid` | no | el webhook sale antes: es la idempotencia que evita avisar dos veces del mismo cobro |
| firma inválida, método o campos mal | no | se sale antes de todo |

⚠️ **Y la DEVOLUCIÓN a tarjeta tampoco avisa** —`refundRedsysPayment`, el único
camino por el que sale dinero—. Es distinto de los demás: la lanza una persona
con sesión y permiso `refundPayments`, así que quien la provoca ya lo sabe. Queda
anotado por si algún día conviene.

---

## El aviso de una pre-reserva nueva

⚠️ **El correo ya salía; lo que faltaba era enterarse.** Una pre-reserva es una
persona esperando una llamada y un precio que **caduca**
(`priceGuaranteedUntil`), y el correo es justo lo que Dorel dijo que no le llega
a tiempo. Lo manda `createBookingRequest`, en su propio `try`, después de la
escritura.

```
📩 Nueva pre-reserva

Solicitud P-4K7M9X
Marius Ionescu Pavel · +34 600 111 222
Citroën Berlingo · 7 días · 326,95 €
Recoge el 02/11/2026 a las 10:00
Devuelve el 09/11/2026 a las 10:00
Recogida en Aeropuerto T1
«Necesito silla de niño»

Abrir WhatsApp · Ver la solicitud
```

- ⚠️ **La única acción es LLAMAR**, así que lo primero es el teléfono — igual que
  en el correo, y por lo mismo. Va en `<code>`, que en Telegram se copia
  tocándolo. Un `tel:` no sirve: la API solo pinta enlaces `http`, `https` y
  `tg://`.
- ⚠️ **En su propio `try`, no en el del correo.** Son dos canales independientes
  y el valor entero está en que no se tapen: juntos, un fallo de Resend se
  llevaría por delante el aviso de Telegram, que es precisamente el que queda
  cuando el correo falla.
- ⚠️ **Las fechas son las que el visitante PIDIÓ**, no la ventana guardada. El
  `returnDate` de una solicitud es el fin de la ventana de disponibilidad y es
  **exclusivo** —el día siguiente a medianoche—, así que leerlo como fecha de
  devolución anuncia un día más de alquiler. Le costó un día al asistente el 3 de
  octubre de 2026, y **el correo de este mismo aviso lo seguía costando** hasta el
  30 de noviembre: decía «del 02/11 al 10/11» de un alquiler que vuelve el 9, en
  el cuerpo y en el asunto. Corregido, con tests y con su control.
- ⚠️ **Y el lugar de recogida entra en el aviso**: una pre-reserva del aeropuerto
  es la que cuesta un desplazamiento, y eso hay que saberlo antes de llamar, no
  después.
- **No lleva un texto redactado para el cliente**, al revés que el recordatorio
  de las 10:00. Ese borrador vive en la ficha de la solicitud, es **editable**
  antes de enviar y no se guarda; una segunda redacción aquí sería una segunda
  fuente de verdad de lo que se le dice a un cliente.

⚠️ **El aviso no sale si la petición no llega a escribirse**, y eso es correcto:
antes hay cinco salidas sin solicitud —el campo trampa, la validación, el tope de
3 en 30 minutos por teléfono, el coche no disponible y el precio sin tramo—.

---

## El aviso del contrato firmado

⚠️ **Al firmar no se enteraba NADIE, y está medido por dos vías**: `signContract`
no tenía una sola llamada saliente, y lo desplegado lo corroboraba —montaba solo
los dos secrets del certificado, ni Resend ni Telegram—. No hay tampoco ningún
trigger que reaccione a que un contrato pase a `signed`: el único trigger de
Firestore del proyecto es el de `authorizedUsers`. Lo más parecido a enterarse
era por ausencia: el resumen de las 9:00 cuenta las entregas de mañana **sin**
contrato firmado, así que una firma se notaba porque al día siguiente esa línea
dejaba de salir.

Y el correo con el contrato firmado **no sirve como aviso**: va al cliente, con el
PDF adjunto y sin copia para la agencia, y lo lanza una persona pulsando un botón
— por decisión expresa de Dorel («lo envía una persona»).

```
✍️ Contrato firmado

Renault Megane · 4466LKK
Andreea Mitoseriu
Contrato C-2026-0042
Recoge el 02/12/2026 a las 10:00

Ver la reserva
```

- ⚠️ **NO lleva lo que falta por cobrar, y es una decisión con test.** Después de
  firmar queda **siempre** el resto del alquiler, así que la línea saldría en
  casi todos los avisos y dejaría de ser una señal. Y sobre todo:
  `pendienteDeCobro()` excluye la **fianza** a propósito, mientras lo que impide
  entregar (`canStartPickup()`) son las dos cosas — un «Pendiente de cobro: 250 €»
  que no cuenta la fianza se lee como «cobro eso y entrego», que es media verdad
  sobre dinero. El importe entero está en la ficha, a un toque del enlace.
- ⚠️ **Avisa si el sello digital FALLÓ**, y eso no lo contaba nadie. `signContract`
  guarda el PDF sin sellar antes que perder la firma del cliente —y hace bien—,
  pero hasta ahora eso se quedaba en el log: el documento sale sin la línea
  «Firmado digitalmente con certificado digital» y nada lo decía. La pregunta es
  si el sello se **intentó y falló**, no si está configurado: sin certificado no
  ha fallado nada.
- ⚠️ **Va DESPUÉS de la transacción y su fallo no tumba la firma.** Cuando esto
  corre, la firma ya está guardada y el PDF sellado ya está en Storage.
- ⚠️ **Y se ESPERA, aunque el cliente esté esperando al otro lado.** Un `void`
  sin `await` parece lo considerado y es lo que hace que el aviso no llegue: el
  contenedor puede congelarse en cuanto se contesta a la llamada, así que el
  trabajo pendiente se descarta sin un error en ninguna parte. Lo peor que pasa
  con el `await` está acotado por el plazo de 8 s, y la firma ya está a salvo.

---

## El aviso de las 10:00: mañana termina un alquiler

Lo pidió Dorel el 7 de noviembre de 2026, con el texto escrito a mano: *«Para las
reservas que caducan por ejemplo mañana me gustaría recibir hoy como a las 17:00h
… un mensaje en telegram para copiar y pegar al cliente en whatsapp»*.

⚠️ **Y lo movió a las 10:00 el 27 de noviembre de 2026**: *«así puedo actuar con
antelación»*. El **día** no cambió —sigue siendo el anterior a la devolución—,
solo la hora, y es la parte que hay que conservar si vuelve a moverse: lo que se
gana es una jornada hábil entera para que el cliente conteste, en vez de una
tarde. Cambiarlo fue tocar el `cron` de `sendReturnReminders` y **volver a
desplegar en los dos proyectos**: la hora vive en el trabajo de Cloud Scheduler,
no en el código que corre.

⚠️ **Y arrastró el saludo, que es la lección que queda.** Empezaba por «Buenas
tardes» escrito a mano, o sea una frase que **dependía de la programación sin
decirlo**: con la hora cambiada y nadie leyéndola, el cliente habría recibido las
buenas tardes a las diez de la mañana. Ahora lo decide `saludoDe()` con la hora
de Madrid en que se compone el mensaje.

Esto es lo que llega, uno por alquiler que termina mañana:

```
🔁 Mañana termina un alquiler

Renault Megane · 4466LKK
Luis Santiago Perdomo Maldonado · +34 615 591 101
Devolución mañana 14/11 a las 14:00

Para el cliente (tócalo para copiarlo):
┌──────────────────────────────────────────────┐
│ Buenos días Luis,                            │
│                                              │
│ Mañana a las 14:00 finaliza la reserva del   │
│ Renault Megane. Si deseas prolongarla,       │
│ escríbeme y formalizamos la prórroga.        │
│                                              │
│ En caso contrario, quedamos a esa hora en    │
│ Aeropuerto T1. ¡Gracias!                     │
└──────────────────────────────────────────────┘

Abrir WhatsApp · Ver la reserva
```

- **El bloque del cliente se copia tocándolo**, porque va en `<pre>`. Ahí está la
  mitad del valor: seleccionar tres párrafos a mano en un móvil es justo el
  trabajo que esto quita. Por lo mismo va **uno por reserva** y no un mensaje con
  la lista — con tres clientes dentro no hay nada que tocar.
- **La cabecera queda fuera del bloque.** Lo que se copia tiene que ser
  exactamente lo que recibe el cliente: la matrícula no es asunto suyo, y un
  «Mañana termina un alquiler» pegado en su chat delata que lo escribió una
  máquina.
- **«Abrir WhatsApp» es un extra, no el plan.** `wa.me` abre la aplicación de
  verdad en el móvil; en el ordenador se escribe desde WhatsApp Web y hay que
  pegar. Las dos vías, como en la ficha de una solicitud.
- **No se manda nada al cliente.** Quien pulsa enviar es Dorel. Mandarlo solo
  pediría la API de WhatsApp Business —número aparte, verificación con Meta,
  plantilla aprobada y pago por mensaje— y quitaría la última revisión humana de
  algo que lee un cliente.
- **Si no hay devoluciones, no se manda nada**, igual que el resumen cuando no
  hay novedades: un aviso diario que casi siempre dice «nada» se acaba
  silenciando, y con él el que sí importaba.

### Para cambiar el texto

Está en `mensajeParaCliente()`, en
[functions/src/alerts/return-reminder.ts](../functions/src/alerts/return-reminder.ts),
en tres frases: el saludo, la prórroga y la devolución. Es el de Dorel casi
literal —se corrigieron «escibeme» y «proroga», se añadió el lugar de devolución,
y él mismo cambió «prolongar la estancia» por «prolongarla» y «te espero» por
«quedamos»—, y cambiarlo es cambiar una línea y desplegar `sendReturnReminders`.

⚠️ **El saludo es la única frase que NO se escribe a mano**, y conviene saberlo
antes de tocarla: sale de `saludoDe()` según la hora de Madrid en que se compone
el mensaje. Volver a fijarlo en un literal es volver a tener un texto que
depende del `cron` sin decirlo.

Va en **español siempre**: no hay ningún campo en `Client` que diga en qué idioma
habla el cliente, así que elegirlo sería inventárselo.

### Verlo sin esperar a las diez

```js
// En la consola del navegador, con la sesión abierta. Con `enviar: true` lo
// manda de verdad; `fecha` es «haz como si hoy fuera este día».
const fn = firebase.functions().httpsCallable('previewReturnReminders');
```

Y sin SDK a mano, con el token de la sesión (el patrón de los guiones de esta
carpeta):

```js
await fetch('https://europe-west1-velto-store.cloudfunctions.net/previewReturnReminders', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
  body: JSON.stringify({ data: { fecha: '2026-11-13', enviar: false } })
}).then((r) => r.json());
```

⚠️ **`fecha` no es un adorno de depuración: es lo que destapó un fallo de dos
meses.** Al poder preguntar «¿qué habrías mandado el 26 de octubre?» se vio que
el resumen diario de las 9:00 llevaba desde el 10 de septiembre saliendo **sin
una sola entrega ni devolución** — las consultas de rango sobre
`pickupDateTime`/`returnDateTime` no devuelven nada, porque esas fechas están
guardadas como un **mapa** y no como un `Timestamp`. El caso entero está en
CLAUDE.md, en «Firestore: una fecha de reserva NO se puede consultar por RANGO».

### Y saber si ha corrido SOLA es otra pregunta

La vista previa dice lo que mandaría; no dice si Cloud Scheduler ha disparado el
trabajo. Eso está en el log, y hay dos trampas al leerlo —las dos medidas el 9
de noviembre de 2026, comprobando las primeras ejecuciones automáticas:

⚠️ **`firebase functions:log` NO da «lo último».** Con `-n 300` devolvió una
ventana **más vieja** que sin bandera: la última línea era del 21 de octubre, y
sin `-n`, del 5 de noviembre. O sea que **la última línea no es la última
ejecución**, y creerlo lleva a dar por muerta una programada que está corriendo.
Lo que sí contesta es pedir una function con pocos logs, que cabe entera:

```bash
npx firebase functions:log --only sendReturnReminders --project prod
```

⚠️ **Y el visor de logs del MCP de Firebase lee el PROYECTO ACTIVO** —hoy
`velto-store`— y no acepta `--project`: lo que enseña es **desarrollo** aunque se
le pidan functions de los dos. Es la misma confusión que `firebase use` ya
provocó con los despliegues.

⚠️ **Un log vacío es el resultado BUENO.** `enviarRecordatorios()` solo escribe
`Recordatorios de devolución` **cuando hay devoluciones**, así que una tarde sin
ninguna deja únicamente el arranque del contenedor. Lo que delataría un fallo es
una línea `error`, no la ausencia de líneas — y lo que delata que la programada
**no existe** es que no haya ni arranque a esa hora.

---

## Lo que NO hace, y hace falta igual

**El correo.** Telegram es el pitido; el correo es el registro escrito que
queda cuando el pitido falla, y el que se puede buscar dentro de seis meses.
Hoy el webhook no manda ninguno. Está pendiente, y reutiliza la cáscara de
`functions/src/alerts/email-shell.ts`.

~~**Saber si falta cobrar algo.**~~ ✅ **Hecho el 27 de noviembre de 2026.** La
decisión escrita aquí era no decirlo —mezclarlo con el mensaje de la prórroga
convierte un aviso comercial en uno de cobro—, y la cambió Dorel al plantear las
**entregas a crédito** de los clientes de la agencia: si el coche salió sin
pagar, el día antes de la devolución es justo cuando hay que saber que hay que
cobrar al recibirlo. Lo que se conservó entero es la condición: la cifra va en la
**cabecera**, nunca en el texto del cliente, y sale de `initialPayment` y
`remainingPayment`, nunca de `paymentSummary`.

```
🔁 Mañana termina un alquiler

Renault Clio · 4466LKK
Andreea Mitoseriu · +34 600 111 222
Devolución mañana 04/12 a las 10:00

💰 Pendiente de cobro: 149,65 €

Para el cliente (tócalo para copiarlo):
…
```

⚠️ **Sin deuda no se escribe «0,00 €»**: el aviso queda exactamente como estaba.

⚠️ **Y `paymentSummary` habría mentido, medido en desarrollo ese mismo día:** la
reserva de la prueba lo tenía en `totalPending: 0` mientras debía 149,65 €. Esa
copia se queda vieja **respondiendo `0` en vez de fallar**, así que el aviso
habría dicho «nada pendiente» justo del caso para el que se añadió. La cuenta
vive en `pendienteDeCobro()`
([functions/src/alerts/rental-debt.ts](../functions/src/alerts/rental-debt.ts)),
**gemela de `src/app/shared/utils/rental-debt.util.ts`**: si cambia la regla
allí, cambia aquí, y los dos juegos de tests afirman los mismos casos.

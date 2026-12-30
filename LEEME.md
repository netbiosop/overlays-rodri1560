# 🥤 Overlays Rodri1560

Overlays y panel para el stream: reloj de subatón, **meta de la lata**, metas, podio, Top General, reyes del mes, lluvia de latas y botellas, código de creador, camión del hype, multichat, rangos en Discord, mensajes automáticos y copias de seguridad. Todo con el estilo de la barra de la lata: rojo, crema y cola, con el **tubo de vidrio que se llena de cola** (burbujas que suben y espuma en el frente).

- **Panel**: `http://127.0.0.1:3560/menu` (se abre solo con `iniciar.bat`). Arriba está la barra cola de lado a lado, que muestra cuánto va de la meta de la lata.
- **Es un programa aparte del reloj-subaton**: usa sus propios puertos (**3560** para el panel y los overlays, **3561** para los webhooks), su carpeta `data`, su sesión del panel y sus copias de seguridad (`Documentos\Overlays Rodri1560 - Respaldos`). Los dos pueden estar abiertos a la vez, pero **no conectados a las mismas cuentas**: si los dos usan el mismo Twitch o el mismo bot de Discord, cada comando del chat se responde dos veces y los mensajes automáticos salen doble. Usa uno solo para el stream.
- **Si vienes del reloj-subaton**: con el reloj-subaton cerrado, copia su carpeta `data` a la de este programa para traer el tiempo, el podio y los ajustes, y cambia en OBS el puerto de tus fuentes de `3000` a `3560`. En Twitch agrega la URL de redirección `http://localhost:3560/auth/twitch/callback`, y en tu túnel de PayPal o Mercado Pago apunta al puerto `3561`.
- **Actualizaciones automáticas**: desde su propio repositorio, [github.com/netbiosop/overlays-rodri1560](https://github.com/netbiosop/overlays-rodri1560) (nunca baja el reloj-subaton encima).

## 🥤 Meta de la lata

La barra de vidrio que se llena de cola. Cada vez que llega a otro 10% aparece la lata, se destapa (con su sonido) y sirve hasta el nuevo nivel. Al 100% sale "¡META CUMPLIDA!".

- **En OBS**: fuente de navegador `http://127.0.0.1:3560/metacola`, **1920 × 1080** (pantalla completa; la barra va a la derecha). Marca **"Controlar audio a través de OBS"** para que se escuche la lata. Con `?demo=1` se ve con un fondo de prueba en el navegador.
- **Panel**: menú → **Meta de la lata** (o `http://127.0.0.1:3560/metacola-panel`). Ahí cambias el título, el monto de la meta y el texto de la lata, sumas aportes a mano, quitas los que no corresponden, eliges si abajo de la barra se ve el % o el monto (en pesos, dólares o ambos) y pruebas la animación y el sonido.
- **Se suma sola**: cada donación de Mercado Pago o PayPal, cada bits y cada sub que entra al programa se suma a la meta, convertida a pesos con los valores de **"Valores de cada aporte"** (lo que vale un bit, una sub de cada tier y un dólar). Lo apagas con el interruptor de "Sumar un aporte". Las pruebas del panel no cuentan. Si en el podio marcas una donación como "No era donación", también sale de la meta.
- Ya no hace falta el WebSocket de OBS ni StreamElements: el panel y la barra hablan directo con el programa y se guardan en `data/metacola.json`.
- **Qué ve cada uno**: el overlay y cualquiera en la red solo ven el total y el %. La lista de aportes (quién donó y cuánto) solo la ves tú en el panel.
- Si una donación sale del podio ("No era donación" o borrada a mano), también se descuenta de la meta. Eso alcanza a los últimos 30 aportes de la meta.
- `data/metacola.json` entra en las copias de seguridad automáticas.
- La barra y el panel originales son de Nephallems.

## 🎨 Distribución recomendada en OBS (lienzo 1920 × 1080)

> Escribe las URL completas, con `http://` delante (por ejemplo `http://127.0.0.1:3560/reyes`). Desde la 1.3.0 los overlays reciben los avisos en vivo por WebSocket: antes el navegador de OBS solo dejaba 6 conexiones abiertas con el reloj y, con muchos overlays, algunos no cargaban o no se actualizaban hasta reiniciar OBS.

Medidas tomadas de tu stream: la columna izquierda pegada al borde (metas arriba, reloj, Top General) y el podio debajo de la cámara.

| Fuente de navegador | URL | Ancho × Alto (sugerido) | Posición X, Y |
|---|---|---|---|
| Reloj | `http://127.0.0.1:3560/overlay?align=left&pops=right` | 900 × 150 | (como lo tienes) |
| Metas del mes | `http://127.0.0.1:3560/metas` | 306 × 200 | 8, 15 |
| Top General | `http://127.0.0.1:3560/top-general` | 306 × 195 | 8, 405 |
| Podio del mes (debajo de la cámara) | `http://127.0.0.1:3560/podio` | 306 × 205 | 1553, 385 |
| Reyes del mes pasado (abajo al centro) | `http://127.0.0.1:3560/reyes` | 640 × 112 | 640, 942 |
| Código de creador: tarjeta (en lugar del cuadro azul) | `http://127.0.0.1:3560/codigo-tarjeta` | 520 × 230 | 1025, 78 |
| Código de creador: cinta de noticias | `http://127.0.0.1:3560/codigo-cinta` | 1920 × 60 | 0, 1020 |
| Camión del hype (arriba de todo) | `http://127.0.0.1:3560/hype` | 1920 × 1080 | 0, 0 |
| Meta de la lata | `http://127.0.0.1:3560/metacola` | 1920 × 1080 | 0, 0 |
| Lluvia de latas y botellas | `http://127.0.0.1:3560/lluvia` | 1920 × 1080 | 0, 0 |

**🎄🎆 Temas de temporada (Navidad y Año Nuevo desde la 1.5.0, los de cada fecha desde la 1.7.0)** — en el inicio, *🎨 Estilo de los overlays*: elige **Ninguno**, **🗓️ Automático** o un tema (uno a la vez; cambia en vivo, sin tocar OBS). En una fuente se puede forzar con `?tema=halloween` (o el nombre de cualquiera, o `?tema=ninguno`).
  - **🗓️ Automático** pone solo el tema que toca según la fecha, con el calendario de Argentina y la hora de la PC. Abajo del selector dice cuál toca hoy y los próximos:

    | Tema | Fechas |
    |---|---|
    | 🎭 Carnaval | de sábado a martes de carnaval (2027: 6 al 9 de febrero) |
    | 💘 San Valentín | 7 al 14 de febrero (si se pisa con Carnaval, gana Carnaval, salvo el 14, que siempre es San Valentín) |
    | ☘️ San Patricio | 14 al 17 de marzo |
    | 🐰 Pascua | de Jueves Santo al lunes (2027: 25 al 29 de marzo) |
    | 🇦🇷 Fiestas Patrias | 22 al 25 de mayo, 17 al 20 de junio y 6 al 9 de julio |
    | 🎈 Día del Niño | viernes a domingo del tercer domingo de agosto (2027: 13 al 15) |
    | 🌸 Primavera (Día del Estudiante) | 18 al 21 de septiembre |
    | 🎃 Halloween | 24 al 31 de octubre |
    | 💀 Día de Muertos | 1 y 2 de noviembre |
    | 🎄 Navidad | 1 al 25 de diciembre |
    | 🎆 Año Nuevo | 26 de diciembre al 1 de enero |
  - Los temas de cada fecha traen su accesorio en los títulos (y en las latas y botellas de la lluvia), lo que cae, sube o vuela (corazones, papelitos, huevitos, tréboles, globos, pétalos, murciélagos…), su guirnalda (luces, banderines o papel picado) y sus colores en los detalles de la marca. El camión del hype con ellos es el de siempre (los vehículos en 3D son solo de Navidad y Año Nuevo). La 🧠 Trivia también se decora con el tema (cualquiera, Navidad y Año Nuevo incluidos).
  - 🎄 Navidad: nieve suave, guirnalda de luces de colores y gorrito de Santa en todos los overlays. El camión del hype pasa a ser el trineo de Papá Noel en 3D (con sus renos), que suma una bolsa de regalos por nivel en la barra.
  - 🎆 Año Nuevo: fuegos artificiales chiquitos, guirnalda dorada y plateada y gorrito de fiesta. El camión del hype pasa a ser una botella de champán en 3D: da la vuelta, descorcha en el centro y se estaciona en la barra, donde suma una copa por nivel.
  - Las latas y botellas de la lluvia llevan el gorrito del tema. Si la fuente de OBS no tiene aceleración por hardware (WebGL), el camión usa un dibujo en vez del 3D.
  - **Cuenta regresiva a Año Nuevo**: fuente `/cuenta-regresiva` (1920 × 1080). Muestra cuánto falta para la medianoche (hora de la PC); los últimos 10 segundos salen enormes y a las 12 aparece "¡FELIZ 2027!" con fuegos artificiales. `?pos=arriba-der` (o `abajo`, `arriba-izq`, `abajo-izq`, `abajo-der`) cambia dónde va la tarjeta; `?prueba=20` hace de cuenta que faltan 20 segundos.

**🎵 Pedidos de música (desde la 1.4.0)** — apagado; se prende en su panel:
- En el chat: `!sr` canción o link (Spotify o YouTube) · `!cancion` · `!cola` · `!quitar` · `!skip` (mods o quien la pidió).
- Búsqueda exacta: mejor `!sr artista - canción`. Solo pone esa canción (no otra del mismo artista, ni remix/en vivo si no lo piden); si no la encuentra, avisa en el chat y no pone nada.
- Spotify: conecta tu cuenta Premium desde el panel (crea una app gratis en developer.spotify.com, el panel te guía). No hace falta la app de Spotify.
- La música suena en la ventana **Reproductor** del programa, en Chrome o Edge (el navegador de OBS no puede abrir el audio protegido de Spotify). En OBS: "Captura de audio de aplicación" de ese navegador. El overlay `/musica` (700 × 160) muestra lo que suena.
- YouTube: con links funciona solo; para buscar por nombre, una clave gratuita de Google (el panel explica cómo).
- Para que la música no quede en los VODs: pista de VOD de Twitch en OBS (pasos en el panel).
- 💎 Pedidos pagados: `!sr canción` en el mensaje de los bits o de una donación (desde el monto que elijas en el panel) entra con prioridad: después de la que suena y de otros pagados, antes que los gratis.
- 🎲 Lista de fondo (opcional): si no hay pedidos suena una playlist tuya en orden aleatorio; un pedido la corta y suena primero.

**Nuevos módulos (desde la 1.3.0)** — todos vienen apagados; se prenden en su panel del menú:
- 🔊 **Texto a voz** (`/voz`, 900 × 200, con "Controlar el audio a través de OBS"): lee el mensaje de los bits y de las donaciones desde el monto que elijas (bits, pesos o dólares). Opcional: recompensa de puntos del canal. Usa las voces de Windows (Configuración → Hora e idioma → Voz para agregar voces en español).
- 🎡 **Sorteos** (`/ruleta`, 800 × 800): se abre desde el panel, se entra con `!sorteo` y la ruleta elige al ganador. Chances: sin sub 1 · nivel 1 1 · nivel 2 2 · nivel 3 3 (editables).
- 🛡️ **Moderación automática**: diccionario de palabras prohibidas editable. Borra el mensaje y avisa; si reincide, timeout corto. Links y mayúsculas opcionales.
- 🎬 **Créditos del final** (`/creditos`, 1920 × 1080): se arman solos con el stream de hoy; tú pones título, mensaje final, redes y agradecimientos. Se lanzan desde el panel o con `!creditos` (solo tú).
  - Canción (desde la 1.5.0): elige o sube un archivo en el panel de Créditos; suena con los créditos (queda en el VOD) y baja de a poco al final.
- Para los puntos del canal, la moderación y los seguidores de los créditos hay que dar permisos nuevos: Configuración → Twitch → Desconectar y volver a Conectar.
- Pruebas automáticas (para quien toque el código): `npm test` (módulos y una prueba de punta a punta en el puerto 3990).
- Para sumar un módulo nuevo: se declara en `src/modulos.js` (menú, overlays, archivo de datos, avisos en vivo y rutas sin login salen de ahí).

**Clips y bot (desde la 1.3.0):**
- `!clip` en el chat crea un clip de lo último del stream y responde con el link. Lo puede usar cualquiera; el primero que lo escribe crea el clip y durante 1 minuto se ignoran los demás. Solo con el stream en vivo. La primera vez hay que dar el permiso: Configuración → Twitch → Desconectar y volver a Conectar.
- El bot de automensajes lo pueden activar solos los subs de nivel 2 y 3; cualquier otra persona tiene que estar agregada a mano en el panel. Si el sub vence o baja a nivel 1, su bot se apaga solo (se revisa cada 30 min). Vincular la cuenta es obligatorio: al escribir `activar bot` el bot da un código para twitch.tv/activate y, al vincularla, se activa solo. Sin cuenta vinculada no se activa y sus mensajes nunca salen con la cuenta del canal. La vinculación es una sola vez: si baja a nivel 1 se le apaga el bot (y se borran sus mensajes), pero al volver a nivel 2 o 3 basta con escribir `activar bot`. Si alguien se suscribió y no se le activó, el botón **🔄 Actualizar subs** del panel le pregunta a Twitch en el momento.

**Leyendas del canal (desde la 1.3.0):** el overlay de Reyes se alterna con los récords de todos los tiempos (subs regaladas, $ y bits). Se actualizan solos con lo que informa Twitch y lo que registra el reloj, y se pueden poner a mano en el panel del Podio → 🏆 Récords históricos (ahí también se apaga la alternancia o se cambia cada cuántos segundos).

**Tamaño libre (desde la 1.3.0):**
- Las medidas de la tabla son solo una sugerencia. Cada overlay se agranda o achica solo para llenar el **Ancho × Alto** que le pongas a la fuente (propiedades de la fuente), sin deformarse y siempre nítido.
- También puedes arrastrar las esquinas en OBS al tamaño que quieras. Funciona igual; si lo agrandas mucho arrastrando, el texto puede verse un poco más suave, y ahí conviene subir el Ancho × Alto en las propiedades.
- Si quieres un tamaño fijo como antes: `?escala=1.2` (metas, podio, top, reyes, tarjeta) o `?size=84` (reloj). Sin eso, se adaptan solos.
- El reloj ya no salta de lugar al arrancar, pausar o cuando entra un multiplicador: "EN PAUSA" y el multiplicador flotan encima y debajo sin empujar los números.

- La posición se escribe en OBS con clic derecho en la fuente → **Transformar → Editar transformación**.
- La cámara queda como la tienes (x 1560, y 96, 306 px de ancho). Si la mueves, alinea el podio con su borde izquierdo y su ancho.
- En el reloj, `align=left` lo alinea a la izquierda y `pops=right` hace que los "+tiempo" salgan a la derecha, sin tapar las metas. El tema Coca-Cola (`theme=cocacola`, con el tubo de cola debajo del reloj) es el predeterminado; los links viejos con `theme=bytedemond` también lo usan. Con `theme=default` vuelves al estilo sin marca.



Suma tiempo **automáticamente** al reloj cuando recibes:

- 💜 **Bits** y **Subs** de Twitch (nuevas, resubs y regaladas, con tiempo distinto por Tier)
- 💳 Donaciones de **Mercado Pago**
- 💵 Donaciones de **PayPal**

Todo se configura en un panel: cuánto tiempo suma cada cosa, multiplicadores **x2 / x3** (ahora mismo o programados por horario, y eligiendo a qué fuentes aplican), tiempo inicial, tope máximo, y botones para sumar o quitar tiempo a mano.

---

## 1. Instalar (una sola vez)

1. Instala **Node.js 22 o más nuevo** desde <https://nodejs.org> (botón "LTS").
2. Descomprime esta carpeta donde quieras (ej. `Documentos\overlays-rodri1560`).

No hace falta instalar nada más.

## 2. Abrir y apagar

- **Abrir:** doble clic en **`iniciar.bat`**. Se abre una ventanita minimizada que se cierra sola en 1 o 2 segundos, el reloj queda funcionando en segundo plano y se abre el panel.
  - Si prefieres que no aparezca ni siquiera minimizada, usa **`iniciar-silencioso.vbs`** (hace lo mismo; algunos Windows nuevos o antivirus bloquean los .vbs, en ese caso usa `iniciar.bat`).
  - Si ya estaba encendido, solo abre el panel. Si estaba encendida una **versión anterior** (por ejemplo, después de actualizar), la apaga sola y arranca la nueva. El tiempo queda guardado.
  - Si algo impide que arranque, se abre automáticamente `logs\errores.txt` con el motivo.
- **Apagar:** botón **Apagar el reloj** en el panel, o doble clic en **`detener.bat`**. El tiempo queda guardado y se cierra todo: conexiones con Twitch, StreamElements y Mercado Pago, puertos y el proceso en segundo plano. El panel intenta cerrar su pestaña y el overlay queda congelado (no sigue bajando solo).
- **Apagar al cerrar el panel** (activado por defecto, en la sección *Stream → Registros y programa*): si cierras todas las pestañas del panel en esta PC, el reloj se apaga solo a los 20 segundos (si solo recargas la página no pasa nada). Con *"…pero no mientras estoy en vivo"*, si lo cierras durante el stream sigue funcionando y se apaga solo cuando termina el stream.
- **Al volver a encenderlo** no hay que hacer nada especial: si quedó abierta la pestaña del panel se reconecta sola (no se abre otra), el overlay de OBS también se reconecta solo, y si el reloj anterior se hubiera quedado colgado, `iniciar.bat` lo cierra antes de arrancar.
- **Para ver todo en una consola** (diagnóstico): `iniciar-con-consola.bat`.
- **Mac / Linux:** `node iniciar.js` (y `node iniciar.js --detener` para apagar).

### Stream en vivo y tiempo guardado

Con Twitch conectado, el reloj sabe cuándo empieza y termina tu stream:

- **Termina el stream** → el reloj se pausa solo y el tiempo que sobra queda **guardado para el próximo stream** (el panel lo muestra en naranja).
- **Empieza el stream** → el reloj se reanuda solo con el tiempo guardado.
- Entre streams puedes **editar el tiempo guardado** con **Fijar en** o los botones ± del panel (o con `!fijar` en el chat).

Ambas cosas se pueden apagar en la sección **Stream** del panel. Con los botones *Simular inicio/fin de stream* puedes probarlo.

### Registros (logs)

En la carpeta **`logs`** se crea un archivo por stream (`stream_AAAA-MM-DD_HH-MM-SS.log`) con todo lo que pasó: donaciones, bits, subs, comandos de mods, pausas y ajustes. Al terminar el stream se escribe un **resumen** (duración, cuánto entró por cada fuente y el tiempo que quedó guardado). Desde el panel: **Ver registro actual** y **Abrir carpeta de logs**. Si el programa falla al arrancar, el error queda en `logs/errores.txt`.

### Usar el panel desde otra PC o el celular (dueño y moderadores)

Hay dos paneles:

| Panel | Quién | Qué ve |
|---|---|---|
| **Panel completo** (`/panel`) | Tú en la PC del reloj (sin contraseña), o el usuario `admin` desde otra PC | Todo: conexiones, tokens, tarifas, montos, logs, usuarios, ajustes |
| **Panel de mods** (`/mod`) | Los moderadores que crees | El reloj, los multiplicadores y el historial (sin montos de dinero), con los permisos que les des. Tarifas, montos y comandos del chat solo si les das esos permisos 🔒 |

Para activarlo, en el panel completo → **Acceso remoto y usuarios**:

1. **Crea moderadores**: usuario, contraseña y permisos.
   - Básicos: iniciar/pausar, sumar/quitar, fijar tiempo, multiplicadores (hasta x5).
   - Sensibles 🔒 (apagados por defecto): ver y cambiar tarifas, ver montos de dinero, configurar comandos del chat.
   - Opcional: **Máximo que un mod puede sumar o quitar por acción**.
   - Conexiones, tokens, logs, usuarios, ajustes generales, reiniciar y apagar son siempre solo del dueño.
2. (Opcional) Pon la contraseña de **admin** si tú quieres entrar al panel completo desde otra PC.
3. Marca **Permitir entrar desde otra PC o el celular** → **Reiniciar ahora**.
4. Pasa a cada mod la dirección que aparece (ej. `http://192.168.1.20:3560`) y su usuario y contraseña. Al entrar, cada uno ve solo su panel.

- Si desactivas, eliminas o cambias la contraseña de un mod, su sesión se cierra al instante.
- Todo lo que hace un mod queda en el historial y en el log con su nombre.
- Fuera de tu casa, dos opciones:
  - **Tailscale** (gratis, privado): cada dispositivo instala [Tailscale](https://tailscale.com/download) y usa la dirección `100.x.x.x`. Ideal para ti.
  - **Link público con túnel** (lo más fácil para tus mods, no instalan nada): con el acceso remoto activado, ejecuta `cloudflared tunnel --url http://127.0.0.1:3560` ([Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/), gratis) o `ngrok http 3560 --url=tu-dominio.ngrok-free.app` y comparte el link `https://…`. Todo lo que entra por el túnel pide usuario y contraseña. Usa contraseñas largas.
  - No abras puertos en el router.
- La primera vez Windows puede preguntar si Node.js puede usar la red: acepta solo en **redes privadas**.
- **OBS en otra PC**: `http://IP-de-la-PC-del-reloj:3560/overlay` (no pide contraseña, solo muestra el reloj).

## 3. Poner el reloj en OBS

1. En OBS: **Fuentes → + → Navegador**.
2. URL: `http://127.0.0.1:3560/overlay` · Ancho `900` · Alto `400`.

Ya viene animado: los números suben "rodando" cuando entra tiempo, cada tipo de aporte tiene su color e ícono (subs rosa, bits violeta, PayPal azul, Mercado Pago celeste), los aportes grandes (10 min o más) traen confeti y sacudón, con multiplicador activo el reloj brilla y el "x2" muestra un anillo con el tiempo que le queda, los últimos 10 minutos se ponen rojos y el último minuto late, y en pausa aparece **EN PAUSA** (o **VOLVEMOS PRONTO** con el stream apagado).

Puedes personalizarlo agregando opciones a la URL:

| Opción | Qué hace | Ejemplo |
|---|---|---|
| `theme` | Estilo: `cocacola` (predeterminado), `default`, `glass` (tarjeta translúcida), `neon`, `minimal` | `theme=glass` |
| `color` | Color de los números | `color=ffcc00` |
| `accent` | Color del multiplicador, brillos y popups | `accent=ff4fa3` |
| `size` | Tamaño de los números (px) | `size=180` |
| `font` | Cualquier fuente de Google Fonts | `font=Anton` |
| `bg` | Fondo (por defecto transparente) | `bg=000000` |
| `recent=1` | Muestra los últimos 3 aportes debajo del reloj | |
| `total=1` | "La comunidad sumó X en este stream" | |
| `bar=1` | Barra de progreso hasta el tiempo máximo (si configuraste uno) | |
| `big` | Desde cuántos segundos un aporte es "grande" (confeti) | `big=900` |
| `warn` | Últimos N segundos en rojo (0 = nunca) | `warn=300` |
| `roll=0`, `popups=0`, `names=0`, `confetti=0`, `mult=0`, `status=0` | Apagan cada animación o cartel | |
| `end` | Texto cuando llega a 0 | `end=GRACIAS CHAT` |

Si activas `recent`, `total` o `bar`, sube el alto de la fuente de navegador en OBS a `500`.

### Sonidos

El overlay trae sonidos para cada evento: sub, bits, PayPal, Mercado Pago, aporte grande (fanfarria), multiplicador activado, tic-tac de los últimos 10 segundos, fin del subatón y (opcional) tiempo agregado a mano. Están generados por el propio reloj, así que no tienen derechos de autor.

- En el panel → **Sonidos del overlay**: activa o desactiva cada uno, cambia el volumen y usa **Probar** (suena en el panel) o **En OBS** (suena en el overlay).
- En OBS, en las propiedades de la fuente del overlay, marca **"Controlar audio mediante OBS"**: aparece en el mezclador como cualquier otra fuente y se escucha en el stream.
- **Sonidos propios:** pon archivos `mp3`, `wav`, `ogg` o `m4a` en la carpeta `sonidos` con estos nombres: `sub`, `bits`, `paypal`, `mercadopago`, `grande`, `multiplicador`, `final`, `fin`, `manual` (ej. `grande.mp3`). El panel marca cuáles son "propios".
- Si usas dos copias del overlay en OBS, agrega `?sound=0` a una para que no suene doble.

Ejemplo: `http://127.0.0.1:3560/overlay?theme=glass&accent=00e0a4&recent=1&total=1`

## 🎛️ Menú principal y "Pausar todo"

Al abrir el reloj (o en `http://127.0.0.1:3560/menu`) aparece el **Centro de control**: el estado del reloj, las conexiones, las metas del mes, los últimos aportes y una tarjeta por cada módulo con su botón **Abrir** (cada uno en su propia pestaña) y las URLs de sus overlays para copiar:

- **Reloj Subatón** (`/panel`): el reloj, multiplicadores, tiempo que suma cada cosa, sonidos del overlay, historial y **🧪 Probar** (plegable: tócalo para mostrarlo u ocultarlo; recuerda cómo lo dejaste).
- **Podio y Metas del mes** (`/podio-panel`).
- **⚙️ Configuración** (`/configuracion`): Stream y registros, Acceso remoto y usuarios, Conexiones y Comandos del chat. En esta guía, donde dice "en el panel → Conexiones / Comandos del chat / Acceso remoto / Stream", ahora está aquí.
- **Panel de moderadores** (`/mod`).

- **⏸ Pausar todo:** detiene el reloj, pero **sigue escuchando** Twitch, PayPal y Mercado Pago. Cada sub, bit o donación que llegue cuenta para el podio y las metas, y con la casilla marcada también suma tiempo, que queda guardado para el próximo stream. En pausa puedes cerrar el menú y el panel: el reloj queda trabajando en segundo plano.
- **▶ Reanudar:** vuelve todo a como estaba. También se reanuda solo cuando empiezas un stream o si alguien inicia el reloj (panel, mods o `!iniciar`).
- **Apagar por completo:** cierra el reloj y deja de escuchar hasta que lo abras otra vez con `iniciar.bat`.

Para seguir escuchando, la PC tiene que estar prendida. Si la apagas, al volver a abrir el reloj Mercado Pago recupera los pagos aprobados mientras tanto (revisa los últimos 50 pagos y no cuenta ninguno dos veces), pero los subs, bits y propinas de StreamElements que llegaron con la PC apagada no se recuperan.

**Agregar un módulo nuevo:** se suma una entrada en `src/modulos.js` (nombre, ícono, color, descripción, página del panel y overlays) y aparece sola en el menú.

## 🥫 Lluvia de latas y botellas

Cuando donan por **Mercado Pago** caen **latas de cola** y por **PayPal** **botellas**, repartidas por toda la pantalla. Rebotan y se apilan abajo, mezcladas.

- En OBS: Fuente → Navegador → `http://127.0.0.1:3560/lluvia`, tamaño **1920 × 1080** (pantalla completa, encima del juego).
- Todo se configura en el panel del podio, sección 🥫:
  - **Por cada X USD caen Y** (proporcional; Mercado Pago se convierte a USD). Ej.: 5 USD → 10, entonces 10 USD → 20 y 2,50 USD → 5.
  - **Duración en pantalla (min):** si pasa ese tiempo sin donaciones, las latas y botellas se van. Con la próxima donación vuelven a caer **todas las acumuladas** más las nuevas. Con 0 no se van nunca.
  - **Tope por donación** y **máximo en pantalla** (si hay más, las más viejas se desvanecen).
  - **Acumuladas:** cuántas latas y botellas se juntaron. **Vaciar acumuladas** las pone en cero.
  - **Empezar de cero en cada stream nuevo** (activado): lo acumulado vuelve a cero cuando empiezas un stream. Si el stream **se corta y vuelve** antes del margen (30 min por defecto), o el programa se cae en medio del stream, **sigue lo mismo**.
- Los botones **Probar** tiran latas o botellas (como una donación de 5 USD) pero no se acumulan, no suman tiempo ni cuentan para el podio. Las pruebas del simulador del reloj tampoco se acumulan.
- Si recargas la fuente o reinicias OBS antes de que pase la duración, el montón sigue en pantalla.
- Opciones en la URL: `desde=420&hasta=1500` (que caigan solo en esa franja) y `tam=24` (tamaño).
- Si copiaste los datos del reloj-subaton, los patitos acumulados pasan a ser latas (los amarillos) y botellas (los verdes).
- Las fuentes de OBS que todavía apuntan a `/patitos` siguen andando: se pasan solas a `/lluvia`.

## 🎨 Paleta de colores (desde la 1.7.0)

Desde la tarjeta **🎨 Paleta de colores** del panel cambias los **colores**, el **tipo de letra** y el **tamaño de letra** de los overlays, sin tocar OBS:

- **General**: se aplica a todos los overlays. **Cada overlay** (reloj, metas, podio, top, reyes, tarjeta y cinta del código, camión del hype, voz, música, ruleta, créditos y cuenta regresiva) puede tener sus propios cambios, que mandan sobre el general.
- Cada color tiene su casilla **Cambiar**: si no la marcas, queda **igual al general** (o como viene de fábrica). Si cambias solo el **principal**, los tonos claro y oscuro salen de él.
- Letras: una lista de letras de Google Fonts. El **tamaño** va de 70 % a 140 %; si el texto se pasa del recuadro, agranda la fuente en OBS. El reloj no tiene tamaño acá (ya se ajusta solo o con `?size=`).
- Se guarda sola y se ve **al instante en OBS**, con vista previa en el mismo panel (la vista previa no suena ni aparece en 🩺 Debug). **Volver a como estaba de fábrica** borra los cambios de lo elegido.
- Lo que **no cambia**: los colores de cada nivel del camión del hype, las insignias de Spotify y YouTube, los fondos y bordes de las tarjetas, la meta de la lata y la lluvia de latas y botellas. Con un tema de temporada prendido, sus colores se ponen por encima de la paleta. El `?accent=` en la URL del reloj sigue mandando sobre la paleta.

## 🧠 Trivia (inicio del stream y "vuelvo enseguida", desde la 1.7.0)

Una trivia que el chat juega escribiendo la respuesta. Trae dos bancos:
- **Videojuegos**: ARC Raiders, Fortnite, Call of Duty, League of Legends y los más vistos en Twitch (Counter-Strike, GTA, VALORANT, World of Warcraft, Minecraft, Dota 2, Escape from Tarkov…).
- **Cultura general**: geografía, historia, ciencia, deportes, cine, música y más.

Cada juego o tema es una categoría: el panel muestra cuántas preguntas tiene cada una y desmarcas las que no quieras.

**Cómo se activa**
1. En OBS agrega una **fuente de navegador** de 1920 × 1080:
   - en tu escena de inicio: `http://127.0.0.1:3560/trivia?modo=empezando` (muestra "EMPEZAMOS EN 4:59")
   - en tu escena de "vuelvo enseguida": `http://127.0.0.1:3560/trivia?modo=brb`
2. Con **"Seguir la escena de OBS"** prendido (viene prendido), la trivia arranca sola cuando pasas a esa escena y se apaga cuando vuelves al juego. En las propiedades de esas fuentes deja **desmarcado** "Apagar la fuente cuando no es visible" y "Actualizar el navegador cuando la escena se activa" (con eso OBS no avisa bien). Si abres OBS directamente en esa escena, cambia de escena una vez o usa el botón del panel.
3. También puedes prenderla desde la tarjeta **🧠 Trivia** del panel (▶ Empezando / ▶ Vuelvo enseguida / ⏹ Apagar), o marcar **"Prender sola cuando empieza el stream"** (en ese caso salir de la escena sí la apaga). Si la prendes con un botón, salir de la escena no la apaga.

**Cómo se juega**
- La respuesta tiene que ser **la correcta**: solo da igual si usas mayúsculas o tildes. Si la respuesta es "Reina", vale `reina` pero no `la reina`. Cada persona tiene **3 intentos por pregunta**, y los comandos (`!algo`) y los mensajes del streamer no cuentan.
- A los 40 % del tiempo sale una pista con las letras ocultas y la primera de cada palabra (`T___ W__`); a los 70 % destapa algunas más, nunca más de un tercio.
- El primero que acierta se lleva los puntos (1, 2 o 3 según la dificultad). Rondas de 10 preguntas, con el ranking entre rondas.
- En el chat: `!trivia` muestra el podio de la partida y `!reportar` marca la pregunta en pantalla como mala (en el panel la puedes desactivar).

**Premios (casillas en el panel)**: los puntos del ranking siempre se suman. Además puedes marcar **"Sumar tiempo al reloj por cada acierto"** (30 s por defecto, con un **tope por partida** de 10 minutos). Las respuestas de 1 o 2 caracteres (como "3") dan puntos pero no tiempo, porque se adivinan probando; y en descanso o con el subatón terminado tampoco suma. Las respuestas de los bancos están en GitHub (el repositorio es público): si prendes el premio, ponle un tope chico. Los puntos del canal de Twitch no se pueden regalar desde otra aplicación, por eso no están.

En el panel eliges los bancos, las categorías y las dificultades que salen, los segundos por pregunta y el largo de las rondas. Agrega `&fondo=0` a la dirección para poner tu propia imagen o la cámara detrás. Los colores y letras salen de 🎨 Paleta.

**Agregar o corregir preguntas**: no edites `trivia/*.json` a mano, porque se regenera. Las preguntas están en `trivia/fuente/videojuegos.py` y `trivia/fuente/cultura.py` (el formato está explicado al principio de `trivia/fuente/exportar.py`). Después corre `python3 trivia/fuente/exportar.py`: revisa todo y, si no hay errores, escribe los JSON. Nunca cambies el número (id) de una pregunta que ya existe, porque las desactivadas y reportadas se guardan por número.

## ⚡ Rendimiento (que el juego no pierda FPS)

Los overlays casi no consumen mientras no pasa nada:
- **Lluvia de latas y botellas:** solo se dibuja mientras caen; quietas en el piso o sin ninguna, no gasta.
- **Camión del hype:** sin Hype Train queda dormido (invisible y sin animaciones); despierta solo apenas arranca uno.
- **Meta de la lata:** las burbujas y la lata se dibujan siempre que está visible; si no la usas, apaga esa fuente en OBS.
- **Cinta y tarjeta del código:** ocultas no animan nada.
- **Modo liviano** (Podio y Metas → Ajustes de los overlays → *Animaciones de fondo* apagado; viene encendido para que se vean las burbujas de cola): Metas, Top general, Podio y Reyes no repiten brillos, rayas ni rebotes; se animan solo cuando entra un aporte. En una fuente de OBS puedes forzarlo agregando `?animado=1` o `?liviano=1` al final de la dirección.
- En OBS ayuda además poner las fuentes de navegador a **30 FPS** (Usar velocidad de fotogramas personalizada) y borrar las que no uses.

## 🩺 Debug de overlays (si alguno no aparece en OBS)

Botón **🩺 Debug** arriba a la derecha del menú (o la tarjeta "Debug de overlays"). **No revisa ni recarga nada solo**: todo pasa cuando tocas un botón.

- **🔍 Revisar:** cada overlay abierto responde en 2 segundos y ves su estado: 🟢 *En OBS*, 🔵 *Solo navegador* o ⚪ *No respondió*, con los errores que tuvo.
- **🔄 Recargar** recarga un overlay dentro de OBS; **Recargar todos los overlays** los recarga a todos.
- **Con OBS (opcional):** en OBS → **Herramientas → Ajustes del servidor WebSocket** → *Habilitar servidor WebSocket* → *Mostrar información de conexión* → copia la contraseña y pégala en el panel. Al revisar, el reloj también ve las fuentes de navegador de OBS (cuáles están al aire y si responden). **🛠️ Arreglar** en una fuente: si usa `localhost` la cambia a `127.0.0.1`; si no, la refresca como el botón de OBS. El reloj solo se conecta a OBS mientras dura la revisión.
- La contraseña de OBS queda guardada solo en tu PC.

## 🎖️ Rangos en Discord

Menú → **🎖️ Rangos en Discord**. El reloj da roles de tu servidor de Discord a quienes aportan, y **todos son mensuales**: al terminar el mes se quitan y se vuelven a ganar.

| Rango | Quién lo recibe |
|---|---|
| Donador | donó por Mercado Pago o PayPal este mes (puedes poner un mínimo en USD) |
| Sub regalador | regaló subs este mes |
| Bits | dio bits este mes |
| Suscriptor | se suscribió o renovó este mes |
| Top donador / Top subs regaladas / Top bits | los reyes del mes (los #1 del mes pasado) |

- **Conectar (una vez):** crea un bot en discord.com/developers/applications (Bot → Reset Token, y activa *Server Members Intent*), pega el **token** y el **ID de tu servidor** en el panel, toca **Guardar y probar** y después **➕ Invitar el bot a tu servidor**. En Ajustes del servidor → Roles, sube el rol del bot **por encima** de los rangos que da.
- **Elegir los roles:** en el panel eliges qué rol de tu servidor corresponde a cada rango (o "No dar este rango").
- **Vincular a los viewers:** cada uno escribe en el chat de Twitch `!discord su_usuario` (tiene que haber entrado a tu servidor). Si escribe solo `!discord` no pasa nada, por si ya tienes ese comando con la invitación. También puedes vincular a mano desde el panel (útil para donadores de Mercado Pago).
- El reloj revisa los rangos cada vez que cambia el podio y cada 10 minutos. Solo quita los roles que puso él: nunca toca los que diste a mano.
- **Suscriptores de Twitch:** Discord también puede dar un rol a todos tus subs solo (Ajustes del servidor → Integraciones → Twitch), si cada uno conecta su Twitch en Discord.
- El token queda guardado solo en tu PC (no va a GitHub ni a la copia de GitHub).

## 🗨️ Multichat (Twitch, Kick, YouTube y TikTok)

Menú → **🗨️ Multichat**. Es para ti, no sale en el stream: lees en un solo lugar lo que te escriben en todas tus plataformas, y cada mensaje dice de cuál viene (TW, KICK, YT, TT). Ábrelo en otra pantalla o en el celular.

- Arriba eliges **Un solo chat** o **Por plataforma** (una columna por cada una), el tamaño de letra y si se ve la hora. En "Un solo chat", tocando una plataforma arriba la ocultas o la vuelves a mostrar.
- **⚙️ Ajustes** para conectar cada plataforma:
  - **Twitch:** usa la conexión que ya tiene el reloj.
  - **Kick:** pon el nombre de tu canal. Si Kick no deja leerlo, el panel te explica cómo pegar el número del chat a mano (una sola vez).
  - **YouTube:** pon tu @canal; encuentra solo el directo cuando sales en vivo. No pide clave.
  - **TikTok:** TikTok no tiene una forma oficial de leer el chat, así que se usa **Euler Stream** (cuenta gratis en eulerstream.com → copia tu API Key → pégala en Ajustes). Muestra también los regalos (🎁 Rosa x5).
- Oculta los comandos (`!algo`) y los bots que pongas en la lista. Con **💬 Mensaje de prueba** ves cómo se ve sin estar en vivo.

## 💬 Mensajes automáticos en el chat (bot)

Menú → **💬 Mensajes automáticos**. Cada persona de la lista (viene con **Nephallems**) tiene **su propio bot**, y tú también.

**Desde el chat de Twitch** (no hace falta entrar al panel):

| Escribe | Qué hace |
|---|---|
| `activar bot` | prende **tu** bot |
| `desactivar bot` | apaga **tu** bot (el dueño del canal puede escribir `desactivar bot todos`) |
| `bot mensaje <texto>` | guarda un mensaje tuyo (hasta 3) |
| `bot mis mensajes` | muestra tus mensajes con su número |
| `bot cambiar 1 <texto>` | cambia tu mensaje #1 |
| `bot borrar 1` · `bot borrar todo` | borra uno o todos tus mensajes |
| `bot ayuda` | muestra los comandos |

- Mientras alguien tenga su bot activo, sale **un mensaje cada 10 minutos**, de a uno y rotando: los mensajes generales del panel + los propios de **cada persona que tenga su bot activo**. Los de una persona que apagó su bot dejan de salir.
- Solo con el stream en vivo y nunca durante el descanso.
- **Con su nombre:** los mensajes de cada persona salen con **su cuenta** si la vinculó una vez (en el panel, **🔗 Vincular cuenta** junto a su nombre → esa persona entra a **twitch.tv/activate** con su cuenta y escribe el código). Si no la vinculó, salen con tu cuenta.
- **En el panel:** el botón de arriba es **tu bot**; en "Bot activo de" ves quién lo tiene prendido y puedes apagar el de cualquiera (✕) o **Apagar todos**. Los mensajes que cada uno eligió en el chat aparecen con la etiqueta "💬 de …" y también puedes editarlos o borrarlos. Los generales tienen **"Sale con"**: quien activó el bot, tu cuenta o una persona de la lista.
- Si no escribe nada, en Configuración pulsa Desconectar y vuelve a Conectar con Twitch.

## 🔄 Actualizaciones automáticas

Overlays Rodri1560 se actualiza solo desde su repositorio: [github.com/netbiosop/overlays-rodri1560](https://github.com/netbiosop/overlays-rodri1560). Si vienes de la 1.1.0 o anterior (que tenían esto apagado), instala esta versión a mano una vez; desde ahí las siguientes llegan solas.

- **Cuándo:** solo **al abrir** el programa con `iniciar.bat`, si no estaba funcionando. Nunca en medio de un stream. Si no hay internet o GitHub no responde, arranca igual con la versión que tienes.
- **Qué toca:** solo los archivos del programa. **Nunca toca** `data` (subs, bits, donaciones, podio, metas, ajustes, conexiones), `logs`, `sonidos`, `videos` ni las copias de seguridad. Antes de actualizar hace una copia de seguridad de tus datos por las dudas.
- **Cómo:** baja la versión nueva a una carpeta aparte, revisa que llegó completa y recién ahí reemplaza el programa. La versión anterior queda en la carpeta `.version-anterior`.
- **Menú → 🔄 Actualizaciones:** ves tu versión, puedes **Buscar ahora**, **Instalar ahora** (el programa se cierra unos segundos y vuelve solo) y apagar la actualización automática. Después de actualizar te muestra qué cambió.

## 💾 Copias de seguridad automáticas

Tus subs, bits, donaciones, el podio, las metas y los ajustes se copian solos **fuera de la carpeta del programa**, en `Documentos\Overlays Rodri1560 - Respaldos`. Si tus Documentos están en OneDrive, las copias además quedan en la nube.

- **Cuándo copia:** cada vez que entra una donación, sub o bits (si llegan varios juntos, por ejemplo una lluvia de subs regaladas, espera 5 segundos y hace una sola copia con todo). También al abrir el reloj, al terminar cada stream y al cerrar. Copia además los registros (`logs`) de cada stream. Las pruebas del panel no generan copias.
- **Cuántas guarda:** las últimas 100 copias y una por día de los últimos 60 días. Las viejas se borran solas.
- **Recuperación automática:** si al abrir el reloj falta un archivo o está dañado, lo recupera solo de la última copia buena. Si instalas una versión nueva en otra carpeta, también recupera todo solo.
- **Panel:** menú → **Copias de seguridad**. Ahí puedes hacer una copia en el momento, abrir la carpeta, elegir otra carpeta, sumar una **segunda carpeta** (un pendrive, otro disco o Google Drive) y **volver a una copia anterior**. Restaurar reinicia el reloj y antes guarda cómo estaba, por si te arrepientes.

## 🚚 Camión del hype

Cuando arranca un Hype Train en Twitch, entra a toda velocidad el camión repartidor de cola, cargado de cajas, con bocina y confeti. Después queda una barra con el camión, el nivel, el progreso, el tiempo que falta y los 3 que más aportan.

- **Cada nivel** le carga una caja más al camión (caen desde arriba a la plataforma), cambia el color, la música sube de ritmo y tono, y el festejo crece: nivel 2 chispas, 3 confeti, 4 fuegos artificiales, 5 destello con pantalla que tiembla y monedas, 6+ todo junto en arcoíris. En la plataforma entran 4 cajas; las demás se muestran como "+N". Si superas el récord del canal sale **¡NUEVO RÉCORD!**
- **El tiempo** es el mismo que muestra Twitch: el programa se calibra solo con la hora de Twitch, aunque la hora de Windows esté corrida (si lo está, la ventana te avisa). Los espectadores ven el video con unos segundos de retraso respecto del chat, así que una diferencia de pocos segundos con el cartel de Twitch es normal.
- **Al terminar** sale "¡Entrega completada!" con el nivel, los puntos y el podio de los 3 que más aportaron.
- **Panel:** menú → **Camión del hype** (`/hype-panel`). Botones para probar (empieza, suma puntos, sube de nivel, termina), volumen, música y efectos por separado, barra arriba o abajo, título.
- **OBS:** fuente de navegador `http://127.0.0.1:3560/hype`, 1920 × 1080, **arriba de todo**, con **"Controlar audio a través de OBS"** marcado para que la música salga en el stream.
- **Twitch:** necesita un permiso nuevo. Si ya estabas conectado, en **Configuración → Conexiones** pulsa **Desconectar** y vuelve a **Conectar con Twitch**.
- **El camión con tu canción:** la barra es holográfica, con la ruta que corre debajo del camión, celdas de energía con gas y ecualizador. Con tu `hype-inicio.mp3` (128 BPM) suena desde el principio: el camión entra en el golpe fuerte (2 s), la barra aparece en el siguiente (9,5 s), todo late a cada golpe, los festejos de nivel caen justo en el golpe y en el drop (32 s) sale **⚡ OVERDRIVE ⚡**. Mientras dura el Hype Train, la canción repite la parte de 17 s a 47 s sin cortes y, al terminar, salta a los 47 s para cerrar. Se activa y se ajusta en el panel → *Canción sincronizada*. **Puedes usar cualquier canción:** en el panel → *Canción del camión* elígela de tu carpeta `sonidos` o tócala en **⬆️ Subir canción**. El reloj la mide sola en unos segundos (ritmo, golpes fuertes, drops, la parte que se repite y el final) y te muestra los tiempos. Si algo no te convence, **🔄 Volver a medir** o ajústalo a mano en *Ajustar los tiempos a mano*.
- **Sonidos uno por uno:** en el panel puedes apagar por separado el sonido de inicio, la fanfarria de nivel, los sonidos chicos, el final y la música. Si tu `hype-inicio.mp3` es largo, deja marcado **"Mientras suena mi sonido de inicio, que no suene nada más"**: nada lo pisa y la música de fondo arranca cuando termina. Si el Hype Train termina antes, el inicio se apaga suave y suena el final.
- **Música propia (opcional):** pon en la carpeta `sonidos` archivos llamados `hype-musica.mp3` (de fondo, se repite y se acelera con el nivel), `hype-inicio.mp3`, `hype-nivel.mp3` o uno por nivel (`hype-nivel2.mp3`, `hype-nivel3.mp3`…) y `hype-fin.mp3`. Los que no estén se generan solos.

## ⭐ Código de creador (tarjeta y cinta de noticias)

Reemplaza el cuadro azul de Fortnite por una tarjeta animada con tu estilo. Entra deslizándose, el código se escribe solo, un puntero aprieta **ACEPTAR**, sale "¡Gracias por apoyarme!" y vuelan monedas. Abajo pasa una **cinta de noticias** con el código de cada plataforma y tus mensajes.

- Se configura en el menú → **Código de creador** (o `http://127.0.0.1:3560/codigo-panel`).
- **Plataformas:** agrega, edita, ordena o desactiva las que quieras (juego, dónde se usa, código y un aviso chico). La tarjeta y la cinta rotan entre las activas. Epic pide aclarar que recibes una comisión: déjalo en el aviso.
- **Cada cuánto:** la tarjeta y la cinta tienen cada una su "cada X minutos" y "cuántos segundos queda". Nunca salen las dos juntas. Con 0 minutos solo salen con **▶ Mostrar ahora**.
- **Cinta estilo noticiero:** a la izquierda dice **URGENTE** con una luz que titila (cámbialo por NEWS o lo que quieras en *Etiqueta*). La **velocidad** viene en 55: más bajo es más lento.
- **Mensajes de la cinta:** agrega los que quieras. Lo que pongas entre `*asteriscos*` sale resaltado en rojo.
- Mientras pasa la cinta, "Reyes del mes pasado" se esconde para no taparse, y vuelve después (se puede apagar).
- Por defecto solo salen **en vivo** y nunca con **Pausar todo**.

## 🏆 Podio mensual (Top donadores, subs regaladas y bits)

El reloj arma solo un **podio del mes** con los aportes que registra; no hay que cargar nada a mano.

- **Donaciones:** PayPal y Mercado Pago se suman en **un solo ranking en dólares**. Mercado Pago se convierte con la cotización del momento en que llegó cada donación (automática, o la que pongas tú en el panel del podio, por ejemplo el dólar blue).
- **Subs regaladas:** cuenta cuántas regaló cada persona. Las subs propias y los resubs no entran.
- **Bits:** total de bits de cada persona.
- Las **pruebas** del simulador no cuentan.
- Va del **día 1 al último día de cada mes** (hora de tu PC). Al empezar un mes nuevo el podio queda en cero solo, y los #1 del mes que terminó pasan al overlay **Reyes del mes pasado**.

Panel: botón **🏆 Podio** arriba en el panel del reloj, o `http://127.0.0.1:3560/podio-panel`. Ahí ves el ranking de cada mes, los reyes, la conversión a dólares y los títulos. También puedes **agregar a mano** una transferencia que el reloj no detectó, **cambiar el nombre** de un aporte (si Mercado Pago lo trajo como "Juan" y en Twitch es "juancho99", así se suman juntos) o **quitarlo** del podio. Nada de esto cambia el tiempo del reloj. En el **ranking**, el botón ✏️ de cada fila le cambia el nombre a esa persona en todos sus aportes del mes (por ejemplo "Donación Mercado Pago" → su usuario de Twitch); si pones un nombre que ya está, se suman juntos. Los **reyes del mes pasado** se calculan solos, pero con **Editar** / **Agregar** puedes ponerlos a mano y con **Automático** vuelven al cálculo normal.

Overlays para OBS (Fuente → Navegador). Todos tienen **fondo transparente** y el mismo estilo:

| Overlay | URL | Tamaño |
|---|---|---|
| Metas del mes | `http://127.0.0.1:3560/metas` | 320 × 190 |
| Podio del mes (rota Donadores → Subs → Bits) | `http://127.0.0.1:3560/podio` | 320 × 200 |
| Top General del mes (el #1 de cada categoría) | `http://127.0.0.1:3560/top-general` | 360 × 200 |
| Reyes del mes pasado | `http://127.0.0.1:3560/reyes` | 380 × 140 |

**Metas del mes:** se llenan solas. *Subs* cuenta todas las subs del mes (nuevas, resubs y regaladas), *Bits* los bits y *Donado* PayPal + Mercado Pago en USD. En el panel del podio pones la meta de cada una, el nombre que se ve, y en "Ya tenías" lo que llevabas este mes antes de usar el reloj (solo cuenta para ese mes). Cuando una meta se cumple, la barra se pone dorada con confeti.

Opciones: `?escala=1.3` para agrandar, `?repetir=60` para repetir la animación de entrada cada 60 s, y en el podio `?cat=dinero`, `?cat=subs` o `?cat=bits` para fijar una categoría. Los datos se guardan en `data/podio.json`.

## 4. Configurar tiempos y multiplicadores

En el panel, sección **"Tiempo que suma cada cosa"**:

- **Por cada X monto suma Y tiempo.** Ej: por cada `1 USD` suma `1:00`, por cada `1000 ARS` suma `1:00`, por cada `100 bits` suma `1:00`.
- **Proporcional:** 2.5 USD suman 2:30. Si lo apagas, solo cuentan bloques completos (2:00).
- **Mínimo:** donaciones por debajo no suman.
- **Subs:** tiempo distinto para Tier 1 (incluye Prime), Tier 2 y Tier 3. Las subs regaladas suman por cada sub.
- **Raids (desde la 1.6.0):** por cada X personas del raid suma Y tiempo (ej. por cada `10` personas, `1:00`), con un mínimo de personas para que cuente. Apagado hasta que lo prendas.
- **Follows (desde la 1.6.0):** cada follow nuevo suma Y tiempo. Cada persona suma una sola vez (dejar de seguir y volver no suma de nuevo) y hay un tope de follows por hora para que un bot de follows no sume horas. Un mismo canal suma un raid cada 30 minutos como mucho. Apagado hasta que lo prendas.
- Raids y follows se pueden cambiar también desde el panel de mods (con el permiso de tarifas), se prueban en 🧪 Probar y no llevan multiplicador. Necesitan Twitch conectado con los permisos de la 1.3.0 (seguidores y raids).
- Los tiempos se escriben como `5` (5 minutos), `1:30` (1 min 30 s) o `1:00:00` (1 hora).

**Multiplicador:** elige x2, x3, x4, x5 u otro valor, marca a qué aplica (PayPal, Mercado Pago, Bits, Subs) y:
- **Activar ahora** por 10 / 15 / 30 / 60 / 120 minutos o hasta que lo apagues, o
- **Programar** con fecha y hora de inicio y fin (ej. "x2 en subs el sábado de 20:00 a 22:00").

El overlay muestra "x2 BITS · SUBS 14:59" mientras está activo.

**Horas diarias automáticas:** si haces streams de horas fijas por día (ej. 4 horas), activa la opción y escribe las horas. Cada vez que termina el stream, el reloj suma solo esas horas al tiempo que haya quedado, aunque esté en 0, y arrancas el próximo stream con todo junto. Con **Solo una vez por día** (activado por defecto), si el stream se corta y vuelves el mismo día no se suman de nuevo. El botón **+ Sumar ahora** las suma a mano en cualquier momento. Queda anotado en el historial y en el log.

**Tiempo máximo restante:** si lo pones (ej. `24:00:00`), el reloj nunca pasa de ese tiempo restante.

Usa **Probar** para simular donaciones y ver cómo queda en OBS antes del directo.

---

## 5. Conectar Twitch (Bits y Subs)

No necesita abrir puertos ni túneles.

1. Entra a <https://dev.twitch.tv/console/apps> → **Registrar aplicación**.
2. Nombre: lo que quieras (ej. `Reloj subaton TuCanal`).
3. URL de redireccionamiento OAuth: `http://localhost:3560/auth/twitch/callback`
4. Categoría: **Broadcaster Suite** · Tipo de cliente: **Confidencial**.
5. Copia el **Client ID**, pulsa **Nuevo secreto** y copia el **Client Secret**.
6. En el panel → Conexiones → Twitch: pégalos, **Guardar**, y luego **Conectar con Twitch** (inicia sesión con la cuenta del canal).

Cuando el chip "Twitch" se pone verde, ya escucha Bits, subs nuevas, resubs y subs regaladas.

> Bits y Subs solo existen en canales afiliados o partner.

### Comandos del chat (tú, mods y supermods)

En el panel, sección **Comandos del chat**, eliges quién puede controlar el reloj: moderadores líderes (supermods), todos los mods, VIPs y/o una lista de usuarios. Tú, como dueño del canal, siempre puedes.

| Comando | Qué hace |
|---|---|
| `!tiempo` o `!reloj` | Muestra el tiempo que queda (puede usarlo cualquiera, si lo activas) |
| `!sumar 10` | Suma 10 minutos (acepta `1:30`, `2h`, `45s`, `1h30m`) |
| `!quitar 5` | Quita 5 minutos |
| `!fijar 3:00:00` | Deja el reloj en un tiempo exacto |
| `!pausa` / `!iniciar` | Pausa o reanuda el reloj |
| `!x2 30` | x2 en todo durante 30 minutos (sin minutos: hasta apagarlo) |
| `!x3 15 subs bits` | x3 solo en subs y bits por 15 min (también `paypal`, `mp`) |
| `!multioff` o `!x1` | Apaga el multiplicador |
| `!mp.add @usuario` | La última donación de Mercado Pago pasa a ser de ese usuario de Twitch en el podio. Las próximas de esa misma persona ya llegan con su nombre. Con monto (`!mp.add @usuario 1500`) elige la de ese monto. |
| `!comandos` | Lista los comandos en el chat |

Todo lo que hacen los mods queda en el historial con su nombre. Con **Máximo por comando** limitas cuánto pueden sumar o quitar de una vez. El reloj responde en el chat con tu cuenta.

> Si conectaste Twitch antes de tener los comandos: pulsa **Desconectar** y **Conectar con Twitch** de nuevo para dar el permiso de leer y escribir en el chat.

## 6. Conectar Mercado Pago

1. Entra a <https://www.mercadopago.com/developers/panel/app> → **Crear aplicación** (tipo "Pagos online").
2. Ve a **Credenciales de producción** y copia el **Access Token** (`APP_USR-…`).
3. En el panel → Mercado Pago: pega el token, deja el modo **"Revisar pagos"** y pulsa **Guardar y conectar**.

En modo "Revisar pagos" el reloj consulta tus pagos recibidos cada 15 segundos — **no necesitas túnel**. Solo cuenta pagos **aprobados**, que **recibes tú**, y hechos **después** de conectar o de "Reiniciar subatón".

Para que te donen, comparte un **link de pago** o tu QR de Mercado Pago.

> ⚠️ Haz una prueba real con un monto chico antes del subatón. Según el país, algunas transferencias bancarias directas (CVU/alias) pueden no aparecer como "pagos" en la API de Mercado Pago. Si una donación no aparece, súmala a mano con los botones +.

**Moneda:** pon en la tarifa la moneda de tu cuenta (`ARS`, `MXN`, `CLP`, `COP`, `BRL`, `PEN`, `UYU`…).

### Nombre de quien dona por Mercado Pago

El reloj busca el nombre en todos los lugares donde Mercado Pago lo pone (transferencias, dinero en cuenta, tarjeta) y, si la lista de pagos viene sin nombre, pide el pago completo.

- **Cómo se muestra:** en *Configuración → Conexiones → Mercado Pago → Nombre de quien dona* eliges **Nombre e inicial** ("Juan P.", por defecto, cuida la privacidad), **Solo el nombre** o **Nombre completo**.
- **Vincular con el usuario de Twitch:** escribe en el chat `!mp.add @usuario` (tú o tus mods) y la última donación de Mercado Pago pasa a ser de ese usuario. Desde ahí, las próximas donaciones de esa misma persona ya entran con su nombre de Twitch. También funciona si quien dona escribe su `@usuario` en el motivo de la transferencia.
- **Si igual llega como "Donación Mercado Pago"** (Mercado Pago no mandó el nombre): ponle el nombre en el podio con ✏️ y **se recuerda**. La próxima donación de esa misma persona ya entra con ese nombre.


### ¿Es una donación? (aprobar antes de que cuente)

Cuando entra una donación de **Mercado Pago** o **PayPal**, queda **en espera** y aparece un aviso abajo a la derecha del menú y de los paneles (con un sonido y el título de la pestaña con "(1) ¿Donación?"):
- **✔ Es donación** → suma a todo: tiempo del reloj, podio, metas y la lluvia de latas y botellas.
- **✖ No es donación** → no hace nada.
- Marca **"Lo mismo para sus próximos pagos"** para no tener que responder más por esa persona (siempre cuenta, o nunca cuenta).
- Mientras no respondas, queda esperando (aunque cierres y abras el reloj). Las **subs y los bits cuentan siempre solos**.
- Se activa o desactiva en Configuración → Mercado Pago → *Preguntar antes de contar* (por separado para Mercado Pago y PayPal); ahí también ves y quitas a quienes marcaste como "siempre donación".

### Pagos que NO son donaciones (tu sueldo, compras que haces tú)

- Lo que **pagas tú** con la app de Mercado Pago (compras, QR, servicios) **nunca cuenta**: el reloj solo cuenta un pago si está confirmado que lo cobraste tú.
- **Lista de "no contar"** (Configuración → Mercado Pago → *Pagos que NO son donaciones*): un nombre por línea. Viene con **Luis Maria Villa**, **Luis Villa** y **Luis V**. "Luis Villa" también descarta "Luis María Villa"; una sola letra vale como inicial, así que "Luis V" descarta a cualquier "Luis V…" (Villa, Vázquez…).
- **🚫 No es donación**: si igual entró un pago que no era donación, en Menú → 🏆 Podio y Metas → Aportes del mes, toca ese botón junto al pago. Se quita del podio y de las metas y **se descuenta del reloj el tiempo que había sumado**. Te pregunta si tampoco quieres contar los **próximos** pagos de esa persona (la puedes volver a contar desde la lista con la ✕).
- Cada pago descartado queda anotado en la ventana del reloj con el motivo.

## 7. Conectar PayPal

### Opción recomendada: con StreamElements (si tu PayPal ya está en tu página de propinas de StreamElements)

No necesita túnel ni configurar nada en PayPal.

1. Entra a <https://streamelements.com/dashboard>.
2. Clic en tu **foto de perfil** (arriba a la derecha) → **tu nombre de canal** → **Show secrets** (Mostrar secretos).
3. Copia el **JWT Token**.
4. En el panel → Conexiones → PayPal → pégalo en **JWT Token de StreamElements** → **Guardar y conectar**.

Cuando el chip "PayPal" diga *Conectado vía StreamElements*, cada propina aprobada suma tiempo con la tarifa de **PayPal** (pon en la tarifa la misma moneda que usa tu página de StreamElements, por ejemplo `USD`). En el historial aparecen como "Lucía donó 5 USD (vía StreamElements)".

> El JWT Token da acceso a tu cuenta de StreamElements: no lo muestres en stream. Si lo regeneras en StreamElements, pégalo de nuevo en el panel.
> Las "alertas de prueba" del panel de StreamElements pueden no llegar al reloj; para probar usa el simulador del panel o una propina real chica.

### Otras opciones: PayPal directo (sin StreamElements)


PayPal solo avisa a una dirección de internet, así que necesitas un **túnel** que conecte internet con tu PC. Solo se expone el puerto **3561** (los webhooks); el panel queda privado en tu PC.

### Crear el túnel (ngrok, gratis)

1. Crea una cuenta en <https://ngrok.com>, instala ngrok y conecta tu cuenta (`ngrok config add-authtoken …`).
2. En el panel de ngrok, reclama tu **dominio estático gratis** (así la URL no cambia cada vez).
3. Antes de cada directo ejecuta: `ngrok http 3561 --url=tu-dominio.ngrok-free.app`
4. Pega `https://tu-dominio.ngrok-free.app` en el panel → PayPal → **URL pública del túnel**.

(También sirve Cloudflare Tunnel apuntando a `http://localhost:3561`.)

### Opción A — IPN (botón "Donar" de PayPal) · la más simple

1. En PayPal: **Configuración de la cuenta → Notificaciones → Notificaciones de pago instantáneas → Actualizar**.
2. URL: `https://tu-dominio.ngrok-free.app/webhooks/paypal-ipn` → **Recibir mensajes IPN (habilitado)**.
3. En el panel escribe **tu email de PayPal** (para ignorar avisos de otras cuentas) y pulsa Guardar.

Cada aviso se confirma con PayPal antes de sumar tiempo, así nadie puede falsificarlo.

### Opción B — Webhooks REST (si cobras con PayPal Checkout)

1. En <https://developer.paypal.com/dashboard/applications/live> crea una app.
2. Añade un webhook con la URL `https://tu-dominio.ngrok-free.app/webhooks/paypal` y los eventos **Payment capture completed** y **Payment sale completed**.
3. Copia **Client ID**, **Secret** y **Webhook ID** al panel.

> ⚠️ Prueba con una donación real chica. Según el tipo de cuenta y cómo te paguen, algunos envíos "entre amigos" pueden no generar aviso; si una donación no aparece, súmala a mano.

---

## Preguntas frecuentes

**¿Qué pasa si se corta la luz o cierro el programa?** El tiempo restante se guarda cada 5 s. Al abrir de nuevo queda en pausa con ese tiempo. Si en ese momento ya estás en vivo, se reanuda solo (si tienes activada la reanudación automática); si no, pulsa ▶ Iniciar.

**¿Se cuenta dos veces una donación?** No: cada pago/evento tiene un ID y se ignora si ya se contó.

**¿Las pruebas cuentan?** Suman tiempo al reloj (para verlas en OBS) pero no entran en los totales. Después usa "Fijar en" para dejar el tiempo como estaba.

**¿Dónde se guarda todo?** En `data/subaton.json`, solo en tu PC. Ahí también están tus tokens: **no compartas esa carpeta**.

**¿Puedo abrir el panel desde el celular?** Por seguridad el panel solo funciona en tu PC. Si lo necesitas en la red de tu casa, abre con `HOST=0.0.0.0` (cualquiera en tu wifi podrá controlarlo).

**¿Cambiar los puertos?** Variables `PORT` (panel, 3560) y `WEBHOOK_PORT` (webhooks, 3561). Si cambias `PORT`, cambia también la URL de redirección en Twitch.

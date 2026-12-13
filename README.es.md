<p align="center"><a href="README.md">English</a> · <b>Español</b></p>

<p align="center"><img src="docs/logo.png" alt="Fundora" width="420"></p>

<h3 align="center">Compra ahora. Paga inteligente. Cuotas sin intereses, on-chain en Cardano.</h3>

<p align="center"><b>En vivo en Cloudflare:</b> <a href="https://fundora.ytleandroguerra100yt.workers.dev/">la app</a> · <a href="https://fundora.ytleandroguerra100yt.workers.dev/#/conoce">el sitio web</a> · <a href="https://fundora.ytleandroguerra100yt.workers.dev/?demo">modo demo (sin wallet)</a></p>

<p align="center"><b>Pitch:</b> <a href="pitch/Fundora-pitch-es.pdf">Español (PDF)</a> · <a href="pitch/Fundora-pitch-en.pdf">English (PDF)</a></p>

<p align="center"><img src="docs/app-home.jpg" alt="App web de Fundora" width="900"></p>

<table>
  <tr>
    <td><img src="docs/app-checkout.jpg" alt="Checkout: inicial, cuotas y línea de crédito"></td>
    <td><img src="docs/app-invest.jpg" alt="Fundora Earn: el pool de liquidez"></td>
  </tr>
  <tr>
    <td><img src="docs/app-explore.jpg" alt="Tienda con productos reales, financiados en cuotas"></td>
    <td><img src="docs/app-insurance.jpg" alt="Seguros: pólizas pagadas en cuotas"></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/app-rewards.jpg" alt="Fundora Rewards: cashback por pagar a tiempo, canjeado on-chain"></td>
  </tr>
  <tr>
    <td><img src="docs/site-hero.jpg" alt="El sitio de Fundora, con el ticket de cuotas"></td>
    <td><img src="docs/app-kyc.jpg" alt="Verificación de identidad por niveles, con una atestación anónima"></td>
  </tr>
</table>
<p align="center"><img src="docs/app-mobile.jpg" alt="Tienda en el teléfono, con pago en tienda por QR" width="300"></p>

## Equipo

| Equipo | Integrante | Rol | País |
|---|---|---|---|
| **Newton** | **Leandro Marquez** | Desarrollador único: validadores Aiken, librería off-chain con MeshJS, app web, producto y diseño | Venezuela |

Hecho para el Cardano DevX Hackathon 2026.

## Resumen

En Latinoamérica, millones de personas compran su teléfono, su mercado o sus
medicinas en cuotas. En Venezuela, una sola app de compra ahora y paga después
(Cashea) superó los diez millones de usuarios en pocos años, porque da lo que
los bancos no dan: **crédito que crece a medida que pagas a tiempo, sin
intereses, aceptado en la tienda**. Sus puntos débiles son justo los que una
blockchain elimina: un registro cerrado, reglas opacas y un financiamiento que
solo pueden aportar instituciones.

**Fundora** lleva ese modelo a Cardano:

- **Compradores**: pagan una inicial (60% en el primer nivel, hasta bajar a
  20%) y el resto en 3 a 6 cuotas cada 15 días, con **0% de interés**.
- **Comercios**: reciben el precio completo menos su comisión (3–6%), **en la
  misma transacción** de la venta, y no asumen riesgo de cobro.
- **Cualquiera puede ser el banco**: un pool de liquidez financia cada compra.
  Quienes aportan liquidez reciben fLP, cuyo valor crece con las comisiones de
  los comercios y los recargos por mora.
- **Fundora Club**: seis niveles, de *Semilla* a *Diamante*. Pagar a tiempo
  da puntos que suben tu línea de crédito (100 → 5.000), bajan tu inicial y
  suman cuotas; pagar tarde cuesta un nivel. Dos líneas, como en Cashea: una
  línea **principal** y una línea **cotidiana** (un tercio de la principal)
  para mercado, farmacia y restaurantes.
- **Fundora Rewards**: cashback en cada cuota pagada a tiempo (0,5% a 2%
  según el nivel), bonos por pagar antes, por pagar con activos de Cardano y
  por rachas de pagos, comercios Boost y referidos. Lo financia la comisión
  del comercio, así que el comprador sigue pagando exactamente el precio del
  producto.
- **Cada regla es un validador.** Niveles, límites, calendarios, comisiones y
  pagos se hacen cumplir on-chain y son visibles para todos; los parámetros
  del protocolo se gobiernan con **contracts-library Settings** de IOG, con un
  retraso público (timelock).

### Modelo de negocio

El ingreso es la **comisión del comercio (MDR)**, como en una red de tarjetas,
más los recargos por mora; el comprador nunca paga intereses. Referencias del
mercado venezolano: MDR de 3% (mercado, farmacias), 4% (comercio general), 5%
(restaurantes) y 6% (online), cuotas cada 15 días y una mora de alrededor de
2–2,5% cuando la inicial y los niveles limitan la exposición. En una compra de
150 con un MDR de 4%, el pool adelanta 54 y cobra 60: **+11% sobre el capital
en seis semanas**, antes de pérdidas. El protocolo puede quedarse con una
parte del MDR como comisión; el resto es el rendimiento de los LP.

**Las recompensas salen del mismo reparto.** De cada comisión del comercio,
primero se paga el cashback del comprador, Fundora guarda 15% para la
tesorería y el resto va al pool de liquidez. Una compra de $600 con una
comisión de 4% paga $24: en el nivel 3 el comprador gana $3 de cashback a lo
largo del plan, Fundora se queda con $3,60 y los LP reciben $17,40. El
cashback hace volver a los compradores que pagan a tiempo, y son esos
compradores los que mantienen baja la mora del pool.

| Regla de cashback | Tasa |
|---|---|
| Cada cuota pagada a tiempo, según el nivel (Semilla → Diamante) | 0,5%, 0,75%, 1%, 1,25%, 1,5%, 2% |
| Pago 3 o más días antes | +0,5% |
| Inicial en ADA, USDM o DJED | +0,5% de la inicial |
| Racha de 3, 6 y 12 pagos a tiempo | ×1,2, ×1,5, ×2 (un pago tarde la reinicia) |
| Comercios Boost (tiempo limitado) | hasta +2% |
| Referido, cuando tu amigo paga su primera cuota a tiempo | $5 + $5 |
| Máximo | 5% por cuota |

## Cómo funciona

```
 Comprador ──inicial──────┐                         ┌──► Comercio: precio − comisión (al instante)
                          ├──► tx de compra ────────┤
 Pool ───capital − comisión┘  (acuña NFT del plan)  └──► NFT del plan: el acuerdo, en la dirección del protocolo

 Comprador / cualquiera ──cuota──► tx de pago ──► Pool (+ cuota, + recargo por mora)
                                              └──► Perfil: libera línea, suma puntos, sube o baja de nivel
```

Un solo script Aiken, `fundora`, es a la vez la política de acuñación de los
NFT del protocolo (pool, comercios, perfiles, planes, participaciones fLP) y el
validador de gasto de la dirección del protocolo. Cada acción tiene un
**coordinador** (la política de acuñación en una compra, la entrada del plan
en una cuota, la entrada del pool en la liquidez) que fija las entradas exactas
del protocolo, las salidas que continúan y todo lo que se acuña, para que las
acciones no se puedan combinar para robar valor. La especificación completa,
con invariantes y modelo de amenazas, está en
[`spec/fundora.md`](spec/fundora.md) (en inglés).

## Desplegado en preprod

| | |
|---|---|
| Hash del script Fundora / policy id | [`7645d3f0d20d8d39f0abfbfdb6732ee79dbda9f5d67c7a95b47bf902`](https://preprod.cardanoscan.io/tokenPolicy/7645d3f0d20d8d39f0abfbfdb6732ee79dbda9f5d67c7a95b47bf902) |
| Dirección del protocolo | [`addr_test1wpmyt5ls6gxc6w0s40almdnn9mnem0df7ht8c754k3aljqsfj4m2s`](https://preprod.cardanoscan.io/address/addr_test1wpmyt5ls6gxc6w0s40almdnn9mnem0df7ht8c754k3aljqsfj4m2s) |
| Policy id del NFT de Settings (contracts-library) | [`d7c2824e1418ff304f9f9939268e1e983381ef3d01cdfd1d3e9c3dc4`](https://preprod.cardanoscan.io/tokenPolicy/d7c2824e1418ff304f9f9939268e1e983381ef3d01cdfd1d3e9c3dc4) |
| Dirección de Settings | [`addr_test1wrtu9qjwzsv07vz0n7vnjf5wr6vr8q0085qumlga86wrm3qn73f59`](https://preprod.cardanoscan.io/address/addr_test1wrtu9qjwzsv07vz0n7vnjf5wr6vr8q0085qumlga86wrm3qn73f59) |
| Policy id de la stablecoin de prueba fUSD | `548efd1c49a211678880a081fa20bfc3668e3273864ab13c02b9aa2b` |
| UTxO del script de referencia | [`9ba77641b5d482b1ce7edc3dd9d4244e6e40deec8e9dfa9faf359005144fb10a#0`](https://preprod.cardanoscan.io/transaction/9ba77641b5d482b1ce7edc3dd9d4244e6e40deec8e9dfa9faf359005144fb10a) |

El registro completo (semillas, key hash del administrador, script de
referencia) está en [`deployments/preprod.json`](deployments/). El frontend lo lee.

## Cómo ejecutarlo

**Compra en tienda.** En **QR**, abre un código de ejemplo y escanéalo desde otro teléfono o selecciona **Simular escaneo**. En **Comercios**, cada tienda puede mostrar su QR abierto o generar una orden con importe fijo y 20 minutos de validez. En Preprod, la compra se firma con una wallet CIP-30. El diálogo de wallet permite llevar la misma orden a otro dispositivo por QR o enlace.

**Transferencia externa.** En **Wallet** puedes mostrar el QR de tu dirección para recibir ADA. Los comercios de Preprod también pueden mostrar su dirección registrada y un importe en tADA mediante [CIP-13](https://cips.cardano.org/cip/CIP-0013). Es una transferencia aparte del plan de cuotas. La referencia y el vencimiento de la orden viajan en el enlace, que se puede volver a abrir y sirve para iniciar el checkout.

El QR se genera con [node-qrcode](https://github.com/soldair/node-qrcode) y se lee con [jsQR](https://github.com/cozmo/jsQR). La cámara requiere autorización y los cuadros se procesan en el dispositivo.

Requisitos: [just](https://just.systems), [Aiken](https://aiken-lang.org) 1.1.x,
Node.js 22 y, para la prueba de punta a punta, [Yaci DevKit](https://devkit.yaci.xyz)
(`npm install -g @bloxbean/yaci-devkit` en Linux/macOS; en Windows, arranca
primero su distribución en Docker: la prueba reutiliza una devnet activa).

```bash
just build       # validadores → blueprint, librería off-chain, frontend
just test        # tests de Aiken, tests unitarios off-chain y del frontend, y una corrida de punta a punta en devnet
just frontend    # la app web contra preprod en http://localhost:5173
```

### Frontend

`just frontend` sirve la app en preprod. Lee la cadena con **Koios**, sin
clave; para usar Blockfrost o Demeter, copia
[`frontend/.env.example`](frontend/.env.example) a `frontend/.env.local` y
define `VITE_BLOCKFROST_PROJECT_ID` o `VITE_DEMETER_API_KEY` (una clave de
puerto Blockfrost de Demeter, `blockfrost1…`). Conecta cualquier wallet CIP-30
(Lace, Eternl…) en preprod con algo de ADA de prueba del
[faucet](https://docs.cardano.org/cardano-testnets/tools/faucet) y pulsa
**Recargar** para acuñar fUSD de prueba, abrir tu perfil y financiar una compra.

**Verificación de identidad.** Sin configurar nada, la verificación corre
dentro de Fundora: fotos del documento y una selfie con prueba de vida en el
dispositivo, simuladas en testnet (el servidor muestra `KYC: in-app check
(simulated on testnet)`). Para una verificación real sin salir de la app ni
instalar nada, pon `DIDIT_API_KEY` y `DIDIT_WORKFLOW_ID` (un workflow de
[Didit](https://didit.me) con verificación de documento, prueba de vida,
comparación facial y AML; Didit da crédito mensual gratis) en
`frontend/.env.local`; el servidor mostrará `KYC: Didit`.
`DIDIT_WORKFLOW_ID_BASIC` agrega un workflow más ligero para el nivel 1 y
`DIDIT_WEBHOOK_SECRET` activa `POST /api/kyc/webhook`. zkPassport (pruebas de
conocimiento cero desde el chip del documento, leído por la
[app zkPassport](https://zkpassport.id)) viene apagado porque exige esa app en
el teléfono; `ZKPASSPORT_ENABLED=1` lo enciende, `ZKPASSPORT_DEV_MODE=1` acepta
los pasaportes de prueba de la app y `ZKPASSPORT_DOMAIN` fija el dominio al
que quedan ligadas las pruebas. Estas variables no llevan el prefijo `VITE_`, así
que nunca entran al código del navegador.

**¿Sin wallet? Usa el modo demo.** Abre `http://localhost:5173/?demo` (o pulsa
*Probar demo*). Todo el protocolo corre en el navegador con datos de ejemplo y
con las mismas reglas que hacen cumplir los validadores (vienen de la misma
librería off-chain): inicial según el nivel, líneas de crédito, cuotas,
recargos por mora y participaciones del pool. Un botón **+7 días** adelanta el
reloj para que veas cómo un pago tarde cuesta un nivel. Los datos de ejemplo
están señalados como tales en cada página.

Qué hace la app:

- **Checkout**: eliges la inicial de hoy (la mínima de tu nivel, pasos
  rápidos o *Ajustar a mi línea* para que quepa en tu crédito disponible), ves
  la fecha de cada cuota, lo que recibe el comercio, los puntos y el cashback
  que ganas.
- **Tus líneas** y **Simula tu compra**: crédito principal y cotidiano
  disponible, y cómo se reparte un precio en cada uno de los seis niveles.
- **Próxima cuota** con cuenta regresiva en vivo y pago con un toque.
- **Pago en tienda**: el botón QR elige un comercio y el monto que marca la
  caja. Los comercios generan un **enlace y un QR de cobro**
  (`#/pagar?m=…&a=…`) que abre el checkout con el monto ya cargado.
- **Fundora Earn**: depositar o retirar fUSD a cambio de fLP, composición del
  pool, un APR estimado según la utilización actual y un simulador de rendimiento.
- **Fundora Club**: la escalera de niveles, tus puntos y lo que desbloquea el
  siguiente nivel.
- **Recompensas**: cashback disponible y total ganado, racha y multiplicador,
  una calculadora en tiempo real (precio, nivel, inicial, comercio, racha,
  pago anticipado, inicial en ADA) que compara el resultado con una tarjeta
  de crédito al 24% anual y muestra cómo se reparte la comisión del comercio,
  un código de referido para compartir y un historial con el hash de cada
  transacción. Al pagar una cuota el cashback se acredita al instante.
  **Canjear** lo envía a la wallet como fUSD en una transacción real en
  preprod (simulada en modo demo). En esta versión el registro del cashback se
  guarda en el navegador; en mainnet lo pagaría una tesorería de recompensas
  financiada con las comisiones de los comercios.
- **Seis idiomas, detectados automáticamente**: español, inglés, portugués,
  francés, alemán y chino simplificado. La app elige el idioma por el
  navegador y, si no, por la región del visitante (zona horaria): quien entra
  desde Estados Unidos ve la página en inglés y quien entra desde China la ve
  en chino, desde la pantalla de carga. El botón del globo en la barra
  superior o *Configuración* lo cambia y recuerda la elección;
  `?lang=en|es|pt|fr|de|zh` fuerza uno en un enlace compartido. Las fechas y
  los números también siguen el idioma.
- **Sitio de Fundora** (`#/conoce`): la página pública de marketing. Su pieza
  central es un ticket de caja que se imprime y se separa en el talón de hoy
  y un talón por cuota, con fechas reales, para cualquier producto y nivel;
  luego cómo funciona, la escalera de niveles, las recompensas, comercios e
  inversionistas (con el reparto de la comisión del comercio), seguridad y
  privacidad, y los seis idiomas. La animan revelados al hacer scroll, un
  titular resaltado y las mascotas de Open Doodles; todo queda quieto cuando
  el sistema pide reducir el movimiento.
- **Onboarding**: una bienvenida de cinco pantallas en la primera visita
  (cuotas, niveles, cashback, seguridad y luego "¿cómo quieres empezar?":
  demo, wallet o solo mirar), cada una con una escena animada y una mascota,
  con gesto de deslizar, teclado y movimiento reducido respetado. Después, la
  lista **Primeros pasos** en Inicio acompaña a la persona desde conectar la
  wallet hasta su primera cuota pagada a tiempo, con una sola acción
  siguiente a la vez. *Configuración* vuelve a mostrar la bienvenida.
- **Opcional: verificación de identidad con pruebas de conocimiento cero, mediante
  [zkPassport](https://zkpassport.id)** (apagada por defecto, porque exige la
  app zkPassport en el teléfono; `ZKPASSPORT_ENABLED=1`): gratis, sin clave de API, y Fundora
  nunca ve un nombre, un número de documento, una fecha de nacimiento ni una
  foto. La persona escanea un código QR (o toca un enlace en el teléfono) con
  la app zkPassport, que lee el chip NFC de su pasaporte o cédula (más de 130
  países) y demuestra en el propio teléfono que el chip lo firmó el país
  emisor, que tiene 18 años o más, que no está en listas de sanciones de EE.
  UU., la UE, el Reino Unido ni Suiza y, para el nivel 2, que su rostro
  coincide con la foto del chip. Las pruebas además quedan ligadas al key
  hash de la wallet, así que no sirven para otra. El servidor de la app
  ([`frontend/server/zkpassport.ts`](frontend/server/zkpassport.ts))
  reconstruye la consulta a partir del nivel y la wallet, para que un
  navegador no pueda rebajarla, verifica las pruebas con el SDK de
  zkPassport y guarda un hash con clave del identificador único del
  documento, de modo que un documento verifica una sola wallet. La página
  sigue cada etapa en vivo (escaneado, lectura del chip, generación de
  pruebas, comprobación) y muestra lo que se demuestra junto a lo que Fundora
  nunca ve.
- **Verificación con [Didit](https://didit.me)** (opcional, para una
  verificación real sin instalar ninguna app): con las claves de Didit, el nivel
  2 abre la verificación de Didit dentro de la app (documento, prueba de
  vida pasiva, comparación facial y revisión de listas AML), con un código QR
  para seguir en el teléfono; una revisión manual o un rechazo se muestran
  revisión por revisión, y una sesión en revisión se retoma en la siguiente
  visita. La clave de API nunca llega al navegador: un pequeño servidor
  dentro de los servidores de desarrollo y vista previa de Vite
  ([`frontend/server/didit.ts`](frontend/server/didit.ts)) crea la sesión
  ligada al key hash de la wallet, entrega la decisión solo a esa wallet y
  verifica los webhooks firmados de Didit. Todos los métodos terminan en la misma atestación anónima, `sha256(versión | key
  hash de la wallet | nivel | vencimiento | nonce)`, válida por 24 meses o
  hasta que venza el documento, y solo se guardan el nivel, las fechas y el
  hash.
- **Verificación nativa en testnet**: el método simulado es un flujo de
  verificación a pantalla completa como el de los bancos. Datos de contacto y
  un código, revisión de listas de sanciones y luego la cámara: frente y
  reverso de la cédula (o la página de datos del pasaporte) dentro de un marco
  guía que revisa luz, reflejos, nitidez y movimiento en cada cuadro y toma la
  foto solo cuando los cuatro están bien; una pantalla de revisión que además
  busca la foto del titular en el documento; y una selfie en video con prueba
  de vida (la cara en el óvalo, parpadear, girar la cabeza a un lado y al
  otro), seguida con MediaPipe Face Landmarker. Todo corre en el navegador y
  ninguna foto sale del dispositivo. Sin cámara (o por HTTP simple, donde los
  navegadores la bloquean) el flujo ofrece subir una foto o un documento de
  ejemplo marcado como tal. La comparación de la selfie con la foto del
  documento queda a cargo del proveedor KYC y se indica así.
- **Centro de confianza**: los Términos de uso, la Política de privacidad, la
  página de Seguridad y la Política de registro, KYC y prevención de
  legitimación de capitales, generados desde [`docs/legal`](docs/legal) en
  español e inglés.
- **Seguros**: pólizas de carro, moto, salud, vida, accidentes personales,
  funerario y hogar, financiadas en cuotas como cualquier compra, con un
  comparador de tres aseguradoras ficticias de demostración (*Escudo*,
  *Ceiba* y *Brújula Seguros*) que se diferencian en precio, deducible,
  rapidez de pago de siniestros y la comisión que pagan. Cada aseguradora es
  un comercio registrado más, así que no hace falta cambiar el contrato. Un
  motor de cotización calcula cada póliza según sus factores de riesgo (valor,
  antigüedad y uso del vehículo; edad del asegurado y familiares; suma
  asegurada), el checkout emite una póliza de 12 meses con su número y el
  estado de la póliza sigue a su plan: *vigente*, *en gracia* cuando una
  cuota está atrasada, *suspendida* si el plan pasa a pérdida.
- **Métodos de pago**: la inicial se puede pagar en fUSD, ADA, USDM, DJED,
  *Pago móvil* (bolívares), tarjeta o efectivo en tienda. El contrato siempre
  cobra fUSD: un swap en un DEX o un aliado on-ramp convierte primero el
  dinero del comprador, así que los validadores son los mismos para todos los
  métodos. El checkout cotiza cada método con tasas de referencia en vivo (el
  dólar oficial del BCV vía ve.dolarapi.com y ADA/USD vía CoinGecko, ambas sin
  clave y con respaldo sin conexión): comisión del swap, deslizamiento máximo
  y comisión del batcher en cripto, comisión del procesador en tarjeta y
  on-ramp, y la comisión de la red Cardano. En preprod solo fUSD está activo;
  el modo demo simula el resto. **Pagos y tasas** tiene la pizarra de tasas,
  un convertidor USD / Bs / ADA, el costo de cada método, el camino que sigue
  un pago hasta el contrato y las transacciones del usuario con sus hashes.
- **Cómo funciona**: las modalidades de financiamiento (compra en cuotas,
  línea cotidiana, pago en tienda, seguros, inicial flexible, pago
  anticipado), la tabla de niveles, un reparto interactivo de "quién paga qué"
  para cualquier precio y nivel, y las reglas del contrato en lenguaje claro.
- **Mis envíos**: después del checkout, una historia a pantalla completa
  acompaña la entrega: el pago confirmado, el pedido sellado en una caja
  Fundora, el vehículo que necesita el paquete (moto, carro o camión) y el
  mapa en vivo con el repartidor (OpenStreetMap con MapLibre GL y el
  vehículo 3D siguiendo una ruta real). Al llegar aparece la pantalla de
  entregado: la mascota abriendo la caja, la hora de entrega, el código de
  entrega confirmado y una calificación para el repartidor. La entrega se
  simula en el navegador, en tiempo acelerado.
- **Catálogo**: productos reales y actuales (iPhone 15 Pro, Galaxy S24 Ultra,
  MacBook Air, PlayStation 5, Nintendo Switch OLED, POCO, iPad Air, AirPods
  Pro) de frente y sin fondo, vendidos por tiendas ficticias de demostración.

### Alojarlo en Cloudflare

La app corre en vivo en <https://fundora.ytleandroguerra100yt.workers.dev> como un Worker de Cloudflare ([`frontend/wrangler.jsonc`](frontend/wrangler.jsonc),
[`frontend/worker/index.ts`](frontend/worker/index.ts)): la página compilada se
sirve como archivos estáticos y un Worker pequeño responde `/api/kyc/*` (Didit,
si sus secretos están configurados; si no, la verificación dentro de la app) y
`/api/chain/*`, un proxy a una API compatible con Blockfrost (Demeter o
Blockfrost). La clave del proveedor es un secreto del Worker, así que la página
publicada no lleva ninguna clave.

```bash
cd frontend
npx wrangler secret put DEMETER_API_KEY   # o BLOCKFROST_PROJECT_ID
npm run deploy                            # build:cloudflare y luego wrangler deploy
```

`npm run build:cloudflare` compila con [`frontend/.env.cloudflare`](frontend/.env.cloudflare),
que apunta la app a `/api/chain` y deja vacías todas las claves de proveedor.
`npx wrangler dev` corre el mismo Worker en local, en el puerto 8787.

### Línea de comandos

Todo lo que hace la app también es un comando (`off-chain/`, firmando con la
mnemónica de `off-chain/.env.local`, ver
[`off-chain/.env.example`](off-chain/.env.example)):

```bash
just deploy                                  # Settings, pool, script de referencia, 8 comercios, liquidez inicial
just -f off-chain/Justfile dev               # estado: configuración, pool, comercios, tu perfil
just -f off-chain/Justfile faucet 1000       # acuña fUSD de prueba
just -f off-chain/Justfile open-profile
just -f off-chain/Justfile buy techstore 150 # 90 hoy, 3 × 20 después
just -f off-chain/Justfile pay
just -f off-chain/Justfile deposit 500       # conviértete en proveedor de liquidez
just -f off-chain/Justfile pause             # gobernado con contracts-library Settings
```

Los comandos van a una devnet local cuando hay una activa (`INDEXER_URL` en
`.env`); si no, a `CARDANO_NETWORK` (preprod) mediante Blockfrost, Demeter o Koios.

## Pruebas

- **Validadores** (`on-chain/lib/fundora/tests.ak`, `aiken check`): 59 tests.
  Cada regla se prueba cambiando una sola condición de una transacción válida:
  inicial incorrecta, exceso de línea, comercio mal pagado, pool sobregirado,
  puntos inflados, entrada extra del protocolo, rango de validez ambiguo, pago
  tarde sin recargo, último pago sin quema, castigo anticipado, acuñación de
  fLP de más, depósitos en pausa y más.
- **Off-chain** (`vitest`): codificación de datums y redeemers contra el
  formato on-chain, tabla de niveles, cotizaciones, calendarios e ida y vuelta
  de Settings.
- **Frontend** (`vitest`, 83 tests): el servidor de zkPassport (la
  consulta que reconstruye, cómo juzga los resultados, pruebas inválidas, un
  documento por wallet, el archivo de registro y las rutas), el servidor de
  Didit (de la decisión
  al nivel y la atestación, el vínculo con la wallet, el tope por vencimiento
  del documento, las firmas de los webhooks y las rutas contra una API de
  Didit simulada), niveles de KYC, atestaciones y validación de datos, tasas de cashback, rachas y topes, la
  proyección de una compra y el reparto de la comisión, el redondeo del canje,
  cotizaciones de métodos de pago, precios de seguros, el motor del modo demo,
  la detección de idioma y una verificación de que cada texto de la app tiene
  traducción, con los mismos marcadores, en los seis idiomas.
- **De punta a punta** (`off-chain/src/fundora.integration.test.ts`, en una
  devnet Yaci): desplegar el protocolo, abrir un perfil, ver cómo la cadena
  rechaza una inicial insuficiente, comprar, pagar a tiempo (sube de nivel),
  pagar tarde (recargo, baja de nivel), cerrar el plan (se quema el NFT),
  verificar la ganancia del LP y pausar (se detienen compras y depósitos, los
  retiros no). Pasa en Yaci DevKit 0.12 (distribución Docker en Windows): el
  ciclo completo tarda unos 7 minutos.

## Estructura del repositorio

```
on-chain/      Aiken: validators/fundora.ak, validators/fusd.ak, lib/fundora/*
off-chain/     Librería + CLI con MeshJS: src/fundora.ts (transacciones), src/settings.ts (contracts-library)
frontend/      App Vite + React (usa la librería off-chain tal cual)
devnet/        Ciclo de vida de Yaci DevKit para la prueba de punta a punta
spec/          Especificación del protocolo
deployments/   Registros públicos de despliegue por red
blueprint/     Blueprint CIP-57 generado por el build on-chain
docs/legal/    Términos, privacidad, seguridad y políticas de KYC/PLD (inglés y español)
pitch/         Pitch: deck.html, build.cjs y los PDF generados
```

Creado a partir de **cardano-init** (`--contracts-library`, Aiken + MeshJS +
Yaci). Partes de código abierto usadas: contracts-library de IOG (validador
Settings y sus bindings para MeshJS), MeshJS, Aiken stdlib, Yaci DevKit,
React, Tailwind CSS, [Phosphor Icons](https://phosphoricons.com) (MIT), las
tipografías Poppins y Plus Jakarta Sans (OFL),
[Open Doodles](https://www.opendoodles.com) de Pablo Stanley (CC0, a través
del paquete MIT `react-open-doodles`), fotografía de producto CC0 de
[StockSnap](https://stocksnap.io), fotografías de producto de
[Wikimedia Commons](https://commons.wikimedia.org) bajo licencias CC BY,
CC BY-SA y dominio público (cada una con su autor y licencia en
`frontend/public/img/products/CREDITS.txt`; los recortes son obras derivadas
bajo las mismas licencias) y `qrcode`. Las tiendas y aseguradoras de
demostración son ficticias y no tienen relación con ninguna marca cuyos
productos aparezcan en el catálogo. Todo lo que hay en `on-chain/lib/fundora`,
`on-chain/validators`, `off-chain/src` y `frontend/src` se escribió para Fundora.

## Seguridad, privacidad y cumplimiento

| Documento | Español | English |
|---|---|---|
| Términos de uso | [terms.es.md](docs/legal/terms.es.md) | [terms.en.md](docs/legal/terms.en.md) |
| Política de privacidad | [privacy.es.md](docs/legal/privacy.es.md) | [privacy.en.md](docs/legal/privacy.en.md) |
| Seguridad | [security.es.md](docs/legal/security.es.md) | [security.en.md](docs/legal/security.en.md) |
| Registro, KYC y PLD | [kyc.es.md](docs/legal/kyc.es.md) | [kyc.en.md](docs/legal/kyc.en.md) |

El diseño en breve: **ningún dato personal en la cadena**. La identidad se
verifica con pruebas de conocimiento cero que el teléfono genera desde el
chip del documento (zkPassport), o con un proveedor KYC autorizado, en
niveles proporcionales al crédito que se usa, y a Fundora solo llega una atestación anónima; en mainnet la
transacción que abre un perfil la exigirá, así el validador hace cumplir
"solo personas verificadas" sin saber quiénes son (hoja de ruta: credenciales
verificables con Hyperledger Identus). Una identidad, un perfil: es la
defensa principal contra líneas de crédito sybil. La app no guarda datos
personales en un servidor y no usa cookies ni rastreadores. Las vulnerabilidades se reportan en privado, ver
[SECURITY.md](SECURITY.md). Estos documentos son borradores de trabajo para
un prototipo en red de prueba, que revisarán abogados de cada país antes del
lanzamiento.

Los contratos son código de hackathon sin auditar, en una red de prueba. Los
límites conocidos y sus mitigaciones (perfiles sybil, colusión de comercios,
clave del administrador, un único UTxO de pool) están descritos en
[`spec/fundora.md`](spec/fundora.md#threat-model-and-known-limits).
La pausa nunca bloquea los pagos de cuotas ni los retiros, y los cambios de
parámetros tienen timelock. fUSD es un token de prueba gratuito y no tiene valor.

## Hoja de ruta

Perfiles ligados a identidad (KYC / atestaciones DID), una stablecoin de
producción (USDM, iUSD), administración multifirma y parámetros gobernados
por una DAO con contracts-library, un pool fragmentado para más capacidad, un
SDK para comercios e integraciones con puntos de venta, y una reputación
crediticia que se pueda llevar a otras dApps.

## Licencia

Apache-2.0

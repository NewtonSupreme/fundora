# Política de registro, KYC y prevención de legitimación de capitales

_Última actualización: 11 de diciembre de 2026 · Versión 0.1 (prototipo en red de prueba)_

Fundora presta dinero de un pool financiado por otras personas, así que debe saber quiénes son sus clientes, impedir que criminales lo usen y, aun así, proteger la privacidad de cada persona. Esta política describe el protocolo de registro, los niveles de verificación y los controles de prevención de legitimación de capitales y financiamiento del terrorismo (PLC/FT) diseñados para el lanzamiento, siguiendo el enfoque basado en riesgo de las Recomendaciones del GAFI. Se adaptará a las normas del regulador financiero y de la unidad de inteligencia financiera de cada país antes de que Fundora maneje dinero real.

**Proveedores: [zkPassport](https://zkpassport.id) y [Didit](https://didit.me).** Por defecto la verificación se hace con zkPassport: el teléfono de la persona lee el chip NFC de su pasaporte o cédula y genera pruebas de conocimiento cero de que el chip lo firmó el país emisor, de que el titular tiene 18 años o más, de que no está en las listas de sanciones de EE. UU., la UE, el Reino Unido ni Suiza y, para el nivel 2, de que su rostro coincide con la foto del chip. Las pruebas quedan ligadas al key hash de la wallet. El servidor de Fundora (`frontend/server/zkpassport.ts`) reconstruye la solicitud a partir del nivel y la wallet, verifica las pruebas y deriva la atestación; no recibe nombre, número de documento, fecha de nacimiento, nacionalidad ni foto. Guarda un hash con clave del identificador único del documento para este sitio, de modo que un documento solo pueda verificar una wallet. De forma opcional, con las claves de Didit configuradas, el nivel 2 también se puede hacer con Didit: documento de identidad, prueba de vida pasiva, comparación facial y revisión de listas (AML), en la página de verificación de Didit integrada en la app (o en el teléfono con un código QR). Un pequeño servidor (`frontend/server/didit.ts`) guarda la clave de API, crea cada sesión ligada al key hash de la wallet, lee la decisión de Didit, comprueba que pertenece a esa wallet y deriva la atestación; los webhooks firmados de Didit se verifican (HMAC-SHA256, ventana de 5 minutos). En testnet la verificación también se puede simular en el navegador. En todos los casos los contratos todavía no comprueban la atestación: el diseño de abajo es cómo funcionará en el lanzamiento.

## 1. Niveles de verificación

La verificación es proporcional al crédito que usas: más crédito, más controles.

| Nivel | Qué verificamos | Qué habilita |
|---|---|---|
| **0 · Wallet** | Nada: solo una wallet conectada | Explorar, simular, modo demo |
| **1 · Básica** | Nombre completo, fecha de nacimiento (18+), correo y teléfono con código de un solo uso, revisión de listas de sanciones y PEP | Perfil Fundora, niveles 1 a 3 (línea de hasta $500) |
| **2 · Completa** | Nivel 1 más documento de identidad, selfie con prueba de vida comparada con el documento, y dirección | Niveles 4 a 6 (hasta $5.000), seguros, depósitos de más de $1.000 |
| **Comercio · KYB** | Registro mercantil, RIF o identificación fiscal, beneficiarios finales (con su propio nivel 2), cuenta o wallet de cobro, actividad del negocio | Registro on-chain del comercio y ventas a crédito |

La verificación vence a los 24 meses, o antes si vence un documento, y luego hay que renovarla.

## 2. Protocolo de registro

1. **Conecta una wallet.** La dirección de la wallet es la cuenta. No se guarda ninguna contraseña en ningún lugar.
2. **Datos de contacto.** Escribes tu nombre, fecha de nacimiento, correo y teléfono. El proveedor KYC envía un código de un solo uso para confirmar el teléfono.
3. **Revisión de listas.** El proveedor coteja tu nombre con listas de sanciones (ONU, OFAC y listas locales) y de personas expuestas políticamente (PEP). Una posible coincidencia pasa a revisión manual.
4. **Documento y selfie (nivel 2).** Fotografías tu documento de identidad y te tomas una selfie con prueba de vida. El proveedor verifica que el documento sea auténtico y que el rostro coincida.
5. **Atestación.** El proveedor firma una atestación: `hash(key hash de la wallet, nivel, vencimiento, nonce del proveedor)`. Solo ese hash y su firma llegan a Fundora. En mainnet, abrir un perfil exigirá una atestación válida en la transacción, así el propio contrato hace cumplir "solo personas verificadas" sin ver nunca datos personales.
6. **Una identidad, un perfil.** El proveedor guarda una huella privada de la identidad, así que una segunda wallet con la misma identidad se rechaza. Es la defensa principal contra perfiles sybil que intentarían multiplicar líneas de crédito.

Hoja de ruta: emitir la atestación como una credencial verificable W3C con **Hyperledger Identus** (la plataforma de identidad descentralizada de IOG), para que una persona verificada una vez pueda probarlo en otras dApps de Cardano sin repetir el KYC.

## 3. Monitoreo continuo

- **Reglas on-chain:** los límites de crédito por nivel, una inicial en cada compra y los recargos por mora ya limitan cuánto puede sacar una persona del pool.
- **Monitoreo fuera de la cadena** de las transacciones públicas: velocidad inusual (muchas compras en minutos), compras en un comercio vinculado al comprador, flujos circulares entre perfiles y moras repetidas en varios comercios.
- **Revisión de comercios:** tasas de devolución y de mora por comercio, precios muy alejados del mercado y ventas concentradas en pocos compradores.
- Revisión periódica de todos los clientes contra las listas de sanciones actualizadas.

## 4. Cuando algo está mal

- Las operaciones sospechosas se reportan a la **unidad de inteligencia financiera** competente, como exige la ley, sin avisar a la persona involucrada.
- Fundora puede detener nuevas compras de un perfil o retirar un comercio del registro. El pago de las cuotas existentes nunca se bloquea.
- Se niega el servicio a personas sancionadas.

## 5. Registros y privacidad

- El proveedor KYC conserva los registros de verificación durante el plazo legal (normalmente 5 años después de terminada la relación), cifrados y con accesos registrados.
- Ningún dato personal se escribe en la blockchain. Ver la [Política de privacidad](privacy.es.md).
- Un oficial de cumplimiento es responsable de esta política, de su revisión anual y de la capacitación del personal.

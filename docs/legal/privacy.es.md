# Política de privacidad

_Última actualización: 11 de diciembre de 2026 · Versión 0.1 (prototipo en red de prueba)_

Fundora está construido para que exista la menor cantidad posible de datos personales y para que **ningún dato personal se escriba nunca en la blockchain**. Esta política explica qué maneja la app hoy, en la red de prueba, y cómo se manejarán los datos personales en el lanzamiento. Sigue los principios del RGPD europeo y de la LGPD de Brasil (minimización, limitación de la finalidad, transparencia y derechos de las personas), y se adaptará a la ley de cada país donde opere Fundora.

## 1. Resumen

| Dato | Dónde vive | Quién puede verlo |
|---|---|---|
| Dirección de wallet, nivel, puntos y líneas de crédito | Blockchain de Cardano (NFT de perfil) | Cualquiera: las blockchains son públicas |
| Tus acuerdos y pagos | Blockchain de Cardano (NFT de planes, transacciones) | Cualquiera, vinculados a tu dirección, nunca a tu nombre |
| Idioma, datos de la demo, registro del cashback, estado de verificación | Tu navegador (almacenamiento local) | Solo tú, en ese dispositivo |
| Documentos de identidad, selfie, teléfono y correo (en el lanzamiento) | El proveedor KYC autorizado | El proveedor y, cuando la ley lo exige, las autoridades |

El prototipo **no usa cookies, ni analítica, ni rastreadores publicitarios, ni un servidor de Fundora** que guarde datos de usuarios.

## 2. Datos on-chain

Tu NFT de perfil guarda tu nivel, tus puntos y tus líneas de crédito, y cada compra crea un acuerdo público vinculado a tu dirección de wallet. Estos datos son públicos y no se pueden borrar; por eso Fundora nunca pone en la cadena nombres, números de documento, correos ni teléfonos. En el lanzamiento, el único valor relacionado con la identidad que irá on-chain será una **atestación anónima**: un hash que prueba que "esta dirección pasó la verificación de nivel N hasta la fecha F", sin revelar quién eres.

## 3. Datos en tu navegador

La app guarda, solo en tu dispositivo: tu idioma, el estado del modo demo, tu historial de cashback y tu estado de verificación (nivel y atestación, nunca los documentos). Puedes borrarlos cuando quieras limpiando los datos del sitio en tu navegador o con *Reiniciar demo*.

## 4. Verificación de identidad (KYC)

En el lanzamiento, la verificación de identidad la hará un **proveedor KYC autorizado**, que actuará como responsable independiente o como encargado nuestro bajo un acuerdo de tratamiento de datos. El proveedor recoge tu documento, una selfie con prueba de vida y tus datos de contacto, los coteja con listas de sanciones y de personas expuestas políticamente (PEP), y envía a Fundora solo el resultado: nivel, fecha, vencimiento y la atestación. Fundora no guarda copias de tus documentos.

El proveedor conserva los registros de verificación durante el plazo que exige la ley de prevención de legitimación de capitales (normalmente 5 años después de terminada la relación) y luego los elimina.

**Proveedor: zkPassport.** Por defecto te verificas con la app zkPassport (zkpassport.id). Tu teléfono lee el chip de tu documento y genera las pruebas él mismo; tu nombre, tu número de documento, tu fecha de nacimiento, tu nacionalidad y tu foto nunca salen de tu teléfono, y ni Fundora ni zkPassport los reciben. Fundora recibe solo las pruebas y los resultados que demuestran (mayor de edad, fuera de listas de sanciones, rostro coincidente, hechas para tu wallet) y guarda un hash con clave de un identificador único de tu documento en este sitio, para que un documento solo pueda verificar una wallet. Ese hash no permite recuperar los datos de tu documento.

**Proveedor: Didit.** Cuando la app está configurada con Didit (didit.me), las fotos del documento, la selfie en video y la revisión de listas las captura y procesa Didit, en su propia página de verificación integrada en la app o abierta en tu teléfono. El servidor de Fundora solo le pide a Didit la decisión, comprueba que pertenece a tu wallet y entrega el nivel, las fechas, la atestación y un aprobado o no por cada revisión: ningún nombre, número de documento, fecha de nacimiento ni imagen llega a la app ni al almacenamiento de tu navegador. A los datos que procesa Didit se les aplica su propia política de privacidad.

**La verificación simulada**, disponible en testnet, procesa las imágenes que eliges solo en la memoria de tu navegador para mostrar una vista previa; nunca se suben y se descartan al salir de la pantalla.

## 5. Servicios de terceros que usa la app

Tu navegador se conecta directamente a estos servicios, que ven tu dirección IP según sus propias políticas de privacidad:

- **Proveedores de la cadena** (Koios, Blockfrost o Demeter), para leer la blockchain y enviar las transacciones que firmas.
- **ve.dolarapi.com** para la tasa oficial del BCV y **CoinGecko** para el precio de ADA, usados solo para cotizar los métodos de pago.
- **Tu extensión de wallet** (Lace, Eternl…), que instalaste tú y que tiene su propia política.
- **El puente de zkPassport** (bridge.zkpassport.id), solo mientras te verificas con zkPassport: transmite los mensajes cifrados de extremo a extremo entre esta página y la app zkPassport de tu teléfono.

## 6. Finalidades y bases legales

- Prestar el servicio que pides (contrato): compras, cuotas, recompensas.
- Cumplir la ley (obligación legal): verificación de identidad, revisión de listas de sanciones, conservación de registros y reporte de operaciones sospechosas a la unidad de inteligencia financiera competente.
- Prevenir el fraude y proteger el pool (interés legítimo): detectar identidades duplicadas y abuso de referidos.

Fundora no vende datos personales ni los usa para publicidad.

## 7. Tus derechos

Puedes pedir acceso, rectificación o eliminación de tus datos personales, oponerte a su tratamiento o limitarlo, y recibirlos en un formato portable. Las solicitudes sobre datos KYC se atienden junto con el proveedor. Los datos en la blockchain no se pueden borrar, pero no te identifican sin los registros fuera de la cadena, que sí se pueden borrar. También puedes reclamar ante la autoridad de protección de datos de tu país.

## 8. Seguridad

Los datos viajan cifrados (HTTPS). Los proveedores KYC deben tener certificaciones de seguridad reconocidas y cifrar los datos almacenados. El acceso a los registros fuera de la cadena se limita al personal que lo necesita y queda registrado. Ver la página de [Seguridad](security.es.md).

## 9. Menores de edad

Fundora es para adultos. No tratamos a sabiendas datos de menores de 18 años.

## 10. Cambios y contacto

Anunciaremos en la app los cambios importantes antes de que apliquen. Preguntas sobre privacidad: abre un issue en el repositorio público o escribe a soporte desde la app.

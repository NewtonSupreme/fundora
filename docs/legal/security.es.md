# Seguridad

_Última actualización: 11 de diciembre de 2026_

La seguridad de Fundora se basa en una idea: **las reglas viven en contratos inteligentes públicos y tu dinero se queda en tu wallet**. Esta página explica cómo te protegen el protocolo y la app, qué falta todavía antes de mainnet y cómo reportar un problema.

## 1. Contratos inteligentes

- **Un script, un coordinador por acción.** Un solo validador Aiken es a la vez la política de acuñación de todos los NFT del protocolo y el validador de gasto de la dirección del protocolo. Cada acción (compra, cuota, depósito, retiro) tiene exactamente un coordinador que fija las entradas exactas, las salidas que continúan y todo lo que se acuña, para que dos acciones no se puedan combinar en una transacción para robar valor.
- **El comercio cobra en la misma transacción.** Una compra solo es válida si la dirección registrada del comercio recibe el precio menos su comisión; el pool no se puede vaciar hacia ninguna otra dirección.
- **Los puntos y los niveles los calcula el contrato.** Nadie puede editarlos a mano.
- **59 tests del validador** rompen cada uno una regla de una transacción válida (inicial incorrecta, exceso de línea, comercio mal pagado, puntos inflados, entrada extra del protocolo, rango de validez ambiguo, castigo anticipado, acuñación de más participaciones…) y verifican que la cadena la rechace. Una corrida de punta a punta en una devnet local recorre la vida completa de un plan.
- **Modelo de amenazas.** Los límites conocidos y sus mitigaciones (perfiles sybil, colusión de comercios, clave del administrador, un único UTxO de pool) están documentados en la especificación del protocolo.

## 2. Poderes del administrador limitados

- Los parámetros del protocolo se gobiernan con **contracts-library Settings** de IOG, con un **timelock público**: cualquier cambio es visible antes de aplicarse.
- El administrador puede **pausar** nuevas compras, nuevos perfiles y depósitos en una emergencia. Una pausa **nunca** bloquea el pago de cuotas ni los retiros.
- Hoja de ruta: un administrador multifirma y luego parámetros gobernados por una DAO.

## 3. La app

- Fundora nunca tiene tus claves. Cada transacción se arma en tu navegador y **se firma en tu propia wallet** (CIP-30), donde puedes revisarla antes de firmar.
- **Fundora nunca te pedirá tu frase de recuperación**, ni por mensaje, ni por correo, ni en la app. Quien lo haga está intentando un fraude.
- La app no tiene un backend que guarde datos de usuarios, usa solo HTTPS y muestra el hash de cada acción para que la verifiques en un explorador de bloques.
- Revisa que estás en la dirección oficial antes de conectar tu wallet y mantén tu extensión de wallet actualizada.

## 4. Antes de mainnet

Los contratos de este prototipo son **código de hackathon sin auditar, en una red de prueba**. Antes de manejar dinero real, Fundora:

1. Contratará una auditoría independiente de los validadores y publicará el informe.
2. Abrirá un programa público de recompensas por errores (bug bounty).
3. Empezará con límites de crédito conservadores y un pool con tope, y los subirá de forma gradual.
4. Pasará la clave del administrador a una multifirma con wallets de hardware.

## 5. Reporta una vulnerabilidad

Reporta los problemas de seguridad en privado con el **reporte privado de vulnerabilidades de GitHub** en el repositorio público (Security → Report a vulnerability), no en un issue público. Incluye los pasos para reproducirlo y su impacto. Buscamos responder en menos de 72 horas. No se tomarán acciones contra investigaciones de buena fe que eviten dañar a los usuarios y nos den un tiempo razonable para corregir el problema.

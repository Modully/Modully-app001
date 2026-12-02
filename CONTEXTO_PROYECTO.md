# Modully-02 — Contexto del proyecto

Configurador web de muebles para carpintería (cocinas, closets, walking closets, baños, centros de entretenimiento y puertas): se diseña en minutos sin modelar y salen el despiece, las láminas, los planos, el render, el costeo y la cotización. Empezó como automatización en **Autodesk Fusion** (Python), que sigue como salida opcional.

> Última actualización: 2026-11-29. Si algo de aquí contradice una versión anterior, **este documento y las reglas validadas prevalecen**. Las notas van por fecha: lo de más abajo es lo más reciente (lo último está en la sección "Render con IA, proyectos y herrajes (2026-11-26 a 2026-11-29)" al final).

**Documentos relacionados:** [FLUJO_DE_TRABAJO.md](FLUJO_DE_TRABAJO.md) (cómo trabajamos), [COSTEO_Y_COTIZACION.md](COSTEO_Y_COTIZACION.md) (precios, costeo y cotización), [REGLAS_CLOSET.md](REGLAS_CLOSET.md), [REGLAS_MODULOS_FIT.md](REGLAS_MODULOS_FIT.md).

**Stack:** React 19 + Vite + three.js (`@react-three/fiber`/`drei`), TypeScript. Cuentas, proyectos y documentos en Supabase (proyecto *Modully*). Código en GitHub **`Modully/Modully-app001`**, rama `main` (remoto `modully`; el que publica Vercel). Desde el 2026-11-29 los pushes también van al remoto `origin` (`modullyapp-001/modullly-app`), por pedido del usuario, para tenerlo igual en los dos. Publicada en Vercel: **https://modully001.vercel.app**. Cada push a `main` se publica sola en 1–2 minutos.

## 1. Visión del sistema

```
Plano/boceto → Modulación (reglas) → Modelo 3D en Fusion → Extracción de piezas → BOM Excel (formato CNC)
```

- El **modelo 3D es la fuente única de verdad**: planos 2D y listado de corte salen de él.
- Cada pieza es un componente/body con atributos `BOM` (PartNumber, Largo, Ancho, Calibre, Color, Canto).
- Salida del listado: `ITEM | PARTE | C/D | LAR | AN | CAL | COLOR | CANTO`.

### Decisión de arquitectura de la app (2026-10-28)
- **Primero la lógica de modulación con cajas/cubos; después los módulos con sus piezas.**
- **Todas las vistas son cámaras de una sola escena 3D** (`KitchenViewer3D.tsx`): Planta y Frontal son cámaras ortogonales; Isométrica y 3D son cámaras en perspectiva. Ya no hay dibujos 2D aparte, así que no pueden diferir.
- Planta y Frontal se desplazan con clic izquierdo y hacen zoom con la rueda. El arrastre de módulos y las cotas editables del antiguo 2D están pendientes de rehacer sobre la escena.
- Código del 2D antiguo (`renderPlanView` y `renderFrontalView` en `App.tsx`) sigue en el archivo pero ya no se usa; se puede borrar.
- **Lista única de cajas** (`boxes.ts`, función `buildBoxes`): fuente de verdad de la geometría. Cada caja es `x, y, z` (esquina mínima) + `sx, sy, sz` (tamaño), en mm: X a lo largo del muro A, Y profundidad desde el muro A, Z altura. Incluye muros, zócalo, módulos y nevera/alacena. La escena 3D la dibuja y la pestaña Listado la exporta con **"Cajas para Fusion"** (JSON).
- **Fusion:** `importar_cajas_fusion/importar_cajas_fusion.py` lee ese JSON y crea un cubo por caja (el muro A queda en Y = 0 y la cocina se extiende hacia −Y). Se agrega en Fusion desde *Scripts and Add-Ins → + → Script or add-in from device*. Sin probar todavía en Fusion.
- **Herramienta de mesón** (Configuración avanzada → Mesón): una losa por tramo continuo de módulos bajos de cada muro, con espesor (20 mm por defecto) y voladizo frontal (20 mm). Genera cajas `kind: 'counter'` con aberturas (`cutouts`) para poceta y estufa; el script de Fusion las corta. La cara superior de los módulos bajos queda en zócalo + 800 mm y el mesón se apoya encima; **los 600 mm hasta el aéreo se miden desde la cara superior del mesón** (confirmado): el aéreo arranca en zócalo + 800 + espesor del mesón + 600, y su alto es muro − esa base − 20. Con muro de 2400, zócalo de 100 y mesón de 20: base del aéreo a 1520 mm y alto de 860 mm.
- **Electrodomésticos:** cada uno tiene un selector de muro (A, B o C según la forma) en el panel Elementos, y se arrastra en la escena (planta, isométrica y 3D; en Frontal solo a lo largo del muro A). Al arrastrar cambia de muro según la zona donde lo sueltes. Mover un electrodoméstico no reubica los módulos: hay que volver a pulsar "Optimizar modulación". Si la forma de la cocina pierde el muro B o C, sus electrodomésticos pasan al muro A.
- **Cotas de planta (confirmado):** el punto 0 es siempre la esquina interior de arriba a la izquierda (donde el muro A se une con el B), en horizontal y en vertical. Hay una sola cota por electrodoméstico: al **centro** de estufa, campana y poceta, y al **lado más cercano al 0** de nevera y alacena. Las cotas se editan con un clic; el valor escrito mueve el electrodoméstico (se limita al largo del muro). En los muros B y C el campo "Posición" del panel sigue contando desde la esquina ciega (570 mm), así que la cota = Posición + 570 (+ mitad del ancho si es al centro).
- **Regla de la nevera (confirmada):** (1) la sobrenevera mide el ancho de la nevera + 10 cm (5 cm por lado), va centrada sobre ella y **nunca se sale del muro** (si la nevera está en un extremo, se corre hacia adentro); (2) tiene **siempre 50 cm de fondo** (`OVER_FRIDGE_DEPTH`), más que los demás aéreos (33 cm). La nevera nunca se ubica en una esquina con módulos de frente (si se hace, la app avisa del choque); (3) los módulos **base y aéreos** quedan a **mínimo 5 cm de la nevera** a cada lado (`FRIDGE_CLEARANCE`). Las constantes están en `boxes.ts`.
- **Medidas por módulo:** en el panel Elementos → "Plan de diseño" cada módulo tiene sus campos Ancho, Alto y Fondo (mm). Se aplican con Enter o al salir del campo; Escape cancela. El ancho se limita al largo del muro; el alto, al techo menos 20 mm y sobre el zócalo; el fondo, entre 100 y 1200 mm. Un alto editado a mano queda fijado (`heightLocked`) y no se recalcula al cambiar el muro o el zócalo. "Optimizar modulación" vuelve a los valores estándar.
- **Zócalo y nevera (confirmado):** el zócalo va solo bajo los módulos y se abre un hueco donde está la nevera (su ancho + 5 cm por lado, igual que la separación de los módulos base), porque la nevera se apoya directo en el piso. Se aplica en los muros A, B y C.
- **Dilatación (confirmado en lo esencial):** los módulos pegados a un muro dejan una holgura de **15 mm** (por los muros descuadrados) y se tapa con una **pieza de dilatación**: 15 mm de espesor × alto del módulo × **70 mm de fondo medido desde el frente**. **Solo se genera en los extremos que tocan un muro:** el inicio de A cuando toca el muro B (L y U) o el muro auxiliar izquierdo (recta); el final de A cuando toca el muro C (U) o el muro auxiliar derecho; y el final de cada brazo, donde está su muro auxiliar. Sin muros laterales en la recta no hay holgura. Aplica a módulos base y aéreos.
- **Ocultar en la escena:** botones MA, MB, Mesón y Electro junto a las vistas. Ocultar algo oculta también sus herramientas (etiquetas de medida, X y +, flechas dobles, cotas). Es solo visual: no cambia el diseño, el despiece ni la exportación.
- **Flechas dobles:** giran para apuntar a lo largo del muro en pantalla (verticales en los brazos B y C en planta).
- **Esquinas unidas (confirmado):** la profundidad de los módulos NO cambia. En los brazos B y C el despiece de los aéreos es el mismo que el de los bajos (mismos cortes), y **el primer aéreo del brazo, el perpendicular al mueble de A, se alarga hacia la esquina** hasta tocar el aéreo de A (siempre a 33 cm, porque todos los aéreos de la esquina miden 33 cm de fondo, incluida la sobrenevera si está ahí). Ese módulo queda con `positionX` negativo y más ancho (ej. 600 + 240 = 840). La sobrenevera y la campana no se alargan. Función `armUpperOrigin` en `boxes.ts`; el alargue se aplica al optimizar la modulación. Los valores 15 y 70 son editables en Espacio → Dilatación, y se aplican al "Optimizar modulación". La pieza va en la lista de cajas (`kind: 'filler'`), en la escena y en el despiece como "Pieza de dilatación". Solo se genera si el módulo dejó la holgura (si toca el muro, no hay pieza). Pendiente de confirmar: si debe aplicar también a la nevera/electrodomésticos y si el fondo de 70 mm es desde el frente.
- **Regla de colisiones (confirmada):** los módulos y los electrodomésticos no pueden ocupar el mismo espacio (ni los módulos entre sí). `findCollisions` en `boxes.ts` revisa cada par de cajas macizas (bajos, aéreos, torres, nevera y alacena) y tocarse por una cara no cuenta. La app muestra un aviso rojo "N choques" (con el detalle al pasar el ratón) y marca en rojo lo que choca en la escena. Solo avisa: no impide mover ni optimizar.
- **Editar el ancho desde el número del módulo (confirmado):** el número bajo cada módulo en la escena se edita con un clic (Enter aplica, Escape cancela). El módulo se amplía o se reduce **simétricamente** (la mitad a cada lado) y **solo cambian sus dos vecinos de los lados**, igual que al mover las flechas dobles: al ampliar, cada vecino cede ancho en el borde que se acerca (mínimo 100 mm); al reducir, los vecinos que lo tocan crecen para seguir pegados. Ningún otro módulo se mueve, así la hilera llena sigue ocupando lo mismo. Si un lado no tiene vecino que ceda (extremo de la hilera, o un módulo de ancho fijo: sobrenevera, campana, mueble de estufa o de poceta), el resto de la ampliación pasa al otro lado, y si no cabe de ningún modo el ancho se limita al máximo posible. Vecinos = mismo muro y mismo nivel. Lógica en `moduleResize.ts` (`resizeSymmetric`).
- Constantes de geometría compartidas (`LOWER_DEPTH` 570, `UPPER_DEPTH` 330, `CORNER_BLIND_OFFSET`, `TOP_MARGIN`) viven en `boxes.ts`.
- Pendiente: que el BOM lea las medidas de las cajas, y que la estufa, la poceta y la campana extractora (hoy se dibujan aparte) pasen a la lista.

## 2. Estado actual del código

Ubicación en Fusion: `%APPDATA%\Autodesk\Autodesk Fusion 360\API\AddIns\`
Copias de referencia en este repo: [referencia_addins/](referencia_addins/)

| Add-in | Qué hace | Estado |
|---|---|---|
| `GeneradorDeCocinas` | Diálogo (Recta/L/U, anchos, cantidad MB/MA, nevera). Genera **cubos** por módulo y muros de 150 mm. Guarda parámetros `coc_*`. | Prototipo de volúmenes. No tiene paneles reales. |
| `generador_bom_excel` | Exporta el BOM a Excel. | Por revisar |

Scripts de prueba en `...\API\Scripts\` (varios `prueba`, `generador_modulos_fusion_fase1`, `.01`, etc.). Ojo: hay versiones duplicadas; verificar siempre que se edita el mismo archivo que se ejecuta.

### Brechas de `GeneradorDeCocinas` frente a las reglas
- Módulos como cubos: sin laterales, base, entrepaños, cajones ni puertas.
- Sin amarres, sin retranqueo del espaldar del MA.
- Gas y desagüe están en el diálogo pero el código no los usa.
- Sin BOM, sin atributos por pieza.
- Muros L y U con desplazamientos simples y sin giro; las esquinas probablemente no cierran.
- División pareja del espacio (ancho = espacio / cantidad), sin modulación en pasos de 5 cm ni reglas de condimentero/cajonero.

## 3. Conector de Fusion (entorno)

- Extensión de Claude Desktop **Autodesk Fusion** (`ant.dir.gh.autodesk.fusion-mcp`), puerto **27182**.
- Requisitos: Fusion abierto y **Preferences → General → API → Fusion MCP Server** activado.
- Si falla: confirmar que el puerto 27182 escucha, apagar/encender la extensión y abrir una **sesión nueva**.
- Herramientas: `fusion_mcp_read`, `fusion_mcp_update`, `fusion_mcp_execute`, `fusion_mcp_electronics_read`.
- Verificado el 2026-10-28: conecta; sin documentos abiertos en ese momento.

## 4. Gotchas de la API de Fusion

1. **Obtener el diseño:** `adsk.fusion.Design.cast(app.activeProduct)`. No usar `activeDocument.products.itemByProductType('Design')` (falla con "failed to find product").
2. **Unidades:** la API trabaja **siempre en cm**, aunque el documento muestre mm. Convertir con `mm / 10.0` antes de sketches, extrusiones y traslaciones.
3. **Patrón de pieza:** un componente por pieza (`occurrences.addNewComponent` con traslación pura), sketch rectangular en XY local y extrusión en Z. Elegir qué medida va en cada eje para evitar rotaciones.
4. `print()` no se ve; usar `ui.messageBox()` o abrir Text Commands.

## 5. Parámetros base (inamovibles)

| Parámetro | Valor |
|---|---|
| Espesor estructura | 1.5 cm (15 mm) |
| Espesor frentes/puertas | 1.8 cm (Línea Alta siempre 18 mm) |
| Espesor espaldar | 0.6 cm |
| Luz entre frentes | 0.2 cm perimetral |

## 6. Reglas estructurales validadas

### Módulo base (MB) — alto 80 cm, fondo 57 cm
- **Sin techo ni espaldar** (el mesón hace de tapa; el fondo queda abierto contra la pared).
- Lleva: 2 laterales, base, **amarre superior trasero y amarre inferior trasero** (8 cm de alto), entrepaño opcional a 40 cm (no en cajonero).
- **Gola superior** siempre (perfil en L, puente 6.5 cm). **Gola media** solo en cajonero, a 33 cm.
- Puertas batientes de 75 cm (5 cm de luz arriba).

### Altura del muro y del aéreo (confirmado por el usuario)
- El **zócalo** es generalmente de 100 mm, pero **siempre se pregunta**. El mesón queda a zócalo + módulo base (800 mm).
- El alto del muro **lo mide el usuario**, no es fijo. El alto del aéreo se calcula: `muro − 900 (zócalo + base) − 600 (hueco mesón–aéreo) − 20 (cierre)`.
- El hueco entre la **cara superior del mesón** y el aéreo es de **60 cm**. Con zócalo de 10 cm, base de 80 cm y mesón de 2 cm, el aéreo arranca en Z = 152 cm. `generador_cocina_fusion_FINAL.py` ya lo calcula así (`ALTO_MURO`, `ZOCALO`, `HUECO_MESON_AEREO`) y sube los MB sobre el zócalo.
- 108 cm es el alto de referencia del aéreo para un muro de 2600 mm; es el valor por defecto de `ALTO_MURO` en el script de Fusion.

### Módulo aéreo (MA) — fondo 33 cm
- Lleva techo **y** espaldar. Espaldar **retranqueado 15 mm**, entra 5 mm en ranura del techo.
- **2 amarres superiores** (cuchillas/French cleat, 6 cm de alto) al ras de laterales y techo. Sin amarre inferior.
- **Desfase Y = 24 cm** respecto a los MB (57 − 33) para que el espaldar quede a plomo en la pared.
- Puertas rasantes arriba, con pestaña de 10 mm abajo.

### Cajonero (ejemplo 90 cm)
- Frentes inferior y superior de 36 cm.
- **3 cajones reales:** inferior (z 3.5, alto 18), medio (z 44.5, alto 10), cubiertero oculto (z 60.5, alto 8) tras un frente de 11 cm.
- Cada cajón: 2 laterales, 2 testeros, fondo; holgura lateral de 1.3 cm por lado para corredera.

### Campana (MA sobre estufa)
- Alto 99.5 cm (−8.5), elevada +8.5 cm para alinear el techo con los demás aéreos.
- Puertas sin pestaña, luz de **3 mm** sobre la base (confirmado; antes 4 mm). Push-to-open.
- La puerta superior copia exactamente la altura de la puerta superior del aéreo vecino; la inferior absorbe el descuento.

### Modulación
- **Aéreos < 40 cm no son funcionales solos:** fusionar con el vecino (umbral actual: 40 cm; el de 20 cm quedó obsoleto).
- Un solo condimentero salvo pedido explícito. Entre la estufa y la poceta debe haber mínimo **300 mm libres** (regla del usuario del 2026-11-29; reemplaza la de 40 cm de zona de trabajo).
- Línea Media/Alta: sugerir 1 cajonero + 1 condimentero (mín. 18–20 cm) + 1 cubiertero.
- Gas en la **mitad del condimentero**; desagüe en la **mitad del lavaplatos**. La estufa mide 60 cm como mínimo, puede ser mayor.

## 7. Cantos y colores (BOM)

- Notación: `L` largo (sentido de la veta), `A` ancho, `R` rígido, `F` flexible. Ej.: `1L 2A`, `4LR`, `4LF`.
- **Regla que prevalece:** el canto de una pieza usa el **color de su propio material**, nunca el de otra pieza. Entrepaño blanco → `1L Blanco 2A Blanco`. En general: `1L {color_propio} 2A {color_propio}`.
- Fachadas: espesor y tipo de canto (`4LR`/`4LF`) **se preguntan** antes de ejecutar.

| Línea | Laterales | Entrepaños | Fachada | Testeros de cajón |
|---|---|---|---|---|
| Baja | Blanco RH, 1L | Blanco, 1L | 4LR/4LF, 15 mm | Blanco, 1L |
| Media | Color cliente RH, 1L 2A | Blanco, 1L 2A | 4LR/4LF, 15 o 18 mm | Color estructura, 1L |
| Alta | Color cliente RH, 4LF | Blanco, 4LF | 4LR/4LF, 18 mm | Color estructura, 4LF |

Part Number: `[TIPO] [MÓDULO] [POSICIÓN] - [VERSIÓN]`, ej. `Lateral MB-A-01`, `Fondo caj MB-A-01`, `Fachada puerta MA-A-01`.

## 8. Plan de trabajo

Fases validadas hasta ahora: 1a (componentes vacíos), 1b (MB con geometría real), 1c (atributos BOM por pieza).

Pendiente, en orden sugerido:
1. Módulo base con paneles reales en `GeneradorDeCocinas`, reemplazando los cubos.
2. MA con retranqueo, amarres y desfase Y.
3. Cajonero y campana.
4. Esquinas L y U con giro correcto.
5. Conectar atributos BOM con la exportación a Excel (`generador_bom_excel`).
6. Modulación automática (pasos de 5 cm, fusión anti-ratoneras, gas y desagüe).
7. Entrada desde plano (visión) con confirmación del usuario.

## 9. Preguntas abiertas

- ¿Qué línea (Baja/Media/Alta) es la predeterminada del diálogo?
- ¿Se mantiene la copia en `referencia_addins/` sincronizada, o el repo pasa a ser la fuente y se despliega a Fusion?

## Vista de planta: selección y edición de módulos (2026-10-29)
- En planta cada módulo muestra su nombre sobre la cara superior y su medida va separada del frente (no tapa la X ni el +).
- Un clic en un módulo lo selecciona: contorno rojo, flechas rojas ◀ ▶ en los extremos (alargan/contraen solo ese módulo) y cota roja editable.
- Doble clic abre el editor de Largo (ancho en el muro, con vecinos laterales), Ancho (fondo) y Alto. Clic en vacío deselecciona.
- Regla de choques en ediciones manuales: arrastrar un módulo, alargarlo con las flechas, cambiar fondo/alto o escribir el largo NO se aplica si crea un choque nuevo con otro módulo o electrodoméstico (`setModulesNoCollision` en App.tsx). Los choques que ya existían no bloquean.
- La selección (clic) con cota roja y flechas ◀ ▶ vale en todas las vistas; la flecha ▼ del fondo en todas menos frontal. En isométrica/3D las herramientas HTML se apoyan en la cara del módulo (`transform`).
- Flechas rojas del módulo seleccionado: planta ▼ frente = fondo; frontal ▲/▼ = alto; isométrica/3D ▲/▼ = alto y ↘ en el costado = fondo. Bajos crecen hacia arriba desde el zócalo; aéreos cuelgan del techo (crecen hacia abajo).
- La flecha ▲ mueve el borde superior: en bajos cambia el alto hacia arriba; en aéreos baja o sube el borde superior (sin mover el inferior) y deja `topGap` (mm) entre el módulo y el techo. La ▼ cambia el alto sin mover el techo en aéreos.
- Cinta métrica 3D (botón "Medir" del lateral): `MeasureTool` en KitchenViewer3D.tsx. Clic en dos puntos (se pegan a las esquinas de las cajas, o a lo que haya bajo el cursor); muestra la distancia en mm con largo/alto/fondo. Esc cancela el punto A, Supr borra la última, × en la etiqueta borra esa medición. Mientras se mide no hay selección, arrastre ni X/+. Al salir se borran las mediciones.
- Vistos (2026-10-29): pieza lateral de 15 o 19 mm que cierra el costado de un módulo sin muro. Se activan con doble clic en el módulo (Izquierda/Derecha vistas desde el frente, espesor 15/19). Aplica a bajos, aéreos y torres. La pieza queda DENTRO de la medida del módulo: el cuerpo se acorta el espesor (`boxes.ts`, caja `filler` con id `visto-<tier>-<módulo>-<start|end>`; datos en `vistoLeft/vistoRight/vistoThickness`). El BOM la lista como "Visto" (alto × fondo × espesor) y reduce el ancho del cuerpo. Falta: cantos del visto en el BOM y alacenas/torres de hornos como módulo propio (hoy no son módulos de la lista).
- Corrección vistos: el visto SE RESTA del módulo (módulo de 900 con visto de 15 = módulo de 885 + visto de 15). Al activarlo o quitarlo desde el doble clic cambia `module.width`; la medida total del conjunto no cambia. El BOM lee el ancho ya restado.
- Imán entre módulos: al arrastrar un módulo o estirar un borde con las flechas, una separación de hasta 15 mm con el vecino (mismo muro y nivel) se cierra sola (`snapToNeighbors` en moduleResize.ts). No corrige separaciones que ya existían hasta que se vuelva a mover ese módulo.
- "+" azul arriba de un módulo bajo (vistas frontal/isométrica/3D): crea encima un módulo (tipo aéreo) del mismo ancho y posición, desde la cara superior del de abajo hasta el techo (deja TOP_MARGIN). Copia la profundidad del de abajo (se edita con doble clic). Si no hay espacio (<100 mm) o choca con un módulo que ya está arriba, avisa y no lo crea. Al dividir un módulo (+ verde) el vecino copia la profundidad; los vistos quedan solo en el costado exterior de cada mitad.
- Corrección del "+" azul de arriba: aparece en TODOS los módulos que tengan al menos 100 mm libres hasta el techo (los aéreos pegados al techo no lo muestran) y DUPLICA el módulo en la parte superior (mismo ancho, posición, profundidad, alto y vistos; si el alto no cabe se acorta al espacio libre). Un bajo se duplica como aéreo.
- El "+" azul de duplicar arriba va en el centro de la cara superior y solo aparece con el módulo seleccionado (un clic); la flecha ▲ del alto se corrió a la derecha para dejarle el centro.
- CAMBIO: el "+" azul arriba-centro (módulo seleccionado) ya NO duplica: DIVIDE el módulo en dos a lo alto (mitad de abajo y mitad de arriba, mismo ancho/posición/profundidad/vistos). Vale para bajos y aéreos (alto >= 200 mm). En un bajo, la mitad de arriba queda como aéreo apoyado sobre la de abajo; en un aéreo ambas mitades cuelgan del techo (`splitModuleHorizontal` en App.tsx).

## Mesón y salpicadero (2026-10-30)
- El mesón es un elemento con 3 medidas: largo (lo definen los módulos del tramo), ancho/fondo (módulos + voladizo) y espesor. Clic lo selecciona (contorno rojo); doble clic abre el editor (fondo, espesor, salpicadero). Los cambios son globales (espesor, voladizo, salpicadero), no por tramo.
- Salpicadero: parte del mesón, mismo material y espesor del mesón, altura que se pregunta en Espacio (por defecto 70 mm, `SPLASH_HEIGHT_DEFAULT`). Va atrás (contra el muro) y en los extremos del tramo que tocan un muro o un módulo más alto que el mesón (torre, nevera, alacena). Cajas `kind: 'counter'` con id `salpicadero-<muro>-<tramo>-<atrás|inicio|final>` (`boxes.ts`).
- El listado de corte incluye Mesón (largo x fondo x espesor) y Salpicaderos (largo x alto x espesor) con color "Material del mesón". Pendiente: restar las aberturas de poceta y estufa, y definir cantos.
- Editor del mesón (doble clic): además hay "Lados" del salpicadero (Izq./Der., vistos desde el frente) y "Cascada" (Izquierda/Derecha = el mesón baja del tope al piso por ese costado). Se guardan por tramo en `counterExtras` (clave = id de la losa, p. ej. `counter-A-0`); solo se guarda lo que el usuario cambia, el resto sigue automático. La cascada es una caja `cascada-<muro>-<tramo>-<inicio|final>` de espesor = espesor del mesón, que queda FUERA del tramo (junto al extremo); no resta ancho a los módulos como el visto. En el listado de corte sale como "Cascada ..." con color "Material del mesón".
- CORRECCIÓN cascada: va dentro de la medida general y con inglete a 45° contra el mesón. Al activarla, el módulo del extremo se acorta el espesor del mesón (900 -> 880 con mesón de 20; si va al inicio del muro, el módulo también se corre) y al quitarla se lo devuelve (`applyCounterEdit` en App.tsx). La losa llega hasta el borde exterior de la cascada y su canto de abajo se recorta un espesor; la cascada baja del piso a la cara superior con el canto de arriba cortado a 45° (`mitreBottom`/`mitreTop` en las cajas, solo visual: la exportación a Fusion sigue creando prismas). "Optimizar modulación" reinicia los ajustes manuales del mesón (`counterExtras`).
- El botón morado de doble flecha (unión entre módulos) escala con el zoom en las vistas ortogonales (planta y frontal): `HtmlScaled zoomScale`, relativo al zoom del encuadre inicial (`camera.userData.fitZoom`), limitado entre 0,4x y 3x. En isométrica/3D ya escalaba con la distancia.

## Dilatada por módulo (2026-10-30) — reemplaza la dilatación automática
- La dilatación ya no se pide en Espacio ni se crea sola contra los muros laterales (`hasDilatation` queda en `false` por defecto; el código automático sigue ahí, apagado). Ahora se pide por módulo: doble clic -> sección "Dilatada": Izquierda/Derecha (vistas desde el frente), espesor (15), profundidad (70, medida desde el frente del módulo) y altura (sugerida: la del módulo; si no se cambia sigue la altura del módulo).
- Igual que el visto, la pieza queda DENTRO de la medida: el módulo se acorta el espesor (900 -> 885) y, si va al inicio del muro, se corre. Si un lado lleva dilatada y visto, de adentro hacia afuera: dilatada y luego visto. Campos del módulo: `dilatLeft/dilatRight/dilatThickness/dilatDepth/dilatHeight`; caja `dilatacion-<tier>-<módulo>-<start|end>` (`filler`); en el listado sale como "Pieza de dilatación".
- El mesón cubre también las piezas laterales de los módulos bajos (dilatadas y vistos): su losa llega hasta el borde exterior de esas piezas (la losa mantiene su fondo; la dilatada es más corta). La cascada, si la hay, va después de esas piezas.

## Isla y península (2026-10-31)
- En Módulos especiales hay una tarjeta "Isla / Península": se elige el tipo y se piden Largo y Ancho (medida general). Al aceptar se crea a 1 m del punto 0 en ambas cotas (X a lo largo del muro A, Y hacia el frente); las dos cotas se editan en planta (clic en el número) o en la tarjeta. Datos: `IslandItem` (types.ts), estado `islands` en App.tsx.
- Se crea un zócalo (`zocalo-isla-<id>`, kind `zocalo`) de la misma altura que el de la cocina y con el perímetro 5 cm más pequeño que la medida general (`ISLAND_PLINTH_INSET` = 50 mm por lado). Solo si la cocina tiene zócalo. En la escena se dibuja además el contorno de la medida general con su etiqueta.
- Por ahora la isla/península es solo huella + zócalo (sin módulos encima, sin mesón, sin choques ni listado de corte). La península es igual que la isla; falta definir a qué muro se pega.
- La isla/península se arrastra con el ratón sobre su huella (en planta y en perspectiva; pasos de 5 mm, mínimo 0 desde el punto 0) y las cotas se actualizan. Lleva un botón × rojo en su esquina superior derecha que abre "¿Eliminar isla?" (Eliminar / Cancelar); en la tarjeta del panel también pide confirmación (`window.confirm`). `Island3D` en KitchenViewer3D.tsx.
- La nota de la isla ("Isla 1800 × 900") es editable: clic -> Largo y Ancho (mínimo 300 mm), Enter aplica, Esc cierra.
- Península: solo se crea en cocinas en L (el botón queda desactivado en otras formas; si la forma cambia, la península queda guardada pero inactiva y no se dibuja). Sale del frente de los módulos del muro perpendicular B: cota X fija = fondo de esos módulos (`CORNER_BLIND_OFFSET`, 570) y solo se desliza hacia el frente (cota Y editable, arrastre solo en Y). Su zócalo no se retrae en el costado pegado a los módulos (sí 5 cm en los otros tres). Supuesto: "muro perpendicular" = el brazo B; si va pegada a otro sitio (p. ej. al extremo del brazo), cambiar `dx` fijo en `updateIsland`/`addIsland`.
- CORRECCIÓN península: va pegada a la cara interior del muro perpendicular B (cota X = 0), no al frente de los módulos del brazo; queda sobre la zona del brazo y solo se desliza en Y. Sustituye la nota anterior (cota X = 570).

## Cocina en L: brazo a la izquierda o a la derecha (2026-10-31)
- Al elegir "En L" en Espacio se pregunta de qué lado va el brazo (`lArm`: izquierda = muro B, derecha = muro C). La L con brazo a la derecha usa el muro C (ya soportado por la U): `hasB`/`hasC` en `boxes.ts` y `armB`/`armC` en App.tsx. El largo del brazo se pide como "Largo del brazo (muro B/C)". Los electrodomésticos que estaban en un muro que ya no existe pasan al muro A; la modulación procesa solo los muros presentes.
- Muro auxiliar izquierdo/derecho: con brazo a la izquierda el izquierdo cierra el extremo del brazo y el derecho el extremo de A; con brazo a la derecha es al revés.
- Península: va pegada a la cara interior del muro del brazo (X = 0 a la izquierda; X = largo de A - largo de la península a la derecha).

## Módulos en islas y penínsulas (2026-10-31)
- "Optimizar modulación" también llena cada isla o península activa: una hilera de módulos bajos a lo largo de su largo (con los anchos de la estrategia elegida; si sobra menos de 120 mm se suma al último), de fondo igual al ancho de la isla, apoyados sobre el zócalo de la isla. Son módulos con `wall: 'Island'` e `islandId` (types.ts); sus cajas llevan `islandId` y no cuentan como parte de los muros A/B/C (mesón, dilatación). Se mueven con la isla (positionX es relativo a ella).
- La península ocupa su espacio en el brazo: en esa franja de Y el brazo no lleva módulos propios (los pone la península).
- Quitar una isla quita sus módulos; los módulos de una península inactiva (fuera de una L) se guardan pero no cuentan ni salen en el listado.
- Sin mesón sobre las islas todavía; si cambias el largo o el ancho de la isla hay que volver a optimizar para que los módulos la cubran.
- "Optimizar modulación" NO se ejecuta si las islas o penínsulas chocan: entre sí, con los módulos de los muros A/B/C (huella de 570 mm de fondo) o se salen del largo del muro A. Muestra un aviso con los choques y deja el diseño como estaba (`islandConflicts` en App.tsx). La península no choca con el muro al que va pegada (ocupa su espacio).

## Herramientas por cara del módulo (2026-10-31)
- Con el módulo seleccionado (clic), en isométrica y 3D cada cara trae una X roja con borde blanco (eliminar) y un + verde (dividir): cara frontal (siempre visible) = dividir a lo ancho (izq./der.); cara de arriba = dividir en uno superior y uno inferior (`splitModuleHorizontal`); cara del costado derecho = dividir en uno frontal y uno posterior (`splitModuleDepthwise`). El + azul anterior se quitó.
- Un módulo partido en frente y fondo usa `depthOffset` (mm desde el muro hasta su cara trasera). El mesón llega hasta el frente del módulo más profundo del tramo.
- La X y el + de la cara frontal ya no se ven siempre: salen solo con el módulo seleccionado (un clic), igual que los de arriba y del costado.

## Manijas azules de extrusión por cara (2026-11-01) — reemplazan las flechas rojas
- Con el módulo seleccionado, cada cara libre (sin otro módulo o electrodoméstico pegado) muestra una manija azul que flota frente al centro de la cara con una flecha hacia donde se extruye (la dirección se calcula con la cara en pantalla): izquierda, derecha, frente, arriba y, en aéreos, abajo. Sin módulo al lado, arriba o abajo se activan todas. El fondo (muro) no tiene manija; los bajos tampoco tienen la de abajo; un aéreo ya pegado al techo no tiene la de arriba.
- Clic sostenido + arrastre: la cara se mueve y se muestra la cota (azul) mientras se sostiene. Clic simple: el módulo se estira por esa cara hasta la siguiente cara de referencia (otro módulo, electrodoméstico, límite del muro, techo o 1200 mm de fondo): `extendModuleFace` en App.tsx (búsqueda binaria de 5 en 5 mm sin crear choques). `FaceHandle` en KitchenViewer3D.tsx.
- Las flechas rojas ◀ ▶ ▲ ▼ ↘ y la ▼ del fondo en planta ya no existen.
- Referencia al arrastrar una manija: si con el clic sostenido el cursor toca otro módulo (se pinta de amarillo), la cara de ese módulo manda: la cara que se jala se alinea con la cara del módulo tocado más cercana al punto tocado (costados: largo; frente: fondo; arriba y abajo: altura, y en aéreos también la separación con el techo). `resolveReference` + `hoverRef` en KitchenViewer3D.tsx. Sin módulo bajo el cursor, el arrastre es libre (de 5 en 5 mm).
- El botón morado de unión es más pequeño (64 px en vez de 96) y, en isométrica y 3D, ya no se gira en pantalla: queda apoyado en la cara del módulo y su línea central es paralela a la línea de unión entre módulos. En planta y frontal sigue girando para seguir el eje del muro.
- Un clic fuera cierra los paneles laterales (Elementos, Accesorios, Módulos especiales; atributo `data-side-panel`) y también las ventanas modales (Espacio, Asistente) al hacer clic en el fondo oscuro. La barra lateral y el propio panel no cuentan como "fuera".
- Módulos especiales múltiples: en el panel de Módulos especiales los botones "+ Otra alacena alta" y "+ Otra torre de hornos" crean tarjetas adicionales numeradas ("Alacena Alta 2", ...), desactivadas y colocadas a continuación de las demás; cada una activa su propio módulo TALL (el módulo se reconoce por su id `special-<id>-...`, no por el nombre). Las adicionales se quitan con la × (con confirmación). La "Posición" de la tarjeta ahora mueve el módulo (antes no hacía nada sobre el módulo ya creado).
- CORRECCIÓN módulos especiales múltiples: no hay botones aparte; cada tarjeta de alacena alta o torre de hornos trae un "+" verde (crea otra del mismo tipo) y una "×" roja (la borra, con confirmación; no sale si es la única de su tipo). Los nombres se numeran con el mayor número existente + 1.
- CORRECCIÓN módulos especiales múltiples (versión final): una sola tarjeta por tipo (Alacena Alta, Torre de Hornos), sin repetir la tarjeta. El "+" verde del encabezado crea otra unidad del mismo tipo (la tarjeta pasa a "Alacena Alta × 2"); el interruptor activa o desactiva todas las unidades; con el tipo activo cada unidad muestra su fila con Ancho y Posición, y con más de una unidad cada fila trae su "×" roja para borrarla (con confirmación). Si el tipo ya está activo, la unidad nueva se coloca de una vez. `toggleSpecialGroup`, `addSpecialModule`, `placeSpecialModule` en App.tsx.
- La letra de cada módulo se ve igual en planta y en frontal (blanca, en negrita, con sombra, centrada: en planta sobre la cara superior, en frontal en el centro de la cara frontal). En isométrica y 3D sigue pintada sobre la cara frontal.
- CORRECCIÓN: la letra de los módulos se ve igual en TODAS las vistas (blanca, negrita, con sombra, tamaño fijo): en planta sobre la cara superior y en frontal, isométrica y 3D en el centro de la cara frontal (ya no se pinta con `Text` sobre la cara).
- Letras de los módulos solo si se ven: en planta, un módulo bajo cuyo centro queda bajo el mesón o bajo un aéreo (con esas capas visibles) no muestra su letra; si ocultas MA o Mesón con los botones, las letras de los bajos vuelven a aparecer. Aéreos y torres siempre la muestran. En las demás vistas siempre se muestran.
- Mesón de islas y penínsulas: si la cocina tiene mesón activo, cada isla o península con módulos bajos lleva su propia losa con el mismo espesor y voladizo de la cocina (`counter-isla-<id>-<n>`, `boxes.ts`). El voladizo va en todos los lados libres (la península no lo lleva del lado pegado al muro), así que la losa sobresale de la medida general de la isla por ese voladizo. Cubre también dilatadas y vistos. Sin salpicadero, cascada ni aberturas (poceta, estufa). Se edita con doble clic (fondo y espesor); el espesor y el voladizo son los mismos de toda la cocina.
- Separación de herramientas por cara: las manijas azules flotan al centro de cada cara; la X y el + de la cara de arriba van hacia el fondo de la cara y los de la cara del costado en su parte alta, así ya no se encimaban con la manija azul. La X y el + del frente se separaron un poco más (±70 px en perspectiva).

## Esquinero en L (2026-11-01)
- Se eligen dos módulos con clic + Shift + clic (el primero del muro A y el primero del brazo B o C, los dos bajos y de la esquina): sale un aviso abajo ("Unir A e I en un solo módulo esquinero en L") con Unir y Cancelar; si la pareja no es válida el aviso explica por qué. Al unir, el módulo del muro A pasa a ser un solo módulo con `cornerArm` ({ wall, width, depth }): conserva su tramo en A y un brazo que sigue por B o C tras la esquina ciega (570 mm). Con el esquinero elegido el aviso muestra "Esquinero en L ancho × ancho del brazo" y el botón Separar (vuelve a dos módulos).
- Geometría: dos cajas con el mismo `moduleId` (la del tramo A y `<id>-arm`); el brazo se dibuja como otra caja que se elige junto con el módulo. El listado de corte despieza el brazo como otro módulo bajo (ancho y fondo de su brazo). Por ahora solo bajos; el largo del brazo no se edita aún con manijas (solo separando y volviendo a unir).
- Ancho máximo de módulo: 900 mm (`MAX_MODULE_WIDTH`). La optimización parte en partes iguales cualquier módulo que lo pase (un resto sumado al último, el aéreo alargado hacia la esquina) y los arrastres, la etiqueta de largo, las uniones y el clic simple de las manijas no lo dejan superar. Los módulos altos especiales quedan fuera de esta regla.
- El esquinero en L se dibuja como un solo cuerpo en forma de L (un prisma con el contorno de los dos tramos, sin costura) y se elige completo con un clic; ahora también se pueden unir aéreos con aéreos (el brazo guarda su posición, que en aéreos puede empezar antes de la esquina ciega).
- El aviso de unión de esquinero (abajo de la escena) va por encima de todas las etiquetas, letras y botones de la escena (`z-[500]`): lo que queda detrás del aviso se oculta.
- Medidas del esquinero en L: lleva cuatro medidas en lugar de la etiqueta de largo: arriba (atrás, junto a cada muro) el largo contra el muro A y el largo contra el muro del brazo (570 + brazo), y abajo (al frente, junto al piso) el frente del tramo del muro A (largo - fondo del brazo) y el frente del brazo. Se editan con clic las tres que son datos: atrás del muro A (largo del tramo), frente del muro A (largo del tramo menos el fondo del brazo) y frente del brazo (largo del brazo); la del brazo contra el muro es solo informativa.
- Esquinero en L: entre su brazo y el siguiente módulo del brazo hay una flecha doble de unión (el brazo cuenta como módulo `<id>:arm` en el cálculo de uniones); al arrastrarla cambia el largo del brazo y el vecino cede o gana lo mismo. Escribir el frente del brazo hace lo mismo (el siguiente módulo del brazo se mueve y cambia de ancho, entre 100 y 900 mm). El costado de la esquina queda fijo al cambiar el largo del tramo del muro A (el cambio va solo por el otro lado) y un vecino que crece al encogerse un módulo no pasa de 900 mm (si no cabe, el módulo no se encoge).
- CORRECCIÓN: un módulo se puede encoger aunque su vecino ya esté en 900 mm: el vecino gana lo que le cabe hasta 900 y el resto queda como hueco entre los dos (que se cierra con el imán al acercarlos). Esto vale para la medida del frente del muro A del esquinero en L (330 = su máximo; solo se puede bajar, no subir).
- CORRECCIÓN: en un esquinero en L el máximo de 900 mm se aplica al frente de cada tramo, no al largo atrás. El largo del tramo del muro A puede llegar a 900 + fondo del brazo (1470); por eso el frente del muro A (la medida de abajo, p. ej. 330) se puede subir hasta 900 y el vecino cede lo mismo (`resizeSymmetric` suma el fondo del brazo al máximo si el módulo tiene `cornerArm`; igual en arrastre de bordes, manijas y flecha doble).
- REGLA FINAL del ancho máximo (reemplaza las notas anteriores sobre el tope de 900 mm): los módulos no pasan de 900 mm SOLO en la optimización (`MAX_MODULE_WIDTH` se usa al modular y al llenar islas). Al editar a mano (etiqueta de largo, bordes, manijas, flechas dobles, medidas del esquinero en L) NO hay tope de ancho, y los módulos no se separan: al encoger uno, su vecino que lo toca crece lo necesario (aunque pase de 900) para seguir pegado, y al crecer cede lo mismo. `resizeSymmetric` tiene `maxWidth = Infinity` por defecto.
- La tarjeta "Isla / Península" ya no está en Módulos especiales: está en la ventana Espacio (después de la dilatación y antes de los muros auxiliares). Funciona igual (tipo, largo y ancho, "Aceptar y crear", lista con cotas editables y × para quitar).
- Con una península, el zócalo del brazo de la cocina llega hasta ella: va desde la esquina hasta donde empieza el zócalo de la península (dy + 5 cm) y ahí lo toma el de la península; el tramo del brazo que queda más allá de la península no lleva zócalo (`armEnd` en `boxes.ts`).
- La huella de la isla o península (relleno, borde punteado, nota con la medida, × para eliminar y cotas desde el punto 0) solo se ve en planta; en isométrica, 3D y frontal se ocultan y quedan sus módulos y su zócalo.
- Los campos numéricos con mínimo y máximo de la ventana Espacio (largo del muro A, altura del techo, largo del brazo, zócalo, mesón, voladizo, salpicadero) usan `DeferredNumber`: se escribe con libertad y el valor se aplica (con sus límites) al salir del campo o con Enter. Antes el mínimo (p. ej. 500) se aplicaba en cada tecla y no dejaba escribir.
- En la ventana Espacio, la tarjeta "Isla / Península" va justo encima de la sección del mesón (orden: zócalo, isla/península, mesón, dilatación, muros auxiliares).
- Isla/península en Espacio: la × de cada una pide confirmación dentro de la app ("¿Eliminar? Sí / No"; los diálogos del navegador no se usan para borrar) y cada tarjeta trae los botones Isla | Península para cambiarla de tipo (la península solo en cocina en L; si no lo es, el botón sale desactivado y un aviso lo explica). Las tarjetas de alacena alta y torre de hornos borran igual, con "¿Borrar? Sí / No".
- La tarjeta "Isla / Península" de Espacio usa su propio icono (`IslandIcon`): una cocina en L vista desde arriba, con una península pegada al brazo y una isla suelta.

## Barra de la isla y península (2026-11-02)
- La tarjeta de isla/península pide también la "Barra" (mm): el voladizo del mesón por el frente (0 = sin barra), también editable en cada isla creada. El mesón de la isla o península es EXACTAMENTE la medida general (largo x ancho, p. ej. 1800 x 900); los módulos miden ancho - barra de fondo (900 - 300 = 600) y empiezan atrás; el zócalo retrocede la barra por el frente (queda a ras de los módulos; sin barra retrocede 5 cm) y 5 cm atrás y a los lados. El cambio de barra o de medida se refleja al volver a optimizar (los módulos se recalculan). En el editor del mesón de una isla el ancho es de solo lectura (se cambia en su tarjeta).
- Esto reemplaza lo anterior del mesón de las islas con voladizo en todos los lados.

## Alineación del generador de Fusion (2026-11-04)
Se revisó el documento "cocina prueba 2" de Fusion contra `generador_cocina_fusion_FINAL.py` y `bomService.ts`. Se alineó el generador:
- Luz de las puertas de la campana: 4 mm (regla validada; el script tenía 3).
- Amarres (MB y MA) sin canto (quedan ocultos), igual que la app.
- Base del MB y piso/techo del MA con el canto de sus laterales (canto de su propio color), como `structureEdge` en la app. El documento de Fusion tenía esas piezas sin canto: se siguió la regla de la app.
- "Test Frontal/Trasero" → "Testero Frontal/Trasero".
Pendiente: las posiciones del cajonero (35, 445, 605), la gola media (330) y el entrepaño (400) están fijas para un bajo de 800; no se adaptan si cambia el alto.

## Isla y península con estufa y poceta, cascada, salpicadero (2026-11-03/04)
- Formulario de isla/península (en Espacio, con cápsula para activarla): tipo, largo, ancho, barra, cotas X e Y desde el punto 0, y si lleva estufa y/o poceta con su distancia desde el punto 0 de la isla. Se crea con "Aplicar cambios". Dibujitos de cada medida (`MeasureSketch`).
- Estufa/poceta de la isla: `buildIslandRow` pone Mueble Estufa y Mueble Poceta en esa distancia (los huecos menores de 120 mm se pegan al vecino); el mesón lleva las aberturas. La cubeta de la poceta mide 20 cm (el mueble lleva un hueco arriba); en la isla la grifería va al frente apuntando al muro A.
- Botón "Modular isla / península" dentro del optimizador: modula solo la isla sin tocar la cocina.
- Mesón de la isla: salpicadero con las reglas de la cocina; cascada izq/der con "medida inferior" = chaflán por el frente.
- Columnas o muros atravesados (Espacio): muro, distancia desde la esquina, ancho y profundidad, a la altura del techo; la modulación los respeta, se cubre el espacio de enfrente con un módulo "cubre-columna" (fondo del módulo − profundidad de la columna), el mesón lleva una muesca y el salpicadero rodea la columna a 45°.
- Canto del mesón: frentero (a 45° con el mesón; alto sugerido 30) o reengruese (pieza pegada por debajo, 2×2 cm o 2×espesor), por lados (frente, izq., der.; la isla también posterior). Frentero a izq./der. resta un espesor al módulo del extremo (salvo que ya haya visto/dilatada); el visto/dilatada de ese lado pierde (alto del frentero − espesor del mesón) o el alto del reengruese.
- Medidas de los muros editables en planta, cota completa de la isla y etiquetas que se ocultan cuando algo las tapa en isométrica/3D (las ventanas de edición no se ocultan).

## Secciones (2026-11-04)
- `sections.ts`: Cocinas integrales, Closets, Walking closets, Puertas, Muebles de baño y Centros de TV. Selector en la cabecera; cada sección guarda su propio diseño (snapshot). Cambian formas de espacio, alto del módulo de abajo, espacio entre niveles, nombres (Cuerpo/Maletero...) y qué se ofrece (mesón, isla, accesorios). Las reglas propias de cada sección están pendientes de definir (arrancan con las de la cocina adaptadas).

## Convertir a módulos (2026-11-04/05)
- Botón "Convertir a módulos" debajo de "Optimizar modulación" (vuelve a cubos con el mismo botón). Cada cubo se cambia por un módulo con sus piezas (reglas del generador de Fusion): bajo = laterales, base, 2 amarres traseros de 80, gola (puente en L) de 65, entrepaño si ≥450 y sin techo ni espaldar; aéreo = laterales, piso, techo, espaldar de 6 retranqueado, 2 amarres de 60, entrepaño si ≥450; más puertas (18 mm, luz de 2). Sugerencia inicial: puertas verticales en todos.
- Clic derecho en un módulo: bajo → ¿puertas o cajones? (cajonero con 2 frentes de 360, gola media y 3 cajones); aéreo → ¿verticales u horizontales? (campana con su regla de luz de 4 mm). El cubo de un módulo convertido no se dibuja.
- Pendiente: el listado de corte aún no usa estas piezas; el esquinero en L y el cubre-columna aéreo no se convierten.

## Closets: paso 1, estructura (2026-11-05)
- Reglas completas en `REGLAS_CLOSET.md`. Tarjeta "Estructura del closet" en Espacio (secciones Closets y Walking closets): los lados (con muro o con costado) se deducen de los muros auxiliares, L o U; con zócalo se elige tipo T o base completa con zócalo al frente; sin zócalo, marco inferior acostado o sin marco (`ClosetConfig`, `closetInput`).
- `boxes.ts` arma sobre el muro A: costado propio (lado sin muro) o dilatada 15×15 + marco lateral 80×15 (lado con muro), marco horizontal (ancho − 30 − 15), tapa de riel de 110, base (zócalo T / base + zócalo / marco acostado) y tablero del maletero de 455 de fondo a min(1900, techo − 350). Ids `closet-N` (kind `panel`).
- Pendiente: interior (cajonero, entrepaños, tubos), puertas corredizas, alarma de láminas de 2400, listado de corte y estructura en los brazos de L/U. "Optimizar modulación" en closets avisa que el interior viene después.

## Closets: pasos 2 y 3, interior, puertas y formularios (2026-11-05)
- Formulario del closet en Espacio: zócalo/marco inferior (si/no), tapa de riel (activar + altura), cajonero (posición, cajones, ancho, altura de la cara superior sugerida 800), entrepaños (cantidad, reparto igual), puertas corredizas (cantidad, traslape 25, alto = libre − 20) y chip "Puertas" para ocultarlas.
- Cajonero: tapa por encima, cajones pegados a la tapa con 30 mm entre frentes y frentes ≤ 200, puente amarre de 70, dilatación de 45 junto al muro, opción de quitar el costado junto al lado del closet.
- Doble clic en una pieza del closet abre el formulario de su sección (zócalo, base, cajonero, entrepaños, maletero) en `KitchenViewer3D.tsx` (`ClosetSectionForm`, `closetSectionOf` en `boxes.ts`). Probado: entrepaños y cajonero.
- Pendiente: alarma de láminas de 2400 con división editable, listado de corte de piezas del closet, estructura en brazos L/U, batientes, zapateros.
- Closets (después): costado de los entrepaños con interruptor solo del lado del cajonero que da a un muro; formulario de la base pregunta "Lleva zócalo"; costado piso a techo con doble clic edita su profundidad y la base/zócalo la siguen (`costadoDepth`); MA y MB ocultos en closets. Principio del cajonero (2 laterales + 5 puentes) anotado en `REGLAS_CLOSET.md`, aún sin construir.
- Closets (doble clic): tapa de riel (lleva/no y altura) y muros (Recto / En L con lado del brazo / En U; cambia el mismo estado del Espacio). `closetSectionOf` ahora devuelve también 'costado' y 'taparriel'; la sección 'muro' se abre desde las mallas de muro.
- Closets (tanda 5-nov): techo a 5 mm (`CLOSET_TOP_MARGIN`); 3 puertas = centro adelante y lados atrás; puente amarre de 70 solo si el hueco bajo el cajón de abajo ≤ 70; cajonero con 5 puentes internos (2 arriba, 2 atrás, 1 inferior frontal); zócalo T: cajonero baja al piso, cajón de abajo a zócalo + marco + 30, T corrida a 5 mm del frente y puente vertical hasta el puente acostado; formulario del zócalo con "Marco inferior / base". Pendiente: cajonero flotado (puente inferior pasa a base), listado de corte, láminas de 2400, brazos L/U.
- Closets (cajonero, 5-nov tarde): frentes de cajón de parche (por defecto) o embebidos (ancho interno − 6 mm, lateral +15 mm, canto al ras del frente); solo con embebido: "Sin lateral" (correderas al costado: 13 mm del cajón y 3 mm del frente) y "Laterales hasta el maletero" (tapa entre laterales, entrepaños dentro); costado de entrepaños quitable con el cajonero a un extremo (muro o costado) y entrepaños/tapa al ras; puentes frontales retrocedidos 15 mm; cápsula "Lleva entrepaños"; botones de vista Entrepaños/Cajonero/Costado.
- Closets (dos cajoneros y más): `twoCajoneros` + `twoPlacement` ('centro' con dilatada central de 60 mm hasta el maletero y 4 puertas sugeridas / 'extremos' con 3); el segundo cajonero tiene sus medidas en `cajonero2` y piezas con sufijo " · 2" (`closetCajoneroIndex`); cada cajonero con su formulario y su flecha de fondo (`cajoneroDepth`, entrepaños y laterales −20 mm, cota con el cambio). Laterales al maletero también en parche (entrepaños 2 cm atrás); costados de entrepaños a la profundidad del lateral. Doble clic en puertas: alto y translúcidas (solo vista). `buildBoxes` arma cada cajonero con `buildCajonero`.
- Closets (torre de entrepaños): `torreOn/torrePos/torreWidth/torreToCeiling/torreShelves/torreDivisions/torreDepth`; laterales (fondo−20), divisiones y entrepaños (laterales −20), hasta el maletero o el techo (corta el maletero); solo con un cajonero, que se acomoda en el espacio restante; cápsula en el Espacio y formulario por doble clic (`closetSectionOf` → 'torre'). Pendiente: ubicación centro/derecha sin probar en pantalla.
- Closets (6-nov): cinta métrica corregida (etiquetas visibles en 3D con `occlude={false}`, esquinas tapadas y piezas ocultas fuera, sin selección al medir); cajonero con posición libre (`cajoneroX`) y centro del muro; torre pegada al muro y con lateral quitable junto al costado (`torreSinLateral`); segunda torre (`torre2On`/`torre2`); torre con dos cajoneros. Reglas al día en `REGLAS_CLOSET.md`.
- Closets (entrada y formularios): al entrar a Closets/Walking arranca en vista frontal con puertas translúcidas (por defecto) y la tarjeta "Muros del closet" (Recto/L/U, muros A/B/C y altura, plegable); los formularios flotantes y esa tarjeta se arrastran por su título (`useDragOffset` en App y en KitchenViewer3D).
- Sección "Closet fit" (7-nov): el cubo del área se arma por cuerpos (`ClosetFit` en `types.ts`: fondo, cuerpos inferiores y superiores, `lowerW/upperW` anchos, `lowerCells/upperCells` alturas de celdas; un alto negativo = hueco). `fitRows` y `fitCells` en `boxes.ts`. En vista frontal: clic selecciona un cuerpo (X deja el hueco, + divide en dos lado a lado, + de abajo divide en horizontal), flechas dobles moradas en cada contacto (se igualan al tocar otra del mismo eje; las uniones alineadas de las dos filas se mueven juntas), botón de unión por pareja arriba/abajo de igual ancho, notas de medidas editables y desplazables, pestaña "Dimensiones" para ocultarlas, tarjeta "Closet fit · cuerpos" ocultable. Los de abajo llegan hasta el más bajo de los de arriba que les quedan encima (sin sobreponer). Al pedir L o U en closets el brazo se sugiere de 600. "Closets" ahora se llama "Closet constructor".
- Closet constructor (mismo día): puertas abatibles de parche (bisagra izq/der, costado o marco propio, marcos que suben al techo y marco superior/inferior divididos), narices en entrepaños y maletero, láminas de 2400, torre de entrepaños con segunda torre y lateral quitable, dos cajoneros, cinta métrica corregida.
- Closets/Closet fit (8-nov): dilatación de 15×15 de piso a techo junto a cada muro, activa por defecto y con interruptor en la tarjeta de muros (`closet.dilatacion`, `fit.dilatacion`, `fitInsets` descuenta 15 mm por lado con muro del cubo y de los cuerpos). Vista frontal sin aristas de muros, sin piso/techo dibujados, sin piezas internas de cajones ni puentes, y los cuerpos del Closet fit se dibujan con una sola línea (cara frontal). Formularios flotantes se arrastran desde cualquier punto (salvo campos y botones) y el tocado pasa al frente.
- Closet fit (flechas y medidas): flecha doble = contacto entre dos cuerpos reales; flecha sencilla azul = cara que da a espacio libre (hueco), independiente de las demás, llega hasta 1 mm del límite; la línea naranja marca el límite cuando faltan menos de 20 mm y flecha y línea desaparecen al agotarse el espacio (menos de 3 mm). `commit` funde un hueco al pie de un cuerpo de arriba con el hueco de abajo. Notas de medidas pequeñas con candado de ancho y de alto (`fitLocks`): una medida bloqueada no cambia al editar otras, las flechas que la tocan muestran un candado y no se arrastran. Shift + clic en 2 o 3 cuerpos (`fitMulti`, naranja) pregunta "¿Igualar ancho/alto?" (`fitEqualizeMany`, múltiplos de 5 mm, el sobrante lo absorbe otro cuerpo sin candado). Con "Dimensiones" apagada las notas de los cuerpos que cambian aparecen 2 s al arrastrar una flecha.
- Walking closets (8-nov): arranca como el Closet fit (`isFitSection` incluye 'walking') en U por defecto, con cubos por cuerpos en los tres muros. `fit.cubes` activa o desactiva los cubos de A, B y C; los muros B y C usan `fit.armB` / `fit.armC` (fondo, cuerpos, zócalo) y empiezan delante del cubo del muro A. `buildFitCube` en `boxes.ts` arma cada cubo en un marco local (x a lo largo del muro, y fondo) y los brazos se giran al muro (ids `fitB-…` y `fitC-…`). Primera tanda: en B y C hay cuerpos, formulario por doble clic (marco puerta/surrón), convertir y copiar con alt + clic; faltan flechas de arrastre, notas con candado, igualar y botones de dividir/eliminar en esos muros. El zócalo del cubo (escalera: largueros + travesaños) sube los cuerpos de abajo (`fitBase`).
- Walking closet / Closet fit (8-nov, noche): opción "Unir zócalos" (`fit.unirZocalos`, activa por defecto): el zócalo de los brazos B y C se alarga hacia el muro A hasta tocar el zócalo transversal (`zExt` en `buildFitCube`). El zócalo del cubo va pegado al muro y su profundidad es menor que el fondo (mínimo 30 mm de diferencia). Chips A, B y C en la barra de vistas (`visibility.wallA/B/C`) ocultan o muestran cada muro con sus cubos. Los tipos ya compilan sin errores (0 en `tsc`).
- Muebles de baño (11-nov): ahora arranca como el Closet fit (`isFitSection` incluye 'bano'; sin mesón ni gabinete de cocina): 2 cuerpos de abajo, fondo 480, alto del mueble 600 (`fit.altoMueble`; el cubo mide espacio al piso + alto, `fitTop`) y flotado por defecto con 250 mm al piso (`fit.flotado`, que reutiliza `fitBase`; con flotado no hay zócalo). Opcionales: sanitario al lado del mueble (`fit.sanitario`: lado y espacio que se reserva, `fitInsets` acorta el cubo; piezas 'Sanitario taza' y 'Sanitario tanque') y espejo sobre el mueble (`fit.espejo`: alto, ancho y altura desde el piso; pieza 'Espejo bano' translúcida). Los muros siguen igual que en el Closet fit.
- Baño (11-nov, 2): el mueble tiene su propio ancho y posición desde el punto 0 (esquina izquierda del muro), independientes de la medida del muro (`fit.mueble {x0, ancho}`, `fitInsets(fit, wallA)`); el sanitario se coloca por su eje desde el 0 y su ancho (`fit.sanitario {x0, ancho}`). El cubo del baño es largo, hasta el techo, como en el Closet fit: el cuerpo de abajo es el mueble (`fit.altoMueble`, flotado desde `fit.flotado`) y encima queda un hueco libre que se puede rellenar con el + y dividir en vertical u horizontal con las mismas flechas y botones del Closet fit (cuerpos inferiores/superiores y alto superior en la tarjeta). La dilatación solo se dibuja si el mueble llega hasta el muro.
- Dilatada o visto (11-nov): en el Closet fit, el walking closet y el baño ya no hay dilatación automática junto al muro (`fitInsets` sin dilatación; el interruptor de la tarjeta de muros solo sigue en el closet constructor). Como en la cocina, se pide por módulo en su formulario (doble clic): lado izquierdo y lado derecho con Nada, Dilatada (15 x 70 al frente), Visto 15 o Visto 19 (cubre todo el fondo); restan ancho al módulo (`FitBodyCfg.ladoIzq/ladoDer`, `fitBodyParts`).
- Baño (11 y 12-nov, resumen final): el cubo es largo hasta el techo y el mueble es el cuerpo de abajo (flotado, 250 mm al piso por defecto); encima "Cuerpos sobre el mueble" (3 por defecto: franja de 200, uno de 700 y el resto), cada cubo con ancho y fondo propios (`fit.cellW`, `fit.cellD`; el fondo se cambia en el formulario del cubo) y sin cubo contenedor dibujado. Clic derecho convierte un cubo en espacio libre y viceversa. Muros auxiliares izquierdo y derecho (en vez de Recto/L/U): al pedirlos el mueble se pega a ese muro y no se crean cubos en B y C (`cubes` en falso por defecto). Sanitario y espejo son solo ambientación translúcida: la distancia del sanitario se mide desde el muro auxiliar hasta su lado que lo mira (1000 por defecto, editable). Sin dilatación automática: dilatada o visto por módulo en el formulario.
- Cotas y calculadora (12-nov): en la vista frontal del Closet fit / baño hay dos cotas verticales a la izquierda (del piso al borde de abajo del mueble = flotado o zócalo, y del piso al borde de arriba = alto total); se editan y modifican el flotado/zócalo o el alto del cuerpo de abajo. Sus campos y las notas de ancho y alto de los cubos usan `CalcInput`/`calcSimple` (suma y resta, p. ej. `800-30`). Los campos numéricos de toda la app seleccionan su valor al entrar (el cero ya no queda pegado). En `fitCells`, si cambia el espacio de abajo (flotado, zócalo, cuerpos de arriba) los cuerpos de abajo conservan su alto y el de arriba absorbe la diferencia.
- Cubos independientes y puertas (12-nov): dividir un cubo con el + solo lo divide a él (`fit.subs`, partes `id-sN` con su nota, flecha y formulario); eliminar una parte deja un espacio libre sin alargar a la vecina (`fit.gaps`). Campos numéricos sin flechitas, sin rueda y sin negativos. Puertas del surrón: simétricas por defecto (par: espejo; impar: la del centro con bisagra arriba), "Horizontal" con más de 2 puertas = abertura horizontal (líneas en V), pieza vertical solo donde empieza una puerta con bisagra y en el cierre del medio solo si se pide (`vertMedio`), y un clic en una puerta (con el módulo seleccionado) rota su abertura izquierda/derecha/arriba (`aberturas`, `doorOpening`).

## Flechas, cotas y movimiento (2026-11-12, tarde)
- Flechas 3D de estirar en el cubo seleccionado (arriba, lado y frente): se ocultan si la cara toca otro cubo o no hay espacio/está bloqueada; el cubo crece desde su borde de inicio (flecha del lado contrario); topan con la cara del cubo que toque el mouse o se pegan a menos de 40 mm; una casilla muestra la medida y queda 3 s. Mínimo de cualquier cubo o módulo: 15 mm (también en cocinas).
- Cruz verde para mover un cubo (horizontal y vertical): se desune de sus vecinos (`fit.cellX`, y el vertical reparte espacio libre entre arriba y abajo).
- En el módulo aislado (3 clics), un clic en una pieza muestra sus flechas: solo cambia esa pieza (`fit.pieceAdj`).
- Cotas: generales (ancho y alto totales), de espacios libres y de lados, todas movibles y con línea segmentada a su referencia. Negras con referencia; verdes si se arrastra un extremo y pierde la referencia (doble clic la restaura). Mismo tamaño en todos los productos.
- Controles Html de las caras en perspectiva miran siempre a la cámara (sin `transform`).

## Puertas (2026-11-12, noche)
- Formulario (`puertas.ts`, tarjeta "Puerta" con botón Aplicar): vano (alto, ancho, espesor del muro), hoja maciza o entamborada, marcos dilatados, cabezal, tapaluz (sí/no, ancho 40, espesor 15/6/3), cantidad, espesor de hoja (36) y travesaños.
- Reglas: marco = alto del vano x espesor; batiente = alto − 31 (sin cabezal = alto) x espesor − 40; cabezal = ancho − 60 (con dilatados) o − 40 (sin dilatados); hoja con 5 de luz por lado, alto − 35 con cabezal o − 20 sin; dilatadas 4 por puerta + 2 de repuesto; sin dilatados el marco queda a 5 mm del muro, siempre con cabezal y tapaluz; tapaluz unido a 45°; entamborada = 2 tapas de 6 (+10) y bastidor de 30 x 25.
- 3D: la puerta va dentro del vano (muro A con hueco, traslúcido), chapa a 900 del piso; chips Hoja, Marco y Tapaluz; un clic = flechas del vano (alto y ancho), doble clic = formulario. El despiece (`puertaDespiece`) existe pero aún no se muestra.

## Centro de entretenimiento y alistonados (2026-11-12, noche)
- La sección "Centros de TV" pasó a "Centro de entretenimiento" y funciona por cubos como el Closet fit (mover, estirar, convertir). Arranca con torres de 500 x 1450 (fondo 350), mueble bajo de 450 (fondo 450) y puente de 350 (fondo 300) sobre el espacio del televisor (1100).
- Televisor de ambientación (`fit.tv`): por pulgadas (16:9) o ancho/alto, y altura desde el piso; no va al listado de corte.
- Cubo "Alistonado" (`FitBodyCfg.kind = 'alistonado'`, `liston`): listones verticales (65 x 15, separación 35) repartidos parejos de borde a borde, con fondo de 6, de 15 o sin fondo (`listonBoxes`).
- Islas y penínsulas: "Espaldar alistonado" (`IslandItem.alistonado`) en la parte posterior de los módulos (el frente es el de las puertas), del piso al mesón.
- Planos de referencia: Kevin Serrano (tablero TV con estructura y cuchilla, torre con entrepaños, cajonero de 3) y Andrés (tablero de 4 mm con listones al lado). Pendiente: cubo "Tablero" del TV con su estructura y cuchilla, separación habitual de los listones.

## Cotas técnicas en todos los productos (2026-11-13)
- Estilo de dibujo técnico: líneas de extensión finas, marcas a 45°, medida sobre la línea (girada en las verticales), sin cajetín. Negras con referencia, verdes si se mueve un extremo.
- Frontal de los productos por cubos: solo verticales (alto general, espacios libres, mueble de abajo) y la general horizontal de arriba. Cocinas, closet constructor y puertas: ancho general, alto general y cadena de alturas de los cuerpos principales.
- Notas de cada cubo: primero el alto y después el ancho; texto discreto que muestra campos y candados al pasar el mouse, con línea guía en el cubo. Formulario del cubo con "Altura desde el piso". Cubos sin sombras.
- Hoja de ruta acordada: lista de piezas única → despiece → optimización de lámina → planos de ensamble → render → bosquejo a mano alzada; formularios más visuales en cada fase.

## Del diseño a los documentos (2026-11-13/14)
- **Lista de piezas única** (`piezas.ts`, `listaDePiezas`): sale de las mismas cajas de `buildBoxes`, así el 3D y el despiece nunca se contradicen. Material según el papel de la pieza (estructura, fachada, fondo, mesón), canto según la tabla de reglas, piezas iguales agrupadas. Orden del carpintero: calibre, color, canto; el mesón al final.
- **Listado de corte en Excel** con dos hojas: "LISTA DE PARTES" (ITEM, PARTE, C/D, LAR, AN, CAL, COLOR, CANTO) y "CORTECLOUD" (canto por borde L1, L2, a1, a2) (`archivoListadoDeCorte`).
- **Láminas** (`optimizador.ts`, `PanelLaminas.tsx`): cortes de guillotina por material (color + calibre), sierra de 4, refilado de 10, respeta la veta y muestra retazos. Se prueban varios órdenes y queda el que usa menos láminas.
- **Planos de ensamble** (`PlanosEnsamble.tsx`), **Render** (`RenderVista.tsx`, con foto por IA en `fotoIA.ts`) y **Bosquejo** (`Bosquejo.tsx`, `bocetoIA.ts`, `PlanoLimpio.tsx`): desde la foto de un boceto a mano alzada se lee el espacio, se muestra un resumen para aceptar o corregir, se pasa en limpio y se arma la cocina con los módulos dibujados.
- **Pantalla de Inicio** (`Inicio.tsx`) con el producto y el camino de trabajo; botón de Inicio en todas las secciones.
- Reglas del carpintero en Convertir a módulos: esquinero recto, torre de hornos, filler, costados cortos, corredera oculta y módulo abierto (detalle en la memoria del proyecto).

## Cuentas, proyectos y documentos en Supabase (2026-11-15)
- Cuentas con correo y contraseña (sin confirmar correo por ahora). Cliente en `nube.ts`; claves en `.env.local` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY`).
- Tablas con seguridad por dueño (RLS):
  - `proyectos`: un proyecto por cliente u obra;
  - `disenos`: los productos del proyecto, con nombre, ubicación, cantidad, el diseño completo y `aprobado_at`;
  - `documentos`: los archivos de cada producto, guardados en el almacenamiento privado `documentos`.
- **Proyectos** (`Proyectos.tsx`): crear cliente, agregar un producto (desde cero, desde un boceto o con el diseño abierto; ver "Proyectos que guardan todo" al final) con dónde va y cantidad, abrir, reemplazar, quitar y borrar el proyecto con sus archivos. Las confirmaciones van dentro de la página: los diálogos del navegador no funcionan en el panel de la app.
- **Aprobar diseño** (botón en Diseño, junto a Convertir a módulos) es la orden para crear los documentos: guarda el diseño y sube listado de corte (Excel), láminas y planos. Sin producto abierto pide el proyecto (`DialogoAprobar`). Cambiar el diseño le quita la aprobación.
- Los documentos se ven dentro de la app (`VisorDocumento.tsx`). El render y la foto por IA se guardan desde la pestaña Render.
- **IA por el servidor:** la clave de Gemini no está en la app; la usa la función `gemini` de Supabase (secreto `GEMINI_API_KEY`).

## Colores, campana de isla y la isla (2026-11-15/17)
- **Colores y sistema** (`colores.ts`, en Espacio):
  - catálogo Duratex más el Blanco, con un desplegable que filtra por las iniciales;
  - dos columnas, "Mueble aéreo" y "Muebles base"; los demás muebles usan lo de los base;
  - por cada tablero (estructura, fachada, espaldares y fondos): color, calibre (estructura y fachada 15/18; fondo 2,5/4/5,5), RH y canto rígido;
  - además: canto del frente en el color de la fachada y gola de melamina o de aluminio (el aluminio va a herrajes por metro).
  - El valor que se sugiere va precargado y nunca se escribe la palabra "sugerido".
- **Campana de isla**: se activa en la isla cuando lleva estufa; va centrada sobre el mueble de la estufa, a 750 mm del mesón, con chimenea al techo.
- **Isla:**
  - las puertas miran hacia la cocina (muro A, `facing: '-Y'`) y la barra y el espaldar alistonado quedan atrás;
  - botones **Isla** y **Muros** en la barra de vistas;
  - **doble clic en la isla** abre su formulario propio con medidas, cotas, barra, alistonado, electrodomésticos y el mesón de la isla (salpicadero, cascada, canto);
  - al volver a modular la isla, el módulo del extremo resta el espesor de la cascada o del frentero.
- Vista isométrica: las líneas de los frentes llevan un ajuste de profundidad (`polygonOffset`) más fuerte que el frente, para que se vean las luces entre puertas y las líneas de abertura aunque la cámara mire en ángulo.

## Biblioteca de diseños aprobados (2026-11-17)
- Tabla `biblioteca` en Supabase: diseños aprobados guardados para usarlos en otros proyectos sin rehacer el proceso.
- Al aprobar se ofrece "Guardar en la biblioteca" con el nombre editable. No se guarda dos veces el mismo diseño: se compara su contenido con `huellaDiseno`, que ordena las claves.
- La biblioteca está en Proyectos, debajo de los proyectos (`Biblioteca.tsx`): filtro por producto, búsqueda, y los botones **Usar en un proyecto** (abre el diseño y pide el proyecto para aprobarlo ahí con sus documentos), **Abrir** (para ajustarlo antes), Editar y Quitar.

## Costeo y cotización (2026-11-18)
- Pestaña **Precios** con tres partes: Costeo, Mis costos y Cotización. Reglas y fórmulas en [COSTEO_Y_COTIZACION.md](COSTEO_Y_COTIZACION.md).

## Inicio con avance y Configuración de módulos por pasos (2026-11-23)
- **Inicio** (`Inicio.tsx`): tarjeta "Continuar donde quedé" con la siguiente fase pendiente del producto abierto, y cada fase del camino marcada como Listo o Siguiente (bosquejo listo si hay boceto, módulos o piezas; diseño listo con piezas y diseño aprobado; listado, láminas y planos al aprobar). El render no se puede saber desde Inicio.
- **Configuración de módulos** (cocinas) es más ancha, con un esquema en perspectiva a la izquierda (`EsquemaModulos.tsx`) que marca la zona que se está tocando. Lo que se responde queda en `Acabados` (`colores.ts`) y se guarda con el diseño:
  - **Aéreos:** puerta con pestaña inferior o al ras (`aereoAbre`); al ras la puerta no cuelga los 10 mm de pestaña (`boxes.ts`).
  - **Gola de los bajos:** melamina o aluminio. Con melamina se puede pedir **gola corrida** (`golaCorrida`): puente en L de 65 + 15 = 80 mm continuo entre bajos pegados y costados internos 80 mm más cortos. Si supera la lámina (`laminaLargo`: 2400 o 2800) se corta en el costado de un módulo y sigue otro puente; ahí los dos costados vecinos quedan a altura completa. Reemplaza al ajuste de Ajustes "Costados internos más cortos" (ahora es el mismo dato). Revisado con los planos de producción de Helin: el puente corrido va **1L** (no 2L) y, en cocinas en L o U, **en el rincón llega hasta la cara exterior** (un espesor de 15 más largo, o sea largo del tramo − 15) para que se encuentren las dos L de los dos muros y tapen el hueco; el tramo incluye los módulos, la puerta del esquinero y la dilatada. En el extremo que no es rincón el puente termina en la cara interior del costado (largo − 30).
  - **Correderas de cajón:** full extensión o riel oculto (el mismo estado `corredera` de Ajustes, con descontar 10 mm y fondo de 15).
  - **Herrajería (casillas):** platillero, condimentero, basurera, cubiertero (desde 2026-11-29), esquina mágica y zócalo en aluminio (perfil por metro y 4 patas plásticas por mueble base). Desde 2026-11-29 las casillas también acomodan la modulación (ver "Herrajes que acomodan la modulación").
- **Vista lateral** (`VistaLateral.tsx`): corte con zócalo, base, mesón, hueco al aéreo, aéreo y margen al techo. Editables: alto del mueble base, hueco al aéreo y alto del aéreo (el aéreo cuelga del techo: editar uno mueve el otro). Se guardan con el diseño (`alturaBase`, `huecoAereo`) y los módulos toman las alturas nuevas.
- **Diseño en puente** (solo cocinas rectas): doble módulo superior. Cada aéreo del muro A lleva encima un módulo de 450 mm de alto y 450 mm de fondo (editables); el aéreo se acorta lo mismo y la altura total no cambia. Los módulos de arriba se generan solos (`esPuente`, `puenteDe`) y se quitan al apagarlo. La campana y el módulo sobre la nevera quedan como están.
- **Listado y costeo:** las respuestas anteriores llegan al listado de herrajes (perfil de zócalo, patas, platillero, etc.) y a Precios con claves nuevas en Mis costos (corredera oculta, perfil de zócalo, pata, platillero, condimentero, basurera, esquina mágica; en $0 hasta que se pongan). Ver [COSTEO_Y_COTIZACION.md](COSTEO_Y_COTIZACION.md).
- **Veta de madera** (`veta.ts`, `tieneVeta` en `colores.ts`): los colores de madera del catálogo (tendencias, rústicas y Nuez, Capuccino, Vienés, Mitte, Söder) se ven con veta en el modelo 3D (fachadas y paneles) y en el esquema de Configuración de módulos. La veta se dibuja en un canvas, no son fotos. El esquema usa los colores propios del aéreo (estructura y fachada) y no los de los bajos.
- **Colores por módulo en Configuración de módulos:** el bloque de colores va justo antes del mesón y, además de aéreos y bases, pregunta por el **módulo en puente** (`PU`), la **alacena alta** (`AL`) y la **torre de hornos** (`TH`) cuando están activos; arrancan iguales al aéreo o a los bajos. Llegan al 3D, al esquema y al listado (`nivelDe` en `colores.ts`).
- **Botón de sesión** arriba a la derecha: "Entrar" (azul) o el usuario (verde); lleva a Proyectos, donde están el formulario de entrar y crear cuenta.
- **Torre de hornos (planos de Helin):** se agregó el `Puente L TH` de 570 × 65, 1L, al frente sobre el cajón. El cajón se queda de 500 de fondo (lateral 500, fondo 480) y el alto de la torre sigue el techo del espacio, aunque los planos traen torres de 2110 y 2260 con cajón de 450.
- **Normas del boceto** (`GuiaBoceto.tsx`, arriba en Bosquejo): ejemplo dibujado con 10 normas numeradas (medida total del muro, altura piso a techo, muros/techo/piso sombreados, ancho de cada módulo, alturas, espacio de la nevera, puntos de adecuación con su distancia, vista superior si es en L o U, qué lleva cada módulo, fondo). Se abre solo si aún no hay foto.
- **Resumen del boceto como lista de chequeo** (`checklist` en `Bosquejo.tsx`): en vez de frases largas, cada dato sale con ✓ leído, ✕ falta, ! revisar o – opcional, con "X de N datos leídos". La IA ahora también lee **agua** y **electricidad** (`bocetoIA.ts`), que por ahora solo se muestran en la lista, no crean los puntos en el diseño. Lo que se lee dentro de los muebles queda en un desplegable.
- **Guía del boceto, ajuste (2026-11-23):** la guía va al final de Bosquejo, contraída, y se abre con su pestaña o con el enlace "¿Cómo dibujar el boceto?" bajo el botón de la foto. Agrega un segundo ejemplo: cocina con isla en vista superior, con todas las distancias medidas desde el punto 0 (la esquina interior de los muros A y B): poceta, estufa, isla y largo de cada muro.
- **Guía del boceto por producto:** la pestaña tiene Cocina, Closet, Centro de TV y Baño (arranca en el producto abierto), cada una con su ejemplo dibujado y sus normas numeradas. La lista de chequeo también cambia por producto: closet (ancho de cada cuerpo, qué lleva cada cuerpo), centro de TV (anchos, qué lleva, electricidad y datos) y baño (agua, desagüe, qué lleva); la IA lee agua y desagüe en baños y electricidad en el centro de TV.
- **Configuración de Espacio** (2026-11-24): la mini vista en vivo (`MiniEspacio`) pasó a un costado, fija mientras se baja, igual que en Configuración de módulos; la ventana es más ancha en cocinas y muebles con vista previa. En Closet fit, Walking, Baño, TV y Puertas queda angosta como antes si no tienen la vista previa.
- **Corte en la vista frontal** (`CorteFrontal` en `KitchenViewer3D.tsx`, 2026-11-24), como un plano técnico: una línea de corte **A** naranja, de piso a techo, con su letra y su marca arriba y abajo, que se arrastra por el muro A (asa ⇄ o escribiendo la distancia en "Corte A a"); las **cotas de ancho en cadena** sobre cada fila de módulos (aéreos y bajos) con sus líneas de extensión; y a un lado la **SECCIÓN A-A**, un panel que se puede mover con el perfil de los módulos que cruza el corte: sus fondos arriba de cada uno y, a la derecha, la cadena de alturas (zócalo, módulo, espacio, aéreo, espacio al techo). Alturas, fondos, espacios y anchos se escriben y cambian el módulo; el aéreo cuelga del techo (cambiar su alto o el espacio mueve su borde de abajo). Se oculta con la × y se reabre con "+ Corte". Las cotas de alturas del lado izquierdo se quitaron: solo quedan el 0 y el alto del muro.
- **Corte A, ajuste (2026-11-24):** se quitó la nota flotante sobre la vista; la distancia del corte se escribe en la sección ("corte a [ ] mm del punto 0") y la línea se mueve con un asa ⇄ pequeña arriba. Se muestra u oculta con el botón **Corte** junto a las vistas (solo en Frontal). Funciona en todos los productos: cocinas mide cada módulo (con los anchos en cadena); closet fit, walking, baño y TV miden cada cuerpo (alto y fondo editables); closet y puertas muestran el conjunto. La sección va a la derecha en cocinas y a la izquierda en los demás, y se puede mover.
- **Corte A: piezas y aviso (2026-11-24):** la sección dibuja las piezas reales que atraviesa el corte (bases, tapas, puentes, entrepaños, puertas, mesón y zócalo) en sólido, como un plano, una vez convertido a módulos. Al editar un alto, o el espacio entre módulos, de un módulo que tiene hermanos del mismo nivel, la sección pregunta "¿Cambiar el alto a X mm en todos los módulos superiores (o bajos)?" con Sí, a todos / Solo este / Cancelar. El módulo de la nevera y el de la estufa no entran en "todos". La campana sí sigue el cambio (corrección 2026-11-29): ver "Alto de los aéreos y campana alineada".
- **Sección A-A, orden (2026-11-24):** cada cota de fondo va debajo del módulo si ahí hay espacio libre y, si no, encima (así el puente y el aéreo apilados no se pisan); los números de la cadena de alturas se separan y se omiten los tramos de menos de 35 mm (como los 20 mm al techo); el panel es más alto y el título no toca el dibujo.
- **Corte A, cotas de ancho en cadena (2026-11-24):** se quitaron; eran redundantes con el ancho que cada módulo ya muestra debajo y que también se edita. Del corte quedan la línea A y la sección.
- **Unir cubos (2026-11-24):** con Shift + clic en dos cubos contiguos del mismo muro y del mismo nivel (bajos con bajos o aéreos con aéreos) aparece "Unir X y Y en un solo cubo de N mm"; el de la izquierda crece y el otro desaparece. No se unen si ya tienen puertas y frentes (hay que "Volver a cubos"), si juntos pasan de 900 mm, si no son contiguos o si uno es de la poceta, la estufa, la nevera o la campana. Los esquineros en L siguen igual (un cubo del muro A y uno del brazo B o C). En Closet fit, Shift + clic sigue siendo para igualar cuerpos.
- **Mis módulos** (`ModulosEspeciales.tsx`, 2026-11-24): la pestaña que era "Módulos" (un catálogo de módulos estándar con "+") es ahora la biblioteca de módulos especiales del carpintero. Se crea un módulo (nombre, nivel bajo/aéreo/alto, ancho, alto, fondo y frente: puertas, cajones o abierto, con platero en aéreos), se guarda y se agrega a cualquier diseño con "Agregar al diseño" (al final de su nivel en el muro activo, con su frente ya armado y su alto fijo). También se puede cargar uno del diseño abierto, ajustarlo y guardarlo. Por ahora se guarda en el navegador de cada equipo (`localStorage`, clave `modully-modulos-especiales`); pasarlo a Supabase para compartirlo entre equipos queda pendiente. Los cajones se arman con la regla del taller (no se elige su cantidad).
- **Boceto: normas del taller al pasar en limpio (2026-11-25):** Gemini solo lee la foto; el paso a limpio lo hace `crearDesdeBosquejo` (App.tsx). Se corrigió que (1) la estufa y su campana tomaban el ancho completo del módulo dibujado: ahora son de 600 mm, y el resto del módulo lo completa la modulación; y (2) los brazos B y C se modulaban siempre con la estrategia de 900: ahora usan el ancho de módulo que más se repite en lo dibujado en el muro A (`anchoComun`, `estrategiaPorAncho` en `Bosquejo.tsx`), para que no queden módulos de otra medida que en A. Nuevo **revisor de normas** (`normasDelTaller`): antes de Aceptar muestra, en un recuadro, lo que la app va a corregir o completar (estufa de 600, poceta mínimo 600, módulos entre 300 y 900, aéreos alineados con los bajos, brazos como el muro A). Pendiente: más normas del taller, y una segunda lectura de Gemini que compare con la foto y avise dudas.
- **Boceto: lectura más segura y lista editable (2026-11-25):** 
  - **Varias imágenes** (hasta 6): el boceto más fotos del sitio, medidas escritas o listas; todas viajan juntas a Gemini.
  - **Pistas antes de leer:** qué dibujaste (frente, vista superior o las dos), unidades (cm, mm, m) y notas libres. La lectura ya no es automática: se pulsa "Leer el boceto" y se puede "Leer otra vez con estas pistas".
  - **Lectura en dos pasos** (`bocetoIA.ts`): primero Gemini transcribe lo que hay (números con su posición y lo que parecen medir), luego interpreta con las reglas, incluidas las de **vista superior** (cota larga = muro A, cota vertical = muro B y no la altura, puntos medidos desde el 0). Muestra con qué modelo se leyó.
  - **Validador en código** (`corregirLectura`): puntos de menos de 400 en un muro de más de 1500 se toman como centímetros; en una planta la cota vertical menor de 2100 pasa a ser el muro B (cocina en L) y la altura queda vacía; fondo menor de 150 se toma como cm; avisa si agua y desagüe salen iguales. Todo se anota en "Revisa esto".
  - **Limpieza de la foto** opcional (escala de grises, contraste y quita cuadrícula y marcas de agua claras).
  - **Lista de chequeo editable:** cada dato tiene "Editar" y se corrige ahí mismo (medidas, forma y brazo, muros a los lados, nevera, agua, desagüe, gas, tomas, anchos); lo editado queda marcado "editado" con ✓. "Editar módulos uno por uno" abre el panel de módulos. Se puede cambiar el producto detectado con los botones de la esquina.
  - Pendiente: guardar las correcciones como ejemplos para que Gemini aprenda del estilo del carpintero, y que lo leído de agua y electricidad cree los puntos en el diseño.
- **Modulación sin sobrantes chicos (2026-11-25):** en `runAutoModulation` (`solveGap`), si un tramo de 300 mm o más termina con un sobrante menor de 300 mm (por ejemplo 2.540 = 600 + 600 + 600 + 140), ya no se crea un módulo de 140: se reparte todo el tramo en módulos iguales entre 300 y 900 mm, de 5 en 5, cerca del ancho de la estrategia (2.540 → 635 × 4; 1.000 → 500 × 2). Vale para "Optimizar modulación" y para el paso a limpio del boceto. Con el gas bien leído (1.300 mm) la estufa de 600 queda centrada en él.
- **Pendiente visto en la prueba:** en los brazos B o C de una L los aéreos no siempre quedan alineados con los bajos (empiezan en otro origen); no se tocó.
- **Esquinero en la modulación (2026-11-25):** en una L o U, el módulo bajo del muro A que llega al rincón se arma primero (`solveGap` en `runAutoModulation`): mínimo 880 mm, porque el brazo tapa los primeros 570 mm de su frente y necesita al menos 300 mm de puerta útil; mide hasta 900 mm, o todo el tramo si es de hasta 1.200 mm (el tope de 900 no lo parte). El resto del tramo se reparte aparte en módulos iguales. Esto corrige el caso de 500 + 500 en el rincón, que dejaba el frente tapado. Los aéreos siguen los bordes de los bajos (y se parten si pasan de 900). Si el boceto trae los anchos de los módulos, se respetan tal cual.
- **Boceto en limpio, vistas (2026-11-25):** `PlanoLimpio.tsx`. El muro B se dibuja invertido (el muro A queda a la derecha, como se ve parado en la cocina); su largo útil se rotula sin el espesor. El sombreado amarillo marca el rincón: en B y C los primeros 570 (bajos) y 330 (aéreos) que ocupa el muro A, y en A lo que tapa el brazo; el mesón del brazo sigue por el rincón. Se dibuja la poceta con su grifería y la estufa sobre el mesón. Doble clic en un módulo: bajos a cajones y aéreos a puertas horizontales (otro doble clic los devuelve); el mueble de la campana alterna entre puertas verticales y horizontales (2026-11-29). El botón "Volver a mi boceto y notas" regresa a las fotos y notas sin perderlas.
- **Esquineros (2026-11-25):** en `runAutoModulation` (`arreglarRincon`), también con el boceto (cuyos anchos se respetan, con holgura de dilatada de hasta 60 mm en el borde), el módulo del rincón de una L o U mide mínimo 880 mm abajo (570 + 310 de puerta útil) y 680 mm arriba (330 + 350), uniéndose con el vecino o partiéndose; los aéreos se alinean con el corte de los bajos si éste mide 680 o más. En `boxes.ts` el aéreo del rincón lleva "Puerta falsa" (frente fijo) en los 330 mm que tapa el brazo y puertas en lo libre. Ningún módulo puede pasar del largo del muro (se acorta; si queda de menos de 120 se quita). Los brazos B y C reciben puertas y cajones como el muro A (según predominen en A; estufa con cajones, poceta con puertas).
- **Poceta y estufa en los brazos (2026-11-25):** la distancia en B o C se cuenta desde donde empiezan los módulos (después de los 570 del rincón). Con el desagüe en el muro A, la poceta se centra exactamente en el desagüe, sin entrar bajo el brazo. Pendiente aceptado: puede quedar un bajo de menos de 300 mm entre el rincón y la poceta.
- **Colores y cantos (2026-11-25):** `MatVeta` (KitchenViewer3D) vuelve a crear el material al pasar de liso a veta (antes las puertas quedaban blancas al cambiar el color). Con estructura blanca y fachada de color: el costado expuesto (sin muro, sin vecino ni equipo y sin visto) va del color de la fachada; el visto, la dilatada y los puentes en L (gola superior, gola media, puente L) van del color de la fachada; el visto mide fondo + espesor de la puerta + 2 mm (4LR); si un costado lleva visto, el lateral sigue blanco. El canto del frente de laterales, bases y tapas se dibuja en el color de la fachada (el listado y los costos ya lo traían: 1L color de la fachada y 2A blanco).
- **Boceto: evidencias y colores (2026-11-25):** al aceptar se guardan como evidencias del proyecto todas las fotos y un archivo de notas (tipo "notas"). Los colores nombrados en las imágenes o en las "notas para la lectura" (estructura, fachada, fachada de aéreos; `coloresDeNotas` y el esquema de Gemini) se buscan en el catálogo (acepta "blanca" por Blanco) y se aplican a Acabados al aceptar; los que no están en el catálogo se marcan para revisar. En vistas superiores, `sumarNevera` suma el espacio de la nevera al muro A cuando está acotado aparte.

## Render con IA, proyectos y herrajes (2026-11-26 a 2026-11-29)

### Render con IA (`RenderVista.tsx`, `fotoIA.ts`)
- **Elementos obligatorios:** al generar la foto se le dice a Gemini qué lleva el diseño (poceta con su grifería de cuello de ganso, estufa, campana, nevera) y que ninguno puede faltar ni cambiar de lugar (`instruccionElementos`).
- **Imágenes de referencia** (hasta 6, `MAX_REFERENCIAS`): el cliente sube fotos de su nevera, horno, estufa, campana, poceta y grifería, una ventana u otro elemento, cada una con su tipo y una nota. Se reducen a 1024 px y viajan después de la imagen 3D y de la foto del espacio (`TIPOS_REFERENCIA`, `instruccionReferencias`). Sirven solo para el aspecto de ese elemento.
- **Abrir puertas** (botón junto a "Acabado realista"): usa las mismas aperturas del visor 3D (`aperturasDeFrentes`, `resolverContactos`, `Aperturable`, exportados de `KitchenViewer3D.tsx`). Solo se abren los módulos ya convertidos a módulos. La foto sale con las puertas y los cajones abiertos y a la IA se le pide conservarlos (`instruccionAbiertas`).
- **Escala y cotas** (`instruccionMedidas`): se le envían las medidas del modelado (forma, muros A/B/C, alto, mesón, anchos de bajos y aéreos, electrodomésticos con su distancia a la esquina) y se le pide cruzarlas con las cotas escritas en la foto del espacio, sin dibujar números en el resultado.
- **Guardado:** con un producto del proyecto abierto, la foto con IA, la foto del espacio y las referencias se suben solas (tipos de documento `foto_ia`, `espacio`, `referencia`); sin producto, la pantalla avisa que no se guardará sola.

### Proyectos que guardan todo (`nube.ts`, `Proyectos.tsx`, `App.tsx`)
- **Borrador local:** el diseño en curso y la pantalla activa se guardan en el navegador (`modully-borrador-v1`) y se recuperan al refrescar. Inicio, Proyectos y Boceto no se restauran como pantalla.
- **Boceto local:** foto(s), lectura, notas y correcciones se guardan en el navegador (`modully-bosquejo-v1`, `modully-bosquejo-hay`) y siguen en su lugar al cambiar de paso o refrescar; solo se borran al empezar un boceto o un diseño nuevo (`borrarBosquejoGuardado`). Sin espacio para las fotos, se guarda al menos la lectura.
- **Guardar en un proyecto:** un diseño suelto muestra el botón "Guardar en un proyecto" (el mismo diálogo de aprobar, en modo solo guardar): crea el producto con el boceto y sus notas, sin aprobar.
- **Autoguardado:** con un producto activo, 3 s después del último cambio se guardan sus datos (`autoguardarDiseno`: no toca la aprobación ni los documentos). El indicador de arriba dice Guardando… / Proyecto guardado / Sin guardar.
- **Producto nuevo en blanco:** "Agregar" ya no copia el diseño abierto. Ofrece **Diseñar desde cero** y **Desde un boceto**; "Usar el diseño abierto" queda como opción aparte (solo si hay uno con módulos). Al abrir un producto de cocina sin módulos se pregunta cómo empezar (de cero, desde un boceto o abrir como está). El boceto de un producto nuevo guarda su foto y notas en ese producto (`productoPendiente`).
- **Nada se hereda:** "Crear desde cero" y un boceto nuevo parten de los valores normales del producto (`limpiarDisenoAnterior`): sin módulos, equipos, colores, herrajes, ajustes de piezas, divisiones, historial ni aprobación del diseño anterior.
- Tipos de documento: listado, laminas, planos, render, foto_ia, espacio, referencia, boceto, notas, cotizacion. La columna `tipo` no tiene restricción en Supabase.

### Optimizar y modulación
- **Optimizar rehace el diseño desde cero:** prueba la estrategia pedida y, si deja choques, las otras dos; se queda con la que no choca. Si ninguna se libra, avisa cuáles se cruzan. También olvida los ajustes a mano de piezas y las divisiones.
- **Módulos siempre unidos:** un hueco de menos de 150 mm entre dos módulos del mismo nivel lo absorbe un vecino (normal, luego el mueble de la poceta, que llega a 900, luego el de la estufa; los fijos no se tocan). Los bajos se cierran antes de armar los aéreos para conservar la alineación. Con boceto, los tramos de menos de 120 mm entre un corte y un equipo se suman al módulo vecino.
- **Regla estufa–poceta:** mínimo **300 mm libres** entre los dos equipos (`MIN_ESTUFA_POCETA`). En el Boceto bloquea el paso al 3D con aviso (con el gas y el desagüe, o con los módulos dibujados); "Optimizar" se detiene con mensaje. Reemplaza la regla anterior de 600 mm entre gas y desagüe.
- **Mueble de la poceta flexible:** mide de 600 a 900 mm, de 5 en 5 (campo "Mueble (600 a 900)" de la poceta en Electrodomésticos, `space`); la poceta queda centrada y su aéreo toma el mismo ancho. Se aplica al optimizar. No es siempre 600.
- **Aéreo sobre la poceta:** el espacio de la poceta sigue siendo obstáculo de los aéreos (el "Mueble Superior Poceta" ya se crea aparte); marcar el platillero no debe duplicarlo.

### Herrajes que acomodan la modulación (2026-11-29)
- Tarjeta **"Herrajes de la cocina"** en el Boceto (condimentero con lado Automático/Izquierda/Derecha, basurera, platillero, cubiertero) que pasa a Configuración de módulos (`Acabados.herrajes`, `condLado`). Vienen sin marcar.
- Sin boceto (modulación automática, muro A):
  - **condimentero:** módulo de 150 mm pegado a la estufa; si la estufa toca un muro, por el lado libre; si no, del lado contrario a la poceta;
  - **basurera:** módulo de 450 mm junto a la poceta (el vecino se ajusta o se parte);
  - **cubiertero:** un bajo de 450 a 900 con cajones, lo más cerca de la estufa;
  - **platillero:** el aéreo sobre la poceta; su medida (50, 60, 70, 80 o 90) no pasa del ancho del módulo − 40 mm; con menos de 540 mm no cabe.
- **Con boceto se respetan los módulos dibujados** (regla del carpintero): los herrajes se asignan al módulo que ya trae el boceto (condimentero = el angosto de hasta 400 mm pegado a la estufa; basurera = el junto a la poceta más cercano a 450 ±100; cubiertero = el de cajones dibujados más cercano a la estufa) y si no hay uno que sirva la app avisa.
- Cada módulo con herraje lleva `herraje` (y `platilleroCm`) en `types.ts`; el listado de herrajes incluye el Cubiertero (sin precio en Mis costos todavía).

### Lectura del boceto (`bocetoIA.ts`)
- No se asumen equipos que el boceto no trae: la nevera solo si está escrita, dibujada o hay un tramo claramente vacío abajo; la poceta solo si se ve la cubeta, el grifo o la tubería, o está escrita.
- Las filas de módulos (`filaBaja`, `filaAlta`) se llenan siempre, aunque haya cotas; un cajonero (rectángulos horizontales apilados) es frente = cajones.
- En una foto (o dibujo en perspectiva) de un rincón, el muro del fondo es A y el brazo es el otro muro que sale del rincón hacia quien mira.
- La planta con A, B y C (`MiniEspacio`) se muestra al editar una L o U en el Boceto. El panel de la nevera suelto se quitó (sus medidas se editan en la lista).

### Electrodomésticos y campos numéricos
- **Distancia = cota de la planta:** el campo "Distancia al centro desde el 0 (mm)" es la misma cota de la vista en planta (del 0 de la esquina al centro del equipo; en B y C incluye los 570 de la esquina). Se aplica al terminar de escribir (Enter o salir del campo) y acepta operaciones (`2500+100`, `3000-250`, `600*2`, `(1200+300)/2`) con `evaluarOperacion` (sin `eval`); guarda la posición exacta, sin redondear.

### Esquinero en L y puerta falsa
- Al unir un esquinero en L sale un formulario de frentes: **Abierto** o **Puertas unidas con bisagra** (una hoja sobre el muro A y otra sobre el brazo, `frontsLayout: 'corner-l'`); con el lado corto de menos de 100 mm viene marcado "Abierto". El botón **Frentes** de la barra del esquinero lo reabre. "A módulos" conserva esos frentes. Falta el despiece de las piezas del esquinero en L (base en L, laterales, puentes).
- Con módulos convertidos, el primer bajo del brazo (B o C) pegado al esquinero recto de A se acorta **20 mm** por el lado de la esquina para dejarle espacio a la puerta falsa (`HOLGURA_PUERTA_FALSA`, `boxes.ts`).

### Alto de los aéreos y campana alineada (sección A-A)
- Cambiar el alto de un aéreo desde la sección se hace **por arriba**: el borde de abajo no se mueve, así el salpicadero conserva su medida (no puede crecer más de lo que hay hasta el techo).
- El mueble de la campana queda siempre **alineado arriba** con los demás aéreos del muro A y 85 mm más corto abajo (`HOOD_CUT`): con "Sí, a todos" sigue el cambio, al editar su alto cambia por abajo, y una alineación automática corrige cualquier diferencia (no aplica con diseño en puente).

### Interfaz
- Los formularios de módulo (largo, ancho, alto, frente, visto y dilatada, y el de clic derecho) van **por encima** de las notas, botones y cotas de la escena (regla CSS con `:has` en `KitchenViewer3D.tsx`, porque el contenedor de `Html` no admite z-index).
- Servidor local: `npm run dev` (puerto 3000). `.env.local` lleva `VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY` y `GEMINI_API_KEY`.

### Cajoneros: tres tipos (2026-11-29)
- Al elegir **Cajones** en el formulario de un bajo (doble clic o clic derecho) se pregunta el tipo de cajonero (`cajonTipo` en `types.ts`, `ElegirCajonero` y `MenuFrentes` en `KitchenViewer3D.tsx`). Cada módulo con cajones lleva su tipo; si no hay uno, es el estándar.
  1. **Alto, pando y cubiertero** (`estandar`, el de antes): dos frentes con la gola media entre ellos; abajo el cajón alto (180), arriba el pando (100) y el cubiertero oculto (70, con su frente interior).
  2. **Dos cajones altos** (`dos-altos`): uno abajo y otro arriba (180 cada uno), con los frentes al ras de las puertas vecinas y los 30 mm de la gola media entre ellos.
  3. **Dos pandos y un alto** (`pandos-alto`): un cajón alto abajo y dos pandos (100) sobre la gola media; los frentes de los pandos llevan **2 mm de luz** entre sí (`LUZ_PANDOS`, `boxes.ts`).
- Los frentes miden lo mismo que las puertas vecinas (alto − 30 con mesón sin nariz) y se parten con `FRONT_DRAWER_GAP` (30) donde va la gola media; la gola superior queda arriba. Los cajones abren con su frente (`aperturasDeFrentes`).
- **Biblioteca de módulos → Muebles inferiores:** los tres cajoneros en 600 y en 900 mm; en "Mis módulos", con frente de cajones, se elige el tipo (`ModuloEspecial.cajonTipo`). La vista previa (`PreviaModulo.tsx`) muestra los frentes de cada tipo.
- Pendiente: el despiece de las golas y las medidas de los cajones se calculan para el bajo de 800 mm (la gola media a 330); con otros altos de bajo habría que derivarlas del alto del frente.

### El avance sin guardar no se pierde al entrar a la cuenta (2026-11-30)
- Quien empieza a diseñar (desde cero o desde un boceto) sin haber entrado a la cuenta conserva su avance: el diseño y el boceto (fotos, lectura y notas) viven en el navegador (`modully-borrador-v1`, `modully-bosquejo-v1`) y no los toca ni el inicio de sesión ni un refresco (por ejemplo al volver del correo de confirmación).
- **Proyectos** muestra un aviso con lo adelantado (`avanceSinGuardar` en `App.tsx`): sin sesión dice que se conserva y que podrá guardarlo al entrar; con sesión ofrece "Guardar mi avance en un proyecto" (el mismo diálogo de guardar sin aprobar). Al agregar un producto, con un avance abierto la opción principal es **Usar mi avance**; "Diseñar desde cero" y "Desde un boceto" quedan aparte y piden confirmar porque lo reemplazan.
- En **Inicio**, "Crear desde cero" y "Empezar desde un boceto" preguntan antes de borrar un avance sin guardar: guardarlo primero en un proyecto, empezar de cero y borrarlo, o cancelar.
- Las evidencias del boceto (fotos y notas) se guardan en el proyecto también desde el boceto guardado en el navegador (`evidenciasDeBosquejoGuardado`), aunque se haya refrescado la página.

## Agua y desagüe unidos, campana 60/75/90, sección limpia y selector de cajonero con dibujos (2026-12-01)
- **Agua y desagüe** son un solo dato en el listado del boceto ("Agua y desagüe (poceta)"): se corrige una vez y se aplica a los dos puntos. Si la lectura solo ve uno, `corregirLectura` (bocetoIA.ts) lo repite en el otro; si vienen acotados distintos, se respetan los dos.
- **Campana**: ancho propio de 60, 75 o 90 cm (`ANCHOS_CAMPANA`, `anchoCampana` en App.tsx), nunca menor que la estufa, centrada sobre ella y sigue su posición. Con boceto, centrada en el módulo de la estufa.
- **Sección A-A** (KitchenViewer3D.tsx): el panel es opaco y va por encima de las cotas y notas de la escena (regla CSS `[data-seccion]`).
- **Selector de cajonero**: cada tipo se muestra con un dibujo de frente (`DibujoCajonero`) y su título; la descripción quedó como tooltip.

## Al abrir un producto de un proyecto, Boceto trae todo lo que se hizo (2026-12-01)
- El diseño que se guarda en el proyecto (`guardarDiseno`/`autoguardarDiseno`) lleva ahora la clave `_boceto` (`estadoBosquejoParaNube` en Bosquejo.tsx): lectura de la IA, datos corregidos a mano (`editados`), ajustes de lectura y notas. `applySnapshot` la ignora. Las fotos no van ahí: ya se suben como documentos `boceto` (y las notas como `notas`).
- Al abrir el producto (`abrirProductoGuardado`), `restaurarBosquejo` pone esa información en Boceto y, en segundo plano, descarga sus fotos y notas de los documentos. Si el producto no trae nada, Boceto queda vacío: ya no se arrastra el de otro proyecto.
- Los productos guardados antes de este cambio no tienen `_boceto`: de ellos solo vuelven las fotos y las notas (si se habían subido). La lectura y lo corregido a mano de esos no se puede recuperar.

## Configuración nueva: gamas, costos, cuenta y colores (2026-12-02)
- La pestaña Configuración (Configuracion.tsx) se rehízo con cuatro pestañas; se quitaron los ajustes que tenía (largo del muro A, línea, corredera, costados cortos y color de fachada).
- **Gamas** (ajustes.ts): tres familias fijas (baja, media, alta) y cada una con las gamas que se quieran ("Gama alta 1", "Gama alta 2"…), con nombre editable. Cada gama define calibre de estructura y de fachada (15 o 18), colores (vacío = lo elige el proyecto), herrajes de la cocina, corredera de los cajones y costados internos cortos. Al empezar un diseño de cocina (de cero o desde un boceto) se pregunta con qué gama (`ElegirGama`); `acabadosConGama` la aplica y la línea (Básica/Media/Alta) sale de la familia. Lo que lea el boceto manda sobre la gama.
- **Costos** (Precios.tsx → `CostosGenerales`, `usePerfilCostos`): la tabla general rige para todos los proyectos. En la pestaña Precios de un proyecto, "Costos del proyecto" edita una copia solo de ese proyecto (clave local `modully.costos.proyecto.v1:cliente|proyecto|producto`) con el botón "Volver a los costos generales".
- **Cuenta**: nombre, teléfono, logo (se achica a 400 px; los planos lo leen de `modully-logo`) y los datos de la empresa de la cotización (`FormEmpresa`).
- **Colores** (colores.ts → `aplicarColoresPropios`): subir un color (nombre, tono o foto de la que se toma el promedio, con veta o no), eliminar los propios y quitar o volver a poner colores del catálogo.
- Guardado: este equipo (`modully-ajustes-v1`) y, con sesión, la cuenta dentro de `perfil_costos.empresa._ajustes` (sin tabla nueva; `guardarPerfilCostos` conserva ese bloque). Pendiente: el logo no sale aún en la cotización.

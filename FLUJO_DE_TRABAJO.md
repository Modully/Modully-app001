# Flujo de trabajo — cómo trabajamos Claude y el usuario en Modully

Este documento describe cómo avanzamos. Se irá ampliando con más funciones. La geometría y las reglas de la cocina están en `CONTEXTO_PROYECTO.md`; aquí va el **proceso**.

## 1. Ciclo de cada petición

1. El usuario describe un cambio (a veces con una imagen dibujada encima).
2. Claude lo interpreta y, si hay una duda real que cambia lo que se construye, **pregunta una vez** con opciones cortas. Si la duda es menor, elige un supuesto razonable, lo dice y avanza.
3. Claude implementa, comprueba que compile (`npx tsc --noEmit`) y **lo prueba en la app** (navegador integrado, cocina modulada con "Optimizar modulación").
4. Claude responde con: qué quedó, qué probó, qué **no** probó y los supuestos que tomó.
5. El usuario corrige o pide lo siguiente. Un cambio pequeño de seguimiento no abre un ciclo nuevo.

## 2. Guardar, commitear y subir (siempre se pregunta)

| Frase del usuario | Qué hace Claude |
|---|---|
| "comitea", "commit", "haz el commit" | Hace el commit con un mensaje en español que resume los cambios. |
| "commit y sube", "commit y push", "sí, súbelo" | Commit y push a los dos remotos: `modully` (`Modully/Modully-app001`, rama `main`; el que publica Vercel en https://modully001.vercel.app) y `origin` (`modullyapp-001/modullly-app`), que se mantiene igual por pedido del usuario. Después revisa con `git status -sb` que no quede nada sin subir. |
| "solo commit" | Commit sin push: lo commiteado queda local y Claude dice cuántos commits faltan por subir. |
| "commit de todo" | Commit de todo lo pendiente del árbol de trabajo (`git add -A`), con un mensaje que agrupa los cambios. |
| "guardemos", "guarda" | Si hay cambios sin commitear: commit. Después actualiza la memoria del proyecto y las notas. Si ya estaba todo commiteado, solo actualiza la memoria y lo dice. |
| "sube", "push" | Sube a GitHub lo que ya está commiteado. Se sube con la cuenta Jersson001, que tiene permiso de escritura en la organización Modully. Subir **publica** la app: lo que llega a `main` queda en línea. |

Reglas:
- **Claude no commitea ni sube por su cuenta.** Cuando se acumulan cambios, lo recuerda y **pregunta** si commitear.
- Se commitean los archivos del proyecto que cambiaron y se revisa `git status` antes; `git add -A` solo cuando el usuario pide commitear todo lo pendiente. Al cerrar un cambio, Claude termina preguntando "¿Hago commit y push?" con las opciones "Commit y push" y "Solo commit".
- Los commits llevan la línea `Co-Authored-By` que indica el sistema.
- Nunca se salta ni se forza nada (hooks, `--force`, `reset --hard`) sin que el usuario lo pida.
- Tras cada commit se informa el hash y que el árbol quedó limpio (o qué quedó fuera y por qué).

## 3. Qué se actualiza al cerrar un cambio

- `CONTEXTO_PROYECTO.md`: la regla nueva o corregida, con la fecha cuando importa. Los temas grandes van en su propio archivo enlazado desde ahí (`COSTEO_Y_COTIZACION.md`, `REGLAS_CLOSET.md`, `REGLAS_MODULOS_FIT.md`).
- Memoria del proyecto (`memory/estado_app_modully_...md` y su índice): resumen corto del estado, el hash del último commit y los pendientes.
- Si el usuario corrige una regla ya escrita, se **reemplaza** la regla anterior (no se deja contradictoria) y se avisa qué cambió.

## 4. Cómo se verifica

- Siempre en la app real: `npm run dev` (puerto 3000, `.claude/launch.json`), ventana del navegador integrado.
- Flujo habitual: abrir la app, "Optimizar modulación" → estrategia, cambiar de vista (Planta, Frontal, Isométrica, 3D) y probar la herramienta.
- El navegador de pruebas **no envía `pointerup`** en los clics: se despacha a mano (`window.dispatchEvent(new PointerEvent('pointerup', {bubbles:true}))`) tras arrastrar o hacer clic en módulos.
- La lógica pura (cálculos, geometría) se prueba aparte con `esbuild` + `node` antes de verla en pantalla.
- Errores de TypeScript que ya existían y se ignoran: `BottomNavItem` (`cloneElement`, `badge`) en `App.tsx` y `cylinderGeometry rotation` en `KitchenViewer3D.tsx`.
- Al terminar de probar se devuelve la ventana al tamaño normal.
- Lo que escribe en la cuenta del usuario (Supabase: proyectos, biblioteca, costos) solo se prueba con su permiso o con lo que él mismo ya hizo; Claude no escribe contraseñas ni claves, el usuario las pega.
- En el panel de la app no funcionan `window.confirm` ni `datalist`, y las ventanas emergentes se bloquean: las confirmaciones, listas y visores van dentro de la página.
- Lo que no se probó **se dice** (por ejemplo: paredes B y C, vista 3D, Fusion).
- Cosas que no se pueden probar con la app sola: la lectura del boceto y la foto con IA (necesitan Gemini y la foto del usuario) y todo lo que va a la nube (Proyectos pide iniciar sesión). Se prueba la parte local (reglas, pantallas, compilación) y se dice qué quedó sin ver.
- Los `window.alert` de la app se pueden capturar en la prueba reemplazando `window.alert` por una función que guarde el mensaje (así no se bloquea el navegador de pruebas).
- Las pruebas de un diseño nuevo conviene hacerlas con "Crear desde cero" (parte limpio) y, para repetir un estado, mirando `localStorage` (`modully-borrador-v1`, `modully-bosquejo-v1`, `modully-ajustes-v1` para gamas, colores propios y cuenta); al terminar se borran los datos de prueba.
- Antes de tocar el paso del boceto a limpio, la modulación o los herrajes se leen `CONTEXTO_PROYECTO.md` y la memoria del proyecto: las normas del carpintero mandan (por ejemplo: con boceto se respetan los módulos dibujados, los aéreos van alineados con los bajos, los módulos van unidos).
- El servidor de desarrollo escucha en el puerto 3000, pero en este equipo Docker/WSL también lo usan y `localhost:3000` puede mostrar "Hello World!": se abre `http://127.0.0.1:3000`.
- La versión publicada se revisa en https://modully001.vercel.app. En Vercel solo van `VITE_SUPABASE_URL` y `VITE_SUPABASE_KEY`; la clave de Gemini vive en Supabase y nunca va a Vercel. El conector de Vercel de Claude no ve el equipo "Ferry Digital" ni puede crear proyectos: eso se hace desde el panel de Vercel.

## 5. Principios del proyecto

- **Una sola fuente de geometría:** `boxes.ts` (`buildBoxes`). La escena, el listado de corte (BOM) y la exportación a Fusion leen de ahí.
- Las medidas que el usuario no sabe de antemano se **preguntan** (zócalo, alto del muro, espesor del mesón, altura del salpicadero…) con el valor sugerido ya puesto; en los formularios nunca se escribe la palabra "sugerido".
- Los precios no se fijan en el código: salen de la tabla de costos del usuario (Configuración → Costos, o la del proyecto si se editó en Precios).
- Las piezas que ocupan espacio (visto, dilatada, cascada) van **dentro de la medida general**: restan al módulo, no se suman al muro.
- Las ediciones manuales no pueden crear choques nuevos entre módulos o electrodomésticos.
- "Optimizar modulación" es código con reglas escritas, no IA. Una regla nueva se escribe en el código y se aplica siempre igual.

## 6. Cómo se comunican las dudas

- Preguntas cortas, con opciones concretas y una recomendación cuando la hay.
- Si el usuario responde con otra idea ("va en el centro… cuando se toque se divide"), manda la respuesta del usuario, no las opciones.
- Las imágenes dibujadas por el usuario se leen como **lo que quiere ver**; Claude confirma lo que entendió si algo de la imagen es ambiguo.
- Las conversaciones son en español.

## 7. Pendientes del proceso (para ir ampliando)

- Probar los scripts de Fusion dentro de Fusion (`importar_cajas_fusion`, `generador_cocina_fusion_FINAL.py`).
- Añadir aquí las funciones nuevas del flujo a medida que las pidamos (por ejemplo: revisiones de código, listas de comprobación antes del commit, versiones numeradas).

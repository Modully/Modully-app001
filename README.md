# Modully

Configurador web de muebles para carpintería (cocinas, closets, walking closets, baños, centros de entretenimiento y puertas). Se diseña en minutos sin modelar y salen el despiece, las láminas, los planos, el render, el costeo y la cotización. Empezó como automatización en Autodesk Fusion, que sigue como salida opcional.

Publicada en https://modully001.vercel.app (cada push a `main` del remoto `modully` se publica sola en 1–2 minutos).

## Ejecutar en local

**Requisitos:** Node.js.

1. Instalar dependencias: `npm install`
2. Crear `.env.local` en la raíz con:
   - `VITE_SUPABASE_URL` y `VITE_SUPABASE_KEY`: cuentas, proyectos, biblioteca y documentos (Supabase, proyecto *Modully*).
   - `GEMINI_API_KEY` (o `VITE_GEMINI_API_KEY`): foto con IA y lectura del boceto. Si falta, la app usa la función `gemini` de Supabase, que guarda la clave en el servidor (en Vercel no va la clave de Gemini).
3. Levantar la app: `npm run dev` y abrir http://localhost:3000 (si en tu equipo Docker o WSL usan ese puerto y sale otra cosa, abre http://127.0.0.1:3000)

Para revisar tipos: `npx tsc --noEmit`. Para compilar: `npm run build`.

## Configuración dentro de la app

La pestaña **Configuración** tiene cuatro partes: **Gamas** (baja, media y alta, con las gamas que se quieran: calibres, colores, herrajes y corredera; al empezar una cocina se pregunta cuál usar), **Costos** (tabla general de precios), **Cuenta** (datos, logo y empresa de la cotización) y **Colores** (subir o quitar). Se guarda en el equipo y, con sesión, en la cuenta. Detalle en [CONTEXTO_PROYECTO.md](CONTEXTO_PROYECTO.md).

## Ventanas y puertas de vidrio (cocinas)

En **Espacio** se pueden poner **ventanas** por muro (desde el punto cero, ancho, alto y altura desde el piso): si el borde de abajo queda a 50 cm o menos sobre el módulo base, ese tramo no lleva aéreos. En los aéreos de gama media y alta hay **puertas de vidrio** bronce con marco de aluminio negro, que se despiezan como herraje (largo x ancho), y las puertas horizontales se eligen de una o de dos. Detalle en [CONTEXTO_PROYECTO.md](CONTEXTO_PROYECTO.md) (sección del 2026-12-03).

## Repositorio

- Remoto `modully` → `Modully/Modully-app001` (rama `main`): el que publica Vercel.
- Remoto `origin` → `modullyapp-001/modullly-app`: se mantiene igual que el anterior.

## Documentación

| Archivo | Para qué sirve |
|---|---|
| [CONTEXTO_PROYECTO.md](CONTEXTO_PROYECTO.md) | Reglas, decisiones y estado del proyecto, por fecha (lo más reciente va al final). Manda sobre cualquier versión anterior. |
| [FLUJO_DE_TRABAJO.md](FLUJO_DE_TRABAJO.md) | Cómo trabajamos: ciclo de cada petición, commits y push, verificación. |
| [COSTEO_Y_COTIZACION.md](COSTEO_Y_COTIZACION.md) | Cómo se calcula el costo de cada pieza y módulo y cómo se arma la cotización. |
| [REGLAS_CLOSET.md](REGLAS_CLOSET.md) | Reglas de la sección Closets. |
| [REGLAS_MODULOS_FIT.md](REGLAS_MODULOS_FIT.md) | Cubo a módulo con partes en Closet fit. |
| [RESUMEN_CAMBIOS_UI_RENDER.md](RESUMEN_CAMBIOS_UI_RENDER.md) | Rediseño de la interfaz, el render 3D y la foto con IA. |
| `fusion360-carpentry.md`, `generador_modulos_fusion_fase1.md`, `INSTRUCCIONES_EJECUTAR_FASE1.md` | Fase 1 en Fusion 360 (histórico). |

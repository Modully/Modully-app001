import { GoogleGenAI } from '@google/genai';
import { ia, iaDisponible } from './nube';

/**
 * Fase 4 · Foto con IA: convierte la vista 3D del render en una fotografía arquitectónica realista.
 * Usa la clave GEMINI_API_KEY de `.env.local` / `VITE_GEMINI_API_KEY` si está configurada, o el proxy de Supabase si no.
 */

// Se prueban en orden: si la cuenta no tiene acceso al primero, se intenta con el siguiente
const MODELOS = ['gemini-2.5-flash-image', 'gemini-3-pro-image-preview'];

const claveLocal = (): string => (
  (import.meta.env.VITE_GEMINI_API_KEY as string | undefined) ||
  process.env.GEMINI_API_KEY ||
  process.env.API_KEY ||
  ''
).trim();

export const claveIAConfigurada = (): boolean => Boolean(claveLocal()) || iaDisponible();

export interface PedidoFoto {
  imagenPng: string;
  pisoPrompt?: string;
  luzPrompt?: string;
  producto?: string;
  fachada?: string;
  meson?: string;
  ambiente?: string;
  extra?: string;
}

export function instruccionFoto(p: Omit<PedidoFoto, 'imagenPng'>): string {
  const valorPiso = p.pisoPrompt || 'porcelanato beige mate de formato grande';
  const valorLuz = p.luzPrompt || 'iluminación natural diurna suave entrando desde un lateral';
  return [
    'Convierte esta vista 3D de mobiliario en una fotografía arquitectónica fotorrealista de catálogo europeo.',
    'REGLAS ESTRICTAS:',
    '- Mantén EXACTAMENTE la misma geometría, cantidad de puertas, distribución, electrodomésticos y colores de los muebles de la imagen original. No agregues ni quites módulos, ni pongas decoración, platos ni plantas extra.',
    '- Mejora los materiales a acabado real: melamina mate con textura sutil, veta de madera natural realista, acero inoxidable cepillado en nevera/campana, y mesón de cuarzo con brillo suave.',
    `- Aplica un piso de ${valorPiso} con reflejos suaves y sombras de contacto reales debajo de los muebles.`,
    `- Usa ${valorLuz} más luz LED cálida (3000K) continua y realista debajo de los muebles altos.`,
    '- Nitidez fotográfica, encuadre limpio, estilo revista de diseño interior.',
    p.extra?.trim() ? `- Nota adicional: ${p.extra.trim()}` : '',
  ].filter(Boolean).join('\n');
}

/** Devuelve la foto generada como data URL (PNG o JPG) */
export async function fotoConIA(p: PedidoFoto): Promise<string> {
  const apiKey = claveLocal();
  if (!apiKey && !iaDisponible()) {
    throw new Error('Configura GEMINI_API_KEY en .env.local o conecta Supabase para generar fotos con IA.');
  }

  const data = p.imagenPng.replace(/^data:image\/\w+;base64,/, '');
  const prompt = instruccionFoto(p);
  const contents = [{ role: 'user', parts: [{ inlineData: { mimeType: 'image/png', data } }, { text: prompt }] }];
  const directAI = apiKey ? new GoogleGenAI({ apiKey }) : null;

  let ultimo: unknown = null;
  for (const model of MODELOS) {
    try {
      const r = directAI
        ? await directAI.models.generateContent({ model, contents, config: { responseModalities: ['IMAGE', 'TEXT'] } })
        : await ia.models.generateContent({ model, contents });
      const parte = r.candidates?.[0]?.content?.parts?.find(x => x.inlineData?.data);
      if (parte?.inlineData?.data) return `data:${parte.inlineData.mimeType ?? 'image/png'};base64,${parte.inlineData.data}`;
      ultimo = new Error('El servicio respondió sin imagen.');
    } catch (e) {
      ultimo = e;
    }
  }

  const msg = ultimo instanceof Error ? ultimo.message : String(ultimo);
  if (/429|quota|RESOURCE_EXHAUSTED/i.test(msg)) {
    throw new Error('La cuota de generación de imágenes en Gemini está en 0 o agotada (429). Verifica la facturación del proyecto en Google AI Studio.');
  }
  if (/API key not valid|API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) {
    throw new Error('Gemini rechazó la clave API configurada. Verifica GEMINI_API_KEY en .env.local.');
  }
  if (/Entra con tu cuenta|no está puesta en el servidor|Supabase/i.test(msg)) throw new Error(msg);
  throw new Error(`No se pudo generar la foto: ${msg.slice(0, 300)}`);
}

const PROMPT_ESPACIO_REAL = `Eres un visualizador arquitectónico experto. Te entrego dos imágenes:
- Imagen 1: Un diseño 3D exacto de mobiliario (cocina/mueble).
- Imagen 2: La fotografía real del espacio donde se va a instalar.

TAREA: Integra el mobiliario de la Imagen 1 dentro del espacio real de la Imagen 2, creando una fotografía fotorrealista del resultado final instalado.

REGLAS ESTRICTAS:
- Mantén EXACTAMENTE la distribución, cantidad de puertas, colores de melamina y electrodomésticos del diseño 3D (Imagen 1).
- Conserva el piso, techo, ventanas, paredes y perspectiva real de la fotografía del espacio (Imagen 2). Si en la Imagen 2 hay muebles viejos o espacio vacío/en obra gris, reemplaza esa zona limpiamente por el mueble nuevo.
- Iguala la iluminación natural, las sombras de contacto en el piso y paredes, y agrega luz LED cálida (3000K) realista debajo de los muebles altos.
- Resultado 100% fotográfico, natural y sin objetos decorativos inventados.`;

/** Integra el diseño 3D (captura del canvas) dentro de la foto real del espacio del cliente */
export async function fotoEnEspacioReal(p: { imagenPng: string; fotoEspacio: string }): Promise<string> {
  const apiKey = claveLocal();
  if (!apiKey && !iaDisponible()) {
    throw new Error('Configura GEMINI_API_KEY en .env.local o conecta Supabase para generar fotos con IA.');
  }
  const partir = (url: string) => {
    const m = /^data:(image\/[\w.+-]+);base64,(.*)$/s.exec(url);
    return { mimeType: m?.[1] ?? 'image/png', data: m?.[2] ?? url };
  };
  const a = partir(p.imagenPng), b = partir(p.fotoEspacio);
  const contents = [{ role: 'user', parts: [
    { inlineData: { mimeType: a.mimeType, data: a.data } },
    { inlineData: { mimeType: b.mimeType, data: b.data } },
    { text: PROMPT_ESPACIO_REAL },
  ] }];
  const directAI = apiKey ? new GoogleGenAI({ apiKey }) : null;

  let ultimo: unknown = null;
  for (const model of MODELOS) {
    try {
      const r = directAI
        ? await directAI.models.generateContent({ model, contents, config: { responseModalities: ['IMAGE', 'TEXT'] } })
        : await ia.models.generateContent({ model, contents });
      const parte = r.candidates?.[0]?.content?.parts?.find(x => x.inlineData?.data);
      if (parte?.inlineData?.data) return `data:${parte.inlineData.mimeType ?? 'image/png'};base64,${parte.inlineData.data}`;
      ultimo = new Error('El servicio respondió sin imagen.');
    } catch (e) {
      ultimo = e;
    }
  }
  const msg = ultimo instanceof Error ? ultimo.message : String(ultimo);
  if (/429|quota|RESOURCE_EXHAUSTED/i.test(msg)) throw new Error('La cuota de generación de imágenes en Gemini está en 0 o agotada (429). Verifica la facturación del proyecto en Google AI Studio.');
  if (/API key not valid|API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) throw new Error('Gemini rechazó la clave API configurada. Verifica GEMINI_API_KEY en .env.local.');
  if (/Entra con tu cuenta|no está puesta en el servidor|Supabase/i.test(msg)) throw new Error(msg);
  throw new Error(`No se pudo integrar el diseño en tu espacio: ${msg.slice(0, 300)}`);
}

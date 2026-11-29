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

/** Imágenes extra que el cliente quiere ver en su render (la nevera que va a comprar, el horno, una ventana…) */
export interface Referencia { id: string; url: string; tipo: string; nota?: string }
export const MAX_REFERENCIAS = 6;
export const TIPOS_REFERENCIA: { id: string; label: string; instr: string }[] = [
  { id: 'nevera', label: 'Nevera', instr: 'es la nevera del cliente: reproduce este modelo (color, acabado, puertas, manijas, dispensador) en el lugar de la nevera del diseño' },
  { id: 'horno', label: 'Horno', instr: 'es el horno del cliente: reproduce este modelo en el hueco del horno del diseño' },
  { id: 'estufa', label: 'Estufa o cubierta', instr: 'es la estufa o cubierta de cocción del cliente: reproduce este modelo empotrado en el mesón, donde está la estufa del diseño' },
  { id: 'campana', label: 'Campana', instr: 'es la campana extractora del cliente: reproduce este modelo donde está la campana del diseño' },
  { id: 'poceta', label: 'Poceta y grifería', instr: 'es la poceta y/o la grifería del cliente: reproduce este modelo en el lugar de la poceta del diseño' },
  { id: 'ventana', label: 'Ventana', instr: 'es una ventana que el cliente quiere ver: si el espacio ya tiene ventana, conserva su posición y úsala solo como referencia de estilo; si no, no la inventes' },
  { id: 'otro', label: 'Otro', instr: 'es otro elemento que el cliente quiere ver; sigue la nota' },
];
/** Texto que explica cada imagen de referencia; "primera" es el número de la primera referencia entre las imágenes enviadas */
export const instruccionReferencias = (refs: Referencia[] | undefined, primera: number): string => {
  if (!refs?.length) return '';
  const l = refs.map((r, i) => {
    const t = TIPOS_REFERENCIA.find(x => x.id === r.tipo) ?? TIPOS_REFERENCIA[TIPOS_REFERENCIA.length - 1];
    return `  · Imagen ${primera + i} (${t.label}): ${t.instr}${r.nota?.trim() ? `. Nota del cliente: ${r.nota.trim()}` : ''}.`;
  });
  return `- IMÁGENES DE REFERENCIA del cliente. Úsalas solo para el aspecto de ese elemento, sin copiar su fondo ni cambiar la distribución del diseño:\n${l.join('\n')}`;
};
const partesReferencias = (refs?: Referencia[]) => (refs ?? []).map(r => {
  const m = /^data:(image\/[\w.+-]+);base64,(.*)$/s.exec(r.url);
  return { inlineData: { mimeType: m?.[1] ?? 'image/jpeg', data: m?.[2] ?? r.url } };
});

/**
 * Relaciona el espacio con las cotas: le da a la IA las medidas del modelado (muros, altura, electrodomésticos, módulos) y le pide que las cruce con
 * las cotas que traiga la foto del espacio (números escritos o dibujados sobre las paredes), para que los muebles queden a escala real.
 */
export const instruccionMedidas = (medidas?: string, conFotoEspacio = false): string => {
  if (!medidas?.trim()) return '';
  const cruce = conFotoEspacio
    ? '\n  · Si la Imagen 2 trae cotas escritas o dibujadas (números o líneas de medida sobre las paredes o el piso), úsalas como escala real: relaciona cada cota con el muro o el elemento que mide (A = muro del fondo; B y C = muros laterales) y comprueba que las medidas de abajo coincidan con ellas. Si no coinciden, manda la cota de la foto y ajusta el tamaño de los muebles a ella.\n  · Si la foto no trae cotas, deduce la escala de las proporciones reales visibles (puertas de 2 m, mesón a 90 cm, nevera de unos 1,8 m) y de estas medidas.\n  · Ubica cada mueble y electrodoméstico a la distancia indicada desde la esquina de su muro, sin acortar ni alargar los muros.'
    : '\n  · Respeta estas proporciones: los anchos y alturas relativos entre los muebles, los electrodomésticos y el techo deben corresponder a estas medidas.';
  return `- ESCALA Y COTAS. Medidas del diseño modelado (en mm):\n${medidas.trim().split('\n').map(l => `  · ${l}`).join('\n')}${cruce}\n  · Las cotas son solo para calcular la escala: NO dibujes números, líneas de medida ni texto en la imagen final.`;
};

/** Cuando el 3D se capturó con puertas y cajones abiertos, la IA debe respetarlo */
export const instruccionAbiertas = (abiertas?: boolean): string => (abiertas
  ? '- Las puertas y los cajones están ABIERTOS en la Imagen 1: conserva esa apertura (los mismos ángulos y los mismos cajones sacados) y muestra el interior de los muebles tal como está en el 3D. No los cierres ni inventes objetos dentro.'
  : '');

export interface PedidoFoto {
  imagenPng: string;
  pisoPrompt?: string;
  luzPrompt?: string;
  producto?: string;
  fachada?: string;
  meson?: string;
  ambiente?: string;
  extra?: string;
  elementos?: ElementosRender;
  referencias?: Referencia[];
  puertasAbiertas?: boolean;
  medidas?: string;
}

export function instruccionFoto(p: Omit<PedidoFoto, 'imagenPng'>): string {
  const valorPiso = p.pisoPrompt || 'porcelanato beige mate de formato grande';
  const valorLuz = p.luzPrompt || 'iluminación natural diurna suave entrando desde un lateral';
  return [
    'Convierte esta vista 3D de mobiliario en una fotografía arquitectónica fotorrealista de catálogo europeo.',
    'REGLAS ESTRICTAS:',
    '- Mantén EXACTAMENTE la misma geometría, cantidad de puertas, distribución, electrodomésticos y colores de los muebles de la imagen original. No agregues ni quites módulos, ni pongas decoración, platos ni plantas extra.',
    instruccionElementos(p.elementos),
    instruccionReferencias(p.referencias, 2),
    instruccionAbiertas(p.puertasAbiertas),
    instruccionMedidas(p.medidas),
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
  const contents = [{ role: 'user', parts: [{ inlineData: { mimeType: 'image/png', data } }, ...partesReferencias(p.referencias), { text: prompt }] }];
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

/** Lista de lo que debe aparecer en la foto (poceta, grifería, estufa, campana, nevera), para que la IA no se los salte */
export interface ElementosRender { poceta?: boolean; estufa?: boolean; campana?: boolean; nevera?: boolean }
export const instruccionElementos = (e?: ElementosRender): string => {
  if (!e) return '';
  const l: string[] = [];
  if (e.poceta) l.push('la POCETA (lavaplatos) de acero inoxidable empotrada en el mesón y su GRIFERÍA de cuello de ganso cromada: son obligatorias, deben verse claramente en el mesón en el mismo lugar que en la Imagen 1, con la cubeta honda y el desagüe visibles');
  if (e.estufa) l.push('la estufa o cubierta de cocción empotrada en el mesón');
  if (e.campana) l.push('la campana extractora');
  if (e.nevera) l.push('la nevera');
  return l.length ? `- ELEMENTOS OBLIGATORIOS (no omitas ninguno ni los cambies de lugar): ${l.join('; ')}.` : '';
};

const promptEspacioReal = (e?: ElementosRender, refs?: Referencia[], abiertas?: boolean, medidas?: string) => `Eres un visualizador arquitectónico experto. Te entrego dos imágenes:
- Imagen 1: Un diseño 3D exacto de mobiliario (cocina/mueble).
- Imagen 2: La fotografía real del espacio donde se va a instalar.

TAREA: Integra el mobiliario de la Imagen 1 dentro del espacio real de la Imagen 2, creando una fotografía fotorrealista del resultado final instalado.

REGLAS ESTRICTAS:
- Mantén EXACTAMENTE la distribución, cantidad de puertas, colores de melamina y electrodomésticos del diseño 3D (Imagen 1).
${instruccionElementos(e)}
${instruccionReferencias(refs, 3)}
${instruccionAbiertas(abiertas)}
${instruccionMedidas(medidas, true)}
- Ningún elemento de la Imagen 1 puede faltar en el resultado, en especial la poceta con su grifería (aunque sean pequeños).
- Conserva el piso, techo, ventanas, paredes y perspectiva real de la fotografía del espacio (Imagen 2). Si en la Imagen 2 hay muebles viejos o espacio vacío/en obra gris, reemplaza esa zona limpiamente por el mueble nuevo.
- Iguala la iluminación natural, las sombras de contacto en el piso y paredes, y agrega luz LED cálida (3000K) realista debajo de los muebles altos.
- Resultado 100% fotográfico, natural y sin objetos decorativos inventados.`;

/** Integra el diseño 3D (captura del canvas) dentro de la foto real del espacio del cliente */
export async function fotoEnEspacioReal(p: { imagenPng: string; fotoEspacio: string; elementos?: ElementosRender; referencias?: Referencia[]; puertasAbiertas?: boolean; medidas?: string }): Promise<string> {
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
    ...partesReferencias(p.referencias),
    { text: promptEspacioReal(p.elementos, p.referencias, p.puertasAbiertas, p.medidas) },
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

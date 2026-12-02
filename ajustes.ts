import { useSyncExternalStore } from 'react';
import { Acabados, ColorPropio, HERRAJES_COCINA, HerrajesCocina, aplicarColoresPropios } from './colores';
import { guardarAjustesNube, leerAjustesNube, sesionActual } from './nube';

/**
 * Ajustes del usuario (Configuración): gamas, colores propios y datos de la cuenta.
 * Se guardan en este equipo y, con sesión, también en la cuenta (dentro del perfil de costos).
 *
 * Una gama es una configuración de trabajo lista para aplicar a un diseño: calibre de estructura y de fachada, colores,
 * herrajes y la corredera de los cajones. Hay tres familias (baja, media y alta) y cada una puede tener varias gamas
 * ("Gama alta 1", "Gama alta 2"…) con su propio nombre.
 */

export type FamiliaGama = 'baja' | 'media' | 'alta';
export const FAMILIAS: { id: FamiliaGama; nombre: string; linea: 'Básica' | 'Media' | 'Alta' }[] = [
  { id: 'baja', nombre: 'Gama baja', linea: 'Básica' },
  { id: 'media', nombre: 'Gama media', linea: 'Media' },
  { id: 'alta', nombre: 'Gama alta', linea: 'Alta' },
];

export interface Gama {
  id: string;
  familia: FamiliaGama;
  nombre: string;
  calibreEstructura: number;
  calibreFachada: number;
  colorEstructura: string;       // vacío: lo elige cada proyecto
  colorFachada: string;          // vacío: lo elige cada proyecto
  herrajes: HerrajesCocina;      // herrajería especial que lleva esta gama
  corredera: 'full' | 'oculta';  // corredera de los cajones
  costadosCortos: boolean;       // puente en L corrido: costados internos 80 mm más cortos
}
export interface Cuenta { nombre: string; telefono: string; logo: string | null }
export interface Ajustes { gamas: Gama[]; coloresPropios: ColorPropio[]; coloresOcultos: string[]; cuenta: Cuenta }

export const CALIBRES_GAMA = { estructura: [15, 18], fachada: [15, 18] };

const gamaInicial = (familia: FamiliaGama): Gama => ({
  id: `g-${familia}-1`, familia, nombre: `${FAMILIAS.find(f => f.id === familia)!.nombre} 1`,
  calibreEstructura: familia === 'alta' ? 18 : 15, calibreFachada: familia === 'alta' ? 18 : 15,
  colorEstructura: 'Blanco', colorFachada: familia === 'baja' ? 'Blanco' : '',
  herrajes: { ...HERRAJES_COCINA }, corredera: 'full', costadosCortos: false,
});
export const AJUSTES_INICIALES: Ajustes = {
  gamas: (['baja', 'media', 'alta'] as FamiliaGama[]).map(gamaInicial),
  coloresPropios: [], coloresOcultos: [],
  cuenta: { nombre: '', telefono: '', logo: null },
};
export const gamaNueva = (familia: FamiliaGama, existentes: Gama[]): Gama => {
  const n = existentes.filter(g => g.familia === familia).length + 1;
  return { ...gamaInicial(familia), id: `g-${Math.random().toString(36).slice(2, 8)}`, nombre: `${FAMILIAS.find(f => f.id === familia)!.nombre} ${n}` };
};

/** Completa ajustes guardados antes o a medias */
export function completarAjustes(v: unknown): Ajustes {
  const a = (v && typeof v === 'object' ? v : {}) as Partial<Ajustes>;
  const gamas = Array.isArray(a.gamas) && a.gamas.length ? a.gamas.map(g => ({ ...gamaInicial(g.familia ?? 'media'), ...g, herrajes: { ...HERRAJES_COCINA, ...(g.herrajes ?? {}) } })) : AJUSTES_INICIALES.gamas;
  return {
    gamas,
    coloresPropios: Array.isArray(a.coloresPropios) ? a.coloresPropios : [],
    coloresOcultos: Array.isArray(a.coloresOcultos) ? a.coloresOcultos : [],
    cuenta: { ...AJUSTES_INICIALES.cuenta, ...(a.cuenta ?? {}) },
  };
}

/** Acabados de un diseño con los de la gama puestos (lo que la gama no define se queda como estaba) */
export function acabadosConGama(g: Gama, base: Acabados): Acabados {
  const nivel = (n: Acabados['MB'], aereo: boolean) => ({
    ...n,
    est: { ...n.est, cal: g.calibreEstructura, ...(g.colorEstructura ? { color: g.colorEstructura } : {}) },
    fach: { ...n.fach, cal: g.calibreFachada, ...(g.colorFachada && !aereo ? { color: g.colorFachada } : {}) },
  });
  return { ...base, MB: nivel(base.MB, false), MA: nivel(base.MA, true), herrajes: { ...g.herrajes }, golaCorrida: g.costadosCortos };
}
export const lineaDeGama = (g: Gama): 'Básica' | 'Media' | 'Alta' => FAMILIAS.find(f => f.id === g.familia)!.linea;

/* ---------- almacén: un estado compartido, con copia en este equipo y en la cuenta ---------- */
const CLAVE = 'modully-ajustes-v1';
const leerLocal = (): Ajustes => { try { return completarAjustes(JSON.parse(localStorage.getItem(CLAVE) ?? 'null')); } catch { return AJUSTES_INICIALES; } };
let estado: Ajustes = leerLocal();
const oyentes = new Set<() => void>();
let temporizador: ReturnType<typeof setTimeout> | null = null;

const aplicar = (a: Ajustes) => {
  aplicarColoresPropios(a.coloresPropios, a.coloresOcultos);
  // el logo y el nombre de la empresa los leen los planos con estas claves
  try { if (a.cuenta.logo) localStorage.setItem('modully-logo', a.cuenta.logo); else localStorage.removeItem('modully-logo'); } catch { /* sin almacenamiento */ }
};
aplicar(estado);
const avisar = () => oyentes.forEach(f => f());

export const leerAjustes = (): Ajustes => estado;
export function cambiarAjustes(f: (a: Ajustes) => Ajustes) {
  estado = f(estado);
  aplicar(estado);
  try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch { /* sin almacenamiento */ }
  avisar();
  if (temporizador) clearTimeout(temporizador);
  temporizador = setTimeout(async () => { try { if (await sesionActual()) await guardarAjustesNube(estado); } catch { /* sin conexión: queda en este equipo */ } }, 1000);
}
/** Al entrar con la cuenta: si ya tiene ajustes guardados, se usan; si no, se sube lo de este equipo */
export async function sincronizarAjustes() {
  try {
    if (!(await sesionActual())) return;
    const nube = await leerAjustesNube();
    if (nube) { estado = completarAjustes(nube); aplicar(estado); try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch { /* nada */ } avisar(); }
    else await guardarAjustesNube(estado);
  } catch { /* sin conexión */ }
}
export function useAjustes(): [Ajustes, (f: (a: Ajustes) => Ajustes) => void] {
  const a = useSyncExternalStore(f => { oyentes.add(f); return () => { oyentes.delete(f); }; }, leerAjustes);
  return [a, cambiarAjustes];
}

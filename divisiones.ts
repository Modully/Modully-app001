import type { Box } from './boxes';

/**
 * Divisiones interiores que el carpintero agrega a un módulo (formulario del módulo aislado):
 * entrepaños (horizontales) y verticales sencillos o dobles. Dividen el interior en espacios iguales.
 */
export type TipoDivision = 'entrepano' | 'vertical' | 'vertical-doble';
export interface Division { tipo: TipoDivision; cant: number }

const T = 15; // espesor de cada tablero

/** Los verticales (sencillo o doble) comparten cupo: agregar uno reemplaza al otro */
export const grupoDe = (t: TipoDivision) => (t === 'entrepano' ? 'e' : 'v');

/** Piezas nuevas de las divisiones de cada módulo, calculadas sobre las piezas actuales del módulo (si el módulo cambia de medida, se recalculan) */
export function cajasDeDivisiones(boxes: Box[], divs: Record<string, Division[]>): Box[] {
  const out: Box[] = [];
  Object.entries(divs).forEach(([modId, lista]) => {
    const piezas = boxes.filter(b => b.moduleId === modId && b.kind === 'panel');
    const laterales = piezas.filter(b => /^Lateral(?! caj)/.test(b.name));
    if (laterales.length < 2) return; // sin laterales no hay interior que dividir
    const l0 = laterales[0];
    const alongX = l0.sx < l0.sy; // el lateral es delgado a lo ancho del módulo
    const A = (b: Box) => (alongX ? b.x : b.y), SA = (b: Box) => (alongX ? b.sx : b.sy);
    const P = (b: Box) => (alongX ? b.y : b.x), SP = (b: Box) => (alongX ? b.sy : b.sx);
    const ord = [...laterales].sort((p, q) => A(p) - A(q));
    const izq = ord[0], der = ord[ord.length - 1];
    const a0 = A(izq) + SA(izq), a1 = A(der);
    if (a1 - a0 < 40) return;
    // fondo: el espaldar queda en el lado de atrás
    let p0 = P(l0), p1 = P(l0) + SP(l0);
    const esp = piezas.find(b => /^Espaldar/.test(b.name));
    if (esp) { if (P(esp) + SP(esp) / 2 < (p0 + p1) / 2) p0 = Math.max(p0, P(esp) + SP(esp)); else p1 = Math.min(p1, P(esp)); }
    // alto: sobre la base y bajo el techo (si no hay, hasta donde llegan los laterales)
    const base = piezas.filter(b => /^(Base|Piso)/.test(b.name) && !/cajon|cajón/i.test(b.name)).sort((p, q) => p.z - q.z)[0];
    const techo = piezas.find(b => /^(Techo|Tapa(?! base))/.test(b.name));
    const zb = base ? base.z + base.sz : l0.z + T;
    const zt = techo ? techo.z : l0.z + l0.sz;
    if (zt - zb < 40 || p1 - p0 < 40) return;
    const sufijo = l0.name.replace(/^Lateral\s*/, '');
    const prefijo = /^(panel-(?:lower|upper))-/.exec(l0.id)?.[1] ?? 'panel-lower';
    let n = 0;
    const caja = (nombre: string, a: number, sa: number, z: number, sz: number): Box => {
      const o: Box = { ...l0, id: `${prefijo}-${modId}-div${++n}`, name: `${nombre} ${sufijo}`.trim(), kind: 'panel', z, sz, ajuste: undefined, expuesto: undefined, face: undefined, polygon: undefined, notches: undefined, cutouts: undefined,
        x: alongX ? a : p0, sx: alongX ? sa : p1 - p0, y: alongX ? p0 : a, sy: alongX ? p1 - p0 : sa };
      return o;
    };
    const vert = lista.find(d => d.tipo !== 'entrepano' && d.cant > 0);
    const ent = lista.find(d => d.tipo === 'entrepano' && d.cant > 0);
    // espacios entre verticales (o uno solo si no hay)
    let tramos: Array<[number, number]> = [[a0, a1]];
    if (vert) {
      const nV = Math.min(12, Math.round(vert.cant)), th = vert.tipo === 'vertical-doble' ? 2 * T : T;
      const hueco = (a1 - a0 - nV * th) / (nV + 1);
      if (hueco > 20) {
        tramos = [];
        for (let i = 0; i <= nV; i++) tramos.push([a0 + i * (hueco + th), a0 + i * (hueco + th) + hueco]);
        for (let i = 1; i <= nV; i++) {
          const ini = a0 + i * hueco + (i - 1) * th;
          out.push(caja('División vertical', ini, T, zb, zt - zb));
          if (vert.tipo === 'vertical-doble') out.push(caja('División vertical', ini + T, T, zb, zt - zb));
        }
      }
    }
    if (ent) {
      const nE = Math.min(12, Math.round(ent.cant)), hz = (zt - zb - nE * T) / (nE + 1);
      if (hz > 20) tramos.forEach(([t0, t1]) => { for (let k = 1; k <= nE; k++) out.push(caja('Entrepaño', t0, t1 - t0, zb + k * hz + (k - 1) * T, T)); });
    }
  });
  return out;
}

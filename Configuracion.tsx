import React, { useEffect, useState } from 'react';
import { CATALOGO, catalogoOriginal, colorDeCatalogo, hexDe } from './colores';
import { CALIBRES_GAMA, FAMILIAS, Gama, gamaNueva, useAjustes } from './ajustes';
import { CostosGenerales, FormEmpresa, usePerfilCostos } from './Precios';
import { sesionActual } from './nube';

/**
 * Configuración: gamas (calibre, colores y herrajes de cada gama de trabajo), costos generales, cuenta (datos personales y logo)
 * y colores (subir o quitar). Todo se guarda en este equipo y, con sesión, en la cuenta.
 */

type Pestana = 'gamas' | 'costos' | 'cuenta' | 'colores';
const PESTANAS: [Pestana, string][] = [['gamas', 'Gamas'], ['costos', 'Costos'], ['cuenta', 'Cuenta'], ['colores', 'Colores']];

const tarjeta = 'rounded-2xl bg-white border border-slate-200/80 shadow-sm p-5 space-y-4';
const campo = 'w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-indigo-500';
const etiqueta = 'text-xs font-medium text-slate-600 block mb-1';
const chip = (on: boolean) => `rounded-xl px-3 py-1.5 text-xs border transition-colors ${on ? 'text-indigo-600 bg-indigo-50 border-indigo-200 font-semibold' : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200 font-medium'}`;

const HERRAJES: [keyof Gama['herrajes'], string][] = [
  ['platillero', 'Platillero'], ['condimentero', 'Condimentero'], ['basurera', 'Basurera'], ['cubiertero', 'Cubiertero'], ['esquinaMagica', 'Esquina mágica'], ['zocaloAluminio', 'Zócalo en aluminio con patas'],
];

/** Color por nombre del catálogo, con su muestra; vacío = lo elige cada proyecto */
const CampoColor: React.FC<{ valor: string; onChange: (v: string) => void; vacioTexto?: string }> = ({ valor, onChange, vacioTexto }) => {
  const [t, setT] = useState(valor);
  useEffect(() => setT(valor), [valor]);
  const enCatalogo = colorDeCatalogo(t);
  return (
    <div className="flex items-center gap-2">
      <span className="w-6 h-6 rounded-md border border-slate-300 shrink-0" style={{ background: t ? (enCatalogo?.hex ?? hexDe(t, '#e5e7eb')) : 'repeating-linear-gradient(45deg,#f1f5f9,#f1f5f9 4px,#fff 4px,#fff 8px)' }} />
      <input list="colores-gama" value={t} onChange={e => setT(e.target.value)} onBlur={() => onChange(colorDeCatalogo(t)?.nombre ?? t.trim())} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
        placeholder={vacioTexto ?? 'Color'} className={campo} />
    </div>
  );
};

const TarjetaGama: React.FC<{ g: Gama; cambiar: (p: Partial<Gama>) => void; quitar?: () => void }> = ({ g, cambiar, quitar }) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
    <div className="flex items-center gap-2">
      <input value={g.nombre} onChange={e => cambiar({ nombre: e.target.value })} aria-label="Nombre de la gama" className={`${campo} flex-1 text-base`} />
      {quitar && <button onClick={quitar} className="rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:text-rose-700 shrink-0">Quitar</button>}
    </div>
    <div className="grid sm:grid-cols-2 gap-4">
      <div className="space-y-2">
        <div className="text-xs font-semibold text-slate-900">Calibre (mm)</div>
        <div><span className={etiqueta}>Estructura</span><div className="flex gap-1.5">{CALIBRES_GAMA.estructura.map(c => <button key={c} onClick={() => cambiar({ calibreEstructura: c })} className={chip(g.calibreEstructura === c)}>{c}</button>)}</div></div>
        <div><span className={etiqueta}>Fachada</span><div className="flex gap-1.5">{CALIBRES_GAMA.fachada.map(c => <button key={c} onClick={() => cambiar({ calibreFachada: c })} className={chip(g.calibreFachada === c)}>{c}</button>)}</div></div>
      </div>
      <div className="space-y-2">
        <div className="text-xs font-semibold text-slate-900">Colores</div>
        <div><span className={etiqueta}>Estructura</span><CampoColor valor={g.colorEstructura} onChange={v => cambiar({ colorEstructura: v })} vacioTexto="Lo elige cada proyecto" /></div>
        <div><span className={etiqueta}>Fachada</span><CampoColor valor={g.colorFachada} onChange={v => cambiar({ colorFachada: v })} vacioTexto="Lo elige cada proyecto" /></div>
      </div>
    </div>
    <div className="space-y-2">
      <div className="text-xs font-semibold text-slate-900">Herrajes de esta gama</div>
      <div className="flex flex-wrap gap-1.5">{HERRAJES.map(([k, t]) => <button key={k} onClick={() => cambiar({ herrajes: { ...g.herrajes, [k]: !g.herrajes[k] } })} className={chip(g.herrajes[k])}>{g.herrajes[k] ? '✓ ' : ''}{t}</button>)}</div>
      <div><span className={etiqueta}>Corredera de los cajones</span>
        <div className="flex gap-1.5">{([['full', 'Full extensión'], ['oculta', 'Oculta']] as const).map(([k, t]) => <button key={k} onClick={() => cambiar({ corredera: k })} className={chip(g.corredera === k)}>{t}</button>)}</div></div>
      <button onClick={() => cambiar({ costadosCortos: !g.costadosCortos })} className={chip(g.costadosCortos)} title="Con puente en L de melamina corrido entre varios bajos: los costados internos van 80 mm más cortos y no se les hace la caja.">{g.costadosCortos ? '✓ ' : ''}Costados internos más cortos</button>
    </div>
  </div>
);

const PestanaGamas: React.FC = () => {
  const [a, cambiar] = useAjustes();
  const set = (id: string, p: Partial<Gama>) => cambiar(x => ({ ...x, gamas: x.gamas.map(g => (g.id === id ? { ...g, ...p } : g)) }));
  return (
    <div className="space-y-5">
      <p className="text-xs text-slate-500">Cada gama es una configuración lista para aplicar a un diseño: calibre, colores y herrajes. Al empezar un diseño se te pregunta cuál usar.</p>
      <datalist id="colores-gama">{CATALOGO.map(c => <option key={c.nombre} value={c.nombre} />)}</datalist>
      {FAMILIAS.map(f => {
        const gamas = a.gamas.filter(g => g.familia === f.id);
        return (
          <div key={f.id} className={tarjeta}>
            <div className="flex items-center justify-between gap-2">
              <div className="text-base font-semibold tracking-tight text-slate-900">{f.nombre}</div>
              <button onClick={() => cambiar(x => ({ ...x, gamas: [...x.gamas, gamaNueva(f.id, x.gamas)] }))} className="rounded-xl px-3 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white transition-colors">+ Agregar {f.nombre.toLowerCase()}</button>
            </div>
            {gamas.map(g => <TarjetaGama key={g.id} g={g} cambiar={p => set(g.id, p)} quitar={gamas.length > 1 ? () => cambiar(x => ({ ...x, gamas: x.gamas.filter(y => y.id !== g.id) })) : undefined} />)}
          </div>
        );
      })}
    </div>
  );
};

/** Achica una imagen subida a un lado máximo y la devuelve como data URL */
const reducirImagen = (f: File, lado: number, tipo = 'image/png'): Promise<string | null> => new Promise(res => {
  const l = new FileReader();
  l.onload = () => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, lado / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL(tipo, 0.9));
    };
    img.onerror = () => res(null);
    img.src = String(l.result);
  };
  l.onerror = () => res(null);
  l.readAsDataURL(f);
});
/** Color promedio de una imagen (para sacar el tono de un color de tablero desde su foto) */
const colorPromedio = (f: File): Promise<string | null> => new Promise(res => {
  const l = new FileReader();
  l.onload = () => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = 24; c.height = 24;
      const x = c.getContext('2d')!; x.drawImage(img, 0, 0, 24, 24);
      const d = x.getImageData(0, 0, 24, 24).data; let r = 0, g = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
      const n = d.length / 4, h = (v: number) => Math.round(v / n).toString(16).padStart(2, '0');
      res(`#${h(r)}${h(g)}${h(b)}`);
    };
    img.onerror = () => res(null);
    img.src = String(l.result);
  };
  l.onerror = () => res(null);
  l.readAsDataURL(f);
});

const PestanaColores: React.FC = () => {
  const [a, cambiar] = useAjustes();
  const [nombre, setNombre] = useState(''), [hex, setHex] = useState('#b08a5e'), [veta, setVeta] = useState(false), [aviso, setAviso] = useState('');
  const existe = (n: string) => CATALOGO.some(c => c.nombre.toLowerCase() === n.trim().toLowerCase());
  const agregar = () => {
    const n = nombre.trim();
    if (!n) { setAviso('Ponle un nombre al color.'); return; }
    if (existe(n)) { setAviso('Ya hay un color con ese nombre.'); return; }
    cambiar(x => ({ ...x, coloresPropios: [...x.coloresPropios, { nombre: n, hex, veta }] }));
    setNombre(''); setAviso('');
  };
  const desdeFoto = async (f?: File | null) => { if (!f) return; const h = await colorPromedio(f); if (h) setHex(h); else setAviso('No se pudo leer la imagen.'); };
  const ocultos = catalogoOriginal().filter(c => a.coloresOcultos.some(o => o.toLowerCase() === c.nombre.toLowerCase()));
  return (
    <div className="space-y-5">
      <div className={tarjeta}>
        <div className="text-base font-semibold tracking-tight text-slate-900">Subir un color</div>
        <p className="text-xs text-slate-500">Escoge el tono o sube la foto del tablero: la app toma su color promedio. Después aparece en las gamas y en los diseños.</p>
        <div className="grid sm:grid-cols-[1fr_auto_auto] gap-3 items-end">
          <label className="block"><span className={etiqueta}>Nombre</span><input value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Ej: Roble ceniza" className={campo} /></label>
          <label className="block"><span className={etiqueta}>Tono</span><input type="color" value={hex} onChange={e => setHex(e.target.value)} className="h-10 w-16 rounded-xl border border-slate-200 bg-white p-1 cursor-pointer" /></label>
          <label className="block"><span className={etiqueta}>O desde una foto</span><input type="file" accept="image/*" onChange={e => { desdeFoto(e.target.files?.[0]); e.target.value = ''; }} className="text-xs text-slate-600 file:mr-2 file:rounded-lg file:border file:border-slate-200 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-medium" /></label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={() => setVeta(v => !v)} className={chip(veta)}>{veta ? '✓ ' : ''}Con veta de madera</button>
          <button onClick={agregar} className="rounded-xl px-4 py-2 text-sm font-medium bg-slate-900 hover:bg-slate-800 text-white transition-colors">Agregar color</button>
          {aviso && <span className="text-xs font-medium text-rose-600">{aviso}</span>}
        </div>
      </div>

      <div className={tarjeta}>
        <div className="text-base font-semibold tracking-tight text-slate-900">Mis colores · {a.coloresPropios.length}</div>
        {a.coloresPropios.length === 0 && <div className="text-xs text-slate-500">Aún no has subido colores.</div>}
        <div className="grid sm:grid-cols-2 gap-2">
          {a.coloresPropios.map(c => (
            <div key={c.nombre} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2">
              <span className="w-7 h-7 rounded-md border border-slate-300 shrink-0" style={{ background: c.hex }} />
              <span className="flex-1 min-w-0 text-sm font-semibold text-slate-900 truncate">{c.nombre}</span>
              <button onClick={() => cambiar(x => ({ ...x, coloresPropios: x.coloresPropios.map(y => (y.nombre === c.nombre ? { ...y, veta: !y.veta } : y)) }))} className={chip(!!c.veta)}>Veta</button>
              <button onClick={() => cambiar(x => ({ ...x, coloresPropios: x.coloresPropios.filter(y => y.nombre !== c.nombre) }))} className="text-xs font-medium text-rose-600 px-1" aria-label={`Eliminar ${c.nombre}`}>Eliminar</button>
            </div>
          ))}
        </div>
      </div>

      <div className={tarjeta}>
        <div className="text-base font-semibold tracking-tight text-slate-900">Catálogo</div>
        <p className="text-xs text-slate-500">Quita los colores que no trabajas: dejan de aparecer en las listas. Siempre puedes volver a ponerlos.</p>
        <div className="flex flex-wrap gap-2">
          {CATALOGO.filter(c => c.grupo !== 'Mis colores').map(c => (
            <span key={c.nombre} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white pl-1.5 pr-2 py-1 text-xs font-medium text-slate-700">
              <span className="w-4 h-4 rounded-full border border-slate-300" style={{ background: c.hex }} />{c.nombre}
              {c.nombre !== 'Blanco' && <button onClick={() => cambiar(x => ({ ...x, coloresOcultos: [...x.coloresOcultos, c.nombre] }))} className="text-slate-400 hover:text-rose-600" aria-label={`Quitar ${c.nombre}`}>×</button>}
            </span>
          ))}
        </div>
        {ocultos.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="text-xs font-semibold text-slate-900">Quitados · {ocultos.length}</div>
            <div className="flex flex-wrap gap-2">
              {ocultos.map(c => (
                <button key={c.nombre} onClick={() => cambiar(x => ({ ...x, coloresOcultos: x.coloresOcultos.filter(o => o.toLowerCase() !== c.nombre.toLowerCase()) }))} className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-slate-300 bg-slate-50 pl-1.5 pr-2.5 py-1 text-xs font-medium text-slate-500 hover:text-indigo-600">
                  <span className="w-4 h-4 rounded-full border border-slate-300" style={{ background: c.hex }} />{c.nombre} · volver a poner
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const PestanaCuenta: React.FC = () => {
  const [a, cambiar] = useAjustes();
  const p = usePerfilCostos(true);
  const [correo, setCorreo] = useState<string | null | undefined>(undefined);
  const [aviso, setAviso] = useState('');
  useEffect(() => { sesionActual().then(s => setCorreo(s?.user.email ?? null)).catch(() => setCorreo(null)); }, []);
  // los planos leen el nombre de la empresa con esta clave
  useEffect(() => { if (p.cargado) { try { localStorage.setItem('modully-empresa', p.empresa.nombre); } catch { /* nada */ } } }, [p.cargado, p.empresa.nombre]);
  const cuenta = (c: Partial<typeof a.cuenta>) => cambiar(x => ({ ...x, cuenta: { ...x.cuenta, ...c } }));
  const subirLogo = async (f?: File | null) => {
    if (!f) return;
    const d = await reducirImagen(f, 400);
    if (d) { cuenta({ logo: d }); setAviso(''); } else setAviso('No se pudo leer la imagen.');
  };
  return (
    <div className="space-y-5">
      <div className={tarjeta}>
        <div className="text-base font-semibold tracking-tight text-slate-900">Tus datos</div>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="block"><span className={etiqueta}>Nombre</span><input value={a.cuenta.nombre} onChange={e => cuenta({ nombre: e.target.value })} className={campo} autoComplete="name" /></label>
          <label className="block"><span className={etiqueta}>Teléfono</span><input value={a.cuenta.telefono} onChange={e => cuenta({ telefono: e.target.value })} className={campo} autoComplete="tel" /></label>
          <label className="block sm:col-span-2"><span className={etiqueta}>Correo de la cuenta</span>
            <input value={correo ?? ''} readOnly placeholder={correo === null ? 'Sin sesión: entra para guardar en tu cuenta' : ''} className={`${campo} bg-slate-50 text-slate-500`} /></label>
        </div>
      </div>

      <div className={tarjeta}>
        <div className="text-base font-semibold tracking-tight text-slate-900">Logo de la empresa</div>
        <p className="text-xs text-slate-500">Sale en los planos y en los documentos del proyecto.</p>
        <div className="flex flex-wrap items-center gap-4">
          <div className="h-20 w-32 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center overflow-hidden">
            {a.cuenta.logo ? <img src={a.cuenta.logo} alt="Logo de la empresa" className="max-h-full max-w-full object-contain" /> : <span className="text-[11px] text-slate-400">Sin logo</span>}
          </div>
          <div className="space-y-2">
            <input type="file" accept="image/*" onChange={e => { subirLogo(e.target.files?.[0]); e.target.value = ''; }} className="text-xs text-slate-600 file:mr-2 file:rounded-lg file:border file:border-slate-200 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-medium" />
            {a.cuenta.logo && <button onClick={() => cuenta({ logo: null })} className="block text-xs font-medium text-rose-600">Quitar logo</button>}
            {aviso && <div className="text-xs font-medium text-rose-600">{aviso}</div>}
          </div>
        </div>
      </div>

      <div className={tarjeta}>
        <div className="text-base font-semibold tracking-tight text-slate-900">Tu empresa <span className="text-xs font-normal text-slate-400">· sale en la cotización</span></div>
        {p.cargado ? <FormEmpresa empresa={p.empresa} setEmpresa={p.setEmpresa} /> : <div className="text-sm text-slate-400">Cargando…</div>}
        {p.estado && <div className="text-xs text-slate-500">{p.estado}</div>}
      </div>
    </div>
  );
};

export const Configuracion: React.FC = () => {
  const [pestana, setPestana] = useState<Pestana>('gamas');
  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-slate-50 px-6 py-6 pb-12">
      <div className="max-w-4xl mx-auto space-y-5">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Configuración</h2>
          <p className="text-sm text-slate-500 mt-1">Tus gamas de trabajo, tus costos, tu cuenta y tus colores. Se guardan en tu cuenta y rigen para todos los proyectos.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {PESTANAS.map(([k, t]) => <button key={k} onClick={() => setPestana(k)} className={`rounded-xl px-4 py-2 text-sm border transition-colors ${pestana === k ? 'text-indigo-600 bg-indigo-50 border-indigo-200 font-semibold' : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200 font-medium'}`}>{t}</button>)}
        </div>
        {pestana === 'gamas' && <PestanaGamas />}
        {pestana === 'costos' && <CostosGenerales />}
        {pestana === 'cuenta' && <PestanaCuenta />}
        {pestana === 'colores' && <PestanaColores />}
      </div>
    </div>
  );
};

/** Pregunta con qué gama se trabaja el diseño nuevo (calibres, colores y herrajes quedan listos en el diseño) */
export const ElegirGama: React.FC<{ onElegir: (g: Gama | null) => void; onCancelar: () => void }> = ({ onElegir, onCancelar }) => {
  const [a] = useAjustes();
  return (
    <div className="fixed inset-0 z-[1000] bg-slate-900/40 flex items-center justify-center p-4" onClick={onCancelar}>
      <div className="w-full max-w-md max-h-[85vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-slate-200 p-5 space-y-3" onClick={e => e.stopPropagation()}>
        <div>
          <div className="text-base font-semibold tracking-tight text-slate-900">¿Con qué gama vas a trabajar?</div>
          <div className="text-xs text-slate-500 mt-0.5">El diseño parte con los calibres, colores y herrajes de la gama. Después los puedes ajustar en este diseño.</div>
        </div>
        {FAMILIAS.map(f => a.gamas.filter(g => g.familia === f.id).map(g => (
          <button key={g.id} onClick={() => onElegir(g)} className="w-full text-left rounded-xl border-2 border-slate-200 hover:border-indigo-400 bg-white px-3 py-2 transition-colors">
            <div className="text-sm font-semibold text-slate-900">{g.nombre}</div>
            <div className="text-[11px] text-slate-500">Estructura {g.calibreEstructura} mm{g.colorEstructura ? ` · ${g.colorEstructura}` : ''} · Fachada {g.calibreFachada} mm{g.colorFachada ? ` · ${g.colorFachada}` : ''}</div>
          </button>
        )))}
        <div className="flex gap-2 pt-1">
          <button onClick={() => onElegir(null)} className="flex-1 rounded-xl px-3 py-2 text-xs font-medium bg-white hover:bg-slate-50 border border-slate-200 text-slate-700">Sin gama</button>
          <button onClick={onCancelar} className="rounded-xl px-3 py-2 text-xs font-medium text-slate-500">Cancelar</button>
        </div>
      </div>
    </div>
  );
};

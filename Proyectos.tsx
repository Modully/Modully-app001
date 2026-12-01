import React, { useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { SECTIONS, SectionId } from './sections';
import { VisorDocumento } from './VisorDocumento';
import {
  Documento, DocumentoNuevo, borrarDocumento, enlaceDocumento, listarDocumentos, subirDocumentos,
  DisenoGuardado, Proyecto, ajustarDiseno, alCambiarSesion, borrarDiseno, borrarProyecto, crearProyecto, entrar, guardarDiseno,
  listarDisenos, listarProyectos, nubeConfigurada, registrarse, salir, sesionActual,
} from './nube';

/**
 * Proyectos: la cuenta del usuario y sus proyectos de cliente, cada uno con los diseños guardados (cocina, closet…).
 * "Guardar el diseño actual" sube el diseño que está abierto; "Abrir" lo vuelve a cargar en la app.
 */

/** Producto del proyecto que está abierto en Diseño (ahí se aprueba y se guardan render y fotos) */
export interface ProductoActivo { id: string; nombre: string; proyectoId: string; cliente: string; aprobado?: boolean }

const campo = 'w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-indigo-500';
const fecha = (s: string) => new Date(s).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const Acceso: React.FC = () => {
  const [modo, setModo] = useState<'entrar' | 'crear'>('entrar');
  const [correo, setCorreo] = useState(''); const [clave, setClave] = useState(''); const [nombre, setNombre] = useState('');
  const [estado, setEstado] = useState<{ cargando?: boolean; error?: string; aviso?: string }>({});
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault(); setEstado({ cargando: true });
    try {
      if (modo === 'entrar') { await entrar(correo, clave); setEstado({}); }
      else {
        const conSesion = await registrarse(correo, clave, nombre);
        setEstado(conSesion ? {} : { aviso: 'Cuenta creada. Te llegó un correo de Supabase: abre el enlace para confirmarla y después entra aquí.' });
        if (!conSesion) setModo('entrar');
      }
    } catch (err) { setEstado({ error: err instanceof Error ? err.message : String(err) }); }
  };
  return (
    <form onSubmit={enviar} className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-3 max-w-md">
      <div className="flex gap-2">
        {(['entrar', 'crear'] as const).map(m => (
          <button type="button" key={m} onClick={() => { setModo(m); setEstado({}); }} className={`flex-1 rounded-xl px-3 py-2 text-xs border transition-colors ${modo === m ? 'text-indigo-600 bg-indigo-50 border-indigo-200 font-semibold' : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200 font-medium'}`}>
            {m === 'entrar' ? 'Entrar' : 'Crear cuenta'}
          </button>
        ))}
      </div>
      {modo === 'crear' && <label className="block"><span className="text-xs font-medium text-slate-600 block mb-1">Nombre o empresa</span><input value={nombre} onChange={e => setNombre(e.target.value)} className={campo} autoComplete="organization" /></label>}
      <label className="block"><span className="text-xs font-medium text-slate-600 block mb-1">Correo</span><input type="email" required value={correo} onChange={e => setCorreo(e.target.value)} className={campo} autoComplete="email" /></label>
      <label className="block"><span className="text-xs font-medium text-slate-600 block mb-1">Contraseña</span><input type="password" required minLength={6} value={clave} onChange={e => setClave(e.target.value)} className={campo} autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} /></label>
      {estado.error && <div className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{estado.error}</div>}
      {estado.aviso && <div className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">{estado.aviso}</div>}
      <button disabled={estado.cargando} className="w-full rounded-xl px-4 py-2.5 text-sm font-medium bg-slate-900 hover:bg-slate-800 text-white disabled:opacity-50 transition-colors">{estado.cargando ? 'Un momento…' : modo === 'entrar' ? 'Entrar' : 'Crear cuenta'}</button>
    </form>
  );
};

export const Proyectos: React.FC<{
  seccion: SectionId;                       // producto abierto en la app
  diseñoActual: () => unknown;              // el diseño que está abierto (para guardarlo)
  documentos: (nombre: string, cliente: string, nuevo: boolean) => DocumentoNuevo[]; // documentos que genera el diseño abierto
  nuevoTrigger?: number;
  onProductoActivo: (p: ProductoActivo | null) => void;
  onAbrir: (seccion: SectionId, datos: unknown, producto: ProductoActivo) => void;
  disenoVacio: (seccion: SectionId) => unknown;   // diseño en blanco del producto (valores normales, sin nada del diseño anterior)
  hayDisenoAbierto: boolean;                      // hay un diseño con módulos abierto: se puede agregar tal cual
  onEmpezar: (modo: 'cero' | 'boceto', producto: ProductoActivo, seccion: SectionId) => void; // empezar un producto de cero o desde un boceto
  avance?: { producto: string; modulos: number; boceto: boolean } | null; // lo que se adelantó sin guardar en un proyecto (con o sin sesión)
  onGuardarAvance?: () => void;                    // abre el diálogo para guardar ese avance en un proyecto
}> = ({ seccion, diseñoActual, documentos, nuevoTrigger, onProductoActivo, onAbrir, disenoVacio, hayDisenoAbierto, onEmpezar, avance, onGuardarAvance }) => {
  const clienteInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!nuevoTrigger) return;
    clienteInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    clienteInputRef.current?.focus();
  }, [nuevoTrigger]);
  const [docs, setDocs] = useState<Record<string, Documento[] | undefined>>({}); // documentos de cada producto (al desplegarlos)
  const [verDocs, setVerDocs] = useState<string | null>(null);
  // confirmación dentro de la página (las ventanitas del navegador no aparecen en algunos visores, como el panel de la app)
  const [confirmar, setConfirmar] = useState<{ texto: string; accion: () => void } | null>(null);
  const pedir = (texto: string, accion: () => void) => setConfirmar({ texto, accion });
  const [viendo, setViendo] = useState<Documento | null>(null); // documento abierto en el visor (dentro de la app, no en otra pestaña)
  const cargarDocs = async (id: string) => { const l = await listarDocumentos(id); setDocs(x => ({ ...x, [id]: l })); };
  const TIPO_DOC: Record<string, string> = { listado: 'Listado de corte (Excel)', laminas: 'Láminas', planos: 'Planos de ensamble', render: 'Render', foto_ia: 'Foto con IA', espacio: 'Foto del espacio', referencia: 'Referencia del render', boceto: 'Boceto', notas: 'Notas del boceto', cotizacion: 'Cotización' };
  const [sesion, setSesion] = useState<Session | null>(null);
  const [listo, setListo] = useState(false);
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [disenos, setDisenos] = useState<DisenoGuardado[]>([]);
  const [nuevo, setNuevo] = useState({ cliente: '', nombre: '' });
  const [nuevoProd, setNuevoProd] = useState({ nombre: '', ubicacion: '', cantidad: 1 }); // producto que se agrega al proyecto
  const [eligiendo, setEligiendo] = useState<DisenoGuardado | null>(null); // producto vacío que se abre: se elige cómo empezar
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});

  useEffect(() => { sesionActual().then(s => { setSesion(s); setListo(true); }); return alCambiarSesion(setSesion); }, []);
  const cargar = async () => { try { setProyectos(await listarProyectos()); } catch (e) { setMsg({ error: e instanceof Error ? e.message : String(e) }); } };
  useEffect(() => { if (sesion) cargar(); else { setProyectos([]); setAbierto(null); } }, [sesion?.user.id]);
  useEffect(() => { if (abierto) listarDisenos(abierto).then(setDisenos).catch(e => setMsg({ error: e.message })); else setDisenos([]); }, [abierto]);
  const intentar = async (f: () => Promise<void>) => { setMsg({}); try { await f(); } catch (e) { setMsg({ error: e instanceof Error ? e.message : String(e) }); } };

  if (!nubeConfigurada) return <div className="text-sm font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-2xl p-4">Falta configurar Supabase en el archivo .env.local.</div>;
  if (!listo) return <div className="text-sm font-medium text-slate-400">Cargando…</div>;
  // lo adelantado sin cuenta ni proyecto no se pierde: queda en este navegador y, al entrar, se guarda en un proyecto con un clic
  const bannerAvance = avance ? (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
      <div className="min-w-0 mr-auto">
        <div className="text-sm font-semibold text-amber-900">Tienes un avance sin guardar en un proyecto</div>
        <div className="text-xs text-amber-800">{avance.producto}{avance.modulos > 0 ? ` con ${avance.modulos} ${avance.modulos === 1 ? 'módulo' : 'módulos'}` : ''}{avance.boceto ? `${avance.modulos > 0 ? ' y' : ' con'} tu boceto y sus notas` : ''}. {sesion ? 'Guárdalo para no perderlo.' : 'Se conserva en este navegador; cuando entres con tu cuenta podrás guardarlo en un proyecto.'}</div>
      </div>
      {sesion && onGuardarAvance && <button onClick={onGuardarAvance} className="rounded-xl px-4 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white transition-colors">Guardar mi avance en un proyecto</button>}
    </div>
  ) : null;
  if (!sesion) return (
    <div className="space-y-3">
      {bannerAvance}
      <p className="text-sm text-slate-500 max-w-md">Entra con tu cuenta para guardar tus diseños por proyecto y abrirlos desde cualquier computador. Lo que ya adelantaste no se borra al entrar.</p>
      <Acceso />
    </div>
  );

  const proyecto = proyectos.find(p => p.id === abierto);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
        <span>Sesión: <span className="font-semibold text-slate-900">{sesion.user.email}</span></span>
        <button onClick={() => salir()} className="rounded-xl px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-medium transition-colors">Salir</button>
      </div>
      {bannerAvance}
      {viendo && <VisorDocumento doc={viendo} onCerrar={() => setViendo(null)} />}
      {confirmar && (
        <div className="fixed inset-0 z-[300] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setConfirmar(null)}>
          <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xl p-5 max-w-sm w-full space-y-4" onClick={e => e.stopPropagation()}>
            <div className="text-sm font-semibold text-slate-900">{confirmar.texto}</div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirmar(null)} className="rounded-xl px-4 py-2 text-xs font-medium bg-white hover:bg-slate-50 border border-slate-200 text-slate-700">Cancelar</button>
              <button onClick={() => { const f = confirmar.accion; setConfirmar(null); f(); }} className="rounded-xl px-4 py-2 text-xs font-medium bg-rose-600 hover:bg-rose-700 text-white">Sí, seguir</button>
            </div>
          </div>
        </div>
      )}
      {eligiendo && (() => {
        const pr = proyectos.find(p => p.id === eligiendo.proyecto_id);
        const prod: ProductoActivo = { id: eligiendo.id, nombre: eligiendo.nombre, proyectoId: eligiendo.proyecto_id, cliente: pr?.cliente ?? '', aprobado: !!eligiendo.aprobado_at };
        const sec = eligiendo.seccion as SectionId;
        const opcion = 'w-full text-left rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50 px-4 py-3 transition-colors';
        return (
          <div className="fixed inset-0 z-[300] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setEligiendo(null)}>
            <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xl p-5 max-w-sm w-full space-y-3" onClick={e => e.stopPropagation()}>
              <div>
                <div className="text-sm font-semibold text-slate-900">¿Cómo quieres empezar «{eligiendo.nombre}»?</div>
                <div className="text-xs text-slate-500 mt-0.5">Este producto aún no tiene módulos.</div>
              </div>
              <button className={opcion} onClick={() => { setEligiendo(null); onEmpezar('cero', prod, sec); }}>
                <div className="text-sm font-semibold text-slate-900">Diseñar desde cero</div>
                <div className="text-xs text-slate-500">Eliges la forma y las medidas del espacio y la app modula.</div>
              </button>
              <button className={opcion} onClick={() => { setEligiendo(null); onEmpezar('boceto', prod, sec); }}>
                <div className="text-sm font-semibold text-slate-900">Desde un boceto</div>
                <div className="text-xs text-slate-500">Subes la foto de tu boceto y la app lee las medidas.</div>
              </button>
              <div className="flex items-center justify-between pt-1">
                <button className="text-xs font-medium text-slate-500 hover:text-slate-800" onClick={() => { setEligiendo(null); onAbrir(sec, eligiendo.datos, prod); }}>Abrir como está</button>
                <button className="text-xs font-medium text-slate-500 hover:text-slate-800" onClick={() => setEligiendo(null)}>Cancelar</button>
              </div>
            </div>
          </div>
        );
      })()}
      {msg.error && <div className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{msg.error}</div>}
      {msg.ok && <div className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">{msg.ok}</div>}

      {/* nuevo proyecto */}
      <form className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3 items-end"
        onSubmit={e => { e.preventDefault(); intentar(async () => { const p = await crearProyecto(nuevo.cliente.trim(), nuevo.nombre.trim()); setNuevo({ cliente: '', nombre: '' }); await cargar(); setAbierto(p.id); }); }}>
        <label className="block"><span className="text-xs font-medium text-slate-600 block mb-1">Cliente</span><input ref={clienteInputRef} required value={nuevo.cliente} onChange={e => setNuevo(n => ({ ...n, cliente: e.target.value }))} className={campo} /></label>
        <label className="block"><span className="text-xs font-medium text-slate-600 block mb-1">Proyecto u obra</span><input value={nuevo.nombre} onChange={e => setNuevo(n => ({ ...n, nombre: e.target.value }))} placeholder="Apto 301, casa campestre…" className={campo} /></label>
        <button className="rounded-xl px-4 py-2 text-sm font-medium bg-slate-900 hover:bg-slate-800 text-white transition-colors">Nuevo proyecto</button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-4">
        {/* lista de proyectos */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden divide-y divide-slate-100 self-start">
          {proyectos.length === 0 && <div className="p-4 text-xs text-slate-400">Aún no tienes proyectos.</div>}
          {proyectos.map(p => (
            <button key={p.id} onClick={() => setAbierto(p.id)} className={`w-full text-left px-4 py-3 transition-colors ${p.id === abierto ? 'bg-indigo-50 text-indigo-600 border-l-2 border-indigo-600' : 'hover:bg-slate-50 text-slate-700'}`}>
              <div className={`text-sm font-semibold truncate ${p.id === abierto ? 'text-indigo-600' : 'text-slate-900'}`}>{p.cliente || 'Sin cliente'}</div>
              <div className={`text-xs truncate ${p.id === abierto ? 'text-indigo-500' : 'text-slate-400'}`}>{p.nombre || 'Sin nombre'} · {fecha(p.updated_at)}</div>
            </button>
          ))}
        </div>

        {/* diseños del proyecto */}
        {proyecto ? (() => {
          // el proyecto se organiza por producto: cada producto guardado lleva su diseño, dónde va y cuántas unidades
          const porTipo = (Object.keys(SECTIONS) as SectionId[]).map(t => ({ t, items: disenos.filter(d => d.seccion === t) })).filter(g => g.items.length);
          const unidades = disenos.reduce((a, d) => a + (d.cantidad ?? 1), 0);
          const cambiarCant = (d: DisenoGuardado, n: number) => {
            const c = Math.max(1, Math.min(999, Math.round(n) || 1));
            setDisenos(ds => ds.map(x => (x.id === d.id ? { ...x, cantidad: c } : x)));
            intentar(() => ajustarDiseno(d.id, { cantidad: c }));
          };
          return (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
            <div className="flex flex-wrap items-baseline gap-2">
              <div className="mr-auto">
                <div className="text-base font-semibold tracking-tight text-slate-900">{proyecto.cliente}{proyecto.nombre ? ` · ${proyecto.nombre}` : ''}</div>
                <div className="text-xs text-slate-500">{disenos.length} {disenos.length === 1 ? 'producto' : 'productos'} · {unidades} {unidades === 1 ? 'unidad' : 'unidades'}</div>
              </div>
              <button onClick={() => { pedir(`¿Borrar el proyecto de ${proyecto.cliente} con todos sus productos? No se puede deshacer.`, () => intentar(async () => { for (const d of disenos) for (const doc of await listarDocumentos(d.id)) await borrarDocumento(doc); await borrarProyecto(proyecto.id); setAbierto(null); await cargar(); setMsg({ ok: `Se borró el proyecto de ${proyecto.cliente}.` }); })); }} className="text-xs font-medium text-rose-600 hover:text-rose-700">Borrar proyecto</button>
            </div>

            {/* resumen por tipo de producto */}
            {porTipo.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {porTipo.map(g => <span key={g.t} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">{SECTIONS[g.t].name} × {g.items.reduce((a, d) => a + (d.cantidad ?? 1), 0)}</span>)}
              </div>
            )}

            {/* agregar el diseño abierto como producto del proyecto */}
            <form className="grid grid-cols-2 md:grid-cols-[1.2fr_1.2fr_90px_auto] gap-2 items-end bg-indigo-50/70 border border-indigo-200 rounded-2xl p-3.5"
              onSubmit={e => { e.preventDefault(); intentar(async () => {
                const nombre = nuevoProd.nombre.trim() || SECTIONS[seccion].name;
                const d = await guardarDiseno(proyecto.id, seccion, nombre, diseñoActual(), undefined, { cantidad: nuevoProd.cantidad, ubicacion: nuevoProd.ubicacion.trim() });
                // solo se guarda el diseño (y la foto del boceto, si se armó desde uno); los documentos se crean al aprobar el diseño
                await subirDocumentos(d.id, documentos(nombre, proyecto.cliente, true).filter(x => x.tipo === 'boceto' || x.tipo === 'notas'));
                onProductoActivo({ id: d.id, nombre, proyectoId: proyecto.id, cliente: proyecto.cliente });
                setNuevoProd({ nombre: '', ubicacion: '', cantidad: 1 }); setDisenos(await listarDisenos(proyecto.id)); await cargar();
                setMsg({ ok: `Se agregó ${nombre} (${SECTIONS[seccion].name}) × ${nuevoProd.cantidad}. Cuando el diseño esté listo, pulsa "Aprobar diseño" en Diseño 3D para crear sus documentos.` });
              }); }}>
              <div className="col-span-2 md:col-span-4 text-xs font-semibold text-indigo-600">Agregar un producto al proyecto: {SECTIONS[seccion].name}</div>
              <label className="block"><span className="text-xs font-medium text-slate-600 block mb-1">Nombre</span>
                <input value={nuevoProd.nombre} onChange={e => setNuevoProd(x => ({ ...x, nombre: e.target.value }))} placeholder={SECTIONS[seccion].name} className={campo} /></label>
              <label className="block"><span className="text-xs font-medium text-slate-600 block mb-1">Dónde va</span>
                <input value={nuevoProd.ubicacion} onChange={e => setNuevoProd(x => ({ ...x, ubicacion: e.target.value }))} placeholder="Alcoba principal, apto 301…" className={campo} /></label>
              <label className="block"><span className="text-xs font-medium text-slate-600 block mb-1">Cantidad</span>
                <input type="number" min={1} max={999} value={nuevoProd.cantidad} onChange={e => setNuevoProd(x => ({ ...x, cantidad: Math.max(1, Math.min(999, parseInt(e.target.value, 10) || 1)) }))} className={campo} /></label>
              <div className="col-span-2 md:col-span-4 flex flex-wrap gap-2 pt-1">
                {/* con un avance abierto (adelantado antes de entrar o de elegir proyecto), lo principal es guardarlo aquí; empezar otro lo reemplaza y se confirma */}
                {hayDisenoAbierto && <button className="rounded-xl px-4 py-2 text-sm font-medium bg-slate-900 hover:bg-slate-800 text-white transition-colors" title="Guarda en este proyecto lo que ya adelantaste (con tu boceto y sus notas)">Usar mi avance</button>}
                {([['cero', 'Diseñar desde cero'], ['boceto', 'Desde un boceto']] as const).map(([modo, t], i) => {
                  const crear = () => intentar(async () => {
                    const nombre = nuevoProd.nombre.trim() || SECTIONS[seccion].name;
                    const d = await guardarDiseno(proyecto.id, seccion, nombre, disenoVacio(seccion), undefined, { cantidad: nuevoProd.cantidad, ubicacion: nuevoProd.ubicacion.trim() });
                    setNuevoProd({ nombre: '', ubicacion: '', cantidad: 1 }); setDisenos(await listarDisenos(proyecto.id)); await cargar();
                    onEmpezar(modo, { id: d.id, nombre, proyectoId: proyecto.id, cliente: proyecto.cliente }, seccion);
                  });
                  return (
                    <button key={modo} type="button"
                      onClick={() => (hayDisenoAbierto ? pedir('Tienes un avance sin guardar. Empezar otro producto lo reemplaza en pantalla. ¿Seguir sin guardarlo?', crear) : crear())}
                      className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${i === 0 && !hayDisenoAbierto ? 'bg-slate-900 hover:bg-slate-800 text-white' : 'bg-white hover:bg-slate-50 border border-slate-200 text-slate-800'}`}>{t}</button>
                  );
                })}
              </div>
            </form>

            {disenos.length === 0 && <div className="text-xs text-slate-400">Este proyecto aún no tiene productos. Arma uno en Diseño 3D (o en Boceto) y agrégalo aquí.</div>}

            {/* productos agrupados por tipo */}
            {porTipo.map(g => (
              <div key={g.t} className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-500">{SECTIONS[g.t].name}</div>
                <div className="rounded-2xl border border-slate-200/80 divide-y divide-slate-100">
                  {g.items.map(d => (
                    <div key={d.id} className="flex flex-wrap items-center gap-2 px-3.5 py-2.5">
                      <div className="mr-auto min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">{d.nombre}</div>
                        <div className="text-xs text-slate-500">{d.ubicacion ? `${d.ubicacion} · ` : ''}actualizado {fecha(d.updated_at)}
                          {' · '}{d.aprobado_at ? <span className="text-emerald-700 font-medium">aprobado {fecha(d.aprobado_at)}</span> : <span className="text-amber-700 font-medium">sin aprobar</span>}</div>
                      </div>
                      <div className="flex items-center rounded-xl border border-slate-200 overflow-hidden bg-white" title="Cantidad de unidades de este producto">
                        <button onClick={() => cambiarCant(d, (d.cantidad ?? 1) - 1)} className="px-2.5 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50">−</button>
                        <span className="w-9 text-center text-xs font-semibold text-slate-900">{d.cantidad ?? 1}</span>
                        <button onClick={() => cambiarCant(d, (d.cantidad ?? 1) + 1)} className="px-2.5 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50">+</button>
                      </div>
                      <button onClick={() => { setVerDocs(v => (v === d.id ? null : d.id)); if (verDocs !== d.id) intentar(() => cargarDocs(d.id)); }} className={`rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors ${verDocs === d.id ? 'border-indigo-200 text-indigo-600 bg-indigo-50' : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'}`}>Documentos</button>
                      <button onClick={() => {
                        // un producto de cocina sin módulos: se pregunta cómo empezar (de cero o desde un boceto) en vez de abrir una pantalla vacía
                        const mods = (d.datos as { modules?: unknown[] } | null)?.modules;
                        if (d.seccion === 'cocinas' && Array.isArray(mods) && mods.length === 0) { setEligiendo(d); return; }
                        onAbrir(d.seccion as SectionId, d.datos, { id: d.id, nombre: d.nombre, proyectoId: proyecto.id, cliente: proyecto.cliente, aprobado: !!d.aprobado_at });
                      }} className="rounded-xl px-3 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white transition-colors">Abrir</button>
                      <button onClick={() => { pedir(`¿Reemplazar el diseño de "${d.nombre}" con el que está abierto (${SECTIONS[seccion].name})? La cantidad y la ubicación se conservan.`, () => intentar(async () => { await guardarDiseno(proyecto.id, seccion, d.nombre, diseñoActual(), d.id); onProductoActivo({ id: d.id, nombre: d.nombre, proyectoId: proyecto.id, cliente: proyecto.cliente }); setDisenos(await listarDisenos(proyecto.id)); setMsg({ ok: `Se actualizó "${d.nombre}". Queda sin aprobar: apruébalo en Diseño 3D para rehacer sus documentos.` }); })); }} className="rounded-xl px-3 py-1.5 text-xs font-medium bg-white hover:bg-slate-50 border border-slate-200 text-slate-700">Reemplazar</button>
                      <button onClick={() => { pedir(`¿Quitar "${d.nombre}" del proyecto con sus documentos? No se puede deshacer.`, () => intentar(async () => { for (const doc of await listarDocumentos(d.id)) await borrarDocumento(doc); await borrarDiseno(d.id); setDisenos(await listarDisenos(proyecto.id)); })); }} className="text-xs font-medium text-rose-600 hover:text-rose-700 px-1">Quitar</button>
                      {verDocs === d.id && (
                        <div className="w-full bg-slate-50 rounded-xl p-3 space-y-1.5 mt-1">
                          {!docs[d.id] && <div className="text-xs text-slate-400">Cargando…</div>}
                          {docs[d.id]?.length === 0 && <div className="text-xs text-slate-500">Sin documentos. Abre el producto y pulsa "Aprobar diseño" en Diseño 3D para crearlos; el render se guarda desde Entregables.</div>}
                          {docs[d.id]?.map(doc => (
                            <div key={doc.id} className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-semibold text-slate-800 mr-auto">{TIPO_DOC[doc.tipo] ?? doc.tipo} <span className="font-normal text-slate-400">· {doc.nombre} · {Math.max(1, Math.round(doc.bytes / 1024))} KB · {fecha(doc.created_at)}</span></span>
                              <button onClick={() => setViendo(doc)} className="font-medium text-indigo-600 hover:underline">Abrir</button>
                              <button onClick={() => intentar(async () => { const a = document.createElement('a'); a.href = await enlaceDocumento(doc, true); a.click(); })} className="font-medium text-indigo-600 hover:underline">Descargar</button>
                              <button onClick={() => { pedir(`¿Borrar ${doc.nombre}?`, () => intentar(async () => { await borrarDocumento(doc); await cargarDocs(d.id); })); }} className="font-medium text-rose-600 hover:underline">Borrar</button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          );
        })() : (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm text-sm text-slate-400 p-6 self-start">Elige un proyecto o crea uno nuevo.</div>
        )}
      </div>
    </div>
  );
};

/**
 * Aprobar diseño sin producto abierto: se elige el proyecto (o se crea el cliente) y se guarda ahí como producto nuevo.
 * Devuelve el producto para que la app cree sus documentos.
 */
export const DialogoAprobar: React.FC<{ seccion: SectionId; nombreInicial?: string; soloGuardar?: boolean; onListo: (p: { proyectoId: string; cliente: string; nombre: string; ubicacion: string; cantidad: number }) => void; onCerrar: () => void }> = ({ seccion, nombreInicial, soloGuardar, onListo, onCerrar }) => {
  const [sesion, setSesion] = useState<Session | null | undefined>(undefined);
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [elegido, setElegido] = useState<string>('');
  const [nuevoCliente, setNuevoCliente] = useState('');
  const [prod, setProd] = useState({ nombre: nombreInicial || SECTIONS[seccion].name, ubicacion: '', cantidad: 1 });
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { sesionActual().then(s => { setSesion(s); if (s) listarProyectos().then(l => { setProyectos(l); setElegido(l[0]?.id ?? ''); }).catch(e => setError(e.message)); }); }, []);
  const continuar = async () => {
    setError(null);
    try {
      let pid = elegido, cliente = proyectos.find(p => p.id === elegido)?.cliente ?? '';
      if (!pid) { if (!nuevoCliente.trim()) { setError('Elige un proyecto o escribe el cliente.'); return; } const p = await crearProyecto(nuevoCliente.trim(), ''); pid = p.id; cliente = p.cliente; }
      onListo({ proyectoId: pid, cliente, nombre: prod.nombre.trim() || SECTIONS[seccion].name, ubicacion: prod.ubicacion.trim(), cantidad: prod.cantidad });
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  };
  return (
    <div className="fixed inset-0 z-[300] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={onCerrar}>
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xl p-5 max-w-md w-full space-y-3" onClick={e => e.stopPropagation()}>
        <div className="text-base font-semibold tracking-tight text-slate-900">{soloGuardar ? 'Guardar en un proyecto' : 'Aprobar diseño'} · {SECTIONS[seccion].name}</div>
        {sesion === undefined && <div className="text-xs text-slate-400">Cargando…</div>}
        {sesion === null && <div className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">Entra con tu cuenta en Proyectos para {soloGuardar ? 'guardar' : 'aprobar y guardar'} el diseño.</div>}
        {sesion && (<>
          <div className="text-xs text-slate-500">{soloGuardar
            ? '¿En qué proyecto va este producto? Desde ahí el proyecto guarda solo el diseño, el boceto y sus notas, el render y las fotos. Los documentos de corte se crean al aprobar.'
            : '¿En qué proyecto va este producto? Al aprobarlo se guardan el diseño y sus documentos (listado de corte, láminas y planos).'}</div>
          <label className="block"><span className="text-xs font-medium text-slate-600 block mb-1">Proyecto</span>
            <select value={elegido} onChange={e => setElegido(e.target.value)} className={campo}>
              {proyectos.map(p => <option key={p.id} value={p.id}>{p.cliente}{p.nombre ? ` · ${p.nombre}` : ''}</option>)}
              <option value="">+ Cliente nuevo</option>
            </select></label>
          {!elegido && <label className="block"><span className="text-xs font-medium text-slate-600 block mb-1">Cliente</span><input value={nuevoCliente} onChange={e => setNuevoCliente(e.target.value)} className={campo} /></label>}
          <div className="grid grid-cols-[1fr_1fr_80px] gap-2">
            <label className="block"><span className="text-xs font-medium text-slate-600 block mb-1">Nombre</span><input value={prod.nombre} onChange={e => setProd(x => ({ ...x, nombre: e.target.value }))} className={campo} /></label>
            <label className="block"><span className="text-xs font-medium text-slate-600 block mb-1">Dónde va</span><input value={prod.ubicacion} onChange={e => setProd(x => ({ ...x, ubicacion: e.target.value }))} className={campo} /></label>
            <label className="block"><span className="text-xs font-medium text-slate-600 block mb-1">Cantidad</span><input type="number" min={1} max={999} value={prod.cantidad} onChange={e => setProd(x => ({ ...x, cantidad: Math.max(1, Math.min(999, parseInt(e.target.value, 10) || 1)) }))} className={campo} /></label>
          </div>
        </>)}
        {error && <div className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{error}</div>}
        <div className="flex justify-end gap-2">
          <button onClick={onCerrar} className="rounded-xl px-4 py-2 text-xs font-medium bg-white hover:bg-slate-50 border border-slate-200 text-slate-700">Cancelar</button>
          {sesion && <button onClick={continuar} className="rounded-xl px-4 py-2 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white">{soloGuardar ? 'Guardar en el proyecto' : 'Aprobar y crear documentos'}</button>}
        </div>
      </div>
    </div>
  );
};

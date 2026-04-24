import React, { useState, useEffect, useRef } from 'react';
import { Home, Users, Receipt, CreditCard, ShoppingBag, Calendar, FileText, Settings, Plus, Search, AlertCircle, CheckCircle2, Clock, MessageCircle, Mail, Download, X, Edit2, Trash2, ChevronRight, TrendingUp, TrendingDown, Wallet, Upload, Info, CreditCard as CardIcon, Grid3x3 } from 'lucide-react';
import * as XLSX from 'xlsx';

export default function TesoreroCurso() {
  const [loading, setLoading] = useState(true);
  const [currentView, setCurrentView] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState(null);

  const [curso, setCurso] = useState(null);
  const [alumnos, setAlumnos] = useState([]);
  const [cuotas, setCuotas] = useState([]);
  const [pagos, setPagos] = useState([]);
  const [gastos, setGastos] = useState([]);
  const [actividades, setActividades] = useState([]);

  useEffect(() => {
    const safeGet = async (key) => { try { return await window.storage.get(key); } catch { return null; } };
    const loadData = async () => {
      try {
        const [c, a, q, p, g, ac] = await Promise.all([
          safeGet('curso'), safeGet('alumnos'), safeGet('cuotas'),
          safeGet('pagos'), safeGet('gastos'), safeGet('actividades'),
        ]);
        if (c) setCurso(JSON.parse(c.value));
        if (a) setAlumnos(JSON.parse(a.value));
        if (q) setCuotas(JSON.parse(q.value));
        if (p) setPagos(JSON.parse(p.value));
        if (g) setGastos(JSON.parse(g.value));
        if (ac) setActividades(JSON.parse(ac.value));
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    loadData();
  }, []);

  const saveData = async (key, data) => { try { await window.storage.set(key, JSON.stringify(data)); } catch (e) { console.error(e); } };
  const showToast = (msg) => { setToast({ msg }); setTimeout(() => setToast(null), 2500); };
  const fmt = (n) => `$${(n || 0).toLocaleString('es-CL')}`;

  const totalRecaudado = pagos.reduce((s, p) => s + (p.monto || 0), 0);
  const totalGastado = gastos.reduce((s, g) => s + (g.monto || 0), 0);
  const saldoActual = totalRecaudado - totalGastado;

  // Expandir cuotas en sub-cuotas si tienen "partes"
  const cuotasExpandidas = cuotas.flatMap(c => {
    const partes = c.partes || 1;
    if (partes === 1) {
      return [{ ...c, montoParte: c.monto, vencimientoParte: c.vencimiento, parteLabel: null, parentId: c.id, parteNum: 1, nombreCompleto: c.nombre }];
    }
    const montoPorParte = Math.round(c.monto / partes);
    return Array.from({ length: partes }).map((_, i) => {
      const venc = new Date(c.vencimiento);
      venc.setMonth(venc.getMonth() + i);
      return {
        ...c,
        id: `${c.id}_p${i + 1}`,
        parentId: c.id,
        parteNum: i + 1,
        parteLabel: `Parte ${i + 1} de ${partes}`,
        montoParte: montoPorParte,
        vencimientoParte: venc.toISOString().split('T')[0],
        nombreCompleto: `${c.nombre} · ${i + 1}/${partes}`,
      };
    });
  });

  const getEstadoAlumnoEnSubCuota = (alumnoId, subCuotaId) => {
    const pagado = pagos.filter(p => p.subCuotaId === subCuotaId && p.alumnoId === alumnoId).reduce((s, p) => s + p.monto, 0);
    const sub = cuotasExpandidas.find(c => c.id === subCuotaId);
    const monto = sub ? sub.montoParte : 0;
    return { pagado, debe: Math.max(0, monto - pagado), monto };
  };

  const getEstadoAlumno = (alumnoId) => {
    let debePagar = 0, pagado = 0;
    cuotasExpandidas.forEach(c => {
      debePagar += c.montoParte;
      pagado += pagos.filter(p => p.subCuotaId === c.id && p.alumnoId === alumnoId).reduce((s, p) => s + p.monto, 0);
    });
    return { debePagar, pagado, saldo: debePagar - pagado };
  };

  const totalDeuda = alumnos.reduce((s, a) => s + Math.max(0, getEstadoAlumno(a.id).saldo), 0);
  const alumnosAlDia = alumnos.filter(a => getEstadoAlumno(a.id).saldo <= 0).length;
  const pctAlDia = alumnos.length > 0 ? Math.round((alumnosAlDia / alumnos.length) * 100) : 0;

  const handleSaveCurso = async (data) => {
    const nuevo = { ...data, id: curso?.id || Date.now() };
    setCurso(nuevo); await saveData('curso', nuevo);
    showToast('Curso guardado'); setModal(null);
  };

  const handleSaveAlumno = async (data) => {
    const nuevo = { ...data, id: data.id || Date.now() };
    const updated = data.id ? alumnos.map(a => a.id === data.id ? nuevo : a) : [...alumnos, nuevo];
    setAlumnos(updated); await saveData('alumnos', updated);
    showToast(data.id ? 'Alumno actualizado' : 'Alumno agregado'); setModal(null);
  };

  const handleBulkAlumnos = async (nuevos) => {
    const existentes = new Set(alumnos.map(a => a.nombre.toLowerCase().trim()));
    const aAgregar = nuevos
      .filter(n => n.nombre && !existentes.has(n.nombre.toLowerCase().trim()))
      .map((n, i) => ({ ...n, id: Date.now() + i }));
    const updated = [...alumnos, ...aAgregar];
    setAlumnos(updated); await saveData('alumnos', updated);
    showToast(`${aAgregar.length} alumnos agregados`); setModal(null);
  };

  const handleDeleteAlumno = async (id) => {
    const updated = alumnos.filter(a => a.id !== id);
    setAlumnos(updated); await saveData('alumnos', updated);
    showToast('Alumno eliminado');
  };

  const handleSaveCuota = async (data) => {
    const nueva = { ...data, id: data.id || Date.now(), monto: Number(data.monto), partes: Number(data.partes) || 1 };
    const updated = data.id ? cuotas.map(c => c.id === data.id ? nueva : c) : [...cuotas, nueva];
    setCuotas(updated); await saveData('cuotas', updated);
    showToast(data.id ? 'Cuota actualizada' : 'Cuota creada'); setModal(null);
  };

  const handleDeleteCuota = async (id) => {
    const updated = cuotas.filter(c => c.id !== id);
    setCuotas(updated); await saveData('cuotas', updated);
    const updatedPagos = pagos.filter(p => !String(p.subCuotaId).startsWith(String(id)));
    setPagos(updatedPagos); await saveData('pagos', updatedPagos);
    showToast('Cuota eliminada');
  };

  const handleSavePago = async (data) => {
    const nuevo = { ...data, id: Date.now(), monto: Number(data.monto) };
    const updated = [...pagos, nuevo];
    setPagos(updated); await saveData('pagos', updated);
    showToast('Pago registrado'); setModal(null);
  };

  const handleDeletePago = async (id) => {
    const updated = pagos.filter(p => p.id !== id);
    setPagos(updated); await saveData('pagos', updated);
    showToast('Pago eliminado');
  };

  const handleSaveGasto = async (data) => {
    const nuevo = { ...data, id: data.id || Date.now(), monto: Number(data.monto) };
    const updated = data.id ? gastos.map(g => g.id === data.id ? nuevo : g) : [...gastos, nuevo];
    setGastos(updated); await saveData('gastos', updated);
    showToast(data.id ? 'Gasto actualizado' : 'Gasto registrado'); setModal(null);
  };

  const handleDeleteGasto = async (id) => {
    const updated = gastos.filter(g => g.id !== id);
    setGastos(updated); await saveData('gastos', updated);
    showToast('Gasto eliminado');
  };

  const handleSaveActividad = async (data) => {
    const nueva = { ...data, id: data.id || Date.now(), presupuesto: Number(data.presupuesto) };
    const updated = data.id ? actividades.map(a => a.id === data.id ? nueva : a) : [...actividades, nueva];
    setActividades(updated); await saveData('actividades', updated);
    showToast(data.id ? 'Actividad actualizada' : 'Actividad creada'); setModal(null);
  };

  const handleDeleteActividad = async (id) => {
    const updated = actividades.filter(a => a.id !== id);
    setActividades(updated); await saveData('actividades', updated);
    showToast('Actividad eliminada');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <div className="text-center">
          <div className="w-12 h-12 border-2 border-stone-300 border-t-emerald-700 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-stone-600 text-sm">Cargando...</p>
        </div>
      </div>
    );
  }

  if (!curso) return <WelcomeScreen onSave={handleSaveCurso} />;

  const navItems = [
    { id: 'dashboard', label: 'Inicio', icon: Home },
    { id: 'alumnos', label: 'Alumnos', icon: Users },
    { id: 'cuotas', label: 'Cuotas', icon: Receipt },
    { id: 'pagos', label: 'Pagos', icon: CreditCard },
    { id: 'gastos', label: 'Gastos', icon: ShoppingBag },
    { id: 'morosidad', label: 'Morosidad', icon: AlertCircle },
    { id: 'matriz', label: 'Matriz de pagos', icon: Grid3x3 },
    { id: 'actividades', label: 'Actividades', icon: Calendar },
    { id: 'reportes', label: 'Reportes', icon: FileText },
    { id: 'pasarela', label: 'Portal apoderado', icon: CardIcon },
    { id: 'config', label: 'Configuración', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-stone-50" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
      <header className="lg:hidden sticky top-0 z-30 bg-white border-b border-stone-200 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 bg-emerald-800 rounded-lg flex items-center justify-center">
            <Wallet className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-stone-900 text-sm leading-tight">Tesorero Curso</h1>
            <p className="text-xs text-stone-500 leading-tight">{curso.nombre}</p>
          </div>
        </div>
        <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 hover:bg-stone-100 rounded-lg">
          <div className="w-5 h-5 flex flex-col justify-center gap-1">
            <span className="h-0.5 bg-stone-700 rounded"></span>
            <span className="h-0.5 bg-stone-700 rounded"></span>
            <span className="h-0.5 bg-stone-700 rounded"></span>
          </div>
        </button>
      </header>

      <div className="flex">
        <aside className={`${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 fixed lg:sticky top-0 left-0 z-40 w-72 h-screen bg-white border-r border-stone-200 transition-transform duration-300 flex flex-col`}>
          <div className="p-6 border-b border-stone-200">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-emerald-800 rounded-xl flex items-center justify-center">
                <Wallet className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="font-bold text-stone-900">Tesorero Curso</h1>
                <p className="text-xs text-stone-500">Gestión transparente</p>
              </div>
            </div>
          </div>
          <div className="px-6 py-4 border-b border-stone-200">
            <p className="text-xs text-stone-500 uppercase tracking-wider mb-1">Curso actual</p>
            <p className="font-semibold text-stone-900">{curso.nombre}</p>
            <p className="text-xs text-stone-500 mt-0.5">{curso.colegio} · {curso.anio}</p>
          </div>
          <nav className="flex-1 px-3 py-4 overflow-y-auto">
            {navItems.map(item => {
              const Icon = item.icon;
              const active = currentView === item.id;
              return (
                <button key={item.id} onClick={() => { setCurrentView(item.id); setSidebarOpen(false); }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg mb-1 text-sm transition-colors ${active ? 'bg-emerald-800 text-white font-medium' : 'text-stone-700 hover:bg-stone-100'}`}>
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
          <div className="p-4 border-t border-stone-200">
            <div className="bg-stone-50 rounded-xl p-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-stone-500 uppercase tracking-wider">Saldo</span>
                <Wallet className="w-4 h-4 text-stone-400" />
              </div>
              <p className="text-xl font-bold text-stone-900">{fmt(saldoActual)}</p>
            </div>
          </div>
        </aside>

        {sidebarOpen && <div className="lg:hidden fixed inset-0 z-30 bg-stone-900/50" onClick={() => setSidebarOpen(false)}></div>}

        <main className="flex-1 min-w-0">
          <div className="max-w-6xl mx-auto p-4 md:p-8">
            {currentView === 'dashboard' && <Dashboard saldo={saldoActual} totalRecaudado={totalRecaudado} totalGastado={totalGastado} totalDeuda={totalDeuda} pctAlDia={pctAlDia} alumnos={alumnos} cuotas={cuotasExpandidas} gastos={gastos} actividades={actividades} fmt={fmt} onNav={setCurrentView} />}
            {currentView === 'alumnos' && <AlumnosView alumnos={alumnos} getEstadoAlumno={getEstadoAlumno} fmt={fmt} onAdd={() => setModal({ type: 'alumno' })} onEdit={(a) => setModal({ type: 'alumno', data: a })} onDelete={handleDeleteAlumno} onBulk={() => setModal({ type: 'bulk' })} />}
            {currentView === 'cuotas' && <CuotasView cuotas={cuotas} cuotasExpandidas={cuotasExpandidas} pagos={pagos} alumnos={alumnos} fmt={fmt} onAdd={() => setModal({ type: 'cuota' })} onEdit={(c) => setModal({ type: 'cuota', data: c })} onDelete={handleDeleteCuota} />}
            {currentView === 'pagos' && <PagosView pagos={pagos} cuotasExpandidas={cuotasExpandidas} alumnos={alumnos} fmt={fmt} onAdd={() => setModal({ type: 'pago' })} onDelete={handleDeletePago} />}
            {currentView === 'gastos' && <GastosView gastos={gastos} fmt={fmt} onAdd={() => setModal({ type: 'gasto' })} onEdit={(g) => setModal({ type: 'gasto', data: g })} onDelete={handleDeleteGasto} />}
            {currentView === 'morosidad' && <MorosidadView alumnos={alumnos} getEstadoAlumno={getEstadoAlumno} fmt={fmt} curso={curso} showToast={showToast} />}
            {currentView === 'matriz' && <MatrizView alumnos={alumnos} cuotasExpandidas={cuotasExpandidas} getEstadoAlumnoEnSubCuota={getEstadoAlumnoEnSubCuota} getEstadoAlumno={getEstadoAlumno} fmt={fmt} curso={curso} />}
            {currentView === 'actividades' && <ActividadesView actividades={actividades} fmt={fmt} onAdd={() => setModal({ type: 'actividad' })} onEdit={(a) => setModal({ type: 'actividad', data: a })} onDelete={handleDeleteActividad} />}
            {currentView === 'reportes' && <ReportesView curso={curso} alumnos={alumnos} cuotasExpandidas={cuotasExpandidas} pagos={pagos} gastos={gastos} saldo={saldoActual} totalRecaudado={totalRecaudado} totalGastado={totalGastado} getEstadoAlumno={getEstadoAlumno} getEstadoAlumnoEnSubCuota={getEstadoAlumnoEnSubCuota} fmt={fmt} />}
            {currentView === 'pasarela' && <PasarelaView alumnos={alumnos} cuotasExpandidas={cuotasExpandidas} getEstadoAlumno={getEstadoAlumno} getEstadoAlumnoEnSubCuota={getEstadoAlumnoEnSubCuota} fmt={fmt} onPago={handleSavePago} />}
            {currentView === 'config' && <ConfigView curso={curso} onSave={handleSaveCurso} />}
          </div>
        </main>
      </div>

      {modal?.type === 'alumno' && <AlumnoModal data={modal.data} onSave={handleSaveAlumno} onClose={() => setModal(null)} />}
      {modal?.type === 'bulk' && <BulkAlumnosModal onSave={handleBulkAlumnos} onClose={() => setModal(null)} />}
      {modal?.type === 'cuota' && <CuotaModal data={modal.data} onSave={handleSaveCuota} onClose={() => setModal(null)} />}
      {modal?.type === 'pago' && <PagoModal alumnos={alumnos} cuotasExpandidas={cuotasExpandidas} pagos={pagos} onSave={handleSavePago} onClose={() => setModal(null)} />}
      {modal?.type === 'gasto' && <GastoModal data={modal.data} onSave={handleSaveGasto} onClose={() => setModal(null)} />}
      {modal?.type === 'actividad' && <ActividadModal data={modal.data} onSave={handleSaveActividad} onClose={() => setModal(null)} />}

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-stone-900 text-white px-5 py-3 rounded-full text-sm shadow-2xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          {toast.msg}
        </div>
      )}
    </div>
  );
}

function WelcomeScreen({ onSave }) {
  const [form, setForm] = useState({ nombre: '', colegio: '', anio: new Date().getFullYear(), tesorero: '' });
  const [mode, setMode] = useState('new');
  const [importError, setImportError] = useState('');
  const fileRef = useRef();

  const handleImportFile = async (e) => {
    setImportError('');
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const bundle = JSON.parse(text);
      if (!bundle.curso || !bundle.alumnos) {
        setImportError('El archivo no tiene el formato correcto');
        return;
      }
      await Promise.all([
        window.storage.set('curso', JSON.stringify(bundle.curso)),
        window.storage.set('alumnos', JSON.stringify(bundle.alumnos || [])),
        window.storage.set('cuotas', JSON.stringify(bundle.cuotas || [])),
        window.storage.set('pagos', JSON.stringify(bundle.pagos || [])),
        window.storage.set('gastos', JSON.stringify(bundle.gastos || [])),
        window.storage.set('actividades', JSON.stringify(bundle.actividades || [])),
      ]);
      location.reload();
    } catch (err) {
      setImportError('Error al leer el archivo: ' + err.message);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-stone-50 via-stone-100 to-emerald-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 border border-stone-200">
        <div className="w-14 h-14 bg-emerald-800 rounded-2xl flex items-center justify-center mb-5">
          <Wallet className="w-7 h-7 text-white" />
        </div>
        <h1 className="text-2xl font-bold text-stone-900 mb-2">Bienvenido a Tesorero Curso</h1>
        <p className="text-stone-600 text-sm mb-6">Crea un curso nuevo o importa tus datos existentes.</p>

        <div className="flex gap-2 mb-5 bg-stone-100 p-1 rounded-xl">
          <button onClick={() => setMode('new')} className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors ${mode === 'new' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600'}`}>
            Curso nuevo
          </button>
          <button onClick={() => setMode('import')} className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors ${mode === 'import' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600'}`}>
            Importar datos
          </button>
        </div>

        {mode === 'new' ? (
          <>
            <div className="space-y-4">
              <Field label="Nombre del curso" placeholder="Ej: 4°B" value={form.nombre} onChange={v => setForm({ ...form, nombre: v })} />
              <Field label="Colegio" placeholder="Ej: Colegio San Martín" value={form.colegio} onChange={v => setForm({ ...form, colegio: v })} />
              <Field label="Año escolar" type="number" value={form.anio} onChange={v => setForm({ ...form, anio: Number(v) })} />
              <Field label="Tesorero principal" placeholder="Tu nombre" value={form.tesorero} onChange={v => setForm({ ...form, tesorero: v })} />
            </div>
            <button onClick={() => form.nombre && form.colegio && onSave(form)} className="w-full mt-6 bg-emerald-800 hover:bg-emerald-900 text-white font-semibold py-3 rounded-xl">
              Comenzar
            </button>
          </>
        ) : (
          <div>
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 mb-4">
              <div className="flex gap-2 items-start">
                <Info className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div className="text-xs text-emerald-900">
                  <p className="font-semibold mb-1">Importar archivo de respaldo</p>
                  <p>Carga un archivo JSON de Tesorero Curso con alumnos, cuotas y pagos preconfigurados.</p>
                </div>
              </div>
            </div>
            <div className="border-2 border-dashed border-stone-300 rounded-xl p-6 text-center">
              <Upload className="w-8 h-8 text-stone-400 mx-auto mb-2" />
              <p className="text-sm text-stone-600 mb-3">Selecciona tu archivo .json</p>
              <input ref={fileRef} type="file" accept=".json" onChange={handleImportFile} className="hidden" />
              <button onClick={() => fileRef.current?.click()} className="bg-emerald-800 hover:bg-emerald-900 text-white font-semibold px-5 py-2.5 rounded-xl text-sm">
                Seleccionar archivo
              </button>
            </div>
            {importError && <p className="text-xs text-red-600 mt-3">{importError}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

function Dashboard({ saldo, totalRecaudado, totalGastado, totalDeuda, pctAlDia, alumnos, cuotas, gastos, actividades, fmt, onNav }) {
  const ultimosGastos = [...gastos].sort((a, b) => new Date(b.fecha) - new Date(a.fecha)).slice(0, 4);
  const cuotasVencidas = cuotas.filter(c => new Date(c.vencimientoParte) < new Date()).length;
  const proxActividades = [...actividades].filter(a => new Date(a.fecha) >= new Date()).sort((a, b) => new Date(a.fecha) - new Date(b.fecha)).slice(0, 3);

  return (
    <div>
      <div className="mb-8">
        <p className="text-sm text-stone-500 mb-1">Resumen general</p>
        <h1 className="text-3xl font-bold text-stone-900">Dashboard</h1>
      </div>
      <div className="bg-gradient-to-br from-emerald-800 to-emerald-900 rounded-2xl p-6 md:p-8 text-white mb-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-700/30 rounded-full blur-3xl -mr-20 -mt-20"></div>
        <div className="relative">
          <p className="text-emerald-100 text-sm mb-2 uppercase tracking-wider">Saldo disponible</p>
          <p className="text-4xl md:text-5xl font-bold mb-4">{fmt(saldo)}</p>
          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-emerald-700/50">
            <div>
              <p className="text-emerald-200 text-xs flex items-center gap-1 mb-1"><TrendingUp className="w-3 h-3" /> Recaudado</p>
              <p className="text-lg font-semibold">{fmt(totalRecaudado)}</p>
            </div>
            <div>
              <p className="text-emerald-200 text-xs flex items-center gap-1 mb-1"><TrendingDown className="w-3 h-3" /> Gastado</p>
              <p className="text-lg font-semibold">{fmt(totalGastado)}</p>
            </div>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        <StatCard icon={Users} label="Alumnos" value={alumnos.length} color="stone" />
        <StatCard icon={CheckCircle2} label="Al día" value={`${pctAlDia}%`} color="emerald" />
        <StatCard icon={AlertCircle} label="Deuda total" value={fmt(totalDeuda)} color="amber" small />
        <StatCard icon={Clock} label="Vencidas" value={cuotasVencidas} color="red" />
      </div>
      <div className="grid md:grid-cols-2 gap-6">
        <Card title="Últimos gastos" action={{ label: 'Ver todos', onClick: () => onNav('gastos') }}>
          {ultimosGastos.length === 0 ? <EmptyState icon={ShoppingBag} text="Sin gastos registrados" /> : (
            <ul className="space-y-3">
              {ultimosGastos.map(g => (
                <li key={g.id} className="flex items-center justify-between py-2 border-b border-stone-100 last:border-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 bg-stone-100 rounded-lg flex items-center justify-center shrink-0">
                      <ShoppingBag className="w-4 h-4 text-stone-600" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-stone-900 truncate">{g.descripcion}</p>
                      <p className="text-xs text-stone-500">{g.categoria} · {new Date(g.fecha).toLocaleDateString('es-CL')}</p>
                    </div>
                  </div>
                  <p className="text-sm font-semibold text-stone-900 shrink-0 ml-2">-{fmt(g.monto)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Próximas actividades" action={{ label: 'Ver todas', onClick: () => onNav('actividades') }}>
          {proxActividades.length === 0 ? <EmptyState icon={Calendar} text="Sin actividades próximas" /> : (
            <ul className="space-y-3">
              {proxActividades.map(a => (
                <li key={a.id} className="flex items-center justify-between py-2 border-b border-stone-100 last:border-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 bg-emerald-50 rounded-lg flex items-center justify-center shrink-0">
                      <Calendar className="w-4 h-4 text-emerald-700" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-stone-900 truncate">{a.nombre}</p>
                      <p className="text-xs text-stone-500">{new Date(a.fecha).toLocaleDateString('es-CL', { day: 'numeric', month: 'long' })}</p>
                    </div>
                  </div>
                  <p className="text-sm font-semibold text-stone-900 shrink-0 ml-2">{fmt(a.presupuesto)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color = 'stone', small }) {
  const colors = { stone: 'bg-stone-100 text-stone-700', emerald: 'bg-emerald-100 text-emerald-700', amber: 'bg-amber-100 text-amber-700', red: 'bg-red-100 text-red-700' };
  return (
    <div className="bg-white rounded-xl p-4 border border-stone-200">
      <div className={`w-8 h-8 rounded-lg ${colors[color]} flex items-center justify-center mb-2`}>
        <Icon className="w-4 h-4" />
      </div>
      <p className="text-xs text-stone-500 mb-0.5">{label}</p>
      <p className={`font-bold text-stone-900 ${small ? 'text-base' : 'text-xl'}`}>{value}</p>
    </div>
  );
}

function Card({ title, action, children }) {
  return (
    <div className="bg-white rounded-xl border border-stone-200 p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-stone-900">{title}</h3>
        {action && (
          <button onClick={action.onClick} className="text-xs text-emerald-700 font-medium hover:text-emerald-800 flex items-center gap-1">
            {action.label} <ChevronRight className="w-3 h-3" />
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

function EmptyState({ icon: Icon, text }) {
  return (
    <div className="py-8 text-center">
      <Icon className="w-8 h-8 text-stone-300 mx-auto mb-2" />
      <p className="text-sm text-stone-500">{text}</p>
    </div>
  );
}

function AlumnosView({ alumnos, getEstadoAlumno, fmt, onAdd, onEdit, onDelete, onBulk }) {
  const [search, setSearch] = useState('');
  const filtered = alumnos.filter(a => a.nombre.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <div className="flex items-end justify-between mb-4 flex-wrap gap-3">
        <div>
          <p className="text-sm text-stone-500 mb-1">{alumnos.length} registrados</p>
          <h1 className="text-3xl font-bold text-stone-900">Alumnos y Apoderados</h1>
        </div>
        <div className="flex gap-2">
          <button onClick={onBulk} className="bg-white border border-stone-300 hover:bg-stone-50 text-stone-700 font-semibold px-4 py-2.5 rounded-xl text-sm flex items-center gap-2">
            <Upload className="w-4 h-4" /> Importar Excel
          </button>
          <button onClick={onAdd} className="bg-emerald-800 hover:bg-emerald-900 text-white font-semibold px-4 py-2.5 rounded-xl text-sm flex items-center gap-2">
            <Plus className="w-4 h-4" /> Agregar
          </button>
        </div>
      </div>
      <SearchBar value={search} onChange={setSearch} placeholder="Buscar alumno..." />
      {alumnos.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-stone-300 py-12 px-6 text-center mt-4">
          <div className="w-14 h-14 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Users className="w-7 h-7 text-stone-400" />
          </div>
          <h3 className="font-semibold text-stone-900 mb-1">Sin alumnos</h3>
          <p className="text-sm text-stone-500 mb-5 max-w-sm mx-auto">Agrega alumnos uno por uno o importa una lista completa desde Excel.</p>
          <div className="flex gap-2 justify-center flex-wrap">
            <button onClick={onBulk} className="bg-white border border-stone-300 hover:bg-stone-50 text-stone-700 font-semibold px-5 py-2.5 rounded-xl text-sm inline-flex items-center gap-2">
              <Upload className="w-4 h-4" /> Importar Excel
            </button>
            <button onClick={onAdd} className="bg-emerald-800 hover:bg-emerald-900 text-white font-semibold px-5 py-2.5 rounded-xl text-sm inline-flex items-center gap-2">
              <Plus className="w-4 h-4" /> Agregar uno
            </button>
          </div>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
          {filtered.map(a => {
            const est = getEstadoAlumno(a.id);
            const alDia = est.saldo <= 0;
            return (
              <div key={a.id} className="bg-white rounded-xl border border-stone-200 p-4 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center shrink-0">
                      <span className="text-sm font-bold text-emerald-800">{a.nombre.charAt(0).toUpperCase()}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-stone-900 truncate">{a.nombre}</p>
                      <p className="text-xs text-stone-500 truncate">{a.apoderado || 'Sin apoderado'}</p>
                    </div>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${alDia ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                    {alDia ? 'Al día' : 'Debe'}
                  </span>
                </div>
                <div className="flex justify-between text-xs mb-3 pt-3 border-t border-stone-100">
                  <div>
                    <p className="text-stone-500">Pagado</p>
                    <p className="font-semibold text-stone-900">{fmt(est.pagado)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-stone-500">Saldo</p>
                    <p className={`font-semibold ${est.saldo > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>{fmt(Math.max(0, est.saldo))}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => onEdit(a)} className="flex-1 text-xs py-1.5 text-stone-600 hover:bg-stone-100 rounded-lg flex items-center justify-center gap-1">
                    <Edit2 className="w-3 h-3" /> Editar
                  </button>
                  <button onClick={() => { if (confirm('¿Eliminar este alumno?')) onDelete(a.id); }} className="flex-1 text-xs py-1.5 text-red-600 hover:bg-red-50 rounded-lg flex items-center justify-center gap-1">
                    <Trash2 className="w-3 h-3" /> Eliminar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function BulkAlumnosModal({ onSave, onClose }) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const fileRef = useRef();

  const downloadTemplate = () => {
    const ws = XLSX.utils.aoa_to_sheet([
      ['nombre', 'apoderado', 'telefono', 'email'],
      ['Juan Pérez', 'María González', '+56912345678', 'maria@ejemplo.cl'],
      ['Ana Silva', 'Carlos Silva', '+56987654321', 'carlos@ejemplo.cl'],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Alumnos');
    XLSX.writeFile(wb, 'plantilla-alumnos.xlsx');
  };

  const handleFile = async (e) => {
    setError('');
    const file = e.target.files[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const data = XLSX.utils.sheet_to_json(ws, { defval: '' });
      const normalized = data.map(r => {
        const keys = Object.keys(r).reduce((acc, k) => { acc[k.toLowerCase().trim()] = r[k]; return acc; }, {});
        return {
          nombre: String(keys['nombre'] || keys['alumno'] || keys['estudiante'] || '').trim(),
          apoderado: String(keys['apoderado'] || keys['padre'] || keys['madre'] || keys['tutor'] || '').trim(),
          telefono: String(keys['telefono'] || keys['teléfono'] || keys['celular'] || keys['fono'] || '').trim(),
          email: String(keys['email'] || keys['correo'] || keys['mail'] || '').trim(),
        };
      }).filter(r => r.nombre);

      if (normalized.length === 0) {
        setError('No se detectaron filas válidas. La columna "nombre" es obligatoria.');
        return;
      }
      setRows(normalized);
    } catch (err) {
      setError('Error al leer el archivo. Asegúrate que sea .xlsx, .xls o .csv');
    }
  };

  const removeRow = (idx) => setRows(rows.filter((_, i) => i !== idx));

  return (
    <Modal title="Importar alumnos desde Excel" onClose={onClose}>
      {rows.length === 0 ? (
        <div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 mb-4">
            <div className="flex gap-2 items-start">
              <Info className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-900">
                <p className="font-semibold mb-1">Formato esperado</p>
                <p>Columnas aceptadas: <span className="font-mono">nombre, apoderado, telefono, email</span></p>
                <p className="mt-1">Solo <span className="font-mono">nombre</span> es obligatoria.</p>
              </div>
            </div>
          </div>
          <button onClick={downloadTemplate} className="w-full mb-3 bg-white border border-stone-300 hover:bg-stone-50 text-stone-700 font-medium py-2.5 rounded-xl text-sm flex items-center justify-center gap-2">
            <Download className="w-4 h-4" /> Descargar plantilla Excel
          </button>
          <div className="border-2 border-dashed border-stone-300 rounded-xl p-6 text-center">
            <Upload className="w-8 h-8 text-stone-400 mx-auto mb-2" />
            <p className="text-sm text-stone-600 mb-3">Sube tu archivo Excel o CSV</p>
            <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} className="hidden" />
            <button onClick={() => fileRef.current?.click()} className="bg-emerald-800 hover:bg-emerald-900 text-white font-semibold px-4 py-2 rounded-lg text-sm">
              Seleccionar archivo
            </button>
          </div>
          {error && <p className="text-xs text-red-600 mt-3">{error}</p>}
        </div>
      ) : (
        <div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 mb-3">
            <p className="text-xs text-emerald-900 font-semibold">Se detectaron {rows.length} alumnos</p>
            <p className="text-xs text-emerald-800 mt-0.5">Revisa la lista y confirma la importación</p>
          </div>
          <div className="max-h-80 overflow-y-auto border border-stone-200 rounded-lg">
            {rows.map((r, i) => (
              <div key={i} className="flex items-center justify-between p-3 border-b border-stone-100 last:border-0">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-stone-900 truncate">{r.nombre}</p>
                  <p className="text-xs text-stone-500 truncate">{r.apoderado || '—'} {r.telefono && `· ${r.telefono}`}</p>
                </div>
                <button onClick={() => removeRow(i)} className="p-1 text-stone-400 hover:text-red-600">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
          <div className="flex gap-2 mt-4">
            <button onClick={() => setRows([])} className="flex-1 bg-white border border-stone-300 hover:bg-stone-50 text-stone-700 font-medium py-2.5 rounded-xl text-sm">
              Cancelar
            </button>
            <button onClick={() => onSave(rows)} className="flex-1 bg-emerald-800 hover:bg-emerald-900 text-white font-semibold py-2.5 rounded-xl text-sm">
              Importar {rows.length}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function CuotasView({ cuotas, cuotasExpandidas, pagos, alumnos, fmt, onAdd, onEdit, onDelete }) {
  return (
    <div>
      <ViewHeader title="Cuotas" subtitle={`${cuotas.length} cuotas creadas`} onAdd={onAdd} addLabel="Nueva cuota" />
      {cuotas.length === 0 ? (
        <EmptyMainState icon={Receipt} title="Sin cuotas" text="Crea tu primera cuota: anual (pagable en 2 o más partes), mensual, por paseo, etc." onAction={onAdd} actionLabel="Crear cuota" />
      ) : (
        <div className="space-y-3 mt-4">
          {cuotas.map(c => {
            const subs = cuotasExpandidas.filter(e => e.parentId === c.id);
            const pagadoTotal = pagos.filter(p => subs.some(s => s.id === p.subCuotaId)).reduce((s, p) => s + p.monto, 0);
            const esperado = c.monto * alumnos.length;
            const pct = esperado > 0 ? Math.round((pagadoTotal / esperado) * 100) : 0;
            const partes = c.partes || 1;

            return (
              <div key={c.id} className="bg-white rounded-xl border border-stone-200 p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <h3 className="font-semibold text-stone-900">{c.nombre}</h3>
                      {partes > 1 && <span className="text-xs px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full font-medium">{partes} cuotas</span>}
                    </div>
                    <p className="text-xs text-stone-500">
                      {partes === 1
                        ? `Vence: ${new Date(c.vencimiento).toLocaleDateString('es-CL')}`
                        : `${partes} pagos · desde ${new Date(c.vencimiento).toLocaleDateString('es-CL')}`}
                      {' · '}{c.tipo}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-stone-900">{fmt(c.monto)}</p>
                    <p className="text-xs text-stone-500">
                      {partes > 1 ? `${fmt(Math.round(c.monto / partes))} × ${partes}` : 'por alumno'}
                    </p>
                  </div>
                </div>

                {partes > 1 && (
                  <div className="bg-stone-50 rounded-lg p-2.5 mb-3">
                    <p className="text-xs text-stone-600 mb-1.5 font-medium">Calendario de pagos:</p>
                    <div className="space-y-1">
                      {subs.map(s => {
                        const vencida = new Date(s.vencimientoParte) < new Date();
                        return (
                          <div key={s.id} className="flex items-center justify-between text-xs">
                            <span className="text-stone-700">Parte {s.parteNum} · {new Date(s.vencimientoParte).toLocaleDateString('es-CL')}</span>
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-stone-900">{fmt(s.montoParte)}</span>
                              {vencida && <span className="text-[10px] px-1.5 py-0.5 bg-red-100 text-red-700 rounded-full">vencida</span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="mb-3">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-stone-500">Recaudado</span>
                    <span className="font-medium text-stone-900">{fmt(pagadoTotal)} / {fmt(esperado)}</span>
                  </div>
                  <div className="h-2 bg-stone-100 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-700 rounded-full transition-all" style={{ width: `${Math.min(100, pct)}%` }}></div>
                  </div>
                  <p className="text-xs text-stone-500 mt-1">{pct}% cobrado</p>
                </div>

                <div className="flex gap-2 pt-2 border-t border-stone-100">
                  <button onClick={() => onEdit(c)} className="text-xs py-1.5 px-3 text-stone-600 hover:bg-stone-100 rounded-lg flex items-center gap-1">
                    <Edit2 className="w-3 h-3" /> Editar
                  </button>
                  <button onClick={() => { if (confirm('¿Eliminar cuota y pagos asociados?')) onDelete(c.id); }} className="text-xs py-1.5 px-3 text-red-600 hover:bg-red-50 rounded-lg flex items-center gap-1">
                    <Trash2 className="w-3 h-3" /> Eliminar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PagosView({ pagos, cuotasExpandidas, alumnos, fmt, onAdd, onDelete }) {
  const [filterCuota, setFilterCuota] = useState('');
  const filtered = filterCuota ? pagos.filter(p => p.subCuotaId === filterCuota) : pagos;
  const ordenados = [...filtered].sort((a, b) => new Date(b.fecha) - new Date(a.fecha));

  return (
    <div>
      <ViewHeader title="Pagos" subtitle={`${pagos.length} pagos registrados`} onAdd={onAdd} addLabel="Registrar pago" disabled={alumnos.length === 0 || cuotasExpandidas.length === 0} />
      {alumnos.length === 0 || cuotasExpandidas.length === 0 ? (
        <EmptyMainState icon={CreditCard} title="Falta configuración" text="Necesitas al menos un alumno y una cuota antes de registrar pagos." />
      ) : pagos.length === 0 ? (
        <EmptyMainState icon={CreditCard} title="Sin pagos" text="Registra el primer pago recibido." onAction={onAdd} actionLabel="Registrar pago" />
      ) : (
        <>
          <div className="mt-4 mb-4 flex items-center gap-2 overflow-x-auto">
            <button onClick={() => setFilterCuota('')} className={`text-xs px-3 py-1.5 rounded-full whitespace-nowrap ${!filterCuota ? 'bg-emerald-800 text-white' : 'bg-white border border-stone-200 text-stone-700'}`}>Todos</button>
            {cuotasExpandidas.map(c => (
              <button key={c.id} onClick={() => setFilterCuota(c.id)} className={`text-xs px-3 py-1.5 rounded-full whitespace-nowrap ${filterCuota === c.id ? 'bg-emerald-800 text-white' : 'bg-white border border-stone-200 text-stone-700'}`}>
                {c.nombreCompleto}
              </button>
            ))}
          </div>
          <div className="bg-white rounded-xl border border-stone-200 divide-y divide-stone-100">
            {ordenados.map(p => {
              const alumno = alumnos.find(a => a.id === p.alumnoId);
              const cuota = cuotasExpandidas.find(c => c.id === p.subCuotaId);
              return (
                <div key={p.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 bg-emerald-50 rounded-full flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-stone-900 truncate">{alumno?.nombre || '—'}</p>
                      <p className="text-xs text-stone-500 truncate">{cuota?.nombreCompleto || '—'} · {p.metodo} · {new Date(p.fecha).toLocaleDateString('es-CL')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <p className="font-bold text-stone-900">{fmt(p.monto)}</p>
                    <button onClick={() => { if (confirm('¿Eliminar este pago?')) onDelete(p.id); }} className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function GastosView({ gastos, fmt, onAdd, onEdit, onDelete }) {
  const ordenados = [...gastos].sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
  const porCategoria = gastos.reduce((acc, g) => { acc[g.categoria] = (acc[g.categoria] || 0) + g.monto; return acc; }, {});

  return (
    <div>
      <ViewHeader title="Gastos" subtitle={`${gastos.length} gastos registrados`} onAdd={onAdd} addLabel="Registrar gasto" />
      {Object.keys(porCategoria).length > 0 && (
        <div className="mt-4 mb-6 bg-white rounded-xl border border-stone-200 p-5">
          <h3 className="text-sm font-semibold text-stone-900 mb-3">Gastos por categoría</h3>
          <div className="space-y-2">
            {Object.entries(porCategoria).sort((a, b) => b[1] - a[1]).map(([cat, monto]) => {
              const total = gastos.reduce((s, g) => s + g.monto, 0);
              const pct = total > 0 ? (monto / total) * 100 : 0;
              return (
                <div key={cat}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-stone-700 capitalize">{cat}</span>
                    <span className="font-medium text-stone-900">{fmt(monto)}</span>
                  </div>
                  <div className="h-1.5 bg-stone-100 rounded-full overflow-hidden">
                    <div className="h-full bg-stone-700 rounded-full" style={{ width: `${pct}%` }}></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {gastos.length === 0 ? (
        <EmptyMainState icon={ShoppingBag} title="Sin gastos" text="Registra el primer gasto del curso." onAction={onAdd} actionLabel="Registrar gasto" />
      ) : (
        <div className="bg-white rounded-xl border border-stone-200 divide-y divide-stone-100">
          {ordenados.map(g => (
            <div key={g.id} className="p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 bg-stone-100 rounded-full flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-5 h-5 text-stone-600" />
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-stone-900 truncate">{g.descripcion}</p>
                  <p className="text-xs text-stone-500 truncate capitalize">{g.categoria} · {g.responsable || 'Sin responsable'} · {new Date(g.fecha).toLocaleDateString('es-CL')}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <p className="font-bold text-stone-900">-{fmt(g.monto)}</p>
                <button onClick={() => onEdit(g)} className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg">
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => { if (confirm('¿Eliminar este gasto?')) onDelete(g.id); }} className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function MorosidadView({ alumnos, getEstadoAlumno, fmt, curso, showToast }) {
  const morosos = alumnos.map(a => ({ ...a, ...getEstadoAlumno(a.id) })).filter(a => a.saldo > 0).sort((a, b) => b.saldo - a.saldo);
  const totalMoroso = morosos.reduce((s, a) => s + a.saldo, 0);

  const mensajePara = (alumno) => `Hola ${alumno.apoderado || ''}, te recordamos que ${alumno.nombre} tiene un saldo pendiente de ${fmt(alumno.saldo)} en la tesorería del curso ${curso.nombre}${curso.datosBanco ? `.\n\nDatos para transferir:\n${curso.datosBanco}` : ''}. Muchas gracias.`;

  const sendWhatsApp = (alumno) => {
    const tel = (alumno.telefono || '').replace(/[^\d]/g, '');
    const url = tel ? `https://wa.me/${tel}?text=${encodeURIComponent(mensajePara(alumno))}` : `https://wa.me/?text=${encodeURIComponent(mensajePara(alumno))}`;
    window.open(url, '_blank');
    showToast('Abriendo WhatsApp');
  };

  const sendEmail = (alumno) => {
    const subject = `Recordatorio de pago - ${curso.nombre}`;
    const to = alumno.email || '';
    window.open(`mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(mensajePara(alumno))}`);
    showToast('Abriendo correo');
  };

  const sendAllWhatsApp = () => {
    if (!confirm(`¿Enviar recordatorio por WhatsApp a los ${morosos.length} morosos? Se abrirá una pestaña por cada uno.`)) return;
    morosos.forEach((a, i) => setTimeout(() => sendWhatsApp(a), i * 500));
  };

  const sendAllEmail = () => {
    const conEmail = morosos.filter(a => a.email);
    if (conEmail.length === 0) { showToast('Ningún moroso tiene correo'); return; }
    if (!confirm(`¿Enviar correo a ${conEmail.length} morosos con email registrado?`)) return;
    conEmail.forEach((a, i) => setTimeout(() => sendEmail(a), i * 500));
  };

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm text-stone-500 mb-1">Seguimiento de cobros</p>
        <h1 className="text-3xl font-bold text-stone-900">Morosidad</h1>
      </div>
      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="bg-white rounded-xl border border-stone-200 p-4">
          <p className="text-xs text-stone-500 mb-1">Al día</p>
          <p className="text-xl font-bold text-emerald-700">{alumnos.length - morosos.length}</p>
        </div>
        <div className="bg-white rounded-xl border border-stone-200 p-4">
          <p className="text-xs text-stone-500 mb-1">Morosos</p>
          <p className="text-xl font-bold text-amber-700">{morosos.length}</p>
        </div>
        <div className="bg-white rounded-xl border border-stone-200 p-4">
          <p className="text-xs text-stone-500 mb-1">Deuda total</p>
          <p className="text-xl font-bold text-red-700">{fmt(totalMoroso)}</p>
        </div>
      </div>

      {morosos.length > 0 && (
        <div className="bg-white rounded-xl border border-stone-200 p-4 mb-4">
          <p className="text-sm font-semibold text-stone-900 mb-2">Enviar recordatorio a todos</p>
          <div className="flex gap-2">
            <button onClick={sendAllWhatsApp} className="flex-1 text-xs py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg flex items-center justify-center gap-1.5 font-medium">
              <MessageCircle className="w-3.5 h-3.5" /> WhatsApp a todos
            </button>
            <button onClick={sendAllEmail} className="flex-1 text-xs py-2 bg-stone-800 hover:bg-stone-900 text-white rounded-lg flex items-center justify-center gap-1.5 font-medium">
              <Mail className="w-3.5 h-3.5" /> Correo a todos
            </button>
          </div>
          <p className="text-[11px] text-stone-500 mt-2">Se abrirá WhatsApp/correo con el mensaje pre-escrito. Debes confirmar cada envío.</p>
        </div>
      )}

      {morosos.length === 0 ? (
        <EmptyMainState icon={CheckCircle2} title="¡Todos al día!" text="No hay alumnos con deudas pendientes." />
      ) : (
        <div className="space-y-3">
          {morosos.map(a => (
            <div key={a.id} className="bg-white rounded-xl border border-stone-200 p-4">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 bg-amber-100 rounded-full flex items-center justify-center shrink-0">
                    <span className="text-sm font-bold text-amber-800">{a.nombre.charAt(0).toUpperCase()}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-stone-900 truncate">{a.nombre}</p>
                    <p className="text-xs text-stone-500 truncate">{a.apoderado || 'Sin apoderado'}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs text-stone-500">Debe</p>
                  <p className="font-bold text-red-700">{fmt(a.saldo)}</p>
                </div>
              </div>
              <div className="flex gap-2 pt-2 border-t border-stone-100">
                <button onClick={() => sendWhatsApp(a)} className="flex-1 text-xs py-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg flex items-center justify-center gap-1.5 font-medium">
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                </button>
                <button onClick={() => sendEmail(a)} className="flex-1 text-xs py-2 bg-stone-100 text-stone-700 hover:bg-stone-200 rounded-lg flex items-center justify-center gap-1.5 font-medium">
                  <Mail className="w-3.5 h-3.5" /> Correo
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function MatrizView({ alumnos, cuotasExpandidas, getEstadoAlumnoEnSubCuota, getEstadoAlumno, fmt, curso }) {
  const exportMatriz = () => {
    const headers = ['Alumno', 'Apoderado', ...cuotasExpandidas.map(c => c.nombreCompleto), 'Total pagado', 'Saldo'];
    const rows = [headers];
    alumnos.forEach(a => {
      const row = [a.nombre, a.apoderado || ''];
      cuotasExpandidas.forEach(c => {
        const e = getEstadoAlumnoEnSubCuota(a.id, c.id);
        if (e.pagado >= c.montoParte) row.push('Pagado');
        else if (e.pagado > 0) row.push(`Parcial ${fmt(e.pagado)}`);
        else row.push('Pendiente');
      });
      const total = getEstadoAlumno(a.id);
      row.push(total.pagado, Math.max(0, total.saldo));
      rows.push(row);
    });
    const ws = XLSX.utils.aoa_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Matriz pagos');
    XLSX.writeFile(wb, `matriz-pagos-${curso.nombre}.xlsx`);
  };

  return (
    <div>
      <div className="flex items-end justify-between mb-6 flex-wrap gap-3">
        <div>
          <p className="text-sm text-stone-500 mb-1">Estado de pagos de todos los alumnos</p>
          <h1 className="text-3xl font-bold text-stone-900">Matriz de pagos</h1>
        </div>
        {alumnos.length > 0 && cuotasExpandidas.length > 0 && (
          <button onClick={exportMatriz} className="bg-emerald-800 hover:bg-emerald-900 text-white font-semibold px-4 py-2.5 rounded-xl text-sm flex items-center gap-2">
            <Download className="w-4 h-4" /> Exportar Excel
          </button>
        )}
      </div>

      {alumnos.length === 0 || cuotasExpandidas.length === 0 ? (
        <EmptyMainState icon={Grid3x3} title="Sin datos" text="Necesitas alumnos y cuotas para ver la matriz." />
      ) : (
        <>
          <div className="bg-white rounded-xl border border-stone-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-stone-50 border-b border-stone-200">
                  <tr>
                    <th className="sticky left-0 bg-stone-50 text-left px-4 py-3 font-semibold text-stone-700 min-w-[160px] border-r border-stone-200 z-10">Alumno</th>
                    {cuotasExpandidas.map(c => (
                      <th key={c.id} className="px-3 py-3 text-center font-semibold text-stone-700 min-w-[110px]">
                        <div className="text-xs">{c.nombre}</div>
                        {c.parteLabel && <div className="text-[10px] text-stone-500 font-normal">{c.parteLabel}</div>}
                        <div className="text-[10px] text-stone-500 font-normal">{fmt(c.montoParte)}</div>
                      </th>
                    ))}
                    <th className="px-3 py-3 text-right font-semibold text-stone-700 min-w-[110px] bg-stone-100">Saldo</th>
                  </tr>
                </thead>
                <tbody>
                  {alumnos.map((a, idx) => {
                    const total = getEstadoAlumno(a.id);
                    const rowBg = idx % 2 === 0 ? 'bg-white' : 'bg-stone-50/50';
                    return (
                      <tr key={a.id} className={rowBg}>
                        <td className={`sticky left-0 ${rowBg} px-4 py-3 font-medium text-stone-900 border-r border-stone-200 z-10`}>
                          <div className="truncate max-w-[160px]">{a.nombre}</div>
                          <div className="text-[11px] text-stone-500 truncate max-w-[160px]">{a.apoderado || ''}</div>
                        </td>
                        {cuotasExpandidas.map(c => {
                          const e = getEstadoAlumnoEnSubCuota(a.id, c.id);
                          let bg, label, color;
                          if (e.pagado >= c.montoParte) { bg = 'bg-emerald-100'; color = 'text-emerald-800'; label = '✓ Pagado'; }
                          else if (e.pagado > 0) { bg = 'bg-amber-100'; color = 'text-amber-800'; label = fmt(e.pagado); }
                          else { bg = 'bg-red-50'; color = 'text-red-700'; label = 'Pendiente'; }
                          return (
                            <td key={c.id} className="px-3 py-3 text-center">
                              <span className={`inline-block text-xs px-2 py-1 rounded-md ${bg} ${color} font-medium`}>{label}</span>
                            </td>
                          );
                        })}
                        <td className="px-3 py-3 text-right bg-stone-100">
                          <span className={`font-bold ${total.saldo > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                            {total.saldo > 0 ? fmt(total.saldo) : 'Al día'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-4 text-xs flex-wrap">
            <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-300"></span> Pagado</div>
            <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-amber-100 border border-amber-300"></span> Pago parcial</div>
            <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-red-50 border border-red-200"></span> Pendiente</div>
          </div>
        </>
      )}
    </div>
  );
}

function ActividadesView({ actividades, fmt, onAdd, onEdit, onDelete }) {
  const ordenadas = [...actividades].sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
  return (
    <div>
      <ViewHeader title="Actividades" subtitle={`${actividades.length} actividades del año`} onAdd={onAdd} addLabel="Nueva actividad" />
      {actividades.length === 0 ? (
        <EmptyMainState icon={Calendar} title="Sin actividades" text="Planifica paseos, bingos, fiestas, etc." onAction={onAdd} actionLabel="Crear actividad" />
      ) : (
        <div className="grid sm:grid-cols-2 gap-3 mt-4">
          {ordenadas.map(a => {
            const pasada = new Date(a.fecha) < new Date();
            return (
              <div key={a.id} className="bg-white rounded-xl border border-stone-200 p-5">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-stone-900 truncate">{a.nombre}</h3>
                    <p className="text-xs text-stone-500 mt-0.5">{new Date(a.fecha).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full shrink-0 ml-2 ${pasada ? 'bg-stone-100 text-stone-600' : 'bg-emerald-100 text-emerald-700'}`}>
                    {pasada ? 'Pasada' : 'Próxima'}
                  </span>
                </div>
                <div className="mt-3 pt-3 border-t border-stone-100">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs text-stone-500">Presupuesto</span>
                    <span className="font-semibold text-stone-900">{fmt(a.presupuesto)}</span>
                  </div>
                  <p className="text-xs text-stone-500">Responsable: <span className="text-stone-700">{a.responsable || '—'}</span></p>
                </div>
                <div className="flex gap-2 mt-3">
                  <button onClick={() => onEdit(a)} className="flex-1 text-xs py-1.5 text-stone-600 hover:bg-stone-100 rounded-lg flex items-center justify-center gap-1">
                    <Edit2 className="w-3 h-3" /> Editar
                  </button>
                  <button onClick={() => { if (confirm('¿Eliminar actividad?')) onDelete(a.id); }} className="flex-1 text-xs py-1.5 text-red-600 hover:bg-red-50 rounded-lg flex items-center justify-center gap-1">
                    <Trash2 className="w-3 h-3" /> Eliminar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ReportesView({ curso, alumnos, cuotasExpandidas, pagos, gastos, saldo, totalRecaudado, totalGastado, getEstadoAlumno, getEstadoAlumnoEnSubCuota, fmt }) {
  const exportXLSX = (rows, filename, sheetName = 'Reporte') => {
    const ws = XLSX.utils.aoa_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    XLSX.writeFile(wb, filename);
  };

  const exportEstado = () => {
    const rows = [
      ['Estado de Caja', curso.nombre], ['Fecha', new Date().toLocaleDateString('es-CL')], [],
      ['Concepto', 'Monto'],
      ['Total recaudado', totalRecaudado], ['Total gastado', totalGastado], ['Saldo disponible', saldo],
    ];
    exportXLSX(rows, `estado-caja-${curso.nombre}.xlsx`, 'Estado');
  };

  const exportAlumnos = () => {
    const rows = [['Alumno', 'Apoderado', 'Pagado', 'Debe', 'Estado']];
    alumnos.forEach(a => {
      const est = getEstadoAlumno(a.id);
      rows.push([a.nombre, a.apoderado || '', est.pagado, Math.max(0, est.saldo), est.saldo <= 0 ? 'Al día' : 'Debe']);
    });
    exportXLSX(rows, `reporte-alumnos-${curso.nombre}.xlsx`, 'Alumnos');
  };

  const exportMatriz = () => {
    const headers = ['Alumno', 'Apoderado', ...cuotasExpandidas.map(c => c.nombreCompleto), 'Total pagado', 'Saldo'];
    const rows = [headers];
    alumnos.forEach(a => {
      const row = [a.nombre, a.apoderado || ''];
      cuotasExpandidas.forEach(c => {
        const e = getEstadoAlumnoEnSubCuota(a.id, c.id);
        if (e.pagado >= c.montoParte) row.push('Pagado');
        else if (e.pagado > 0) row.push(`Parcial ${e.pagado}`);
        else row.push('Pendiente');
      });
      const total = getEstadoAlumno(a.id);
      row.push(total.pagado, Math.max(0, total.saldo));
      rows.push(row);
    });
    exportXLSX(rows, `matriz-pagos-${curso.nombre}.xlsx`, 'Matriz');
  };

  const exportGastos = () => {
    const rows = [['Fecha', 'Descripción', 'Categoría', 'Responsable', 'Monto']];
    gastos.forEach(g => rows.push([g.fecha, g.descripcion, g.categoria, g.responsable || '', g.monto]));
    exportXLSX(rows, `gastos-${curso.nombre}.xlsx`, 'Gastos');
  };

  const exportPagos = () => {
    const rows = [['Fecha', 'Alumno', 'Cuota', 'Método', 'Monto']];
    pagos.forEach(p => {
      const alumno = alumnos.find(a => a.id === p.alumnoId);
      const cuota = cuotasExpandidas.find(c => c.id === p.subCuotaId);
      rows.push([p.fecha, alumno?.nombre || '', cuota?.nombreCompleto || '', p.metodo, p.monto]);
    });
    exportXLSX(rows, `pagos-${curso.nombre}.xlsx`, 'Pagos');
  };

  const reportes = [
    { label: 'Matriz de pagos', desc: 'Alumnos × cuotas con estado de cada pago', onClick: exportMatriz, icon: Grid3x3, featured: true },
    { label: 'Estado de caja', desc: 'Resumen de ingresos, egresos y saldo', onClick: exportEstado, icon: Wallet },
    { label: 'Reporte por alumno', desc: 'Estado de cuenta de cada alumno', onClick: exportAlumnos, icon: Users },
    { label: 'Historial de pagos', desc: 'Todos los pagos recibidos', onClick: exportPagos, icon: CreditCard },
    { label: 'Detalle de gastos', desc: 'Todos los gastos registrados', onClick: exportGastos, icon: ShoppingBag },
  ];

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm text-stone-500 mb-1">Exportar información</p>
        <h1 className="text-3xl font-bold text-stone-900">Reportes</h1>
      </div>
      <div className="bg-gradient-to-br from-stone-800 to-stone-900 rounded-2xl p-6 text-white mb-6">
        <p className="text-stone-300 text-xs uppercase tracking-wider mb-2">Balance actual</p>
        <div className="grid grid-cols-3 gap-4">
          <div><p className="text-xs text-stone-400 mb-1">Ingresos</p><p className="text-lg font-bold">{fmt(totalRecaudado)}</p></div>
          <div><p className="text-xs text-stone-400 mb-1">Egresos</p><p className="text-lg font-bold">{fmt(totalGastado)}</p></div>
          <div><p className="text-xs text-stone-400 mb-1">Saldo</p><p className="text-lg font-bold text-emerald-300">{fmt(saldo)}</p></div>
        </div>
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        {reportes.map(r => {
          const Icon = r.icon;
          return (
            <button key={r.label} onClick={r.onClick}
              className={`bg-white border rounded-xl p-5 text-left hover:shadow-md transition-all group ${r.featured ? 'border-emerald-700 ring-1 ring-emerald-200' : 'border-stone-200 hover:border-emerald-700'}`}>
              <div className="flex items-start justify-between mb-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${r.featured ? 'bg-emerald-100' : 'bg-stone-100 group-hover:bg-emerald-100'}`}>
                  <Icon className={`w-5 h-5 transition-colors ${r.featured ? 'text-emerald-700' : 'text-stone-700 group-hover:text-emerald-700'}`} />
                </div>
                <Download className="w-4 h-4 text-stone-400" />
              </div>
              <div className="flex items-center gap-2 mb-1">
                <h3 className="font-semibold text-stone-900">{r.label}</h3>
                {r.featured && <span className="text-[10px] px-1.5 py-0.5 bg-emerald-700 text-white rounded-full font-semibold">NUEVO</span>}
              </div>
              <p className="text-xs text-stone-500">{r.desc}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function PasarelaView({ alumnos, cuotasExpandidas, getEstadoAlumno, getEstadoAlumnoEnSubCuota, fmt, onPago }) {
  const [selectedAlumno, setSelectedAlumno] = useState('');
  const [selectedCuota, setSelectedCuota] = useState('');
  const [monto, setMonto] = useState('');
  const [paso, setPaso] = useState('seleccion');

  const alumno = alumnos.find(a => a.id === Number(selectedAlumno));
  const cuota = cuotasExpandidas.find(c => c.id === selectedCuota);

  useEffect(() => {
    if (selectedCuota && selectedAlumno) {
      const c = cuotasExpandidas.find(x => x.id === selectedCuota);
      if (c) {
        const e = getEstadoAlumnoEnSubCuota(Number(selectedAlumno), selectedCuota);
        setMonto(String(e.debe));
      }
    }
  }, [selectedCuota, selectedAlumno]);

  const procesarPago = () => {
    if (!alumno || !cuota || !monto || Number(monto) <= 0) return;
    setPaso('procesando');
    setTimeout(() => {
      onPago({
        alumnoId: alumno.id,
        subCuotaId: cuota.id,
        monto: Number(monto),
        fecha: new Date().toISOString().split('T')[0],
        metodo: 'Pasarela (demo)',
        notas: 'Pago realizado desde portal del apoderado',
      });
      setPaso('exito');
    }, 1500);
  };

  const reset = () => {
    setSelectedAlumno(''); setSelectedCuota(''); setMonto(''); setPaso('seleccion');
  };

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm text-stone-500 mb-1">Para apoderados</p>
        <h1 className="text-3xl font-bold text-stone-900">Portal de pago</h1>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 flex gap-3">
        <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-xs text-amber-900">
          <p className="font-semibold mb-1">Modo demostración</p>
          <p>Esta pasarela <strong>simula</strong> el flujo de pago. Para cobros reales necesitas integrar Transbank Webpay, Flow, Mercado Pago o Khipu, lo que requiere backend y cuenta comercial.</p>
        </div>
      </div>

      {paso === 'seleccion' && (
        <div className="bg-white rounded-2xl border border-stone-200 p-6 max-w-md">
          <h2 className="font-semibold text-stone-900 mb-4">Paga tu cuota</h2>
          <div className="space-y-4">
            <Select label="¿Quién paga? *" value={selectedAlumno} onChange={setSelectedAlumno}
              options={alumnos.map(a => ({ value: a.id, label: a.nombre }))} placeholder="Seleccionar alumno" />

            {alumno && (
              <div className="bg-stone-50 rounded-lg p-3">
                <p className="text-xs text-stone-500 mb-1">Estado de cuenta de {alumno.nombre}</p>
                <p className="text-sm font-bold text-stone-900">Saldo total: {fmt(Math.max(0, getEstadoAlumno(alumno.id).saldo))}</p>
              </div>
            )}

            <Select label="Cuota a pagar *" value={selectedCuota} onChange={setSelectedCuota}
              options={cuotasExpandidas
                .filter(c => !alumno || getEstadoAlumnoEnSubCuota(alumno.id, c.id).debe > 0)
                .map(c => ({ value: c.id, label: `${c.nombreCompleto} · ${fmt(c.montoParte)}` }))}
              placeholder="Seleccionar cuota" />

            <Field label="Monto a pagar (CLP) *" type="number" value={monto} onChange={setMonto} />
            <p className="text-xs text-stone-500 -mt-2">Puedes pagar el total o un abono parcial.</p>
          </div>

          <button onClick={procesarPago} disabled={!alumno || !cuota || !monto || Number(monto) <= 0}
            className="w-full mt-5 bg-emerald-800 hover:bg-emerald-900 disabled:bg-stone-300 text-white font-semibold py-3 rounded-xl flex items-center justify-center gap-2">
            <CardIcon className="w-4 h-4" /> Pagar {monto ? fmt(Number(monto)) : ''}
          </button>
          <p className="text-[11px] text-center text-stone-500 mt-3">Pago seguro · Datos cifrados</p>
        </div>
      )}

      {paso === 'procesando' && (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 max-w-md text-center">
          <div className="w-16 h-16 border-4 border-stone-200 border-t-emerald-700 rounded-full animate-spin mx-auto mb-4"></div>
          <h2 className="font-semibold text-stone-900 mb-1">Procesando pago</h2>
          <p className="text-sm text-stone-500">Conectando con pasarela...</p>
        </div>
      )}

      {paso === 'exito' && (
        <div className="bg-white rounded-2xl border border-emerald-200 p-8 max-w-md text-center">
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-9 h-9 text-emerald-700" />
          </div>
          <h2 className="text-xl font-bold text-stone-900 mb-1">¡Pago realizado!</h2>
          <p className="text-sm text-stone-500 mb-5">El pago se registró correctamente.</p>
          <div className="bg-stone-50 rounded-lg p-4 text-left mb-5 text-sm">
            <div className="flex justify-between mb-1"><span className="text-stone-500">Alumno</span><span className="font-medium text-stone-900">{alumno?.nombre}</span></div>
            <div className="flex justify-between mb-1"><span className="text-stone-500">Cuota</span><span className="font-medium text-stone-900">{cuota?.nombreCompleto}</span></div>
            <div className="flex justify-between mb-1"><span className="text-stone-500">Monto</span><span className="font-bold text-stone-900">{fmt(Number(monto))}</span></div>
            <div className="flex justify-between"><span className="text-stone-500">Fecha</span><span className="font-medium text-stone-900">{new Date().toLocaleDateString('es-CL')}</span></div>
          </div>
          <button onClick={reset} className="w-full bg-emerald-800 hover:bg-emerald-900 text-white font-semibold py-3 rounded-xl">
            Realizar otro pago
          </button>
        </div>
      )}
    </div>
  );
}

function ConfigView({ curso, onSave }) {
  const [form, setForm] = useState(curso);
  const [importError, setImportError] = useState('');
  const fileRef = useRef();

  const handleImportFile = async (e) => {
    setImportError('');
    const file = e.target.files[0];
    if (!file) return;
    if (!confirm('Esto reemplazará TODOS los datos actuales con los del archivo. ¿Continuar?')) {
      e.target.value = '';
      return;
    }
    try {
      const text = await file.text();
      const bundle = JSON.parse(text);
      if (!bundle.curso || !bundle.alumnos) {
        setImportError('El archivo no tiene el formato correcto');
        return;
      }
      await Promise.all([
        window.storage.set('curso', JSON.stringify(bundle.curso)),
        window.storage.set('alumnos', JSON.stringify(bundle.alumnos || [])),
        window.storage.set('cuotas', JSON.stringify(bundle.cuotas || [])),
        window.storage.set('pagos', JSON.stringify(bundle.pagos || [])),
        window.storage.set('gastos', JSON.stringify(bundle.gastos || [])),
        window.storage.set('actividades', JSON.stringify(bundle.actividades || [])),
      ]);
      location.reload();
    } catch (err) {
      setImportError('Error al leer el archivo: ' + err.message);
    }
  };

  const resetAll = async () => {
    if (!confirm('¿Borrar TODOS los datos? Esta acción no se puede deshacer.')) return;
    try {
      await Promise.all([
        window.storage.delete('curso'), window.storage.delete('alumnos'), window.storage.delete('cuotas'),
        window.storage.delete('pagos'), window.storage.delete('gastos'), window.storage.delete('actividades'),
      ]);
      location.reload();
    } catch (e) { console.error(e); }
  };
  return (
    <div>
      <div className="mb-6">
        <p className="text-sm text-stone-500 mb-1">Datos del curso</p>
        <h1 className="text-3xl font-bold text-stone-900">Configuración</h1>
      </div>
      <div className="bg-white rounded-xl border border-stone-200 p-6 mb-6">
        <h3 className="font-semibold text-stone-900 mb-4">Información del curso</h3>
        <div className="space-y-4">
          <Field label="Nombre del curso" value={form.nombre} onChange={v => setForm({ ...form, nombre: v })} />
          <Field label="Colegio" value={form.colegio} onChange={v => setForm({ ...form, colegio: v })} />
          <Field label="Año escolar" type="number" value={form.anio} onChange={v => setForm({ ...form, anio: Number(v) })} />
          <Field label="Tesorero principal" value={form.tesorero} onChange={v => setForm({ ...form, tesorero: v })} />
          <Field label="Tesorero apoyo" value={form.tesoreroApoyo || ''} onChange={v => setForm({ ...form, tesoreroApoyo: v })} />
          <Field label="Datos bancarios (se incluyen en recordatorios)" placeholder="Banco, tipo de cuenta, número, RUT, nombre..." value={form.datosBanco || ''} onChange={v => setForm({ ...form, datosBanco: v })} textarea />
        </div>
        <button onClick={() => onSave(form)} className="mt-5 bg-emerald-800 hover:bg-emerald-900 text-white font-semibold px-5 py-2.5 rounded-xl text-sm">
          Guardar cambios
        </button>
      </div>

      <div className="bg-white rounded-xl border border-stone-200 p-6 mb-6">
        <h3 className="font-semibold text-stone-900 mb-1">Importar datos</h3>
        <p className="text-xs text-stone-500 mb-4">Carga un archivo JSON con datos preparados (reemplaza todo lo actual).</p>
        <input ref={fileRef} type="file" accept=".json" onChange={handleImportFile} className="hidden" />
        <button onClick={() => fileRef.current?.click()} className="bg-stone-800 hover:bg-stone-900 text-white font-semibold px-4 py-2 rounded-lg text-sm flex items-center gap-2">
          <Upload className="w-4 h-4" /> Importar archivo JSON
        </button>
        {importError && <p className="text-xs text-red-600 mt-3">{importError}</p>}
      </div>

      <div className="bg-white rounded-xl border border-red-200 p-6">
        <h3 className="font-semibold text-red-700 mb-1">Zona de riesgo</h3>
        <p className="text-xs text-stone-500 mb-4">Borra todos los datos de la app.</p>
        <button onClick={resetAll} className="bg-red-600 hover:bg-red-700 text-white font-semibold px-4 py-2 rounded-lg text-sm">
          Borrar todos los datos
        </button>
      </div>
    </div>
  );
}

function ViewHeader({ title, subtitle, onAdd, addLabel, disabled }) {
  return (
    <div className="flex items-end justify-between mb-4 flex-wrap gap-3">
      <div>
        <p className="text-sm text-stone-500 mb-1">{subtitle}</p>
        <h1 className="text-3xl font-bold text-stone-900">{title}</h1>
      </div>
      {onAdd && (
        <button onClick={onAdd} disabled={disabled}
          className="bg-emerald-800 hover:bg-emerald-900 disabled:bg-stone-300 disabled:cursor-not-allowed text-white font-semibold px-4 py-2.5 rounded-xl text-sm flex items-center gap-2">
          <Plus className="w-4 h-4" /> {addLabel}
        </button>
      )}
    </div>
  );
}

function SearchBar({ value, onChange, placeholder }) {
  return (
    <div className="relative">
      <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
      <input type="text" placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)}
        className="w-full bg-white border border-stone-200 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-emerald-700" />
    </div>
  );
}

function EmptyMainState({ icon: Icon, title, text, onAction, actionLabel }) {
  return (
    <div className="bg-white rounded-xl border border-dashed border-stone-300 py-12 px-6 text-center mt-4">
      <div className="w-14 h-14 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-4">
        <Icon className="w-7 h-7 text-stone-400" />
      </div>
      <h3 className="font-semibold text-stone-900 mb-1">{title}</h3>
      <p className="text-sm text-stone-500 mb-5 max-w-sm mx-auto">{text}</p>
      {onAction && (
        <button onClick={onAction} className="bg-emerald-800 hover:bg-emerald-900 text-white font-semibold px-5 py-2.5 rounded-xl text-sm inline-flex items-center gap-2">
          <Plus className="w-4 h-4" /> {actionLabel}
        </button>
      )}
    </div>
  );
}

function Field({ label, value, onChange, type = 'text', placeholder, textarea }) {
  return (
    <div>
      <label className="block text-xs font-medium text-stone-700 mb-1.5">{label}</label>
      {textarea ? (
        <textarea value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={3}
          className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-700 focus:bg-white transition-colors" />
      ) : (
        <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
          className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-700 focus:bg-white transition-colors" />
      )}
    </div>
  );
}

function Select({ label, value, onChange, options, placeholder }) {
  return (
    <div>
      <label className="block text-xs font-medium text-stone-700 mb-1.5">{label}</label>
      <select value={value} onChange={e => onChange(e.target.value)}
        className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-700 focus:bg-white transition-colors">
        {placeholder && <option value="">{placeholder}</option>}
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

function Modal({ title, children, onClose }) {
  return (
    <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-end md:items-center justify-center p-0 md:p-4">
      <div className="bg-white rounded-t-2xl md:rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-stone-200 px-5 py-4 flex items-center justify-between">
          <h3 className="font-semibold text-stone-900">{title}</h3>
          <button onClick={onClose} className="p-1 hover:bg-stone-100 rounded-lg">
            <X className="w-5 h-5 text-stone-500" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function AlumnoModal({ data, onSave, onClose }) {
  const [form, setForm] = useState(data || { nombre: '', apoderado: '', telefono: '', email: '' });
  return (
    <Modal title={data ? 'Editar alumno' : 'Nuevo alumno'} onClose={onClose}>
      <div className="space-y-4">
        <Field label="Nombre del alumno *" value={form.nombre} onChange={v => setForm({ ...form, nombre: v })} />
        <Field label="Apoderado" value={form.apoderado} onChange={v => setForm({ ...form, apoderado: v })} />
        <Field label="Teléfono" value={form.telefono} onChange={v => setForm({ ...form, telefono: v })} placeholder="+56 9 ..." />
        <Field label="Email" type="email" value={form.email} onChange={v => setForm({ ...form, email: v })} />
      </div>
      <button onClick={() => form.nombre && onSave(form)} className="w-full mt-5 bg-emerald-800 hover:bg-emerald-900 text-white font-semibold py-2.5 rounded-xl text-sm">
        {data ? 'Guardar cambios' : 'Agregar alumno'}
      </button>
    </Modal>
  );
}

function CuotaModal({ data, onSave, onClose }) {
  const [form, setForm] = useState(data || {
    nombre: '', tipo: 'anual', monto: '', partes: 1,
    vencimiento: new Date().toISOString().split('T')[0],
  });
  const partes = Number(form.partes) || 1;
  const montoPorParte = form.monto && partes > 1 ? Math.round(Number(form.monto) / partes) : null;

  return (
    <Modal title={data ? 'Editar cuota' : 'Nueva cuota'} onClose={onClose}>
      <div className="space-y-4">
        <Field label="Nombre de la cuota *" placeholder="Ej: Cuota anual" value={form.nombre} onChange={v => setForm({ ...form, nombre: v })} />
        <Select label="Tipo" value={form.tipo} onChange={v => setForm({ ...form, tipo: v })}
          options={[
            { value: 'anual', label: 'Anual' },
            { value: 'mensual', label: 'Mensual' },
            { value: 'actividad', label: 'Actividad' },
            { value: 'extraordinaria', label: 'Extraordinaria' },
          ]} />
        <Field label="Monto total por alumno (CLP) *" type="number" value={form.monto} onChange={v => setForm({ ...form, monto: v })} />

        <div>
          <label className="block text-xs font-medium text-stone-700 mb-1.5">Pagar en cuántas cuotas</label>
          <div className="grid grid-cols-4 gap-2">
            {[1, 2, 3, 4].map(n => (
              <button key={n} type="button" onClick={() => setForm({ ...form, partes: n })}
                className={`py-2 text-sm rounded-lg border font-medium ${partes === n ? 'bg-emerald-800 text-white border-emerald-800' : 'bg-white border-stone-300 text-stone-700 hover:bg-stone-50'}`}>
                {n === 1 ? '1 pago' : `${n} pagos`}
              </button>
            ))}
          </div>
          {montoPorParte && partes > 1 && (
            <p className="text-xs text-emerald-700 mt-2 bg-emerald-50 rounded-lg px-3 py-2">
              Se crearán {partes} pagos de ${montoPorParte.toLocaleString('es-CL')} cada uno, con vencimientos mensuales desde la fecha indicada.
            </p>
          )}
        </div>

        <Field label={partes > 1 ? 'Vencimiento del primer pago *' : 'Fecha de vencimiento *'}
          type="date" value={form.vencimiento} onChange={v => setForm({ ...form, vencimiento: v })} />
      </div>
      <button onClick={() => form.nombre && form.monto && onSave(form)} className="w-full mt-5 bg-emerald-800 hover:bg-emerald-900 text-white font-semibold py-2.5 rounded-xl text-sm">
        {data ? 'Guardar cambios' : 'Crear cuota'}
      </button>
    </Modal>
  );
}

function PagoModal({ alumnos, cuotasExpandidas, pagos, onSave, onClose }) {
  const [form, setForm] = useState({
    alumnoId: '', subCuotaId: '', monto: '',
    fecha: new Date().toISOString().split('T')[0],
    metodo: 'Transferencia', notas: '',
  });

  useEffect(() => {
    if (form.subCuotaId && form.alumnoId && !form.monto) {
      const c = cuotasExpandidas.find(x => x.id === form.subCuotaId);
      if (c) {
        const yaPagado = pagos.filter(p => p.subCuotaId === form.subCuotaId && p.alumnoId === Number(form.alumnoId)).reduce((s, p) => s + p.monto, 0);
        setForm(f => ({ ...f, monto: Math.max(0, c.montoParte - yaPagado) }));
      }
    }
  }, [form.subCuotaId, form.alumnoId]);

  return (
    <Modal title="Registrar pago" onClose={onClose}>
      <div className="space-y-4">
        <Select label="Alumno *" value={form.alumnoId} onChange={v => setForm({ ...form, alumnoId: Number(v) })}
          options={alumnos.map(a => ({ value: a.id, label: a.nombre }))} placeholder="Seleccionar alumno" />
        <Select label="Cuota *" value={form.subCuotaId} onChange={v => setForm({ ...form, subCuotaId: v })}
          options={cuotasExpandidas.map(c => ({ value: c.id, label: c.nombreCompleto }))} placeholder="Seleccionar cuota" />
        <Field label="Monto (CLP) *" type="number" value={form.monto} onChange={v => setForm({ ...form, monto: v })} />
        <Field label="Fecha *" type="date" value={form.fecha} onChange={v => setForm({ ...form, fecha: v })} />
        <Select label="Método de pago" value={form.metodo} onChange={v => setForm({ ...form, metodo: v })}
          options={[
            { value: 'Transferencia', label: 'Transferencia' },
            { value: 'Efectivo', label: 'Efectivo' },
            { value: 'Depósito', label: 'Depósito' },
            { value: 'Pasarela', label: 'Pasarela online' },
            { value: 'Otro', label: 'Otro' },
          ]} />
        <Field label="Notas" value={form.notas} onChange={v => setForm({ ...form, notas: v })} textarea placeholder="N° comprobante, observaciones..." />
      </div>
      <button onClick={() => form.alumnoId && form.subCuotaId && form.monto && onSave(form)} className="w-full mt-5 bg-emerald-800 hover:bg-emerald-900 text-white font-semibold py-2.5 rounded-xl text-sm">
        Registrar pago
      </button>
    </Modal>
  );
}

function GastoModal({ data, onSave, onClose }) {
  const [form, setForm] = useState(data || {
    descripcion: '', categoria: 'convivencia', monto: '',
    fecha: new Date().toISOString().split('T')[0], responsable: '', notas: '',
  });
  return (
    <Modal title={data ? 'Editar gasto' : 'Registrar gasto'} onClose={onClose}>
      <div className="space-y-4">
        <Field label="Descripción *" placeholder="Ej: Torta cumpleaños" value={form.descripcion} onChange={v => setForm({ ...form, descripcion: v })} />
        <Select label="Categoría" value={form.categoria} onChange={v => setForm({ ...form, categoria: v })}
          options={[
            { value: 'convivencia', label: 'Convivencia' }, { value: 'paseo', label: 'Paseo' },
            { value: 'regalo profesora', label: 'Regalo profesora' }, { value: 'decoración', label: 'Decoración' },
            { value: 'deportes', label: 'Actividades deportivas' }, { value: 'graduación', label: 'Graduación' },
            { value: 'imprevistos', label: 'Imprevistos' }, { value: 'otro', label: 'Otro' },
          ]} />
        <Field label="Monto (CLP) *" type="number" value={form.monto} onChange={v => setForm({ ...form, monto: v })} />
        <Field label="Fecha *" type="date" value={form.fecha} onChange={v => setForm({ ...form, fecha: v })} />
        <Field label="Responsable" value={form.responsable} onChange={v => setForm({ ...form, responsable: v })} />
        <Field label="Notas" value={form.notas} onChange={v => setForm({ ...form, notas: v })} textarea />
      </div>
      <button onClick={() => form.descripcion && form.monto && onSave(form)} className="w-full mt-5 bg-emerald-800 hover:bg-emerald-900 text-white font-semibold py-2.5 rounded-xl text-sm">
        {data ? 'Guardar cambios' : 'Registrar gasto'}
      </button>
    </Modal>
  );
}

function ActividadModal({ data, onSave, onClose }) {
  const [form, setForm] = useState(data || {
    nombre: '', fecha: new Date().toISOString().split('T')[0],
    presupuesto: '', responsable: '', estado: 'planificada', notas: '',
  });
  return (
    <Modal title={data ? 'Editar actividad' : 'Nueva actividad'} onClose={onClose}>
      <div className="space-y-4">
        <Field label="Nombre *" placeholder="Ej: Paseo de curso" value={form.nombre} onChange={v => setForm({ ...form, nombre: v })} />
        <Field label="Fecha *" type="date" value={form.fecha} onChange={v => setForm({ ...form, fecha: v })} />
        <Field label="Presupuesto estimado (CLP)" type="number" value={form.presupuesto} onChange={v => setForm({ ...form, presupuesto: v })} />
        <Field label="Responsable" value={form.responsable} onChange={v => setForm({ ...form, responsable: v })} />
        <Select label="Estado" value={form.estado} onChange={v => setForm({ ...form, estado: v })}
          options={[
            { value: 'planificada', label: 'Planificada' }, { value: 'en curso', label: 'En curso' },
            { value: 'realizada', label: 'Realizada' }, { value: 'cancelada', label: 'Cancelada' },
          ]} />
        <Field label="Notas" value={form.notas} onChange={v => setForm({ ...form, notas: v })} textarea />
      </div>
      <button onClick={() => form.nombre && form.fecha && onSave(form)} className="w-full mt-5 bg-emerald-800 hover:bg-emerald-900 text-white font-semibold py-2.5 rounded-xl text-sm">
        {data ? 'Guardar cambios' : 'Crear actividad'}
      </button>
    </Modal>
  );
}

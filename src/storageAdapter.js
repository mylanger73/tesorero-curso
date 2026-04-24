// Adaptador Supabase v2 - arreglado
// - Maneja correctamente IDs locales (timestamp) vs UUIDs de Supabase
// - Mantiene un mapeo en memoria entre ambos
// - No envía IDs locales a Supabase (los genera Supabase)

import { supabase } from './supabaseClient'

let cache = {}
let currentCursoId = null
let currentUserId = null
let initialLoadDone = false

// Mapeos localId <-> uuid para poder traducir en ambos sentidos
const idMap = {
  alumnos: new Map(),  // localId -> uuid
  cuotas: new Map(),
  pagos: new Map(),
  gastos: new Map(),
  actividades: new Map(),
}
const reverseIdMap = {
  alumnos: new Map(),  // uuid -> localId
  cuotas: new Map(),
  pagos: new Map(),
  gastos: new Map(),
  actividades: new Map(),
}

function isUuid(id) {
  return typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}/i.test(id)
}

// Mapeo camelCase (app) <-> snake_case (BD)
const toDb = {
  curso: (c) => ({
    nombre: c.nombre,
    colegio: c.colegio,
    anio: c.anio,
    tesorero: c.tesorero,
    tesorero_apoyo: c.tesoreroApoyo || null,
    datos_banco: c.datosBanco || null,
    tesorero_user_id: currentUserId,
  }),
  alumno: (a) => ({
    curso_id: currentCursoId,
    nombre: a.nombre,
    apoderado: a.apoderado || null,
    telefono: a.telefono || null,
    email: a.email || null,
  }),
  cuota: (c) => ({
    curso_id: currentCursoId,
    nombre: c.nombre,
    tipo: c.tipo || 'anual',
    monto: Number(c.monto),
    partes: Number(c.partes) || 1,
    vencimiento: c.vencimiento,
  }),
  pago: (p, getRealId) => {
    let cuotaId = p.subCuotaId
    let subCuotaNum = 1
    if (typeof p.subCuotaId === 'string' && p.subCuotaId.includes('_p')) {
      const [uuidPart, partePart] = p.subCuotaId.split('_p')
      cuotaId = uuidPart
      subCuotaNum = parseInt(partePart, 10) || 1
    }
    // Traducir alumno_id local a uuid si es necesario
    const alumnoIdReal = getRealId('alumnos', p.alumnoId) || p.alumnoId
    const cuotaIdReal = getRealId('cuotas', cuotaId) || cuotaId
    return {
      curso_id: currentCursoId,
      alumno_id: alumnoIdReal,
      cuota_id: cuotaIdReal,
      sub_cuota_num: subCuotaNum,
      monto: Number(p.monto),
      fecha: p.fecha,
      metodo: p.metodo || 'Transferencia',
      notas: p.notas || null,
    }
  },
  gasto: (g) => ({
    curso_id: currentCursoId,
    descripcion: g.descripcion,
    categoria: g.categoria || 'otro',
    monto: Number(g.monto),
    fecha: g.fecha,
    responsable: g.responsable || null,
    notas: g.notas || null,
  }),
  actividad: (a) => ({
    curso_id: currentCursoId,
    nombre: a.nombre,
    fecha: a.fecha,
    presupuesto: Number(a.presupuesto) || 0,
    responsable: a.responsable || null,
    estado: a.estado || 'planificada',
    notas: a.notas || null,
  }),
}

// Buscar el uuid real de un localId, si existe
function getRealId(tipo, localId) {
  if (isUuid(localId)) return localId  // ya es uuid
  return idMap[tipo]?.get(String(localId))
}

const fromDb = {
  curso: (r) => ({
    id: r.id,
    nombre: r.nombre,
    colegio: r.colegio,
    anio: r.anio,
    tesorero: r.tesorero,
    tesoreroApoyo: r.tesorero_apoyo,
    datosBanco: r.datos_banco,
  }),
  alumno: (r) => ({
    id: r.id,
    nombre: r.nombre,
    apoderado: r.apoderado,
    telefono: r.telefono,
    email: r.email,
  }),
  cuota: (r) => ({
    id: r.id,
    nombre: r.nombre,
    tipo: r.tipo,
    monto: r.monto,
    partes: r.partes,
    vencimiento: r.vencimiento,
  }),
  pago: (r) => ({
    id: r.id,
    alumnoId: r.alumno_id,
    subCuotaId: r.partes > 1 || r.sub_cuota_num > 1 ? `${r.cuota_id}_p${r.sub_cuota_num}` : r.cuota_id,
    monto: r.monto,
    fecha: r.fecha,
    metodo: r.metodo,
    notas: r.notas,
  }),
  gasto: (r) => ({
    id: r.id,
    descripcion: r.descripcion,
    categoria: r.categoria,
    monto: r.monto,
    fecha: r.fecha,
    responsable: r.responsable,
    notas: r.notas,
  }),
  actividad: (r) => ({
    id: r.id,
    nombre: r.nombre,
    fecha: r.fecha,
    presupuesto: r.presupuesto,
    responsable: r.responsable,
    estado: r.estado,
    notas: r.notas,
  }),
}

async function loadFromSupabase() {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return
  currentUserId = user.id

  const { data: cursos, error: cursoError } = await supabase
    .from('cursos')
    .select('*')
    .limit(1)

  if (cursoError) {
    console.error('Error cargando cursos:', cursoError.message || cursoError)
    initialLoadDone = true
    return
  }

  if (!cursos || cursos.length === 0) {
    cache = {}
    initialLoadDone = true
    return
  }

  const curso = cursos[0]
  currentCursoId = curso.id
  cache.curso = fromDb.curso(curso)

  const [alumnosRes, cuotasRes, pagosRes, gastosRes, actividadesRes] = await Promise.all([
    supabase.from('alumnos').select('*').eq('curso_id', curso.id).order('nombre'),
    supabase.from('cuotas').select('*').eq('curso_id', curso.id).order('vencimiento'),
    supabase.from('pagos').select('*').eq('curso_id', curso.id).order('fecha', { ascending: false }),
    supabase.from('gastos').select('*').eq('curso_id', curso.id).order('fecha', { ascending: false }),
    supabase.from('actividades').select('*').eq('curso_id', curso.id).order('fecha'),
  ])

  cache.alumnos = (alumnosRes.data || []).map(fromDb.alumno)
  cache.cuotas = (cuotasRes.data || []).map(fromDb.cuota)
  cache.pagos = (pagosRes.data || []).map(fromDb.pago)
  cache.gastos = (gastosRes.data || []).map(fromDb.gasto)
  cache.actividades = (actividadesRes.data || []).map(fromDb.actividad)

  initialLoadDone = true
}

async function saveCurso(curso) {
  if (cache.curso && isUuid(cache.curso.id)) {
    const { error } = await supabase.from('cursos').update(toDb.curso(curso)).eq('id', cache.curso.id)
    if (error) {
      console.error('Error actualizando curso:', error.message)
      return
    }
    cache.curso = { ...curso, id: cache.curso.id }
  } else {
    const { data, error } = await supabase.from('cursos').insert(toDb.curso(curso)).select().single()
    if (error) {
      console.error('Error creando curso:', error.message)
      return
    }
    currentCursoId = data.id
    cache.curso = fromDb.curso(data)
  }
}

// Sincroniza un array con su tabla. Maneja inserts, updates, deletes.
async function syncArray(key, items) {
  if (!currentCursoId) return items

  const tableConfig = {
    alumnos: { name: 'alumnos', toDbFn: toDb.alumno, fromDbFn: fromDb.alumno },
    cuotas: { name: 'cuotas', toDbFn: toDb.cuota, fromDbFn: fromDb.cuota },
    pagos: { name: 'pagos', toDbFn: (p) => toDb.pago(p, getRealId), fromDbFn: fromDb.pago },
    gastos: { name: 'gastos', toDbFn: toDb.gasto, fromDbFn: fromDb.gasto },
    actividades: { name: 'actividades', toDbFn: toDb.actividad, fromDbFn: fromDb.actividad },
  }[key]

  if (!tableConfig) return items

  const { data: existing, error: listError } = await supabase
    .from(tableConfig.name)
    .select('id')
    .eq('curso_id', currentCursoId)

  if (listError) {
    console.error(`Error listando ${tableConfig.name}:`, listError.message)
    return items
  }

  const existingUuids = new Set((existing || []).map(r => r.id))

  // UUIDs que están en items (ya sincronizados previamente)
  const localUuids = new Set(items.filter(i => isUuid(i.id)).map(i => i.id))

  // Borrar los que ya no están en items
  const toDelete = [...existingUuids].filter(uuid => !localUuids.has(uuid))
  if (toDelete.length > 0) {
    await supabase.from(tableConfig.name).delete().in('id', toDelete)
  }

  // Separar: items nuevos (sin uuid) y existentes (con uuid)
  const toInsert = items.filter(i => !isUuid(i.id))
  const toUpdate = items.filter(i => isUuid(i.id))

  // INSERT los nuevos
  const updatedItems = [...items]
  if (toInsert.length > 0) {
    const rows = toInsert.map(i => {
      const dbRow = tableConfig.toDbFn(i)
      delete dbRow.id  // que Supabase lo genere
      return dbRow
    })
    const { data: inserted, error: insertError } = await supabase
      .from(tableConfig.name)
      .insert(rows)
      .select()

    if (insertError) {
      console.error(`Error insertando en ${tableConfig.name}:`, insertError.message)
    } else if (inserted) {
      // Asignar uuids reales a los items locales
      inserted.forEach((row, idx) => {
        const originalItem = toInsert[idx]
        const originalLocalId = originalItem.id
        // Guardar mapeo local -> uuid
        idMap[key].set(String(originalLocalId), row.id)
        reverseIdMap[key].set(row.id, String(originalLocalId))
        // Actualizar el item con el uuid real
        const idxInUpdated = updatedItems.findIndex(i => i === originalItem || (i.id === originalLocalId && !isUuid(i.id)))
        if (idxInUpdated >= 0) {
          updatedItems[idxInUpdated] = { ...originalItem, id: row.id }
        }
      })
    }
  }

  // UPDATE los existentes
  for (const item of toUpdate) {
    const dbRow = tableConfig.toDbFn(item)
    delete dbRow.id
    const { error: updateError } = await supabase
      .from(tableConfig.name)
      .update(dbRow)
      .eq('id', item.id)
    if (updateError) {
      console.error(`Error actualizando en ${tableConfig.name}:`, updateError.message)
    }
  }

  return updatedItems
}

export async function initStorage() {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return false
  await loadFromSupabase()
  return true
}

export function installStorageAdapter() {
  window.storage = {
    get: async (key) => {
      if (!initialLoadDone) await loadFromSupabase()
      const value = cache[key]
      if (value === undefined || value === null) {
        throw new Error('Key not found')
      }
      return { key, value: JSON.stringify(value) }
    },
    set: async (key, value) => {
      const parsed = JSON.parse(value)

      try {
        if (key === 'curso') {
          await saveCurso(parsed)
        } else if (Array.isArray(parsed)) {
          const updated = await syncArray(key, parsed)
          cache[key] = updated
          return { key, value: JSON.stringify(updated) }
        } else {
          cache[key] = parsed
        }
      } catch (e) {
        console.error(`Error sincronizando ${key}:`, e.message || e)
        cache[key] = parsed
      }

      return { key, value }
    },
    delete: async (key) => {
      if (key === 'curso' && cache.curso && isUuid(cache.curso.id)) {
        await supabase.from('cursos').delete().eq('id', cache.curso.id)
      }
      delete cache[key]
      return { key, deleted: true }
    },
    list: async () => ({ keys: Object.keys(cache) }),
  }
}

export async function logout() {
  await supabase.auth.signOut()
  cache = {}
  currentCursoId = null
  currentUserId = null
  initialLoadDone = false
  Object.values(idMap).forEach(m => m.clear())
  Object.values(reverseIdMap).forEach(m => m.clear())
  window.location.reload()
}

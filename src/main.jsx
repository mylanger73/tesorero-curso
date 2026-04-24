import React, { useState, useEffect } from 'react'
import ReactDOM from 'react-dom/client'
import TesoreroCurso from './TesoreroCurso.jsx'
import Login from './Login.jsx'
import { supabase } from './supabaseClient'
import { installStorageAdapter, initStorage, logout } from './storageAdapter'
import { LogOut } from 'lucide-react'
import './index.css'

function App() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [storageReady, setStorageReady] = useState(false)

  useEffect(() => {
    // Instalar el adaptador de storage antes de montar la app
    installStorageAdapter()

    // Verificar sesión actual
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setSession(session)
      if (session) {
        await initStorage()
        setStorageReady(true)
      }
      setLoading(false)
    })

    // Escuchar cambios de sesión
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session)
      if (session) {
        await initStorage()
        setStorageReady(true)
      } else {
        setStorageReady(false)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <div className="w-12 h-12 border-2 border-stone-300 border-t-emerald-700 rounded-full animate-spin"></div>
      </div>
    )
  }

  if (!session) return <Login />

  if (!storageReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <div className="text-center">
          <div className="w-12 h-12 border-2 border-stone-300 border-t-emerald-700 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-stone-600 text-sm">Cargando tus datos...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="relative">
      <TesoreroCurso />
      <button
        onClick={logout}
        title="Cerrar sesión"
        className="fixed top-3 right-3 lg:top-4 lg:right-4 z-50 bg-white hover:bg-stone-50 border border-stone-200 rounded-full p-2 shadow-sm transition-colors"
      >
        <LogOut className="w-4 h-4 text-stone-600" />
      </button>
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)

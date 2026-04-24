import React, { useState } from 'react'
import { supabase } from './supabaseClient'
import { Wallet, Mail, CheckCircle2 } from 'lucide-react'

export default function Login() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: window.location.origin,
        },
      })
      if (error) throw error
      setSent(true)
    } catch (err) {
      setError(err.message || 'Error al enviar el link')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-stone-50 via-stone-100 to-emerald-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 border border-stone-200">
        <div className="w-14 h-14 bg-emerald-800 rounded-2xl flex items-center justify-center mb-5">
          <Wallet className="w-7 h-7 text-white" />
        </div>

        {!sent ? (
          <>
            <h1 className="text-2xl font-bold text-stone-900 mb-2">Tesorero Curso</h1>
            <p className="text-stone-600 text-sm mb-6">Ingresa tu correo y te enviaremos un link para entrar. Sin contraseñas.</p>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">Correo electrónico</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tucorreo@ejemplo.cl"
                  className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-700 focus:bg-white"
                />
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-800">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !email}
                className="w-full bg-emerald-800 hover:bg-emerald-900 disabled:bg-stone-300 text-white font-semibold py-3 rounded-xl flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    Enviando...
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4" /> Enviar link
                  </>
                )}
              </button>
            </form>

            <p className="text-xs text-stone-500 text-center mt-5">
              Al ingresar aceptas que este sitio puede guardar los datos del curso.
            </p>
          </>
        ) : (
          <div className="text-center py-4">
            <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-9 h-9 text-emerald-700" />
            </div>
            <h2 className="text-xl font-bold text-stone-900 mb-2">Revisa tu correo</h2>
            <p className="text-sm text-stone-600 mb-1">Enviamos un link a:</p>
            <p className="text-sm font-semibold text-stone-900 mb-4">{email}</p>
            <p className="text-xs text-stone-500 mb-5">Abre el correo y haz click en el link para entrar. Puede tardar 1-2 minutos en llegar. Revisa también la carpeta de spam.</p>
            <button
              onClick={() => { setSent(false); setEmail('') }}
              className="text-xs text-emerald-700 hover:text-emerald-800 font-medium"
            >
              Usar otro correo
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

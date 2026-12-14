import {
  AlertCircle,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { api } from '../lib/api'

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.com$/i

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const isSignup = mode === 'signup'
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    setError('')
    setPassword('')
    setConfirmPassword('')
    const state = location.state as { registeredEmail?: string; message?: string } | null
    if (!isSignup && state?.message) {
      setSuccessMsg(state.message)
      if (state.registeredEmail) setEmail(state.registeredEmail)
    } else {
      setSuccessMsg('')
    }
  }, [isSignup, location.state])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccessMsg('')

    const cleanEmail = email.trim().toLowerCase()
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setError('Please enter a valid email address ending with .com (e.g. name@gmail.com).')
      return
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    if (isSignup && password !== confirmPassword) {
      setError('Password and Re-enter Password do not match.')
      return
    }

    setLoading(true)
    try {
      if (isSignup) {
        await api.post('/auth/signup', {
          email: cleanEmail,
          password,
          confirmPassword,
        })
        navigate('/login', {
          state: {
            registeredEmail: cleanEmail,
            message: 'Account created successfully! Sign in with the same email and password.',
          },
        })
      } else {
        const res = await api.post('/auth/login', {
          email: cleanEmail,
          password,
        })
        localStorage.setItem('vocavision_token', res.data.token)
        navigate('/dashboard')
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const apiMessage = err.response?.data?.message
        if (apiMessage) {
          setError(apiMessage)
        } else if (!err.response || err.response.status === 404) {
          setError('Cannot reach the backend API server. Start the backend server or connect VITE_API_URL to your Render backend.')
        } else {
          setError('Authentication failed. Please check your email and password.')
        }
      } else {
        setError('Could not connect to the backend server.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mesh-bg page-shell grid min-h-screen place-items-center px-3 py-6 sm:px-4 sm:py-10 text-white">
      <div className="dark-glass grid w-full max-w-5xl overflow-hidden rounded-2xl shadow-card lg:grid-cols-[0.9fr_1.1fr] border border-white/15">
        {/* Left Hero Panel */}
        <div className="shine-card bg-gradient-to-br from-[#07111f] via-[#0d1c33] to-[#10263b] p-6 text-white sm:p-10 flex flex-col justify-between border-b border-white/10 lg:border-b-0 lg:border-r lg:border-white/10">
          <div>
            <Link to="/" className="inline-flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-[#2ee9a6] to-[#4cc9f0] text-[#07111f] shadow-glow">
                <BrainCircuit size={24} />
              </span>
              <span className="text-xl font-black tracking-tight text-white">VocaVision AI</span>
            </Link>

            <h1 className="page-title mt-10 text-3xl font-black leading-tight text-white sm:mt-14 sm:text-4xl">
              {isSignup ? 'Create your account.' : 'Welcome back.'}
            </h1>
            <p className="mt-4 leading-7 text-white/75 text-sm">
              {isSignup
                ? 'Sign up with your email and password to access AI mock interviews, scoring, and career reports.'
                : 'Sign in using the exact email and password you created during signup.'}
            </p>

            <div className="mt-8 rounded-xl border border-[#2ee9a6]/25 bg-[#2ee9a6]/10 p-4 flex items-center gap-3">
              <div className="grid h-9 w-9 place-items-center rounded-lg bg-[#2ee9a6]/20 text-[#2ee9a6] shrink-0">
                <ShieldCheck size={18} />
              </div>
              <div>
                <p className="text-xs font-bold text-white">Verified Credentials Only</p>
                <p className="text-[11px] text-white/70">Stored securely in Neon PostgreSQL with bcrypt hashing</p>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-white/10 text-xs text-white/60 flex items-center justify-between">
            <span>VocaVision AI</span>
            <span className="text-[#2ee9a6] font-semibold">Email &amp; Password Auth</span>
          </div>
        </div>

        {/* Right Auth Form */}
        <div className="p-6 sm:p-10 bg-gradient-to-b from-[#0b1526]/95 to-[#08101d]/95 flex items-center">
          <div className="mx-auto w-full max-w-md">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.2em] text-[#4cc9f0]">
                  {isSignup ? 'Sign Up' : 'Login'}
                </p>
                <h2 className="page-title mt-1 text-2xl sm:text-3xl font-black text-white">
                  {isSignup ? 'Create Account' : 'Sign In'}
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300 border border-emerald-400/30 shrink-0">
                <span className="h-2 w-2 rounded-full bg-[#2ee9a6] animate-pulse" /> Live DB
              </span>
            </div>

            <form onSubmit={submit} className="mt-7 space-y-4">
              {/* Email */}
              <label className="block">
                <span className="text-xs font-bold text-white/90">Email (.com required)</span>
                <span className="mt-1.5 flex items-center gap-3 rounded-xl border border-white/15 bg-[#050b16] px-3.5 py-3 transition focus-within:border-[#2ee9a6] focus-within:ring-2 focus-within:ring-[#2ee9a6]/25">
                  <Mail size={18} className="text-[#4cc9f0] shrink-0" />
                  <input
                    id="email"
                    type="email"
                    className="w-full !border-0 !bg-transparent !shadow-none outline-none text-sm text-white placeholder:!text-white/40"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      if (error) setError('')
                    }}
                    placeholder="you@gmail.com"
                    required
                    pattern="^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[cC][oO][mM]$"
                    title="Please enter a valid email ending in .com"
                  />
                </span>
              </label>

              {/* Password */}
              <label className="block">
                <span className="text-xs font-bold text-white/90">Password</span>
                <span className="mt-1.5 flex items-center gap-3 rounded-xl border border-white/15 bg-[#050b16] px-3.5 py-3 transition focus-within:border-[#2ee9a6] focus-within:ring-2 focus-within:ring-[#2ee9a6]/25">
                  <Lock size={18} className="text-[#4cc9f0] shrink-0" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    className="w-full !border-0 !bg-transparent !shadow-none outline-none text-sm text-white placeholder:!text-white/40"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      if (error) setError('')
                    }}
                    placeholder="Minimum 6 characters"
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="cursor-pointer text-white/60 hover:text-[#2ee9a6] focus:outline-none shrink-0"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </span>
              </label>

              {/* Re-enter Password (Signup only) */}
              {isSignup && (
                <label className="block">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white/90">Re-enter Password</span>
                    {confirmPassword && (
                      <span
                        className={`text-[11px] font-bold ${
                          password === confirmPassword ? 'text-[#2ee9a6]' : 'text-rose-400'
                        }`}
                      >
                        {password === confirmPassword ? 'Passwords match' : 'Passwords do not match'}
                      </span>
                    )}
                  </div>
                  <span className="mt-1.5 flex items-center gap-3 rounded-xl border border-white/15 bg-[#050b16] px-3.5 py-3 transition focus-within:border-[#2ee9a6] focus-within:ring-2 focus-within:ring-[#2ee9a6]/25">
                    <Lock size={18} className="text-[#4cc9f0] shrink-0" />
                    <input
                      id="confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      className="w-full !border-0 !bg-transparent !shadow-none outline-none text-sm text-white placeholder:!text-white/40"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value)
                        if (error) setError('')
                      }}
                      placeholder="Re-enter your password"
                      required
                      minLength={6}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      className="cursor-pointer text-white/60 hover:text-[#2ee9a6] focus:outline-none shrink-0"
                      title={showConfirmPassword ? 'Hide password' : 'Show password'}
                    >
                      {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </span>
                </label>
              )}

              {error && (
                <div className="flex items-start gap-2 rounded-xl bg-rose-500/15 p-3 text-xs font-bold text-rose-200 border border-rose-400/35">
                  <AlertCircle size={16} className="shrink-0 mt-0.5 text-rose-300" />
                  <span>{error}</span>
                </div>
              )}

              {successMsg && (
                <div className="flex items-start gap-2 rounded-xl bg-emerald-500/15 p-3 text-xs font-bold text-emerald-200 border border-emerald-400/35">
                  <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-[#2ee9a6]" />
                  <span>{successMsg}</span>
                </div>
              )}

              <button
                id="auth-submit-button"
                type="submit"
                disabled={loading}
                className="neon-button flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-black shadow-glow disabled:opacity-60 cursor-pointer"
              >
                {loading ? 'Please wait...' : isSignup ? 'Sign Up' : 'Login'} <ArrowRight size={18} />
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-white/70">
              {isSignup ? 'Already have an account?' : "Don't have an account?"}{' '}
              <Link className="font-bold text-[#2ee9a6] hover:text-[#4cc9f0] underline" to={isSignup ? '/login' : '/signup'}>
                {isSignup ? 'Login here' : 'Sign up here'}
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

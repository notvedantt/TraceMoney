'use client'

import { useState } from 'react'
import { login, signup } from './actions'
import { Wallet, Loader2, Info, Eye, EyeOff } from 'lucide-react'

export default function LoginPage() {
  const [isLogin, setIsLogin] = useState(true)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const [visible, setVisible] = useState(false)
  const [notice, setNotice] = useState('')

  async function handleSubmit(formData: FormData) {
    setIsLoading(true)
    setErrorMessage('')
    setNotice('')
    try {
      const result = isLogin ? await login(formData) : await signup(formData)
      if (result?.error) setErrorMessage(result.error)
      else if (result && 'confirmEmail' in result) {
        setNotice('Check your inbox to confirm your email, then sign in.')
        setIsLogin(true)
        setVisible(false)
      }
    } catch {
      setErrorMessage('Unable to connect. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 md:p-12 font-sans antialiased bg-[#F8F5F0] relative overflow-hidden">
      {/* Exact grain effect from Stitch */}
      <div 
        className="absolute inset-0 opacity-[0.25] pointer-events-none z-0"
        style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 200 200\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'noiseFilter\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.85\' numOctaves=\'3\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23noiseFilter)\'/%3E%3C/svg%3E")' }}
      ></div>

      <div className="w-full max-w-[448px] bg-[#ffffff] rounded-[16px] shadow-[0_1px_6px_rgba(15,33,55,0.07)] p-5 sm:p-8 md:p-10 relative z-10 flex flex-col gap-8">
        
        {/* Header Section */}
        <div className="flex flex-col items-center text-center gap-2">
          <div className="mb-4">
            <span className="text-3xl sm:text-[36px] leading-[1.2] tracking-[-0.01em] font-semibold text-[#191b23] flex items-center gap-2">
              <Wallet className="w-8 h-8 text-[#2563eb]" strokeWidth={2.5} />
              TraceMoney
            </span>
          </div>
          <h1 className="text-3xl sm:text-[36px] leading-[1.2] tracking-[-0.01em] font-semibold text-[#091c32]">
            {isLogin ? 'Welcome back' : 'Create account'}
          </h1>
          <p className="text-[15px] leading-[24px] text-[#434655]">
            {isLogin ? 'Log in to manage your finances' : 'Start your journey to financial clarity'}
          </p>
        </div>

        {/* Sliding Toggle (Styled to match Stitch buttons) */}
        <div className="relative flex w-full bg-[#f3f3fe] rounded-lg p-1 border border-[#e1e2ed]">
          <div 
            className="absolute top-1 bottom-1 w-[calc(50%-4px)] bg-[#ffffff] rounded-[6px] shadow-[0_1px_3px_rgba(15,33,55,0.1)] transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] border border-[#e1e2ed]"
            style={{ transform: isLogin ? 'translateX(0)' : 'translateX(100%)' }}
          />
          <button 
            type="button"
            onClick={() => { setIsLogin(true); setErrorMessage(''); setNotice(''); setVisible(false) }}
            className={`relative z-10 w-1/2 py-2 text-[15px] font-medium transition-colors duration-300 ${isLogin ? 'text-[#191b23]' : 'text-[#737686] hover:text-[#191b23]'}`}
          >
            Sign In
          </button>
          <button 
            type="button"
            onClick={() => { setIsLogin(false); setErrorMessage(''); setNotice(''); setVisible(false) }}
            className={`relative z-10 w-1/2 py-2 text-[15px] font-medium transition-colors duration-300 ${!isLogin ? 'text-[#191b23]' : 'text-[#737686] hover:text-[#191b23]'}`}
          >
            Sign Up
          </button>
        </div>

        {notice && <p role="status" className="rounded-xl bg-brand-light p-3 text-navy">{notice}</p>}

        {/* Form */}
        <form action={handleSubmit} className="flex flex-col gap-5">
          
          <div className={`transition-all duration-300 overflow-hidden ${!isLogin ? 'max-h-24 opacity-100' : 'max-h-0 opacity-0 hidden'}`}>
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] leading-[16px] font-semibold tracking-[0.05em] text-[#434655] uppercase" htmlFor="fullName">
                Full Name
              </label>
              <input
                id="fullName"
                name="fullName" maxLength={80}
                type="text"
                required={!isLogin}
                className="w-full pl-4 pr-12 py-3 border border-[#c3c6d7] rounded-lg bg-[#ffffff] text-[#191b23] text-[15px] placeholder:text-[#737686] focus:border-[#2563eb] focus:ring-[2px] focus:ring-[#2563eb]/15 focus:outline-none transition-colors"
                placeholder="John Doe"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] leading-[16px] font-semibold tracking-[0.05em] text-[#434655] uppercase" htmlFor="email">
              Email Address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              className="w-full pl-4 pr-12 py-3 border border-[#c3c6d7] rounded-lg bg-[#ffffff] text-[#191b23] text-[15px] placeholder:text-[#737686] focus:border-[#2563eb] focus:ring-[2px] focus:ring-[#2563eb]/15 focus:outline-none transition-colors"
              placeholder="you@example.com"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between items-center">
              <label className="text-[12px] leading-[16px] font-semibold tracking-[0.05em] text-[#434655] uppercase" htmlFor="password">
                Password
              </label>
            </div>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={visible ? 'text' : 'password'}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                required
                minLength={6}
                className="w-full pl-4 pr-12 py-3 border border-[#c3c6d7] rounded-lg bg-[#ffffff] text-[#191b23] text-[15px] placeholder:text-[#737686] focus:border-[#2563eb] focus:ring-[2px] focus:ring-[#2563eb]/15 focus:outline-none transition-colors"
                placeholder="••••••••"
              />
              <button aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)} className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#737686] hover:text-[#191b23] transition-colors" type="button">
                {visible ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          {errorMessage && (
            <div role="alert" className="bg-[#ffdad6] text-[#93000a] p-3 rounded-lg text-[15px] font-medium border border-[#ba1a1a]/20 flex items-start gap-2">
              <Info className="w-5 h-5 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-2 py-3 px-4 bg-[#091c32] hover:opacity-90 active:scale-[0.98] text-[#ffffff] rounded-lg text-[15px] font-medium transition-all duration-200 flex items-center justify-center min-h-[48px]"
          >
            {isLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : isLogin ? (
              'Sign In'
            ) : (
              'Create Account'
            )}
          </button>
        </form>

      </div>
    </div>
  )
}

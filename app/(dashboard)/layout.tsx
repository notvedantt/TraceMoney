'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useRef, useEffect, useState } from 'react'
import {
  IndianRupee, Plus, LayoutDashboard, ReceiptText, FileInput, BarChart2, Wallet,
  MessageCircle, User, LogOut, Menu, X
} from 'lucide-react'
import { signout } from '@/app/login/actions'

const links = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/transactions', label: 'Transactions', icon: ReceiptText },
  { href: '/import', label: 'Import', icon: FileInput },
  { href: '/analytics', label: 'Analytics', icon: BarChart2 },
  { href: '/budgets', label: 'Budgets', icon: Wallet },
  { href: '/ask', label: 'Ask TraceMoney', icon: MessageCircle },
  { href: '/profile', label: 'Profile settings', icon: User },
]

function Navigation({ close }: { close?: () => void }) {
  const pathname = usePathname()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)

  return (
    <nav aria-label="Main navigation" className="flex flex-col gap-2 min-h-full p-4 bg-navy text-white">
      <div className="flex items-center justify-between mb-4">
        <Link href="/dashboard" onClick={close} className="flex items-center gap-2 p-2 text-xl font-bold">
          <IndianRupee className="bg-brand p-2 rounded-lg" size={38} /> TraceMoney
        </Link>
        {close && <button aria-label="Close menu" onClick={close} className="p-2"><X /></button>}
      </div>
      <Link href="/transactions?add=1" onClick={close}
        className="mb-4 bg-brand py-3 rounded-xl font-bold hover:bg-brand-hover flex items-center justify-center gap-2">
        <Plus size={20} /> Add Transaction
      </Link>
      {links.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} onClick={close} aria-current={pathname === href ? 'page' : undefined}
          className={'flex gap-3 items-center p-3 rounded-xl font-semibold aria-[current=page]:bg-white aria-[current=page]:text-navy text-slate-300 hover:bg-white/10 hover:text-white ' +
            (href === '/profile' ? 'mt-auto' : '')}>
          <Icon size={20} /> {label}
        </Link>
      ))}
      <form action={async () => {
        setBusy(true)
        setError(false)
        try {
          const result = await signout()
          if (result?.error) setError(true)
        } catch {
          setError(true)
        } finally {
          setBusy(false)
        }
      }}>
        <button disabled={busy} className="w-full flex items-center gap-3 p-3 text-red-300 hover:bg-white/10 rounded-xl font-semibold">
          <LogOut size={20} /> {busy ? 'Signing out…' : 'Sign out'}
        </button>
        {error && <p role="alert" className="text-sm text-red-200">Sign-out failed. Please retry.</p>}
      </form>
    </nav>
  )
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const menu = useRef<HTMLDialogElement>(null)
  const close = () => menu.current?.close()
  useEffect(close, [pathname])
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 768px)')
    desktop.addEventListener('change', close)
    return () => desktop.removeEventListener('change', close)
  }, [])

  return (
    <div className="antialiased flex h-dvh overflow-hidden bg-cream">
      <aside className="hidden md:block fixed inset-y-0 left-0 w-[280px] overflow-y-auto bg-navy">
        <Navigation />
      </aside>
      <dialog ref={menu} aria-label="Navigation" className="m-0 h-dvh max-h-none w-80 bg-navy backdrop:bg-navy/50"
        onClick={event => { if (event.target === event.currentTarget) close() }}>
        <Navigation close={close} />
      </dialog>
      <main className="min-w-0 flex-1 md:ml-[280px] overflow-y-auto">
        <header className="bg-cream/95 sticky top-0 z-10 flex justify-between items-center gap-2 h-16 px-3 md:px-8 border-b border-cream-border">
          <div className="flex items-center gap-2 md:gap-6 min-w-0">
            <button className="md:hidden p-2 text-navy" aria-label="Open menu" aria-haspopup="dialog"
              onClick={() => menu.current?.showModal()}><Menu /></button>
            <span className="font-bold text-navy md:text-xl truncate">{links.find(link => pathname === link.href)?.label}</span>
          </div>
          {pathname === '/dashboard' && <Link href="/dashboard" className="text-brand font-semibold text-sm shrink-0">Current month</Link>}
          <Link href="/transactions?add=1" className="flex items-center text-brand font-semibold text-sm md:hidden p-2">
            <Plus size={16} /> Add
          </Link>
        </header>
        <div className="p-4 md:p-8 max-w-[1400px] mx-auto w-full">{children}</div>
      </main>
    </div>
  )
}

'use client'

import { useState, useMemo, useEffect } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Download, Search, ChevronDown, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { exportRows, type Transaction } from '@/lib/ledger'
import TransactionEditor from './TransactionEditor'

type Option = { id: number; name: string }

export default function TransactionDataTable({ transactions, categories, sources }: {
  transactions: Transaction[]
  categories: Option[]
  sources: Option[]
}) {
  const router = useRouter()
  const add = useSearchParams().get('add')
  const [selected, setSelected] = useState<Transaction | null>()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  useEffect(() => {
    if (add === '1') setSelected(null)
  }, [add])

  const [searchQuery, setSearchQuery] = useState('')
  const [filterCategory, setFilterCategory] = useState<string>('')
  const [filterType, setFilterType] = useState<string>('')
  
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 10

  // Filter transactions
  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      if ((from && t.date < from) || (to && t.date > to)) return false
      // Type Filter
      if (filterType && t.type !== filterType) return false
      
      // Category Filter
      if (filterCategory && t.category_id !== Number(filterCategory)) return false
      
      // Search Filter
      if (searchQuery) {
        const searchLower = searchQuery.toLowerCase()
        const merchantMatch = t.merchant?.toLowerCase().includes(searchLower)
        const categoryMatch = t.categories?.name?.toLowerCase().includes(searchLower)
        if (!merchantMatch && !categoryMatch) return false
      }
      
      return true
    })
  }, [transactions, searchQuery, filterCategory, filterType, from, to])

  // Pagination
  const totalPages = Math.ceil(filteredTransactions.length / itemsPerPage)
  const paginatedTransactions = filteredTransactions.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  )

  function download() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob(['\uFEFF', exportRows(filteredTransactions)], { type: 'text/csv;charset=utf-8' }))
    link.download = 'tracemoney-transactions.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }

  return (
    <>
      {/* Header Area */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#091c32]">Transactions</h1>
          <p className="text-[#434655] mt-1 text-[15px]">Manage and categorize your recent activity.</p>
        </div>
        <div className="flex flex-wrap gap-2">
        <button onClick={() => setSelected(null)} className="flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-white">
          <Plus size={16} /> Add transaction
        </button>
        <button onClick={download} disabled={!filteredTransactions.length} className="disabled:opacity-50 flex items-center justify-center gap-2 px-4 py-2 bg-white border border-[#c3c6d7] text-[#091c32] rounded-lg font-medium hover:bg-[#f3f3fe] transition-colors shadow-sm text-[14px]">
          <Download className="w-4 h-4" />
          Export CSV
        </button>
        </div>
      </div>

      {/* Sticky Filter Bar */}
      <div className="bg-white p-4 rounded-xl shadow-[0_1px_6px_rgba(15,33,55,0.07)] border border-[#e1e2ed] flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#737686] w-5 h-5" />
            <input 
              className="w-full pl-10 pr-4 py-2 bg-[#F8F5F0] rounded-lg border border-transparent focus:bg-white focus:border-[#2563eb] focus:ring-[2px] focus:ring-[#2563eb]/15 outline-none transition-all placeholder:text-[#737686] text-[#091c32] font-medium text-[15px]" 
              placeholder="Search merchants, categories..." 
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setCurrentPage(1)
              }}
            />
          </div>
          <div className="flex flex-wrap gap-3 text-sm text-navy">
            <label>From <input className="rounded-lg border p-2" type="date" value={from} max={to}
              onChange={e => { setFrom(e.target.value); setCurrentPage(1) }} /></label>
            <label>To <input className="rounded-lg border p-2" type="date" value={to} min={from}
              onChange={e => { setTo(e.target.value); setCurrentPage(1) }} /></label>
            <button className="font-semibold text-brand" onClick={() => {
              setFrom(''); setTo(''); setFilterType(''); setFilterCategory(''); setSearchQuery(''); setCurrentPage(1)
            }}>Reset</button>
          </div>
          {/* Dropdowns */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <select 
                className="appearance-none pl-3 pr-8 py-2 bg-white border border-[#c3c6d7] rounded-lg text-[#091c32] hover:bg-[#f3f3fe] focus:border-[#2563eb] focus:ring-[2px] focus:ring-[#2563eb]/15 outline-none transition-colors font-medium text-[14px] cursor-pointer"
                value={filterCategory}
                onChange={(e) => {
                  setFilterCategory(e.target.value)
                  setCurrentPage(1)
                }}
              >
                <option value="">All Categories</option>
                {categories.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#737686] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
            
            <div className="relative">
              <select 
                className="appearance-none pl-3 pr-8 py-2 bg-white border border-[#c3c6d7] rounded-lg text-[#091c32] hover:bg-[#f3f3fe] focus:border-[#2563eb] focus:ring-[2px] focus:ring-[#2563eb]/15 outline-none transition-colors font-medium text-[14px] cursor-pointer"
                value={filterType}
                onChange={(e) => {
                  setFilterType(e.target.value)
                  setCurrentPage(1)
                }}
              >
                <option value="">All Types</option>
                <option value="debit">Expense</option>
                <option value="credit">Income</option>
              </select>
              <ChevronDown className="w-4 h-4 text-[#737686] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>
      </div>

      {/* Transaction Table Card */}
      <div className="bg-white rounded-xl shadow-[0_1px_6px_rgba(15,33,55,0.07)] border border-[#e1e2ed] overflow-hidden flex-1">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e1e2ed] bg-[#f8f9fa]">
                <th className="hidden xl:table-cell py-3.5 px-3 xl:px-6 text-[12px] font-semibold text-[#434655] uppercase tracking-[0.05em]">Date</th>
                <th className="py-3.5 px-3 xl:px-6 text-[12px] font-semibold text-[#434655] uppercase tracking-[0.05em]">Merchant</th>
                <th className="hidden xl:table-cell py-3.5 px-3 xl:px-6 text-[12px] font-semibold text-[#434655] uppercase tracking-[0.05em]">Category</th>
                <th className="hidden xl:table-cell py-3.5 px-3 xl:px-6 text-[12px] font-semibold text-[#434655] uppercase tracking-[0.05em]">Source</th>
                <th className="py-3.5 px-3 xl:px-6 text-[12px] font-semibold text-[#434655] uppercase tracking-[0.05em] text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {paginatedTransactions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#737686] text-[15px]">
                    No transactions found.
                  </td>
                </tr>
              ) : (
                paginatedTransactions.map(t => {
                  const amountClass = t.type === 'debit' ? 'text-[#091c32]' : 'text-green-600'
                  const displayAmount = t.type === 'debit' ? `-₹${t.amount.toFixed(2)}` : `+₹${t.amount.toFixed(2)}`
                  const dateStr = new Date(t.date).toLocaleDateString('en-IN', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' })
                  
                  return (
                    <tr 
                      key={t.id} 
                      className="border-b border-[#e1e2ed] hover:bg-[#f3f3fe]/40 transition-colors cursor-pointer group"
                      onClick={() => setSelected(t)}
                    >
                      <td className="hidden xl:table-cell py-4 px-6 text-[#737686] whitespace-nowrap text-[14px]">{dateStr}</td>
                      <td className="py-4 px-3 xl:px-6 [overflow-wrap:anywhere] font-semibold text-[#091c32] group-hover:text-[#2563eb] transition-colors text-[15px]">
                        <button className="text-left" onClick={() => setSelected(t)}>{t.merchant || 'Unnamed transaction'}</button>
                        <div className="xl:hidden text-xs font-normal text-slate-600 mt-1">
                          {dateStr} · {t.categories?.name || 'Uncategorized'}
                          {t.payment_sources?.name && <span className="block">{t.payment_sources.name}</span>}
                        </div>
                      </td>
                      <td className="hidden xl:table-cell py-4 px-6">
                        <span 
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[13px] font-medium"
                          style={{ backgroundColor: `${t.categories?.color}15`, color: t.categories?.color || '#091c32' }}
                        >
                          {t.categories?.icon && t.categories.icon}
                          {t.categories?.name || 'Uncategorized'}
                        </span>
                      </td>
                      <td className="hidden xl:table-cell py-4 px-6 text-[#434655] text-[14px]">{t.payment_sources?.name || 'Unknown'}</td>
                      <td className={`py-4 px-3 xl:px-6 text-right font-bold text-[15px] ${amountClass}`}>{displayAmount}</td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
        
        {/* Pagination */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-[#e1e2ed] flex flex-col xl:flex-row items-center justify-between bg-white rounded-b-xl gap-4">
            <span className="text-[#737686] text-[14px] font-medium">
              Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, filteredTransactions.length)} of {filteredTransactions.length} entries
            </span>
            <div className="flex items-center gap-0 sm:gap-1.5">
              <button 
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(p => p - 1)}
                className="p-1 rounded hover:bg-[#F8F5F0] text-[#434655] disabled:opacity-50 transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              
              {(() => {
                let pages: number[] = [];
                if (totalPages <= 5) {
                  pages = Array.from({ length: totalPages }, (_, i) => i + 1);
                } else if (currentPage <= 3) {
                  pages = [1, 2, 3, 4, 5];
                } else if (currentPage >= totalPages - 2) {
                  pages = [totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
                } else {
                  pages = [currentPage - 2, currentPage - 1, currentPage, currentPage + 1, currentPage + 2];
                }
                
                return pages.map(pageNum => (
                  <button 
                    key={pageNum}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`w-8 h-8 rounded-lg font-medium text-[14px] transition-colors ${
                      currentPage === pageNum 
                        ? 'bg-[#2563eb] text-white shadow-sm' 
                        : 'hover:bg-[#F8F5F0] text-[#091c32]'
                    }`}
                  >
                    {pageNum}
                  </button>
                ))
              })()}

              <button 
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(p => p + 1)}
                className="p-1 rounded hover:bg-[#F8F5F0] text-[#434655] disabled:opacity-50 transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {selected !== undefined && (
        <TransactionEditor ledger={transactions} row={selected} categories={categories} sources={sources} close={changed => {
          setSelected(undefined)
          if (changed) setCurrentPage(1)
          if (add) router.replace('/transactions', { scroll: false })
        }} />
      )}
    </>
  )
}

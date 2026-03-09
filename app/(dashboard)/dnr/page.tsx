"use client"
import { useState, useEffect, useCallback } from "react"
import { ShieldX, Plus, Search, AlertTriangle } from "lucide-react"

type DNREntry = {
  id: string
  fullName: string
  idNumber: string
  reason: string
  notes: string | null
  addedAt: string
  removed: boolean
  removedAt: string | null
  removalNote: string | null
  addedBy: { name: string }
  removedBy: { name: string } | null
}

const REASONS = ["Property Damage", "Threatening Behavior", "Non-Payment", "Disturbance", "Other"]

export default function DNRPage() {
  const [entries, setEntries] = useState<DNREntry[]>([])
  const [search, setSearch] = useState("")
  const [showRemoved, setShowRemoved] = useState(false)
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [showRemoveModal, setShowRemoveModal] = useState<string | null>(null)
  const [session, setSession] = useState<{ role: string } | null>(null)
  const [form, setForm] = useState({ fullName: "", idNumber: "", reason: REASONS[0], notes: "" })
  const [removeForm, setRemoveForm] = useState({ ownerPin: "", removalNote: "" })
  const [error, setError] = useState("")

  useEffect(() => {
    fetch("/api/auth/me").then(r => r.ok ? r.json() : null).then(s => setSession(s))
  }, [])

  const fetchEntries = useCallback(async () => {
    const params = new URLSearchParams({ showRemoved: showRemoved.toString(), ...(search ? { search } : {}) })
    const res = await fetch(`/api/dnr?${params}`)
    if (res.ok) setEntries(await res.json())
    setLoading(false)
  }, [search, showRemoved])

  useEffect(() => {
    fetchEntries()
  }, [fetchEntries])

  const addEntry = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    const res = await fetch("/api/dnr", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    })
    if (res.ok) {
      setShowAdd(false)
      setForm({ fullName: "", idNumber: "", reason: REASONS[0], notes: "" })
      fetchEntries()
    } else {
      const d = await res.json()
      setError(d.error)
    }
  }

  const removeEntry = async (id: string) => {
    setError("")
    const res = await fetch(`/api/dnr/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(removeForm),
    })
    if (res.ok) {
      setShowRemoveModal(null)
      setRemoveForm({ ownerPin: "", removalNote: "" })
      fetchEntries()
    } else {
      const d = await res.json()
      setError(d.error)
    }
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <ShieldX className="text-red-600" size={28} />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Do Not Rent</h1>
            <p className="text-sm text-gray-500">{entries.filter(e => !e.removed).length} active entries</p>
          </div>
        </div>
        {(session?.role === "shift_lead" || session?.role === "owner") && (
          <button onClick={() => setShowAdd(true)} className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium px-4 py-2 rounded-lg">
            <Plus size={14} /> Add to DNR
          </button>
        )}
      </div>

      <div className="flex gap-4 mb-6">
        <div className="flex-1 relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by name or ID number..."
            className="w-full pl-9 border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
          <input type="checkbox" checked={showRemoved} onChange={e => setShowRemoved(e.target.checked)} />
          Show removed
        </label>
      </div>

      {loading ? (
        <div className="text-gray-500 text-center py-12">Loading...</div>
      ) : entries.length === 0 ? (
        <div className="text-center py-12 text-gray-400">No DNR entries found.</div>
      ) : (
        <div className="space-y-3">
          {entries.map(entry => (
            <div key={entry.id} className={`rounded-xl border p-4 ${entry.removed ? "bg-gray-50 border-gray-200 opacity-70" : "bg-red-50 border-red-200"}`}>
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3">
                  {!entry.removed && <AlertTriangle size={20} className="text-red-500 mt-0.5 flex-shrink-0" />}
                  <div>
                    <div className="font-semibold text-gray-900">{entry.fullName}</div>
                    <div className="text-sm text-gray-600">ID: {entry.idNumber}</div>
                    <div className="text-sm mt-1">
                      <span className="font-medium text-red-700">{entry.reason}</span>
                      {entry.notes && <span className="text-gray-600"> — {entry.notes}</span>}
                    </div>
                    <div className="text-xs text-gray-400 mt-1">
                      Added by {entry.addedBy.name} on {new Date(entry.addedAt).toLocaleDateString()}
                    </div>
                    {entry.removed && (
                      <div className="text-xs text-green-600 mt-1">
                        Removed by {entry.removedBy?.name} on {entry.removedAt && new Date(entry.removedAt).toLocaleDateString()}
                        {entry.removalNote && ` — ${entry.removalNote}`}
                      </div>
                    )}
                  </div>
                </div>
                {!entry.removed && session?.role === "owner" && (
                  <button onClick={() => setShowRemoveModal(entry.id)} className="text-xs text-gray-500 hover:text-red-600 border border-gray-300 rounded px-2 py-1">
                    Remove
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add DNR modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md mx-4">
            <h2 className="text-lg font-bold mb-4 text-red-700">Add to Do Not Rent</h2>
            {error && <div className="text-red-600 text-sm mb-3">{error}</div>}
            <form onSubmit={addEntry} className="space-y-3">
              <input required placeholder="Full Name" value={form.fullName} onChange={e => setForm({...form, fullName: e.target.value})} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
              <input required placeholder="ID Number" value={form.idNumber} onChange={e => setForm({...form, idNumber: e.target.value})} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
              <select value={form.reason} onChange={e => setForm({...form, reason: e.target.value})} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                {REASONS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
              <textarea placeholder="Additional notes (optional)" value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm h-20 resize-none focus:outline-none focus:ring-2 focus:ring-red-500" />
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="flex-1 border border-gray-300 rounded-lg py-2 text-sm text-gray-700 hover:bg-gray-50">Cancel</button>
                <button type="submit" className="flex-1 bg-red-600 hover:bg-red-700 text-white rounded-lg py-2 text-sm font-medium">Add to DNR</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Remove modal */}
      {showRemoveModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md mx-4">
            <h2 className="text-lg font-bold mb-2">Remove from DNR</h2>
            <p className="text-sm text-gray-500 mb-4">Owner PIN required. The original entry will be preserved.</p>
            {error && <div className="text-red-600 text-sm mb-3">{error}</div>}
            <div className="space-y-3">
              <input type="password" placeholder="Owner PIN" value={removeForm.ownerPin} onChange={e => setRemoveForm({...removeForm, ownerPin: e.target.value})} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" />
              <input placeholder="Reason for removal" value={removeForm.removalNote} onChange={e => setRemoveForm({...removeForm, removalNote: e.target.value})} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" />
              <div className="flex gap-3 pt-2">
                <button onClick={() => { setShowRemoveModal(null); setError("") }} className="flex-1 border border-gray-300 rounded-lg py-2 text-sm text-gray-700 hover:bg-gray-50">Cancel</button>
                <button onClick={() => removeEntry(showRemoveModal)} className="flex-1 bg-gray-800 hover:bg-gray-900 text-white rounded-lg py-2 text-sm font-medium">Remove Entry</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
"use client"
import { useState, useEffect, useCallback } from "react"
import { DollarSign, CheckCircle, AlertTriangle, Plus } from "lucide-react"

type ShiftSession = {
  id: string
  shiftNumber: number
  shiftDate: string
  status: string
  expectedCash: number
  countedCash: number | null
  droppedCash: number | null
  discrepancy: number | null
  outgoingStaff: { name: string } | null
  incomingStaff: { name: string } | null
  transactions: Array<{ id: string; type: string; amount: number; method: string; description: string | null }>
}

type User = { id: string; name: string; role: string }

export default function ShiftsPage() {
  const [shifts, setShifts] = useState<ShiftSession[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [session, setSession] = useState<{ role: string; userId: string; name: string } | null>(null)
  const [date, setDate] = useState(new Date().toISOString().split("T")[0])
  const [loading, setLoading] = useState(true)
  const [closeoutModal, setCloseoutModal] = useState<ShiftSession | null>(null)
  const [newShiftModal, setNewShiftModal] = useState(false)
  const [reconcileMode, setReconcileMode] = useState(false)
  const [closeoutForm, setCloseoutForm] = useState({ countedCash: "", droppedCash: "", witnessStaffId: "" })
  const [newShiftForm, setNewShiftForm] = useState({ shiftNumber: 1 })
  const [reconcileForm, setReconcileForm] = useState<Record<string, string>>({})
  const [reconcileResult, setReconcileResult] = useState<Array<{ shiftId: string; shiftNumber: number; systemAmount: number; physicalCount: number; variance: number }> | null>(null)

  const fetchShifts = useCallback(async () => {
    const res = await fetch(`/api/shifts?date=${date}`)
    if (res.ok) setShifts(await res.json())
    setLoading(false)
  }, [date])

  useEffect(() => {
    fetch("/api/auth/me").then(r => r.ok ? r.json() : null).then(s => setSession(s))
    fetch("/api/users").then(r => r.json()).then(setUsers)
    fetchShifts()
  }, [fetchShifts])

  const openShift = shifts.find(s => s.status === "open")
  const closedShifts = shifts.filter(s => s.status === "closed")

  const startNewShift = async () => {
    await fetch("/api/shifts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shiftNumber: newShiftForm.shiftNumber }),
    })
    setNewShiftModal(false)
    fetchShifts()
  }

  const doCloseout = async () => {
    if (!closeoutModal) return
    const res = await fetch("/api/shifts/closeout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shiftId: closeoutModal.id,
        countedCash: parseFloat(closeoutForm.countedCash),
        droppedCash: parseFloat(closeoutForm.droppedCash),
        witnessStaffId: closeoutForm.witnessStaffId,
      }),
    })
    if (res.ok) {
      setCloseoutModal(null)
      setCloseoutForm({ countedCash: "", droppedCash: "", witnessStaffId: "" })
      fetchShifts()
    }
  }

  const doReconciliation = async () => {
    const yesterday = new Date(date)
    yesterday.setDate(yesterday.getDate() - 1)
    const reconcileDate = yesterday.toISOString().split("T")[0]

    const bagCounts = closedShifts.map(s => ({
      shiftId: s.id,
      physicalCount: parseFloat(reconcileForm[s.id] || "0"),
    }))

    const res = await fetch("/api/shifts/reconciliation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: reconcileDate, bagCounts }),
    })
    if (res.ok) {
      const data = await res.json()
      setReconcileResult(data.results)
    }
  }

  const expectedFromClosed = closeoutModal?.expectedCash || 0
  const countedVal = parseFloat(closeoutForm.countedCash) || 0
  const discrepancyPreview = countedVal - expectedFromClosed

  if (loading) return <div className="flex items-center justify-center h-full"><div className="text-gray-500">Loading shifts...</div></div>

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <DollarSign className="text-green-600" size={28} />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Shifts & Cash</h1>
            <p className="text-sm text-gray-500">Triple-verified shift handoff</p>
          </div>
        </div>
        <div className="flex gap-3">
          <input type="date" value={date} onChange={e => setDate(e.target.value)} className="border border-gray-300 rounded-lg px-3 py-2 text-sm" />
          {!openShift && (
            <button onClick={() => setNewShiftModal(true)} className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium px-4 py-2 rounded-lg">
              <Plus size={14} /> New Shift
            </button>
          )}
        </div>
      </div>

      {/* Open shift */}
      {openShift && (
        <div className="bg-green-50 border-2 border-green-300 rounded-2xl p-5 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                <h2 className="font-bold text-green-800">Shift {openShift.shiftNumber} — OPEN</h2>
              </div>
              <p className="text-sm text-green-600 mt-1">Started by: {openShift.incomingStaff?.name || "Unknown"}</p>
            </div>
            <div className="text-right">
              <div className="text-sm text-green-600">Expected Cash</div>
              <div className="text-2xl font-bold text-green-800">${openShift.expectedCash.toFixed(2)}</div>
            </div>
          </div>

          {/* Transactions */}
          {openShift.transactions.length > 0 && (
            <div className="bg-white rounded-xl border border-green-200 p-3 mb-4">
              <h3 className="text-xs font-semibold text-gray-500 uppercase mb-2">Transactions this shift</h3>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {openShift.transactions.map(tx => (
                  <div key={tx.id} className="flex justify-between text-sm">
                    <span className="text-gray-600">{tx.description || tx.type}</span>
                    <span className={`font-medium ${tx.amount > 0 ? "text-green-600" : "text-red-600"}`}>
                      {tx.method.toUpperCase()} ${Math.abs(tx.amount).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            onClick={() => setCloseoutModal(openShift)}
            className="w-full bg-green-700 hover:bg-green-800 text-white font-semibold py-3 rounded-xl"
          >
            Start Shift Closeout
          </button>
        </div>
      )}

      {/* Closed shifts */}
      {closedShifts.length > 0 && (
        <div className="space-y-4 mb-6">
          <h2 className="font-semibold text-gray-700">Closed Shifts</h2>
          {closedShifts.map(shift => (
            <div key={shift.id} className={`rounded-2xl border-2 p-4 ${shift.discrepancy !== 0 ? "border-red-200 bg-red-50" : "border-gray-200 bg-white"}`}>
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <CheckCircle size={18} className="text-green-500" />
                    <h3 className="font-semibold text-gray-800">Shift {shift.shiftNumber}</h3>
                    {shift.discrepancy !== 0 && shift.discrepancy !== null && (
                      <span className="flex items-center gap-1 text-xs text-red-600 bg-red-100 px-2 py-0.5 rounded-full">
                        <AlertTriangle size={10} /> Discrepancy
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    Out: {shift.outgoingStaff?.name} · Witness: {shift.incomingStaff?.name}
                  </div>
                </div>
                <div className="text-right text-sm space-y-0.5">
                  <div className="text-gray-600">Expected: <span className="font-medium">${shift.expectedCash.toFixed(2)}</span></div>
                  <div className="text-gray-600">Counted: <span className="font-medium">${shift.countedCash?.toFixed(2)}</span></div>
                  <div className="text-gray-600">Dropped: <span className="font-medium">${shift.droppedCash?.toFixed(2)}</span></div>
                  {shift.discrepancy !== null && (
                    <div className={`font-bold ${shift.discrepancy === 0 ? "text-green-600" : "text-red-600"}`}>
                      {shift.discrepancy === 0 ? "BALANCED" : `SHORT $${Math.abs(shift.discrepancy).toFixed(2)}`}
                    </div>
                  )}
                </div>
              </div>
              {reconcileMode && (
                <div className="mt-3 pt-3 border-t border-gray-200">
                  <label className="text-xs text-gray-600 block mb-1">Physical bag count ($):</label>
                  <input
                    type="number"
                    step="0.01"
                    value={reconcileForm[shift.id] || ""}
                    onChange={e => setReconcileForm(prev => ({ ...prev, [shift.id]: e.target.value }))}
                    className="border border-gray-300 rounded px-2 py-1 text-sm w-36"
                    placeholder="0.00"
                  />
                </div>
              )}
            </div>
          ))}

          {/* Morning reconciliation */}
          {(session?.role === "owner" || session?.role === "shift_lead") && (
            <div>
              {!reconcileMode ? (
                <button onClick={() => setReconcileMode(true)} className="w-full border-2 border-dashed border-gray-300 hover:border-blue-400 text-gray-600 hover:text-blue-600 py-3 rounded-xl text-sm font-medium transition-colors">
                  Morning Reconciliation
                </button>
              ) : (
                <div>
                  {reconcileResult ? (
                    <div className="bg-white rounded-xl border border-gray-200 p-4">
                      <h3 className="font-semibold mb-3">Reconciliation Results</h3>
                      {reconcileResult.map(r => (
                        <div key={r.shiftId} className={`flex justify-between p-2 rounded ${r.variance !== 0 ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>
                          <span>Shift {r.shiftNumber}</span>
                          <span>{r.variance === 0 ? "BALANCED" : `VARIANCE: $${r.variance.toFixed(2)}`}</span>
                        </div>
                      ))}
                      <button onClick={() => { setReconcileMode(false); setReconcileResult(null); setReconcileForm({}) }} className="mt-3 w-full text-sm text-gray-500 hover:text-gray-700 underline">Done</button>
                    </div>
                  ) : (
                    <div className="flex gap-3">
                      <button onClick={() => setReconcileMode(false)} className="flex-1 border border-gray-300 rounded-xl py-2 text-sm text-gray-700">Cancel</button>
                      <button onClick={doReconciliation} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white rounded-xl py-2 text-sm font-medium">Submit Reconciliation</button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {shifts.length === 0 && (
        <div className="text-center py-12 text-gray-400">
          <DollarSign size={40} className="mx-auto mb-3 opacity-30" />
          <p>No shifts found for this date.</p>
        </div>
      )}

      {/* Closeout modal */}
      {closeoutModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md mx-4">
            <h2 className="text-lg font-bold mb-2">Shift {closeoutModal.shiftNumber} Closeout</h2>
            <div className="bg-gray-50 rounded-xl p-3 mb-4 text-sm">
              <div className="flex justify-between"><span>System Expected Cash:</span><span className="font-bold">${closeoutModal.expectedCash.toFixed(2)}</span></div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1">Counted Cash ($) *</label>
                <input type="number" step="0.01" value={closeoutForm.countedCash} onChange={e => setCloseoutForm({...closeoutForm, countedCash: e.target.value})} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" placeholder="Enter counted amount" />
                {closeoutForm.countedCash && (
                  <div className={`text-sm mt-1 font-medium ${discrepancyPreview === 0 ? "text-green-600" : "text-red-600"}`}>
                    {discrepancyPreview === 0 ? "✓ BALANCED" : discrepancyPreview > 0 ? `OVER by $${discrepancyPreview.toFixed(2)}` : `SHORT by $${Math.abs(discrepancyPreview).toFixed(2)}`}
                  </div>
                )}
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1">Drop Safe Amount ($) *</label>
                <input type="number" step="0.01" value={closeoutForm.droppedCash} onChange={e => setCloseoutForm({...closeoutForm, droppedCash: e.target.value})} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" placeholder="Amount dropped in safe" />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1">Witness (Incoming Staff) *</label>
                <select value={closeoutForm.witnessStaffId} onChange={e => setCloseoutForm({...closeoutForm, witnessStaffId: e.target.value})} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm">
                  <option value="">Select witness</option>
                  {users.map(u => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
                </select>
              </div>
            </div>

            <div className="flex gap-3 mt-5">
              <button onClick={() => setCloseoutModal(null)} className="flex-1 border border-gray-300 rounded-xl py-2.5 text-sm text-gray-700">Cancel</button>
              <button
                onClick={doCloseout}
                disabled={!closeoutForm.countedCash || !closeoutForm.droppedCash || !closeoutForm.witnessStaffId}
                className="flex-1 bg-green-700 hover:bg-green-800 disabled:opacity-50 text-white rounded-xl py-2.5 text-sm font-semibold"
              >
                Complete Closeout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New shift modal */}
      {newShiftModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm mx-4">
            <h2 className="text-lg font-bold mb-4">Start New Shift</h2>
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1">Shift Number</label>
              <select value={newShiftForm.shiftNumber} onChange={e => setNewShiftForm({shiftNumber: parseInt(e.target.value)})} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm">
                <option value={1}>Shift 1</option>
                <option value={2}>Shift 2</option>
                <option value={3}>Shift 3</option>
              </select>
            </div>
            <div className="flex gap-3 mt-4">
              <button onClick={() => setNewShiftModal(false)} className="flex-1 border border-gray-300 rounded-xl py-2 text-sm text-gray-700">Cancel</button>
              <button onClick={startNewShift} className="flex-1 bg-green-600 hover:bg-green-700 text-white rounded-xl py-2 text-sm font-medium">Start Shift</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

"use client"
import { useState, useEffect } from "react"
import { BarChart2, DollarSign, Users, AlertTriangle, TrendingUp } from "lucide-react"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts"

type ReportData = {
  period: { from: string; to: string }
  summary: {
    totalRevenue: number
    cashRevenue: number
    cardRevenue: number
    checkIns: number
    occupancyRate: string
    discrepancyCount: number
  }
  transactions: Array<{
    id: string
    type: string
    amount: number
    method: string
    description: string | null
    createdAt: string
    loggedBy: { name: string }
  }>
  shifts: Array<{
    id: string
    shiftNumber: number
    shiftDate: string
    status: string
    expectedCash: number
    countedCash: number | null
    discrepancy: number | null
    outgoingStaff: { name: string } | null
    incomingStaff: { name: string } | null
  }>
  discrepancies: Array<{
    id: string
    shiftNumber: number
    shiftDate: string
    discrepancy: number
    outgoingStaff: { name: string } | null
  }>
  auditLogs: Array<{
    id: string
    action: string
    entity: string
    details: string | null
    createdAt: string
    user: { name: string }
  }>
}

const COLORS = ["#22c55e", "#3b82f6", "#f59e0b", "#ef4444"]

export default function ReportsPage() {
  const [data, setData] = useState<ReportData | null>(null)
  const [loading, setLoading] = useState(false)
  const [from, setFrom] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 7)
    return d.toISOString().split("T")[0]
  })
  const [to, setTo] = useState(new Date().toISOString().split("T")[0])
  const [activeTab, setActiveTab] = useState<"overview" | "shifts" | "transactions" | "audit">("overview")

  const fetchReport = async () => {
    setLoading(true)
    const res = await fetch(`/api/reports?from=${from}&to=${to}`)
    if (res.ok) setData(await res.json())
    setLoading(false)
  }

  useEffect(() => { fetchReport() }, [])

  // Revenue by day chart
  const revenueByDay = data ? (() => {
    const map: Record<string, number> = {}
    data.transactions.forEach(tx => {
      if (tx.type === "void" || tx.type === "refund") return
      const day = new Date(tx.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })
      map[day] = (map[day] || 0) + tx.amount
    })
    return Object.entries(map).map(([date, amount]) => ({ date, amount: parseFloat(amount.toFixed(2)) }))
  })() : []

  const paymentSplit = data ? [
    { name: "Cash", value: parseFloat(data.summary.cashRevenue.toFixed(2)) },
    { name: "Card", value: parseFloat(data.summary.cardRevenue.toFixed(2)) },
  ] : []

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <BarChart2 className="text-purple-600" size={28} />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
            <p className="text-sm text-gray-500">Owner financial overview</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <input type="date" value={from} onChange={e => setFrom(e.target.value)} className="border border-gray-300 rounded-lg px-3 py-2 text-sm" />
          <span className="text-gray-400 text-sm">to</span>
          <input type="date" value={to} onChange={e => setTo(e.target.value)} className="border border-gray-300 rounded-lg px-3 py-2 text-sm" />
          <button onClick={fetchReport} className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-sm font-medium">
            Generate
          </button>
        </div>
      </div>

      {loading && <div className="text-gray-500 text-center py-12">Generating report...</div>}

      {data && !loading && (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-white rounded-2xl border border-gray-200 p-4">
              <div className="flex items-center gap-2 mb-2">
                <DollarSign size={18} className="text-green-500" />
                <span className="text-sm text-gray-500">Total Revenue</span>
              </div>
              <div className="text-2xl font-bold text-gray-900">${data.summary.totalRevenue.toFixed(2)}</div>
              <div className="text-xs text-gray-400 mt-1">Cash: ${data.summary.cashRevenue.toFixed(2)} · Card: ${data.summary.cardRevenue.toFixed(2)}</div>
            </div>
            <div className="bg-white rounded-2xl border border-gray-200 p-4">
              <div className="flex items-center gap-2 mb-2">
                <Users size={18} className="text-blue-500" />
                <span className="text-sm text-gray-500">Check-Ins</span>
              </div>
              <div className="text-2xl font-bold text-gray-900">{data.summary.checkIns}</div>
              <div className="text-xs text-gray-400 mt-1">Occupancy: {data.summary.occupancyRate}%</div>
            </div>
            <div className="bg-white rounded-2xl border border-gray-200 p-4">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp size={18} className="text-purple-500" />
                <span className="text-sm text-gray-500">Avg. Revenue</span>
              </div>
              <div className="text-2xl font-bold text-gray-900">
                ${data.summary.checkIns > 0 ? (data.summary.totalRevenue / data.summary.checkIns).toFixed(0) : "0"}
              </div>
              <div className="text-xs text-gray-400 mt-1">Per check-in</div>
            </div>
            <div className={`rounded-2xl border p-4 ${data.summary.discrepancyCount > 0 ? "bg-red-50 border-red-200" : "bg-white border-gray-200"}`}>
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle size={18} className={data.summary.discrepancyCount > 0 ? "text-red-500" : "text-gray-400"} />
                <span className="text-sm text-gray-500">Cash Issues</span>
              </div>
              <div className={`text-2xl font-bold ${data.summary.discrepancyCount > 0 ? "text-red-700" : "text-gray-900"}`}>{data.summary.discrepancyCount}</div>
              <div className="text-xs text-gray-400 mt-1">Shift discrepancies</div>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 bg-gray-100 rounded-xl p-1 mb-6 w-fit">
            {(["overview", "shifts", "transactions", "audit"] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-1.5 rounded-lg text-sm font-medium capitalize transition-colors ${activeTab === tab ? "bg-white shadow text-gray-900" : "text-gray-500 hover:text-gray-700"}`}
              >
                {tab}
              </button>
            ))}
          </div>

          {activeTab === "overview" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 p-5">
                <h2 className="font-semibold text-gray-700 mb-4">Revenue by Day</h2>
                {revenueByDay.length > 0 ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={revenueByDay}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v) => [`$${v}`, "Revenue"]} />
                      <Bar dataKey="amount" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-32 flex items-center justify-center text-gray-400 text-sm">No revenue data</div>
                )}
              </div>
              <div className="bg-white rounded-2xl border border-gray-200 p-5">
                <h2 className="font-semibold text-gray-700 mb-4">Payment Split</h2>
                {paymentSplit.some(p => p.value > 0) ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie data={paymentSplit} cx="50%" cy="50%" outerRadius={70} dataKey="value" label={true}>
                        {paymentSplit.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
                      </Pie>
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-32 flex items-center justify-center text-gray-400 text-sm">No payment data</div>
                )}
              </div>
            </div>
          )}

          {activeTab === "shifts" && (
            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Date</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Shift</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Staff</th>
                    <th className="text-right px-4 py-3 font-medium text-gray-600">Expected</th>
                    <th className="text-right px-4 py-3 font-medium text-gray-600">Counted</th>
                    <th className="text-right px-4 py-3 font-medium text-gray-600">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.shifts.map(shift => (
                    <tr key={shift.id} className={shift.discrepancy !== null && shift.discrepancy !== 0 ? "bg-red-50" : ""}>
                      <td className="px-4 py-3 text-gray-700">{shift.shiftDate}</td>
                      <td className="px-4 py-3">Shift {shift.shiftNumber}</td>
                      <td className="px-4 py-3 text-gray-600">{shift.outgoingStaff?.name || "—"}</td>
                      <td className="px-4 py-3 text-right">${shift.expectedCash.toFixed(2)}</td>
                      <td className="px-4 py-3 text-right">{shift.countedCash !== null ? `$${shift.countedCash.toFixed(2)}` : "—"}</td>
                      <td className="px-4 py-3 text-right">
                        {shift.status === "open" ? (
                          <span className="text-green-600 font-medium">Open</span>
                        ) : shift.discrepancy === 0 ? (
                          <span className="text-green-600 font-medium">Balanced</span>
                        ) : shift.discrepancy !== null ? (
                          <span className="text-red-600 font-medium">SHORT ${Math.abs(shift.discrepancy).toFixed(2)}</span>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {data.shifts.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">No shifts in this period</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === "transactions" && (
            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Time</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Type</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Description</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Method</th>
                    <th className="text-right px-4 py-3 font-medium text-gray-600">Amount</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Staff</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.transactions.map(tx => (
                    <tr key={tx.id}>
                      <td className="px-4 py-3 text-gray-500 text-xs">{new Date(tx.createdAt).toLocaleString()}</td>
                      <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${tx.type === "checkin" ? "bg-blue-100 text-blue-700" : tx.type === "extra_charge" ? "bg-orange-100 text-orange-700" : "bg-red-100 text-red-700"}`}>{tx.type}</span></td>
                      <td className="px-4 py-3 text-gray-700">{tx.description || "—"}</td>
                      <td className="px-4 py-3 text-gray-600 uppercase text-xs">{tx.method}</td>
                      <td className="px-4 py-3 text-right font-medium">${tx.amount.toFixed(2)}</td>
                      <td className="px-4 py-3 text-gray-500">{tx.loggedBy.name}</td>
                    </tr>
                  ))}
                  {data.transactions.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">No transactions in this period</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === "audit" && (
            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Time</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Action</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Staff</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.auditLogs.map(log => (
                    <tr key={log.id}>
                      <td className="px-4 py-3 text-gray-500 text-xs">{new Date(log.createdAt).toLocaleString()}</td>
                      <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${log.action.includes("DISCREPANCY") ? "bg-red-100 text-red-700" : log.action.includes("DNR") ? "bg-orange-100 text-orange-700" : "bg-gray-100 text-gray-700"}`}>{log.action}</span></td>
                      <td className="px-4 py-3 text-gray-600">{log.user.name}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs max-w-xs truncate">{log.details || "—"}</td>
                    </tr>
                  ))}
                  {data.auditLogs.length === 0 && (
                    <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400">No audit logs in this period</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}

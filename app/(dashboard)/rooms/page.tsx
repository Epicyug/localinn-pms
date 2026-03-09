"use client"
import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { AlertTriangle, Wrench, RefreshCw, Plus } from "lucide-react"

type Room = {
  id: string
  number: string
  bedType: string
  maxOccupancy: number
  rate: number
  status: string
  notes: string | null
  reservations: Array<{
    id: string
    checkOutDate: string
    guest: { fullName: string }
  }>
  maintenanceFlags: Array<{ id: string; description: string }>
}

const statusConfig: Record<string, { label: string; color: string; bg: string; border: string }> = {
  available:      { label: "Available",       color: "text-green-700",  bg: "bg-green-50",   border: "border-green-200" },
  occupied:       { label: "Occupied",         color: "text-blue-700",   bg: "bg-blue-50",    border: "border-blue-200" },
  cleaning:       { label: "Cleaning",         color: "text-yellow-700", bg: "bg-yellow-50",  border: "border-yellow-200" },
  checkout_today: { label: "Checkout Today",   color: "text-orange-700", bg: "bg-orange-50",  border: "border-orange-200" },
  inspected:      { label: "Inspected",        color: "text-teal-700",   bg: "bg-teal-50",    border: "border-teal-200" },
  maintenance:    { label: "Maintenance",      color: "text-red-700",    bg: "bg-red-50",     border: "border-red-200" },
}

export default function RoomsPage() {
  const [rooms, setRooms] = useState<Room[]>([])
  const [loading, setLoading] = useState(true)
  const [session, setSession] = useState<{ role: string; userId: string } | null>(null)
  const [maintenanceModal, setMaintenanceModal] = useState<{ roomId: string; roomNumber: string } | null>(null)
  const [maintenanceDesc, setMaintenanceDesc] = useState("")
  const router = useRouter()

  const fetchRooms = useCallback(async () => {
    const res = await fetch("/api/rooms")
    if (res.ok) setRooms(await res.json())
    setLoading(false)
  }, [])

  useEffect(() => {
    fetch("/api/auth/me").then(r => r.ok ? r.json() : null).then(s => setSession(s))
    fetchRooms()
    const interval = setInterval(fetchRooms, 30000)
    return () => clearInterval(interval)
  }, [fetchRooms])

  const flagMaintenance = async () => {
    if (!maintenanceModal || !maintenanceDesc.trim()) return
    await fetch("/api/maintenance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomId: maintenanceModal.roomId, description: maintenanceDesc }),
    })
    setMaintenanceModal(null)
    setMaintenanceDesc("")
    fetchRooms()
  }

  const clearMaintenance = async (flagId: string) => {
    if (!["shift_lead", "owner"].includes(session?.role || "")) {
      alert("Only Shift Lead or Owner can clear maintenance flags.")
      return
    }
    await fetch("/api/maintenance", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ flagId }),
    })
    fetchRooms()
  }

  const handleCheckout = async (reservationId: string) => {
    if (!confirm("Confirm checkout for this guest?")) return
    await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reservationId }),
    })
    fetchRooms()
  }

  const statusCounts = Object.keys(statusConfig).reduce((acc, s) => {
    acc[s] = rooms.filter(r => r.status === s).length
    return acc
  }, {} as Record<string, number>)

  if (loading) return (
    <div className="flex items-center justify-center h-full">
      <div className="text-gray-500">Loading room board...</div>
    </div>
  )

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Room Board</h1>
          <p className="text-sm text-gray-500">{rooms.length} rooms total</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={fetchRooms} className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg px-3 py-2">
            <RefreshCw size={14} /> Refresh
          </button>
          <button onClick={() => router.push("/checkin")} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg">
            <Plus size={14} /> Check In
          </button>
        </div>
      </div>

      {/* Status summary */}
      <div className="flex gap-3 mb-6 flex-wrap">
        {Object.entries(statusConfig).map(([status, cfg]) => (
          <div key={status} className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border ${cfg.bg} ${cfg.color} ${cfg.border}`}>
            <span className="font-bold">{statusCounts[status] || 0}</span>
            <span>{cfg.label}</span>
          </div>
        ))}
      </div>

      {/* Room grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {rooms.map((room) => {
          const cfg = statusConfig[room.status] || statusConfig.available
          const activeRes = room.reservations[0]
          const hasMaintenance = room.maintenanceFlags.length > 0

          return (
            <div key={room.id} className={`rounded-xl border-2 p-4 transition-all ${cfg.bg} ${cfg.border}`}>
              <div className="flex items-start justify-between mb-2">
                <span className="text-2xl font-bold text-gray-900">{room.number}</span>
                {hasMaintenance && <Wrench size={16} className="text-red-500 mt-1" />}
              </div>

              <div className={`text-xs font-semibold mb-2 ${cfg.color}`}>{cfg.label}</div>

              <div className="text-xs text-gray-600 space-y-1">
                <div>{room.bedType} · Max {room.maxOccupancy}</div>
                <div className="font-medium">${room.rate}/night</div>
              </div>

              {activeRes && (
                <div className="mt-2 pt-2 border-t border-gray-200">
                  <div className="text-xs font-medium text-gray-800 truncate">{activeRes.guest.fullName}</div>
                  <div className="text-xs text-gray-500">Out: {new Date(activeRes.checkOutDate).toLocaleDateString()}</div>
                </div>
              )}

              {room.notes && (
                <div className="mt-2 flex items-start gap-1">
                  <AlertTriangle size={10} className="text-amber-500 mt-0.5 flex-shrink-0" />
                  <span className="text-xs text-amber-700 line-clamp-2">{room.notes}</span>
                </div>
              )}

              {hasMaintenance && (
                <div className="mt-2">
                  {room.maintenanceFlags.map(f => (
                    <div key={f.id} className="text-xs text-red-600 bg-red-50 rounded px-2 py-1 mb-1">
                      {f.description}
                      {["shift_lead", "owner"].includes(session?.role || "") && (
                        <button onClick={() => clearMaintenance(f.id)} className="ml-2 text-red-400 hover:text-red-600 underline">Clear</button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-3 space-y-1">
                {room.status === "available" && (
                  <button onClick={() => setMaintenanceModal({ roomId: room.id, roomNumber: room.number })} className="w-full text-xs text-red-600 hover:bg-red-50 border border-red-200 rounded py-1 transition-colors">
                    Flag Maintenance
                  </button>
                )}
                {room.status === "occupied" && activeRes && (
                  <button onClick={() => handleCheckout(activeRes.id)} className="w-full text-xs bg-gray-700 hover:bg-gray-800 text-white rounded py-1 transition-colors">
                    Checkout
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Maintenance modal */}
      {maintenanceModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md mx-4">
            <h2 className="text-lg font-bold mb-4">Flag Room {maintenanceModal.roomNumber} for Maintenance</h2>
            <textarea
              value={maintenanceDesc}
              onChange={e => setMaintenanceDesc(e.target.value)}
              placeholder="Describe the issue (e.g., AC not cooling, Toilet running)"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm h-24 resize-none focus:outline-none focus:ring-2 focus:ring-red-500"
              autoFocus
            />
            <div className="flex gap-3 mt-4">
              <button onClick={() => { setMaintenanceModal(null); setMaintenanceDesc("") }} className="flex-1 border border-gray-300 rounded-lg py-2 text-sm text-gray-700 hover:bg-gray-50">Cancel</button>
              <button onClick={flagMaintenance} disabled={!maintenanceDesc.trim()} className="flex-1 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-lg py-2 text-sm font-medium">Flag Room</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
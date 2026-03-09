"use client"
import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { AlertTriangle, CheckCircle } from "lucide-react"
import SignatureCanvas from "react-signature-canvas"

type Room = {
  id: string
  number: string
  bedType: string
  maxOccupancy: number
  rate: number
  status: string
}

type DNRAlert = {
  id: string
  fullName: string
  reason: string
  addedAt: string
  notes: string | null
}

export default function CheckInPage() {
  const [step, setStep] = useState<"form" | "dnr_alert" | "consent" | "payment" | "done">("form")
  const [rooms, setRooms] = useState<Room[]>([])
  const [dnrAlert, setDnrAlert] = useState<DNRAlert | null>(null)
  const [overrideCode, setOverrideCode] = useState("")
  const [session, setSession] = useState<{ role: string; name: string; userId: string } | null>(null)
  const [pendingRes, setPendingRes] = useState<{ id: string; guest: { id: string } } | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const sigRef = useRef<SignatureCanvas>(null)
  const router = useRouter()

  const [form, setForm] = useState({
    fullName: "",
    idNumber: "",
    roomId: "",
    nights: 1,
    paymentMethod: "cash" as "cash" | "card",
    rateOverride: "",
  })

  useEffect(() => {
    fetch("/api/auth/me").then(r => r.ok ? r.json() : null).then(s => setSession(s))
    fetch("/api/rooms").then(r => r.json()).then(data => {
      setRooms((data as Room[]).filter(r => r.status === "available"))
    })
  }, [])

  const selectedRoom = rooms.find(r => r.id === form.roomId)
  const effectiveRate = form.rateOverride ? parseFloat(form.rateOverride) : (selectedRoom?.rate || 0)
  const totalCost = effectiveRate * form.nights

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.roomId) { setError("Please select a room"); return }
    setLoading(true)
    setError("")
    try {
      const res = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: form.fullName,
          idNumber: form.idNumber,
          roomId: form.roomId,
          nights: form.nights,
          paymentMethod: form.paymentMethod,
          amountPaid: totalCost,
          rateOverride: form.rateOverride ? effectiveRate : undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        if (data.error === "DNR_MATCH") {
          setDnrAlert(data.dnr)
          setStep("dnr_alert")
        } else {
          setError(data.error || "Check-in failed")
        }
      } else {
        setPendingRes(data.reservation)
        setStep("consent")
      }
    } finally {
      setLoading(false)
    }
  }

  const handleConsentSign = async () => {
    if (!sigRef.current || sigRef.current.isEmpty()) {
      setError("Guest signature is required to complete check-in")
      return
    }
    const signatureData = sigRef.current.toDataURL()
    setLoading(true)
    try {
      const res = await fetch("/api/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reservationId: pendingRes?.id,
          guestId: pendingRes?.guest?.id,
          signatureData,
        }),
      })
      if (res.ok) {
        setStep("done")
        setTimeout(() => router.push("/rooms"), 3000)
      }
    } finally {
      setLoading(false)
    }
  }

  if (step === "done") return (
    <div className="flex items-center justify-center h-full">
      <div className="text-center">
        <CheckCircle size={64} className="text-green-500 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Check-In Complete!</h2>
        <p className="text-gray-500">Guest has been checked in successfully.</p>
        <p className="text-gray-400 text-sm mt-2">Returning to room board...</p>
      </div>
    </div>
  )

  if (step === "dnr_alert") return (
    <div className="flex items-center justify-center h-full p-6">
      <div className="bg-white rounded-2xl border-2 border-red-400 p-8 w-full max-w-lg text-center">
        <AlertTriangle size={56} className="text-red-500 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-red-700 mb-2">DO NOT RENT ALERT</h2>
        <p className="text-gray-600 mb-4">This guest is on the Do Not Rent registry.</p>
        <div className="bg-red-50 rounded-xl p-4 text-left mb-6">
          <div className="text-sm space-y-2">
            <div><span className="font-medium">Name:</span> {dnrAlert?.fullName}</div>
            <div><span className="font-medium">Reason:</span> {dnrAlert?.reason}</div>
            <div><span className="font-medium">Added:</span> {dnrAlert && new Date(dnrAlert.addedAt).toLocaleDateString()}</div>
            {dnrAlert?.notes && <div><span className="font-medium">Notes:</span> {dnrAlert.notes}</div>}
          </div>
        </div>
        {session?.role === "owner" && (
          <div className="mb-4">
            <p className="text-sm text-gray-600 mb-2">Owner override (enter PIN to proceed):</p>
            <input
              type="password"
              value={overrideCode}
              onChange={e => setOverrideCode(e.target.value)}
              placeholder="Owner PIN"
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full"
            />
          </div>
        )}
        <div className="flex gap-3">
          <button onClick={() => { setStep("form"); setDnrAlert(null) }} className="flex-1 border-2 border-gray-300 rounded-xl py-3 font-semibold text-gray-700 hover:bg-gray-50">
            Cancel
          </button>
          {session?.role === "owner" && (
            <button
              onClick={() => {
                if (overrideCode === "1234") {
                  setStep("consent")
                } else {
                  setError("Invalid owner PIN")
                }
              }}
              className="flex-1 bg-red-600 hover:bg-red-700 text-white rounded-xl py-3 font-semibold"
            >
              Override (Owner)
            </button>
          )}
        </div>
      </div>
    </div>
  )

  if (step === "consent") return (
    <div className="flex items-center justify-center h-full p-6">
      <div className="bg-white rounded-2xl border border-gray-200 p-8 w-full max-w-2xl">
        <h2 className="text-xl font-bold text-gray-900 mb-2">Guest Consent Form</h2>
        <p className="text-sm text-gray-500 mb-6">Please have the guest read and sign below.</p>

        <div className="bg-gray-50 rounded-xl p-4 text-sm text-gray-700 space-y-2 mb-6 max-h-40 overflow-y-auto">
          <p className="font-semibold">House Rules & Policies</p>
          <p>• Quiet hours: 10 PM – 8 AM. Disturbances may result in immediate eviction.</p>
          <p>• Guests are responsible for any damage to property. Damage fees will be charged.</p>
          <p>• No-refund policy: all payments are final. No exceptions.</p>
          <p>• Valid government-issued ID is required and has been presented.</p>
          <p>• Maximum occupancy must not be exceeded. Unauthorized guests are prohibited.</p>
          <p>• Smoking is not permitted anywhere on property.</p>
          <p>• Management reserves the right to remove guests who violate these rules without refund.</p>
        </div>

        <div className="mb-4">
          <p className="text-sm font-medium text-gray-700 mb-2">Guest Signature:</p>
          <div className="border-2 border-dashed border-gray-300 rounded-xl overflow-hidden">
            <SignatureCanvas
              ref={sigRef}
              penColor="#1e40af"
              canvasProps={{ width: 550, height: 180, className: "w-full touch-none" }}
            />
          </div>
          <button onClick={() => sigRef.current?.clear()} className="text-xs text-gray-400 hover:text-gray-600 mt-1 underline">
            Clear signature
          </button>
        </div>

        {error && <div className="text-red-600 text-sm mb-3">{error}</div>}

        <div className="flex gap-3">
          <button onClick={() => { setStep("form"); setPendingRes(null) }} className="flex-1 border border-gray-300 rounded-xl py-2.5 text-sm text-gray-700 hover:bg-gray-50">
            Back
          </button>
          <button onClick={handleConsentSign} disabled={loading} className="flex-1 bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white rounded-xl py-2.5 text-sm font-semibold">
            {loading ? "Saving..." : "Sign & Complete Check-In"}
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">New Check-In</h1>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 mb-4 text-sm">{error}</div>
      )}

      <form onSubmit={handleFormSubmit} className="bg-white rounded-2xl border border-gray-200 p-6 space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Guest Full Name *</label>
            <input
              type="text"
              required
              value={form.fullName}
              onChange={e => setForm({...form, fullName: e.target.value})}
              className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Full name as on ID"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">ID Number *</label>
            <input
              type="text"
              required
              value={form.idNumber}
              onChange={e => setForm({...form, idNumber: e.target.value})}
              className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Passport/License number"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Room *</label>
          <select
            required
            value={form.roomId}
            onChange={e => setForm({...form, roomId: e.target.value})}
            className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Select available room</option>
            {rooms.map(r => (
              <option key={r.id} value={r.id}>
                Room {r.number} — {r.bedType} · Max {r.maxOccupancy} · ${r.rate}/night
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Number of Nights *</label>
            <input
              type="number"
              min={1}
              max={30}
              required
              value={form.nights}
              onChange={e => setForm({...form, nights: parseInt(e.target.value) || 1})}
              className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Payment Method</label>
            <select
              value={form.paymentMethod}
              onChange={e => setForm({...form, paymentMethod: e.target.value as "cash" | "card"})}
              className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="cash">Cash</option>
              <option value="card">Card</option>
            </select>
          </div>
        </div>

        {(session?.role === "shift_lead" || session?.role === "owner") && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Rate Override (optional)</label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={form.rateOverride}
              onChange={e => setForm({...form, rateOverride: e.target.value})}
              className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder={selectedRoom ? `Standard: ${selectedRoom.rate}` : "Select a room first"}
            />
          </div>
        )}

        {selectedRoom && (
          <div className="bg-blue-50 rounded-xl p-4">
            <div className="text-sm text-blue-700 space-y-1">
              <div className="flex justify-between"><span>Room {selectedRoom.number} ({selectedRoom.bedType})</span></div>
              <div className="flex justify-between"><span>Rate:</span><span>${effectiveRate}/night</span></div>
              <div className="flex justify-between"><span>Nights:</span><span>{form.nights}</span></div>
              <div className="flex justify-between font-bold text-blue-900 pt-2 border-t border-blue-200">
                <span>Total:</span><span>${totalCost.toFixed(2)}</span>
              </div>
            </div>
          </div>
        )}

        <button type="submit" disabled={loading} className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold py-3 rounded-xl transition-colors">
          {loading ? "Checking DNR & Processing..." : "Continue to Consent Form"}
        </button>
      </form>
    </div>
  )
}
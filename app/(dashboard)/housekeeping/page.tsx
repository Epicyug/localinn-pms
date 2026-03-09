"use client"
import { useState, useEffect, useCallback } from "react"
import { Sparkles } from "lucide-react"

type Task = {
  id: string
  taskDate: string
  status: string
  room: { id: string; number: string; bedType: string }
  updatedBy: { name: string } | null
}

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending", color: "bg-gray-100 text-gray-600 border-gray-200" },
  { value: "in_progress", label: "In Progress", color: "bg-yellow-50 text-yellow-700 border-yellow-200" },
  { value: "clean", label: "Clean", color: "bg-blue-50 text-blue-700 border-blue-200" },
  { value: "inspected", label: "Inspected ✓", color: "bg-green-50 text-green-700 border-green-200" },
]

export default function HousekeepingPage() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [date, setDate] = useState(new Date().toISOString().split("T")[0])
  const [loading, setLoading] = useState(true)
  const [session, setSession] = useState<{ role: string } | null>(null)

  useEffect(() => {
    fetch("/api/auth/me").then(r => r.ok ? r.json() : null).then(s => setSession(s))
  }, [])

  const fetchTasks = useCallback(async () => {
    const res = await fetch(`/api/housekeeping?date=${date}`)
    if (res.ok) setTasks(await res.json())
    setLoading(false)
  }, [date])

  useEffect(() => { fetchTasks() }, [fetchTasks])

  const updateStatus = async (taskId: string, status: string) => {
    await fetch("/api/housekeeping", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId, status }),
    })
    fetchTasks()
  }

  const groupedByStatus = STATUS_OPTIONS.reduce((acc, s) => {
    acc[s.value] = tasks.filter(t => t.status === s.value)
    return acc
  }, {} as Record<string, Task[]>)

  const canInspect = session?.role === "shift_lead" || session?.role === "owner"

  if (loading) return <div className="flex items-center justify-center h-full"><div className="text-gray-500">Loading...</div></div>

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Sparkles className="text-teal-600" size={28} />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Housekeeping</h1>
            <p className="text-sm text-gray-500">{tasks.length} rooms in queue</p>
          </div>
        </div>
        <input type="date" value={date} onChange={e => setDate(e.target.value)} className="border border-gray-300 rounded-lg px-3 py-2 text-sm" />
      </div>

      {/* Progress bar */}
      {tasks.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-4 mb-6">
          <div className="flex justify-between text-sm text-gray-600 mb-2">
            <span>Progress</span>
            <span>{groupedByStatus.inspected.length} / {tasks.length} inspected</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-green-500 h-2 rounded-full transition-all"
              style={{ width: `${tasks.length > 0 ? (groupedByStatus.inspected.length / tasks.length) * 100 : 0}%` }}
            />
          </div>
        </div>
      )}

      {tasks.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Sparkles size={40} className="mx-auto mb-3 opacity-30" />
          <p>No housekeeping tasks for this date.</p>
          <p className="text-sm mt-1">Tasks are auto-generated from checkouts.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {STATUS_OPTIONS.map(statusOpt => (
            <div key={statusOpt.value}>
              <div className={`text-xs font-semibold uppercase tracking-wide px-3 py-2 rounded-t-lg border border-b-0 ${statusOpt.color}`}>
                {statusOpt.label} ({groupedByStatus[statusOpt.value].length})
              </div>
              <div className={`border rounded-b-lg border-t-0 min-h-32 ${statusOpt.color.includes("border-gray") ? "border-gray-200" : statusOpt.color.includes("border-yellow") ? "border-yellow-200" : statusOpt.color.includes("border-blue") ? "border-blue-200" : "border-green-200"}`}>
                {groupedByStatus[statusOpt.value].map(task => (
                  <div key={task.id} className="p-3 border-b last:border-b-0 border-inherit">
                    <div className="font-medium text-gray-900 text-sm">Room {task.room.number}</div>
                    <div className="text-xs text-gray-500">{task.room.bedType}</div>
                    {task.updatedBy && (
                      <div className="text-xs text-gray-400 mt-1">By: {task.updatedBy.name}</div>
                    )}
                    <div className="mt-2 space-y-1">
                      {STATUS_OPTIONS.filter(s => s.value !== task.status).map(s => {
                        if (s.value === "inspected" && !canInspect) return null
                        return (
                          <button
                            key={s.value}
                            onClick={() => updateStatus(task.id, s.value)}
                            className="w-full text-xs border border-gray-200 rounded py-1 px-2 text-gray-600 hover:bg-gray-50 text-left"
                          >
                            → {s.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
                {groupedByStatus[statusOpt.value].length === 0 && (
                  <div className="p-4 text-xs text-center text-gray-400 italic">Empty</div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

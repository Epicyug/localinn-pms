"use client"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  LayoutGrid,
  UserPlus,
  ShieldX,
  DollarSign,
  Sparkles,
  BarChart2,
  LogOut,
} from "lucide-react"
import { Session } from "@/lib/auth"

const navItems = [
  { href: "/rooms", label: "Room Board", icon: LayoutGrid, roles: ["staff", "shift_lead", "owner"] },
  { href: "/checkin", label: "Check-In", icon: UserPlus, roles: ["staff", "shift_lead", "owner"] },
  { href: "/dnr", label: "Do Not Rent", icon: ShieldX, roles: ["staff", "shift_lead", "owner"] },
  { href: "/shifts", label: "Shifts & Cash", icon: DollarSign, roles: ["staff", "shift_lead", "owner"] },
  { href: "/housekeeping", label: "Housekeeping", icon: Sparkles, roles: ["staff", "shift_lead", "owner"] },
  { href: "/reports", label: "Reports", icon: BarChart2, roles: ["owner"] },
]

export default function Sidebar({ session }: { session: Session }) {
  const pathname = usePathname()
  const router = useRouter()

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" })
    router.push("/login")
  }

  const roleColors: Record<string, string> = {
    owner: "bg-purple-100 text-purple-700",
    shift_lead: "bg-blue-100 text-blue-700",
    staff: "bg-green-100 text-green-700",
  }

  const roleLabels: Record<string, string> = {
    owner: "Owner",
    shift_lead: "Shift Lead",
    staff: "Staff",
  }

  const visibleNav = navItems.filter((item) => item.roles.includes(session.role))

  return (
    <aside className="w-56 bg-slate-900 flex flex-col h-full">
      {/* Logo */}
      <div className="p-4 border-b border-slate-700">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-blue-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <span className="text-white font-bold text-sm">LI</span>
          </div>
          <div>
            <p className="text-white font-semibold text-sm leading-tight">LocalInn</p>
            <p className="text-slate-400 text-xs">PMS</p>
          </div>
        </div>
      </div>

      {/* User info */}
      <div className="px-4 py-3 border-b border-slate-700">
        <p className="text-white text-sm font-medium truncate">{session.name}</p>
        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${roleColors[session.role]}`}>
          {roleLabels[session.role]}
        </span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1">
        {visibleNav.map((item) => {
          const active = pathname.startsWith(item.href)
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? "bg-blue-600 text-white"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Icon size={18} />
              {item.label}
            </Link>
          )
        })}
      </nav>

      {/* Logout */}
      <div className="p-3 border-t border-slate-700">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 w-full rounded-lg text-sm font-medium text-slate-400 hover:text-red-400 hover:bg-slate-800 transition-colors"
        >
          <LogOut size={18} />
          Logout
        </button>
      </div>
    </aside>
  )
}

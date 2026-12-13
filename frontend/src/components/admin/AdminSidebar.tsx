"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Wallet,
  CreditCard,
  ShoppingBag,
  ShieldCheck,
  Bell,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Rocket,
} from "lucide-react";
import { logout } from "@/lib/auth";

interface AdminSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

const menus = [
  { title: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { title: "Users", href: "/admin/users", icon: Users },
  { title: "Wallet & Transactions", href: "/admin/transactions", icon: Wallet },
  { title: "Payments", href: "/admin/payments", icon: CreditCard },
  { title: "Orders", href: "/admin/orders", icon: ShoppingBag },
  { title: "Boosting Services", href: "/admin/boosting", icon: Rocket },
  { title: "Boosting Orders", href: "/admin/boosting/orders", icon: ShoppingBag },
  { title: "Social Logs", href: "/admin/social-logs", icon: ShieldCheck },
  { title: "Notifications", href: "/admin/notifications", icon: Bell },
  { title: "Settings", href: "/admin/settings", icon: Settings },
];

export default function AdminSidebar({ collapsed, onToggle }: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  return (
    <aside
      className={`relative flex h-screen flex-col border-r border-gray-200 bg-white transition-all duration-300 dark:border-zinc-800 dark:bg-[#090d14] ${
        collapsed ? "w-24" : "w-72"
      }`}
    >
      <div className="flex h-20 items-center justify-between border-b border-gray-200 px-6 dark:border-zinc-800">
        <div className="overflow-hidden">
          {!collapsed ? (
            <>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">JoshSecLogs</h1>
              <p className="text-xs text-orange-500">ADMIN PANEL</p>
            </>
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-500 font-bold text-white">J</div>
          )}
        </div>
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "Expand admin navigation" : "Collapse admin navigation"}
          className="rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
        >
          {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>

      <nav aria-label="Admin navigation" className="flex-1 space-y-2 overflow-y-auto p-4">
        {menus.map((menu) => {
          const Icon = menu.icon;
          const active = menu.href === "/admin"
            ? pathname === menu.href
            : pathname === menu.href || pathname.startsWith(menu.href + "/");

          return (
            <Link
              key={menu.title}
              href={menu.href}
              title={collapsed ? menu.title : undefined}
              aria-current={active ? "page" : undefined}
              className={`group flex items-center rounded-xl px-4 py-3 transition ${
                active
                  ? "bg-orange-500 text-white"
                  : "text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
              }`}
            >
              <Icon size={20} className="shrink-0" />
              {!collapsed && <span className="ml-4 font-medium">{menu.title}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-gray-200 p-4 dark:border-zinc-800">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center rounded-xl px-4 py-3 text-gray-500 transition hover:bg-red-50 hover:text-red-700 dark:text-zinc-400 dark:hover:bg-red-500/10 dark:hover:text-white"
        >
          <LogOut size={20} />
          {!collapsed && <span className="ml-4">Logout</span>}
        </button>
      </div>
    </aside>
  );
}

"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logout } from "@/lib/auth";
import {
  LayoutDashboard,
  Wallet,
  Users,
  KeyRound,
  Settings,
  LogOut,
  Store,
  ShieldCheck,
  Lock,
  ShoppingBag,
  History,
  X,
  ChevronLeft,
  ChevronRight, Sparkles, Rocket } from 'lucide-react';

const menuItems = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { title: "Virtual Numbers", href: "/dashboard/marketplace", icon: Store },
  { title: "Social Logs", href: "/dashboard/social-logs", icon: ShieldCheck },
  { title: "My Purchases", href: "/dashboard/purchases", icon: Lock },
  { title: "Orders", href: "/dashboard/orders", icon: ShoppingBag },
  { title: "Wallet", href: "/dashboard/wallet", icon: Wallet },
  { title: "Boost Socials", href: "/dashboard/boosting", icon: Sparkles },
  { title: "My Boost Orders", href: "/dashboard/boosting/orders", icon: Rocket },
  { title: "Transactions", href: "/dashboard/transactions", icon: History },
  { title: "Referrals", href: "/dashboard/referrals", icon: Users },
  { title: "API Keys", href: "/dashboard/api", icon: KeyRound },
  { title: "Settings", href: "/dashboard/settings", icon: Settings },
];

interface SidebarProps {
  collapsed?: boolean;
  onToggle?: () => void;
  mobileOpen?: boolean;
  onMobileToggle?: () => void;
}

export default function Sidebar({ 
  collapsed = false, 
  onToggle,
  mobileOpen = false,
  onMobileToggle 
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  // Close mobile sidebar when route changes
  useEffect(() => {
    if (mobileOpen && onMobileToggle) {
      onMobileToggle();
    }
  }, [pathname]);

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  const SidebarContent = ({ isCollapsed }: { isCollapsed: boolean }) => (
    <>
      {/* Logo Section */}
      <div className={`border-b border-gray-200 dark:border-zinc-800 ${isCollapsed ? "p-4 flex justify-center" : "p-6"}`}>
        {isCollapsed ? (
          <h1 className="text-2xl font-black text-gray-900 dark:text-white">
            J<span className="text-orange-500">S</span>
          </h1>
        ) : (
          <>
            <h1 className="text-2xl font-black text-gray-900 dark:text-white">
              Josh<span className="text-orange-500">SecLogs</span>
            </h1>
            <p className="mt-1 text-sm text-gray-400 dark:text-zinc-500">
              Secure Digital Marketplace
            </p>
          </>
        )}
      </div>

      {/* Collapse Toggle - Desktop only */}
      {onToggle && (
        <div className={`hidden md:flex ${isCollapsed ? "justify-center" : "justify-end"} px-3 pt-3`}>
          <button
            onClick={onToggle}
            className="rounded-lg p-2 text-gray-500 dark:text-zinc-400 transition hover:bg-gray-100 dark:hover:bg-zinc-800 hover:text-gray-900 dark:hover:text-white"
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto p-4">
        <div className="space-y-2">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(item.href + "/");

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center rounded-2xl px-4 py-3 transition-all duration-300
                ${
                  active
                    ? "bg-orange-500 text-white shadow-lg shadow-orange-500/20"
                    : "text-gray-500 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-900 hover:text-gray-900 dark:hover:text-white"
                }
                ${isCollapsed ? "justify-center" : "gap-3"}`}
              >
                <Icon size={20} className="shrink-0" />
                {!isCollapsed && <span>{item.title}</span>}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Logout */}
      <div className="border-t border-gray-200 dark:border-zinc-800 p-4">
        <button
          onClick={handleLogout}
          className={`flex w-full items-center rounded-2xl px-4 py-3 text-gray-500 dark:text-zinc-400 transition hover:bg-red-500 hover:text-gray-900 dark:hover:text-white
          ${isCollapsed ? "justify-center" : "gap-3"}`}
        >
          <LogOut size={20} className="shrink-0" />
          {!isCollapsed && <span>Logout</span>}
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile Sidebar - Full width drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-gray-50 dark:bg-[#0A1020] border-r border-gray-200 dark:border-zinc-800 transform transition-transform duration-300 ease-in-out md:hidden ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Close Button for Mobile */}
        <div className="absolute right-4 top-4">
          <button
            onClick={onMobileToggle}
            className="rounded-xl border border-gray-300 dark:border-zinc-700 p-2 text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white hover:border-zinc-600"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mobile always shows full content */}
        <SidebarContent isCollapsed={false} />
      </aside>

      {/* Desktop Sidebar - Collapsible */}
      <aside
        className={`hidden md:flex h-screen flex-col border-r border-gray-200 dark:border-zinc-800 bg-gray-50 dark:bg-[#0A1020] transition-all duration-300 ${
          collapsed ? "w-20" : "w-72"
        }`}
      >
        <SidebarContent isCollapsed={collapsed} />
      </aside>

      {/* Mobile Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm md:hidden"
          onClick={onMobileToggle}
        />
      )}
    </>
  );
}

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Filter,
  Star,
  TrendingUp,
  BarChart3,
  Activity,
  Settings,
  ChevronLeft,
  ChevronRight,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const navItems = [
  { href: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { href: '/screener', icon: Filter, label: 'Screener' },
  { href: '/watchlist', icon: Star, label: 'Watchlist' },
];

const analyticsItems = [
  { href: '/unusual', icon: Zap, label: 'Unusual Activity' },
  { href: '/volume', icon: BarChart3, label: 'Volume Leaders' },
  { href: '/volatility', icon: Activity, label: 'Volatility' },
];

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();

  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 64 : 240 }}
      transition={{ duration: 0.2, ease: 'easeInOut' }}
      className="h-screen bg-bg-secondary border-r border-border flex flex-col"
    >
      {/* Logo */}
      <div className="h-14 flex items-center justify-between px-4 border-b border-border">
        <AnimatePresence mode="wait">
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2"
            >
              <TrendingUp className="h-6 w-6 text-white" />
              <span className="font-semibold text-lg">Options</span>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => setCollapsed(!collapsed)}
          className="p-1.5 rounded-lg hover:bg-bg-tertiary text-text-secondary hover:text-text-primary transition-colors"
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </motion.button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4 overflow-y-auto">
        <div className="space-y-1 px-2">
          {navItems.map((item) => (
            <NavItem
              key={item.href}
              href={item.href}
              icon={item.icon}
              label={item.label}
              collapsed={collapsed}
              isActive={pathname === item.href}
            />
          ))}
        </div>

        {/* Analytics Section */}
        <div className="mt-6 px-2">
          <AnimatePresence mode="wait">
            {!collapsed && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="px-3 py-2 text-xs font-medium text-text-muted uppercase tracking-wider"
              >
                Analytics
              </motion.div>
            )}
          </AnimatePresence>

          <div className="space-y-1 mt-2">
            {analyticsItems.map((item) => (
              <NavItem
                key={item.href}
                href={item.href}
                icon={item.icon}
                label={item.label}
                collapsed={collapsed}
                isActive={pathname === item.href}
              />
            ))}
          </div>
        </div>

        {/* Quick Stats */}
        <AnimatePresence mode="wait">
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="mt-6 mx-4 p-4 bg-bg-tertiary rounded-lg"
            >
              <div className="text-xs font-medium text-text-muted mb-3">
                Market Overview
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-text-secondary">Contracts</span>
                  <span className="text-sm font-mono">2.1M</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-text-secondary">Volume</span>
                  <span className="text-sm font-mono text-accent-green">12.5M</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-text-secondary">P/C Ratio</span>
                  <span className="text-sm font-mono">0.72</span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {/* Settings */}
      <div className="p-2 border-t border-border">
        <NavItem
          href="/settings"
          icon={Settings}
          label="Settings"
          collapsed={collapsed}
          isActive={pathname === '/settings'}
        />
      </div>
    </motion.aside>
  );
}

interface NavItemProps {
  href: string;
  icon: React.ElementType;
  label: string;
  collapsed: boolean;
  isActive: boolean;
}

function NavItem({ href, icon: Icon, label, collapsed, isActive }: NavItemProps) {
  return (
    <Link href={href}>
      <motion.div
        whileHover={{ x: 2 }}
        className={cn(
          'flex items-center gap-3 px-3 py-2 rounded-lg transition-colors cursor-pointer',
          isActive
            ? 'bg-white/10 text-white'
            : 'text-text-secondary hover:text-text-primary hover:bg-bg-tertiary'
        )}
      >
        <Icon className="h-5 w-5 flex-shrink-0" />
        <AnimatePresence mode="wait">
          {!collapsed && (
            <motion.span
              initial={{ opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: 'auto' }}
              exit={{ opacity: 0, width: 0 }}
              className="text-sm font-medium whitespace-nowrap overflow-hidden"
            >
              {label}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.div>
    </Link>
  );
}

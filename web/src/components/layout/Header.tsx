'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Search,
  Bell,
  Settings,
  Wifi,
  WifiOff,
  TrendingUp,
  RefreshCw,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useWebSocket } from '@/hooks/useWebSocket';

export function Header() {
  const [searchQuery, setSearchQuery] = useState('');
  const { isConnected, lastUpdate } = useWebSocket();

  return (
    <header className="h-14 border-b border-border bg-bg-secondary flex items-center justify-between px-4 lg:px-6">
      {/* Left section - Search */}
      <div className="flex items-center gap-4 flex-1 max-w-xl">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
          <input
            type="text"
            placeholder="Search ticker, contract..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input pl-10 py-1.5 text-sm"
          />
        </div>
      </div>

      {/* Center section - Market Status */}
      <div className="hidden md:flex items-center gap-6 px-6">
        <div className="flex items-center gap-2">
          <div
            className={cn(
              'w-2 h-2 rounded-full',
              isConnected ? 'bg-accent-green animate-pulse' : 'bg-accent-red'
            )}
          />
          <span className="text-xs text-text-secondary">
            {isConnected ? 'Live' : 'Disconnected'}
          </span>
        </div>

        {lastUpdate && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-xs text-text-muted"
          >
            Updated {new Date(lastUpdate).toLocaleTimeString()}
          </motion.div>
        )}
      </div>

      {/* Right section - Actions */}
      <div className="flex items-center gap-2">
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="btn-ghost p-2 rounded-lg"
          title="Refresh"
        >
          <RefreshCw className="h-4 w-4" />
        </motion.button>

        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="btn-ghost p-2 rounded-lg relative"
          title="Notifications"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute top-1 right-1 w-2 h-2 bg-accent-red rounded-full" />
        </motion.button>

        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="btn-ghost p-2 rounded-lg"
          title="Settings"
        >
          <Settings className="h-4 w-4" />
        </motion.button>
      </div>
    </header>
  );
}

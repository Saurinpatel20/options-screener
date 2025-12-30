'use client';

import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function LoadingSpinner({ size = 'md', className }: LoadingSpinnerProps) {
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-8 h-8',
    lg: 'w-12 h-12',
  };

  return (
    <motion.div
      className={cn('relative', sizeClasses[size], className)}
      animate={{ rotate: 360 }}
      transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
    >
      <div className="absolute inset-0 rounded-full border-2 border-bg-tertiary" />
      <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-white" />
    </motion.div>
  );
}

export function PageLoader() {
  return (
    <div className="flex items-center justify-center h-[400px]">
      <LoadingSpinner size="lg" />
    </div>
  );
}

export function TableLoader() {
  return (
    <div className="flex flex-col gap-2 p-4">
      {Array.from({ length: 10 }).map((_, i) => (
        <div
          key={i}
          className="h-12 bg-bg-tertiary rounded animate-pulse"
          style={{ opacity: 1 - i * 0.08 }}
        />
      ))}
    </div>
  );
}

'use client';

import { motion, MotionConfig } from 'motion/react';

export default function FadeInSection({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, delay: Math.min(0.4, delay), ease: 'easeOut' }}
        className={className}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}

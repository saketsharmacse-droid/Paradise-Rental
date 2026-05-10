import React from 'react';
import { motion } from 'framer-motion';
import { useIsMobile } from '../hooks/useIsMobile';

interface Props {
  children: React.ReactNode;
  className?: string;
  type?: 'button' | 'card' | 'icon-button';
}

export const MobileInteractionWrapper: React.FC<Props> = ({ children, className = '', type = 'card' }) => {
  const isMobile = useIsMobile();

  if (!isMobile) {
    return <div className={className}>{children}</div>;
  }

  const tapVariants = {
    button: { scale: 0.95, boxShadow: '0 2px 8px rgba(0,0,0,0.1)' },
    card: { scale: 0.98, boxShadow: '0 4px 12px rgba(0,0,0,0.1)' },
    'icon-button': { scale: 0.85, rotate: 5 }
  };

  return (
    <motion.div
      className={className}
      whileTap={tapVariants[type]}
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.2 }}
    >
      {children}
    </motion.div>
  );
};

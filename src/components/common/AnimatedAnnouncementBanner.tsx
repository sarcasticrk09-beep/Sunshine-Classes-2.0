import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

interface AnimatedAnnouncementBannerProps {
  isVisible: boolean;
  id?: string;
  role?: 'status' | 'alert' | 'region';
  className?: string;
  wrapperClassName?: string;
  style?: React.CSSProperties;
  animateOnMount?: boolean;
  children: React.ReactNode;
}

const EASE_OUT_SETTLE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const AnimatedAnnouncementBanner: React.FC<AnimatedAnnouncementBannerProps> = ({
  isVisible,
  id,
  role = 'status',
  className = '',
  wrapperClassName = '',
  style,
  animateOnMount = true,
  children,
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence initial={animateOnMount}>
      {isVisible && (
        <motion.div
          key={id || 'animated-announcement-banner'}
          initial={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, height: 0 }
          }
          animate={
            prefersReducedMotion
              ? { opacity: 1 }
              : { opacity: 1, height: 'auto' }
          }
          exit={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, height: 0 }
          }
          transition={{
            duration: prefersReducedMotion ? 0.14 : 0.28,
            ease: EASE_OUT_SETTLE,
          }}
          className={`w-full overflow-hidden ${wrapperClassName}`.trim()}
        >
          <motion.div
            id={id}
            role={role}
            aria-live={role === 'alert' ? 'assertive' : 'polite'}
            style={style}
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: -12 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, y: 0 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: -12 }
            }
            transition={{
              duration: prefersReducedMotion ? 0.14 : 0.24,
              ease: EASE_OUT_SETTLE,
            }}
            className={className}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

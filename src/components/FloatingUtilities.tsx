import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUp, Sparkles } from 'lucide-react';
import { AnimatePresence, motion, useScroll, useSpring, useReducedMotion } from 'motion/react';

export default function FloatingUtilities() {
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  const [showBackToTop, setShowBackToTop] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 560);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const hideFloatingAi =
    location.pathname.startsWith('/krishi-ai') ||
    location.pathname.startsWith('/farmer') ||
    location.pathname.startsWith('/admin');

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: shouldReduceMotion ? 'auto' : 'smooth',
    });
  };

  return (
    <>
      {/* Top Scroll Progress Indicator */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 z-50 h-[2px] pointer-events-none bg-transparent"
      >
        <motion.div
          style={{ scaleX: shouldReduceMotion ? scrollYProgress : smoothProgress }}
          className="h-full origin-left bg-gradient-to-r from-[#42D392] via-[#8CE6B4] to-[#D7B878]"
        />
      </div>

      {/* Bottom-Right Floating Controls (Compact, Non-Obtrusive) */}
      <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-2.5 pointer-events-none">
        <AnimatePresence>
          {showBackToTop && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 12, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.9 }}
              transition={{ duration: 0.2 }}
              onClick={scrollToTop}
              aria-label="Back to top"
              className="pointer-events-auto inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#102B20]/95 text-[#F4F8F5] border border-[#8CE6B4]/25 shadow-lg hover:border-[#42D392] hover:text-[#42D392] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#42D392]"
            >
              <ArrowUp className="w-4 h-4" />
            </motion.button>
          )}
        </AnimatePresence>

        {!hideFloatingAi && (
          <Link
            to="/krishi-ai"
            aria-label="Open KRISHI AI Assistant"
            className="pointer-events-auto group inline-flex items-center gap-2.5 pl-3.5 pr-4 py-2.5 rounded-full bg-[#102B20]/95 text-[#F4F8F5] border border-[#42D392]/40 shadow-[0_14px_34px_-12px_rgba(2,12,8,0.85)] hover:bg-[#143528] hover:border-[#42D392] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#42D392]"
          >
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#42D392] text-[#071A13] transition-transform duration-300 group-hover:scale-105">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
            <span className="text-xs font-display font-semibold tracking-wide text-[#F4F8F5] hidden sm:inline">
              Ask KRISHI AI
            </span>
          </Link>
        )}
      </div>
    </>
  );
}

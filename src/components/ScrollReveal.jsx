import React, { useEffect, useRef, useState } from 'react';

/**
 * Reusable scroll-triggered reveal wrapper powered by IntersectionObserver.
 * Variants match the CSS classes in src/index.css:
 * 'pop' | 'up' | 'left' | 'right' | 'slam' | 'tilt'
 */
export default function ScrollReveal({
  children,
  variant = 'up',
  delay = 0,
  threshold = 0.12,
  rootMargin = '0px 0px -40px 0px',
  className = '',
  as: Tag = 'div',
}) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Fallback for environments without IntersectionObserver or reduced motion
    if (
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold, rootMargin }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold, rootMargin]);

  return (
    <Tag
      ref={ref}
      className={`scroll-reveal reveal-${variant} ${visible ? 'is-visible' : ''} ${className}`}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </Tag>
  );
}

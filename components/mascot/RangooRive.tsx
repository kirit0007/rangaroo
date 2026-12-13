'use client';

import React, {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';

function subscribeReducedMotion(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener?.('change', callback);
  return () => mq.removeEventListener?.('change', callback);
}

function getReducedMotionSnapshot() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function getReducedMotionServerSnapshot() {
  return false;
}

export type RangooSize = 'xs' | 'sm' | 'md' | 'lg' | 'hero';
export type RangooTriggerEvent = 'tap' | 'add' | 'celebrate' | 'error' | null;

export interface RangooRiveProps {
  size?: RangooSize;
  message?: string;
  trackCursor?: boolean;
  isCartEmpty?: boolean;
  hasFreeShipping?: boolean;
  triggerEvent?: RangooTriggerEvent;
  triggerKey?: number;
  interactive?: boolean;
  onTap?: () => void;
  bubblePosition?: 'top' | 'left' | 'right';
  className?: string;
  ariaLabel?: string;
}

const SIZE_CLASSES: Record<RangooSize, string> = {
  xs: 'w-14 h-14',
  sm: 'w-20 h-20',
  md: 'w-28 h-28 sm:w-32 sm:h-32',
  lg: 'w-40 h-40 sm:w-48 sm:h-48',
  hero: 'w-[300px] h-[300px] sm:w-[390px] sm:h-[390px] lg:w-[440px] lg:h-[440px]',
};

const IMAGE_SIZES: Record<RangooSize, string> = {
  xs: '56px',
  sm: '80px',
  md: '128px',
  lg: '192px',
  hero: '(max-width: 640px) 300px, (max-width: 1024px) 390px, 440px',
};

const PARTS = {
  tail: '/mascot/parts/tail_rainbow.webp',
  torso: '/mascot/parts/torso_overalls.webp',
  armBrush: '/mascot/parts/arm_right_brush.webp',
  armPalette: '/mascot/parts/arm_left_palette.webp',
  earLeft: '/mascot/parts/ear_left.webp',
  earRight: '/mascot/parts/ear_right.webp',
  head: '/mascot/parts/head_base.webp',
} as const;

// Measured pure-white eye socket geometry on the 600x600 puppet stage
const LEFT_EYE = { cx: 261.5, cy: 258.0, rx: 16.9, ry: 19.1 };
const RIGHT_EYE = { cx: 340.7, cy: 258.0, rx: 16.9, ry: 19.1 };

const SPARKLES = [
  { cx: 112, cy: 138, r: 9, color: '#4CAF50', star: true },
  { cx: 488, cy: 132, r: 10, color: '#EC407A', star: true },
  { cx: 76, cy: 215, r: 7, color: '#FF5722', star: false },
  { cx: 522, cy: 208, r: 8, color: '#00BCD4', star: false },
  { cx: 92, cy: 295, r: 7, color: '#FFD54F', star: false },
  { cx: 516, cy: 292, r: 8, color: '#8E24AA', star: false },
  { cx: 170, cy: 86, r: 7, color: '#2196F3', star: false },
  { cx: 432, cy: 84, r: 10, color: '#FFA000', star: true },
];

type ActiveAction = 'tap' | 'add' | 'celebrate' | 'error' | null;

const ACTION_DURATION_MS: Record<Exclude<ActiveAction, null>, number> = {
  tap: 950,
  add: 850,
  celebrate: 1350,
  error: 900,
};

function starPath(cx: number, cy: number, outer: number) {
  const inner = outer * 0.4;
  let d = '';
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const rad = i % 2 === 0 ? outer : inner;
    const x = cx + Math.cos(angle) * rad;
    const y = cy + Math.sin(angle) * rad;
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
  }
  return `${d}Z`;
}

export default function RangooRive({
  size = 'md',
  message,
  trackCursor = false,
  isCartEmpty = false,
  hasFreeShipping = false,
  triggerEvent = null,
  triggerKey = 0,
  interactive = true,
  onTap,
  bubblePosition = 'top',
  className = '',
  ariaLabel = 'Rangoo the Kangaroo Artist Mascot',
}: RangooRiveProps) {
  const uid = useId().replace(/:/g, '');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const headLookRef = useRef<HTMLDivElement | null>(null);
  const leftPupilRef = useRef<SVGGElement | null>(null);
  const rightPupilRef = useRef<SVGGElement | null>(null);
  const actionTimerRef = useRef<number | null>(null);
  const blinkTimerRef = useRef<number | null>(null);
  const lastTriggerTokenRef = useRef<string>('');
  const latestLookRef = useRef({ x: 0, y: 0 });

  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );

  const [hasLoadError, setHasLoadError] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [isBlinking, setIsBlinking] = useState(false);
  const [action, setAction] = useState<ActiveAction>(null);
  const [actionSeq, setActionSeq] = useState(0);

  const startAction = useCallback(
    (next: Exclude<ActiveAction, null>) => {
      if (prefersReducedMotion) return;
      if (actionTimerRef.current !== null) {
        window.clearTimeout(actionTimerRef.current);
      }
      setAction(next);
      setActionSeq((prev) => prev + 1);
      actionTimerRef.current = window.setTimeout(() => {
        setAction(null);
        actionTimerRef.current = null;
      }, ACTION_DURATION_MS[next]);
    },
    [prefersReducedMotion]
  );

  useEffect(() => {
    return () => {
      if (actionTimerRef.current !== null) {
        window.clearTimeout(actionTimerRef.current);
      }
    };
  }, []);

  // Respond to imperative triggerEvent / triggerKey changes
  useEffect(() => {
    if (!triggerEvent || prefersReducedMotion) {
      if (!triggerEvent) lastTriggerTokenRef.current = '';
      return;
    }
    const token = `${triggerEvent}:${triggerKey}`;
    if (lastTriggerTokenRef.current === token) return;
    lastTriggerTokenRef.current = token;
    const rafId = window.requestAnimationFrame(() => {
      startAction(triggerEvent);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [triggerEvent, triggerKey, prefersReducedMotion, startAction]);

  // Natural randomized blinking every 3-5s
  useEffect(() => {
    if (prefersReducedMotion) {
      return;
    }
    let innerTimer: number | null = null;
    const scheduleBlink = () => {
      const delay = 3000 + Math.random() * 2000;
      blinkTimerRef.current = window.setTimeout(() => {
        setIsBlinking(true);
        innerTimer = window.setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 160);
      }, delay);
    };
    scheduleBlink();
    return () => {
      if (blinkTimerRef.current !== null) window.clearTimeout(blinkTimerRef.current);
      if (innerTimer !== null) window.clearTimeout(innerTimer);
    };
  }, [prefersReducedMotion]);

  // Apply pupil & subtle head offset directly to DOM nodes (zero React re-renders)
  const applyLookTransform = useCallback(
    (nx: number, ny: number) => {
      const clampedX = Math.max(-1, Math.min(1, nx));
      const clampedY = Math.max(-1, Math.min(1, ny));
      const px = (clampedX * 5.6).toFixed(2);
      const py = (clampedY * 4.8).toFixed(2);
      const tx = `translate(${px}, ${py})`;
      leftPupilRef.current?.setAttribute('transform', tx);
      rightPupilRef.current?.setAttribute('transform', tx);
      if (headLookRef.current) {
        const rot = (clampedX * 3.2).toFixed(2);
        const hx = (clampedX * 3.2).toFixed(2);
        const hy = (clampedY * 2.2).toFixed(2);
        headLookRef.current.style.transform = `translate(${hx}px, ${hy}px) rotate(${rot}deg)`;
      }
    },
    []
  );

  // Smooth rAF-throttled pointermove tracking
  useEffect(() => {
    if (!trackCursor || prefersReducedMotion) {
      applyLookTransform(isCartEmpty ? 0.3 : 0, isCartEmpty ? -0.45 : 0);
      return;
    }

    let rafId: number | null = null;
    let clientX = 0;
    let clientY = 0;

    const flush = () => {
      rafId = null;
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const rangeX = Math.max(window.innerWidth * 0.42, 220);
      const rangeY = Math.max(window.innerHeight * 0.42, 220);
      const nx = (clientX - cx) / rangeX;
      const ny = (clientY - cy) / rangeY;
      latestLookRef.current = { x: nx, y: ny };
      applyLookTransform(nx, ny);
    };

    const onPointerMove = (e: PointerEvent) => {
      clientX = e.clientX;
      clientY = e.clientY;
      if (rafId === null) rafId = window.requestAnimationFrame(flush);
    };

    const onPointerLeave = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      applyLookTransform(isCartEmpty ? 0.3 : 0, isCartEmpty ? -0.45 : 0);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [trackCursor, prefersReducedMotion, isCartEmpty, applyLookTransform]);

  // Glance up-right when cart is empty (when not tracking cursor or reduced motion)
  useEffect(() => {
    if (!trackCursor && !prefersReducedMotion) {
      applyLookTransform(isCartEmpty ? 0.32 : 0, isCartEmpty ? -0.48 : 0);
    }
  }, [isCartEmpty, trackCursor, prefersReducedMotion, applyLookTransform]);

  const handleActivate = useCallback(() => {
    if (!interactive) return;
    startAction('tap');
    onTap?.();
  }, [interactive, onTap, startAction]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!interactive) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleActivate();
      }
    },
    [interactive, handleActivate]
  );

  const handlePartError = useCallback(() => {
    setHasLoadError(true);
  }, []);

  const isExcited = hasFreeShipping || action === 'celebrate';
  const showSparkles =
    !prefersReducedMotion && (action === 'tap' || action === 'add' || action === 'celebrate');
  const isWinkingLeft = !prefersReducedMotion && action === 'tap';
  const isWideEyes = !prefersReducedMotion && action === 'error';
  const blinkScaleY = !prefersReducedMotion && isBlinking && !isWinkingLeft ? 1 : 0;

  const bubblePositionClasses =
    bubblePosition === 'left'
      ? 'right-full mr-3 top-1/2 -translate-y-1/2 max-w-[210px]'
      : bubblePosition === 'right'
        ? 'left-full ml-3 top-1/2 -translate-y-1/2 max-w-[210px]'
        : size === 'hero'
          ? 'top-0 sm:top-1 left-1/2 -translate-x-1/2 max-w-[260px] w-max'
          : 'bottom-full mb-2.5 left-1/2 -translate-x-1/2 w-max max-w-[240px] sm:max-w-[280px]';

  const fallbackImage = (
    <div className="relative w-full h-full flex items-center justify-center">
      <Image
        src="/rangoo.png"
        alt={ariaLabel}
        fill
        sizes={IMAGE_SIZES[size]}
        priority={size === 'hero'}
        className={`object-contain pointer-events-none select-none transition-transform duration-300 ${
          interactive && isHovering && !prefersReducedMotion ? 'scale-105 -translate-y-1' : ''
        }`}
      />
    </div>
  );

  const partLoading = size === 'hero' ? 'eager' : 'lazy';
  const partFetchPriority = size === 'hero' ? 'auto' : 'low';

  // Jump / squash-and-stretch keyframes for jump_rig
  const rigAnimate = prefersReducedMotion
    ? undefined
    : action === 'celebrate'
      ? {
          y: [0, 6, -42, 4, -18, 0],
          scaleX: [1, 1.1, 0.94, 1.07, 0.97, 1],
          scaleY: [1, 0.9, 1.07, 0.93, 1.03, 1],
        }
      : action === 'tap'
        ? {
            y: [0, 5, -34, 4, 0],
            scaleX: [1, 1.08, 0.94, 1.05, 1],
            scaleY: [1, 0.92, 1.07, 0.95, 1],
          }
        : action === 'add'
          ? {
              y: [0, 4, -22, 2, 0],
              scaleX: [1, 1.06, 0.95, 1.03, 1],
              scaleY: [1, 0.94, 1.06, 0.97, 1],
            }
          : action === 'error'
            ? { y: [0, -10, 0], scaleY: [1, 1.04, 1] }
            : { y: 0, scaleX: 1, scaleY: 1 };

  const rigTransition =
    action === 'celebrate'
      ? { duration: 1.15, ease: 'easeInOut' as const }
      : action === 'tap'
        ? { duration: 0.78, ease: 'easeInOut' as const }
        : action === 'add'
          ? { duration: 0.68, ease: 'easeInOut' as const }
          : action === 'error'
            ? { duration: 0.35, ease: 'easeOut' as const }
            : { duration: 0.25 };

  const shadowAnimate = prefersReducedMotion
    ? undefined
    : action === 'celebrate'
      ? { scaleX: [1, 1.08, 0.66, 1.04, 0.85, 1], opacity: [1, 1, 0.45, 0.95, 0.75, 1] }
      : action === 'tap'
        ? { scaleX: [1, 1.06, 0.74, 1.03, 1], opacity: [1, 1, 0.55, 0.95, 1] }
        : action === 'add'
          ? { scaleX: [1, 1.04, 0.82, 1], opacity: [1, 1, 0.7, 1] }
          : { scaleX: 1, opacity: 1 };

  // Paintbrush arm wave / flourish
  const brushAnimate = prefersReducedMotion
    ? undefined
    : action === 'celebrate'
      ? { rotate: [0, -24, 14, -22, 10, 0] }
      : action === 'tap'
        ? { rotate: [0, -22, 16, -6, 0] }
        : action === 'add'
          ? { rotate: [0, 18, -10, 0] }
          : isHovering && interactive
            ? { rotate: [-14, 12, -14] }
            : { rotate: [-1.5, 2, -1.5] };

  const brushTransition =
    action === 'celebrate'
      ? { duration: 1.05, ease: 'easeInOut' as const }
      : action === 'tap'
        ? { duration: 0.72, ease: 'easeInOut' as const }
        : action === 'add'
          ? { duration: 0.6, ease: 'easeInOut' as const }
          : isHovering && interactive
            ? { duration: 0.75, repeat: Infinity, ease: 'easeInOut' as const }
            : { duration: 2.6, repeat: Infinity, ease: 'easeInOut' as const };

  // Ear angles for perk/droop/twitch
  const earLeftBase =
    isHovering && interactive
      ? 5
      : isCartEmpty || action === 'error'
        ? -10
        : hasFreeShipping
          ? 6
          : 0;
  const earRightBase =
    isHovering && interactive
      ? -5
      : isCartEmpty || action === 'error'
        ? 10
        : hasFreeShipping
          ? -6
          : 0;

  return (
    <div
      ref={containerRef}
      role={interactive ? 'button' : 'img'}
      tabIndex={interactive ? 0 : undefined}
      aria-label={ariaLabel}
      onClick={interactive ? handleActivate : undefined}
      onKeyDown={interactive ? handleKeyDown : undefined}
      onPointerEnter={interactive ? () => setIsHovering(true) : undefined}
      onPointerLeave={interactive ? () => setIsHovering(false) : undefined}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${
        SIZE_CLASSES[size]
      } ${
        interactive
          ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5722] focus-visible:ring-offset-2 rounded-3xl'
          : ''
      } ${className}`}
    >
      {message && (
        <div
          aria-live="polite"
          className={`pointer-events-none absolute z-20 px-3.5 py-2 rounded-2xl bg-white/95 backdrop-blur-xs border-2 border-[#EFE8DE] shadow-md text-xs font-bold text-gray-900 leading-snug text-center transition-all duration-200 ${bubblePositionClasses}`}
        >
          <span>{message}</span>
          {bubblePosition === 'top' && (
            <span
              aria-hidden="true"
              className="absolute left-1/2 -bottom-2 -translate-x-1/2 w-3.5 h-3.5 rotate-45 bg-white border-r-2 border-b-2 border-[#EFE8DE]"
            />
          )}
        </div>
      )}

      {hasLoadError ? (
        fallbackImage
      ) : (
        <div className="relative w-full h-full aspect-square overflow-visible pointer-events-none">
          {/* Paint Sparkles Burst Overlay */}
          {showSparkles && (
            <motion.svg
              key={`sparkles-${actionSeq}`}
              viewBox="0 0 600 600"
              className="absolute inset-0 w-full h-full z-20 pointer-events-none overflow-visible"
              initial={{ opacity: 0, scale: 0.65, rotate: 0 }}
              animate={{ opacity: [0, 1, 1, 0], scale: [0.65, 1.08, 1.15, 1.02], rotate: [0, 12, 22] }}
              transition={{ duration: action === 'celebrate' ? 1.2 : 0.85, ease: 'easeOut' }}
              aria-hidden="true"
            >
              {SPARKLES.map((sp, i) =>
                sp.star ? (
                  <path key={i} d={starPath(sp.cx, sp.cy, sp.r)} fill={sp.color} />
                ) : (
                  <circle key={i} cx={sp.cx} cy={sp.cy} r={sp.r} fill={sp.color} />
                )
              )}
            </motion.svg>
          )}

          {/* Ground Shadow */}
          <motion.div
            aria-hidden="true"
            animate={shadowAnimate}
            transition={rigTransition}
            style={{
              left: '30.33%',
              top: '88.8%',
              width: '39.33%',
              height: '5%',
              background: 'radial-gradient(ellipse at center, rgba(74,37,17,0.22) 0%, rgba(74,37,17,0.06) 65%, transparent 100%)',
            }}
            className="absolute rounded-full z-0"
          />

          {/* Jump / Squash-Stretch Root pivoted at ground feet center */}
          <motion.div
            key={action ? `rig-${action}-${actionSeq}` : 'rig-idle'}
            animate={rigAnimate}
            transition={rigTransition}
            style={{ transformOrigin: '50% 90.33%' }}
            className="absolute inset-0 w-full h-full z-10"
          >
            {/* LAYER 1 (Back): Fluffy Rainbow Tail */}
            <motion.img
              src={PARTS.tail}
              alt=""
              loading={partLoading}
              decoding="async"
              fetchPriority={partFetchPriority}
              draggable={false}
              onError={handlePartError}
              animate={
                prefersReducedMotion
                  ? undefined
                  : { rotate: isExcited ? [-8, 11, -8] : [-3.5, 5, -3.5] }
              }
              transition={
                prefersReducedMotion
                  ? undefined
                  : {
                      duration: isExcited ? 0.72 : 2.1,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }
              }
              style={{
                left: '53.24%',
                top: '48.03%',
                width: '31.60%',
                height: '38.00%',
                transformOrigin: '14% 78%',
              }}
              className="absolute max-w-none"
            />

            {/* LAYER 3 (Behind torso straps for seamless shoulder join): Right Arm holding Rainbow Paintbrush */}
            <motion.img
              src={PARTS.armBrush}
              alt=""
              loading={partLoading}
              decoding="async"
              fetchPriority={partFetchPriority}
              draggable={false}
              onError={handlePartError}
              animate={brushAnimate}
              transition={brushTransition}
              style={{
                left: '13.05%',
                top: '44.17%',
                width: '32.52%',
                height: '36.00%',
                transformOrigin: '88% 56%',
              }}
              className="absolute max-w-none"
            />

            {/* LAYER 3 (Behind torso straps): Left Arm holding Wooden Paint Palette */}
            <motion.img
              src={PARTS.armPalette}
              alt=""
              loading={partLoading}
              decoding="async"
              fetchPriority={partFetchPriority}
              draggable={false}
              onError={handlePartError}
              animate={
                prefersReducedMotion
                  ? undefined
                  : { rotate: [-1.5, 3, -1.5], y: ['0%', '1.2%', '0%'] }
              }
              transition={
                prefersReducedMotion
                  ? undefined
                  : { duration: 3.1, repeat: Infinity, ease: 'easeInOut' }
              }
              style={{
                left: '53.81%',
                top: '56.84%',
                width: '32.30%',
                height: '22.04%',
                transformOrigin: '14% 34%',
              }}
              className="absolute max-w-none"
            />

            {/* LAYER 2: Torso, Denim Overalls & Feet (subtle vertical chest breathing, feet planted) */}
            <motion.img
              src={PARTS.torso}
              alt=""
              loading={partLoading}
              decoding="async"
              fetchPriority={partFetchPriority}
              draggable={false}
              onError={handlePartError}
              animate={
                prefersReducedMotion
                  ? undefined
                  : { scaleY: [1, 1.022, 1], scaleX: [1, 0.992, 1] }
              }
              transition={
                prefersReducedMotion
                  ? undefined
                  : { duration: 3.0, repeat: Infinity, ease: 'easeInOut' }
              }
              style={{
                left: '32.32%',
                top: '51.62%',
                width: '35.36%',
                height: '39.00%',
                transformOrigin: '50% 95%',
              }}
              className="absolute max-w-none"
            />

            {/* LAYER 5: Head Rig (neck pivot) */}
            <motion.div
              animate={
                prefersReducedMotion
                  ? undefined
                  : action === 'error'
                    ? { rotate: [0, -7.5, 7.5, -5, 3, 0], y: '0%' }
                    : isCartEmpty
                      ? { rotate: [-6, -8, -6], y: ['0%', '-0.5%', '0%'] }
                      : isHovering && interactive
                        ? { rotate: [-2.2, 2.2, -2.2], y: ['0%', '-0.6%', '0%'] }
                        : { rotate: 0, y: ['0%', '-0.6%', '0%'] }
              }
              transition={
                action === 'error'
                  ? { duration: 0.72, ease: 'easeInOut' }
                  : isHovering && interactive
                    ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut' }
                    : { duration: 3.0, repeat: Infinity, ease: 'easeInOut' }
              }
              style={{ transformOrigin: '50% 57.33%' }}
              className="absolute inset-0 w-full h-full"
            >
              {/* Pointer-tracking head micro-tilt layer */}
              <div
                ref={headLookRef}
                style={{
                  transformOrigin: '50% 57.33%',
                  transition: trackCursor ? 'transform 60ms linear' : 'transform 220ms ease-out',
                }}
                className="absolute inset-0 w-full h-full"
              >
                {/* LAYER 4 (Behind head): Left Ear */}
                <motion.img
                  src={PARTS.earLeft}
                  alt=""
                  loading={partLoading}
                  decoding="async"
                  fetchPriority={partFetchPriority}
                  draggable={false}
                  onError={handlePartError}
                  animate={
                    prefersReducedMotion
                      ? undefined
                      : { rotate: [earLeftBase, earLeftBase, earLeftBase - 5.5, earLeftBase] }
                  }
                  transition={
                    prefersReducedMotion
                      ? undefined
                      : {
                          duration: 4.4,
                          repeat: Infinity,
                          times: [0, 0.72, 0.8, 0.9],
                          ease: 'easeInOut',
                        }
                  }
                  style={{
                    left: '29.02%',
                    top: '16.81%',
                    width: '17.93%',
                    height: '22.58%',
                    transformOrigin: '78% 85%',
                  }}
                  className="absolute max-w-none"
                />

                {/* LAYER 4 (Behind head): Right Ear */}
                <motion.img
                  src={PARTS.earRight}
                  alt=""
                  loading={partLoading}
                  decoding="async"
                  fetchPriority={partFetchPriority}
                  draggable={false}
                  onError={handlePartError}
                  animate={
                    prefersReducedMotion
                      ? undefined
                      : { rotate: [earRightBase, earRightBase, earRightBase + 5.5, earRightBase] }
                  }
                  transition={
                    prefersReducedMotion
                      ? undefined
                      : {
                          duration: 4.9,
                          repeat: Infinity,
                          delay: 1.4,
                          times: [0, 0.7, 0.78, 0.88],
                          ease: 'easeInOut',
                        }
                  }
                  style={{
                    left: '53.06%',
                    top: '16.81%',
                    width: '17.93%',
                    height: '22.58%',
                    transformOrigin: '22% 85%',
                  }}
                  className="absolute max-w-none"
                />

                {/* Head Base WebP (cleaned version with pure-white eye sockets) */}
                <img
                  src={PARTS.head}
                  alt=""
                  loading={partLoading}
                  decoding="async"
                  fetchPriority={partFetchPriority}
                  draggable={false}
                  onError={handlePartError}
                  style={{
                    left: '34.00%',
                    top: '24.03%',
                    width: '32.01%',
                    height: '37.00%',
                    transformOrigin: '50% 90%',
                  }}
                  className="absolute max-w-none"
                />

                {/* Aligned SVG Live Eye Overlay (cursor-tracking pupils, blink, cheeky wink, startled error) */}
                <svg
                  viewBox="0 0 600 600"
                  className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
                  aria-hidden="true"
                >
                  <defs>
                    <clipPath id={`${uid}-clip-l`}>
                      <ellipse cx={LEFT_EYE.cx} cy={LEFT_EYE.cy} rx={LEFT_EYE.rx} ry={LEFT_EYE.ry} />
                    </clipPath>
                    <clipPath id={`${uid}-clip-r`}>
                      <ellipse cx={RIGHT_EYE.cx} cy={RIGHT_EYE.cy} rx={RIGHT_EYE.rx} ry={RIGHT_EYE.ry} />
                    </clipPath>
                    <linearGradient id={`${uid}-iris`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3B1D0A" />
                      <stop offset="100%" stopColor="#7D4118" />
                    </linearGradient>
                    <linearGradient id={`${uid}-lid`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FFAA3C" />
                      <stop offset="100%" stopColor="#FE9D30" />
                    </linearGradient>
                  </defs>

                  {/* Left Eye Pupil (clipped to pure-white socket) */}
                  <g clipPath={`url(#${uid}-clip-l)`}>
                    <g ref={leftPupilRef}>
                      <motion.g
                        animate={{ scale: isWideEyes ? 0.72 : 1 }}
                        transition={{ duration: 0.14 }}
                        style={{ transformOrigin: `${LEFT_EYE.cx}px ${LEFT_EYE.cy}px` }}
                      >
                        <ellipse
                          cx={LEFT_EYE.cx}
                          cy={LEFT_EYE.cy}
                          rx={11.8}
                          ry={13.5}
                          fill={`url(#${uid}-iris)`}
                        />
                        <ellipse
                          cx={LEFT_EYE.cx}
                          cy={LEFT_EYE.cy}
                          rx={8.2}
                          ry={9.7}
                          fill="#1E0E07"
                        />
                        <circle cx={LEFT_EYE.cx - 4.2} cy={LEFT_EYE.cy - 4.8} r={3.7} fill="#FFFFFF" />
                        <circle cx={LEFT_EYE.cx + 3.5} cy={LEFT_EYE.cy + 4.6} r={1.8} fill="#FFFFFF" />
                      </motion.g>
                    </g>
                  </g>

                  {/* Right Eye Pupil (clipped to pure-white socket) */}
                  <g clipPath={`url(#${uid}-clip-r)`}>
                    <g ref={rightPupilRef}>
                      <motion.g
                        animate={{ scale: isWideEyes ? 0.72 : 1 }}
                        transition={{ duration: 0.14 }}
                        style={{ transformOrigin: `${RIGHT_EYE.cx}px ${RIGHT_EYE.cy}px` }}
                      >
                        <ellipse
                          cx={RIGHT_EYE.cx}
                          cy={RIGHT_EYE.cy}
                          rx={11.8}
                          ry={13.5}
                          fill={`url(#${uid}-iris)`}
                        />
                        <ellipse
                          cx={RIGHT_EYE.cx}
                          cy={RIGHT_EYE.cy}
                          rx={8.2}
                          ry={9.7}
                          fill="#1E0E07"
                        />
                        <circle cx={RIGHT_EYE.cx - 4.2} cy={RIGHT_EYE.cy - 4.8} r={3.7} fill="#FFFFFF" />
                        <circle cx={RIGHT_EYE.cx + 3.5} cy={RIGHT_EYE.cy + 4.6} r={1.8} fill="#FFFFFF" />
                      </motion.g>
                    </g>
                  </g>

                  {/* Natural Blinking Eyelids (full socket coverage in matched warm orange fur) */}
                  <motion.g
                    initial={false}
                    animate={{ opacity: blinkScaleY > 0 ? 1 : 0, scaleY: blinkScaleY > 0 ? 1 : 0.1 }}
                    transition={{ duration: 0.08 }}
                    style={{ transformOrigin: `${LEFT_EYE.cx}px ${LEFT_EYE.cy}px` }}
                  >
                    <ellipse
                      cx={LEFT_EYE.cx}
                      cy={LEFT_EYE.cy}
                      rx={21}
                      ry={23}
                      fill={`url(#${uid}-lid)`}
                    />
                    <path
                      d={`M${LEFT_EYE.cx - 14.5},${LEFT_EYE.cy + 3} Q${LEFT_EYE.cx},${LEFT_EYE.cy + 10.5} ${LEFT_EYE.cx + 14.5},${LEFT_EYE.cy + 3}`}
                      fill="none"
                      stroke="#4A2511"
                      strokeWidth={3.8}
                      strokeLinecap="round"
                    />
                  </motion.g>
                  <motion.g
                    initial={false}
                    animate={{ opacity: blinkScaleY > 0 ? 1 : 0, scaleY: blinkScaleY > 0 ? 1 : 0.1 }}
                    transition={{ duration: 0.08 }}
                    style={{ transformOrigin: `${RIGHT_EYE.cx}px ${RIGHT_EYE.cy}px` }}
                  >
                    <ellipse
                      cx={RIGHT_EYE.cx}
                      cy={RIGHT_EYE.cy}
                      rx={21}
                      ry={23}
                      fill={`url(#${uid}-lid)`}
                    />
                    <path
                      d={`M${RIGHT_EYE.cx - 14.5},${RIGHT_EYE.cy + 3} Q${RIGHT_EYE.cx},${RIGHT_EYE.cy + 10.5} ${RIGHT_EYE.cx + 14.5},${RIGHT_EYE.cy + 3}`}
                      fill="none"
                      stroke="#4A2511"
                      strokeWidth={3.8}
                      strokeLinecap="round"
                    />
                  </motion.g>

                  {/* Playful Cheeky Wink (left eye on tap) */}
                  <motion.g
                    initial={false}
                    animate={{ opacity: isWinkingLeft ? 1 : 0 }}
                    transition={{ duration: 0.1 }}
                  >
                    <ellipse
                      cx={LEFT_EYE.cx}
                      cy={LEFT_EYE.cy}
                      rx={21}
                      ry={23}
                      fill={`url(#${uid}-lid)`}
                    />
                    <path
                      d={`M${LEFT_EYE.cx - 13.5},${LEFT_EYE.cy + 5} Q${LEFT_EYE.cx},${LEFT_EYE.cy - 6.5} ${LEFT_EYE.cx + 13.5},${LEFT_EYE.cy + 5}`}
                      fill="none"
                      stroke="#4A2511"
                      strokeWidth={4.2}
                      strokeLinecap="round"
                    />
                  </motion.g>

                  {/* Subtle Surprised "O" Mouth Overlay (only shown on onError) */}
                  <motion.g
                    initial={false}
                    animate={{ opacity: isWideEyes ? 1 : 0 }}
                    transition={{ duration: 0.1 }}
                  >
                    <ellipse cx={300} cy={310} rx={23} ry={16} fill="#FFE8C2" />
                    <ellipse
                      cx={300}
                      cy={311}
                      rx={8}
                      ry={9.5}
                      fill="#4A1A1A"
                      stroke="#4A2511"
                      strokeWidth={2.8}
                    />
                  </motion.g>
                </svg>
              </div>
            </motion.div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

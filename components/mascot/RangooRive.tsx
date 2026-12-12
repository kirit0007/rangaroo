'use client';

import React, {
  Component,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import Image from 'next/image';
import {
  Alignment,
  Fit,
  Layout,
  RuntimeLoader,
  StateMachineInput,
  useRive,
} from '@rive-app/react-canvas';

const RIVE_SRC = '/mascot/rangoo.riv';
const RIVE_WASM_SRC = '/mascot/rive.wasm';
const ARTBOARD_NAME = 'Rangoo';
const STATE_MACHINE_NAME = 'RangooStateMachine';

let wasmConfigured = false;
function ensureLocalWasmConfigured() {
  if (typeof window === 'undefined' || wasmConfigured) return;
  RuntimeLoader.setWasmUrl(RIVE_WASM_SRC);
  RuntimeLoader.setWasmFallbackUrl(null);
  wasmConfigured = true;
}

function subscribeReducedMotion(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener?.('change', callback);
  return () => mq.removeEventListener?.('change', callback);
}

function getReducedMotionSnapshot() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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

interface FallbackBoundaryProps {
  onError: () => void;
  fallback: React.ReactNode;
  children: React.ReactNode;
}

interface FallbackBoundaryState {
  hasError: boolean;
}

class RiveCanvasErrorBoundary extends Component<FallbackBoundaryProps, FallbackBoundaryState> {
  state: FallbackBoundaryState = { hasError: false };

  static getDerivedStateFromError(): FallbackBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

interface InnerCanvasProps {
  trackCursor: boolean;
  isCartEmpty: boolean;
  hasFreeShipping: boolean;
  triggerEvent: RangooTriggerEvent;
  triggerKey: number;
  interactive: boolean;
  prefersReducedMotion: boolean;
  isHovering: boolean;
  tapSequence: number;
  containerRef: React.RefObject<HTMLDivElement | null>;
  onLoadError: () => void;
}

function RangooRiveCanvas({
  trackCursor,
  isCartEmpty,
  hasFreeShipping,
  triggerEvent,
  triggerKey,
  interactive,
  prefersReducedMotion,
  isHovering,
  tapSequence,
  containerRef,
  onLoadError,
}: InnerCanvasProps) {
  ensureLocalWasmConfigured();

  const layout = useMemo(
    () =>
      new Layout({
        fit: Fit.Contain,
        alignment: Alignment.Center,
      }),
    []
  );

  const inputsRef = useRef<Record<string, StateMachineInput>>({});
  const [inputsReady, setInputsReady] = useState(false);

  const { rive, RiveComponent } = useRive(
    {
      src: RIVE_SRC,
      artboard: ARTBOARD_NAME,
      stateMachines: STATE_MACHINE_NAME,
      autoplay: true,
      layout,
      shouldDisableRiveListeners: true,
      onLoadError: () => {
        onLoadError();
      },
    },
    {
      shouldResizeCanvasToContainer: true,
    }
  );

  // Cache StateMachineInput handles once the Rive instance is ready
  useEffect(() => {
    if (!rive) return;

    const list = rive.stateMachineInputs(STATE_MACHINE_NAME) || [];
    const mapped: Record<string, StateMachineInput> = {};
    for (const input of list) {
      mapped[input.name] = input;
    }
    inputsRef.current = mapped;

    if (mapped.lookX) mapped.lookX.value = 50;
    if (mapped.lookY) mapped.lookY.value = 50;
    if (mapped.isHovering) mapped.isHovering.value = false;
    if (mapped.isCartEmpty) mapped.isCartEmpty.value = false;
    if (mapped.hasFreeShipping) mapped.hasFreeShipping.value = false;

    const rafId = window.requestAnimationFrame(() => {
      setInputsReady(list.length > 0);
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      inputsRef.current = {};
    };
  }, [rive]);

  // Respect prefers-reduced-motion dynamically
  useEffect(() => {
    if (!rive) return;
    let rafId: number | null = null;
    try {
      if (prefersReducedMotion) {
        rafId = window.requestAnimationFrame(() => {
          try {
            rive.drawFrame();
            rive.pause();
          } catch {
            // Ignore pause errors if cleaned up
          }
        });
      } else {
        rive.play();
      }
    } catch {
      // Ignore playback state errors
    }
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [rive, prefersReducedMotion]);

  // Sync boolean state machine inputs
  useEffect(() => {
    const input = inputsRef.current.isHovering;
    if (input) {
      input.value = interactive ? isHovering : false;
    }
  }, [inputsReady, isHovering, interactive]);

  useEffect(() => {
    const input = inputsRef.current.isCartEmpty;
    if (input) {
      input.value = isCartEmpty;
    }
  }, [inputsReady, isCartEmpty]);

  useEffect(() => {
    const input = inputsRef.current.hasFreeShipping;
    if (input) {
      input.value = hasFreeShipping;
    }
  }, [inputsReady, hasFreeShipping]);

  // Fire tap trigger when user clicks/taps the interactive mascot
  const prevTapSeqRef = useRef(0);
  useEffect(() => {
    if (tapSequence > prevTapSeqRef.current && interactive && !prefersReducedMotion) {
      prevTapSeqRef.current = tapSequence;
      inputsRef.current.onTap?.fire();
    } else {
      prevTapSeqRef.current = tapSequence;
    }
  }, [inputsReady, tapSequence, interactive, prefersReducedMotion]);

  // Fire imperative trigger events (supports repeated triggers via triggerKey)
  const lastProcessedTriggerRef = useRef<string>('');
  useEffect(() => {
    if (!triggerEvent || prefersReducedMotion) {
      if (!triggerEvent) lastProcessedTriggerRef.current = '';
      return;
    }
    const token = `${triggerEvent}:${triggerKey}`;
    if (lastProcessedTriggerRef.current === token) return;

    const inputNameMap = {
      tap: 'onTap',
      add: 'onAddToCart',
      celebrate: 'onCelebrate',
      error: 'onError',
    } as const;

    const targetInput = inputsRef.current[inputNameMap[triggerEvent]];
    if (targetInput) {
      targetInput.fire();
      lastProcessedTriggerRef.current = token;
    }
  }, [inputsReady, triggerEvent, triggerKey, prefersReducedMotion]);

  // Throttled pointermove listener (requestAnimationFrame) for smooth 2D eye & head look tracking
  useEffect(() => {
    const resetLook = () => {
      if (inputsRef.current.lookX) inputsRef.current.lookX.value = 50;
      if (inputsRef.current.lookY) inputsRef.current.lookY.value = 50;
    };

    if (!trackCursor || prefersReducedMotion || !inputsReady) {
      resetLook();
      return;
    }

    let rafId: number | null = null;
    let latestX = 0;
    let latestY = 0;

    const updateLook = () => {
      rafId = null;
      const el = containerRef.current;
      const lookX = inputsRef.current.lookX;
      const lookY = inputsRef.current.lookY;
      if (!el || !lookX || !lookY) return;

      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const rangeX = Math.max(window.innerWidth * 0.45, 240);
      const rangeY = Math.max(window.innerHeight * 0.45, 240);

      lookX.value = Math.min(100, Math.max(0, 50 + ((latestX - centerX) / rangeX) * 50));
      lookY.value = Math.min(100, Math.max(0, 50 + ((latestY - centerY) / rangeY) * 50));
    };

    const handlePointerMove = (e: PointerEvent) => {
      latestX = e.clientX;
      latestY = e.clientY;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateLook);
      }
    };

    const handlePointerLeave = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      resetLook();
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('mouseleave', handlePointerLeave);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [inputsReady, trackCursor, prefersReducedMotion, containerRef]);

  return (
    <RiveComponent
      className="w-full h-full block pointer-events-none select-none"
      aria-hidden="true"
    />
  );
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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );
  const [hasLoadError, setHasLoadError] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [tapSequence, setTapSequence] = useState(0);

  const handleLoadError = useCallback(() => {
    setHasLoadError(true);
  }, []);

  const handleActivate = useCallback(() => {
    if (!interactive) return;
    setTapSequence((prev) => prev + 1);
    onTap?.();
  }, [interactive, onTap]);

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

  const bubblePositionClasses =
    bubblePosition === 'left'
      ? 'right-full mr-3 top-1/2 -translate-y-1/2 max-w-[210px]'
      : bubblePosition === 'right'
        ? 'left-full ml-3 top-1/2 -translate-y-1/2 max-w-[210px]'
        : size === 'hero'
          ? 'top-0 sm:top-1 left-1/2 -translate-x-1/2 max-w-[260px] w-max'
          : 'bottom-full mb-2 left-1/2 -translate-x-1/2 max-w-[240px]';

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
          {size === 'hero' && bubblePosition === 'top' && (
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
        <RiveCanvasErrorBoundary onError={handleLoadError} fallback={fallbackImage}>
          <RangooRiveCanvas
            trackCursor={trackCursor}
            isCartEmpty={isCartEmpty}
            hasFreeShipping={hasFreeShipping}
            triggerEvent={triggerEvent}
            triggerKey={triggerKey}
            interactive={interactive}
            prefersReducedMotion={prefersReducedMotion}
            isHovering={isHovering}
            tapSequence={tapSequence}
            containerRef={containerRef}
            onLoadError={handleLoadError}
          />
        </RiveCanvasErrorBoundary>
      )}
    </div>
  );
}

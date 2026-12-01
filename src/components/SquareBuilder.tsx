import {useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent} from 'react';
import {buildEightPointStarPath, getEightPointStarPerimeter} from '../utils/starGeometry';

interface SquareBuilderProps {
  onComplete: () => void;
}

type BuilderStep = 'place-first' | 'place-second' | 'rotate-second' | 'gilded-trace' | 'complete';

const SVG_WIDTH = 420;
const SVG_HEIGHT = 350;
const CENTER_X = 210;
const CENTER_Y = 160;
const FIRST_START = {x: 82, y: 274};
const SECOND_START = {x: 338, y: 274};
const SQUARE_SIDE = 96;
const HALF_SIDE = SQUARE_SIDE / 2;
const STAR_RADIUS = HALF_SIDE * Math.SQRT2;
const DIAL_RADIUS = 96;
const SNAP_DISTANCE = 34;
const TARGET_ANGLE = 45;

// Turkuaz desenli arka plan üzerinde maksimum kontrast veren fildişi-beyaz ve altın çizgiler
const LINE_PRIMARY = '#F8FAFC';
const LINE_GOLD = '#FCD34D';
const LINE_GOLD_BRIGHT = '#FEF08A';

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function normalizeSignedDeltaDeg(deg: number): number {
  let d = deg;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

function polarOnDial(angleDeg: number, radius: number): {x: number; y: number} {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: CENTER_X + radius * Math.cos(rad),
    y: CENTER_Y + radius * Math.sin(rad),
  };
}

export function SquareBuilder({onComplete}: SquareBuilderProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const stepRef = useRef<BuilderStep>('place-first');
  const isAnimatingRef = useRef(false);
  const draggingKindRef = useRef<'first' | 'second' | 'rotate' | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const dragOffsetRef = useRef<{dx: number; dy: number}>({dx: 0, dy: 0});
  const rotateStartRef = useRef<{pointerDeg: number; squareDeg: number}>({pointerDeg: 0, squareDeg: 0});
  const lastMilestoneRef = useRef<number>(0);
  const rafIdRef = useRef<number | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [step, setStep] = useState<BuilderStep>('place-first');
  const [firstPos, setFirstPos] = useState<{x: number; y: number}>(FIRST_START);
  const [secondPos, setSecondPos] = useState<{x: number; y: number}>(SECOND_START);
  const [isDragging, setIsDragging] = useState(false);
  const [angle, setAngle] = useState(0);
  const [seatPulse, setSeatPulse] = useState<0 | 1 | 2>(0);
  const [gildProgress, setGildProgress] = useState(0);

  const starPath = useMemo(
    () =>
      buildEightPointStarPath({
        cx: CENTER_X,
        cy: CENTER_Y,
        radius: STAR_RADIUS,
        rotationDeg: 0,
      }),
    []
  );

  const starPerimeter = useMemo(() => getEightPointStarPerimeter(STAR_RADIUS), []);

  const setStepSync = useCallback((next: BuilderStep) => {
    stepRef.current = next;
    setStep(next);
  }, []);

  const triggerSeatFeedback = useCallback((pulseKey: 1 | 2) => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(14);
      } catch {
        // Desteklenmiyorsa sessizce geç
      }
    }
    setSeatPulse(pulseKey);
    window.setTimeout(() => {
      setSeatPulse((curr) => (curr === pulseKey ? 0 : curr));
    }, 450);
  }, []);

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current);
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  const clientToSvgCoords = useCallback((clientX: number, clientY: number): {x: number; y: number} => {
    const svg = svgRef.current;
    if (!svg) return {x: CENTER_X, y: CENTER_Y};

    const ctm = svg.getScreenCTM();
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const transformed = pt.matrixTransform(ctm.inverse());
      return {x: transformed.x, y: transformed.y};
    }

    const rect = svg.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * SVG_WIDTH,
      y: ((clientY - rect.top) / rect.height) * SVG_HEIGHT,
    };
  }, []);

  const runGildedAnimation = useCallback(() => {
    if (stepRef.current === 'gilded-trace' || stepRef.current === 'complete') return;
    isAnimatingRef.current = true;
    setStepSync('gilded-trace');

    if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current);

    const prefersReducedMotion =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setGildProgress(1);
      setStepSync('complete');
      isAnimatingRef.current = false;
      timeoutRef.current = window.setTimeout(() => {
        onCompleteRef.current();
      }, 750);
      return;
    }

    const traceDuration = 1200;
    const start = performance.now();

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / traceDuration);
      setGildProgress(easeInOutCubic(t));

      if (t < 1) {
        rafIdRef.current = requestAnimationFrame(tick);
        return;
      }

      setGildProgress(1);
      setStepSync('complete');
      isAnimatingRef.current = false;
      timeoutRef.current = window.setTimeout(() => {
        onCompleteRef.current();
      }, 800);
    };

    rafIdRef.current = requestAnimationFrame(tick);
  }, [setStepSync]);

  const snapFirstToCenter = useCallback(
    (fromX: number, fromY: number) => {
      if (isAnimatingRef.current || stepRef.current !== 'place-first') return;
      isAnimatingRef.current = true;
      setIsDragging(false);

      if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current);
      const dist = Math.hypot(CENTER_X - fromX, CENTER_Y - fromY);
      const duration = dist < 6 ? 100 : dist > 100 ? 340 : 200;
      const start = performance.now();

      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = easeOutCubic(t);
        setFirstPos({
          x: fromX + (CENTER_X - fromX) * eased,
          y: fromY + (CENTER_Y - fromY) * eased,
        });

        if (t < 1) {
          rafIdRef.current = requestAnimationFrame(tick);
          return;
        }

        setFirstPos({x: CENTER_X, y: CENTER_Y});
        isAnimatingRef.current = false;
        triggerSeatFeedback(1);
        setStepSync('place-second');
      };

      rafIdRef.current = requestAnimationFrame(tick);
    },
    [setStepSync, triggerSeatFeedback]
  );

  const snapSecondToCenter = useCallback(
    (fromX: number, fromY: number) => {
      if (isAnimatingRef.current || stepRef.current !== 'place-second') return;
      isAnimatingRef.current = true;
      setIsDragging(false);

      if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current);
      const dist = Math.hypot(CENTER_X - fromX, CENTER_Y - fromY);
      const duration = dist < 6 ? 100 : dist > 100 ? 340 : 200;
      const start = performance.now();

      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = easeOutCubic(t);
        setSecondPos({
          x: fromX + (CENTER_X - fromX) * eased,
          y: fromY + (CENTER_Y - fromY) * eased,
        });

        if (t < 1) {
          rafIdRef.current = requestAnimationFrame(tick);
          return;
        }

        setSecondPos({x: CENTER_X, y: CENTER_Y});
        isAnimatingRef.current = false;
        triggerSeatFeedback(2);
        setStepSync('rotate-second');
      };

      rafIdRef.current = requestAnimationFrame(tick);
    },
    [setStepSync, triggerSeatFeedback]
  );

  const snapRotationToTarget = useCallback(
    (fromAngle: number) => {
      if (isAnimatingRef.current || stepRef.current !== 'rotate-second') return;
      isAnimatingRef.current = true;
      setIsDragging(false);

      if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current);
      const diff = Math.abs(TARGET_ANGLE - fromAngle);
      const duration = diff < 6 ? 120 : 420;
      const start = performance.now();

      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = easeOutCubic(t);
        setAngle(fromAngle + (TARGET_ANGLE - fromAngle) * eased);

        if (t < 1) {
          rafIdRef.current = requestAnimationFrame(tick);
          return;
        }

        setAngle(TARGET_ANGLE);
        isAnimatingRef.current = false;
        triggerSeatFeedback(2);
        timeoutRef.current = window.setTimeout(() => {
          runGildedAnimation();
        }, 260);
      };

      rafIdRef.current = requestAnimationFrame(tick);
    },
    [runGildedAnimation, triggerSeatFeedback]
  );

  const handleFirstPointerDown = (e: ReactPointerEvent<SVGGElement>) => {
    if (isAnimatingRef.current || stepRef.current !== 'place-first') return;
    e.preventDefault();
    e.stopPropagation();

    activePointerIdRef.current = e.pointerId;
    draggingKindRef.current = 'first';
    setIsDragging(true);
    svgRef.current?.setPointerCapture(e.pointerId);

    const pt = clientToSvgCoords(e.clientX, e.clientY);
    dragOffsetRef.current = {dx: firstPos.x - pt.x, dy: firstPos.y - pt.y};
  };

  const handleSecondPointerDown = (e: ReactPointerEvent<SVGGElement>) => {
    if (isAnimatingRef.current) return;

    if (stepRef.current === 'place-second') {
      e.preventDefault();
      e.stopPropagation();
      activePointerIdRef.current = e.pointerId;
      draggingKindRef.current = 'second';
      setIsDragging(true);
      svgRef.current?.setPointerCapture(e.pointerId);

      const pt = clientToSvgCoords(e.clientX, e.clientY);
      dragOffsetRef.current = {dx: secondPos.x - pt.x, dy: secondPos.y - pt.y};
      return;
    }

    if (stepRef.current === 'rotate-second') {
      e.preventDefault();
      e.stopPropagation();
      activePointerIdRef.current = e.pointerId;
      draggingKindRef.current = 'rotate';
      setIsDragging(true);
      svgRef.current?.setPointerCapture(e.pointerId);

      const pt = clientToSvgCoords(e.clientX, e.clientY);
      const pointerDeg = (Math.atan2(pt.y - CENTER_Y, pt.x - CENTER_X) * 180) / Math.PI;
      rotateStartRef.current = {pointerDeg, squareDeg: angle};
    }
  };

  const handleDialPointerDown = (e: ReactPointerEvent<SVGGElement>) => {
    if (isAnimatingRef.current || stepRef.current !== 'rotate-second') return;
    e.preventDefault();
    e.stopPropagation();
    activePointerIdRef.current = e.pointerId;
    draggingKindRef.current = 'rotate';
    setIsDragging(true);
    svgRef.current?.setPointerCapture(e.pointerId);

    const pt = clientToSvgCoords(e.clientX, e.clientY);
    const pointerDeg = (Math.atan2(pt.y - CENTER_Y, pt.x - CENTER_X) * 180) / Math.PI;
    rotateStartRef.current = {pointerDeg, squareDeg: angle};
  };

  const handleSharedPointerMove = (e: ReactPointerEvent<SVGElement>) => {
    if (!draggingKindRef.current || activePointerIdRef.current !== e.pointerId || isAnimatingRef.current) return;
    e.preventDefault();

    const pt = clientToSvgCoords(e.clientX, e.clientY);

    if (draggingKindRef.current === 'first') {
      const cx = Math.max(HALF_SIDE + 12, Math.min(SVG_WIDTH - HALF_SIDE - 12, pt.x + dragOffsetRef.current.dx));
      const cy = Math.max(HALF_SIDE + 12, Math.min(SVG_HEIGHT - HALF_SIDE - 12, pt.y + dragOffsetRef.current.dy));
      setFirstPos({x: cx, y: cy});

      if (Math.hypot(cx - CENTER_X, cy - CENTER_Y) <= SNAP_DISTANCE) {
        draggingKindRef.current = null;
        activePointerIdRef.current = null;
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // Zaten serbest bırakılmış olabilir
        }
        snapFirstToCenter(cx, cy);
      }
      return;
    }

    if (draggingKindRef.current === 'second') {
      const cx = Math.max(HALF_SIDE + 12, Math.min(SVG_WIDTH - HALF_SIDE - 12, pt.x + dragOffsetRef.current.dx));
      const cy = Math.max(HALF_SIDE + 12, Math.min(SVG_HEIGHT - HALF_SIDE - 12, pt.y + dragOffsetRef.current.dy));
      setSecondPos({x: cx, y: cy});

      if (Math.hypot(cx - CENTER_X, cy - CENTER_Y) <= SNAP_DISTANCE) {
        draggingKindRef.current = null;
        activePointerIdRef.current = null;
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // Zaten serbest bırakılmış olabilir
        }
        snapSecondToCenter(cx, cy);
      }
      return;
    }

    if (draggingKindRef.current === 'rotate') {
      const currentPointerDeg = (Math.atan2(pt.y - CENTER_Y, pt.x - CENTER_X) * 180) / Math.PI;
      const delta = normalizeSignedDeltaDeg(currentPointerDeg - rotateStartRef.current.pointerDeg);
      const nextAngle = Math.max(0, Math.min(50, rotateStartRef.current.squareDeg + delta));
      setAngle(nextAngle);

      const milestone = nextAngle >= 30 ? 30 : nextAngle >= 15 ? 15 : 0;
      if (milestone !== lastMilestoneRef.current) {
        lastMilestoneRef.current = milestone;
      }

      if (nextAngle >= 41.5 && nextAngle <= 49) {
        draggingKindRef.current = null;
        activePointerIdRef.current = null;
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // Zaten serbest bırakılmış olabilir
        }
        snapRotationToTarget(nextAngle);
      }
    }
  };

  const handleSharedPointerUpOrCancel = (e: ReactPointerEvent<SVGElement>) => {
    if (!draggingKindRef.current || activePointerIdRef.current !== e.pointerId) return;
    const kind = draggingKindRef.current;
    draggingKindRef.current = null;
    activePointerIdRef.current = null;
    setIsDragging(false);

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Zaten serbest bırakılmış olabilir
    }

    if (kind === 'rotate' && angle >= 39) {
      snapRotationToTarget(angle);
    }
  };

  const handleActionButton = () => {
    if (isAnimatingRef.current) return;
    if (stepRef.current === 'place-first') {
      snapFirstToCenter(firstPos.x, firstPos.y);
    } else if (stepRef.current === 'place-second') {
      snapSecondToCenter(secondPos.x, secondPos.y);
    } else if (stepRef.current === 'rotate-second') {
      snapRotationToTarget(angle);
    }
  };

  const firstLocked = step !== 'place-first';
  const secondVisible = step !== 'place-first';
  const showDial = step === 'rotate-second';
  const showGild = step === 'gilded-trace' || step === 'complete';

  const helperCopy =
    step === 'place-first'
      ? 'İlk kareyi merkezdeki kılavuz çizgiye sürükle.'
      : step === 'place-second'
        ? 'İkinci kareyi de merkeze sürükle.'
        : step === 'rotate-second'
          ? 'Kareyi 45° kılavuzuna kadar elle çevir.'
          : 'Sekiz köşeli yıldız tamamlandı.';

  const buttonLabel =
    step === 'place-first'
      ? '1. Kareyi yerleştir'
      : step === 'place-second'
        ? '2. Kareyi yerleştir'
        : step === 'rotate-second'
          ? '45° döndür'
          : 'Tamamlanıyor…';

  const activeDragPos = step === 'place-first' ? firstPos : secondPos;
  const distToCenter = Math.hypot(activeDragPos.x - CENTER_X, activeDragPos.y - CENTER_Y);
  const centerGlow = Math.max(0, Math.min(1, 1 - distToCenter / 210));

  const knobPos = polarOnDial(angle, DIAL_RADIUS);
  const arcEnd = polarOnDial(Math.min(angle, 45), DIAL_RADIUS);
  const arcTargetEnd = polarOnDial(45, DIAL_RADIUS);
  const arcStart = polarOnDial(0, DIAL_RADIUS);

  const displayedDeg = Math.round(angle);

  return (
    <section
      aria-labelledby="builder-heading"
      className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-evenly gap-2.5 px-4 py-2.5 sm:gap-4 sm:px-6 sm:py-6 lg:grid lg:grid-cols-12 lg:items-center lg:gap-12"
    >
      <div className="flex w-full flex-col items-center text-center lg:col-span-5 lg:items-start lg:text-left">
        <div className="w-full max-w-[440px] rounded-2xl border border-white/15 bg-[#050607]/88 px-4 py-3 shadow-xl backdrop-blur-md sm:px-5 sm:py-4 lg:max-w-none lg:p-6">
          <h1
            id="builder-heading"
            className="font-display text-2xl font-medium tracking-tight text-[#F4F5F6] sm:text-4xl lg:text-5xl [text-wrap:balance]"
          >
            Kendi desenini oluştur
          </h1>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#D1D5DB] sm:mt-2 sm:text-base lg:mt-3">
            {helperCopy}
          </p>

          <div className="mt-6 hidden lg:block">
            <button
              type="button"
              onClick={handleActionButton}
              disabled={showGild}
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#FCD34D]/65 bg-[#FCD34D]/14 px-6 py-3 text-sm font-medium text-[#FEF08A] transition-colors hover:bg-[#FCD34D]/24 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FCD34D] disabled:cursor-default disabled:opacity-45 whitespace-nowrap"
            >
              {buttonLabel}
            </button>
          </div>
        </div>
      </div>

      <div className="flex w-full flex-col items-center lg:col-span-7">
        <div
          className="relative mx-auto rounded-2xl border border-white/15 bg-[#050607]/96 p-1.5 shadow-2xl [--builder-max-h:44dvh] sm:p-3 sm:[--builder-max-h:50dvh] lg:[--builder-max-h:62dvh]"
          style={{
            aspectRatio: `${SVG_WIDTH} / ${SVG_HEIGHT}`,
            width: `min(100%, calc(var(--builder-max-h) * ${SVG_WIDTH} / ${SVG_HEIGHT}))`,
          }}
        >
          <svg
            ref={svgRef}
            viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
            role="img"
            aria-label="İki kareyi merkeze yerleştirip 45 derece döndürerek sekiz köşeli yıldız oluşturma alanı"
            onPointerMove={handleSharedPointerMove}
            onPointerUp={handleSharedPointerUpOrCancel}
            onPointerCancel={handleSharedPointerUpOrCancel}
            className="h-full w-full select-none touch-none"
            style={{touchAction: 'none'}}
          >
            <defs>
              <linearGradient id="gilded-gold-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFF7D6" />
                <stop offset="30%" stopColor="#FCD34D" />
                <stop offset="55%" stopColor="#F59E0B" />
                <stop offset="80%" stopColor="#FEF08A" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>
              <filter id="gilded-glow" x="-25%" y="-25%" width="150%" height="150%">
                <feGaussianBlur stdDeviation="3.4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Merkez kılavuz artısı */}
            <g opacity={showGild ? 0.2 : 0.5}>
              <line
                x1={CENTER_X - 16}
                y1={CENTER_Y}
                x2={CENTER_X + 16}
                y2={CENTER_Y}
                stroke={LINE_PRIMARY}
                strokeWidth="1.2"
              />
              <line
                x1={CENTER_X}
                y1={CENTER_Y - 16}
                x2={CENTER_X}
                y2={CENTER_Y + 16}
                stroke={LINE_PRIMARY}
                strokeWidth="1.2"
              />
              <circle cx={CENTER_X} cy={CENTER_Y} r="2.6" fill={LINE_GOLD} />
            </g>

            {/* Merkezdeki 0° kılavuz kare çerçevesi */}
            {!firstLocked && (
              <g>
                <rect
                  x={CENTER_X - HALF_SIDE}
                  y={CENTER_Y - HALF_SIDE}
                  width={SQUARE_SIDE}
                  height={SQUARE_SIDE}
                  fill={`rgba(252, 211, 77, ${0.03 + centerGlow * 0.08})`}
                  stroke={LINE_GOLD_BRIGHT}
                  strokeWidth="1.8"
                  strokeDasharray="6 5"
                  opacity={0.7 + centerGlow * 0.3}
                />
                {[
                  [-1, -1],
                  [1, -1],
                  [1, 1],
                  [-1, 1],
                ].map(([sx, sy], i) => {
                  const cx = CENTER_X + sx * HALF_SIDE;
                  const cy = CENTER_Y + sy * HALF_SIDE;
                  return (
                    <path
                      key={i}
                      d={`M ${cx - sx * 10} ${cy} L ${cx} ${cy} L ${cx} ${cy - sy * 10}`}
                      fill="none"
                      stroke={LINE_GOLD}
                      strokeWidth="2.8"
                      opacity="1"
                    />
                  );
                })}
              </g>
            )}

            {/* Yerine oturma (snap) darbe halkası */}
            {seatPulse !== 0 && (
              <rect
                x={CENTER_X - HALF_SIDE - 7}
                y={CENTER_Y - HALF_SIDE - 7}
                width={SQUARE_SIDE + 14}
                height={SQUARE_SIDE + 14}
                transform={
                  (step === 'gilded-trace' || step === 'rotate-second') && angle >= 44
                    ? `rotate(${angle} ${CENTER_X} ${CENTER_Y})`
                    : undefined
                }
                fill="none"
                stroke={LINE_GOLD}
                strokeWidth="2.6"
                opacity="0.95"
              />
            )}

            {/* Sürükleme rehber kesik çizgisi */}
            {step === 'place-first' && (
              <line
                x1={firstPos.x}
                y1={firstPos.y}
                x2={CENTER_X}
                y2={CENTER_Y}
                stroke={LINE_GOLD_BRIGHT}
                strokeWidth="1.4"
                strokeDasharray="4 5"
                opacity={0.35 + centerGlow * 0.45}
              />
            )}
            {step === 'place-second' && (
              <line
                x1={secondPos.x}
                y1={secondPos.y}
                x2={CENTER_X}
                y2={CENTER_Y}
                stroke={LINE_GOLD_BRIGHT}
                strokeWidth="1.4"
                strokeDasharray="4 5"
                opacity={0.35 + centerGlow * 0.45}
              />
            )}

            {/* 45° hedef kılavuz karesi ve derece kadranı */}
            {showDial && (
              <g>
                {/* 45° hedef kare silüeti */}
                <rect
                  x={CENTER_X - HALF_SIDE}
                  y={CENTER_Y - HALF_SIDE}
                  width={SQUARE_SIDE}
                  height={SQUARE_SIDE}
                  transform={`rotate(45 ${CENTER_X} ${CENTER_Y})`}
                  fill="none"
                  stroke={LINE_GOLD}
                  strokeWidth="1.8"
                  strokeDasharray="6 5"
                  opacity="0.82"
                />

                {/* 0° -> 45° kılavuz yayı */}
                <path
                  d={`M ${arcStart.x} ${arcStart.y} A ${DIAL_RADIUS} ${DIAL_RADIUS} 0 0 1 ${arcTargetEnd.x} ${arcTargetEnd.y}`}
                  fill="none"
                  stroke="rgba(248, 250, 252, 0.35)"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />

                {/* Anlık döndürülen yay */}
                {angle > 0.5 && (
                  <path
                    d={`M ${arcStart.x} ${arcStart.y} A ${DIAL_RADIUS} ${DIAL_RADIUS} 0 0 1 ${arcEnd.x} ${arcEnd.y}`}
                    fill="none"
                    stroke={angle >= 41.5 ? LINE_GOLD : LINE_PRIMARY}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                )}

                {/* 0°, 15°, 30°, 45° derece işaretleri ve etiketleri */}
                {[0, 15, 30, 45].map((deg) => {
                  const inner = polarOnDial(deg, DIAL_RADIUS - 7);
                  const outer = polarOnDial(deg, DIAL_RADIUS + 7);
                  const labelPos = polarOnDial(deg, DIAL_RADIUS + 22);
                  const isTarget = deg === 45;
                  const reached = angle >= deg - 1.5;

                  return (
                    <g key={deg}>
                      <line
                        x1={inner.x}
                        y1={inner.y}
                        x2={outer.x}
                        y2={outer.y}
                        stroke={isTarget ? LINE_GOLD : reached ? LINE_PRIMARY : 'rgba(248,250,252,0.55)'}
                        strokeWidth={isTarget ? '2.6' : '1.8'}
                      />
                      <text
                        x={labelPos.x}
                        y={labelPos.y}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={isTarget ? LINE_GOLD : reached ? LINE_PRIMARY : '#CBD5E1'}
                        fontSize={isTarget ? '12.5' : '11.5'}
                        fontWeight={isTarget ? '600' : '500'}
                        style={{fontVariantNumeric: 'tabular-nums'}}
                      >
                        {deg}°
                      </text>
                    </g>
                  );
                })}

                {/* Canlı açı göstergesi */}
                <text
                  x={CENTER_X}
                  y={CENTER_Y + DIAL_RADIUS + 34}
                  textAnchor="middle"
                  fill={displayedDeg >= 42 ? LINE_GOLD : LINE_PRIMARY}
                  fontSize="15"
                  fontWeight="600"
                  style={{fontVariantNumeric: 'tabular-nums'}}
                >
                  {displayedDeg}°
                </text>
              </g>
            )}

            {/* 1. Kare */}
            <g
              transform={`translate(${firstPos.x}, ${firstPos.y})`}
              onPointerDown={handleFirstPointerDown}
              className={
                step === 'place-first'
                  ? isDragging
                    ? 'cursor-grabbing'
                    : 'cursor-grab'
                  : 'cursor-default'
              }
              style={{touchAction: 'none'}}
            >
              {step === 'place-first' && (
                <rect
                  x={-HALF_SIDE - 18}
                  y={-HALF_SIDE - 18}
                  width={SQUARE_SIDE + 36}
                  height={SQUARE_SIDE + 36}
                  fill="transparent"
                />
              )}
              <rect
                x={-HALF_SIDE}
                y={-HALF_SIDE}
                width={SQUARE_SIDE}
                height={SQUARE_SIDE}
                fill={
                  step === 'place-first' && isDragging
                    ? 'rgba(248, 250, 252, 0.12)'
                    : 'rgba(248, 250, 252, 0.04)'
                }
                stroke={LINE_PRIMARY}
                strokeWidth={showGild ? 1.4 : 2.6}
                opacity={showGild ? 0.32 : 0.98}
              />
              {step === 'place-first' && <circle cx={0} cy={0} r={3.8} fill={LINE_GOLD} />}
            </g>

            {/* 2. Kare */}
            {secondVisible && (
              <g
                transform={`translate(${secondPos.x}, ${secondPos.y}) rotate(${angle})`}
                onPointerDown={handleSecondPointerDown}
                className={
                  step === 'place-second' || step === 'rotate-second'
                    ? isDragging
                      ? 'cursor-grabbing'
                      : 'cursor-grab'
                    : 'cursor-default'
                }
                style={{touchAction: 'none'}}
              >
                {(step === 'place-second' || step === 'rotate-second') && (
                  <rect
                    x={-HALF_SIDE - 18}
                    y={-HALF_SIDE - 18}
                    width={SQUARE_SIDE + 36}
                    height={SQUARE_SIDE + 36}
                    fill="transparent"
                  />
                )}
                <rect
                  x={-HALF_SIDE}
                  y={-HALF_SIDE}
                  width={SQUARE_SIDE}
                  height={SQUARE_SIDE}
                  fill={
                    (step === 'place-second' || step === 'rotate-second') && isDragging
                      ? 'rgba(252, 211, 77, 0.12)'
                      : 'rgba(248, 250, 252, 0.05)'
                  }
                  stroke={step === 'rotate-second' && angle >= 41.5 ? LINE_GOLD : LINE_PRIMARY}
                  strokeWidth={showGild ? 1.4 : 2.6}
                  opacity={showGild ? 0.32 : 1}
                />
                {step === 'place-second' && <circle cx={0} cy={0} r={3.8} fill={LINE_GOLD} />}
              </g>
            )}

            {/* Elle döndürme tutamacı */}
            {showDial && (
              <g
                onPointerDown={handleDialPointerDown}
                className={isDragging ? 'cursor-grabbing' : 'cursor-grab'}
                style={{touchAction: 'none'}}
              >
                <line
                  x1={CENTER_X}
                  y1={CENTER_Y}
                  x2={knobPos.x}
                  y2={knobPos.y}
                  stroke={LINE_PRIMARY}
                  strokeWidth="1.3"
                  strokeDasharray="3 4"
                  opacity="0.6"
                />
                <circle cx={knobPos.x} cy={knobPos.y} r="24" fill="transparent" />
                <circle
                  cx={knobPos.x}
                  cy={knobPos.y}
                  r="11.5"
                  fill="#050607"
                  stroke={angle >= 41.5 ? LINE_GOLD : LINE_PRIMARY}
                  strokeWidth="2.8"
                />
                <circle
                  cx={knobPos.x}
                  cy={knobPos.y}
                  r="4"
                  fill={angle >= 41.5 ? LINE_GOLD : LINE_PRIMARY}
                />
              </g>
            )}

            {/* Tüm geometrinin dış sınırından geçen yaldızlı animasyon */}
            {showGild && (
              <g>
                <path
                  d={starPath}
                  fill="rgba(252, 211, 77, 0.08)"
                  fillOpacity={gildProgress}
                  stroke={LINE_PRIMARY}
                  strokeWidth="1.6"
                  strokeLinejoin="miter"
                  opacity="0.45"
                />
                <path
                  d={starPath}
                  fill="none"
                  stroke="url(#gilded-gold-grad)"
                  strokeWidth="4.2"
                  strokeLinejoin="miter"
                  strokeLinecap="round"
                  filter="url(#gilded-glow)"
                  strokeDasharray={starPerimeter}
                  strokeDashoffset={starPerimeter * (1 - gildProgress)}
                />
                {gildProgress > 0 && gildProgress < 0.99 && (
                  <path
                    d={starPath}
                    fill="none"
                    stroke="#FFFBEB"
                    strokeWidth="5.2"
                    strokeLinejoin="miter"
                    strokeLinecap="round"
                    filter="url(#gilded-glow)"
                    strokeDasharray={`26 ${starPerimeter}`}
                    strokeDashoffset={starPerimeter * (1 - gildProgress) + 26}
                  />
                )}
              </g>
            )}
          </svg>
        </div>

        <div className="mt-2.5 w-full max-w-[440px] sm:mt-4 lg:hidden">
          <button
            type="button"
            onClick={handleActionButton}
            disabled={showGild}
            className="flex min-h-[46px] w-full items-center justify-center rounded-xl border border-[#FCD34D]/70 bg-[#050607]/92 px-5 py-2.5 text-sm font-medium text-[#FEF08A] shadow-xl backdrop-blur-md transition-colors active:scale-[0.99] hover:bg-[#0B0E11] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FCD34D] disabled:cursor-default disabled:opacity-45 whitespace-nowrap"
          >
            {buttonLabel}
          </button>
        </div>
      </div>
    </section>
  );
}

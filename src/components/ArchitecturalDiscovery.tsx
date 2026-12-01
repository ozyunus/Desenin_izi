import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {RotateCcw} from 'lucide-react';
import type {ArchitecturalExample} from '../data/examples';
import {buildEightPointStarPath, getEightPointStarPerimeter} from '../utils/starGeometry';

interface ArchitecturalDiscoveryProps {
  example: ArchitecturalExample;
  onExploreAnother: () => void;
}

type DiscoveryStage = 'context' | 'detail-aligned' | 'detail-pure';

const CONTEXT_HOLD_MS = 2600;
const STAR_DRAW_DURATION_MS = 5000;
const ALIGNED_HOLD_MS = STAR_DRAW_DURATION_MS + 1800;

export function ArchitecturalDiscovery({example, onExploreAnother}: ArchitecturalDiscoveryProps) {
  const contextImgRef = useRef<HTMLImageElement | null>(null);
  const detailImgRef = useRef<HTMLImageElement | null>(null);

  const [stage, setStage] = useState<DiscoveryStage>('context');
  const [contextLoaded, setContextLoaded] = useState(false);
  const [detailLoaded, setDetailLoaded] = useState(false);
  const [contextError, setContextError] = useState(false);
  const [detailError, setDetailError] = useState(false);
  const [starDrawn, setStarDrawn] = useState(false);
  const [hasSeenDetail, setHasSeenDetail] = useState(false);

  // Önceden önbelleğe alınmış (cached) görsellerin onLoad kaçırmasını önle
  useEffect(() => {
    const ctxImg = contextImgRef.current;
    if (ctxImg && ctxImg.complete) {
      if (ctxImg.naturalWidth > 0) {
        setContextLoaded(true);
      } else {
        setContextError(true);
      }
    }

    const detImg = detailImgRef.current;
    if (detImg && detImg.complete) {
      if (detImg.naturalWidth > 0) {
        setDetailLoaded(true);
      } else {
        setDetailError(true);
      }
    }
  }, [example.contextImage, example.detailImage]);

  // Bağlam fotoğrafı yüklendikten sonra yakın plana geç
  useEffect(() => {
    if (stage !== 'context' || (!contextLoaded && !contextError)) return;
    const timer = window.setTimeout(() => {
      setStage('detail-aligned');
    }, CONTEXT_HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [stage, contextLoaded, contextError]);

  // Yakın plan yüklendikten sonra yıldız çizgisini göster, ardından söndür
  useEffect(() => {
    if (stage === 'detail-aligned' || stage === 'detail-pure') {
      setHasSeenDetail(true);
    }

    if (stage !== 'detail-aligned') {
      if (stage === 'context') {
        setStarDrawn(false);
      }
      return;
    }

    if (!detailLoaded && !detailError) return;

    let innerRaf = 0;
    const drawRaf = requestAnimationFrame(() => {
      innerRaf = requestAnimationFrame(() => {
        setStarDrawn(true);
      });
    });

    const fadeTimer = window.setTimeout(() => {
      setStage('detail-pure');
    }, ALIGNED_HOLD_MS);

    return () => {
      cancelAnimationFrame(drawRaf);
      cancelAnimationFrame(innerRaf);
      window.clearTimeout(fadeTimer);
    };
  }, [stage, detailLoaded, detailError]);

  const starPath = useMemo(() => buildEightPointStarPath(example.starAlignment), [example.starAlignment]);
  const starPerimeter = useMemo(
    () => getEightPointStarPerimeter(example.starAlignment.radius),
    [example.starAlignment.radius]
  );

  const handleSelectContext = useCallback(() => {
    setStarDrawn(false);
    setStage('context');
  }, []);

  const handleSelectDetailWithLine = useCallback(() => {
    setStarDrawn(false);
    setStage('detail-aligned');
  }, []);

  const isDetailStage = stage === 'detail-aligned' || stage === 'detail-pure';
  const activeImageLoaded = isDetailStage ? detailLoaded || detailError : contextLoaded || contextError;
  const activeDimensions = isDetailStage ? example.detailDimensions : example.contextDimensions;
  const isActivePortrait = activeDimensions.height > activeDimensions.width;

  const transitionClass =
    example.transitionStyle === 'smooth' ? 'transition-opacity duration-700 ease-out' : 'transition-none';

  // Çizgi kalınlığını fotoğrafın doğal çözünürlüğüne orantılı tut
  const detailStrokeGold = Math.max(2.2, example.detailDimensions.width * 0.0062);
  const detailStrokeHalo = detailStrokeGold * 2.15;

  return (
    <section
      aria-labelledby="monument-heading"
      className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-evenly gap-2.5 px-4 py-2.5 sm:gap-4 sm:px-6 sm:py-6 lg:grid lg:grid-cols-12 lg:items-center lg:gap-12"
    >
      {/* Mimari fotoğraf ve SVG hizalama çerçevesi */}
      <div className="flex w-full items-center justify-center lg:col-span-7">
        <div
          className={`relative mx-auto overflow-hidden rounded-2xl border border-white/15 bg-[#050607] shadow-2xl ${
            isActivePortrait
              ? '[--frame-max-h:43dvh] sm:[--frame-max-h:48dvh] lg:[--frame-max-h:66dvh]'
              : '[--frame-max-h:38dvh] sm:[--frame-max-h:46dvh] lg:[--frame-max-h:62dvh]'
          }`}
          style={{
            aspectRatio: `${activeDimensions.width} / ${activeDimensions.height}`,
            width: `min(100%, calc(var(--frame-max-h) * ${activeDimensions.width} / ${activeDimensions.height}))`,
          }}
        >
          {/* Yavaş bağlantı için sade yüklenme durumu */}
          {!activeImageLoaded && (
            <div
              role="status"
              aria-live="polite"
              className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#050607]"
            >
              <svg
                viewBox="0 0 48 48"
                className="h-8 w-8 animate-spin text-[#FCD34D]"
                aria-hidden="true"
                style={{animationDuration: '3s'}}
              >
                <rect x="12" y="12" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" />
                <rect
                  x="12"
                  y="12"
                  width="24"
                  height="24"
                  transform="rotate(45 24 24)"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  opacity="0.7"
                />
              </svg>
              <span className="text-xs tracking-wide text-[#CBD5E1]">Fotoğraf yükleniyor…</span>
            </div>
          )}

          {/* Bağlam (genel görünüş) fotoğrafı */}
          <div
            className={`absolute inset-0 ${transitionClass} ${
              isDetailStage ? 'pointer-events-none opacity-0' : 'opacity-100'
            }`}
          >
            {contextError ? (
              <div className="flex h-full w-full flex-col items-center justify-center bg-[#0D1012] p-6 text-center">
                <p className="font-display text-2xl text-[#F4F5F6]">{example.monumentName}</p>
                <p className="mt-1 text-xs text-[#A1A8B0]">{example.city}</p>
              </div>
            ) : (
              <img
                ref={contextImgRef}
                src={example.contextImage}
                alt={example.contextAlt}
                referrerPolicy="no-referrer"
                onLoad={() => setContextLoaded(true)}
                onError={() => setContextError(true)}
                className="h-full w-full object-cover"
              />
            )}

            {/* Bağlam fotoğrafında bezeme konumunu işaretleyen yüksek kontrastlı çerçeve */}
            {example.contextHighlight && contextLoaded && (
              <svg
                viewBox={`0 0 ${example.contextDimensions.width} ${example.contextDimensions.height}`}
                preserveAspectRatio="xMidYMid slice"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <rect
                  x={example.contextHighlight.x}
                  y={example.contextHighlight.y}
                  width={example.contextHighlight.width}
                  height={example.contextHighlight.height}
                  fill="rgba(5, 6, 7, 0.14)"
                  stroke="#050607"
                  strokeWidth="5"
                  opacity="0.65"
                />
                <rect
                  x={example.contextHighlight.x}
                  y={example.contextHighlight.y}
                  width={example.contextHighlight.width}
                  height={example.contextHighlight.height}
                  fill="rgba(252, 211, 77, 0.1)"
                  stroke="#FCD34D"
                  strokeWidth="2.5"
                />
                <path
                  d={`M ${example.contextHighlight.x - 5} ${example.contextHighlight.y + 12} L ${
                    example.contextHighlight.x - 5
                  } ${example.contextHighlight.y - 5} L ${example.contextHighlight.x + 12} ${
                    example.contextHighlight.y - 5
                  }`}
                  fill="none"
                  stroke="#FFFBEB"
                  strokeWidth="2.8"
                />
                <path
                  d={`M ${example.contextHighlight.x + example.contextHighlight.width - 12} ${
                    example.contextHighlight.y - 5
                  } L ${example.contextHighlight.x + example.contextHighlight.width + 5} ${
                    example.contextHighlight.y - 5
                  } L ${example.contextHighlight.x + example.contextHighlight.width + 5} ${
                    example.contextHighlight.y + 12
                  }`}
                  fill="none"
                  stroke="#FFFBEB"
                  strokeWidth="2.8"
                />
                <path
                  d={`M ${example.contextHighlight.x - 5} ${
                    example.contextHighlight.y + example.contextHighlight.height - 12
                  } L ${example.contextHighlight.x - 5} ${
                    example.contextHighlight.y + example.contextHighlight.height + 5
                  } L ${example.contextHighlight.x + 12} ${
                    example.contextHighlight.y + example.contextHighlight.height + 5
                  }`}
                  fill="none"
                  stroke="#FFFBEB"
                  strokeWidth="2.8"
                />
                <path
                  d={`M ${example.contextHighlight.x + example.contextHighlight.width - 12} ${
                    example.contextHighlight.y + example.contextHighlight.height + 5
                  } L ${example.contextHighlight.x + example.contextHighlight.width + 5} ${
                    example.contextHighlight.y + example.contextHighlight.height + 5
                  } L ${example.contextHighlight.x + example.contextHighlight.width + 5} ${
                    example.contextHighlight.y + example.contextHighlight.height - 12
                  }`}
                  fill="none"
                  stroke="#FFFBEB"
                  strokeWidth="2.8"
                />
              </svg>
            )}
          </div>

          {/* Yakın plan fotoğrafı ve yıldız hizalaması */}
          <div
            className={`absolute inset-0 ${transitionClass} ${
              isDetailStage ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}
          >
            {detailError ? (
              <div className="flex h-full w-full flex-col items-center justify-center bg-[#0D1012] p-6 text-center">
                <p className="font-display text-2xl text-[#F4F5F6]">{example.monumentName}</p>
                <p className="mt-1 text-xs text-[#A1A8B0]">{example.locationLabel}</p>
              </div>
            ) : (
              <img
                ref={detailImgRef}
                src={example.detailImage}
                alt={example.detailAlt}
                referrerPolicy="no-referrer"
                onLoad={() => setDetailLoaded(true)}
                onError={() => setDetailError(true)}
                className="h-full w-full object-cover"
              />
            )}

            {/* Bezeme üzerine hizalanan yüksek kontrastlı sekiz uçlu yıldız SVG çizgisi */}
            <svg
              viewBox={`0 0 ${example.detailDimensions.width} ${example.detailDimensions.height}`}
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-1000 ease-out ${
                stage === 'detail-aligned' ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <path
                d={starPath}
                fill="none"
                stroke="#050607"
                strokeWidth={detailStrokeHalo}
                strokeLinejoin="miter"
                opacity="0.82"
                style={{
                  strokeDasharray: starPerimeter,
                  strokeDashoffset: starDrawn ? 0 : starPerimeter,
                  transition: `stroke-dashoffset ${STAR_DRAW_DURATION_MS}ms cubic-bezier(0.35, 0.1, 0.25, 1)`,
                }}
              />
              <path
                d={starPath}
                fill="none"
                stroke="#FCD34D"
                strokeWidth={detailStrokeGold}
                strokeLinejoin="miter"
                style={{
                  strokeDasharray: starPerimeter,
                  strokeDashoffset: starDrawn ? 0 : starPerimeter,
                  transition: `stroke-dashoffset ${STAR_DRAW_DURATION_MS}ms cubic-bezier(0.35, 0.1, 0.25, 1)`,
                }}
              />
            </svg>
          </div>
        </div>
      </div>

      {/* Yapı bilgisi, aşama geçişi ve bir sonraki keşif düğmesi */}
      <div className="flex w-full flex-col lg:col-span-5">
        <div className="mx-auto w-full max-w-[440px] rounded-2xl border border-white/12 bg-[#050607]/88 p-3.5 backdrop-blur-md sm:p-5 lg:max-w-none">
          <div>
            <h1
              id="monument-heading"
              className="font-display text-2xl font-medium tracking-tight text-[#F4F5F6] sm:text-4xl [text-wrap:balance]"
            >
              {example.monumentName}
            </h1>

            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#CBD5E1] sm:mt-2 sm:text-sm">
              <span className="text-[#F4F5F6]">{example.city}</span>
              <span aria-hidden="true" className="text-[#FCD34D]">
                ·
              </span>
              <span>{example.locationLabel}</span>
            </div>
          </div>

          {/* Görünüm seçici */}
          <div className="mt-2.5 flex flex-wrap items-center gap-2 sm:mt-5">
            <div
              role="group"
              aria-label="Fotoğraf görünümü"
              className="inline-flex rounded-lg border border-white/12 bg-[#0A0C0E] p-1"
            >
              <button
                type="button"
                onClick={handleSelectContext}
                className={`min-h-[36px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FCD34D] sm:min-h-[40px] sm:px-3.5 ${
                  !isDetailStage
                    ? 'bg-[#FCD34D]/18 text-[#FEF08A]'
                    : 'text-[#A1A8B0] hover:text-[#F4F5F6]'
                }`}
              >
                Genel görünüm
              </button>
              <button
                type="button"
                onClick={handleSelectDetailWithLine}
                className={`min-h-[36px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FCD34D] sm:min-h-[40px] sm:px-3.5 ${
                  isDetailStage
                    ? 'bg-[#FCD34D]/18 text-[#FEF08A]'
                    : 'text-[#A1A8B0] hover:text-[#F4F5F6]'
                }`}
              >
                Yakın plan
              </button>
            </div>

            {stage === 'detail-pure' && (
              <button
                type="button"
                onClick={handleSelectDetailWithLine}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:text-[#FCD34D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FCD34D] whitespace-nowrap sm:min-h-[44px] sm:px-3"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Çizgiyi göster</span>
              </button>
            )}
          </div>

          <div className="mt-3 sm:mt-6">
            <button
              type="button"
              onClick={onExploreAnother}
              disabled={!hasSeenDetail}
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#FCD34D]/65 bg-[#FCD34D]/14 px-5 py-2.5 text-sm font-medium text-[#FEF08A] transition-colors active:scale-[0.99] hover:bg-[#FCD34D]/24 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FCD34D] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[#FCD34D]/14 whitespace-nowrap sm:min-h-[48px] sm:py-3 lg:w-auto lg:px-7"
            >
              Başka bir örnek keşfet
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

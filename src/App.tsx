import {useCallback, useEffect, useState} from 'react';
import {ArchitecturalDiscovery} from './components/ArchitecturalDiscovery';
import {ExhibitionHeader} from './components/ExhibitionHeader';
import {SquareBuilder} from './components/SquareBuilder';
import type {ArchitecturalExample} from './data/examples';
import {advanceToNextExample, getInitialExample} from './utils/exampleQueue';

type ExperienceScreen = 'builder' | 'discovery';

export default function App() {
  const [screen, setScreen] = useState<ExperienceScreen>('builder');
  const [currentExample, setCurrentExample] = useState<ArchitecturalExample>(() => getInitialExample());
  const [builderRunKey, setBuilderRunKey] = useState(0);

  // Mevcut örneğin görsellerini kare kurulumu sırasında arka planda önceden yükle
  useEffect(() => {
    const contextPreload = new Image();
    contextPreload.referrerPolicy = 'no-referrer';
    contextPreload.src = currentExample.contextImage;

    const detailPreload = new Image();
    detailPreload.referrerPolicy = 'no-referrer';
    detailPreload.src = currentExample.detailImage;
  }, [currentExample]);

  const handleBuilderComplete = useCallback(() => {
    setScreen('discovery');
  }, []);

  const handleExploreAnother = useCallback(() => {
    setCurrentExample((prev) => advanceToNextExample(prev.id));
    setBuilderRunKey((prev) => prev + 1);
    setScreen('builder');
  }, []);

  const isHomeScreen = screen === 'builder';

  return (
    <div className="relative flex min-h-[100dvh] flex-col bg-[#050607] text-[#F4F5F6]">
      {/* Ana sayfa arka plan deseni */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-0 transition-opacity duration-500 ${
          isHomeScreen ? 'opacity-90' : 'opacity-28'
        }`}
        style={{
          backgroundImage: "url('/assets/aistudio/image_89ec56c4.png')",
          backgroundRepeat: 'repeat',
          backgroundSize: '360px 360px',
          backgroundPosition: 'center',
        }}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-0 transition-opacity duration-500 ${
          isHomeScreen ? 'bg-[#050607]/30' : 'bg-[#050607]/75'
        }`}
      />

      <div className="relative z-10 flex min-h-[100dvh] flex-col">
        <ExhibitionHeader />

        <main className="flex flex-1 flex-col justify-center">
          {screen === 'builder' ? (
            <SquareBuilder key={builderRunKey} onComplete={handleBuilderComplete} />
          ) : (
            <ArchitecturalDiscovery
              key={currentExample.id}
              example={currentExample}
              onExploreAnother={handleExploreAnother}
            />
          )}
        </main>
      </div>
    </div>
  );
}

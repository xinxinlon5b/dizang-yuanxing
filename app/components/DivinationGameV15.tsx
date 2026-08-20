"use client";

import { useRef, useState } from "react";

const publicBasePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export default function DivinationGameV15() {
  const shellRef = useRef<HTMLElement>(null);
  const [loaded, setLoaded] = useState(false);

  const enterFullscreen = async () => {
    try {
      await shellRef.current?.requestFullscreen();
    } catch {
      // The embedded game remains fully usable when fullscreen is unavailable.
    }
  };

  return (
    <section ref={shellRef} className="module-page divination-game-shell">
      {!loaded && (
        <div className="divination-game-loading" aria-live="polite">
          <span>轮</span>
          <strong>正在开启占察仪轨室</strong>
          <small>宝匣、经卷与三类木轮正在就位</small>
        </div>
      )}
      <iframe
        className="divination-game-frame"
        src={`${publicBasePath}/games/divination-v15.html?embedded=1`}
        title="地藏占察轮三维仪轨室"
        allow="fullscreen"
        onLoad={() => setLoaded(true)}
      />
      <button
        type="button"
        className="divination-game-fullscreen"
        onClick={enterFullscreen}
        aria-label="全屏进入地藏占察轮仪轨室"
      >
        全屏仪轨室
      </button>
    </section>
  );
}

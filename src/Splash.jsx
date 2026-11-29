import React, { useEffect, useState } from 'react';

export default function Splash({ onDone }) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setLeaving(true), 2400);
    const t2 = setTimeout(() => onDone(), 3100);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [onDone]);

  return (
    <div className={`splash ${leaving ? 'splash-out' : ''}`}>
      <div className="splash-glow" />
      <div className="splash-logo-wrap">
        <img src="./logo.jpeg" alt="TFT Overlay" className="splash-logo" />
        <div className="splash-shine" />
      </div>
      <div className="splash-title">TFT <span>Overlay</span></div>
      <div className="splash-bar"><div className="splash-bar-fill" /></div>
    </div>
  );
}

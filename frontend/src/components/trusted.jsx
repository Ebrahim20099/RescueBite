'use client';

import { useEffect, useRef, useState } from 'react';
import './tr.css';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const toCssLength = value => (typeof value === 'number' ? `${value}px` : (value ?? undefined));

export default function LogoLoop({
  logos,
  speed = 80,
  direction = 'left',
  width = '100%',
  logoHeight = 36,
  gap = 48,
  scaleOnHover = false,
  className,
  style,
}) {
  const rootRef = useRef(null);
  const trackRef = useRef(null);
  const [layoutState, setLayoutState] = useState({ copies: 2, primary: 0 });

  const vertical = direction === 'up' || direction === 'down';
  const dirSign = direction === 'right' || direction === 'down' ? 1 : -1;

  const configRef = useRef({
    speed,
    dirSign,
    vertical,
    scaleOnHover,
  });

  useEffect(() => {
    configRef.current = { speed, dirSign, vertical, scaleOnHover };
  }, [speed, dirSign, vertical, scaleOnHover]);

  useEffect(() => {
    const root = rootRef.current;
    const track = trackRef.current;
    if (!root || !track) return;

    const engine = createEngine(root, track, configRef, setLayoutState);
    engine.measure();

    const resizeObserver = new ResizeObserver(() => engine.measure());
    resizeObserver.observe(root);
    resizeObserver.observe(track);

    return () => {
      resizeObserver.disconnect();
      engine.destroy?.();
    };
  }, [logos, vertical]);

  return (
    <div
      ref={rootRef}
      className={`logoloop ${className || ''}`}
      style={{
        width: toCssLength(width),
        ...style,
      }}
    >
      <div
        ref={trackRef}
        className="logoloop-track"
        style={{ '--logoloop-gap': toCssLength(gap), '--logoloop-height': toCssLength(logoHeight) }}
      >
        {Array.from({ length: layoutState.copies }).map((_, copyIndex) => (
          <ul key={copyIndex} className="logoloop-list" aria-hidden={copyIndex !== layoutState.primary}>
            {logos.map((logo, index) => (
              <li key={`${copyIndex}-${index}`} className="logoloop-item">
                <a
                  href={logo.href || '#'}
                  className="logoloop-link flex items-center gap-3 px-3 py-1.5 rounded-xl transition-all duration-300 hover:scale-105"
                  style={logo.hoverColor ? { '--logoloop-hover-color': logo.hoverColor } : undefined}
                >
                {logo.src ? (
                <div className="h-12 w-32 flex items-center justify-center shrink-0 overflow-hidden px-2">
                    <img
                    src={logo.src}
                    alt={logo.title || ''}
                    className="max-h-full max-w-full object-contain filter grayscale hover:grayscale-0 transition-all duration-300"
                    />
                </div>
                ) : null}
 
                </a>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}

function createEngine(root, track, config, setLayout) {
  const st = {
    offset: 0, velocity: 0, period: 0, length: 0, items: [], geo: null,
    layout: { copies: 2, primary: 0 }, raf: 0, last: 0, destroyed: false
  };

  const collect = () => {
    const items = [];
    Array.from(track.children).forEach((list, copy) => {
      Array.from(list.children).forEach((el, index) => {
        items.push({ el, copy, index, center: 0 });
      });
    });
    st.items = items;
  };

  const measure = () => {
    collect();
    const lists = track.children;
    if (!lists.length || !st.items.length) { st.period = 0; return; }
    track.style.transform = 'none';
    const a = lists[0].getBoundingClientRect();
    const b = lists[1] ? lists[1].getBoundingClientRect() : null;
    st.period = (b ? b.left - a.left : a.width);
    st.length = root.clientWidth;
    if (st.period <= 0) return;
    
    const copies = 4;
    const primary = 1;
    st.geo = { lead: 0 };
    if (copies !== st.layout.copies || primary !== st.layout.primary) {
      st.layout = { copies, primary };
      setLayout(st.layout);
    }
  };

  const frame = now => {
    st.raf = 0;
    if (st.destroyed || !st.geo || st.period <= 0) return;
    const cfg = config.current;
    const dt = st.last ? clamp((now - st.last) / 1000, 0, 0.1) : 0;
    st.last = now;
    const P = st.period;
    const target = cfg.speed * cfg.dirSign;

    st.velocity += (target - st.velocity) * (1 - Math.exp(-dt / 0.25));
    st.offset += st.velocity * dt;
    st.offset = ((st.offset % P) + P) % P;

    const T = -st.offset;
    track.style.transform = `translate3d(${T.toFixed(2)}px, 0px, 0px)`;
    st.raf = requestAnimationFrame(frame);
  };

  const wake = () => {
    if (st.raf || st.destroyed) return;
    st.last = 0;
    st.raf = requestAnimationFrame(frame);
  };

  wake();

  return {
    measure,
    destroy() {
      st.destroyed = true;
      if (st.raf) cancelAnimationFrame(st.raf);
    }
  };
}
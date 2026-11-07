import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export default function HoverTooltip({ id, target, onDismiss, className = '', children }) {
  const content = useRef(null);
  const [position, setPosition] = useState(null);
  useLayoutEffect(() => {
    function updatePosition(event) {
      const anchor = target.getBoundingClientRect();
      if (!target.isConnected || (event && (anchor.bottom <= 0 || anchor.top >= window.innerHeight))) { onDismiss(); return; }
      const tip = content.current.getBoundingClientRect();
      const left = Math.max(12, Math.min(anchor.left, window.innerWidth - tip.width - 12));
      const above = anchor.top - tip.height - 10;
      const top = above >= 12 ? above : Math.max(12, Math.min(anchor.bottom + 10, window.innerHeight - tip.height - 12));
      setPosition({ left, top });
    }
    updatePosition();
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', onDismiss);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', onDismiss);
    };
  }, [target, onDismiss]);
  return createPortal(<div ref={content} id={id} role="tooltip" className={`ls-album-tooltip ${className}`} style={{ left: position?.left ?? 0, top: position?.top ?? 0, visibility: position ? 'visible' : 'hidden' }}>
    {children}
  </div>, document.body);
}

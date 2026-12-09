"use client";

import React from "react";

export function ChromaticPrismVisual({ className = "h-36 w-full" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 160"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="cf-prism-1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7265E8" stopOpacity="0.85" />
          <stop offset="50%" stopColor="#4275D9" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#268E82" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id="cf-prism-2" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#E99B62" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#7265E8" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <circle cx="95" cy="80" r="56" fill="url(#cf-prism-1)" />
      <rect
        x="130"
        y="32"
        width="140"
        height="96"
        rx="18"
        fill="url(#cf-prism-2)"
        stroke="#C9C4E7"
        strokeOpacity="0.3"
      />
      <path
        d="M250 128 L315 28 L368 128 Z"
        fill="#268E82"
        fillOpacity="0.35"
        stroke="#D9DCC7"
        strokeOpacity="0.4"
      />
    </svg>
  );
}

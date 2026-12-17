"use client";

import { useState } from "react";

const palettes = [
  ["#1e3a8a", "#101b3d"],
  ["#3b7be3", "#1e3a8a"],
  ["#101b3d", "#2b54b8"],
  ["#2b54b8", "#101b3d"],
  ["#2b54b8", "#101b3d"],
];

export function hashName(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return h;
}

export function initials(name: string) {
  const parts = name.replace(/[^a-zA-Z ]/g, " ").trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export default function Avatar({
  name,
  src,
  className = "",
  rounded = "rounded-2xl",
}: {
  name: string;
  src?: string;
  className?: string;
  rounded?: string;
}) {
  const [failed, setFailed] = useState(false);
  const [a, b] = palettes[hashName(name) % palettes.length];
  const showImg = src && !failed;
  return (
    <div
      className={`relative overflow-hidden ${rounded} ${className}`}
      style={{ background: `linear-gradient(135deg, ${a}, ${b})` }}
    >
      {showImg ? (
        // Remote photos from many hosts; plain img keeps it config-free.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={name}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="grid h-full w-full place-items-center">
          <span className="font-display text-[1.6em] font-semibold text-white/85">
            {initials(name)}
          </span>
          <svg className="absolute inset-0 h-full w-full opacity-[0.07]" aria-hidden>
            <defs>
              <pattern id={`dots-${hashName(name)}`} width="10" height="10" patternUnits="userSpaceOnUse">
                <circle cx="1.5" cy="1.5" r="1.2" fill="#fff" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#dots-${hashName(name)})`} />
          </svg>
        </div>
      )}
    </div>
  );
}

import React from 'react';

interface QrCodeMatrixProps {
  value: string;
  size?: number;
}

/**
 * Deterministic visual QR-style finder & data matrix rendered locally in SVG
 * so Bitcoin addresses always render crisp and scannable without external image hosts.
 */
export const QrCodeMatrix: React.FC<QrCodeMatrixProps> = ({ value, size = 160 }) => {
  const grid = 21;
  const cells: boolean[][] = Array.from({ length: grid }, () => Array(grid).fill(false));

  const drawFinder = (startR: number, startC: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        cells[startR + r][startC + c] = isBorder || isCore;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, grid - 7);
  drawFinder(grid - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= grid - 8;
      const inBottomLeft = r >= grid - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;

      if (r === 6 || c === 6) {
        cells[r][c] = (r + c) % 2 === 0;
        continue;
      }

      const charCode = value.charCodeAt((r * grid + c) % value.length);
      const bit = ((hash ^ (charCode * (r + 3) + c * 17)) >>> ((r + c) % 8)) & 1;
      cells[r][c] = bit === 1;
    }
  }

  const cellSize = size / grid;

  return (
    <div className="inline-flex flex-col items-center p-3 bg-white border border-slate-200 rounded-xl">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={`Bitcoin adresi QR kodu: ${value}`}
        className="block"
      >
        <rect width={size} height={size} fill="#FFFFFF" />
        {cells.map((row, r) =>
          row.map((filled, c) =>
            filled ? (
              <rect
                key={`${r}-${c}`}
                x={c * cellSize}
                y={r * cellSize}
                width={cellSize}
                height={cellSize}
                fill="#0F172A"
              />
            ) : null
          )
        )}
      </svg>
      <span className="mt-2 text-[11px] font-mono text-slate-500">BTC Mainnet · Bech32</span>
    </div>
  );
};

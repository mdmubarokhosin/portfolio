"use client";

/* Chart.js wrapper — bundled locally from node_modules (no CDN).
   Direct import avoids the Next.js <Script onReady> race that previously
   left some charts (e.g. the dashboard doughnut) unrendered. */
import { useEffect, useRef } from "react";
import Chart from "chart.js/auto";

interface ChartProps {
  type: "line" | "bar" | "doughnut" | "pie";
  data: {
    labels: string[];
    datasets: Record<string, unknown>[];
  };
  options?: Record<string, unknown>;
  height?: number;
}

export function AdminChart({ type, data, options, height = 260 }: ChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const defaults = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { usePointStyle: true, boxWidth: 8 } },
      },
      scales:
        type === "doughnut" || type === "pie"
          ? {}
          : {
              x: { grid: { display: false } },
              y: { beginAtZero: true, ticks: { precision: 0 } },
            },
    };

    chartRef.current = new Chart(ctx, {
      type,
      data: data as never,
      options: { ...defaults, ...(options || {}) } as never,
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [type, data, options]);

  return (
    <div style={{ height }}>
      <canvas ref={canvasRef} />
    </div>
  );
}

"use client";

import React, { useCallback, useRef, useState } from "react";
import { ZoomIn, ZoomOut, RotateCcw } from "lucide-react";
import type { Point, QuestionType, TargetGeometry, UserInput } from "@/types/quiz";
import { MAP_HEIGHT, MAP_WIDTH } from "@/lib/geometry";

interface InteractiveIndiaMapProps {
  mode: QuestionType;
  value: UserInput | null;
  onChange: (input: UserInput | null) => void;
  /** Optional target geometry preview (used in Admin Calibration) */
  previewGeometry?: TargetGeometry | null;
  disabled?: boolean;
}

export function InteractiveIndiaMap({
  mode,
  value,
  onChange,
  previewGeometry = null,
  disabled = false,
}: InteractiveIndiaMapProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [draftPoints, setDraftPoints] = useState<Point[]>([]);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ clientX: number; clientY: number; pan: Point } | null>(null);

  const clientToSvgCoords = useCallback(
    (clientX: number, clientY: number): Point => {
      const svg = svgRef.current;
      if (!svg) return { x: 0, y: 0 };
      const rect = svg.getBoundingClientRect();
      const normX = ((clientX - rect.left) / rect.width) * MAP_WIDTH;
      const normY = ((clientY - rect.top) / rect.height) * MAP_HEIGHT;
      return {
        x: Math.max(0, Math.min(MAP_WIDTH, Math.round(normX * 10) / 10)),
        y: Math.max(0, Math.min(MAP_HEIGHT, Math.round(normY * 10) / 10)),
      };
    },
    []
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (disabled) return;

    // Middle mouse or Alt+drag pans when zoomed in
    if (zoom > 1 && (e.button === 1 || e.altKey)) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsPanning(true);
      panStartRef.current = { clientX: e.clientX, clientY: e.clientY, pan };
      return;
    }

    const pt = clientToSvgCoords(e.clientX, e.clientY);

    if (mode === "click") {
      onChange(pt);
      return;
    }

    // Draw mode
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDrawing(true);
    setDraftPoints([pt]);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (disabled) return;

    if (isPanning && panStartRef.current) {
      const dx = e.clientX - panStartRef.current.clientX;
      const dy = e.clientY - panStartRef.current.clientY;
      setPan({
        x: panStartRef.current.pan.x + dx,
        y: panStartRef.current.pan.y + dy,
      });
      return;
    }

    if (!isDrawing || mode !== "draw") return;
    const pt = clientToSvgCoords(e.clientX, e.clientY);
    setDraftPoints((prev) => {
      if (prev.length === 0) return [pt];
      const last = prev[prev.length - 1];
      const dist = Math.hypot(pt.x - last.x, pt.y - last.y);
      if (dist < 4) return prev;
      return [...prev, pt];
    });
  };

  const finishDrawing = () => {
    if (isPanning) {
      setIsPanning(false);
      panStartRef.current = null;
      return;
    }
    if (!isDrawing || mode !== "draw") return;
    setIsDrawing(false);

    if (draftPoints.length >= 3) {
      onChange({ points: draftPoints });
    }
    setDraftPoints([]);
  };

  const activeDrawPoints: Point[] =
    isDrawing && draftPoints.length > 0
      ? draftPoints
      : value && "points" in value
        ? value.points
        : [];

  const clickPoint: Point | null =
    value && "x" in value && "y" in value ? value : null;

  const drawPathD =
    activeDrawPoints.length > 1
      ? activeDrawPoints
          .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x} ${p.y}`)
          .join(" ") + (!isDrawing && activeDrawPoints.length >= 3 ? " Z" : "")
      : "";

  const handleZoomIn = () => setZoom((z) => Math.min(2.5, Number((z + 0.35).toFixed(2))));
  const handleZoomOut = () => {
    setZoom((z) => {
      const next = Math.max(1, Number((z - 0.35).toFixed(2)));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };
  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div className="relative flex items-center justify-center w-full h-full overflow-hidden rounded-2xl bg-sky-50/40 border border-slate-200 shadow-sm select-none">
      {/* Aspect-ratio locked wrapper so 0..1000 x 0..1200 never drifts */}
      <div
        className="relative w-full max-h-full transition-transform duration-150 ease-out"
        style={{
          aspectRatio: `${MAP_WIDTH} / ${MAP_HEIGHT}`,
          maxWidth: "min(100%, calc(76vh * 1000 / 1200))",
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: "center center",
        }}
      >
        <img
          src="/maps/india-outline.jpg"
          alt="India Outline Map"
          draggable={false}
          className="w-full h-full object-fill pointer-events-none select-none rounded-xl"
        />

        <svg
          ref={svgRef}
          viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrawing}
          onPointerCancel={finishDrawing}
          style={{ touchAction: "none" }}
          className={`absolute inset-0 w-full h-full ${
            mode === "draw" ? "cursor-crosshair" : "cursor-pointer"
          }`}
        >
          {/* Optional Preview Geometry (for Admin Calibration) */}
          {previewGeometry && previewGeometry.type === "circle" && (
            <circle
              cx={previewGeometry.cx}
              cy={previewGeometry.cy}
              r={previewGeometry.r}
              fill="rgba(16, 185, 129, 0.22)"
              stroke="#059669"
              strokeWidth={4}
              strokeDasharray="8 6"
            />
          )}

          {previewGeometry && previewGeometry.type === "polygon" && (
            <polygon
              points={previewGeometry.points.map((p) => `${p.x},${p.y}`).join(" ")}
              fill="rgba(16, 185, 129, 0.22)"
              stroke="#059669"
              strokeWidth={4}
              strokeDasharray="8 6"
            />
          )}

          {previewGeometry && previewGeometry.type === "polyline" && (
            <polyline
              points={previewGeometry.points.map((p) => `${p.x},${p.y}`).join(" ")}
              fill="none"
              stroke="#059669"
              strokeWidth={7}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="10 8"
            />
          )}

          {/* User's Click Marker */}
          {mode === "click" && clickPoint && (
            <g>
              <circle
                cx={clickPoint.x}
                cy={clickPoint.y}
                r={26}
                fill="rgba(79, 70, 229, 0.18)"
                stroke="#4f46e5"
                strokeWidth={3}
              />
              <circle
                cx={clickPoint.x}
                cy={clickPoint.y}
                r={9}
                fill="#4f46e5"
                stroke="#ffffff"
                strokeWidth={3}
              />
            </g>
          )}

          {/* User's Freehand Draw Loop */}
          {mode === "draw" && drawPathD && (
            <g>
              <path
                d={drawPathD}
                fill={!isDrawing ? "rgba(79, 70, 229, 0.20)" : "rgba(79, 70, 229, 0.08)"}
                stroke="#4f46e5"
                strokeWidth={6}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {activeDrawPoints.length > 0 && (
                <circle
                  cx={activeDrawPoints[0].x}
                  cy={activeDrawPoints[0].y}
                  r={7}
                  fill="#4f46e5"
                  stroke="#ffffff"
                  strokeWidth={2.5}
                />
              )}
            </g>
          )}
        </svg>
      </div>

      {/* Compact Zoom Controls */}
      <div className="absolute bottom-3 right-3 flex items-center gap-1.5 bg-white/95 backdrop-blur border border-slate-200 rounded-xl p-1.5 shadow-md">
        <button
          type="button"
          onClick={handleZoomOut}
          disabled={zoom <= 1}
          title="Zoom Out"
          className="p-2 rounded-lg text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <span className="text-xs font-semibold text-slate-600 px-1.5 min-w-[44px] text-center">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={handleZoomIn}
          disabled={zoom >= 2.5}
          title="Zoom In"
          className="p-2 rounded-lg text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        {zoom > 1 && (
          <button
            type="button"
            onClick={handleResetView}
            title="Reset View"
            className="p-2 rounded-lg text-indigo-600 hover:bg-indigo-50 transition"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}

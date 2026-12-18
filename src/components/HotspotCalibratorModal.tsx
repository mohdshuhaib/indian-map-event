"use client";

import React, { useRef, useState } from "react";
import { X, Save, RotateCcw, Circle, Pentagon, Route } from "lucide-react";
import { MAP_HEIGHT, MAP_WIDTH } from "@/lib/geometry";
import type { Point, Question, TargetGeometry } from "@/types/quiz";

interface HotspotCalibratorModalProps {
  question: Question;
  onClose: () => void;
  onSave: (
    questionId: string,
    geometry: TargetGeometry,
    tolerance: number
  ) => Promise<void>;
}

export function HotspotCalibratorModal({
  question,
  onClose,
  onSave,
}: HotspotCalibratorModalProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [geometry, setGeometry] = useState<TargetGeometry>(question.target_geometry);
  const [tolerance, setTolerance] = useState<number>(Number(question.tolerance || 28));
  const [saving, setSaving] = useState(false);

  const getSvgPoint = (e: React.PointerEvent<SVGSVGElement>): Point => {
    const svg = svgRef.current;
    if (!svg) return { x: 500, y: 600 };
    const rect = svg.getBoundingClientRect();
    return {
      x: Math.round(((e.clientX - rect.left) / rect.width) * MAP_WIDTH),
      y: Math.round(((e.clientY - rect.top) / rect.height) * MAP_HEIGHT),
    };
  };

  const handleMapClick = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = getSvgPoint(e);
    if (geometry.type === "circle") {
      setGeometry({ ...geometry, cx: pt.x, cy: pt.y });
    } else {
      setGeometry({
        ...geometry,
        points: [...geometry.points, pt],
      });
    }
  };

  const switchType = (newType: "circle" | "polygon" | "polyline") => {
    if (newType === geometry.type) return;
    if (newType === "circle") {
      setGeometry({ type: "circle", cx: 400, cy: 500, r: 28 });
    } else {
      setGeometry({ type: newType, points: [] });
    }
  };

  const handleClearPoints = () => {
    if (geometry.type === "circle") {
      setGeometry({ type: "circle", cx: 400, cy: 500, r: 28 });
    } else {
      setGeometry({ ...geometry, points: [] });
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(question.id, geometry, tolerance);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Visual Hotspot Calibration Tool
            </span>
            <h3 className="text-xl font-extrabold text-slate-900">
              {question.title} (Set {question.set_number} •{" "}
              {question.question_type.toUpperCase()})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-5 p-5 overflow-y-auto">
          {/* Controls */}
          <div className="md:w-72 shrink-0 flex flex-col gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Geometry Shape
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => switchType("circle")}
                  className={`flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                    geometry.type === "circle"
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <Circle className="w-4 h-4" />
                  Circle
                </button>
                <button
                  type="button"
                  onClick={() => switchType("polygon")}
                  className={`flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                    geometry.type === "polygon"
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <Pentagon className="w-4 h-4" />
                  Polygon
                </button>
                <button
                  type="button"
                  onClick={() => switchType("polyline")}
                  className={`flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                    geometry.type === "polyline"
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <Route className="w-4 h-4" />
                  Polyline
                </button>
              </div>
            </div>

            {geometry.type === "circle" && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Circle Radius: {geometry.r}px
                </label>
                <input
                  type="range"
                  min={12}
                  max={90}
                  value={geometry.r}
                  onChange={(e) =>
                    setGeometry({ ...geometry, r: Number(e.target.value) })
                  }
                  className="w-full accent-indigo-600"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                Tolerance Buffer: {tolerance}px
              </label>
              <input
                type="range"
                min={10}
                max={65}
                value={tolerance}
                onChange={(e) => setTolerance(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
              <p className="font-bold text-slate-800">Instructions:</p>
              {geometry.type === "circle" ? (
                <p>Click anywhere on the map to reposition the circle center.</p>
              ) : (
                <p>
                  Click points along the map to add vertices ({geometry.points.length}{" "}
                  points added).
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleClearPoints}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-sm transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reset Shape
            </button>

            <button
              type="button"
              disabled={
                saving ||
                (geometry.type !== "circle" && geometry.points.length < 2)
              }
              onClick={handleSave}
              className="mt-auto inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-sm transition cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? "Saving..." : "Save Hotspot"}
            </button>
          </div>

          {/* Interactive Map Canvas */}
          <div className="flex-1 flex items-center justify-center bg-slate-100 rounded-2xl p-3">
            <div
              className="relative w-full"
              style={{
                aspectRatio: `${MAP_WIDTH} / ${MAP_HEIGHT}`,
                maxWidth: "min(100%, calc(68vh * 1000 / 1200))",
              }}
            >
              <img
                src="/maps/india-outline.jpg"
                alt="India Calibration Map"
                draggable={false}
                className="w-full h-full object-fill rounded-xl pointer-events-none select-none"
              />
              <svg
                ref={svgRef}
                viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
                onPointerDown={handleMapClick}
                className="absolute inset-0 w-full h-full cursor-crosshair"
              >
                {geometry.type === "circle" && (
                  <g>
                    <circle
                      cx={geometry.cx}
                      cy={geometry.cy}
                      r={geometry.r}
                      fill="rgba(16, 185, 129, 0.28)"
                      stroke="#059669"
                      strokeWidth={4}
                    />
                    <circle
                      cx={geometry.cx}
                      cy={geometry.cy}
                      r={5}
                      fill="#059669"
                    />
                  </g>
                )}

                {geometry.type === "polygon" && geometry.points.length > 0 && (
                  <g>
                    <polygon
                      points={geometry.points.map((p) => `${p.x},${p.y}`).join(" ")}
                      fill="rgba(16, 185, 129, 0.28)"
                      stroke="#059669"
                      strokeWidth={4}
                    />
                    {geometry.points.map((p, idx) => (
                      <circle
                        key={idx}
                        cx={p.x}
                        cy={p.y}
                        r={6}
                        fill="#059669"
                        stroke="#ffffff"
                        strokeWidth={2}
                      />
                    ))}
                  </g>
                )}

                {geometry.type === "polyline" && geometry.points.length > 0 && (
                  <g>
                    <polyline
                      points={geometry.points.map((p) => `${p.x},${p.y}`).join(" ")}
                      fill="none"
                      stroke="#059669"
                      strokeWidth={7}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {geometry.points.map((p, idx) => (
                      <circle
                        key={idx}
                        cx={p.x}
                        cy={p.y}
                        r={6}
                        fill="#059669"
                        stroke="#ffffff"
                        strokeWidth={2}
                      />
                    ))}
                  </g>
                )}
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

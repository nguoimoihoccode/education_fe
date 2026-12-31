import { useEffect, useRef, useState } from 'react';
import { Circle, Image as KonvaImage, Layer, Line, Stage } from 'react-konva';
import type Konva from 'konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import type { PolygonPoint, ViewerRegion } from './AssessmentPageViewer';

export type AssessmentPageViewerCanvasProps = {
  url: string;
  pageNumber: number;
  watermark?: string;
  regions: ViewerRegion[];
  selected?: number[][] | null;
  zoom: number;
  drawing: boolean;
  onZoomChange: (zoom: number) => void;
  onAddPoint?: (point: PolygonPoint) => void;
};

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

function flatPoints(points: number[][], x: number, y: number, scale: number, width: number, height: number) {
  return points.flatMap(([px, py]) => [x + px * width * scale, y + py * height * scale]);
}

export default function AssessmentPageViewerCanvas({
  url,
  pageNumber,
  watermark = '',
  regions,
  selected,
  zoom,
  drawing,
  onZoomChange,
  onAddPoint,
}: AssessmentPageViewerCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [size, setSize] = useState({ width: 800, height: 560 });
  const [pan, setPan] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const measure = () => {
      const width = element.clientWidth || 800;
      setSize({ width, height: Math.round(Math.min(Math.max(width * 0.72, 320), 680)) });
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const element = new window.Image();
    element.onload = () => {
      if (!cancelled) setImage(element);
    };
    element.src = url;
    return () => {
      cancelled = true;
      element.onload = null;
    };
  }, [url]);

  const imgWidth = image?.naturalWidth || 1;
  const imgHeight = image?.naturalHeight || 1;
  const fit = Math.min(size.width / imgWidth, size.height / imgHeight);
  const scale = fit * zoom;
  const baseX = (size.width - imgWidth * scale) / 2;
  const baseY = (size.height - imgHeight * scale) / 2;
  const x = baseX + pan.x;
  const y = baseY + pan.y;

  function handleWheel(event: KonvaEventObject<WheelEvent>) {
    event.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    const pointer = stage.getPointerPosition() || { x: size.width / 2, y: size.height / 2 };
    const factor = event.evt.deltaY < 0 ? 1.1 : 1 / 1.1;
    const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(zoom * factor * 100) / 100));
    if (nextZoom === zoom) return;
    // Keep the point under the pointer fixed while zooming.
    const imageX = (pointer.x - x) / scale;
    const imageY = (pointer.y - y) / scale;
    const nextScale = fit * nextZoom;
    const nextBaseX = (size.width - imgWidth * nextScale) / 2;
    const nextBaseY = (size.height - imgHeight * nextScale) / 2;
    setPan({
      x: pointer.x - imageX * nextScale - nextBaseX,
      y: pointer.y - imageY * nextScale - nextBaseY,
    });
    onZoomChange(nextZoom);
  }

  function handleDragEnd(event: KonvaEventObject<DragEvent>) {
    const node = event.target;
    setPan({ x: node.x() - baseX, y: node.y() - baseY });
  }

  function handleClick() {
    if (!drawing || !onAddPoint) return;
    const stage = stageRef.current;
    const pointer = stage?.getPointerPosition();
    if (!pointer) return;
    const nx = Math.min(1, Math.max(0, (pointer.x - x) / (imgWidth * scale)));
    const ny = Math.min(1, Math.max(0, (pointer.y - y) / (imgHeight * scale)));
    onAddPoint([nx, ny]);
  }

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%' }}>
      <Stage
        ref={stageRef}
        width={size.width}
        height={size.height}
        x={x}
        y={y}
        draggable={!drawing}
        onWheel={handleWheel}
        onDragEnd={handleDragEnd}
        onClick={handleClick}
        style={{ cursor: drawing ? 'crosshair' : 'grab' }}
      >
        <Layer>
          {image && (
            <KonvaImage image={image} width={imgWidth} height={imgHeight} scaleX={scale} scaleY={scale} />
          )}
        </Layer>
        <Layer listening={false}>
          {!drawing &&
            regions
              .filter((region) => region.polygon?.length)
              .map((region) => (
                <Line
                  key={region.id}
                  points={flatPoints(region.polygon!, 0, 0, scale, imgWidth, imgHeight)}
                  closed
                  fill="rgba(37,99,235,.07)"
                  stroke="#2563eb"
                  strokeWidth={1.5}
                />
              ))}
          {selected?.length ? (
            <Line
              points={flatPoints(selected, 0, 0, scale, imgWidth, imgHeight)}
              closed={selected.length >= 3}
              fill={selected.length >= 3 ? 'rgba(22,163,74,.08)' : undefined}
              stroke="#16a34a"
              strokeWidth={2}
            />
          ) : null}
          {drawing &&
            (selected ?? []).map((point, index) => (
              <Circle
                key={index}
                x={point[0] * imgWidth * scale}
                y={point[1] * imgHeight * scale}
                radius={4}
                fill="#16a34a"
              />
            ))}
        </Layer>
      </Stage>
      {watermark && (
        <div
          data-testid="evidence-watermark"
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            overflow: 'hidden',
            pointerEvents: 'none',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-around',
            alignItems: 'center',
            userSelect: 'none',
          }}
        >
          {[0, 1, 2, 3].map((index) => (
            <span
              key={index}
              style={{ transform: 'rotate(-24deg)', whiteSpace: 'nowrap', fontSize: 14, color: 'rgba(100,116,139,.28)' }}
            >
              {watermark}
            </span>
          ))}
        </div>
      )}
      <span className="sr-only">Trang bài {pageNumber}</span>
    </div>
  );
}

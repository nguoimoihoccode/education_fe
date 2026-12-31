import { Suspense, lazy, useState, type MouseEvent } from 'react';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/shadcn';

export type PolygonPoint = [number, number];
export type ViewerRegion = { id: string; polygon?: number[][] | null; text?: string | null };

export type AssessmentPageViewerProps = {
  url: string;
  pageNumber: number;
  watermark?: string;
  regions?: ViewerRegion[];
  primaryPolygon?: number[][] | null;
  drawing?: boolean;
  points?: PolygonPoint[];
  onAddPoint?: (point: PolygonPoint) => void;
};

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;

// Konva needs a real 2D canvas; jsdom (tests) and very old browsers do not have
// one, so they keep the plain <img> + SVG overlay viewer.
function canvasAvailable(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) return false;
  try {
    const canvas = document.createElement('canvas');
    return typeof canvas.getContext === 'function' && canvas.getContext('2d') !== null;
  } catch {
    return false;
  }
}

const CanvasViewer = lazy(() => import('./AssessmentPageViewerCanvas'));

function clampZoom(value: number) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(value * 100) / 100));
}

function pointsAttr(points: number[][]) {
  return points.map((point) => point.join(',')).join(' ');
}

function Watermark({ mark }: { mark: string }) {
  if (!mark) return null;
  return (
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
          {mark}
        </span>
      ))}
    </div>
  );
}

export function AssessmentPageViewer({
  url,
  pageNumber,
  watermark = '',
  regions = [],
  primaryPolygon,
  drawing = false,
  points = [],
  onAddPoint,
}: AssessmentPageViewerProps) {
  const [zoom, setZoom] = useState(1);
  const [useCanvas] = useState(canvasAvailable);
  const selected = drawing ? points : primaryPolygon;

  function handleFallbackClick(event: MouseEvent<SVGSVGElement>) {
    if (!drawing || points.length >= 8 || !onAddPoint) return;
    const box = event.currentTarget.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const x = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    const y = Math.min(1, Math.max(0, (event.clientY - box.top) / box.height));
    onAddPoint([x, y]);
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Thu phóng ảnh">
        <Button type="button" variant="outline" size="sm" disabled={zoom <= MIN_ZOOM} onClick={() => setZoom((value) => clampZoom(value - ZOOM_STEP))}>
          <ZoomOut aria-hidden="true" />Thu nhỏ ảnh
        </Button>
        <span aria-live="polite" className="min-w-12 text-center text-xs font-medium text-ui-muted-fg">{Math.round(zoom * 100)}%</span>
        <Button type="button" variant="outline" size="sm" disabled={zoom >= MAX_ZOOM} onClick={() => setZoom((value) => clampZoom(value + ZOOM_STEP))}>
          <ZoomIn aria-hidden="true" />Phóng to ảnh
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={zoom === MIN_ZOOM} onClick={() => setZoom(1)}>
          <RotateCcw aria-hidden="true" />Đặt lại cỡ ảnh
        </Button>
      </div>
      <div
        className="max-h-[72vh] overflow-auto rounded-lg border border-ui-border bg-ui-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-ring/50 max-sm:max-h-[60vh]"
        role="region"
        aria-label={`Khung ảnh trang bài ${pageNumber}`}
        tabIndex={0}
        onContextMenu={(event) => event.preventDefault()}
      >
        {useCanvas ? (
          <Suspense
            fallback={
              <FallbackViewer
                url={url}
                pageNumber={pageNumber}
                watermark={watermark}
                regions={regions}
                selected={selected}
                zoom={zoom}
                drawing={drawing}
                onOverlayClick={handleFallbackClick}
              />
            }
          >
            <CanvasViewer
              url={url}
              pageNumber={pageNumber}
              watermark={watermark}
              regions={regions}
              selected={selected}
              zoom={zoom}
              drawing={drawing}
              onZoomChange={(next) => setZoom(clampZoom(next))}
              onAddPoint={onAddPoint}
            />
          </Suspense>
        ) : (
          <FallbackViewer
            url={url}
            pageNumber={pageNumber}
            watermark={watermark}
            regions={regions}
            selected={selected}
            zoom={zoom}
            drawing={drawing}
            onOverlayClick={handleFallbackClick}
          />
        )}
      </div>
    </>
  );
}

function FallbackViewer({
  url,
  pageNumber,
  watermark,
  regions,
  selected,
  zoom,
  drawing,
  onOverlayClick,
}: {
  url: string;
  pageNumber: number;
  watermark: string;
  regions: ViewerRegion[];
  selected?: number[][] | null;
  zoom: number;
  drawing: boolean;
  onOverlayClick: (event: MouseEvent<SVGSVGElement>) => void;
}) {
  return (
    <div style={{ position: 'relative', width: `${zoom * 100}%`, minWidth: '100%' }}>
      <img
        src={url}
        alt={`Trang bài ${pageNumber}`}
        referrerPolicy="no-referrer"
        draggable={false}
        onContextMenu={(event) => event.preventDefault()}
        style={{ display: 'block', width: '100%', height: 'auto' }}
      />
      <Watermark mark={watermark} />
      <svg
        role="img"
        aria-label="Vùng chọn tờ giấy chính"
        viewBox="0 0 1 1"
        preserveAspectRatio="none"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          cursor: drawing ? 'crosshair' : 'default',
        }}
        onClick={onOverlayClick}
      >
        {!drawing &&
          regions
            .filter((region) => region.polygon?.length)
            .map((region) => (
              <polygon
                key={region.id}
                points={pointsAttr(region.polygon!)}
                fill="rgba(37,99,235,.07)"
                stroke="#2563eb"
                strokeWidth=".002"
              >
                <title>{region.text || 'Bằng chứng câu trả lời'}</title>
              </polygon>
            ))}
        {selected?.length ? (
          <polygon points={pointsAttr(selected)} fill="rgba(22,163,74,.08)" stroke="#16a34a" strokeWidth=".004" />
        ) : null}
      </svg>
    </div>
  );
}

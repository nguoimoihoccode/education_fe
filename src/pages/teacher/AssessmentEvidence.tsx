import { useState } from 'react';
import { assessmentApi } from '@/api/assessment.api';
import { useAuthStore } from '@/store/auth.store';
import type { AssessmentSubmission } from '@/types/assessment.types';
import { usePrivateArtifactUrl } from './usePrivateArtifactUrl';
import { AssessmentPageViewer, type PolygonPoint } from './AssessmentPageViewer';
import { Button } from '@/components/ui/shadcn';

type Page = NonNullable<AssessmentSubmission['pages']>[number];

export function AssessmentEvidence({
  assessmentId,
  page,
  inputRevision,
  editable,
  busy,
  run,
}: {
  assessmentId: string;
  page: Page;
  inputRevision: number;
  editable: boolean;
  busy: boolean;
  run: (fn: () => Promise<unknown>) => Promise<void>;
}) {
  const viewer = useAuthStore((state) => state.user?.email);
  // Screenshot deterrent only: names the viewer on every shot of a student's page. Real protection is server-side.
  const mark = viewer ? `${viewer} · ${new Date().toLocaleDateString('vi-VN')}` : '';
  const [url, setUrl] = usePrivateArtifactUrl();
  const [drawing, setDrawing] = useState(false);
  const [points, setPoints] = useState<PolygonPoint[]>([]);
  const [error, setError] = useState('');

  async function load(original: boolean) {
    setError('');
    try {
      const result = await assessmentApi.pageAccess(assessmentId, page.id, original);
      setUrl(result.url);
      setDrawing(original);
      setPoints([]);
    } catch {
      setError('Chưa mở được ảnh trang bài. Vui lòng thử lại.');
    }
  }

  function addPoint(point: PolygonPoint) {
    setPoints((old) => (old.length >= 8 ? old : [...old, point]));
  }

  return (
    <section className="assessment-evidence">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void load(false)}>Xem ảnh và vùng đọc</Button>
        {editable && <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void load(true)}>Chọn lại tờ giấy chính</Button>}
      </div>
      {error && <p role="alert" className="text-sm text-ui-destructive">{error}</p>}
      {url && (
        <AssessmentPageViewer
          key={url}
          url={url}
          pageNumber={page.sourcePageNumber || 1}
          watermark={mark}
          regions={page.regions ?? []}
          primaryPolygon={page.primaryPolygon}
          drawing={drawing}
          points={points}
          onAddPoint={addPoint}
        />
      )}
      {drawing && (
        <div className="mt-2 space-y-2">
          <p className="text-sm text-ui-muted-fg">Bấm theo viền tờ giấy cần chấm, từ 3 đến 8 điểm. Vùng ngoài đường viền sẽ được bỏ qua khi đọc lại.</p>
          <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setPoints([])}>Vẽ lại</Button>
          <Button
            type="button"
            size="sm"
            disabled={busy || points.length < 3}
            onClick={() =>
              void run(async () => {
                await assessmentApi.selectPrimary(assessmentId, page.id, inputRevision, points);
                setDrawing(false);
                setUrl('');
                setPoints([]);
              })
            }
          >
            Lưu vùng giấy và đọc lại
          </Button>
          </div>
        </div>
      )}
    </section>
  );
}

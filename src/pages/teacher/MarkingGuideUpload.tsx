import { useRef, useState } from 'react';
import { assessmentApi } from '@/api/assessment.api';
import { Button } from '@/components/ui/shadcn';

const guideTypes = ['application/pdf', 'image/jpeg', 'image/png'];
const limitFor = (file: File) => (file.type === 'application/pdf' ? 50 : 20) * 1024 * 1024;

/**
 * Marking guide as PDF or photos, for teachers without the Word file. It is not read on its own: when papers are
 * processed and no key exists yet, the worker drafts one from the exam pages in the papers plus this guide, and the
 * draft still waits for the teacher's approval.
 */
export function MarkingGuideUpload({ assessmentId, wait = 2500 }: { assessmentId: string; wait?: number }) {
  const [phase, setPhase] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  async function upload(files: File[]) {
    setError('');
    let sealed = 0;
    try {
      for (const [index, file] of files.entries()) {
        setPhase(`Đang tải ${index + 1}/${files.length}: ${file.name}`);
        const assetId = await assessmentApi.uploadMarkingGuide(assessmentId, file);
        const deadline = Date.now() + 180_000;
        for (;;) {
          const status = await assessmentApi.assetStatus(assessmentId, assetId);
          if (status.state === 'sealed') break;
          if (status.state === 'failed' || ['failed', 'paused', 'cancelled'].includes(status.sealState ?? '')) throw new Error(`Xác thực ${file.name} thất bại. Hãy chọn lại file.`);
          if (Date.now() >= deadline) throw new Error(`${file.name} vẫn đang xác thực. Hãy tải lại trang sau ít phút.`);
          await new Promise(resolve => setTimeout(resolve, wait));
        }
        sealed += 1;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tải hướng dẫn chấm thất bại.');
    } finally {
      setDone(old => old + sealed);
      setPhase('');
    }
  }
  return <details className="rounded-lg border border-ui-border bg-ui-card px-4 py-3">
    <summary className="cursor-pointer text-sm font-medium">Không có file Word? Tải hướng dẫn chấm dạng PDF hoặc ảnh</summary>
    <div className="mt-2 space-y-2 text-sm">
    <p className="text-ui-muted-fg">Hệ thống sẽ dựng đáp án nháp từ trang đề có trong bài làm và hướng dẫn chấm này khi bạn bấm "Bắt đầu xử lý". Đáp án nháp luôn chờ bạn duyệt trước khi chấm.</p>
    <form className="flex flex-wrap items-end gap-3" onSubmit={event => {
      event.preventDefault();
      const files = Array.from(input.current?.files ?? []).filter(file => file.size > 0);
      const bad = files.find(file => !guideTypes.includes(file.type) || file.size > limitFor(file));
      if (!files.length) setError('Hãy chọn ít nhất một file.');
      else if (bad) setError(`${bad.name}: chỉ nhận PDF tối đa 50 MB hoặc ảnh JPEG/PNG tối đa 20 MB.`);
      else { void upload(files); if (input.current) input.current.value = ''; }
    }}>
      <label className="flex min-w-56 flex-1 flex-col gap-1.5 text-xs font-medium text-ui-muted-fg">Hướng dẫn chấm (PDF, JPEG hoặc PNG)<input ref={input} name="guide" type="file" multiple accept={guideTypes.join(',')} disabled={!!phase} className="block w-full text-sm text-ui-muted-fg file:mr-3 file:rounded-md file:border file:border-ui-border file:bg-ui-secondary file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ui-fg disabled:opacity-50" /></label>
      <Button disabled={!!phase}>Tải hướng dẫn chấm</Button>
    </form>
    {phase && <p role="status" className="text-ui-muted-fg">{phase}</p>}
    {!!done && !phase && <p role="status">Đã nhận {done} file hướng dẫn chấm.</p>}
    {error && <p role="alert" className="text-ui-destructive">{error}</p>}
    </div>
  </details>;
}

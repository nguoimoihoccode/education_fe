import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { assessmentApi } from '@/api/assessment.api';
import type { AgreementTally } from '@/types/assessment.types';
import { unitsToPoints } from './assessmentScores';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/shadcn';

const percent = (t: Pick<AgreementTally, 'compared' | 'agreed'>) => (t.compared ? `${Math.round((t.agreed / t.compared) * 100)}%` : '—');
const confidenceLabels = { high: 'Cao', medium: 'Trung bình', low: 'Thấp', unknown: 'Không rõ' } as const;

/** Compares the AI's first proposal with what the teacher approved; loaded only when opened. */
export function AiAgreementPanel({ assessmentId }: { assessmentId: string }) {
  const [open, setOpen] = useState(false);
  const report = useQuery({ queryKey: ['assessments', assessmentId, 'ai-agreement'], queryFn: () => assessmentApi.aiAgreement(assessmentId), enabled: open });
  const data = report.data;
  return <details className="rounded-lg border border-ui-border bg-ui-card px-4 py-3" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="cursor-pointer text-sm font-medium">Độ khớp giữa điểm AI đề xuất và điểm giáo viên chốt</summary>
    <div className="mt-2 space-y-2 text-sm">
    {report.isPending && open && <p role="status">Đang tính…</p>}
    {report.isError && <p role="alert">Chưa tính được độ khớp. Vui lòng thử lại.</p>}
    {data && (data.compared === 0
      ? <p>Chưa có câu nào để so sánh. Số liệu xuất hiện khi giáo viên đã duyệt hoặc ghi sổ những bài có câu AI chấm.</p>
      : <>
        <p role="status">Tổng hợp (gồm bài duyệt nguyên điểm AI): Đã so {data.compared} câu trên {data.decidedSubmissions} bài giáo viên đã duyệt: giữ nguyên điểm AI ở {data.agreed} câu ({percent(data)}), lệch trung bình {unitsToPoints(data.meanAbsDiffUnits ?? 0)} điểm mỗi câu.</p>
        {data.reviewedByTeacher && typeof data.approvedAsProposed === 'number' ? <>
          <p>Duyệt nguyên bản AI đề xuất: {data.approvedAsProposed}/{data.decidedSubmissions} bài. Nhóm này chưa có bản sửa do giáo viên lưu.</p>
          {data.reviewedByTeacher.compared > 0
            ? <p>Trong các bản giáo viên đã lưu: so {data.reviewedByTeacher.compared} câu trên {data.reviewedByTeacher.submissions} bài, giữ nguyên điểm AI ở {data.reviewedByTeacher.agreed} câu ({percent(data.reviewedByTeacher)}).</p>
            : <p>Chưa có câu AI có điểm trong các bản giáo viên đã lưu.</p>}
        </> : <p>Chưa có số liệu tách riêng bài duyệt nguyên điểm và bản giáo viên đã lưu.</p>}
        <p>Tỷ lệ giữ nguyên điểm thể hiện mức đồng thuận, không đo trực tiếp độ chính xác của AI. Số liệu này không xác nhận giáo viên đã đối chiếu từng câu với ảnh bài làm.</p>
        <div className="overflow-x-auto rounded-md border border-ui-border"><Table aria-label="Theo mức tin cậy của AI"><TableHeader><TableRow><TableHead>Mức tin cậy AI</TableHead><TableHead>Số câu so</TableHead><TableHead>Giữ nguyên</TableHead><TableHead>Tỉ lệ</TableHead></TableRow></TableHeader><TableBody>
          {(Object.keys(confidenceLabels) as (keyof typeof confidenceLabels)[]).map(key => <TableRow key={key}><TableCell>{confidenceLabels[key]}</TableCell><TableCell>{data.byConfidence[key].compared}</TableCell><TableCell>{data.byConfidence[key].agreed}</TableCell><TableCell>{percent(data.byConfidence[key])}</TableCell></TableRow>)}
        </TableBody></Table></div>
        <div className="overflow-x-auto rounded-md border border-ui-border"><Table aria-label="Theo câu hỏi"><TableHeader><TableRow><TableHead>Câu</TableHead><TableHead>Số bài so</TableHead><TableHead>Giữ nguyên</TableHead><TableHead>Tỉ lệ</TableHead></TableRow></TableHeader><TableBody>
          {data.byQuestion.map(q => <TableRow key={q.questionKey}><TableCell>{q.questionKey}</TableCell><TableCell>{q.compared}</TableCell><TableCell>{q.agreed}</TableCell><TableCell>{percent(q)}</TableCell></TableRow>)}
        </TableBody></Table></div>
      </>)}
    </div>
  </details>;
}

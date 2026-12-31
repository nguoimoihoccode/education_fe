import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { assessmentApi } from '@/api/assessment.api';
import type { GradingCostTally } from '@/types/assessment.types';
import { formatUsd, gradingPartLabel, gradingStageLabel } from '../admin/costFormat';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/shadcn';

const int = (n: number) => n.toLocaleString('vi-VN');
const tokens = (t: Pick<GradingCostTally, 'inputTokens' | 'outputTokens'>) => `${int(t.inputTokens)} / ${int(t.outputTokens)}`;
const unknown = (t: Pick<GradingCostTally, 'unknownCostCalls'>) => (t.unknownCostCalls ? `${int(t.unknownCostCalls)} lượt` : '—');

/** Model spend on this assessment, retries included; loaded only when opened. */
export function AssessmentCostPanel({ assessmentId }: { assessmentId: string }) {
  const [open, setOpen] = useState(false);
  const report = useQuery({ queryKey: ['assessments', assessmentId, 'costs'], queryFn: () => assessmentApi.costs(assessmentId), enabled: open });
  const data = report.data;
  return <details className="rounded-lg border border-ui-border bg-ui-card px-4 py-3" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="cursor-pointer text-sm font-medium">Chi phí chấm bài của đợt này</summary>
    <div className="mt-2 space-y-2 text-sm">
    {report.isPending && open && <p role="status">Đang tính…</p>}
    {report.isError && <p role="alert">Chưa tải được chi phí. Vui lòng thử lại.</p>}
    {data && (data.calls === 0
      ? <p>Đợt này chưa gọi model nào nên chưa phát sinh chi phí.</p>
      : <>
        <p role="status">
          Đã biết {formatUsd(data.knownCostMicros)} qua {int(data.calls)} lượt gọi model (token vào/ra {tokens(data)}).
          {data.unknownCostCalls > 0 && ` Còn ${int(data.unknownCostCalls)} lượt chưa rõ chi phí, tối đa ${formatUsd(data.upperBoundCostMicros)} nếu tính cả phần giữ chỗ.`}
        </p>
        {data.knownCostPerFinalizedMicros !== null
          ? <p>Trung bình {formatUsd(data.knownCostPerFinalizedMicros)} mỗi bài đã ghi sổ ({int(data.finalizedSubmissions)} bài){data.unknownCostCalls > 0 && data.upperBoundCostPerFinalizedMicros !== null ? `, tối đa ${formatUsd(data.upperBoundCostPerFinalizedMicros)}` : ''}.</p>
          : <p>Chưa có bài nào ghi sổ nên chưa tính được chi phí mỗi bài.</p>}
        {data.retries.calls > 0 && <p>Gọi lại sau lỗi: {int(data.retries.calls)} lượt, {formatUsd(data.retries.knownCostMicros)} (đã gồm trong tổng).</p>}
        <div className="overflow-x-auto rounded-md border border-ui-border"><Table aria-label="Chi phí theo vai trò model"><TableHeader><TableRow><TableHead>Vai trò</TableHead><TableHead>Lượt gọi</TableHead><TableHead>Token vào / ra</TableHead><TableHead>Chi phí đã biết</TableHead><TableHead>Chưa rõ</TableHead></TableRow></TableHeader><TableBody>
          {data.byPurpose.map(p => <TableRow key={p.purpose}><TableCell>{gradingPartLabel(p.purpose)}</TableCell><TableCell>{int(p.calls)}</TableCell><TableCell>{tokens(p)}</TableCell><TableCell>{formatUsd(p.knownCostMicros)}</TableCell><TableCell>{unknown(p)}</TableCell></TableRow>)}
        </TableBody></Table></div>
        <div className="overflow-x-auto rounded-md border border-ui-border"><Table aria-label="Chi phí theo bước xử lý"><TableHeader><TableRow><TableHead>Bước</TableHead><TableHead>Lượt gọi</TableHead><TableHead>Token vào / ra</TableHead><TableHead>Chi phí đã biết</TableHead><TableHead>Chưa rõ</TableHead></TableRow></TableHeader><TableBody>
          {data.byStage.map(s => <TableRow key={s.stage}><TableCell>{gradingStageLabel(s.stage)}</TableCell><TableCell>{int(s.calls)}</TableCell><TableCell>{tokens(s)}</TableCell><TableCell>{formatUsd(s.knownCostMicros)}</TableCell><TableCell>{unknown(s)}</TableCell></TableRow>)}
        </TableBody></Table></div>
        <div className="overflow-x-auto rounded-md border border-ui-border"><Table aria-label="Chi phí theo model"><TableHeader><TableRow><TableHead>Model</TableHead><TableHead>Lượt gọi</TableHead><TableHead>Token vào / ra</TableHead><TableHead>Chi phí đã biết</TableHead><TableHead>Chưa rõ</TableHead></TableRow></TableHeader><TableBody>
          {data.byModel.map(m => <TableRow key={`${m.provider}/${m.model}`}><TableCell>{m.model} <small>({m.provider})</small></TableCell><TableCell>{int(m.calls)}</TableCell><TableCell>{tokens(m)}</TableCell><TableCell>{formatUsd(m.knownCostMicros)}</TableCell><TableCell>{unknown(m)}</TableCell></TableRow>)}
        </TableBody></Table></div>
      </>)}
    </div>
  </details>;
}

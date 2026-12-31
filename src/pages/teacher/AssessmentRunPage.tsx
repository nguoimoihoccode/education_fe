import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createColumnHelper, flexRender, getCoreRowModel, getFilteredRowModel, getSortedRowModel,
  useReactTable, type SortingState,
} from '@tanstack/react-table';
import {
  Activity, AlertCircle, ArrowLeft, CheckCircle2, Clock3, Download, FileText, Search, Upload, Users,
} from 'lucide-react';
import { assessmentApi } from '@/api/assessment.api';
import type { Assessment, AssessmentSubmission, FinalizationItem } from '@/types/assessment.types';
import {
  Alert, AlertDescription, Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle,
  Collapsible, CollapsibleContent, CollapsibleTrigger, Empty, EmptyDescription, EmptyHeader, EmptyMedia,
  EmptyTitle, Label, Skeleton, Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
  Tabs, TabsContent, TabsList, TabsTrigger,
} from '@/components/ui/shadcn';
import { usePrivateArtifactUrl } from './usePrivateArtifactUrl';
import { AssessmentClassUpload } from './AssessmentClassUpload';
import { AssessmentExamImport } from './AssessmentExamImport';
import { AssessmentSteps } from './AssessmentStepsNav';
import { ExamPanel } from './AssessmentExamPanels';
import { AiAgreementPanel } from './AiAgreementPanel';
import { AssessmentCostPanel } from './AssessmentCostPanel';
import { assessmentLabel, unitsToPoints } from './assessmentScores';
import { canFinalizeReview } from './assessmentReview';
import { assessmentSteps, type AssessmentStep } from './assessmentSteps';
import { nextAttentionAfter, useAssessmentRun } from './assessmentRunData';
import { AssessmentShortcuts, NativeSelect, StatCard } from './assessmentShared';
import { examAttention, exportErrorMessage, jobFailureMessage, message } from './assessmentMessages';

type RunAction = (action: () => Promise<unknown>, setPending?: (pending: boolean) => void) => Promise<void>;

export default function AssessmentRunPage() {
  const { assessmentId = '' } = useParams();
  return <AssessmentRunView key={assessmentId} id={assessmentId} />;
}

const tabForStep: Record<string, string> = { key: 'exam', upload: 'upload', process: 'upload', review: 'review', publish: 'review' };

function AssessmentRunView({ id }: { id: string }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [submissionPage, setSubmissionPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [uploadingClass, setUploadingClass] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('');
  const [exportId, setExportId] = useState('');
  const [exportFormat, setExportFormat] = useState<'xlsx' | 'pdf'>('xlsx');
  const [downloadUrl, setDownloadUrl] = usePrivateArtifactUrl();
  const [selectedReviewIds, setSelectedReviewIds] = useState<Record<string, string>>({});
  const [outcomes, setOutcomes] = useState<string[]>([]);
  const [processNotice, setProcessNotice] = useState('');
  const [onlyAttention, setOnlyAttention] = useState(false);

  const data = useAssessmentRun(id, submissionPage);
  const { detail, submissions, progress, a, students, rows, writable, canProcess, readyRows, existingStudentIds, jobs, needsExamReview, attentionRows, approvedCount, busyCount } = data;

  const run: RunAction = async (action, setPending = setBusy) => {
    setPending(true); setError('');
    try { await action(); await qc.invalidateQueries({ queryKey: ['assessments'] }); } catch (e) { setError(message(e)); } finally { setPending(false); }
  };
  const runClassUpload = (action: () => Promise<void>) => run(action, setUploadingClass);

  const exportStatus = useQueryWithExport(id, exportId);

  if (!a || !submissions.data) {
    if (detail.isError || submissions.isError) {
      return (
        <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-10">
          <Alert variant="destructive"><AlertDescription>Không tải được đợt chấm. Vui lòng thử lại.</AlertDescription></Alert>
        </main>
      );
    }
    return (
      <main className="mx-auto w-full max-w-6xl space-y-3 px-4 py-8 sm:px-6 lg:px-10">
        <p role="status" className="text-sm text-ui-muted-fg">Đang tải bài…</p>
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-24 w-full" />
      </main>
    );
  }

  const eligible = rows.filter(s => canFinalizeReview(s) && selectedReviewIds[s.id] === s.currentReview?.id);
  const publishedCount = rows.filter(row => row.publication?.state === 'active').length;
  const exportHistory = (a.exports ?? [])
    .filter(exp => exp.id !== exportId)
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
    .filter((exp, index, all) => all.findIndex(other => other.format === exp.format) === index);
  const visibleRows = onlyAttention ? attentionRows : rows;
  const nextAttention = nextAttentionAfter(rows, '');
  const steps = assessmentSteps(a, rows);
  const defaultTab = tabForStep[steps.find(step => step.state === 'current')?.id ?? ''] ?? 'review';
  const activeTab = tab || defaultTab;
  const openSubmission = (submissionId: string) => navigate(`/teaching/assessments/${id}/submissions/${submissionId}`);
  const onStep = (step: AssessmentStep) => setTab(tabForStep[step.id] ?? 'review');

  async function finalize() {
    const items: FinalizationItem[] = eligible.slice(0, 50).map(s => ({
      submissionId: s.id, expectedInputRevision: s.inputRevision, expectedReviewRevisionId: s.currentReview!.id,
      expectedReviewHash: s.currentReview!.contentHash, expectedContextRevision: a!.contextRevision,
      expectedPublicationRevision: s.publication?.revision ?? null,
      identityAcknowledgement: { studentId: s.studentId!, expectedIdentityRevision: s.identityRevision },
    }));
    const result = await assessmentApi.finalize(id, items, crypto.randomUUID());
    setOutcomes(result.items.map(item => `${rows.find(s => s.id === item.submissionId)?.displayName || 'Bài nộp'}: ${({ finalized: 'Đã ghi sổ điểm', already_finalized: 'Đã ghi sổ trước đó', blocked: 'Cần xử lý thêm', conflict: 'Dữ liệu đã thay đổi', not_found: 'Không tìm thấy bài' } as Record<string, string>)[item.outcome] || item.outcome}${item.message ? ` — ${item.message}` : ''}`));
    setSelectedReviewIds({});
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 pb-16 sm:px-6 lg:px-10">
      <div className="mb-3">
        <Button asChild variant="ghost" size="sm" className="-ml-2 text-ui-muted-fg"><Link to="/teaching/assessments"><ArrowLeft aria-hidden="true" />Đợt chấm</Link></Button>
      </div>
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-ui-primary">Đợt chấm</span>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{a.title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {a.archivedAt ? <Badge variant="secondary">Đã lưu trữ</Badge> : a.pilotState === 'paused' ? <Badge variant="warning">Đang tạm dừng</Badge> : <Badge variant="success">Đang hoạt động</Badge>}
        </div>
      </header>

      <div className="space-y-3">
        {error && (
          <Alert variant="destructive">
            <AlertCircle aria-hidden="true" />
            <AlertDescription className="flex w-full items-start justify-between gap-3">
              <span>{error}</span>
              <Button variant="ghost" size="sm" onClick={() => setError('')}>Đóng</Button>
            </AlertDescription>
          </Alert>
        )}
        {!writable && <Alert><AlertDescription>Đợt chấm đã lưu trữ — chỉ xem.</AlertDescription></Alert>}
        {writable && a.pilotState === 'paused' && (
          <Alert variant="warning" role="status">
            <AlertDescription>Chấm bài tự động của lớp × môn này đang tạm dừng. Bạn vẫn sửa đáp án nháp, duyệt điểm đã có, rút điểm khỏi sổ và tải các báo cáo đã xuất.</AlertDescription>
          </Alert>
        )}
        {(detail.isError || submissions.isError) && <Alert variant="destructive"><AlertDescription>Chưa cập nhật được đợt chấm. Bạn vẫn có thể tiếp tục chuẩn bị nhóm ảnh.</AlertDescription></Alert>}
        {progress.isError && <Alert variant="warning"><AlertDescription>Chưa tải được tiến độ; dữ liệu hiển thị có thể chưa cập nhật.</AlertDescription></Alert>}
      </div>

      <div className="my-4">
        <AssessmentSteps steps={steps} onSelect={onStep} />
      </div>

      <Card className="mb-4 gap-2 py-3">
        <CardContent className="space-y-1.5 px-4 text-xs text-ui-muted-fg">
          <p role="status" className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Activity className="size-3.5 shrink-0" aria-hidden="true" />
            {Object.entries(progress.data?.counts || {}).map(([stage, count]) => `${assessmentLabel(stage)}: ${count}`).join(' · ') || 'Chưa có tiến độ xử lý'}
          </p>
          {progress.data?.warnings?.map((w, i) => <p key={i}>{w}</p>)}
          {jobs.filter(j => ['failed', 'paused'].includes(j.state) && j.stage !== 'template' && !j.lastErrorCode?.startsWith('pilot_') && !examAttention[j.lastErrorCode ?? '']).map(j => (
            <div key={j.id} className="flex flex-wrap items-center gap-2 text-sm text-ui-fg">
              <span>Xử lý thất bại: {jobFailureMessage(j.lastErrorCode)}</span>
              {writable && a.capabilities.canProcess && <Button variant="outline" size="sm" disabled={busy} onClick={() => void run(() => assessmentApi.retry(id, j.id))}>Thử lại công việc</Button>}
            </div>
          ))}
        </CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={setTab}>
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="exam">Đề và đáp án</TabsTrigger>
          <TabsTrigger value="upload">Tải bài</TabsTrigger>
          <TabsTrigger value="review">Bài học sinh{attentionRows.length > 0 && <Badge variant="warning">{attentionRows.length}</Badge>}</TabsTrigger>
        </TabsList>

        <TabsContent value="exam" className="space-y-4 pt-3">
          <div className="flex items-center gap-2">
            <h2 id="assessment-step-key" className="text-lg font-semibold tracking-tight">Đề và đáp án theo mã đề</h2>
          </div>
          {(canProcess || !!a.examImports?.length) && <AssessmentExamImport assessmentId={id} imports={a.examImports ?? []} editable={canProcess} />}
          {!a.examVersions?.length && (
            <Empty className="rounded-lg border border-dashed border-ui-border bg-ui-card py-10">
              <EmptyHeader>
                <EmptyMedia variant="icon"><FileText aria-hidden="true" /></EmptyMedia>
                <EmptyTitle>Chưa có đáp án để duyệt</EmptyTitle>
                <EmptyDescription>Chưa có đáp án để duyệt. Bạn có thể nhập file Word hoặc tải nhóm bài có đủ trang đề.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          {a.examVersions?.map(version => <ExamPanel key={version.id} assessment={a} version={version} busy={busy} run={run} />)}
        </TabsContent>

        <TabsContent value="upload" className="space-y-4 pt-3">
          <h2 id="assessment-step-upload" className="text-lg font-semibold tracking-tight">Tải bài làm</h2>
          {writable && a.capabilities.canProcess ? (
            <>
              <AssessmentClassUpload assessmentId={id} roster={students} existingStudentIds={existingStudentIds} run={runClassUpload} busy={busy || uploadingClass} />
              <Card className="gap-2 py-4">
                <Collapsible>
                  <CardHeader className="flex flex-row items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <CardTitle className="flex items-center gap-2 text-sm"><Upload className="size-4" aria-hidden="true" />Tải một nhóm riêng</CardTitle>
                      <CardDescription>Dành cho một bài lẻ hoặc khi chưa xác định học sinh.</CardDescription>
                    </div>
                    <CollapsibleTrigger asChild><Button type="button" variant="outline" size="sm">Mở form</Button></CollapsibleTrigger>
                  </CardHeader>
                  <CollapsibleContent>
                    <CardContent>
                      <form
                        className="grid gap-3 sm:grid-cols-2"
                        onSubmit={e => {
                          e.preventDefault();
                          const form = e.currentTarget;
                          const formData = new FormData(form);
                          const files = formData.getAll('files').filter((f): f is File => f instanceof File && f.size > 0);
                          void run(async () => {
                            const student = Number(formData.get('student'));
                            const s = await assessmentApi.createSubmission(id, student || undefined);
                            for (const file of files) await assessmentApi.upload(id, s.id, file);
                            form.reset();
                          });
                        }}
                      >
                        <div className="space-y-1.5">
                          <Label htmlFor="assessment-group-student">Học sinh của nhóm bài</Label>
                          <NativeSelect id="assessment-group-student" name="student">
                            <option value="">Xác định sau khi đọc bài</option>
                            {students.map(s => <option key={s.id} value={s.id}>{s.displayName}{s.studentCode ? ` — ${s.studentCode}` : ''}</option>)}
                          </NativeSelect>
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="assessment-group-files">Ảnh hoặc PDF cùng một bài học sinh</Label>
                          <input id="assessment-group-files" type="file" name="files" accept="image/jpeg,image/png,application/pdf" multiple required className="block w-full text-sm text-ui-muted-fg file:mr-3 file:rounded-md file:border file:border-ui-border file:bg-ui-secondary file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ui-fg" />
                        </div>
                        <div className="sm:col-span-2">
                          <Button disabled={busy || uploadingClass}>Tải nhóm bài</Button>
                        </div>
                      </form>
                    </CardContent>
                  </CollapsibleContent>
                </Collapsible>
              </Card>
              <Card className="gap-3 py-4">
                <CardContent className="flex flex-wrap items-center justify-between gap-3 px-4">
                  <p className="text-sm text-ui-muted-fg">{readyRows.length} bài sẵn sàng xử lý trên trang này. Các bài còn thiếu file hoặc đang xác thực sẽ chờ.</p>
                  <Button
                    id="assessment-step-process"
                    disabled={busy || readyRows.length === 0}
                    onClick={() => void run(async () => {
                      setProcessNotice('');
                      const result = await assessmentApi.process(id, readyRows);
                      if (result?.skipped?.length) setProcessNotice(`${result.skipped.length} bài vừa thay đổi hoặc chưa sẵn sàng. Hệ thống đã đưa các bài còn lại vào hàng đợi.`);
                    })}
                  >Bắt đầu xử lý</Button>
                </CardContent>
                {processNotice && <CardContent className="px-4"><p role="status" className="text-sm">{processNotice}</p></CardContent>}
              </Card>
            </>
          ) : (
            <Alert><AlertDescription>{!writable ? 'Đợt chấm đã lưu trữ nên không thể tải thêm bài.' : 'Phạm vi đang tạm dừng nên chưa thể tải bài hoặc bắt đầu xử lý mới.'}</AlertDescription></Alert>
          )}
        </TabsContent>

        <TabsContent value="review" className="space-y-4 pt-3">
          <h2 id="assessment-step-review" className="text-lg font-semibold tracking-tight">Bài học sinh</h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" aria-hidden="true">
            <StatCard icon={<Users className="size-4" />} label="Tổng bài" value={rows.length} />
            <StatCard icon={<AlertCircle className="size-4" />} label="Cần xem" value={attentionRows.length} />
            <StatCard icon={<CheckCircle2 className="size-4" />} label="Đã duyệt" value={approvedCount} />
            <StatCard icon={<Clock3 className="size-4" />} label="Đang xử lý" value={busyCount} />
          </div>
          <Card className="gap-2 py-3">
            <CardContent className="flex flex-wrap items-center gap-3 px-4" role="group" aria-label="Tổng quan lớp">
              <p role="status" className="text-sm text-ui-muted-fg">{rows.length} bài · {attentionRows.length} cần xem · {approvedCount} đã duyệt · {busyCount} đang xử lý</p>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-ui-primary" checked={onlyAttention} onChange={e => setOnlyAttention(e.target.checked)} />
                Chỉ hiện bài cần xem
              </label>
              <Button type="button" variant="outline" size="sm" disabled={!attentionRows.length} onClick={() => nextAttention && openSubmission(nextAttention)} aria-keyshortcuts="N">Bài tiếp theo cần xem</Button>
              <small className="text-xs text-ui-muted-fg">Phím tắt: N</small>
              <AssessmentShortcuts nextAttentionId={nextAttention} onOpen={openSubmission} />
            </CardContent>
          </Card>

          {!!needsExamReview.size && (
            <Card className="gap-2 border-amber-500/50 py-4">
              <CardHeader><CardTitle className="text-sm">Cần xử lý mã đề</CardTitle></CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  {Array.from(needsExamReview, ([submissionId, { id: jobId, code }]) => (
                    <li key={submissionId} className="flex flex-wrap items-center gap-2">
                      <strong>{rows.find(row => row.id === submissionId)?.displayName || 'Bài học sinh'}</strong>
                      <span className="text-ui-muted-fg">· {examAttention[code]}</span>
                      <Button type="button" variant="outline" size="sm" onClick={() => openSubmission(submissionId)}>Mở ảnh và kiểm tra</Button>
                      {writable && a.capabilities.canProcess && code === 'exam_import_pending' && (
                        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void run(() => assessmentApi.retry(id, jobId))}>Thử lại sau khi duyệt đề</Button>
                      )}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          <SubmissionsTable assessment={a} rows={visibleRows} selectedReviewIds={selectedReviewIds} setSelectedReviewIds={setSelectedReviewIds} writable={writable} onOpen={openSubmission} />

          {submissions.data.total > 100 && (
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" disabled={submissionPage === 1} onClick={() => setSubmissionPage(p => p - 1)}>Trang bài trước</Button>
              <span className="text-xs text-ui-muted-fg">Trang {submissionPage}</span>
              <Button type="button" variant="outline" size="sm" disabled={submissionPage * 100 >= submissions.data.total} onClick={() => setSubmissionPage(p => p + 1)}>Trang bài tiếp</Button>
            </div>
          )}

          {writable && a.capabilities.canFinalize && (
            <Card className="gap-3 py-4">
              <CardHeader className="gap-0.5">
                <CardTitle className="text-sm">Chốt điểm vào sổ</CardTitle>
                <CardDescription>Chỉ những bài đã được giáo viên duyệt riêng mới được ghi sổ điểm.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center gap-3 px-4">
                <Button type="button" variant="outline" disabled={busy} onClick={() => setSelectedReviewIds(Object.fromEntries(rows.filter(canFinalizeReview).map(s => [s.id, s.currentReview!.id])))}>Chọn các bài đã duyệt trên trang</Button>
                <Button id="assessment-step-publish" disabled={busy || !eligible.length} onClick={() => void run(finalize)}>Chốt {Math.min(eligible.length, 50)} bài đã kiểm tra vào sổ điểm</Button>
              </CardContent>
              {!!outcomes.length && <CardContent className="space-y-1 px-4">{outcomes.map((o, i) => <p role="status" key={i} className="text-sm">{o}</p>)}</CardContent>}
            </Card>
          )}

          <Card className="gap-3 py-4">
            <CardHeader className="gap-0.5">
              <CardTitle className="flex items-center gap-2 text-sm"><Download className="size-4" aria-hidden="true" />Xuất báo cáo điểm đã công bố</CardTitle>
              <CardDescription>Tải bảng điểm đã chốt dưới dạng Excel hoặc PDF.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2 px-4">
              {canProcess && (['xlsx', 'pdf'] as const).map(format => (
                <Button key={format} type="button" variant="outline" size="sm" disabled={busy || publishedCount === 0} onClick={() => void run(async () => { setExportFormat(format); const result = await assessmentApi.requestExport(id, format); setExportId(result.exportId); setDownloadUrl(''); })}>
                  Xuất {format === 'xlsx' ? 'Excel' : 'PDF'} điểm đã công bố
                </Button>
              ))}
              {canProcess && publishedCount === 0 && (
                <p className="text-xs text-ui-muted-fg">Chưa có bài nào được chốt vào sổ điểm — hãy chốt bài trước khi xuất báo cáo.</p>
              )}
              {exportId && exportStatus.data?.state !== 'completed' && exportStatus.data?.state !== 'failed' && <span role="status" className="text-xs text-ui-muted-fg">Đang chuẩn bị báo cáo…</span>}
              {exportId && exportStatus.data?.state === 'failed' && (
                <Alert variant="destructive" role="alert" className="w-full">
                  <AlertCircle aria-hidden="true" />
                  <AlertDescription className="flex w-full flex-wrap items-center justify-between gap-2">
                    <span>Không tạo được báo cáo {exportFormat === 'pdf' ? 'PDF' : 'Excel'}: {exportErrorMessage(exportStatus.data.errorCode)}</span>
                    <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void run(async () => { const result = await assessmentApi.requestExport(id, exportFormat); setExportId(result.exportId); setDownloadUrl(''); })}>Thử lại</Button>
                  </AlertDescription>
                </Alert>
              )}
              {exportStatus.data?.state === 'completed' && <Button type="button" variant="outline" size="sm" onClick={() => void run(async () => setDownloadUrl((await assessmentApi.exportAccess(id, exportId)).url))}>Lấy liên kết tải báo cáo</Button>}
              {exportHistory.map(exp => (
                <Button key={exp.id} type="button" variant="outline" size="sm" disabled={busy} onClick={() => void run(async () => setDownloadUrl((await assessmentApi.exportAccess(id, exp.id)).url))}>
                  Lấy liên kết tải {exp.format === 'xlsx' ? 'Excel' : 'PDF'} đã xuất
                </Button>
              ))}
              {downloadUrl && <a className="inline-flex items-center gap-1 text-sm font-medium text-ui-primary underline-offset-4 hover:underline" href={downloadUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"><Download className="size-4" aria-hidden="true" />Tải báo cáo</a>}
            </CardContent>
          </Card>

          <AiAgreementPanel assessmentId={id} />
          <AssessmentCostPanel assessmentId={id} />
        </TabsContent>
      </Tabs>
    </main>
  );
}

/** Export status query; kept in a tiny hook so the run view's hook order stays flat. */
function useQueryWithExport(id: string, exportId: string) {
  return useQuery({
    queryKey: ['assessments', id, 'export', exportId],
    queryFn: () => assessmentApi.exportStatus(id, exportId),
    enabled: !!exportId,
    refetchInterval: query => (query.state.data?.state === 'completed' || query.state.data?.state === 'failed' ? false : 3000),
  });
}

function SubmissionsTable({ assessment: a, rows, selectedReviewIds, setSelectedReviewIds, writable, onOpen }: {
  assessment: Assessment;
  rows: AssessmentSubmission[];
  selectedReviewIds: Record<string, string>;
  setSelectedReviewIds: (updater: (old: Record<string, string>) => Record<string, string>) => void;
  writable: boolean;
  onOpen: (id: string) => void;
}) {
  const [filter, setFilter] = useState('');
  const [sorting, setSorting] = useState<SortingState>([]);
  const helper = createColumnHelper<AssessmentSubmission>();
  const columns = [
    helper.accessor('id', { id: 'select', header: 'Chọn chốt', enableSorting: false }),
    helper.accessor(s => s.displayName || '', { id: 'student', header: 'Học sinh' }),
    helper.accessor(s => s.processingState || '', { id: 'status', header: 'Trạng thái' }),
    helper.accessor(s => s.currentReview?.earnedUnits ?? -1, { id: 'score', header: 'Điểm đã đánh giá' }),
    helper.display({ id: 'actions', header: 'Kiểm tra', enableSorting: false }),
  ];
  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting, globalFilter: filter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setFilter,
    globalFilterFn: (row, _columnId, value) => String(row.original.displayName || '').toLowerCase().includes(String(value).toLowerCase()),
    getRowId: row => row.id,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });
  function cellContent(s: AssessmentSubmission, columnId: string): ReactNode {
    if (columnId === 'select') {
      return <input type="checkbox" className="size-4 accent-ui-primary" aria-label={`Chọn bài của ${s.displayName || 'học sinh chưa xác định'}`} disabled={!writable || !a.capabilities.canFinalize || !canFinalizeReview(s)} checked={!!s.currentReview && selectedReviewIds[s.id] === s.currentReview.id} onChange={e => setSelectedReviewIds(old => { const next = { ...old }; if (e.target.checked && s.currentReview) next[s.id] = s.currentReview.id; else delete next[s.id]; return next; })} />;
    }
    if (columnId === 'student') return <div className="flex flex-col gap-0.5"><strong className="font-medium">{s.displayName || 'Chưa xác định'}</strong><small className="text-xs text-ui-muted-fg">{assessmentLabel(s.identityState)}</small></div>;
    if (columnId === 'status') {
      const text = s.processingState === 'idle' && s.uploadReady === false ? 'Chờ tải hoặc xác thực file' : assessmentLabel(s.processingState);
      const variant = s.publication?.state === 'active' ? 'success' : s.processingState === 'idle' && s.uploadReady === false ? 'warning' : 'secondary';
      return <Badge variant={variant}>{text}</Badge>;
    }
    if (columnId === 'score') {
      return <div className="flex flex-col gap-0.5"><strong className="font-medium">{s.currentReview?.earnedUnits == null ? 'Chưa có kết quả' : `${unitsToPoints(s.currentReview.earnedUnits)}/${unitsToPoints(a.maxScoreUnits)}${s.currentReview.ungradedMaxUnits ? ' (chưa đầy đủ)' : ''}`}</strong>{s.publication?.state === 'active' && <p className="text-xs text-ui-muted-fg">Đã ghi sổ điểm</p>}</div>;
    }
    return <div className="flex flex-col items-start gap-1"><Button type="button" variant="outline" size="sm" onClick={() => onOpen(s.id)}>Mở bài</Button>{s.reviewApproved && <p className="text-xs text-ui-muted-fg">Đã duyệt bản hiện tại</p>}</div>;
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 rounded-md border border-ui-input bg-ui-bg px-2.5 sm:w-72">
          <Search className="size-4 text-ui-muted-fg" aria-hidden="true" />
          <input type="search" aria-label="Tìm học sinh trong đợt" placeholder="Tìm học sinh theo tên…" value={filter} onChange={e => setFilter(e.target.value)} className="h-9 w-full bg-transparent text-sm text-ui-fg outline-none placeholder:text-ui-muted-fg" />
        </label>
        <span className="text-xs text-ui-muted-fg">Bấm tên cột để sắp xếp</span>
      </div>
      <div className="overflow-hidden rounded-lg border border-ui-border bg-ui-card">
        <Table aria-label="Danh sách bài học sinh">
          <TableHeader>
            {table.getHeaderGroups().map(group => (
              <TableRow key={group.id}>
                {group.headers.map(header => {
                  const sorted = header.column.getIsSorted();
                  return (
                    <TableHead key={header.id} aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'}>
                      {header.column.getCanSort() ? (
                        <button type="button" className="inline-flex items-center gap-1 text-xs font-semibold text-ui-muted-fg hover:text-ui-fg" aria-label={`Sắp xếp theo ${String(header.column.columnDef.header)}`} onClick={header.column.getToggleSortingHandler()}>
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          <span aria-hidden="true" className="text-[0.7rem]">{sorted === 'asc' ? '↑' : sorted === 'desc' ? '↓' : '↕'}</span>
                        </button>
                      ) : flexRender(header.column.columnDef.header, header.getContext())}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? table.getRowModel().rows.map(row => (
              <TableRow key={row.original.id}>
                {row.getVisibleCells().map(cell => <TableCell key={cell.column.id}>{cellContent(row.original, cell.column.id)}</TableCell>)}
              </TableRow>
            )) : (
              <TableRow><TableCell colSpan={5} className="py-6 text-center text-ui-muted-fg">Không có bài phù hợp với bộ lọc.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

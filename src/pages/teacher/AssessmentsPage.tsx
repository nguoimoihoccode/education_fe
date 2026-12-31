import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle, ArrowRight, CheckCircle2, ClipboardCheck, FileText, Plus, ScanLine, Sparkles, Upload,
} from 'lucide-react';
import { assessmentApi } from '@/api/assessment.api';
import type { Assessment } from '@/types/assessment.types';
import {
  Alert, AlertDescription, Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle,
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Empty,
  EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, Input, Label, Skeleton, Table, TableBody,
  TableCaption, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/shadcn';
import { pointsToUnits } from './assessmentScores';
import { NativeSelect } from './assessmentShared';
import { message } from './assessmentMessages';

const CREATE_FIELDS: {
  name: string; label: string; type?: string; options?: [string, string][];
  defaultValue?: string; min?: string; max?: string; step?: string; required?: boolean;
}[] = [
  { name: 'date', label: 'Ngày kiểm tra', type: 'date', required: true },
  { name: 'term', label: 'Học kỳ', options: [['1', 'Học kỳ 1'], ['2', 'Học kỳ 2']] },
  { name: 'type', label: 'Loại kiểm tra', options: [['15min', '15 phút'], ['45min', '45 phút'], ['oral', 'Thường xuyên'], ['final', 'Cuối kỳ']] },
  { name: 'coefficient', label: 'Hệ số', options: [['1', '1'], ['2', '2']] },
  { name: 'max', label: 'Tổng điểm', type: 'number', defaultValue: '10', min: '0.001', max: '1000', step: '0.001', required: true },
];

export default function AssessmentsPage() {
  const context = useQuery({ queryKey: ['assessments', 'context'], queryFn: assessmentApi.context, retry: false });
  const [listPage, setListPage] = useState(1);
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const legacyRun = searchParams.get('run') ?? '';
  const legacySubmission = searchParams.get('submission') ?? '';
  const list = useQuery({ queryKey: ['assessments', 'list', classId, subjectId, listPage], queryFn: () => assessmentApi.list(classId, subjectId, listPage), enabled: !!context.data?.enabled });
  const selectedClass = context.data?.classes.find(c => c.id === classId);
  const selectedSubject = selectedClass?.subjects.find(s => s.id === subjectId);
  const canCreateSelected = selectedSubject?.capabilities?.canCreate ?? context.data?.capabilities.canCreate;
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await action(); await qc.invalidateQueries({ queryKey: ['assessments'] }); } catch (e) { setError(message(e)); } finally { setBusy(false); }
  };

  // Old bookmarks (?run=…&submission=…) land on the route-based pages.
  if (legacyRun) {
    return <Navigate replace to={`/teaching/assessments/${legacyRun}${legacySubmission ? `/submissions/${legacySubmission}` : ''}`} />;
  }
  if (context.isPending) {
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-10">
        <p role="status" className="text-sm text-ui-muted-fg">Đang tải lớp và môn được phân công…</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-32 w-full" /><Skeleton className="h-32 w-full" /><Skeleton className="h-32 w-full" />
        </div>
      </main>
    );
  }
  if (!context.data) {
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-10">
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription className="flex flex-wrap items-center gap-3">
            <span>Không tải được chức năng chấm bài.</span>
            <Button variant="outline" size="sm" onClick={() => void context.refetch()}>Thử lại</Button>
          </AlertDescription>
        </Alert>
      </main>
    );
  }
  if (!context.data.enabled) return <AssessmentPreview />;

  const openRun = (a: Assessment) => navigate(`/teaching/assessments/${a.id}`);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 pb-16 sm:px-6 lg:px-10">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-1.5">
          <span className="text-xs font-semibold uppercase tracking-wider text-ui-primary">Đánh giá bài làm</span>
          <h1 className="text-3xl font-semibold tracking-tight">Chấm bài AI</h1>
          <p className="text-sm text-ui-muted-fg">Chọn lớp, môn rồi tải bài theo từng học sinh. AI đề xuất điểm, giáo viên duyệt đáp án và kết quả trước khi ghi sổ điểm.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {context.data.capabilities.canCreate && (
            <Button type="button" onClick={() => setCreateOpen(true)}>
              <Plus aria-hidden="true" />Tạo đợt chấm mới
            </Button>
          )}
          <Badge variant="success"><CheckCircle2 aria-hidden="true" />Đã kết nối</Badge>
        </div>
      </header>

      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertCircle aria-hidden="true" />
          <AlertDescription className="flex w-full items-start justify-between gap-3">
            <span>{error}</span>
            <Button variant="ghost" size="sm" onClick={() => setError('')}>Đóng</Button>
          </AlertDescription>
        </Alert>
      )}

      <Card className="mb-6" aria-label="Chọn lớp và môn">
        <CardHeader className="flex flex-row items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-ui-border bg-ui-muted text-ui-primary" aria-hidden="true"><ClipboardCheck className="size-4" /></span>
          <div className="space-y-0.5">
            <CardTitle className="text-base">Lớp và môn</CardTitle>
            <CardDescription>Chọn phạm vi cần chấm bài. Danh sách bên dưới chỉ hiện đợt chấm thuộc phạm vi này.</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="assessment-class-filter">Lớp</Label>
              <NativeSelect id="assessment-class-filter" value={classId} onChange={e => { setClassId(e.target.value); setSubjectId(''); setListPage(1); }}>
                <option value="">Tất cả lớp</option>
                {context.data.classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="assessment-subject-filter">Môn</Label>
              <NativeSelect id="assessment-subject-filter" value={subjectId} onChange={e => { setSubjectId(e.target.value); setListPage(1); }}>
                <option value="">Chọn môn</option>
                {selectedClass?.subjects.map(s => <option key={s.id} value={s.id}>{s.name}{s.pilotState === 'closed' ? ' (chưa mở)' : s.pilotState === 'paused' ? ' (tạm dừng)' : ''}</option>)}
              </NativeSelect>
            </div>
          </div>
          {context.data.classes.length === 0 && (
            <Alert variant="warning" role="status">
              <AlertDescription>Tài khoản chưa có lớp/môn được phân công. Quản trị trường cần gán lớp, môn và mở thí điểm trước khi tạo đợt chấm.</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <section aria-label="Danh sách đợt chấm" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold tracking-tight">Đợt chấm</h2>
            {list.data && <Badge variant="secondary">{list.data.total}</Badge>}
          </div>
          {list.data && list.data.total > 0 && <span className="hidden text-xs text-ui-muted-fg sm:block">Chọn một đợt để tải bài và duyệt kết quả</span>}
        </div>

        {list.isError ? (
          <Alert variant="destructive"><AlertDescription>Không tải được danh sách đợt chấm.</AlertDescription></Alert>
        ) : list.isPending ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <p role="status" className="sr-only">Đang tải danh sách đợt chấm…</p>
            <Skeleton className="h-36 w-full" /><Skeleton className="h-36 w-full" /><Skeleton className="h-36 w-full" />
          </div>
        ) : list.data?.items.length ? (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.data.items.map(a => {
              const paused = a.pilotState === 'paused';
              const archived = !!a.archivedAt;
              return (
                <li key={a.id}>
                  <button
                    type="button"
                    aria-label={a.title}
                    title={a.title}
                    disabled={busy}
                    onClick={() => openRun(a)}
                    className="group flex h-full w-full flex-col gap-3 rounded-lg border border-ui-border bg-ui-card p-4 text-left text-ui-card-fg transition-colors outline-none hover:border-ui-primary/60 hover:bg-ui-accent focus-visible:ring-2 focus-visible:ring-ui-ring/50 disabled:opacity-50"
                  >
                    <span className="flex w-full items-start justify-between gap-2">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-ui-border bg-ui-muted text-ui-primary" aria-hidden="true"><FileText className="size-4" /></span>
                      <Badge variant={archived ? 'secondary' : paused ? 'warning' : 'success'}>
                        {archived ? 'Đã lưu trữ' : paused ? 'Đang tạm dừng' : 'Đang hoạt động'}
                      </Badge>
                    </span>
                    <span className="block w-full space-y-1">
                      <strong className="block text-base font-semibold leading-snug">{a.title}</strong>
                      <span className="block text-xs text-ui-muted-fg">Mở đợt chấm để xem đề, tải bài và duyệt kết quả</span>
                    </span>
                    <span className="mt-auto flex w-full items-center justify-between border-t border-ui-border pt-3 text-xs font-medium text-ui-primary">
                      <span>Mở đợt chấm</span>
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty className="rounded-lg border border-dashed border-ui-border bg-ui-card py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon"><FileText aria-hidden="true" /></EmptyMedia>
              <EmptyTitle>Chưa có đợt chấm nào</EmptyTitle>
              <EmptyDescription>Chưa có đợt chấm nào trong phạm vi đã chọn. Chọn lớp và môn rồi tạo đợt chấm đầu tiên.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {list.data && list.data.total > 100 && (
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" disabled={listPage === 1} onClick={() => setListPage(p => p - 1)}>Đợt chấm trước</Button>
            <span className="text-xs text-ui-muted-fg">Trang {listPage}</span>
            <Button type="button" variant="outline" size="sm" disabled={listPage * 100 >= list.data.total} onClick={() => setListPage(p => p + 1)}>Đợt chấm tiếp</Button>
          </div>
        )}
      </section>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Tạo đợt chấm mới</DialogTitle>
            <DialogDescription>Thiết lập nhanh một đợt chấm cho lớp và môn đã chọn.</DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={e => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              void run(async () => {
                const created = await assessmentApi.create({
                  title: String(data.get('title')),
                  classId,
                  subjectId,
                  academicYearId: selectedClass!.academicYearId,
                  examDate: String(data.get('date')),
                  term: Number(data.get('term')),
                  testType: String(data.get('type')),
                  coefficient: Number(data.get('coefficient')),
                  maxScoreUnits: pointsToUnits(Number(data.get('max'))),
                });
                setCreateOpen(false);
                navigate(`/teaching/assessments/${created.id}`);
              });
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="assessment-create-title">Tên đợt chấm</Label>
              <Input id="assessment-create-title" name="title" required maxLength={200} placeholder="VD: Kiểm tra Công nghệ 8 – giữa kỳ" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {CREATE_FIELDS.map(field => (
                <div key={field.name} className={field.name === 'date' ? 'space-y-1.5 sm:col-span-2' : 'space-y-1.5'}>
                  <Label htmlFor={`assessment-create-${field.name}`}>{field.label}</Label>
                  {field.options ? (
                    <NativeSelect id={`assessment-create-${field.name}`} name={field.name}>
                      {field.options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                    </NativeSelect>
                  ) : (
                    <Input id={`assessment-create-${field.name}`} name={field.name} type={field.type ?? 'text'} defaultValue={field.defaultValue} min={field.min} max={field.max} step={field.step} required={field.required} />
                  )}
                </div>
              ))}
            </div>
            {classId && subjectId && !canCreateSelected && (
              <p role="status" className="text-sm text-ui-muted-fg">
                {selectedSubject?.pilotState === 'paused'
                  ? 'Môn này đang tạm dừng tạo đợt chấm mới; bạn vẫn xem và duyệt các đợt chấm đã tạo bên dưới.'
                  : 'Lớp và môn này chưa mở thí điểm chấm bài tự động.'}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Huỷ</Button>
              <Button type="submit" disabled={busy || !classId || !subjectId || !canCreateSelected}>Tạo đợt chấm</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}

const PREVIEW_STEPS = [
  { icon: <Plus className="size-4" />, title: 'Tạo đợt chấm', body: 'Chọn từng học sinh, chụp hoặc thêm ảnh/PDF có cả đề và bài làm, rồi tải các nhóm của cả lớp.' },
  { icon: <ScanLine className="size-4" />, title: 'Chấm theo mã đề', body: 'Nếu có file Word đề và đáp án, tải một file cho mỗi mã đề rồi duyệt bản nháp một lần. Hệ thống đối chiếu nội dung trước khi áp đáp án.' },
  { icon: <Sparkles className="size-4" />, title: 'Kiểm tra và chốt', body: 'Xem các câu cần kiểm tra, bổ sung trang nếu thiếu và chốt những bài đủ điều kiện vào sổ điểm.' },
];

function AssessmentPreview() {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-10">
      <header className="space-y-1.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-ui-primary">Đánh giá bài làm</span>
        <h1 className="text-3xl font-semibold tracking-tight">Chấm bài AI</h1>
        <p className="max-w-2xl text-sm text-ui-muted-fg">Bản xem trước quy trình chấm bài với dữ liệu minh họa. Các thao tác thật sẽ khả dụng khi kho lưu trữ và dịch vụ AI sẵn sàng.</p>
      </header>

      <Card>
        <CardHeader className="flex flex-row items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-ui-border bg-ui-muted text-ui-primary" aria-hidden="true"><Upload className="size-4" /></span>
          <div className="space-y-0.5">
            <CardTitle className="text-base"><h2>Xem trước quy trình chấm bài</h2></CardTitle>
            <CardDescription>Đây là bản xem trước với dữ liệu minh họa. Các thao tác thật sẽ khả dụng khi kho lưu trữ và dịch vụ AI sẵn sàng.</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <ol className="grid gap-3 sm:grid-cols-3">
            {PREVIEW_STEPS.map((step, index) => (
              <li key={step.title} className="rounded-lg border border-ui-border bg-ui-bg p-4">
                <div className="mb-2 flex items-center gap-2">
                  <span className="grid size-7 place-items-center rounded-md border border-ui-border bg-ui-muted text-ui-primary" aria-hidden="true">{step.icon}</span>
                  <strong className="text-sm">{index + 1}. {step.title}</strong>
                </div>
                <p className="text-xs leading-relaxed text-ui-muted-fg">{step.body}</p>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled>Tạo đợt chấm</Button>
            <Button type="button" variant="outline" disabled>Nhập đề và đáp án Word</Button>
            <Button type="button" variant="outline" disabled>Tải nhóm bài</Button>
            <Button type="button" variant="outline" disabled>Chấm bài</Button>
            <Button type="button" variant="outline" disabled>Chốt vào sổ điểm</Button>
          </div>
        </CardContent>
      </Card>

      <div className="overflow-hidden rounded-lg border border-ui-border bg-ui-card">
        <Table>
          <TableCaption>Kết quả minh họa</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Bài</TableHead><TableHead scope="col">Mã đề</TableHead><TableHead scope="col">Điểm đề xuất</TableHead><TableHead scope="col">Trạng thái</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow><TableHead scope="row">Bài mẫu A</TableHead><TableCell>102</TableCell><TableCell>8,5/10</TableCell><TableCell>Sẵn sàng để giáo viên chốt</TableCell></TableRow>
            <TableRow><TableHead scope="row">Bài mẫu B</TableHead><TableCell>103</TableCell><TableCell>Chưa đủ dữ liệu</TableCell><TableCell>Cần bổ sung trang tự luận</TableCell></TableRow>
          </TableBody>
        </Table>
      </div>
    </main>
  );
}

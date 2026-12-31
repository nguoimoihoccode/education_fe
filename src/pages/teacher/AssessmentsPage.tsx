import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, ClipboardCheck, FileText, Plus } from 'lucide-react';
import { assessmentApi } from '@/api/assessment.api';
import type { Assessment } from '@/types/assessment.types';
import {
  Alert, AlertDescription, Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle,
  Collapsible, CollapsibleContent, CollapsibleTrigger, Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle,
  Label, Skeleton, Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/shadcn';
import { pointsToUnits } from './assessmentScores';
import { NativeSelect } from './assessmentShared';
import { message } from './assessmentMessages';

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
      <main className="mx-auto w-full max-w-6xl px-4 py-6 text-sm text-ui-fg">
        <p role="status" className="text-ui-muted-fg">Đang tải lớp và môn được phân công…</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" />
        </div>
      </main>
    );
  }
  if (!context.data) {
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-6 text-sm text-ui-fg">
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
    <main className="mx-auto w-full max-w-6xl px-4 py-6 pb-16 text-sm text-ui-fg">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl space-y-1">
          <span className="text-[0.72rem] font-bold uppercase tracking-wider text-ui-muted-fg">Đánh giá bài làm</span>
          <h1 className="text-2xl font-bold leading-tight">Chấm bài AI</h1>
          <p className="text-ui-muted-fg">Chọn lớp, môn rồi tải bài theo từng học sinh. AI đề xuất điểm, giáo viên duyệt đáp án và kết quả trước khi ghi sổ điểm.</p>
        </div>
        <Badge variant="success"><CheckCircle2 aria-hidden="true" />Đã kết nối</Badge>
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

      <Card className="mb-4" aria-label="Chọn lớp và môn">
        <CardHeader className="gap-1">
          <CardTitle className="flex items-center gap-2 text-base"><ClipboardCheck className="size-4" aria-hidden="true" />Lớp và môn</CardTitle>
          <CardDescription>Chọn phạm vi cần chấm bài. Danh sách bên dưới chỉ hiện đợt chấm thuộc phạm vi này.</CardDescription>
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

      {context.data.capabilities.canCreate && (
        <Collapsible open={createOpen} onOpenChange={setCreateOpen} className="mb-4">
          <Card className="gap-3 py-4">
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2 text-base"><Plus className="size-4" aria-hidden="true" />Tạo đợt chấm mới</CardTitle>
                <CardDescription>Thiết lập nhanh một đợt chấm cho lớp và môn đã chọn.</CardDescription>
              </div>
              <CollapsibleTrigger asChild>
                <Button type="button" variant="outline" size="sm" aria-expanded={createOpen}>{createOpen ? 'Thu gọn' : 'Mở form'}</Button>
              </CollapsibleTrigger>
            </CardHeader>
            <CollapsibleContent>
              <CardContent>
                <form
                  className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
                  onSubmit={e => {
                    e.preventDefault();
                    const data = new FormData(e.currentTarget);
                    void run(async () => {
                      const a = await assessmentApi.create({
                        title: String(data.get('title')), classId, subjectId, academicYearId: selectedClass!.academicYearId,
                        examDate: String(data.get('date')), term: Number(data.get('term')), testType: String(data.get('type')),
                        coefficient: Number(data.get('coefficient')), maxScoreUnits: pointsToUnits(Number(data.get('max'))),
                      });
                      navigate(`/teaching/assessments/${a.id}`);
                    });
                  }}
                >
                  <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                    <Label htmlFor="assessment-create-title">Tên đợt chấm</Label>
                    <input id="assessment-create-title" name="title" required maxLength={200} placeholder="VD: Kiểm tra Công nghệ 8 – giữa kỳ" className="h-9 w-full rounded-md border border-ui-input bg-ui-bg px-2.5 text-sm text-ui-fg outline-none focus-visible:ring-2 focus-visible:ring-ui-ring/50" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="assessment-create-date">Ngày kiểm tra</Label>
                    <input id="assessment-create-date" name="date" type="date" required className="h-9 w-full rounded-md border border-ui-input bg-ui-bg px-2.5 text-sm text-ui-fg outline-none focus-visible:ring-2 focus-visible:ring-ui-ring/50" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="assessment-create-term">Học kỳ</Label>
                    <NativeSelect id="assessment-create-term" name="term"><option value="1">Học kỳ 1</option><option value="2">Học kỳ 2</option></NativeSelect>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="assessment-create-type">Loại kiểm tra</Label>
                    <NativeSelect id="assessment-create-type" name="type"><option value="15min">15 phút</option><option value="45min">45 phút</option><option value="oral">Thường xuyên</option><option value="final">Cuối kỳ</option></NativeSelect>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="assessment-create-coefficient">Hệ số</Label>
                    <NativeSelect id="assessment-create-coefficient" name="coefficient"><option value="1">1</option><option value="2">2</option></NativeSelect>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="assessment-create-max">Tổng điểm</Label>
                    <input id="assessment-create-max" name="max" type="number" min="0.001" max="1000" step="0.001" defaultValue="10" required className="h-9 w-full rounded-md border border-ui-input bg-ui-bg px-2.5 text-sm text-ui-fg outline-none focus-visible:ring-2 focus-visible:ring-ui-ring/50" />
                  </div>
                  <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-3">
                    <Button type="submit" disabled={busy || !classId || !subjectId || !canCreateSelected}>Tạo đợt chấm</Button>
                    {classId && subjectId && !canCreateSelected && (
                      <p role="status" className="text-sm text-ui-muted-fg">
                        {selectedSubject?.pilotState === 'paused'
                          ? 'Môn này đang tạm dừng tạo đợt chấm mới; bạn vẫn xem và duyệt các đợt chấm đã tạo bên dưới.'
                          : 'Lớp và môn này chưa mở thí điểm chấm bài tự động.'}
                      </p>
                    )}
                  </div>
                </form>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      )}

      <section aria-label="Danh sách đợt chấm" className="space-y-3">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold">Đợt chấm</h2>
          {list.data && <Badge variant="secondary">{list.data.total}</Badge>}
        </div>
        {list.isError ? (
          <Alert variant="destructive"><AlertDescription>Không tải được danh sách đợt chấm.</AlertDescription></Alert>
        ) : list.isPending ? (
          <div className="space-y-2"><p role="status" className="text-ui-muted-fg">Đang tải danh sách đợt chấm…</p><Skeleton className="h-20 w-full" /></div>
        ) : list.data?.items.length ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {list.data.items.map(a => (
              <li key={a.id}>
                <button
                  type="button"
                  aria-label={a.title}
                  title={a.title}
                  disabled={busy}
                  onClick={() => openRun(a)}
                  className="flex h-full w-full flex-col gap-2 rounded-lg border border-ui-border bg-ui-card p-4 text-left transition-colors hover:border-ui-primary/60 hover:bg-ui-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-ring/50 disabled:opacity-50"
                >
                  <span className="flex w-full items-start justify-between gap-2">
                    <span className="font-semibold leading-snug">{a.title}</span>
                    <Badge variant={a.archivedAt ? 'secondary' : a.pilotState === 'paused' ? 'warning' : 'success'}>
                      {a.archivedAt ? 'Đã lưu trữ' : a.pilotState === 'paused' ? 'Đang tạm dừng' : 'Đang hoạt động'}
                    </Badge>
                  </span>
                  <span className="text-xs text-ui-muted-fg">Mở đợt chấm để xem đề, tải bài và duyệt kết quả →</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon"><FileText aria-hidden="true" /></EmptyMedia>
              <EmptyTitle>Chưa có đợt chấm nào</EmptyTitle>
              <EmptyDescription>Chưa có đợt chấm nào trong phạm vi đã chọn.</EmptyDescription>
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
    </main>
  );
}

function AssessmentPreview() {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-4 px-4 py-6 text-sm text-ui-fg">
      <h1 className="text-2xl font-bold">Chấm bài AI</h1>
      <Card>
        <CardHeader className="gap-1">
          <CardTitle className="text-base"><h2>Xem trước quy trình chấm bài</h2></CardTitle>
          <CardDescription>Đây là bản xem trước với dữ liệu minh họa. Các thao tác thật sẽ khả dụng khi kho lưu trữ và dịch vụ AI sẵn sàng.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <ol className="list-decimal space-y-1 pl-5">
            <li><strong>Tạo đợt chấm.</strong> Chọn từng học sinh, chụp hoặc thêm ảnh/PDF có cả đề và bài làm, rồi tải các nhóm của cả lớp.</li>
            <li><strong>Chấm theo mã đề.</strong> Nếu có file Word đề và đáp án, tải một file cho mỗi mã đề rồi duyệt bản nháp một lần. Hệ thống đối chiếu nội dung trước khi áp đáp án.</li>
            <li><strong>Kiểm tra và chốt.</strong> Xem các câu cần kiểm tra, bổ sung trang nếu thiếu và chốt những bài đủ điều kiện vào sổ điểm.</li>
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
      <div className="overflow-hidden rounded-lg border border-ui-border">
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

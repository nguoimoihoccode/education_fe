import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import AssessmentsPage from './AssessmentsPage';
import AssessmentRunPage from './AssessmentRunPage';
import AssessmentSubmissionPage from './AssessmentSubmissionPage';
import { AssessmentClassUpload } from './AssessmentClassUpload';
import { canFinalizeReview } from './assessmentReview';
import { assessmentApi } from '@/api/assessment.api';
import type { AssessmentSubmission } from '@/types/assessment.types';

vi.mock('@/api/assessment.api', async importOriginal => ({
  ...(await importOriginal<typeof import('@/api/assessment.api')>()),
  assessmentApi: {
    context: vi.fn(), list: vi.fn(), create: vi.fn(), aiChat: vi.fn(), detail: vi.fn(), submissions: vi.fn(), progress: vi.fn(), roster: vi.fn(),
    submission: vi.fn(), approveReview: vi.fn(), review: vi.fn(), approveExam: vi.fn(), examImpact: vi.fn(),
    finalize: vi.fn(), withdraw: vi.fn(), exportAccess: vi.fn(), requestExport: vi.fn(), exportStatus: vi.fn(),
    createSubmission: vi.fn(), upload: vi.fn(), process: vi.fn(), identity: vi.fn(), pageAccess: vi.fn(),
    selectPrimary: vi.fn(), aiAgreement: vi.fn(), costs: vi.fn(), retry: vi.fn(), draftExam: vi.fn(),
    uploadExamSource: vi.fn(), requestExamImport: vi.fn(), examImportStatus: vi.fn(), assetStatus: vi.fn(),
    selectManualOnly: vi.fn(), assignExamVersion: vi.fn(), correctAnswer: vi.fn(), manualReview: vi.fn(),
    externalTextPreview: vi.fn(), releaseExternalText: vi.fn(), revokeExternalText: vi.fn(),
  },
}));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

function LocationDisplay() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}

function renderRoutes(
  initialEntry = '/teaching/assessments',
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <QueryClientProvider client={queryClient}>
        <Routes>
          <Route path="/teaching/assessments" element={<AssessmentsPage />} />
          <Route path="/teaching/assessments/:assessmentId" element={<AssessmentRunPage />} />
          <Route path="/teaching/assessments/:assessmentId/submissions/:submissionId" element={<AssessmentSubmissionPage />} />
        </Routes>
        <LocationDisplay />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

/** Radix Tabs activates on mousedown, not on a synthetic click. */
async function openTab(name: RegExp | string) {
  const tab = await screen.findByRole('tab', { name });
  fireEvent.mouseDown(tab, { button: 0 });
}

it('shows a read-only preview without querying live assessments', async () => {
  vi.mocked(assessmentApi.context).mockResolvedValue({ enabled: false, capabilities: {}, classes: [] });
  renderRoutes();
  expect(await screen.findByRole('heading', { name: 'Xem trước quy trình chấm bài' })).toBeInTheDocument();
  expect(screen.getByRole('table', { name: 'Kết quả minh họa' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Tạo đợt chấm' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Tải nhóm bài' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Chấm bài' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Chốt vào sổ điểm' })).toBeDisabled();
  expect(assessmentApi.list).not.toHaveBeenCalled();
  expect(assessmentApi.finalize).not.toHaveBeenCalled();
});

it('blocks missing, partial, unresolved, and unreadable review data even after acknowledgement', () => {
  const submission: AssessmentSubmission = { id: 's', studentId: 1, identityState: 'confirmed', identityRevision: 1, inputRevision: 1, processingState: 'done', currentReview: { id: 'r', contentHash: 'h', earnedUnits: 200, ungradedMaxUnits: 0, effectiveResults: [], flags: [] } };
  expect(canFinalizeReview(submission)).toBe(false);
  submission.reviewApproved = true;
  expect(canFinalizeReview(submission)).toBe(true);
  expect(canFinalizeReview({ ...submission, identityState: 'conflict' })).toBe(false);
  expect(canFinalizeReview({ ...submission, currentReview: { ...submission.currentReview!, ungradedMaxUnits: 100 } })).toBe(false);
  expect(canFinalizeReview({ ...submission, currentReview: { ...submission.currentReview!, flags: [{ code: 'answer_unreadable', severity: 'blocking', message: 'Mờ' }] } })).toBe(false);
});

it('only lets the teacher select a batch after a separate review approval', async () => {
  const a = { id: 'a', title: 'Kiểm tra', classId: 'c', subjectId: 'm', academicYearId: 'y', contextRevision: 1, maxScoreUnits: 1000, capabilities: { canReview: true, canFinalize: true }, examVersions: [] };
  const s: AssessmentSubmission = { id: 's', studentId: 1, displayName: 'Học sinh A', identityState: 'confirmed', identityRevision: 1, inputRevision: 1, processingState: 'complete', currentReview: { id: 'r', contentHash: 'h', earnedUnits: 500, ungradedMaxUnits: 0, flags: [], effectiveResults: [{ questionKey: 'I.1', earnedUnits: 500, maxUnits: 1000 }] }, answers: [], pages: [] };
  vi.mocked(assessmentApi.context).mockResolvedValue({ enabled: true, capabilities: {}, classes: [] });
  vi.mocked(assessmentApi.list).mockResolvedValue({ items: [a], total: 1, page: 1, limit: 100 });
  vi.mocked(assessmentApi.detail).mockResolvedValue(a);
  vi.mocked(assessmentApi.submissions).mockResolvedValue({ items: [s], total: 1, page: 1, limit: 100 });
  vi.mocked(assessmentApi.progress).mockResolvedValue({ counts: { complete: 1 } });
  vi.mocked(assessmentApi.roster).mockResolvedValue([{ id: 1, displayName: 'Học sinh A' }]);
  vi.mocked(assessmentApi.submission).mockResolvedValue(s);
  vi.mocked(assessmentApi.approveReview).mockImplementation(async () => {
    s.reviewApproved = true;
    return { reviewApproved: true, reviewRevisionId: 'r' };
  });
  vi.mocked(assessmentApi.finalize).mockResolvedValue({ items: [{ submissionId: 's', outcome: 'finalized', score: 5 }] });
  renderRoutes();
  fireEvent.click(await screen.findByRole('button', { name: 'Kiểm tra' }));
  await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/teaching/assessments/a'));
  await openTab(/Bài học sinh/);
  expect(await screen.findByRole('button', { name: 'Chốt 0 bài đã kiểm tra vào sổ điểm' })).toBeDisabled();
  const selection = await screen.findByRole('checkbox', { name: 'Chọn bài của Học sinh A' });
  expect(selection).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Chọn các bài đã duyệt trên trang' }));
  expect(screen.getByRole('button', { name: 'Chốt 0 bài đã kiểm tra vào sổ điểm' })).toBeDisabled();
  expect(assessmentApi.finalize).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Mở bài' }));
  await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/teaching/assessments/a/submissions/s'));
  fireEvent.click(await screen.findByRole('button', { name: 'Xác nhận đã kiểm tra và duyệt bài này' }));
  await waitFor(() => expect(assessmentApi.approveReview).toHaveBeenCalledWith('a', expect.objectContaining({ id: 's' }), 1));
  fireEvent.click(screen.getByRole('link', { name: /Về đợt chấm/ }));
  await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/teaching/assessments/a'));
  await openTab(/Bài học sinh/);
  const approvedSelection = await screen.findByRole('checkbox', { name: 'Chọn bài của Học sinh A' });
  await waitFor(() => expect(approvedSelection).toBeEnabled());
  fireEvent.click(approvedSelection);
  fireEvent.click(screen.getByRole('button', { name: 'Chốt 1 bài đã kiểm tra vào sổ điểm' }));
  await screen.findByText(/Học sinh A: Đã ghi sổ điểm/);
  expect(assessmentApi.finalize).toHaveBeenCalledWith('a', [expect.objectContaining({ expectedReviewHash: 'h', expectedReviewRevisionId: 'r', expectedInputRevision: 1, expectedPublicationRevision: null })], expect.any(String));
});

it('prepares two students before uploading and retries only the failed file in its original submission', async () => {
  const assessment = { id: 'a', title: 'Kiểm tra', classId: 'c', subjectId: 'm', academicYearId: 'y', contextRevision: 1, maxScoreUnits: 10000, capabilities: { canProcess: true } };
  const first: AssessmentSubmission = { id: 's1', studentId: 1, identityState: 'confirmed', identityRevision: 1, inputRevision: 1, processingState: 'idle' };
  const second = { ...first, id: 's2', studentId: 2 };
  vi.mocked(assessmentApi.context).mockResolvedValue({ enabled: true, capabilities: {}, classes: [] });
  vi.mocked(assessmentApi.list).mockResolvedValue({ items: [assessment], total: 1, page: 1, limit: 100 });
  vi.mocked(assessmentApi.detail).mockResolvedValue(assessment);
  vi.mocked(assessmentApi.submissions).mockResolvedValue({ items: [], total: 0, page: 1, limit: 100 });
  vi.mocked(assessmentApi.progress).mockResolvedValue({ counts: {} });
  vi.mocked(assessmentApi.roster).mockResolvedValue([{ id: 1, displayName: 'Học sinh A' }, { id: 2, displayName: 'Học sinh B' }]);
  vi.mocked(assessmentApi.createSubmission).mockImplementation(async (_id, studentId) => studentId === 1 ? first : second);
  const photoA = new File(['a'], 'a.jpg', { type: 'image/jpeg' });
  const photoB = new File(['b'], 'b.jpg', { type: 'image/jpeg' });
  vi.mocked(assessmentApi.upload).mockImplementationOnce(async () => { throw new Error('Mất mạng'); });
  renderRoutes();
  fireEvent.click(await screen.findByRole('button', { name: 'Kiểm tra' }));
  await openTab('Tải bài');
  const panel = within(await screen.findByRole('region', { name: 'Tải bài cả lớp' }));
  await panel.findByRole('option', { name: 'Học sinh A' });
  fireEvent.change(panel.getByLabelText('Học sinh'), { target: { value: '1' } });
  fireEvent.change(panel.getByLabelText('Ảnh hoặc PDF của học sinh đang chọn'), { target: { files: [photoA] } });
  fireEvent.click(panel.getByRole('button', { name: 'Học sinh tiếp theo' }));
  expect(panel.getByLabelText('Học sinh')).toHaveValue('2');
  fireEvent.change(panel.getByLabelText('Ảnh hoặc PDF của học sinh đang chọn'), { target: { files: [photoB] } });
  expect(assessmentApi.createSubmission).not.toHaveBeenCalled();
  fireEvent.click(panel.getByRole('button', { name: 'Tải bài cả lớp' }));
  const retry = await panel.findByRole('button', { name: 'Thử lại file lỗi' });
  await waitFor(() => expect(retry).toBeEnabled());
  expect(assessmentApi.createSubmission).toHaveBeenCalledTimes(2);
  expect(assessmentApi.createSubmission).toHaveBeenCalledWith('a', 1, expect.objectContaining({
    files: [expect.objectContaining({ name: 'a.jpg', mime: 'image/jpeg', byteSize: 1 })],
  }));
  expect(assessmentApi.upload).toHaveBeenCalledWith('a', 's2', photoB, expect.any(String));
  const failedCall = vi.mocked(assessmentApi.upload).mock.calls.find(call => call[2] === photoA);
  fireEvent.click(retry);
  await waitFor(() => expect(assessmentApi.upload).toHaveBeenCalledTimes(3));
  expect(vi.mocked(assessmentApi.upload).mock.calls[2]).toEqual(failedCall);
  expect(assessmentApi.createSubmission).toHaveBeenCalledTimes(2);

  vi.mocked(assessmentApi.submissions).mockResolvedValue({
    items: [{ ...first, uploadReady: false }, { ...second, uploadReady: true }],
    total: 2,
    page: 1,
    limit: 100,
  });
  // Fetch the latest verification state, independently of the browser upload queue.
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  cleanup();
  renderRoutes('/teaching/assessments', queryClient);
  fireEvent.click(await screen.findByRole('button', { name: 'Kiểm tra' }));
  await openTab('Tải bài');
  await screen.findByText('1 bài sẵn sàng xử lý trên trang này. Các bài còn thiếu file hoặc đang xác thực sẽ chờ.');
  fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu xử lý' }));
  await waitFor(() => expect(assessmentApi.process).toHaveBeenCalledWith('a', [{ ...second, uploadReady: true }]));
});

it('keeps 120 files under 40 student IDs and bounds uploads to three at a time', async () => {
  const roster = Array.from({ length: 40 }, (_, index) => ({
    id: index + 1,
    displayName: `Học sinh ${index + 1}`,
  }));
  vi.mocked(assessmentApi.createSubmission).mockImplementation(async (_id, studentId) => ({
    id: `s${studentId}`,
    studentId: studentId!,
    identityState: 'confirmed',
    identityRevision: 1,
    inputRevision: 1,
    processingState: 'idle',
  }));
  let active = 0;
  let peak = 0;
  vi.mocked(assessmentApi.upload).mockImplementation(async () => {
    active++;
    peak = Math.max(peak, active);
    await Promise.resolve();
    active--;
  });
  render(<AssessmentClassUpload assessmentId="a" roster={roster} existingStudentIds={new Set()} busy={false} run={action => action()} />);
  const studentSelect = screen.getByLabelText('Học sinh');
  const attachment = screen.getByLabelText('Ảnh hoặc PDF của học sinh đang chọn');
  const nextStudent = screen.getByRole('button', { name: 'Học sinh tiếp theo' });
  fireEvent.change(studentSelect, { target: { value: '1' } });
  for (const student of roster) {
    const files = Array.from({ length: 3 }, (_, page) =>
      new File(['page'], `${student.id}-${page}.jpg`, { type: 'image/jpeg' }),
    );
    fireEvent.change(attachment, { target: { files } });
    if (student.id < roster.length) fireEvent.click(nextStudent);
  }
  expect(assessmentApi.createSubmission).not.toHaveBeenCalled();
  expect(screen.getByRole('status')).toHaveTextContent('40 học sinh · 0/120 file');
  fireEvent.click(screen.getByRole('button', { name: 'Tải bài cả lớp' }));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('120/120 file'), { timeout: 5000 });
  expect(assessmentApi.createSubmission).toHaveBeenCalledTimes(40);
  expect(assessmentApi.upload).toHaveBeenCalledTimes(120);
  expect(peak).toBe(3);
  for (const [, sid, file] of vi.mocked(assessmentApi.upload).mock.calls) {
    expect(file.name.split('-')[0]).toBe(sid.slice(1));
  }
}, 15000);

it('lets the teacher accept the AI score for a flagged question and filter to submissions that need a look', async () => {
  const a = { id: 'a', title: 'Kiểm tra', classId: 'c', subjectId: 'm', academicYearId: 'y', contextRevision: 1, maxScoreUnits: 1000, capabilities: { canReview: true, canFinalize: true }, examVersions: [] };
  const flagged: AssessmentSubmission = { id: 's1', studentId: 1, displayName: 'Học sinh A', identityState: 'confirmed', identityRevision: 1, inputRevision: 1, processingState: 'idle', currentReview: { id: 'r', contentHash: 'h', earnedUnits: 500, ungradedMaxUnits: 0, flags: [{ code: 'low_confidence', severity: 'blocking', questionKey: 'II.1.a', message: 'AI chưa chắc chắn', resolutionState: 'open' }], effectiveResults: [{ questionKey: 'II.1.a', earnedUnits: 500, maxUnits: 1000 }] }, answers: [], pages: [] };
  const done: AssessmentSubmission = { ...flagged, id: 's2', displayName: 'Học sinh B', reviewApproved: true, currentReview: { ...flagged.currentReview!, flags: [] } };
  vi.mocked(assessmentApi.context).mockResolvedValue({ enabled: true, capabilities: {}, classes: [] });
  vi.mocked(assessmentApi.list).mockResolvedValue({ items: [a], total: 1, page: 1, limit: 100 });
  vi.mocked(assessmentApi.detail).mockResolvedValue(a);
  vi.mocked(assessmentApi.submissions).mockResolvedValue({ items: [flagged, done], total: 2, page: 1, limit: 100 });
  vi.mocked(assessmentApi.progress).mockResolvedValue({ counts: {} });
  vi.mocked(assessmentApi.roster).mockResolvedValue([{ id: 1, displayName: 'Học sinh A' }]);
  vi.mocked(assessmentApi.submission).mockResolvedValue(flagged);
  vi.mocked(assessmentApi.review).mockResolvedValue({} as never);
  renderRoutes();
  fireEvent.click(await screen.findByRole('button', { name: 'Kiểm tra' }));
  await openTab(/Bài học sinh/);
  expect(await screen.findByText('2 bài · 1 cần xem · 1 đã duyệt · 0 đang xử lý')).toBeTruthy();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Chỉ hiện bài cần xem' }));
  expect(screen.queryByRole('checkbox', { name: 'Chọn bài của Học sinh B' })).toBeNull();
  expect(screen.getByRole('list', { name: 'Các bước của đợt chấm' }).querySelector('[aria-current="step"]')?.textContent).toContain('Chưa có đáp án');
  fireEvent.keyDown(window, { key: 'n' });
  await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/teaching/assessments/a/submissions/s1'));
  fireEvent.click(await screen.findByRole('button', { name: /Đồng ý điểm AI đề xuất \(0\.5 điểm\)/ }));
  await waitFor(() => expect(assessmentApi.review).toHaveBeenCalledWith('a', expect.objectContaining({ id: 's1' }), [expect.objectContaining({ questionKey: 'II.1.a', earnedUnits: 500 })], [expect.objectContaining({ code: 'low_confidence', action: 'confirm_score' })]));
});

it('warns how many submissions an answer-key approval will regrade and reports the requeued count', async () => {
  const version = { id: 'v2', examCode: '101', versionNumber: 2, state: 'draft' as const, gradingSpecHash: 'g2', document: { questions: [] } };
  const a = { id: 'a', title: 'Kiểm tra', classId: 'c', subjectId: 'm', academicYearId: 'y', contextRevision: 1, maxScoreUnits: 1000, capabilities: { canReview: true }, examVersions: [version] };
  vi.mocked(assessmentApi.context).mockResolvedValue({ enabled: true, capabilities: {}, classes: [] });
  vi.mocked(assessmentApi.list).mockResolvedValue({ items: [a], total: 1, page: 1, limit: 100 });
  vi.mocked(assessmentApi.detail).mockResolvedValue(a);
  vi.mocked(assessmentApi.submissions).mockResolvedValue({ items: [], total: 0, page: 1, limit: 100 });
  vi.mocked(assessmentApi.progress).mockResolvedValue({ counts: {} });
  vi.mocked(assessmentApi.roster).mockResolvedValue([]);
  vi.mocked(assessmentApi.examImpact).mockResolvedValue({ submissionCount: 12, questionCount: 20 });
  vi.mocked(assessmentApi.approveExam).mockResolvedValue({ jobIds: ['j1', 'j2', 'j3'] });
  renderRoutes();
  fireEvent.click(await screen.findByRole('button', { name: 'Kiểm tra' }));
  fireEvent.click(await screen.findByRole('checkbox', { name: /Tôi đã kiểm tra nội dung, đáp án và thang điểm/ }));
  expect(await screen.findByText(/đang gắn với 12 bài/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Duyệt đáp án mã 101' }));
  expect(await screen.findByText('Đã duyệt. 3 bài được đưa vào chấm lại theo đáp án mới.')).toBeTruthy();
});

it('approves a clean Word key in one click from the quick review', async () => {
  const document = { questions: [{ questionKey: 'I.1', kind: 'single_choice', text: 'Câu 1', maxUnits: 1000, options: [{ id: 'A', text: 'x' }, { id: 'B', text: 'y' }], answerKey: 'B' }] };
  const version = { id: 'v1', examCode: '101', versionNumber: 1, state: 'draft' as const, gradingSpecHash: 'g1', sourceImportJobId: 'j1', document };
  const a = { id: 'a', title: 'Kiểm tra', classId: 'c', subjectId: 'm', academicYearId: 'y', contextRevision: 1, maxScoreUnits: 1000, capabilities: { canReview: true }, examVersions: [version], examImports: [{ jobId: 'j1', assetId: 'w', examCode: '101', state: 'succeeded', warnings: [] }] };
  vi.mocked(assessmentApi.context).mockResolvedValue({ enabled: true, capabilities: {}, classes: [] });
  vi.mocked(assessmentApi.list).mockResolvedValue({ items: [a], total: 1, page: 1, limit: 100 });
  vi.mocked(assessmentApi.detail).mockResolvedValue(a);
  vi.mocked(assessmentApi.submissions).mockResolvedValue({ items: [], total: 0, page: 1, limit: 100 });
  vi.mocked(assessmentApi.progress).mockResolvedValue({ counts: {} });
  vi.mocked(assessmentApi.roster).mockResolvedValue([]);
  vi.mocked(assessmentApi.examImpact).mockResolvedValue({ submissionCount: 0, questionCount: 1 });
  vi.mocked(assessmentApi.approveExam).mockResolvedValue({ jobIds: [] });
  renderRoutes();
  fireEvent.click(await screen.findByRole('button', { name: 'Kiểm tra' }));
  const quick = await screen.findByRole('region', { name: 'Duyệt nhanh mã đề 101' });
  expect(quick.textContent).toContain('Đáp án trắc nghiệm: I.1 B');
  fireEvent.click(within(quick).getByRole('button', { name: 'Đúng với file, duyệt mã 101' }));
  await waitFor(() => expect(assessmentApi.approveExam).toHaveBeenCalledWith('a', expect.objectContaining({ id: 'v1' })));
  expect(await screen.findByText('Đã duyệt. Không có bài nào cần chấm lại.')).toBeTruthy();
});

it('keeps grade withdrawal and existing exports open while paused, and hides processing actions', async () => {
  const version = { id: 'v1', examCode: '101', versionNumber: 1, state: 'draft' as const, gradingSpecHash: 'g1', document: { questions: [] } };
  const pausedAssessment = {
    id: 'a',
    title: 'Kiểm tra HK1',
    classId: 'c',
    subjectId: 'm',
    academicYearId: 'y',
    contextRevision: 1,
    maxScoreUnits: 1000,
    pilotState: 'paused' as const,
    capabilities: { canCreate: false, canProcess: false, canReview: true, canFinalize: false },
    examVersions: [version],
    exports: [{ id: 'exp1', format: 'xlsx', createdAt: '2026-11-15T01:00:00Z', expiresAt: '2099-01-01T00:00:00Z' }],
  };
  const publishedSub: AssessmentSubmission = {
    id: 's1',
    studentId: 1,
    displayName: 'Học sinh A',
    identityState: 'confirmed',
    identityRevision: 1,
    inputRevision: 1,
    processingState: 'complete',
    reviewApproved: true,
    publication: { id: 'pub1', revision: 2, state: 'active' },
    currentReview: { id: 'r', contentHash: 'h', earnedUnits: 800, ungradedMaxUnits: 0, flags: [], effectiveResults: [] },
    pages: [{ id: 'p1', assetId: 'as1', sourcePageNumber: 1, pageRole: 'student_work' }],
    answers: [{ id: 'ans1', questionKey: 'I.1', observationState: 'read', content: { selectedOptionId: 'A' } }],
  };
  vi.mocked(assessmentApi.context).mockResolvedValue({ enabled: true, capabilities: {}, classes: [] });
  vi.mocked(assessmentApi.list).mockResolvedValue({ items: [pausedAssessment], total: 1, page: 1, limit: 100 });
  vi.mocked(assessmentApi.detail).mockResolvedValue(pausedAssessment);
  vi.mocked(assessmentApi.submissions).mockResolvedValue({ items: [publishedSub], total: 1, page: 1, limit: 100 });
  vi.mocked(assessmentApi.progress).mockResolvedValue({ counts: {}, jobs: [{ id: 'j1', state: 'paused', stage: 'grade', lastErrorCode: 'pilot_paused' }] });
  vi.mocked(assessmentApi.roster).mockResolvedValue([{ id: 1, displayName: 'Học sinh A' }]);
  vi.mocked(assessmentApi.submission).mockResolvedValue(publishedSub);
  vi.mocked(assessmentApi.withdraw).mockResolvedValue({} as never);
  vi.mocked(assessmentApi.exportAccess).mockResolvedValue({ url: 'blob:existing-xlsx' });

  renderRoutes();
  fireEvent.click(await screen.findByRole('button', { name: 'Kiểm tra HK1' }));
  expect(await screen.findByText(/Chấm bài tự động của lớp × môn này đang tạm dừng/)).toBeTruthy();
  expect(screen.queryByText(/Xử lý thất bại:/)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Xuất Excel điểm đã công bố' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Duyệt đáp án mã 101' })).toBeNull();

  await openTab(/Bài học sinh/);
  fireEvent.click(await screen.findByRole('button', { name: 'Lấy liên kết tải Excel đã xuất' }));
  await waitFor(() => expect(assessmentApi.exportAccess).toHaveBeenCalledWith('a', 'exp1'));

  fireEvent.click(screen.getByRole('button', { name: 'Mở bài' }));
  expect(await screen.findByText(/Liên kết ảnh bằng chứng tạm khóa/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Sửa lựa chọn và chấm lại' })).toBeNull();

  fireEvent.change(screen.getByLabelText('Lý do rút điểm'), { target: { value: 'Nhập nhầm mã đề' } });
  fireEvent.click(screen.getByRole('button', { name: 'Rút điểm khỏi sổ' }));
  await waitFor(() => expect(assessmentApi.withdraw).toHaveBeenCalledWith('a', 'pub1', 2, 'Nhập nhầm mã đề'));
});

function threeSubmissions() {
  const a = { id: 'a', title: 'Kiểm tra', classId: 'c', subjectId: 'm', academicYearId: 'y', contextRevision: 1, maxScoreUnits: 1000, capabilities: { canReview: true }, examVersions: [] };
  const base = { studentId: 1, identityState: 'confirmed' as const, identityRevision: 1, inputRevision: 1, processingState: 'complete' as const };
  const flagged = { code: 'low_confidence', severity: 'blocking' as const, questionKey: 'II.1', message: 'AI chưa chắc chắn', resolutionState: 'open' as const };
  const s1: AssessmentSubmission = { ...base, id: 's1', displayName: 'Học sinh A', currentReview: { id: 'r1', contentHash: 'h1', earnedUnits: 500, ungradedMaxUnits: 0, flags: [flagged], effectiveResults: [] } };
  const s2: AssessmentSubmission = { ...base, id: 's2', studentId: 2, displayName: 'Học sinh B', reviewApproved: true, currentReview: { id: 'r2', contentHash: 'h2', earnedUnits: 600, ungradedMaxUnits: 0, flags: [], effectiveResults: [] } };
  const s3: AssessmentSubmission = { ...base, id: 's3', studentId: 3, displayName: 'Học sinh C', currentReview: { id: 'r3', contentHash: 'h3', earnedUnits: 700, ungradedMaxUnits: 0, flags: [flagged], effectiveResults: [] } };
  const byId: Record<string, AssessmentSubmission> = { s1, s2, s3 };
  vi.mocked(assessmentApi.context).mockResolvedValue({ enabled: true, capabilities: {}, classes: [] });
  vi.mocked(assessmentApi.list).mockResolvedValue({ items: [a], total: 1, page: 1, limit: 100 });
  vi.mocked(assessmentApi.detail).mockResolvedValue(a);
  vi.mocked(assessmentApi.submissions).mockResolvedValue({ items: [s1, s2, s3], total: 3, page: 1, limit: 100 });
  vi.mocked(assessmentApi.progress).mockResolvedValue({ counts: {} });
  vi.mocked(assessmentApi.roster).mockResolvedValue([{ id: 1, displayName: 'Học sinh A' }, { id: 2, displayName: 'Học sinh B' }, { id: 3, displayName: 'Học sinh C' }]);
  vi.mocked(assessmentApi.submission).mockImplementation(async (_id, sid) => byId[sid]);
}

it('deep-links a submission route and moves between submissions', async () => {
  threeSubmissions();
  renderRoutes('/teaching/assessments/a/submissions/s2');
  expect(await screen.findByRole('heading', { name: 'Kiểm tra bài: Học sinh B' })).toBeInTheDocument();
  expect(screen.getByText('Bài 2/3')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Bài trước' }));
  expect(await screen.findByRole('heading', { name: 'Kiểm tra bài: Học sinh A' })).toBeInTheDocument();
  await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/teaching/assessments/a/submissions/s1'));
  fireEvent.click(screen.getByRole('button', { name: 'Bài tiếp' }));
  expect(await screen.findByRole('heading', { name: 'Kiểm tra bài: Học sinh B' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Bài tiếp' }));
  expect(await screen.findByRole('heading', { name: 'Kiểm tra bài: Học sinh C' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Bài cần xem tiếp theo' }));
  expect(await screen.findByRole('heading', { name: 'Kiểm tra bài: Học sinh A' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Đóng bài' }));
  await waitFor(() => expect(screen.queryByRole('heading', { name: /Kiểm tra bài:/ })).toBeNull());
  await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/teaching/assessments/a'));
});

it('moves between submissions with [ and ] and jumps to the next attention row with N', async () => {
  threeSubmissions();
  renderRoutes('/teaching/assessments/a/submissions/s2');
  await screen.findByRole('heading', { name: 'Kiểm tra bài: Học sinh B' });
  fireEvent.keyDown(window, { key: ']' });
  expect(await screen.findByRole('heading', { name: 'Kiểm tra bài: Học sinh C' })).toBeInTheDocument();
  fireEvent.keyDown(window, { key: '[' });
  expect(await screen.findByRole('heading', { name: 'Kiểm tra bài: Học sinh B' })).toBeInTheDocument();
  fireEvent.keyDown(window, { key: 'n' });
  expect(await screen.findByRole('heading', { name: 'Kiểm tra bài: Học sinh A' })).toBeInTheDocument();
});

it('redirects the legacy ?run=&submission= bookmark to the route-based workspace', async () => {
  threeSubmissions();
  renderRoutes('/teaching/assessments?run=a&submission=s2');
  expect(await screen.findByRole('heading', { name: 'Kiểm tra bài: Học sinh B' })).toBeInTheDocument();
  expect(screen.getByTestId('location').textContent).toBe('/teaching/assessments/a/submissions/s2');
});

it('opens the new-run dialog, creates a run with the selected class and subject, and navigates to it', async () => {
  vi.mocked(assessmentApi.context).mockResolvedValue({
    enabled: true,
    capabilities: { canCreate: true },
    classes: [{ id: 'c', name: 'Lớp 8A', academicYearId: 'y', subjects: [{ id: 'm', name: 'Công nghệ', pilotState: 'active', capabilities: { canCreate: true } }] }],
  });
  vi.mocked(assessmentApi.list).mockResolvedValue({ items: [], total: 0, page: 1, limit: 100 });
  vi.mocked(assessmentApi.create).mockResolvedValue({ id: 'new-run', title: 'Kiểm tra giữa kỳ', classId: 'c', subjectId: 'm', academicYearId: 'y', contextRevision: 1, maxScoreUnits: 1000, capabilities: {} });
  vi.mocked(assessmentApi.detail).mockResolvedValue({ id: 'new-run', title: 'Kiểm tra giữa kỳ', classId: 'c', subjectId: 'm', academicYearId: 'y', contextRevision: 1, maxScoreUnits: 1000, capabilities: {} });
  vi.mocked(assessmentApi.submissions).mockResolvedValue({ items: [], total: 0, page: 1, limit: 100 });
  vi.mocked(assessmentApi.progress).mockResolvedValue({ counts: {} });
  vi.mocked(assessmentApi.roster).mockResolvedValue([]);
  renderRoutes();
  expect(await screen.findByText('Chưa có đợt chấm nào')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Lớp'), { target: { value: 'c' } });
  fireEvent.change(screen.getByLabelText('Môn'), { target: { value: 'm' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo đợt chấm mới' }));
  fireEvent.change(await screen.findByLabelText('Tên đợt chấm'), { target: { value: 'Kiểm tra giữa kỳ' } });
  fireEvent.change(screen.getByLabelText('Ngày kiểm tra'), { target: { value: '2026-10-15' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo đợt chấm' }));
  await waitFor(() => expect(assessmentApi.create).toHaveBeenCalledWith(expect.objectContaining({
    title: 'Kiểm tra giữa kỳ', classId: 'c', subjectId: 'm', examDate: '2026-10-15', term: 1, testType: '15min', coefficient: 1,
  })));
  await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/teaching/assessments/new-run'));
});

it('asks the grading AI about the open submission and degrades gracefully when unavailable', async () => {
  threeSubmissions();
  vi.mocked(assessmentApi.aiChat).mockResolvedValueOnce({ answer: ['Điểm câu II.1 thấp vì thiếu bước bảo quản.', 'Nên kiểm tra lại ảnh.'] });
  renderRoutes('/teaching/assessments/a/submissions/s1');
  const input = await screen.findByLabelText('Câu hỏi cho AI');
  fireEvent.change(input, { target: { value: 'Vì sao câu II.1 bị trừ điểm?' } });
  fireEvent.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  await waitFor(() => expect(assessmentApi.aiChat).toHaveBeenCalledWith('a', 's1', 'Vì sao câu II.1 bị trừ điểm?'));
  expect(await screen.findByText(/thiếu bước bảo quản/)).toBeInTheDocument();
  expect(screen.getByText(/Nên kiểm tra lại ảnh/)).toBeInTheDocument();

  vi.mocked(assessmentApi.aiChat).mockRejectedValueOnce({ response: { status: 404 } });
  fireEvent.change(screen.getByLabelText('Câu hỏi cho AI'), { target: { value: 'Tóm tắt lỗi sai' } });
  fireEvent.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  expect(await screen.findByText('Trợ lý AI chấm bài chưa được bật trên hệ thống này.')).toBeInTheDocument();
});

it('lets the teacher resolve an answer_not_found flag and correct a true/false statements answer (BUG-QT-09)', async () => {
  const version = {
    id: 'v1', examCode: '101', versionNumber: 1, state: 'approved' as const, gradingSpecHash: 'g1',
    document: { questions: [{ questionKey: 'I.2', kind: 'true_false_group', text: 'Đúng hay sai?', maxUnits: 1000, statements: [{ id: 'a', text: 'Mệnh đề A' }, { id: 'b', text: 'Mệnh đề B' }] }] },
  };
  const a = { id: 'a', title: 'Kiểm tra', classId: 'c', subjectId: 'm', academicYearId: 'y', contextRevision: 1, maxScoreUnits: 2250, capabilities: { canReview: true, canProcess: true }, examVersions: [version] };
  const s: AssessmentSubmission = {
    id: 's1', studentId: 1, displayName: 'Học sinh A', identityState: 'confirmed', identityRevision: 1, inputRevision: 1, processingState: 'complete', uploadReady: true,
    currentReview: {
      id: 'r1', examVersionId: 'v1', contentHash: 'h1', earnedUnits: 250, ungradedMaxUnits: 1000,
      effectiveResults: [{ questionKey: 'I.2', kind: 'true_false_group', maxUnits: 1000, earnedUnits: null }],
      flags: [{ code: 'answer_not_found', severity: 'blocking', questionKey: 'I.2', message: 'Không thấy câu trả lời Đúng/Sai', resolutionState: 'open' }],
    },
    answers: [{ id: 'ans12', questionKey: 'I.2', observationState: 'not_found', content: { statements: {} } }],
  };
  vi.mocked(assessmentApi.context).mockResolvedValue({ enabled: true, capabilities: {}, classes: [] });
  vi.mocked(assessmentApi.list).mockResolvedValue({ items: [a], total: 1, page: 1, limit: 100 });
  vi.mocked(assessmentApi.detail).mockResolvedValue(a);
  vi.mocked(assessmentApi.submissions).mockResolvedValue({ items: [s], total: 1, page: 1, limit: 100 });
  vi.mocked(assessmentApi.progress).mockResolvedValue({ counts: {} });
  vi.mocked(assessmentApi.roster).mockResolvedValue([{ id: 1, displayName: 'Học sinh A' }]);
  vi.mocked(assessmentApi.submission).mockResolvedValue(s);
  vi.mocked(assessmentApi.review).mockResolvedValue({} as never);
  vi.mocked(assessmentApi.correctAnswer).mockResolvedValue({} as never);
  renderRoutes('/teaching/assessments/a/submissions/s1');

  // The blocking answer_not_found flag now has a confirm-score form.
  fireEvent.change(await screen.findByLabelText('Điểm sau khi kiểm tra'), { target: { value: '1' } });
  fireEvent.change(screen.getByLabelText('Lý do xác nhận'), { target: { value: 'Đã đọc lại ảnh: câu I.2 đúng' } });
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận điểm và xử lý cảnh báo' }));
  await waitFor(() => expect(assessmentApi.review).toHaveBeenCalledWith(
    'a', expect.objectContaining({ id: 's1' }),
    [expect.objectContaining({ questionKey: 'I.2', earnedUnits: 1000 })],
    [expect.objectContaining({ code: 'answer_not_found', questionKey: 'I.2', action: 'confirm_score' })],
  ));

  // The true/false correction form reads statement ids from the exam version.
  fireEvent.click(screen.getAllByText(/Câu I\.2/)[0]);
  fireEvent.change(await screen.findByLabelText('Mệnh đề a · Mệnh đề A'), { target: { value: 'true' } });
  fireEvent.change(screen.getByLabelText('Mệnh đề b · Mệnh đề B'), { target: { value: 'false' } });
  fireEvent.change(screen.getByLabelText('Lý do xác nhận đáp án Đúng/Sai'), { target: { value: 'Đối chiếu ảnh gốc' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sửa đáp án Đúng/Sai và chấm lại' }));
  await waitFor(() => expect(assessmentApi.correctAnswer).toHaveBeenCalledWith(
    'a', expect.objectContaining({ id: 's1' }), 'I.2', 'ans12',
    expect.objectContaining({ statements: { a: true, b: false }, ambiguityCodes: [] }),
    'Đối chiếu ảnh gốc',
  ));
});

it('offers confirm-score and answer corrections for answer_unreadable and choice_ambiguous flags (BUG-QT-12)', async () => {
  const version = {
    id: 'v1', examCode: '101', versionNumber: 1, state: 'approved' as const, gradingSpecHash: 'g1',
    document: { questions: [
      { questionKey: 'I.1', kind: 'single_choice', text: 'Chọn một đáp án', maxUnits: 250, options: [{ id: 'A' }, { id: 'B' }] },
      { questionKey: 'I.2', kind: 'true_false_group', text: 'Đúng hay sai?', maxUnits: 1000, statements: [{ id: 'a', text: 'Mệnh đề A' }, { id: 'b', text: 'Mệnh đề B' }] },
    ] },
  };
  const a = { id: 'a', title: 'Kiểm tra', classId: 'c', subjectId: 'm', academicYearId: 'y', contextRevision: 1, maxScoreUnits: 1250, capabilities: { canReview: true, canProcess: true }, examVersions: [version] };
  const s: AssessmentSubmission = {
    id: 's1', studentId: 1, displayName: 'Học sinh A', identityState: 'confirmed', identityRevision: 1, inputRevision: 1, processingState: 'complete', uploadReady: true,
    currentReview: {
      id: 'r1', examVersionId: 'v1', contentHash: 'h1', earnedUnits: 0, ungradedMaxUnits: 1250,
      effectiveResults: [
        { questionKey: 'I.1', kind: 'single_choice', maxUnits: 250, earnedUnits: null },
        { questionKey: 'I.2', kind: 'true_false_group', maxUnits: 1000, earnedUnits: null },
      ],
      flags: [
        { code: 'choice_ambiguous', severity: 'blocking', questionKey: 'I.1', message: 'Chưa xác định được lựa chọn cuối cùng.', resolutionState: 'open' },
        { code: 'answer_unreadable', severity: 'blocking', questionKey: 'I.2', message: 'Chưa đọc rõ phần trả lời; cần đối chiếu ảnh.', resolutionState: 'open' },
      ],
    },
    answers: [
      { id: 'ans11', questionKey: 'I.1', observationState: 'readable', content: { selectedOptionId: null, ambiguityCodes: ['multiple_choices'] } },
      { id: 'ans12', questionKey: 'I.2', observationState: 'unreadable', content: { text: '', statements: {} } },
    ],
  };
  vi.mocked(assessmentApi.context).mockResolvedValue({ enabled: true, capabilities: {}, classes: [] });
  vi.mocked(assessmentApi.list).mockResolvedValue({ items: [a], total: 1, page: 1, limit: 100 });
  vi.mocked(assessmentApi.detail).mockResolvedValue(a);
  vi.mocked(assessmentApi.submissions).mockResolvedValue({ items: [s], total: 1, page: 1, limit: 100 });
  vi.mocked(assessmentApi.progress).mockResolvedValue({ counts: {} });
  vi.mocked(assessmentApi.roster).mockResolvedValue([{ id: 1, displayName: 'Học sinh A' }]);
  vi.mocked(assessmentApi.submission).mockResolvedValue(s);
  vi.mocked(assessmentApi.review).mockResolvedValue({} as never);
  vi.mocked(assessmentApi.correctAnswer).mockResolvedValue({} as never);
  renderRoutes('/teaching/assessments/a/submissions/s1');

  // Both blocking worker flags get their own confirm-score form.
  const scoreInputs = await screen.findAllByLabelText('Điểm sau khi kiểm tra');
  expect(scoreInputs).toHaveLength(2);
  const reasons = screen.getAllByLabelText('Lý do xác nhận');
  const confirmButtons = screen.getAllByRole('button', { name: 'Xác nhận điểm và xử lý cảnh báo' });
  fireEvent.change(scoreInputs[0], { target: { value: '0.25' } });
  fireEvent.change(reasons[0], { target: { value: 'Đối chiếu ảnh: học sinh chọn A' } });
  fireEvent.click(confirmButtons[0]);
  await waitFor(() => expect(assessmentApi.review).toHaveBeenCalledWith(
    'a', expect.objectContaining({ id: 's1' }),
    [expect.objectContaining({ questionKey: 'I.1', earnedUnits: 250 })],
    [expect.objectContaining({ code: 'choice_ambiguous', questionKey: 'I.1', action: 'confirm_score' })],
  ));
  fireEvent.change(scoreInputs[1], { target: { value: '1' } });
  fireEvent.change(reasons[1], { target: { value: 'Đã đọc lại ảnh: câu I.2 đúng' } });
  fireEvent.click(confirmButtons[1]);
  await waitFor(() => expect(assessmentApi.review).toHaveBeenCalledWith(
    'a', expect.objectContaining({ id: 's1' }),
    [expect.objectContaining({ questionKey: 'I.2', earnedUnits: 1000 })],
    [expect.objectContaining({ code: 'answer_unreadable', questionKey: 'I.2', action: 'confirm_score' })],
  ));

  // «Câu trả lời đã đọc» covers both answer shapes emitted by the worker.
  fireEvent.click(screen.getAllByText(/Câu I\.1/)[0]);
  fireEvent.change(await screen.findByLabelText('Lựa chọn cuối cùng đã đọc'), { target: { value: 'A' } });
  fireEvent.change(screen.getByLabelText('Lý do xác nhận lựa chọn'), { target: { value: 'Chỉ có một lựa chọn A' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sửa lựa chọn và chấm lại' }));
  await waitFor(() => expect(assessmentApi.correctAnswer).toHaveBeenCalledWith(
    'a', expect.objectContaining({ id: 's1' }), 'I.1', 'ans11',
    expect.objectContaining({ selectedOptionId: 'A', ambiguityCodes: [] }),
    'Chỉ có một lựa chọn A',
  ));

  fireEvent.click(screen.getAllByText(/Câu I\.2/)[0]);
  fireEvent.change(await screen.findByLabelText('Mệnh đề a · Mệnh đề A'), { target: { value: 'true' } });
  fireEvent.change(screen.getByLabelText('Mệnh đề b · Mệnh đề B'), { target: { value: 'false' } });
  fireEvent.change(screen.getByLabelText('Lý do xác nhận đáp án Đúng/Sai'), { target: { value: 'Đối chiếu ảnh gốc' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sửa đáp án Đúng/Sai và chấm lại' }));
  await waitFor(() => expect(assessmentApi.correctAnswer).toHaveBeenCalledWith(
    'a', expect.objectContaining({ id: 's1' }), 'I.2', 'ans12',
    expect.objectContaining({ statements: { a: true, b: false }, ambiguityCodes: [] }),
    'Đối chiếu ảnh gốc',
  ));
});

it('explains privacy_layout_review_required on the run and submission pages and lets the teacher retry (BUG-QT-17)', async () => {
  const a = { id: 'a', title: 'Kiểm tra', classId: 'c', subjectId: 'm', academicYearId: 'y', contextRevision: 1, maxScoreUnits: 2250, capabilities: { canReview: true, canProcess: true }, examVersions: [] };
  const s: AssessmentSubmission = { id: 's1', studentId: 1, displayName: 'Học sinh A', identityState: 'confirmed', identityRevision: 1, inputRevision: 1, processingState: 'failed', uploadReady: true, pages: [] };
  vi.mocked(assessmentApi.context).mockResolvedValue({ enabled: true, capabilities: {}, classes: [] });
  vi.mocked(assessmentApi.list).mockResolvedValue({ items: [a], total: 1, page: 1, limit: 100 });
  vi.mocked(assessmentApi.detail).mockResolvedValue(a);
  vi.mocked(assessmentApi.submissions).mockResolvedValue({ items: [s], total: 1, page: 1, limit: 100 });
  vi.mocked(assessmentApi.progress).mockResolvedValue({ counts: { 'extract:failed': 1 }, jobs: [{ id: 'j1', state: 'failed', stage: 'extract', submissionId: 's1', inputRevision: 1, lastErrorCode: 'privacy_layout_review_required' }] });
  vi.mocked(assessmentApi.roster).mockResolvedValue([{ id: 1, displayName: 'Học sinh A' }]);
  vi.mocked(assessmentApi.submission).mockResolvedValue(s);
  vi.mocked(assessmentApi.retry).mockResolvedValue({} as never);

  // Run overview: the failed job banner explains the layout stop and offers retry.
  const run = renderRoutes('/teaching/assessments/a');
  expect(await screen.findByText(/Xử lý thất bại: Không xác định được vùng giấy chính/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Thử lại công việc' }));
  await waitFor(() => expect(assessmentApi.retry).toHaveBeenCalledWith('a', 'j1'));
  run.unmount();
  cleanup();
  vi.mocked(assessmentApi.retry).mockClear();

  // Review workspace: same explanation + retry button (was a dead-end before).
  renderRoutes('/teaching/assessments/a/submissions/s1');
  expect(await screen.findByText(/Xử lý thất bại: Không xác định được vùng giấy chính/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Thử lại công việc' }));
  await waitFor(() => expect(assessmentApi.retry).toHaveBeenCalledWith('a', 'j1'));
});

it('shows a failed export with its reason and retry, disables export before finalize, and dedupes history (BUG-QT-10)', async () => {
  const a = {
    id: 'a', title: 'Kiểm tra', classId: 'c', subjectId: 'm', academicYearId: 'y', contextRevision: 1, maxScoreUnits: 1000,
    capabilities: { canProcess: true, canReview: true }, examVersions: [],
    exports: [
      { id: 'exp1', format: 'xlsx', createdAt: '2026-11-15T01:00:00Z', expiresAt: '2099-01-01T00:00:00Z' },
      { id: 'exp2', format: 'xlsx', createdAt: '2026-11-16T01:00:00Z', expiresAt: '2099-01-01T00:00:00Z' },
    ],
  };
  const unpublished: AssessmentSubmission = { id: 's1', studentId: 1, displayName: 'Học sinh A', identityState: 'confirmed', identityRevision: 1, inputRevision: 1, processingState: 'complete', uploadReady: true, currentReview: { id: 'r1', contentHash: 'h1', earnedUnits: 500, ungradedMaxUnits: 0, effectiveResults: [], flags: [] } };
  const published: AssessmentSubmission = { ...unpublished, reviewApproved: true, publication: { id: 'pub1', revision: 1, state: 'active' } };
  vi.mocked(assessmentApi.context).mockResolvedValue({ enabled: true, capabilities: {}, classes: [] });
  vi.mocked(assessmentApi.list).mockResolvedValue({ items: [a], total: 1, page: 1, limit: 100 });
  vi.mocked(assessmentApi.detail).mockResolvedValue(a);
  vi.mocked(assessmentApi.progress).mockResolvedValue({ counts: {} });
  vi.mocked(assessmentApi.roster).mockResolvedValue([{ id: 1, displayName: 'Học sinh A' }]);

  vi.mocked(assessmentApi.submissions).mockResolvedValue({ items: [unpublished], total: 1, page: 1, limit: 100 });
  const { unmount } = renderRoutes('/teaching/assessments/a');
  await openTab(/Bài học sinh/);
  expect(await screen.findByRole('button', { name: 'Xuất Excel điểm đã công bố' })).toBeDisabled();
  expect(screen.getByText(/Chưa có bài nào được chốt vào sổ điểm/)).toBeInTheDocument();
  unmount();
  cleanup();

  vi.mocked(assessmentApi.submissions).mockResolvedValue({ items: [published], total: 1, page: 1, limit: 100 });
  vi.mocked(assessmentApi.requestExport).mockResolvedValue({ exportId: 'exp3', jobId: 'j3' });
  vi.mocked(assessmentApi.exportStatus).mockResolvedValue({ state: 'failed', errorCode: 'pdf_font_unavailable' });
  renderRoutes('/teaching/assessments/a');
  await openTab(/Bài học sinh/);
  expect(await screen.findAllByRole('button', { name: 'Lấy liên kết tải Excel đã xuất' })).toHaveLength(1);
  const pdfButton = screen.getByRole('button', { name: 'Xuất PDF điểm đã công bố' });
  expect(pdfButton).toBeEnabled();
  fireEvent.click(pdfButton);
  expect(await screen.findByText(/Không tạo được báo cáo PDF: máy chủ thiếu font chữ để tạo PDF\./)).toBeInTheDocument();
  expect(screen.queryByText('Đang chuẩn bị báo cáo…')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
  await waitFor(() => expect(assessmentApi.requestExport).toHaveBeenCalledTimes(2));
  expect(assessmentApi.requestExport).toHaveBeenLastCalledWith('a', 'pdf');
});

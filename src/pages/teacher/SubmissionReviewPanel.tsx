import { useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, FileCheck2, PenLine, ShieldAlert, Undo2, UserRound } from 'lucide-react';
import { assessmentApi } from '@/api/assessment.api';
import type { Assessment, AssessmentSubmission, ExamVersion } from '@/types/assessment.types';
import {
  Alert, AlertDescription, Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label,
  Progress, Textarea,
} from '@/components/ui/shadcn';
import { ExternalTextReview } from './ExternalTextReview';
import { AssessmentAiChat } from './AssessmentAiChat';
import { Content, EvidenceLink, NativeSelect } from './assessmentShared';
import { examAttention } from './assessmentMessages';
import { assessmentLabel, pointsToUnits, unitsToPoints } from './assessmentScores';
import { canApproveReview, proposedUnits } from './assessmentReview';

function Fold({ title, children, defaultOpen = false }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="group rounded-lg border border-ui-border bg-ui-card">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ui-ring/50 [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <ChevronDown className="size-4 shrink-0 text-ui-muted-fg transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-3 border-t border-ui-border px-4 py-3 text-sm">{children}</div>
    </details>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

function SectionCard({ icon, title, children, tone }: { icon: ReactNode; title: string; children: ReactNode; tone?: 'warning' }) {
  return (
    <Card className={tone === 'warning' ? 'gap-3 border-amber-500/50 py-4' : 'gap-3 py-4'}>
      <CardHeader className="flex flex-row items-start gap-2.5">
        <span
          className={tone === 'warning'
            ? 'mt-0.5 grid size-7 shrink-0 place-items-center rounded-md border border-amber-500/40 bg-amber-500/10 text-amber-600'
            : 'mt-0.5 grid size-7 shrink-0 place-items-center rounded-md border border-ui-border bg-ui-muted text-ui-primary'}
          aria-hidden="true"
        >
          {icon}
        </span>
        <CardTitle className="text-sm leading-snug">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">{children}</CardContent>
    </Card>
  );
}

const flagScoreCodes = ['grading_disagreement', 'insufficient_evidence', 'low_confidence', 'short_answer_unclear', 'unreadable_evidence', 'answer_not_found', 'answer_unreadable', 'choice_ambiguous'];

export function SubmissionReviewPanel({ assessment: a, submission: s, roster, examError, run, busy }: {
  assessment: Assessment;
  submission: AssessmentSubmission;
  roster: { id: number; displayName: string }[];
  examError?: string;
  run: (fn: () => Promise<unknown>) => Promise<void>;
  busy: boolean;
}) {
  const review = s.currentReview;
  const reviewVersion = a.examVersions?.find(version => version.id === review?.examVersionId);
  const editable = !!a.capabilities.canReview && !a.archivedAt;
  const canProcess = editable && a.capabilities.canProcess !== false;
  const canWithdraw = (a.capabilities.canReview || a.capabilities.canFinalize) && !a.archivedAt;
  const pendingUploads = (s.uploads ?? []).filter(asset => asset.state === 'uploading' || asset.state === 'verifying');
  const approvedVersions = a.examVersions?.filter(version => version.state === 'approved') ?? [];
  const scorePercent = review?.earnedUnits != null && a.maxScoreUnits > 0
    ? Math.min(100, Math.max(0, (review.earnedUnits / a.maxScoreUnits) * 100))
    : 0;

  return (
    <div className="space-y-3">
      <Card className="gap-4 py-4">
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div className="space-y-0.5">
            <CardTitle className="text-base">Kết quả đề xuất</CardTitle>
            <p className="text-xs text-ui-muted-fg">Điểm AI đề xuất — giáo viên kiểm tra và duyệt trước khi ghi sổ.</p>
          </div>
          {review && (
            <Badge variant={s.publication?.state === 'active' ? 'success' : s.reviewApproved ? 'default' : 'secondary'}>
              {s.publication?.state === 'active' ? 'Đã ghi sổ điểm' : s.reviewApproved ? 'Đã duyệt' : 'Chờ duyệt'}
            </Badge>
          )}
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {review ? (
            <>
              <div className="space-y-2 rounded-lg border border-ui-border bg-ui-bg p-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-medium uppercase tracking-wide text-ui-muted-fg">Điểm đã đánh giá</span>
                  <span className="text-2xl font-semibold tracking-tight">
                    {review.earnedUnits == null ? 'Chưa có điểm' : unitsToPoints(review.earnedUnits)}
                    <span className="text-base font-normal text-ui-muted-fg">/{unitsToPoints(a.maxScoreUnits)}</span>
                  </span>
                </div>
                <Progress value={scorePercent} aria-label="Tỉ lệ điểm đạt được" />
                {review.ungradedMaxUnits > 0 && (
                  <p className="text-xs text-ui-muted-fg">Chưa đánh giá {unitsToPoints(review.ungradedMaxUnits)} điểm. Không quy phần thiếu thành 0.</p>
                )}
              </div>
              {review.flags.length > 0 && (
                <ul className="space-y-1.5" aria-label="Cờ cần lưu ý">
                  {review.flags.map((f, i) => (
                    <li
                      key={`${f.code}-${f.questionKey ?? i}`}
                      role={f.severity === 'blocking' ? 'alert' : undefined}
                      className={
                        f.severity === 'blocking'
                          ? 'flex items-start gap-2 rounded-md border border-ui-destructive/40 bg-ui-destructive/10 px-3 py-2 text-xs text-ui-fg'
                          : 'flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-ui-fg'
                      }
                    >
                      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        <strong>{f.severity === 'blocking' ? 'Cần xử lý' : 'Lưu ý'}</strong> {f.questionKey || ''}: {f.message} ({assessmentLabel(f.resolutionState || 'open')})
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="rounded-lg border border-ui-border bg-ui-bg p-3.5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ui-muted-fg">Chi tiết theo câu</p>
                <Content value={review.effectiveResults} />
              </div>
            </>
          ) : (
            <p className="text-ui-muted-fg">Chưa có bản đánh giá để duyệt.</p>
          )}
          {s.reviewApproved && (
            <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-600">
              <CheckCircle2 className="size-4" aria-hidden="true" />Đã duyệt bản hiện tại
            </p>
          )}
          {editable && review && !s.reviewApproved && (
            <Button className="w-full" disabled={busy || !canApproveReview(s)} onClick={() => void run(() => assessmentApi.approveReview(a.id, s, a.contextRevision))}>
              <CheckCircle2 aria-hidden="true" />Xác nhận đã kiểm tra và duyệt bài này
            </Button>
          )}
        </CardContent>
      </Card>

      <AssessmentAiChat assessmentId={a.id} submissionId={s.id} busy={busy} />

      {editable && review?.flags.filter(f => flagScoreCodes.includes(f.code) && f.resolutionState !== 'resolved' && f.questionKey).map(f => (
        <SectionCard key={`${f.code}:${f.questionKey}`} tone="warning" icon={<ShieldAlert className="size-4" />} title={`Kiểm tra bằng chứng và xác nhận điểm câu ${f.questionKey}: ${f.message}`}>
          <form
            className="space-y-2"
            onSubmit={e => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const reason = String(form.get('reason'));
              void run(() => assessmentApi.review(a.id, s, [{ questionKey: f.questionKey!, earnedUnits: pointsToUnits(Number(form.get('score'))), reason }], [{ code: f.code, questionKey: f.questionKey!, action: 'confirm_score', reason }]));
            }}
          >
            <Field id={`flag-score-${f.code}-${f.questionKey}`} label="Điểm sau khi kiểm tra">
              <Input id={`flag-score-${f.code}-${f.questionKey}`} name="score" type="number" min="0" max={unitsToPoints(a.maxScoreUnits)} step="0.001" required />
            </Field>
            <Field id={`flag-reason-${f.code}-${f.questionKey}`} label="Lý do xác nhận">
              <Input id={`flag-reason-${f.code}-${f.questionKey}`} name="reason" required />
            </Field>
            <div className="flex flex-wrap gap-2">
              {proposedUnits(review, f.questionKey!) !== null && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    const reason = 'Giáo viên đã kiểm tra bằng chứng và đồng ý điểm AI đề xuất.';
                    void run(() => assessmentApi.review(a.id, s, [{ questionKey: f.questionKey!, earnedUnits: proposedUnits(review, f.questionKey!)!, reason }], [{ code: f.code, questionKey: f.questionKey!, action: 'confirm_score', reason }]));
                  }}
                >Đồng ý điểm AI đề xuất ({unitsToPoints(proposedUnits(review, f.questionKey!)!)} điểm)</Button>
              )}
              <Button disabled={busy}>Xác nhận điểm và xử lý cảnh báo</Button>
            </div>
          </form>
        </SectionCard>
      ))}

      {editable && review?.flags.filter(f => f.code === 'drawing_review_required' && f.resolutionState !== 'resolved' && f.questionKey).map(f => (
        <SectionCard key={f.questionKey} tone="warning" icon={<PenLine className="size-4" />} title={`Giáo viên cần kiểm tra trực tiếp hình câu ${f.questionKey} và cho điểm theo rubric.`}>
          <form
            className="space-y-2"
            onSubmit={e => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const reason = String(form.get('reason'));
              void run(() => assessmentApi.review(a.id, s, [{ questionKey: f.questionKey!, earnedUnits: pointsToUnits(Number(form.get('score'))), reason }], [{ code: 'drawing_review_required', questionKey: f.questionKey!, action: 'confirm_drawing', reason }]));
            }}
          >
            <Field id={`drawing-score-${f.questionKey}`} label="Điểm hình đã kiểm tra">
              <Input id={`drawing-score-${f.questionKey}`} name="score" type="number" min="0" max={unitsToPoints(a.maxScoreUnits)} step="0.001" required />
            </Field>
            <Field id={`drawing-reason-${f.questionKey}`} label="Nhận xét kiểm tra hình">
              <Input id={`drawing-reason-${f.questionKey}`} name="reason" required />
            </Field>
            <Button disabled={busy}>Xác nhận hình và lưu điểm</Button>
          </form>
        </SectionCard>
      ))}

      {editable && (
        <SectionCard icon={<UserRound className="size-4" />} title="Học sinh của bài">
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={e => { e.preventDefault(); const id = Number(new FormData(e.currentTarget).get('identity')); void run(() => assessmentApi.identity(a.id, s, id)); }}
          >
            <div className="min-w-48 flex-1 space-y-1.5">
              <Label htmlFor="assessment-identity">Xác nhận học sinh</Label>
              <NativeSelect id="assessment-identity" name="identity" required defaultValue={s.studentId || ''}>
                <option value="">Chọn học sinh trong lớp</option>
                {roster.map(r => <option value={r.id} key={r.id}>{r.displayName}</option>)}
              </NativeSelect>
            </div>
            <Button disabled={busy}>Xác nhận danh tính</Button>
          </form>
          <p className="text-xs text-ui-muted-fg">Trạng thái danh tính: {assessmentLabel(s.identityState)}</p>
        </SectionCard>
      )}

      {editable && review && (
        <Fold title="Điều chỉnh điểm theo câu">
          <form
            className="space-y-2"
            onSubmit={e => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              void run(() => assessmentApi.review(a.id, s, [{ questionKey: String(form.get('question')), earnedUnits: pointsToUnits(Number(form.get('score'))), reason: String(form.get('reason')) }]));
            }}
          >
            <div className="grid gap-2 sm:grid-cols-2">
              <Field id="assessment-adjust-question" label="Câu cần sửa điểm">
                <Input id="assessment-adjust-question" name="question" pattern="[A-Za-z0-9_.-]+" required />
              </Field>
              <Field id="assessment-adjust-score" label="Điểm điều chỉnh">
                <Input id="assessment-adjust-score" name="score" type="number" min="0" max={unitsToPoints(a.maxScoreUnits)} step="0.001" required />
              </Field>
            </div>
            <Field id="assessment-adjust-reason" label="Lý do điều chỉnh">
              <Input id="assessment-adjust-reason" name="reason" required />
            </Field>
            <Button disabled={busy}>Lưu điều chỉnh điểm</Button>
          </form>
        </Fold>
      )}

      <Fold title="Câu trả lời đã đọc">
        {s.answers?.length ? s.answers.map(answer => (
          <details key={answer.id} className="rounded-md border border-ui-border bg-ui-bg px-3 py-2">
            <summary className="cursor-pointer text-sm font-medium">Câu {answer.questionKey} — {answer.observationState}</summary>
            <div className="mt-2 space-y-2">
              <Content value={answer.content} />
              {canProcess && typeof answer.content === 'object' && answer.content !== null && 'selectedOptionId' in answer.content && (
                <form
                  className="space-y-2"
                  onSubmit={e => {
                    e.preventDefault();
                    const form = new FormData(e.currentTarget);
                    void run(() => assessmentApi.correctAnswer(a.id, s, answer.questionKey, answer.id, { ...answer.content as object, selectedOptionId: String(form.get('option')), ambiguityCodes: [] }, String(form.get('reason'))));
                  }}
                >
                  <Field id={`answer-option-${answer.id}`} label="Lựa chọn cuối cùng đã đọc">
                    <Input id={`answer-option-${answer.id}`} name="option" defaultValue={String((answer.content as { selectedOptionId: unknown }).selectedOptionId || '')} required />
                  </Field>
                  <Field id={`answer-option-reason-${answer.id}`} label="Lý do xác nhận lựa chọn">
                    <Input id={`answer-option-reason-${answer.id}`} name="reason" required />
                  </Field>
                  <Button disabled={busy}>Sửa lựa chọn và chấm lại</Button>
                </form>
              )}
              {canProcess && typeof answer.content === 'object' && answer.content !== null && 'text' in answer.content && (
                <form
                  className="space-y-2"
                  onSubmit={e => {
                    e.preventDefault();
                    const form = new FormData(e.currentTarget);
                    void run(() => assessmentApi.correctAnswer(a.id, s, answer.questionKey, answer.id, { ...answer.content as object, text: String(form.get('text')) }, String(form.get('reason'))));
                  }}
                >
                  <Field id={`answer-text-${answer.id}`} label="Nội dung đọc chính xác">
                    <Textarea id={`answer-text-${answer.id}`} name="text" defaultValue={String((answer.content as { text: unknown }).text)} required />
                  </Field>
                  <Field id={`answer-text-reason-${answer.id}`} label="Lý do sửa">
                    <Input id={`answer-text-reason-${answer.id}`} name="reason" required />
                  </Field>
                  <Button disabled={busy}>Lưu và xử lý lại câu</Button>
                </form>
              )}
              {canProcess && (() => {
                const content = (typeof answer.content === 'object' && answer.content !== null ? answer.content : {}) as Record<string, unknown>;
                const docQuestions = (reviewVersion?.document.questions ?? []) as { questionKey?: string; kind?: string; statements?: { id: string; text?: string }[] }[];
                const docQuestion = docQuestions.find(q => q.questionKey === answer.questionKey);
                const contentStatements = (content.statements && typeof content.statements === 'object' ? content.statements : {}) as Record<string, unknown>;
                const isTrueFalse = docQuestion?.kind === 'true_false_group' || 'statements' in content;
                if (!isTrueFalse) return null;
                const statements = docQuestion?.statements?.length
                  ? docQuestion.statements
                  : Object.keys(contentStatements).map(id => ({ id, text: undefined as string | undefined }));
                if (!statements.length) return null;
                const currentValue = (id: string) => {
                  const value = contentStatements[id];
                  return value === true || value === 'true' ? 'true' : value === false || value === 'false' ? 'false' : '';
                };
                return (
                  <form
                    className="space-y-2"
                    onSubmit={e => {
                      e.preventDefault();
                      const form = new FormData(e.currentTarget);
                      const statementsValue: Record<string, boolean> = {};
                      for (const statement of statements) statementsValue[statement.id] = String(form.get(`stmt-${statement.id}`)) === 'true';
                      void run(() => assessmentApi.correctAnswer(a.id, s, answer.questionKey, answer.id, { ...content, statements: statementsValue, ambiguityCodes: [] }, String(form.get('reason'))));
                    }}
                  >
                    <p className="text-xs text-ui-muted-fg">Bài đọc chưa ra đáp án Đúng/Sai. Chọn kết quả đọc được cho từng mệnh đề rồi chấm lại câu.</p>
                    {statements.map(statement => (
                      <Field key={statement.id} id={`answer-statement-${answer.id}-${statement.id}`} label={`Mệnh đề ${statement.id}${statement.text ? ` · ${statement.text}` : ''}`}>
                        <NativeSelect id={`answer-statement-${answer.id}-${statement.id}`} name={`stmt-${statement.id}`} defaultValue={currentValue(statement.id)} required>
                          <option value="">Chọn Đúng/Sai</option>
                          <option value="true">Đúng</option>
                          <option value="false">Sai</option>
                        </NativeSelect>
                      </Field>
                    ))}
                    <Field id={`answer-statements-reason-${answer.id}`} label="Lý do xác nhận đáp án Đúng/Sai">
                      <Input id={`answer-statements-reason-${answer.id}`} name="reason" required />
                    </Field>
                    <Button disabled={busy}>Sửa đáp án Đúng/Sai và chấm lại</Button>
                  </form>
                );
              })()}
            </div>
          </details>
        )) : <p className="text-ui-muted-fg">Chưa đọc được câu trả lời nào.</p>}
      </Fold>

      {canProcess && a.externalTextEnabled && !s.manualOnly && s.publication?.state !== 'active' && (
        <ExternalTextReview key={`${s.id}:${s.inputRevision}:${review?.id ?? ''}`} assessmentId={a.id} submission={s} busy={busy} run={run} />
      )}
      {s.manualOnly && <Alert><AlertDescription>Bài này được chấm thủ công.</AlertDescription></Alert>}

      {editable && !s.manualOnly && s.publication?.state !== 'active' && (
        <Fold title="Chọn chấm thủ công cho bài này">
          <p className="text-ui-muted-fg">Thao tác này dừng các lượt xử lý tự động mới cho bài và yêu cầu tạo kết quả chấm thủ công.</p>
          <Button variant="outline" disabled={busy} onClick={() => void run(() => assessmentApi.selectManualOnly(a.id, s))}>Xác nhận chấm thủ công</Button>
        </Fold>
      )}

      {editable && s.uploadReady && <ManualReview assessment={a} submission={s} busy={busy} run={run} />}

      {a.capabilities.canProcess && !a.archivedAt && (
        <Fold title="Bổ sung trang cho bài">
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={e => {
              e.preventDefault();
              const form = e.currentTarget;
              const files = new FormData(form).getAll('files').filter((file): file is File => file instanceof File && file.size > 0);
              void run(async () => { for (const file of files) await assessmentApi.upload(a.id, s.id, file); form.reset(); });
            }}
          >
            <div className="min-w-56 flex-1 space-y-1.5">
              <Label htmlFor="assessment-more-pages">Bổ sung trang cho đúng bài này</Label>
              <input id="assessment-more-pages" name="files" type="file" accept="image/jpeg,image/png,application/pdf" multiple required className="block w-full text-sm text-ui-muted-fg file:mr-3 file:rounded-md file:border file:border-ui-border file:bg-ui-secondary file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ui-fg" />
            </div>
            <Button disabled={busy}>Tải thêm trang</Button>
          </form>
          {!!pendingUploads.length && (
            <div className="space-y-2 rounded-md border border-ui-border p-3">
              <h4 className="text-sm font-semibold">File đang tải hoặc xác thực</h4>
              {pendingUploads.map(asset => (
                (asset.state === 'uploading' || asset.verificationFailed) && a.capabilities.canProcess && !a.archivedAt ? (
                  <label key={asset.id} className="block space-y-1 text-sm">
                    <span>{asset.verificationFailed ? 'Xác thực lỗi. Chọn lại file ' : 'Chọn lại file '}{asset.name}</span>
                    <input
                      type="file"
                      accept={asset.mime}
                      disabled={busy}
                      className="block w-full text-sm"
                      onChange={event => {
                        const file = event.currentTarget.files?.[0];
                        event.currentTarget.value = '';
                        if (file) void run(() => assessmentApi.upload(a.id, s.id, file, asset.id));
                      }}
                    />
                  </label>
                ) : <p key={asset.id} className="text-sm text-ui-muted-fg">{asset.name} · {asset.state === 'verifying' ? 'Đang xác thực' : 'Chờ tải'}</p>
              ))}
            </div>
          )}
        </Fold>
      )}

      {examError && <Alert variant="destructive"><AlertDescription>{examAttention[examError]}</AlertDescription></Alert>}
      {canProcess && !s.publication && (examError === 'exam_version_confirmation_required' || examError === 'exam_code_conflict') && approvedVersions.length > 0 && (
        <SectionCard icon={<FileCheck2 className="size-4" />} title="Xác nhận phiên bản đề">
          <form
            className="space-y-2"
            onSubmit={event => {
              event.preventDefault();
              const versionId = String(new FormData(event.currentTarget).get('version'));
              void run(() => assessmentApi.assignExamVersion(a.id, s, versionId));
            }}
          >
            <Field id="assessment-exam-version" label="Phiên bản đề đã đối chiếu">
              <NativeSelect id="assessment-exam-version" name="version" required defaultValue="">
                <option value="">Chọn phiên bản đã duyệt</option>
                {approvedVersions.map(version => <option key={version.id} value={version.id}>Mã {version.examCode} · Phiên bản {version.versionNumber}</option>)}
              </NativeSelect>
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" required className="size-4 accent-ui-primary" />
              <span>Tôi đã đối chiếu ảnh và xác nhận đúng phiên bản đề</span>
            </label>
            <Button disabled={busy}>Xác nhận và xử lý lại bài</Button>
          </form>
        </SectionCard>
      )}

      {reviewVersion && <Fold title={`Đáp án và tiêu chí của mã đề ${reviewVersion.examCode}`}><Content value={reviewVersion.document} /></Fold>}
      {s.publishedReview && s.publishedReview.id !== review?.id && <Fold title="Bản điểm đã công bố trước đó"><Content value={s.publishedReview.effectiveResults} /></Fold>}

      {canWithdraw && s.publication?.state === 'active' && (
        <SectionCard icon={<Undo2 className="size-4" />} title="Rút điểm khỏi sổ">
          <form
            className="space-y-2"
            onSubmit={e => { e.preventDefault(); const reason = String(new FormData(e.currentTarget).get('withdrawReason')); void run(() => assessmentApi.withdraw(a.id, s.publication!.id, s.publication!.revision, reason)); }}
          >
            <Field id="assessment-withdraw-reason" label="Lý do rút điểm">
              <Input id="assessment-withdraw-reason" name="withdrawReason" required />
            </Field>
            <Button variant="destructive" disabled={busy}>Rút điểm khỏi sổ</Button>
          </form>
        </SectionCard>
      )}
    </div>
  );
}

function ManualReview({ assessment, submission, busy, run }: {
  assessment: Assessment;
  submission: AssessmentSubmission;
  busy: boolean;
  run: (action: () => Promise<unknown>) => Promise<void>;
}) {
  const [versionId, setVersionId] = useState('');
  const versions = assessment.examVersions?.filter(version => version.state === 'approved') ?? [];
  if (!versions.length) return null;
  const version = versions.find(item => item.id === versionId);
  const questions = version?.document.questions as { questionKey: string; text: string; maxUnits: number }[] | undefined;
  return (
    <Fold title="Chấm thủ công từ bài gốc">
      {assessment.capabilities.canProcess !== false && submission.uploads?.filter(asset => asset.state === 'sealed').map(asset => (
        <EvidenceLink key={asset.id} assessmentId={assessment.id} assetId={asset.id} />
      ))}
      <form
        key={versionId}
        className="space-y-2"
        onSubmit={event => {
          event.preventDefault();
          if (!version || !questions?.length) return;
          const values = new FormData(event.currentTarget);
          const scores = questions.map(question => ({ questionKey: question.questionKey, earnedUnits: pointsToUnits(Number(values.get(question.questionKey))) }));
          void run(() => assessmentApi.manualReview(assessment.id, submission, version as ExamVersion, String(values.get('reason')), scores));
        }}
      >
        <Field id="assessment-manual-version" label="Đề đã duyệt">
          <NativeSelect id="assessment-manual-version" value={versionId} required onChange={event => setVersionId(event.target.value)}>
            <option value="">Chọn đúng mã đề</option>
            {versions.map(item => <option key={item.id} value={item.id}>Mã {item.examCode} · Phiên bản {item.versionNumber}</option>)}
          </NativeSelect>
        </Field>
        {questions?.map(question => (
          <Field key={question.questionKey} id={`assessment-manual-${question.questionKey}`} label={`Câu ${question.questionKey} · ${question.text} · Tối đa ${unitsToPoints(question.maxUnits)} điểm`}>
            <Input id={`assessment-manual-${question.questionKey}`} name={question.questionKey} type="number" min="0" max={unitsToPoints(question.maxUnits)} step="0.001" required />
          </Field>
        ))}
        <Field id="assessment-manual-reason" label="Lý do chấm thủ công">
          <Input id="assessment-manual-reason" name="reason" maxLength={1000} required />
        </Field>
        <Button disabled={busy || !questions?.length}>Lưu bản chấm thủ công</Button>
      </form>
    </Fold>
  );
}

import { useQuery } from '@tanstack/react-query';
import { assessmentApi } from '@/api/assessment.api';
import type { AssessmentSubmission } from '@/types/assessment.types';
import { needsAttention } from './assessmentReview';
import { examAttention } from './assessmentMessages';

/**
 * Shared queries + derived counters for one grading run. Used by both the run
 * overview page and the submission review workspace so the two cannot drift on
 * what "needs attention", "ready to process" or "exam review pending" means.
 */
export function useAssessmentRun(id: string, submissionPage = 1) {
  const detail = useQuery({
    queryKey: ['assessments', id],
    queryFn: () => assessmentApi.detail(id),
    refetchInterval: 15000,
  });
  const submissions = useQuery({
    queryKey: ['assessments', id, 'submissions', submissionPage],
    queryFn: () => assessmentApi.submissions(id, submissionPage),
    refetchInterval: query => {
      const items = query.state.data?.items;
      return !items || items.some(row => ['queued', 'running'].includes(row.processingState) || row.uploadReady === false) ? 5000 : false;
    },
  });
  const progress = useQuery({
    queryKey: ['assessments', id, 'progress'],
    queryFn: () => assessmentApi.progress(id),
    refetchInterval: query => {
      const jobs = query.state.data?.jobs;
      return !jobs || jobs.some(job => ['pending', 'dispatched', 'queued', 'running', 'retry_wait'].includes(job.state)) ? 5000 : false;
    },
  });
  const roster = useQuery({
    queryKey: ['assessments', id, 'roster'],
    queryFn: () => assessmentApi.roster(detail.data!.classId, detail.data!.subjectId),
    enabled: !!detail.data && !detail.data.roster,
  });

  const a = detail.data;
  const students = a ? (a.roster ?? roster.data ?? []) : [];
  const rows = submissions.data?.items ?? [];
  const writable = !!a && !a.archivedAt;
  const canProcess = !!a && writable && (a.capabilities.canProcess ?? Boolean(a.capabilities.canReview));
  const readyRows = rows.filter(row => row.uploadReady !== false && !row.manualOnly && row.processingState === 'idle');
  const existingStudentIds = new Set(rows.flatMap(row => (row.studentId === null ? [] : [row.studentId])));
  const jobs = progress.data?.jobs ?? [];
  const needsExamReview = new Map<string, { id: string; code: string }>();
  for (const job of jobs) {
    if (!job.submissionId || job.state !== 'paused' || !job.lastErrorCode || !examAttention[job.lastErrorCode]) continue;
    const row = rows.find(item => item.id === job.submissionId);
    if (!row || row.inputRevision !== job.inputRevision || row.processingState !== 'paused') continue;
    if (!needsExamReview.has(job.submissionId)) needsExamReview.set(job.submissionId, { id: job.id, code: job.lastErrorCode });
  }
  const attentionRows = rows.filter(needsAttention);
  const approvedCount = rows.filter(row => row.reviewApproved || row.publication?.state === 'active').length;
  const busyCount = rows.filter(row => ['queued', 'running'].includes(row.processingState)).length;
  const publishedCount = rows.filter(row => row.publication?.state === 'active').length;

  return {
    detail, submissions, progress, roster,
    a, students, rows, writable, canProcess, readyRows, existingStudentIds,
    jobs, needsExamReview, attentionRows, approvedCount, busyCount, publishedCount,
  };
}

/** The next row that still needs the teacher, cycling after `currentId` (or the first one). */
export function nextAttentionAfter(rows: AssessmentSubmission[], currentId: string): string {
  const attention = rows.filter(needsAttention);
  if (!attention.length) return '';
  const index = attention.findIndex(row => row.id === currentId);
  return attention[(index + 1) % attention.length].id;
}

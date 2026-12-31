import { useState, type FormEvent } from 'react';
import { Bot, Send, Sparkles } from 'lucide-react';
import { assessmentApi } from '@/api/assessment.api';
import { cn } from '@/lib/utils';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Textarea } from '@/components/ui/shadcn';

type ChatMessage = { role: 'user' | 'assistant'; content: string };

const SUGGESTIONS = [
  'Vì sao câu này bị trừ điểm?',
  'Tóm tắt các lỗi sai chính của bài',
  'Gợi ý nhận xét ngắn cho học sinh',
];

function normalizeAnswer(answer: string | string[] | null | undefined): string {
  if (Array.isArray(answer)) return answer.filter(Boolean).join('\n');
  return typeof answer === 'string' ? answer : '';
}

function errorText(error: unknown): string {
  const status = (error as { response?: { status?: number } })?.response?.status;
  if (status === 404 || status === 501) return 'Trợ lý AI chấm bài chưa được bật trên hệ thống này.';
  const message = (error as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  if (Array.isArray(message)) return message.join('. ');
  if (typeof message === 'string' && message) return message;
  return error instanceof Error ? error.message : 'Không gửi được câu hỏi. Vui lòng thử lại.';
}

/**
 * "Hỏi AI": teacher asks about the submission currently open in the review
 * workspace. The answer comes from the assessment inference service through
 * POST /assessments/:id/submissions/:sid/ai-chat { question } -> { answer }.
 */
export function AssessmentAiChat({ assessmentId, submissionId, busy }: {
  assessmentId: string;
  submissionId: string;
  busy?: boolean;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function ask(text: string) {
    const trimmed = text.trim();
    if (!trimmed || pending) return;
    setError('');
    setQuestion('');
    setMessages(old => [...old, { role: 'user', content: trimmed }]);
    setPending(true);
    try {
      const result = await assessmentApi.aiChat(assessmentId, submissionId, trimmed);
      const answer = normalizeAnswer(result?.answer);
      setMessages(old => [...old, { role: 'assistant', content: answer || 'AI chưa trả về nội dung.' }]);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setPending(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(question);
  }

  return (
    <Card className="gap-3 py-4" aria-label="Hỏi AI về bài này">
      <CardHeader className="flex flex-row items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-ui-border bg-ui-muted text-ui-primary" aria-hidden="true"><Bot className="size-4" /></span>
        <div className="space-y-0.5">
          <CardTitle className="text-base">Hỏi AI</CardTitle>
          <CardDescription>Hỏi về điểm, tiêu chí hoặc nhận xét cho bài đang mở. AI chỉ dựa trên kết quả chấm và cờ cảnh báo của bài này.</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {messages.length > 0 && (
          <ul className="max-h-64 space-y-2 overflow-y-auto pr-1" aria-label="Hội thoại với AI">
            {messages.map((item, index) => (
              <li
                key={index}
                className={cn(
                  'rounded-lg border px-3 py-2 text-sm',
                  item.role === 'user'
                    ? 'border-ui-border bg-ui-muted text-ui-fg'
                    : 'border-ui-primary/30 bg-ui-primary/5 text-ui-fg',
                )}
              >
                <span className="mb-0.5 block text-[0.68rem] font-semibold uppercase tracking-wide text-ui-muted-fg">
                  {item.role === 'user' ? 'Giáo viên' : 'AI'}
                </span>
                <span className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{item.content}</span>
              </li>
            ))}
          </ul>
        )}

        {messages.length === 0 && (
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTIONS.map(suggestion => (
              <button
                key={suggestion}
                type="button"
                disabled={pending || busy}
                onClick={() => void ask(suggestion)}
                className="inline-flex items-center gap-1.5 rounded-full border border-ui-border bg-ui-bg px-3 py-1.5 text-xs text-ui-muted-fg transition-colors hover:bg-ui-accent hover:text-ui-accent-fg disabled:opacity-50"
              >
                <Sparkles className="size-3.5" aria-hidden="true" />{suggestion}
              </button>
            ))}
          </div>
        )}

        {pending && <p role="status" className="text-xs text-ui-muted-fg">AI đang xem kết quả chấm của bài… (câu trả lời có thể mất tới khoảng 1 phút)</p>}
        {error && <p role="alert" className="text-sm text-ui-destructive">{error}</p>}

        <form className="space-y-2" onSubmit={onSubmit}>
          <Textarea
            aria-label="Câu hỏi cho AI"
            placeholder="Nhập câu hỏi về bài làm này…"
            rows={2}
            value={question}
            onChange={event => setQuestion(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                void ask(question);
              }
            }}
            disabled={pending || busy}
          />
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={pending || busy || !question.trim()}>
              <Send aria-hidden="true" />Gửi câu hỏi
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

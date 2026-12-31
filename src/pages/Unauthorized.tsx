import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Home, ShieldAlert } from 'lucide-react';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/shadcn';

/**
 * Shown when `ProtectedRoute` denies a role-gated route (BUG-QT-S2). The route
 * used to render the marketing ComingSoon page, which read as "feature not
 * built" instead of "your account cannot open this page".
 */
export default function Unauthorized() {
  const navigate = useNavigate();
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-xl items-center px-4 py-12 sm:px-6">
      <Card className="w-full gap-4 py-6" role="alert">
        <CardHeader className="flex flex-row items-start gap-3">
          <span
            className="grid size-10 shrink-0 place-items-center rounded-lg border border-ui-border bg-ui-muted text-ui-primary"
            aria-hidden="true"
          >
            <ShieldAlert className="size-5" />
          </span>
          <div className="space-y-1">
            <CardTitle className="text-lg">Bạn không có quyền truy cập trang này</CardTitle>
            <CardDescription>
              Tài khoản của bạn không được phép mở trang này. Nếu đây là nhầm lẫn, hãy liên hệ quản trị viên trường hoặc quay về trang chủ.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/">
              <Home aria-hidden="true" />
              Về trang chủ
            </Link>
          </Button>
          <Button type="button" variant="outline" onClick={() => navigate(-1)}>
            <ArrowLeft aria-hidden="true" />
            Quay lại
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}

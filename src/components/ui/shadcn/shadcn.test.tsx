import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  Empty,
  EmptyDescription,
  EmptyTitle,
  Input,
  Kbd,
  Label,
  Progress,
  Separator,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from './index';

afterEach(cleanup);

describe('shadcn-style primitives', () => {
  it('renders Button variants and supports asChild', () => {
    render(
      <>
        <Button variant="destructive" size="sm">Xoá</Button>
        <Button asChild><a href="/x">Mở</a></Button>
      </>,
    );
    const destructive = screen.getByRole('button', { name: 'Xoá' });
    expect(destructive).toHaveAttribute('data-variant', 'destructive');
    expect(destructive).toHaveAttribute('data-size', 'sm');
    expect(destructive.className).toContain('bg-ui-destructive');
    const link = screen.getByRole('link', { name: 'Mở' });
    expect(link).toHaveAttribute('data-slot', 'button');
  });

  it('renders Card, Badge, Alert, Kbd, Skeleton and Progress', () => {
    render(
      <>
        <Card>
          <CardHeader><CardTitle>Đợt chấm</CardTitle></CardHeader>
          <CardContent>Nội dung</CardContent>
        </Card>
        <Badge variant="success">Đã duyệt</Badge>
        <Alert variant="destructive"><AlertTitle>Lỗi</AlertTitle><AlertDescription>Thử lại</AlertDescription></Alert>
        <Kbd>N</Kbd>
        <Skeleton data-testid="skeleton" />
        <Progress value={40} aria-label="Tiến độ" />
      </>,
    );
    expect(screen.getByText('Đợt chấm')).toBeInTheDocument();
    expect(screen.getByText('Đã duyệt').className).toContain('bg-emerald-500/10');
    expect(screen.getByRole('alert')).toHaveAttribute('data-slot', 'alert');
    expect(screen.getByText('N')).toHaveAttribute('data-slot', 'kbd');
    expect(screen.getByTestId('skeleton')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('switches Tabs content', () => {
    render(
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Tổng quan</TabsTrigger>
          <TabsTrigger value="upload">Tải bài</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">Nội dung tổng quan</TabsContent>
        <TabsContent value="upload">Nội dung tải bài</TabsContent>
      </Tabs>,
    );
    expect(screen.getByText('Nội dung tổng quan')).toBeInTheDocument();
    expect(screen.queryByText('Nội dung tải bài')).not.toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Tải bài' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Tải bài' }));
    expect(screen.getByText('Nội dung tải bài')).toBeInTheDocument();
  });

  it('opens a Dialog with title and description', () => {
    render(
      <Dialog>
        <DialogTrigger asChild><Button>Mở hộp thoại</Button></DialogTrigger>
        <DialogContent>
          <DialogTitle>Xác nhận</DialogTitle>
          <DialogDescription>Chốt điểm?</DialogDescription>
        </DialogContent>
      </Dialog>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Mở hộp thoại' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Xác nhận')).toBeInTheDocument();
    expect(screen.getByText('Chốt điểm?')).toBeInTheDocument();
  });

  it('renders form controls, collapsible, tooltip and empty states', () => {
    render(
      <>
        <Label htmlFor="student">Học sinh</Label>
        <Input id="student" placeholder="Tên" />
        <Textarea aria-label="Ghi chú" />
        <Checkbox aria-label="Chọn bài" />
        <Collapsible defaultOpen>
          <CollapsibleTrigger>Chi tiết</CollapsibleTrigger>
          <CollapsibleContent>Nội dung mở rộng</CollapsibleContent>
        </Collapsible>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger>Gợi ý</TooltipTrigger>
            <TooltipContent>Nội dung gợi ý</TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <Empty>
          <EmptyTitle>Chưa có bài</EmptyTitle>
          <EmptyDescription>Tải bài để bắt đầu</EmptyDescription>
        </Empty>
        <Separator />
      </>,
    );
    expect(screen.getByLabelText('Học sinh')).toHaveAttribute('data-slot', 'input');
    expect(screen.getByLabelText('Ghi chú')).toHaveAttribute('data-slot', 'textarea');
    expect(screen.getByRole('checkbox', { name: 'Chọn bài' })).toHaveAttribute('data-slot', 'checkbox');
    expect(screen.getByText('Nội dung mở rộng')).toBeInTheDocument();
    expect(screen.getByText('Gợi ý')).toBeInTheDocument();
    expect(screen.getByText('Chưa có bài')).toBeInTheDocument();
  });

  it('renders Table primitives', () => {
    render(
      <Table>
        <TableHeader>
          <TableRow><TableHead>Học sinh</TableHead></TableRow>
        </TableHeader>
        <TableBody>
          <TableRow><TableCell>An</TableCell></TableRow>
        </TableBody>
      </Table>,
    );
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Học sinh' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'An' })).toBeInTheDocument();
  });
});

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AssessmentPageViewer } from './AssessmentPageViewer';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const regions = [
  { id: 'r1', polygon: [[0.1, 0.1], [0.4, 0.1], [0.4, 0.3], [0.1, 0.3]], text: 'Câu 1' },
];

describe('AssessmentPageViewer (DOM fallback)', () => {
  it('zooms in, out and resets the image with the zoom bar', () => {
    render(<AssessmentPageViewer url="https://storage.example/page.jpg" pageNumber={2} regions={regions} />);
    const smaller = screen.getByRole('button', { name: 'Thu nhỏ ảnh' });
    const larger = screen.getByRole('button', { name: 'Phóng to ảnh' });
    const reset = screen.getByRole('button', { name: 'Đặt lại cỡ ảnh' });
    expect(smaller).toBeDisabled();
    expect(reset).toBeDisabled();
    expect(screen.getByText('100%')).toBeInTheDocument();

    fireEvent.click(larger);
    expect(screen.getByText('125%')).toBeInTheDocument();
    expect(smaller).toBeEnabled();

    fireEvent.click(reset);
    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('emits normalized points when drawing and draws regions/primary overlays', () => {
    const onAddPoint = vi.fn();
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, width: 100, height: 200, right: 100, bottom: 200, x: 0, y: 0, toJSON: () => ({}),
    });
    render(
      <AssessmentPageViewer
        url="https://storage.example/page.jpg"
        pageNumber={1}
        regions={regions}
        drawing
        points={[[0.1, 0.1]]}
        onAddPoint={onAddPoint}
      />,
    );
    const overlay = screen.getByRole('img', { name: 'Vùng chọn tờ giấy chính' });
    fireEvent.click(overlay, { clientX: 50, clientY: 100 });
    expect(onAddPoint).toHaveBeenCalledWith([0.5, 0.5]);
  });

  it('shows the watermark and the page region label', () => {
    render(
      <AssessmentPageViewer
        url="https://storage.example/page.jpg"
        pageNumber={3}
        watermark="gv@truong.edu.vn · 31/12/2026"
        primaryPolygon={[[0.05, 0.05], [0.95, 0.05], [0.95, 0.95]]}
      />,
    );
    expect(screen.getByTestId('evidence-watermark').textContent).toContain('gv@truong.edu.vn');
    expect(screen.getByRole('region', { name: 'Khung ảnh trang bài 3' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Trang bài 3' })).toBeInTheDocument();
  });
});

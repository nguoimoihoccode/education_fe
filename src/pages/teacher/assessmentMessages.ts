import { jobErrorMessage } from './assessmentScores';

export const examAttention: Record<string, string> = {
  exam_code_conflict: 'Mã hoặc nội dung trên bài khác đề đang đối chiếu. Kiểm tra ảnh gốc và mã đề.',
  exam_version_confirmation_required: 'Chưa đủ thông tin để xác nhận phiên bản đề. Bổ sung trang hoặc chọn mã đề đã kiểm tra.',
  exam_import_pending: 'Bài đang chờ nhập và duyệt đáp án Word của mã đề này.',
};

/**
 * Vietnamese reason for a failed grading job (run banner + review workspace).
 * `privacy_layout_review_required` means the privacy layout pass could not
 * confirm a safe paper region or the reader could not tell the page role
 * (worker `private_layout.py` / `extract_grade.py`) — the teacher can retry,
 * draw the paper region again on the page, or grade manually (BUG-QT-17).
 */
export function jobFailureMessage(code?: string | null): string {
  if (code === 'privacy_layout_review_required') {
    return 'Không xác định được vùng giấy chính hoặc loại trang bài trên ảnh. Hãy bấm «Thử lại công việc»; nếu vẫn lỗi, mở bài và dùng «Chọn lại tờ giấy chính» để vẽ vùng giấy cần chấm, hoặc chuyển sang chấm thủ công.';
  }
  return jobErrorMessage(code);
}

/** Vietnamese reason for a failed export job (`exportStatus.errorCode`). */
export function exportErrorMessage(code?: string | null): string {
  if (code === 'pdf_font_unavailable') return 'máy chủ thiếu font chữ để tạo PDF.';
  if (code === 'export_expired') return 'yêu cầu xuất đã hết hạn.';
  if (code === 'export_not_found') return 'không tìm thấy yêu cầu xuất.';
  return 'dịch vụ xuất báo cáo gặp lỗi.';
}

export function message(error: unknown) {
  const response = (error as { response?: { data?: { message?: string | string[]; error?: string } } })?.response;
  const code = response?.data?.error;
  if (code === 'ASSESSMENT_PILOT_PAUSED') return 'Chấm bài tự động cho lớp và môn này đang tạm dừng. Vẫn sửa và duyệt được điểm đã có; liên hệ quản trị viên để mở lại.';
  if (code === 'ASSESSMENT_PILOT_CLOSED') return 'Lớp và môn này chưa được mở thí điểm chấm bài tự động. Liên hệ quản trị viên để mở.';
  const text = response?.data?.message;
  return Array.isArray(text) ? text.join('. ') : text || (error instanceof Error ? error.message : 'Không thể thực hiện. Vui lòng tải lại dữ liệu.');
}

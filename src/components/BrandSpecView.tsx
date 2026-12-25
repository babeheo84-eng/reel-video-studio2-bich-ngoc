import React from 'react';
import { COLOR_SPEC_LIST, BICH_NGOC_COLORS } from '../constants/overlayTheme';
import { HoaMaiIcon } from './HoaMaiIcon';

export const BrandSpecView: React.FC = () => {
  return (
    <div className="w-full max-w-[1100px] mx-auto px-6 py-8 flex flex-col gap-10">
      {/* Heading */}
      <div className="flex flex-col gap-2 pb-6 border-b border-[#302922]">
        <h1 className="font-display text-3xl font-bold text-[#FFF8E9] tracking-tight">
          Quy chuẩn Text Overlay – Bích Ngọc
        </h1>
        <p className="text-sm text-[#B0A393] max-w-2xl leading-relaxed">
          Toàn bộ bản xem trước trong chế độ biên tập, xem trước bố cục, tạo video hàng loạt và tệp MP4 xuất ra (cố định 12 giây) đều sử dụng chung bộ mã màu vàng sáng đậm cố định và biểu tượng hoa mai 5 cánh vector SVG duy nhất.
        </p>
      </div>

      {/* Vector Hoa Mai Specification */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center pb-8 border-b border-[#302922]">
        <div className="md:col-span-4 flex flex-col items-center justify-center gap-5 py-8 rounded-xl bg-[#1A1714] border border-[#302922]">
          <HoaMaiIcon size={88} title="Biểu tượng hoa mai 5 cánh vàng sáng đậm #F5BE30" />
          <div className="flex items-center gap-5 pt-2">
            <HoaMaiIcon size={18} />
            <HoaMaiIcon size={24} />
            <HoaMaiIcon size={32} />
          </div>
          <p className="font-mono text-xs text-[#B0A393] tabular-nums">
            SVG 48×48 · #F5BE30 · viền #30251D
          </p>
        </div>

        <div className="md:col-span-8 flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-[#FFF8E9]">
            Biểu tượng hoa mai 5 cánh vector SVG
          </h2>
          <p className="text-sm text-[#B0A393] leading-relaxed">
            Biểu tượng được vẽ hoàn toàn bằng vector SVG thanh thoát với 5 cánh đối xứng màu vàng đậm sáng <span className="font-mono text-[#F5BE30]">#F5BE30</span> và đường viền nâu đậm <span className="font-mono text-[#FFF8E9]">#30251D</span>. Khi xuất MP4 cố định 12 giây, chính mã SVG này được chuyển sang bitmap độ phân giải cao (192×192) nên không bao giờ bị biến dạng hoặc phụ thuộc vào emoji của thiết bị.
          </p>
          <ul className="flex flex-col gap-2.5 text-sm text-[#FFF9EF] pt-1">
            <li className="flex items-center gap-2.5">
              <HoaMaiIcon size={18} />
              <span>Tất cả dòng danh sách dùng chung một hình dạng và kích thước đồng nhất.</span>
            </li>
            <li className="flex items-center gap-2.5">
              <HoaMaiIcon size={18} />
              <span>Không sử dụng ô vuông xanh lá, dấu tích hoặc emoji ngẫu nhiên.</span>
            </li>
            <li className="flex items-center gap-2.5">
              <HoaMaiIcon size={18} />
              <span>Tên thương hiệu tự điền hiển thị màu vàng sáng đậm <span className="font-mono text-[#FFC42E]">#FFC42E</span>.</span>
            </li>
            <li className="flex items-center gap-2.5">
              <HoaMaiIcon size={18} />
              <span>Thời lượng video xuất MP4 cố định luôn là <span className="font-mono text-[#FFC42E]">12 giây</span>.</span>
            </li>
          </ul>
        </div>
      </section>

      {/* Before vs After Comparison */}
      <section className="flex flex-col gap-4 pb-8 border-b border-[#302922]">
        <h2 className="text-lg font-semibold text-[#FFF8E9]">
          So sánh trước và sau khi cập nhật
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Before (Legacy) */}
          <div className="p-6 rounded-xl bg-[#1A1714] border border-[#302922] flex flex-col gap-4 opacity-80">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#B0A393]">Trước cập nhật (đã loại bỏ)</span>
              <span className="text-[#B0A393]">Emoji hệ thống</span>
            </div>
            <div className="flex flex-col gap-2.5 text-sm text-[#D6CFC5]">
              <div className="flex items-center gap-2.5">
                <span className="w-4 h-4 rounded-sm bg-[#22C55E] inline-flex items-center justify-center text-[10px] font-bold text-white shrink-0">✓</span>
                <span>Ô vuông dấu tích xanh lá lệch tông video</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-4 h-4 rounded-sm bg-[#22C55E] inline-flex items-center justify-center text-[10px] font-bold text-white shrink-0">✓</span>
                <span>Màu vàng nhạt, khó nổi trên cảnh sáng nắng</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-4 h-4 rounded-sm bg-[#22C55E] inline-flex items-center justify-center text-[10px] font-bold text-white shrink-0">✓</span>
                <span>Thiếu tên thương hiệu và bước kiểm tra bố cục</span>
              </div>
            </div>
          </div>

          {/* After (Current locked system) */}
          <div className="p-6 rounded-xl bg-[#1A1714] border border-[#F5BE30]/60 flex flex-col gap-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#FFE07A]">Sau cập nhật (đang áp dụng)</span>
              <span className="font-mono text-[#F5BE30]">Vàng sáng đậm · 12s</span>
            </div>
            <div
              className="flex flex-col gap-2.5 text-sm font-semibold"
              style={{
                color: BICH_NGOC_COLORS.body,
                textShadow: '0 1px 3px rgba(48,37,29,0.9)',
              }}
            >
              <div className="flex items-center gap-2.5">
                <HoaMaiIcon size={18} />
                <span>
                  Hoa mai 5 cánh <span style={{ color: BICH_NGOC_COLORS.keyword }}>#F5BE30</span> rực nét, đồng nhất
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <HoaMaiIcon size={18} />
                <span>
                  Tên thương hiệu <span style={{ color: BICH_NGOC_COLORS.brand }}>#FFC42E</span> nổi bật trên khung hình
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <HoaMaiIcon size={18} />
                <span>
                  Xem trước bố cục đầy đủ trước khi xuất <span style={{ color: BICH_NGOC_COLORS.keyword }}>MP4 12s</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Locked Color Table */}
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-[#FFF8E9]">Bảng mã màu quy chuẩn</h2>
        <div className="overflow-x-auto rounded-xl border border-[#302922]">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-[#1A1714] text-xs text-[#B0A393] border-b border-[#302922]">
              <tr>
                <th className="py-3 px-4 font-medium">Thành phần</th>
                <th className="py-3 px-4 font-medium">Màu mẫu</th>
                <th className="py-3 px-4 font-medium">Mã Hex</th>
                <th className="py-3 px-4 font-medium">Quy tắc áp dụng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#302922]">
              {COLOR_SPEC_LIST.map((entry) => (
                <tr key={entry.key} className="bg-[#12100E] hover:bg-[#1A1714] transition-colors">
                  <td className="py-3 px-4 font-medium text-[#FFF8E9]">{entry.label}</td>
                  <td className="py-3 px-4">
                    {entry.key === 'maiBlossom' ? (
                      <HoaMaiIcon size={22} />
                    ) : (
                      <span
                        className="inline-block w-6 h-6 rounded border border-white/20"
                        style={{ backgroundColor: entry.hex }}
                      />
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-[#FFE07A] tabular-nums">
                    {entry.hex}
                  </td>
                  <td className="py-3 px-4 text-xs text-[#B0A393]">{entry.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

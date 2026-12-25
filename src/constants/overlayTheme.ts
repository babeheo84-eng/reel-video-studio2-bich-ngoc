import { OverlayLayoutConfig, ReelItem } from '../types/studio';

/**
 * Fixed exported video duration (always 12 seconds).
 */
export const FIXED_VIDEO_DURATION_SEC = 12;

export const DEFAULT_BRAND_NAME = 'BÍCH NGỌC';

/**
 * Locked Bích Ngọc Text Overlay Color Specification (bright bold gold edition).
 * Do not introduce green checkmarks, boxes, or background fills behind text.
 */
export const BICH_NGOC_COLORS = {
  /** Tên thương hiệu: vàng sáng đậm nổi bật */
  brand: '#FFC42E',
  /** Biểu tượng hoa mai 5 cánh màu vàng đậm sáng */
  maiBlossom: '#F5BE30',
  /** Tiêu đề chính: trắng kem */
  title: '#FFF8E9',
  /** Tiêu đề phụ: vàng sáng nổi bật */
  subtitle: '#FFD84D',
  /** Từ khóa quan trọng: vàng mật ong sáng đậm */
  keyword: '#FFD24C',
  /** Nội dung thông thường: trắng ngà */
  body: '#FFF9EF',
  /** Viền chữ: nâu đậm */
  stroke: '#30251D',
  /** Câu kết: vàng sáng nổi bật */
  closing: '#FFD84D',
} as const;

export const COLOR_SPEC_LIST = [
  {
    key: 'brand',
    label: 'Tên thương hiệu',
    hex: BICH_NGOC_COLORS.brand,
    role: 'Vàng sáng đậm — tự điền tên thương hiệu riêng',
  },
  {
    key: 'title',
    label: 'Tiêu đề chính',
    hex: BICH_NGOC_COLORS.title,
    role: 'Trắng kem — câu mở đầu nổi bật',
  },
  {
    key: 'subtitle',
    label: 'Tiêu đề phụ',
    hex: BICH_NGOC_COLORS.subtitle,
    role: 'Vàng sáng — dẫn dắt nội dung nổi bật',
  },
  {
    key: 'maiBlossom',
    label: 'Hoa mai 5 cánh',
    hex: BICH_NGOC_COLORS.maiBlossom,
    role: 'Vector SVG vàng đậm sáng đồng nhất mọi dòng',
  },
  {
    key: 'keyword',
    label: 'Từ khóa quan trọng',
    hex: BICH_NGOC_COLORS.keyword,
    role: 'Vàng sáng đậm — đánh dấu bằng **từ khóa**',
  },
  {
    key: 'body',
    label: 'Nội dung thông thường',
    hex: BICH_NGOC_COLORS.body,
    role: 'Trắng ngà — dòng nội dung rõ nét',
  },
  {
    key: 'stroke',
    label: 'Viền chữ',
    hex: BICH_NGOC_COLORS.stroke,
    role: 'Nâu đậm — tạo độ tương phản không cần nền',
  },
  {
    key: 'closing',
    label: 'Câu kết',
    hex: BICH_NGOC_COLORS.closing,
    role: 'Vàng sáng — thông điệp kết thúc nổi bật',
  },
] as const;

/**
 * Default uniform layout configuration applied consistently across
 * both single Editor Mode and Batch Export Mode.
 */
export const DEFAULT_LAYOUT_CONFIG: OverlayLayoutConfig = {
  verticalAlign: 'center',
  blockTopPercent: 18,
  textScale: 1,
  blossomSizePx: 42, // Crisp uniform vector blossom on 1080×1920 reference canvas
  strokeWidthPx: 7,
  showSafeGuides: false,
  videoFit: 'cover',
  brandPosition: 'top',
  bgBlurPx: 3,
  bgBrightnessPercent: 100,
  bgDimOpacity: 18,
  keywordMode: 'auto',
};

export const REFERENCE_WIDTH = 1080;
export const REFERENCE_HEIGHT = 1920;

export const INITIAL_REELS: ReelItem[] = [
  {
    id: 'reel-01',
    name: 'Bi-quyet-cham-da-buoi-toi.mp4',
    mediaType: 'image',
    mediaUrl: '/src/assets/images/reel_preview_studio_linen_1798127544859.jpg',
    durationSec: FIXED_VIDEO_DURATION_SEC,
    overlay: {
      brandName: DEFAULT_BRAND_NAME,
      title: '3 bước chăm da dịu nhẹ\nmỗi tối cùng Bích Ngọc',
      subtitle: 'Giữ làn da ẩm mượt và rạng rỡ tự nhiên',
      items: [
        '**Làm sạch kép** nhẹ nhàng không gây khô căng',
        'Thoa **tinh chất cấp ẩm** khi da còn hơi ẩm',
        'Khóa ẩm bằng **kem dưỡng** kết cấu mỏng nhẹ',
        'Ngủ đủ **7 tiếng** để da phục hồi trọn vẹn',
      ],
      closing: 'Chăm chút mỗi ngày để tỏa sáng thanh lịch',
    },
    exportStatus: 'idle',
    exportProgress: 0,
  },
  {
    id: 'reel-02',
    name: 'Lua-to-tam-va-net-dep-tinh-te.mp4',
    mediaType: 'image',
    mediaUrl: '/src/assets/images/reel_preview_atelier_silk_1798127544536.jpg',
    durationSec: FIXED_VIDEO_DURATION_SEC,
    overlay: {
      brandName: DEFAULT_BRAND_NAME,
      title: 'Cách chọn lụa tơ tằm\nchuẩn phom thanh lịch',
      subtitle: 'Nhận biết chất vải cao cấp chỉ trong 30 giây',
      items: [
        'Sợi vải **mềm rủ tự nhiên** và bắt sáng dịu',
        'Đường may **tỉ mỉ, chắc chắn** ở phần cổ tay',
        'Gam màu **trắng kem và champagne** dễ phối đồ',
        'Bảo quản nơi **khô ráo**, tránh ánh nắng gắt',
      ],
      closing: 'Sự tinh tế luôn đến từ những chi tiết nhỏ nhất',
    },
    exportStatus: 'idle',
    exportProgress: 0,
  },
  {
    id: 'reel-03',
    name: 'Khoi-dau-ngay-moi-an-yen.mp4',
    mediaType: 'image',
    mediaUrl: '/src/assets/images/reel_preview_morning_tea_1798127545171.jpg',
    durationSec: FIXED_VIDEO_DURATION_SEC,
    overlay: {
      brandName: DEFAULT_BRAND_NAME,
      title: 'Thói quen buổi sáng\ngiúp tinh thần thư thái',
      subtitle: 'Dành 15 phút đầu ngày cho chính mình',
      items: [
        'Uống một tách **trà ấm** đánh thức cơ thể',
        'Hít thở sâu đón **nắng sớm dịu nhẹ** bên hiên',
        'Ghi lại **3 điều ưu tiên** quan trọng trong ngày',
        'Giữ nhịp sống **chậm rãi** và tràn đầy năng lượng',
      ],
      closing: 'Hôm nay là một ngày thật an yên và trọn vẹn',
    },
    exportStatus: 'idle',
    exportProgress: 0,
  },
];

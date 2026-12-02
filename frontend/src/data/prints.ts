export const ARTWORK_SHEET_URL =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261120_071134_02d2d6ba-ed91-4c3f-87c4-1354b61b5882.png&w=1744&q=85';

export const ARTWORK_SHEET_FALLBACK_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261120_071134_02d2d6ba-ed91-4c3f-87c4-1354b61b5882.png';

export const SHEET_WIDTH = 1744;
export const SHEET_HEIGHT = 2336;
export const CELL_INSET = 6;

// Pixel ranges of the 3x3 cells in the artwork sheet (measured directly on the 1744x2336 source)
export const SHEET_COLS: readonly [number, number][] = [
  [0, 575],
  [585, 1158],
  [1168, 1743],
];

export const SHEET_ROWS: readonly [number, number][] = [
  [0, 769],
  [779, 1545],
  [1555, 2335],
];

export type PrintCategoryId =
  | 'trai-cay'
  | 'hoa-binh-gom'
  | 'tra-chieu'
  | 'cua-so-nang';

export type PrintCategoryFilter = 'all' | PrintCategoryId;

export interface ExhibitionChapter {
  id: string;
  indexLabel: string;
  title: string;
  subtitle: string;
  /** Open inner-wall gap index k in [0..23] (angle = k * 2pi / 24). */
  wallGapIndex: number;
  accentFrom: string;
  accentTo: string;
}

export interface ExhibitionMetadata {
  brandName: string;
  collectionTitle: string;
  statement: string;
  brandWallGapIndex: number;
  chapters: readonly ExhibitionChapter[];
}

export const ACTIVE_EXHIBITION: ExhibitionMetadata = {
  brandName: "L'ARTIQUE",
  collectionTitle: 'Mùa Nắng Hạ',
  statement:
    'Một mùa hè được kể bằng sắc màu, ánh sáng và những khoảnh khắc bình dị. Mỗi tác phẩm là một lát cắt của ký ức, nơi vẻ đẹp của cuộc sống thường ngày được lưu giữ qua nghệ thuật.',
  brandWallGapIndex: 1, // Opening chapter at the start of the tour (~15°)
  chapters: [
    {
      id: 'sac-mau-mua-ha',
      indexLabel: '02',
      title: 'Sắc màu mùa hạ',
      subtitle: 'Nơi thiên nhiên kể chuyện bằng màu sắc.',
      wallGapIndex: 7, // ~105° — alongside floral & botanical paintings
      accentFrom: '#C6662A',
      accentTo: '#9E3E1F',
    },
    {
      id: 'huong-vi-mua-he',
      indexLabel: '03',
      title: 'Hương vị mùa hè',
      subtitle: 'Những điều bình dị trở thành ký ức rực rỡ.',
      wallGapIndex: 13, // ~195° — alongside fruit & still-life paintings
      accentFrom: '#852D1E',
      accentTo: '#BA5626',
    },
    {
      id: 'du-am-mua-nang',
      indexLabel: '04',
      title: 'Dư âm mùa nắng',
      subtitle: 'Mùa hè đi qua, nghệ thuật giữ lại sắc màu.',
      wallGapIndex: 19, // ~285° — closing transition chapter of the circular tour
      accentFrom: '#764830',
      accentTo: '#B25E2C',
    },
  ],
};

export interface PrintCategoryInfo {
  id: PrintCategoryId;
  label: string;
  description: string;
}

export const PRINT_CATEGORIES: readonly PrintCategoryInfo[] = [
  {
    id: 'trai-cay',
    label: 'Trái cây mùa hạ',
    description: 'Những sắc cam, chanh, đào, dưa hấu và lựu chín mọng rực rỡ nắng hè.',
  },
  {
    id: 'hoa-binh-gom',
    label: 'Hoa & Bình gốm',
    description: 'Đóa hoa vườn, cúc trắng, hướng dương và mộc lan trong bình gốm kẻ sọc.',
  },
  {
    id: 'tra-chieu',
    label: 'Trà chiều & Góc bếp',
    description: 'Tách trà sứ xanh, lát chanh tươi, sung tím và xoài chín trên mặt bàn sáng.',
  },
  {
    id: 'cua-so-nang',
    label: 'Cây xanh & Ô cửa',
    description: 'Chậu cây trái trĩu quả đặt cạnh khung cửa đón nắng gió mùa hạ.',
  },
] as const;

export function getCategoryLabel(categoryId?: string): string {
  return (
    PRINT_CATEGORIES.find((c) => c.id === categoryId)?.label ??
    'Trái cây mùa hạ'
  );
}

export interface PrintItem {
  id: number;
  title: string;
  artist: string;
  year: number;
  price: number;
  category: PrintCategoryId;
  description: string;
  imageUrl?: string;
}

const DESCRIPTION_SUFFIX =
  ', vẽ bằng tông màu gouache rực rỡ. In giclée trên giấy mỹ thuật lưu trữ bề mặt mờ mịn tại xưởng TP. Hồ Chí Minh.';

export const PRINTS: readonly PrintItem[] = [
  {
    id: 0,
    title: 'Chanh Vàng Khăn Ca-rô',
    artist: 'Minh Khuê',
    year: 2024,
    price: 60,
    category: 'trai-cay',
    description:
      'Mặt bàn ngập nắng với những quả chanh vàng, bình gốm kẻ sọc và khăn trải bàn kẻ ô xanh mát' +
      DESCRIPTION_SUFFIX,
  },
  {
    id: 1,
    title: 'Cam Tươi & Sọc Kẹo',
    artist: 'Lan Anh',
    year: 2024,
    price: 60,
    category: 'trai-cay',
    description:
      'Chiếc bát kẻ sọc chất đầy cam tươi trên tấm khăn trải bàn sọc kẹo ngọt rực rỡ' +
      DESCRIPTION_SUFFIX,
  },
  {
    id: 2,
    title: 'Hoa Vườn Sắc Hồng',
    artist: 'Hoàng Nam',
    year: 2023,
    price: 55,
    category: 'hoa-binh-gom',
    description:
      'Những đóa hoa vườn sắc hồng trong chiếc bình kẻ sọc xanh coban trên nền vàng ấm áp' +
      DESCRIPTION_SUFFIX,
  },
  {
    id: 3,
    title: 'Bình Chanh Nắng Sớm',
    artist: 'Thảo Vy',
    year: 2024,
    price: 60,
    category: 'tra-chieu',
    description:
      'Nhành chanh xanh lá cắm trong chiếc bình kẻ sọc trên mặt bàn ban mai ngập nắng' +
      DESCRIPTION_SUFFIX,
  },
  {
    id: 4,
    title: 'Tách Trà & Lát Chanh',
    artist: 'Ngọc Diệp',
    year: 2023,
    price: 50,
    category: 'tra-chieu',
    description:
      'Tách trà họa tiết xanh cùng lát chanh tươi thanh mát trong ánh nắng buổi sáng' +
      DESCRIPTION_SUFFIX,
  },
  {
    id: 5,
    title: 'Bát Cam Đỏ Chiều Hạ',
    artist: 'Gia Huy',
    year: 2024,
    price: 60,
    category: 'trai-cay',
    description:
      'Những nửa cam đỏ rực rỡ trong chiếc bát trắng nổi bật trên nền xanh thẫm' +
      DESCRIPTION_SUFFIX,
  },
  {
    id: 6,
    title: 'Cây Chanh Bên Ô Cửa',
    artist: 'Thanh Trúc',
    year: 2022,
    price: 65,
    category: 'cua-so-nang',
    description:
      'Chậu cây chanh đặt cạnh ô cửa mở đón gió trên chiếc bàn trải khăn kẻ ô' +
      DESCRIPTION_SUFFIX,
  },
  {
    id: 7,
    title: 'Hai Nửa Bưởi Hồng',
    artist: 'Khánh Linh',
    year: 2024,
    price: 55,
    category: 'trai-cay',
    description:
      'Hai nửa bưởi hồng mọng nước đặt trên chiếc đĩa kẻ ô vẽ tay tinh tế' +
      DESCRIPTION_SUFFIX,
  },
  {
    id: 8,
    title: 'Cúc Trắng Bình Kẻ Sọc',
    artist: 'Bảo Châu',
    year: 2023,
    price: 55,
    category: 'hoa-binh-gom',
    description:
      'Những bông cúc trắng trong chiếc bình cao kẻ sọc nổi bật trên nền hồng phấn dịu nhẹ' +
      DESCRIPTION_SUFFIX,
  },
  {
    id: 9,
    title: 'Quả Sung & Bình Gốm Xanh',
    artist: 'Thu Hà',
    year: 2024,
    price: 60,
    category: 'tra-chieu',
    description:
      'Những trái sung tím cắt đôi khoe ruột hồng ngọc trên đĩa sọc xanh bên bình gốm kẻ dọc và khăn ca-rô vàng nắng' +
      DESCRIPTION_SUFFIX,
    imageUrl: '/src/assets/prints/print-9.svg',
  },
  {
    id: 10,
    title: 'Đào Chín Trên Đĩa Sọc',
    artist: 'Quốc Bảo',
    year: 2024,
    price: 60,
    category: 'trai-cay',
    description:
      'Bát gốm xanh đầy ắp những quả đào chín ửng hồng trên nền khăn sọc đỏ kem và bầu trời xanh mát' +
      DESCRIPTION_SUFFIX,
    imageUrl: '/src/assets/prints/print-10.svg',
  },
  {
    id: 11,
    title: 'Hoa Hướng Dương Nắng Trưa',
    artist: 'Phương Anh',
    year: 2024,
    price: 65,
    category: 'hoa-binh-gom',
    description:
      'Năm đóa hướng dương vàng rực cắm trong bình gốm sọc xanh coban trên khăn trải bàn ca-rô và nền hồng phấn' +
      DESCRIPTION_SUFFIX,
    imageUrl: '/src/assets/prints/print-11.svg',
  },
  {
    id: 12,
    title: 'Dưa Hấu Mát Lành',
    artist: 'Đức Minh',
    year: 2023,
    price: 55,
    category: 'trai-cay',
    description:
      'Hai miếng dưa hấu đỏ mọng trên đĩa viền xanh bên chiếc ly sọc coban nổi bật trên nền vàng bơ ấm áp' +
      DESCRIPTION_SUFFIX,
    imageUrl: '/src/assets/prints/print-12.svg',
  },
  {
    id: 13,
    title: 'Lựu Đỏ & Khăn Ca-rô',
    artist: 'Mỹ Linh',
    year: 2024,
    price: 65,
    category: 'trai-cay',
    description:
      'Những trái lựu đỏ thắm và nửa quả tách hạt óng ánh trong âu gốm trắng nổi bật trên nền xanh thẫm' +
      DESCRIPTION_SUFFIX,
    imageUrl: '/src/assets/prints/print-13.svg',
  },
  {
    id: 14,
    title: 'Bình Hoa Mộc Lan Sớm',
    artist: 'Tuấn Kiệt',
    year: 2023,
    price: 60,
    category: 'hoa-binh-gom',
    description:
      'Cành hoa mộc lan trắng phớt hồng tinh khôi trong chiếc bình sọc xanh trên mặt bàn kẻ sọc hồng phấn' +
      DESCRIPTION_SUFFIX,
    imageUrl: '/src/assets/prints/print-14.svg',
  },
  {
    id: 15,
    title: 'Xoài Chín Vàng & Tách Trà',
    artist: 'Hải Yến',
    year: 2024,
    price: 55,
    category: 'tra-chieu',
    description:
      'Những trái xoài chín vàng ươm cắt ô vuông đặt cạnh tách trà sứ họa tiết xanh trên khăn ca-rô' +
      DESCRIPTION_SUFFIX,
    imageUrl: '/src/assets/prints/print-15.svg',
  },
  {
    id: 16,
    title: 'Chậu Quýt Bên Cửa Sổ',
    artist: 'Trung Hiếu',
    year: 2024,
    price: 65,
    category: 'cua-so-nang',
    description:
      'Chậu cây quýt sai trĩu quả cam rực rỡ đặt trên bàn khăn ca-rô xanh cạnh ô cửa mở đón nắng trời hạ' +
      DESCRIPTION_SUFFIX,
    imageUrl: '/src/assets/prints/print-16.svg',
  },
];

export const PAPER_OPTIONS = [
  'Giấy mỹ thuật',
  'Giấy Fine Art',
  'Giấy tái chế',
] as const;

export const SIZE_OPTIONS = [
  '30 × 42 cm (A3)',
  '42 × 60 cm (A2)',
  '60 × 84 cm (A1)',
  '84 × 119 cm (A0)',
] as const;

export const SIGNATURE_OPTIONS = ['Không chữ ký', 'Có chữ ký & đánh số'] as const;

export const FRAME_OPTIONS = [
  { id: 'Unframed', label: 'Không khung', borderColor: null, borderWidthW: 0, extraPrice: 0 },
  {
    id: 'Classic Frame',
    label: 'Khung gỗ sồi',
    borderColor: '#C99A63',
    borderWidthW: 4,
    extraPrice: 30,
  },
  {
    id: 'Framed Canvas',
    label: 'Canvas có khung',
    borderColor: '#1d1b24',
    borderWidthW: 5,
    extraPrice: 45,
  },
] as const;

export type PaperOption = (typeof PAPER_OPTIONS)[number];
export type SizeOption = (typeof SIZE_OPTIONS)[number];
export type SignatureOption = (typeof SIGNATURE_OPTIONS)[number];
export type FrameOptionId = (typeof FRAME_OPTIONS)[number]['id'];

export const ACCORDIONS = [
  {
    id: 'paper',
    title: 'Chất liệu giấy & Kích thước',
    body: 'Giấy mỹ thuật có bề mặt mờ mịn, định lượng 200 gsm. Giấy Fine Art làm từ cotton 310 gsm cho độ sâu màu chuẩn bảo tàng. Giấy tái chế sử dụng 100% sợi giấy thân thiện môi trường.',
  },
  {
    id: 'delivery',
    title: 'Giao hàng toàn quốc',
    body: 'Phí giao hàng toàn quốc đồng giá 50.000 ₫ (miễn phí cho đơn từ 2.000.000 ₫). Tranh không khung giao trong 2–4 ngày làm việc; tranh có khung đóng thùng chống sốc giao trong 4–7 ngày làm việc.',
  },
  {
    id: 'returns',
    title: 'Chính sách đổi trả',
    body: 'Hỗ trợ đổi trả trong vòng 15 ngày đối với tranh không khung còn nguyên ống bảo vệ hoặc lỗi do vận chuyển. Các ấn bản có chữ ký họa sĩ không áp dụng đổi trả.',
  },
] as const;

export type CurrencyCode = 'VND' | 'USD' | 'EUR';

export const CURRENCIES: Record<
  CurrencyCode,
  { symbol: string; rate: number }
> = {
  VND: { symbol: '₫', rate: 25000 },
  USD: { symbol: '$', rate: 1 },
  EUR: { symbol: '€', rate: 0.92 },
};

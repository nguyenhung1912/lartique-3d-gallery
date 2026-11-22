import {
  AccordionInfo,
  CatalogOptions,
  CurrencyCode,
  CurrencyInfo,
  FrameOption,
  PrintItem,
} from '../types/index.js';

export const ARTWORK_SHEET_CONFIG = {
  url: 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261120_071134_02d2d6ba-ed91-4c3f-87c4-1354b61b5882.png&w=1744&q=85',
  fallbackUrl:
    'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261120_071134_02d2d6ba-ed91-4c3f-87c4-1354b61b5882.png',
  sheetWidth: 1744,
  sheetHeight: 2336,
  cellInset: 6,
  cols: [
    [0, 575],
    [585, 1158],
    [1168, 1743],
  ] as const,
  rows: [
    [0, 769],
    [779, 1545],
    [1555, 2335],
  ] as const,
};

const DESCRIPTION_SUFFIX =
  ', vẽ bằng tông màu gouache phẳng. In trên giấy lưu trữ nghệ thuật với bề mặt mờ mịn.';

export const PRINTS_DATA: PrintItem[] = [
  {
    id: 0,
    title: 'Lemons on Gingham',
    artist: 'Tova Lindqvist',
    year: 2024,
    price: 60,
    description:
      'Mặt bàn đầy nắng với những quả chanh vàng, bình kẻ sọc và khăn trải bàn kẻ ô xanh' +
      DESCRIPTION_SUFFIX,
  },
  {
    id: 1,
    title: 'Oranges & Stripe',
    artist: 'Elise Marten',
    year: 2024,
    price: 60,
    description:
      'Chiếc bát kẻ sọc chất đầy cam tươi trên tấm khăn trải bàn sọc kẹo ngọt' +
      DESCRIPTION_SUFFIX,
  },
  {
    id: 2,
    title: 'Pink Blooms',
    artist: 'Soren Vale',
    year: 2023,
    price: 55,
    description:
      'Những đóa hoa vườn sắc hồng trong chiếc bình kẻ sọc xanh coban trên nền vàng ấm' +
      DESCRIPTION_SUFFIX,
  },
  {
    id: 3,
    title: 'Citrus Jug',
    artist: 'Nora Feldt',
    year: 2024,
    price: 60,
    description:
      'Nhành chanh xanh lá cắm trong chiếc bình kẻ sọc trên mặt bàn ngập nắng' +
      DESCRIPTION_SUFFIX,
  },
  {
    id: 4,
    title: 'Teacup & Lemon',
    artist: 'Ada Kerrow',
    year: 2023,
    price: 50,
    description:
      'Tách trà họa tiết xanh cùng lát chanh tươi trong ánh nắng ban mai' +
      DESCRIPTION_SUFFIX,
  },
  {
    id: 5,
    title: 'Blood Orange Bowl',
    artist: 'Pim Halden',
    year: 2024,
    price: 60,
    description:
      'Những nửa cam đỏ rực rỡ trong chiếc bát trắng trên nền xanh thẫm' +
      DESCRIPTION_SUFFIX,
  },
  {
    id: 6,
    title: 'Lemon Tree, Window',
    artist: 'Ines Morrow',
    year: 2022,
    price: 65,
    description:
      'Chậu cây chanh đặt cạnh ô cửa mở trên chiếc bàn trải khăn kẻ ô' +
      DESCRIPTION_SUFFIX,
  },
  {
    id: 7,
    title: 'Grapefruit Halves',
    artist: 'Juno Basset',
    year: 2024,
    price: 55,
    description:
      'Hai nửa bưởi hồng đặt trên chiếc đĩa kẻ ô vẽ tay' +
      DESCRIPTION_SUFFIX,
  },
  {
    id: 8,
    title: 'Daisies in Stripes',
    artist: 'Wren Calloway',
    year: 2023,
    price: 55,
    description:
      'Những bông cúc trắng trong chiếc bình cao kẻ sọc nổi bật trên nền hồng phấn' +
      DESCRIPTION_SUFFIX,
  },
];

export const PAPER_OPTIONS = [
  'Giấy mỹ thuật',
  'Giấy Fine Art',
  'Giấy tái chế',
] as const;

export const SIZE_OPTIONS = [
  '11.7 × 16.5" (A3)',
  '16.5 × 23.4" (A2)',
  '23.4 × 33.1" (A1)',
  '33.1 × 46.8" (A0)',
] as const;

export const SIGNATURE_OPTIONS = [
  'Không chữ ký',
  'Có chữ ký & đánh số',
] as const;

export const FRAME_OPTIONS: FrameOption[] = [
  { id: 'Unframed', label: 'Không khung', borderColor: null, borderWidthW: 0, extraPrice: 0 },
  {
    id: 'Classic Frame',
    label: 'Khung cổ điển',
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
];

export const ACCORDIONS: AccordionInfo[] = [
  {
    id: 'paper',
    title: 'Chất liệu giấy & Kích thước',
    body: 'Giấy mỹ thuật có bề mặt mờ mịn, định lượng 200 gsm. Giấy Fine Art làm từ cotton rag 310 gsm với vân giấy dịu nhẹ. Giấy tái chế sử dụng 100% sợi giấy tái chế sau tiêu dùng.',
  },
  {
    id: 'delivery',
    title: 'Thông tin giao hàng',
    body: 'Tranh được in theo đơn đặt hàng và giao dạng cuộn trong ống bảo vệ trong vòng 3–5 ngày làm việc. Tranh có khung được đóng gói phẳng và giao trong 7–10 ngày làm việc.',
  },
  {
    id: 'returns',
    title: 'Chính sách đổi trả',
    body: 'Tranh không khung có thể đổi trả trong vòng 30 ngày nếu còn nguyên ống bảo vệ ban đầu. Các ấn bản có chữ ký không áp dụng đổi trả.',
  },
];

export const CURRENCIES_DATA: Record<CurrencyCode, CurrencyInfo> = {
  USD: { code: 'USD', symbol: '$', rate: 1.0 },
  EUR: { code: 'EUR', symbol: '€', rate: 0.92 },
  GBP: { code: 'GBP', symbol: '£', rate: 0.79 },
};

export const CATALOG_OPTIONS: CatalogOptions = {
  paperOptions: PAPER_OPTIONS,
  sizeOptions: SIZE_OPTIONS,
  signatureOptions: SIGNATURE_OPTIONS,
  frameOptions: FRAME_OPTIONS,
  accordions: ACCORDIONS,
};

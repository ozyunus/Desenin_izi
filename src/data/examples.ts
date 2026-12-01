export interface PhotoDimensions {
  width: number;
  height: number;
}

export interface ContextHighlight {
  /** Bağlam fotoğrafının viewBox koordinatlarında konum */
  x: number;
  y: number;
  width: number;
  height: number;
  caption?: string;
}

export interface StarAlignment {
  /** Yakın plan fotoğrafının viewBox koordinatlarında merkez X */
  cx: number;
  /** Yakın plan fotoğrafının viewBox koordinatlarında merkez Y */
  cy: number;
  /** Yakın plan fotoğrafının viewBox koordinatlarında dış yıldız ucu yarıçapı */
  radius: number;
  /** İsteğe bağlı döndürme açısı (derece) */
  rotationDeg?: number;
  /** Perspektif farkı için yatay/dikey ince ayar ölçeği */
  scaleX?: number;
  scaleY?: number;
}

export interface PhotoAttribution {
  photographer: string;
  sourceLabel: string;
  sourceUrl: string;
  license: string;
}

export interface ArchitecturalExample {
  id: string;
  monumentName: string;
  city: string;
  locationLabel: string;
  contextDimensions: PhotoDimensions;
  detailDimensions: PhotoDimensions;
  contextImage: string;
  contextAlt: string;
  detailImage: string;
  detailAlt: string;
  contextHighlight?: ContextHighlight;
  starAlignment: StarAlignment;
  transitionStyle: 'cut' | 'smooth';
  attribution: PhotoAttribution;
}

/**
 * Sergi örnekleri veri listesi.
 * Yeni bir mimari örnek eklemek için bu diziye yeni bir kayıt eklemeniz yeterlidir.
 * Her örneğin SVG koordinatları kendi contextDimensions / detailDimensions ölçülerine göre tanımlanır.
 */
export const ARCHITECTURAL_EXAMPLES: ArchitecturalExample[] = [
  {
    id: 'gok-medrese-sivas',
    monumentName: 'Gök Medrese',
    city: 'Sivas',
    locationLabel: 'Taç kapı sol kanat',
    contextDimensions: {width: 600, height: 900},
    detailDimensions: {width: 600, height: 900},
    contextImage: '/assets/aistudio/image_836a2ada.png',
    contextAlt: 'Gök Medrese, Sivas — çifte minareli taç kapı ve sol kanattaki taş bezeme cephesi',
    detailImage: '/assets/aistudio/image_d55f0893.png',
    detailAlt: 'Gök Medrese taç kapı sol kanat yakın planı — sekiz köşeli yıldız ve sekizgen yazılı taş madalyon',
    contextHighlight: {
      x: 80,
      y: 702,
      width: 76,
      height: 142,
      caption: 'Sol kanat bezeme alanı',
    },
    starAlignment: {
      cx: 248,
      cy: 636,
      radius: 96,
      rotationDeg: 0,
      scaleX: 0.99,
      scaleY: 1.02,
    },
    transitionStyle: 'smooth',
    attribution: {
      photographer: 'Kullanıcı Arşivi',
      sourceLabel: 'Gök Medrese Taç Kapı ve Sekizgen Detay Fotoğrafları',
      sourceUrl: 'https://tr.wikipedia.org/wiki/G%C3%B6k_Medrese_(Sivas)',
      license: 'Eğitim ve Sergi Kullanımı',
    },
  },
  {
    id: 'sah-i-zinde-semerkand',
    monumentName: 'Şah-ı Zinde',
    city: 'Semerkant',
    locationLabel: 'Şah-ı Zinde · çini pano',
    contextDimensions: {width: 1200, height: 800},
    detailDimensions: {width: 414, height: 483},
    contextImage: '/assets/aistudio/image_0f837e4e.png',
    contextAlt: 'Semerkant tarihi mimari meydan ve çini kaplı taç kapılar genel görünümü',
    detailImage: '/assets/aistudio/image_314787cf.png',
    detailAlt: 'Şah-ı Zinde çini pano yakın planı — dairesel madalyonu çevreleyen sekiz köşeli çini şerit',
    starAlignment: {
      cx: 102,
      cy: 400,
      radius: 34,
      rotationDeg: 2,
    },
    transitionStyle: 'smooth',
    attribution: {
      photographer: 'Kullanıcı Arşivi',
      sourceLabel: 'Şah-ı Zinde Genel Görünüm ve Çini Pano Detayı',
      sourceUrl: 'https://whc.unesco.org/en/list/603/',
      license: 'Eğitim ve Sergi Kullanımı',
    },
  },
];

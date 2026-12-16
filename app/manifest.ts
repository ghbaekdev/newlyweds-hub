import type { MetadataRoute } from 'next';

import { brand } from '@/shared/lib/brand';

/** 홈 화면에 설치한 앱의 이름과 아이콘. 아이폰 웹 푸시는 standalone으로 설치한 앱만 받는다. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    start_url: '/',
    name: brand.name,
    short_name: brand.name,
    description: brand.description,
    lang: 'ko',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: brand.themeColor,
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}

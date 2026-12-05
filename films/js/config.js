/**
 * Films Lab — 统一品牌与影片配置
 *
 * 想换成你自己的作品时：
 * 1. 修改 BRAND 里的品牌名、身份、链接即可同步更新展示页与 18 页品牌手册；
 * 2. 在 FILMS 里给任意一条填上 `videoUrl`（如 './media/clip.mp4'）和可选 `stillUrl`（如 './media/clip-still.webp'），
 *    程序会自动切换为原生 <video> 播放与 Three.js VideoTexture 采样；留空则使用内置的电影光影程序化画布。
 */

export const BRAND = {
  name: 'qilulu',
  role: 'filmmaker',
  brandTag: 'qilulu · films',
  siteTitle: 'Films · QILULU',
  guideTitle: 'Films brand guidelines · QILULU',
  version: 'v1.0',
  year: '2026',
  createdLabel: 'November 2026',
  creditLine: 'QILULU · Interactive Films Archive · 2026',
  backHref: '../index.html',
  backLabel: 'qilulu',
  filmsHref: './index.html',
  brandHref: './brand.html',
  platesUrl: './assets/muybridge-plates.png',
  sunsetUrl: './assets/sunset-blur.webp',
};

/**
 * Hero 顶部点阵主视觉配置（默认是 1878 年公版麦布里奇 11 帧奔马）：
 * - 替换成静态剪影图/照片：把 type 改为 'image'，填 src: './media/my-mark.png'（白底黑图设 invert: true，黑底亮图设 invert: false）
 * - 替换成自定义动态视频：把 type 改为 'video'，填 src: './media/my-loop.mp4'（实时按 12fps 转为发光点阵）
 * - 替换成自定义横向多帧雪碧图：保持 type: 'spritesheet'，改 src、frameCount、frameWidth、frameHeight
 */
export const HERO_MARK = {
  type: 'spritesheet',
  src: './assets/muybridge-plates.png',
  frameCount: 11,
  frameWidth: 160,
  frameHeight: 105,
  fps: 12,
  cols: 110,
  cut: 0.55,
  invert: true,
  field: true,
  glow: true,
};

export const FILMS = [
  {
    slug: 'after-you',
    place: 'new york',
    song: 'after you',
    duration: 18,
    stillTime: 3.6,
    synthPreset: 'after-you',
    videoUrl: null,
    stillUrl: null,
    audioFreqs: [220, 277.18, 329.63, 440],
    caption: 'Hudson ferry crossing at late afternoon',
  },
  {
    slug: 'new-york-nude',
    place: 'new york',
    song: 'nude',
    duration: 20,
    stillTime: 5.2,
    synthPreset: 'new-york-nude',
    videoUrl: null,
    stillUrl: null,
    audioFreqs: [196, 246.94, 293.66, 392],
    caption: 'Pier crowd facing low golden sun over the river',
  },
  {
    slug: 'tokyo-nude',
    place: 'tokyo',
    song: 'nude',
    duration: 22,
    stillTime: 6.4,
    synthPreset: 'tokyo-nude',
    videoUrl: null,
    stillUrl: null,
    audioFreqs: [174.61, 220, 261.63, 329.63],
    caption: 'Midnight skyline above Shibuya and Roppongi',
  },
  {
    slug: 'little-freak',
    place: 'new york',
    song: 'little freak',
    duration: 19,
    stillTime: 4.1,
    synthPreset: 'little-freak',
    videoUrl: null,
    stillUrl: null,
    audioFreqs: [233.08, 293.66, 349.23, 466.16],
    caption: 'Amber dusk silhouette across the East River',
  },
  {
    slug: 'dimensions',
    place: 'new york',
    song: 'dimensions',
    duration: 16,
    stillTime: 2.8,
    synthPreset: 'dimensions',
    videoUrl: null,
    stillUrl: null,
    audioFreqs: [185, 233.08, 277.18, 369.99],
    caption: 'Low sun glittering across rolling Atlantic waves',
  },
  {
    slug: 'hell-of-a-night',
    place: 'new york',
    song: 'hell of a night',
    duration: 21,
    stillTime: 7.4,
    synthPreset: 'hell-of-a-night',
    videoUrl: null,
    stillUrl: null,
    audioFreqs: [207.65, 261.63, 311.13, 415.3],
    caption: 'Backlit silhouettes standing in warm evening surf',
  },
];

export const REDUCED_MOTION = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

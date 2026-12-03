/* Catomino Cat Cast & 8 Handcrafted Levels (UMD: Browser & Node.js) */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CatominoLevels = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function rectCells(w, h, ox = 0, oy = 0) {
    const out = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) out.push([ox + x, oy + y]);
    }
    return out;
  }

  /**
   * Reusable cat visual & personality archetypes.
   * Each level instantiates cats by referencing an archetype and optionally adding level-specific rules.
   */
  const CAT_BREEDS = {
    long_black: {
      breed: 'long_black',
      name: '小黑',
      nameEn: 'Shadow',
      tagline: '优雅细长的黑丝绒猫',
      taglineEn: 'Sleek velvet long boi',
      cells: [[0, 0], [0, 1], [0, 2]],
      headCell: [0, 0],
      tailCell: [0, 2],
      palette: {
        base: '#28252c',
        shadow: '#17151a',
        highlight: '#45404d',
        belly: '#34303a',
        eye: '#ffd449',
        nose: '#e88b98',
        earInner: '#4c3944',
        pattern: 'solid'
      },
      voice: { baseFreq: 310, slide: 1.18, duration: 0.22, wave: 'triangle' }
    },
    grumpy_charcoal: {
      breed: 'grumpy_charcoal',
      name: '煤球',
      nameEn: 'Grumps',
      tagline: '眉头紧锁的深灰大叔猫',
      taglineEn: 'Perpetually furrowed charcoal cat',
      cells: [[0, 0], [0, 1], [1, 1]],
      headCell: [0, 0],
      tailCell: [1, 1],
      palette: {
        base: '#544d4b',
        shadow: '#383230',
        highlight: '#706764',
        belly: '#665e5c',
        eye: '#f78f32',
        nose: '#c97b74',
        earInner: '#785a56',
        pattern: 'grumpy_brow'
      },
      voice: { baseFreq: 225, slide: 0.88, duration: 0.25, wave: 'sawtooth' }
    },
    fish_calico: {
      breed: 'fish_calico',
      name: '花花',
      nameEn: 'Mochi Fish',
      tagline: '戴蓝项圈、抱小鱼的甜美三花',
      taglineEn: 'Sweet calico hugging a blue plush fish',
      cells: [[0, 0], [0, 1], [1, 1]],
      headCell: [0, 0],
      tailCell: [1, 1],
      palette: {
        base: '#fff8ee',
        shadow: '#dfd3c3',
        highlight: '#ffffff',
        belly: '#fffdf9',
        eye: '#382c26',
        nose: '#f0939b',
        earInner: '#f7c5c9',
        patch1: '#e68c3e',
        patch2: '#393230',
        collar: '#3fa2e8',
        prop: 'blue_fish',
        pattern: 'calico'
      },
      voice: { baseFreq: 520, slide: 1.24, duration: 0.19, wave: 'sine' }
    },
    cream_tabby: {
      breed: 'cream_tabby',
      name: '奶霜',
      nameEn: 'Cream',
      tagline: '爱蜷成一团的浅灰奶油虎斑',
      taglineEn: 'Cozy pearl-cream curled tabby',
      cells: [[0, 0], [1, 0]],
      headCell: [0, 0],
      tailCell: [1, 0],
      palette: {
        base: '#e5ddd0',
        shadow: '#c3b8a6',
        highlight: '#f7f3eb',
        belly: '#f3eee4',
        eye: '#3d342f',
        nose: '#e5989b',
        earInner: '#d8b5b2',
        stripe: '#9b9184',
        pattern: 'tabby'
      },
      voice: { baseFreq: 450, slide: 1.12, duration: 0.21, wave: 'sine' }
    },
    mini_orange: {
      breed: 'mini_orange',
      name: '橘宝',
      nameEn: 'Pip',
      tagline: '圆滚滚的 1×1 迷你小橘猫',
      taglineEn: 'Tiny bouncy 1x1 ginger loaf',
      cells: [[0, 0]],
      headCell: [0, 0],
      tailCell: [0, 0],
      palette: {
        base: '#f29a38',
        shadow: '#c9721e',
        highlight: '#ffbe6b',
        belly: '#fff0d6',
        eye: '#382515',
        nose: '#e6787e',
        earInner: '#f8beab',
        stripe: '#c96818',
        pattern: 'tabby'
      },
      voice: { baseFreq: 690, slide: 1.32, duration: 0.14, wave: 'sine' }
    },
    sun_ginger: {
      breed: 'sun_ginger',
      name: '太阳团',
      nameEn: 'Sunny',
      tagline: '浑身散发烤面包香的大橘',
      taglineEn: 'Warm marmalade sun-worshipper',
      cells: [[0, 0], [1, 0], [0, 1]],
      headCell: [0, 0],
      tailCell: [1, 0],
      palette: {
        base: '#f4993a',
        shadow: '#cc701b',
        highlight: '#ffc373',
        belly: '#ffefd4',
        eye: '#4b3116',
        nose: '#ed8585',
        earInner: '#f7c1ac',
        stripe: '#d46b1a',
        pattern: 'tabby'
      },
      voice: { baseFreq: 410, slide: 1.16, duration: 0.22, wave: 'triangle' }
    },
    noisy_siamese: {
      breed: 'noisy_siamese',
      name: '喇叭',
      nameEn: 'Yowl',
      tagline: '嗓门超大的话痨暹罗猫',
      taglineEn: 'Chatty loud-mouthed Siamese',
      cells: [[0, 0], [1, 0]],
      headCell: [0, 0],
      tailCell: [1, 0],
      traits: ['noisy'],
      palette: {
        base: '#f1e4ce',
        shadow: '#d1be9f',
        highlight: '#fcf6ea',
        belly: '#f8f0e2',
        eye: '#3c9ee8',
        nose: '#4c342a',
        earInner: '#6b4d3e',
        mask: '#543a2e',
        pattern: 'siamese'
      },
      voice: { baseFreq: 590, slide: 1.38, duration: 0.28, wave: 'sawtooth', double: true }
    },
    buddy_silver: {
      breed: 'buddy_silver',
      name: '豆丁',
      nameEn: 'Bean',
      tagline: '戴薄荷绿领结的粘人银渐层',
      taglineEn: 'Affectionate silver tabby in mint bow',
      cells: [[0, 0], [1, 0]],
      headCell: [0, 0],
      tailCell: [1, 0],
      palette: {
        base: '#c7ced6',
        shadow: '#9ba4b0',
        highlight: '#e5ebf2',
        belly: '#eef2f6',
        eye: '#3c7a57',
        nose: '#e89aa2',
        earInner: '#e0b7bc',
        stripe: '#828d9c',
        collar: '#52c49b',
        pattern: 'tabby'
      },
      voice: { baseFreq: 540, slide: 1.2, duration: 0.18, wave: 'sine' }
    },
    buddy_mochi: {
      breed: 'buddy_mochi',
      name: '麻薯',
      nameEn: 'Puff',
      tagline: '戴樱花粉蝴蝶结的软糯白猫',
      taglineEn: 'Sweet snow-white cat in pink bow',
      cells: [[0, 0], [1, 0]],
      headCell: [0, 0],
      tailCell: [1, 0],
      palette: {
        base: '#fcf8f2',
        shadow: '#ddd3c7',
        highlight: '#ffffff',
        belly: '#ffffff',
        eye: '#59423a',
        nose: '#f59aa8',
        earInner: '#fad1d8',
        collar: '#f27c9d',
        pattern: 'solid'
      },
      voice: { baseFreq: 610, slide: 1.22, duration: 0.17, wave: 'sine' }
    },
    chubby_tux: {
      breed: 'chubby_tux',
      name: '年糕',
      nameEn: 'Sir Loaf',
      tagline: '系红领带的 2×2 胖奶牛猫',
      taglineEn: '2x2 chunky tuxedo gent with red tie',
      cells: [[0, 0], [1, 0], [0, 1], [1, 1]],
      headCell: [0, 0],
      tailCell: [1, 1],
      palette: {
        base: '#2e2e36',
        shadow: '#1b1b22',
        highlight: '#4c4c59',
        belly: '#faf7f2',
        eye: '#7fd15e',
        nose: '#ee9aa2',
        earInner: '#574650',
        prop: 'red_tie',
        pattern: 'tuxedo'
      },
      voice: { baseFreq: 210, slide: 1.08, duration: 0.26, wave: 'triangle' }
    },
    fluffy_ragdoll: {
      breed: 'fluffy_ragdoll',
      name: '泡芙',
      nameEn: 'Cloud',
      tagline: '蓬松高贵的雾蓝布偶猫',
      taglineEn: 'Fluffy misty-blue Ragdoll princess',
      cells: [[0, 0], [1, 0]],
      headCell: [0, 0],
      tailCell: [1, 0],
      palette: {
        base: '#fbf9f5',
        shadow: '#d8d4cf',
        highlight: '#ffffff',
        belly: '#ffffff',
        eye: '#4b9ae8',
        nose: '#efb0ba',
        earInner: '#b9cadb',
        mask: '#8fa7c2',
        pattern: 'siamese'
      },
      voice: { baseFreq: 560, slide: 1.15, duration: 0.22, wave: 'sine' }
    },
    fluffy_ragdoll_z: {
      breed: 'fluffy_ragdoll_z',
      name: '泡芙',
      nameEn: 'Cloud',
      tagline: '伸大懒腰的 Z 型长毛布偶猫',
      taglineEn: 'Stretchy Z-shaped fluffy Ragdoll',
      cells: [[0, 0], [1, 0], [1, 1], [2, 1]],
      headCell: [0, 0],
      tailCell: [2, 1],
      palette: {
        base: '#fbf9f5',
        shadow: '#d8d4cf',
        highlight: '#ffffff',
        belly: '#ffffff',
        eye: '#4b9ae8',
        nose: '#efb0ba',
        earInner: '#b9cadb',
        mask: '#8fa7c2',
        pattern: 'siamese'
      },
      voice: { baseFreq: 540, slide: 1.14, duration: 0.23, wave: 'sine' }
    },
    slipper_tux: {
      breed: 'slipper_tux',
      name: '拖鞋控',
      nameEn: 'Slippers',
      tagline: '最爱偷抱蓝波点拖鞋的长灰猫',
      taglineEn: 'Playful grey cat hugging a polka slipper',
      cells: [[0, 0], [0, 1], [0, 2], [1, 2]],
      headCell: [0, 0],
      tailCell: [1, 2],
      palette: {
        base: '#7a808a',
        shadow: '#575c66',
        highlight: '#9ea5b0',
        belly: '#f5f4f0',
        eye: '#f2c14e',
        nose: '#ef9ca6',
        earInner: '#c8a8ae',
        prop: 'blue_slipper',
        pattern: 'tuxedo'
      },
      voice: { baseFreq: 350, slide: 1.2, duration: 0.2, wave: 'triangle' }
    },
    sea_salt: {
      breed: 'sea_salt',
      name: '海盐',
      nameEn: 'Salted',
      tagline: '爱去海边晒肚皮的焦糖条纹长猫',
      taglineEn: 'Caramel-sand long cat who loves the beach',
      cells: [[0, 0], [1, 0], [2, 0]],
      headCell: [0, 0],
      tailCell: [2, 0],
      palette: {
        base: '#e8c492',
        shadow: '#c59d68',
        highlight: '#fae1bc',
        belly: '#fff7e8',
        eye: '#2d93a8',
        nose: '#e68c8c',
        earInner: '#f0b8a8',
        stripe: '#b87f44',
        collar: '#ff7a6b',
        pattern: 'tabby'
      },
      voice: { baseFreq: 430, slide: 1.18, duration: 0.21, wave: 'triangle' }
    }
  };

  function makeCat(id, breedKey, overrides = {}) {
    const base = CAT_BREEDS[breedKey];
    return {
      ...base,
      id,
      traits: [...(base.traits || []), ...(overrides.traits || [])],
      rules: overrides.rules || [],
      initialRot: overrides.initialRot || 0,
      ...(overrides.name ? { name: overrides.name } : {}),
      ...(overrides.nameEn ? { nameEn: overrides.nameEn } : {}),
      ...(overrides.cells ? { cells: overrides.cells } : {}),
      ...(overrides.headCell ? { headCell: overrides.headCell } : {}),
      ...(overrides.tailCell ? { tailCell: overrides.tailCell } : {})
    };
  }

  /**
   * 8 progressively richer levels mirroring Catomino's biomes & mechanics.
   */
  const LEVELS = [
    // LEVEL 1 — Iconic Screenshot Homage (4x3 Sunlit Living Room, pure polyomino fitting)
    {
      id: 1,
      title: '午后暖阳',
      titleEn: 'Afternoon Sun',
      subtitle: '把 5 只软乎乎的猫咪严丝合缝拼进粉色地毯里',
      subtitleEn: 'Fit all 5 squishy cats snugly onto the pink rug',
      tip: '拖动猫咪到地毯上 · 点击已选猫 / 右键 / 按 R 或滚轮可旋转',
      tipEn: 'Drag cats onto the rug · Tap, right-click, R, or scroll to rotate',
      biome: 'living_sun',
      baseSurface: 'rug',
      gridCells: rectCells(4, 3, 0, 0),
      sunCells: [[0, 0], [1, 0], [1, 1], [2, 1]],
      cats: [
        makeCat('c1_black', 'long_black'),
        makeCat('c1_grumps', 'grumpy_charcoal'),
        makeCat('c1_calico', 'fish_calico', { initialRot: 1 }),
        makeCat('c1_cream', 'cream_tabby'),
        makeCat('c1_pip', 'mini_orange')
      ]
    },

    // LEVEL 2 — Sunbeam & Shade Preferences (4x3 Sakura Tatami Tea Room!)
    {
      id: 2,
      title: '樱花茶室',
      titleEn: 'Sakura Tatami',
      subtitle: '有些猫非要晒太阳，小黑却只想躲进阴凉处',
      subtitleEn: 'Some cats crave sunbeams while Shadow wants the shade',
      tip: '金色闪耀格是阳光区！留意每只猫头顶的小愿望图标',
      tipEn: 'Golden glowing tiles are sunbeams — check each cat’s wish icon!',
      biome: 'sakura_tatami',
      defaultMood: 'day',
      baseSurface: 'rug',
      gridCells: rectCells(4, 3, 0, 0),
      sunCells: [[0, 0], [1, 0], [0, 1], [1, 1], [2, 0]],
      cats: [
        makeCat('c2_sunny', 'sun_ginger', {
          rules: [{ type: 'sun', allCells: true }]
        }),
        makeCat('c2_pip', 'mini_orange', {
          rules: [{ type: 'sun', allCells: true }]
        }),
        makeCat('c2_black', 'long_black', {
          rules: [{ type: 'shade' }]
        }),
        makeCat('c2_calico', 'fish_calico'),
        makeCat('c2_cream', 'cream_tabby')
      ]
    },

    // LEVEL 3 — Grumpy vs Noisy + Buddy Pair (4x3 Warm Cat Bakery Cafe!)
    {
      id: 3,
      title: '暖香猫咖屋',
      titleEn: 'Cat Bakery Cafe',
      subtitle: '让暴躁猫远离话痨暹罗，再把粘人搭档贴在一起',
      subtitleEn: 'Keep grumpy cats away from Yowl, and pair the besties',
      tip: '试试让“好朋友搭档”睡在中间，当成隔音软垫！',
      tipEn: 'Tip: Put the buddy pair in the middle as a fluffy sound buffer!',
      biome: 'bakery_cafe',
      defaultMood: 'day',
      baseSurface: 'rug',
      gridCells: rectCells(4, 3, 0, 0),
      sunCells: [[2, 0], [3, 0], [3, 1]],
      cats: [
        makeCat('c3_noisy', 'noisy_siamese'),
        makeCat('c3_grumps', 'grumpy_charcoal', {
          rules: [{ type: 'avoid_trait', trait: 'noisy', cn: '远离吵闹的喇叭', en: 'Keep away from Yowl' }]
        }),
        makeCat('c3_calico', 'fish_calico', {
          rules: [{ type: 'avoid_trait', trait: 'noisy', cn: '不想挨着吵闹猫', en: 'Keep away from noisy cats' }]
        }),
        makeCat('c3_bean', 'buddy_silver', {
          rules: [{ type: 'buddy', targetId: 'c3_puff', cn: '想挨着麻薯', en: 'Next to Puff' }]
        }),
        makeCat('c3_puff', 'buddy_mochi', {
          rules: [{ type: 'buddy', targetId: 'c3_bean', cn: '想挨着豆丁', en: 'Next to Bean' }]
        })
      ]
    },

    // LEVEL 4 — Tidy Up Clutter + Toy Prop (4x4 Cozy Autumn Fireplace Study!)
    {
      id: 4,
      title: '秋日壁炉房',
      titleEn: 'Autumn Hearth',
      subtitle: '先拖走占格子的房间杂物，别忘了花花想挨着小鱼抱枕',
      subtitleEn: 'Clear messy clutter off the rug, and place Mochi Fish by her fish toy',
      tip: '把拖鞋、毛线球和玩具鼠拖出地毯（或直接点一下收走）就能腾出格子！',
      tipEn: 'Drag (or tap) slippers & clutter off the rug to clear space!',
      biome: 'autumn_study',
      defaultMood: 'sunset',
      baseSurface: 'rug',
      gridCells: rectCells(4, 4, 0, 0),
      sunCells: [[2, 0], [3, 0], [3, 1]],
      toys: [
        { id: 'toy_fish', type: 'fish', gx: 1, gy: 1, onBoard: true, label: '蓝鱼抱枕', labelEn: 'Fish Plushie' }
      ],
      clutter: [
        { id: 'cl_slipper', kind: 'slipper', gx: 0, gy: 0 },
        { id: 'cl_yarn', kind: 'yarn', gx: 2, gy: 2 },
        { id: 'cl_mouse', kind: 'mouse', gx: 3, gy: 1 }
      ],
      cats: [
        makeCat('c4_tux', 'chubby_tux'),
        makeCat('c4_calico', 'fish_calico', {
          rules: [{ type: 'near_toy', toyType: 'fish', icon: '🐟', cn: '想挨着地毯上的蓝鱼', en: 'Next to the fish plushie' }]
        }),
        makeCat('c4_sunny', 'sun_ginger', {
          rules: [{ type: 'sun', allCells: false }]
        }),
        makeCat('c4_noisy', 'noisy_siamese'),
        makeCat('c4_grumps', 'grumpy_charcoal', {
          rules: [{ type: 'avoid_trait', trait: 'noisy', cn: '远离吵闹的喇叭', en: 'Away from Yowl' }]
        })
      ]
    },

    // LEVEL 5 — Dynamic Grid Expansion (3x3 Main Rug + 2 Draggable Mats in Glass Greenhouse!)
    {
      id: 5,
      title: '玻璃阳光花房',
      titleEn: 'Glass Greenhouse',
      subtitle: '地毯装不下这么多猫啦！把旁边的小垫子拖过来拼大棋盘',
      subtitleEn: 'Too tight? Drag the extra fluffy mats onto the rug edge to expand!',
      tip: '先拖动右侧的小猫窝垫子贴到地毯边上（也可旋转），泡芙只肯睡在加厚小垫子上',
      tipEn: 'Snap the extra mats next to the rug (rotatable) — Cloud only sleeps on plush mats!',
      biome: 'garden_greenhouse',
      defaultMood: 'day',
      baseSurface: 'rug',
      gridCells: rectCells(3, 3, 1, 1),
      sunCells: [[1, 1], [2, 1], [1, 2], [0, 1]],
      expansionBounds: { minX: 0, maxX: 4, minY: 0, maxY: 4 },
      expansions: [
        { id: 'exp_basket', name: '加厚猫窝垫', nameEn: 'Fluffy Mat', cells: [[0, 0], [0, 1]], surface: 'mat', color: '#f9d89c', border: '#e3a857' },
        { id: 'exp_cushion', name: '薄荷软垫', nameEn: 'Mint Cushion', cells: [[0, 0], [1, 0]], surface: 'mat', color: '#bfe8d2', border: '#6fb893' }
      ],
      solvedExpansions: {
        exp_basket: { placed: true, gx: 0, gy: 1, rot: 0 },
        exp_cushion: { placed: true, gx: 1, gy: 0, rot: 0 }
      },
      cats: [
        makeCat('c5_tux', 'chubby_tux'),
        makeCat('c5_black', 'long_black', {
          rules: [{ type: 'shade' }]
        }),
        makeCat('c5_cloud', 'fluffy_ragdoll', {
          rules: [{ type: 'surface', surface: 'mat', cn: '只睡在拼过来的软垫上', en: 'Only sleeps on an expansion mat' }]
        }),
        makeCat('c5_sunny', 'sun_ginger', {
          rules: [{ type: 'sun', allCells: false }]
        }),
        makeCat('c5_pip', 'mini_orange', {
          rules: [{ type: 'buddy', targetId: 'c5_tux', cn: '想挨着年糕哥哥', en: 'Next to Sir Loaf' }]
        })
      ]
    },

    // LEVEL 6 — Cozy Bathroom Rug (Irregular Yellow Rug + Wet Puddle + Clutter Duck)
    {
      id: 6,
      title: '暖阳浴室垫',
      titleEn: 'Bath Mat Nap',
      subtitle: '小心右下角的积水格！猫猫踩水会炸毛哦',
      subtitleEn: 'Watch out for the wet puddle tile — cats hate wet paws!',
      tip: '先移走橡皮鸭杂物；切记避开带水花的蓝格，再安抚煤球别挨着喇叭',
      tipEn: 'Move the rubber duck first, avoid the wet puddle cell, and separate Grumps from Yowl!',
      biome: 'bathroom',
      baseSurface: 'rug',
      // 15-cell cozy irregular bathroom rug (4x4 minus top-left corner [0,0], plus bottom-right [3,3] is wet!)
      gridCells: [
        [1, 0], [2, 0], [3, 0],
        [0, 1], [1, 1], [2, 1], [3, 1],
        [0, 2], [1, 2], [2, 2], [3, 2],
        [0, 3], [1, 3], [2, 3], [3, 3]
      ],
      wetCells: [[3, 3]],
      sunCells: [[1, 0], [2, 0], [1, 1]],
      clutter: [
        { id: 'cl_duck', kind: 'duck', gx: 1, gy: 2 },
        { id: 'cl_slipper6', kind: 'slipper', gx: 2, gy: 1 }
      ],
      cats: [
        makeCat('c6_tux', 'chubby_tux'),
        makeCat('c6_slipper', 'slipper_tux'),
        makeCat('c6_noisy', 'noisy_siamese'),
        makeCat('c6_grumps', 'grumpy_charcoal', {
          rules: [{ type: 'avoid_trait', trait: 'noisy', cn: '远离吵闹的喇叭', en: 'Away from Yowl' }]
        }),
        makeCat('c6_pip', 'mini_orange', {
          rules: [{ type: 'buddy', targetId: 'c6_tux', cn: '想挨着年糕', en: 'Next to Sir Loaf' }]
        })
      ]
    },

    // LEVEL 7 — Moonlit Living Room + Robot Vacuum Patrol + Expansion Cushion
    {
      id: 7,
      title: '扫地机巡逻夜',
      titleEn: 'Midnight Roomba',
      subtitle: '底部的扫地机器人一直在巡逻！向上拼一块软垫躲开它',
      subtitleEn: 'A humming robot vacuum patrols the bottom lane — expand upward to dodge it!',
      tip: '不要把猫放到红色警示巡逻道上，否则扫地机会把猫吓跑！拖入软垫扩展安全区',
      tipEn: 'Don’t place cats on the vacuum lane or they’ll panic! Snap the extra mat to expand safely.',
      biome: 'moonlit',
      baseSurface: 'rug',
      gridCells: rectCells(4, 4, 0, 1),
      sunCells: [[0, 1], [1, 1], [0, 2]],
      hazardCells: [[0, 4], [1, 4], [2, 4]],
      hazardVisual: { type: 'roomba', path: [[0, 4], [1, 4], [2, 4]] },
      expansionBounds: { minX: 0, maxX: 4, minY: 0, maxY: 4 },
      expansions: [
        { id: 'exp_moon_mat', name: '星月小垫子', nameEn: 'Starlight Mat', cells: [[0, 0], [1, 0]], surface: 'mat', color: '#c4b8f2', border: '#8776cf' }
      ],
      solvedExpansions: {
        exp_moon_mat: { placed: true, gx: 1, gy: 0, rot: 0 }
      },
      cats: [
        makeCat('c7_cloudz', 'fluffy_ragdoll_z', {
          rules: [{ type: 'edge', cn: '喜欢贴着地毯边缘睡', en: 'Likes sleeping on an edge' }]
        }),
        makeCat('c7_black', 'long_black', {
          rules: [{ type: 'avoid_trait', trait: 'noisy', cn: '远离吵闹的喇叭', en: 'Away from Yowl' }]
        }),
        makeCat('c7_noisy', 'noisy_siamese'),
        makeCat('c7_bean', 'buddy_silver', {
          rules: [{ type: 'buddy', targetId: 'c7_puff', cn: '想挨着麻薯', en: 'Next to Puff' }]
        }),
        makeCat('c7_puff', 'buddy_mochi', {
          rules: [{ type: 'buddy', targetId: 'c7_bean', cn: '想挨着豆丁', en: 'Next to Bean' }]
        }),
        makeCat('c7_cream', 'cream_tabby', {
          rules: [{ type: 'sun', allCells: false, cn: '想沾一点温柔月光', en: 'Wants a touch of moonlight' }]
        })
      ]
    },

    // LEVEL 8 — Sunny Beach Finale (Coral Towel + Expansion Towel + Snapping Crab + Clutter + Toy + Full Rules)
    {
      id: 8,
      title: '阳光沙滩派对',
      titleEn: 'Sunny Beach Party',
      subtitle: '收走贝壳拖鞋、躲开红螃蟹的大钳子，举办终极拼猫派对！',
      subtitleEn: 'Clear beach clutter, dodge the snapping crab, and satisfy every cat!',
      tip: '左边红螃蟹会夹危险格里的猫！拼上备用沙滩垫，再照顾好每只猫的挑剔小脾气',
      tipEn: 'The red crab pinches the hazard tile! Expand with the spare towel and satisfy every cat.',
      biome: 'beach',
      baseSurface: 'towel',
      gridCells: rectCells(4, 4, 1, 1),
      sunCells: [[3, 1], [4, 1], [4, 2], [4, 3], [4, 4]],
      hazardCells: [[1, 4]],
      hazardVisual: { type: 'crab', gx: 0, gy: 4, pinchCell: [1, 4] },
      toys: [
        { id: 'toy_beach_fish', type: 'fish', gx: 3, gy: 2, onBoard: true, label: '海鲜小鱼桶', labelEn: 'Fish Bucket' }
      ],
      clutter: [
        { id: 'cl_shell', kind: 'shell', gx: 3, gy: 1 },
        { id: 'cl_flipflop', kind: 'slipper', gx: 2, gy: 3 }
      ],
      expansionBounds: { minX: 0, maxX: 5, minY: 0, maxY: 5 },
      expansions: [
        { id: 'exp_beach_mat', name: '条纹小浴巾', nameEn: 'Mini Beach Towel', cells: [[0, 0], [1, 0]], surface: 'mat', color: '#9be2e8', border: '#4fb0be' }
      ],
      solvedExpansions: {
        exp_beach_mat: { placed: true, gx: 2, gy: 0, rot: 0 }
      },
      cats: [
        makeCat('c8_tux', 'chubby_tux', {
          rules: [{ type: 'shade', cn: '怕晒黑，要躲在阴凉处', en: 'Wants to stay in the shade' }]
        }),
        makeCat('c8_seasalt', 'sea_salt', {
          rules: [{ type: 'sun', allCells: false, cn: '想晒晒日光浴', en: 'Wants to sunbathe' }]
        }),
        makeCat('c8_calico', 'fish_calico', {
          rules: [{ type: 'near_toy', toyType: 'fish', icon: '🐟', cn: '想挨着小鱼桶', en: 'Next to the fish bucket' }]
        }),
        makeCat('c8_noisy', 'noisy_siamese'),
        makeCat('c8_grumps', 'grumpy_charcoal', {
          rules: [{ type: 'avoid_trait', trait: 'noisy', cn: '远离吵闹的喇叭', en: 'Away from Yowl' }]
        }),
        makeCat('c8_pip', 'mini_orange', {
          rules: [{ type: 'buddy', targetId: 'c8_seasalt', cn: '想挨着海盐姐姐', en: 'Next to Salted' }]
        })
      ]
    }
  ];

  /**
   * Casual Free Playroom Sandbox — zero strict rules, pure petting, feather-wand & treat chilling!
   */
  const SANDBOX_LEVEL = {
    id: 0,
    sandbox: true,
    title: '自由吸猫乐园',
    titleEn: 'Cozy Playroom',
    subtitle: '随心拼猫、撸猫、逗猫棒、喂小鱼干',
    subtitleEn: 'Pet, play, feed treats & chill freely',
    biome: 'living_sun',
    baseSurface: 'rug',
    gridCells: rectCells(5, 4, 0, 0),
    sunCells: [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2]],
    toys: [
      { id: 'sb_fish', type: 'fish', gx: 4, gy: 0, onBoard: true }
    ],
    cats: [
      makeCat('sb_black', 'long_black'),
      makeCat('sb_grumps', 'grumpy_charcoal'),
      makeCat('sb_calico', 'fish_calico', { initialRot: 1 }),
      makeCat('sb_cream', 'cream_tabby'),
      makeCat('sb_pip', 'mini_orange'),
      makeCat('sb_tux', 'chubby_tux'),
      makeCat('sb_cloud', 'fluffy_ragdoll')
    ]
  };

  const BIOME_LIST = [
    { id: 'living_sun', label: '午后客厅', defaultMood: 'day' },
    { id: 'sakura_tatami', label: '樱花茶室', defaultMood: 'day' },
    { id: 'bakery_cafe', label: '暖香猫咖', defaultMood: 'day' },
    { id: 'autumn_study', label: '秋日壁炉', defaultMood: 'sunset' },
    { id: 'garden_greenhouse', label: '玻璃花房', defaultMood: 'day' },
    { id: 'bathroom', label: '泡泡浴室', defaultMood: 'day' },
    { id: 'moonlit', label: '星夜阁楼', defaultMood: 'night' },
    { id: 'beach', label: '阳光沙滩', defaultMood: 'day' }
  ];

  return { CAT_BREEDS, LEVELS, SANDBOX_LEVEL, BIOME_LIST };
});

(function () {
  'use strict';

  /**
   * 18-Weapon Blind-Box Roster (Real-World, Game, Movie & Meme),
   * 5 Rarity Tiers, 3 Mystery Crates (Roll -> Equip or Discard, no inventory hoarding),
   * 4 Mastery Tracks, and Sculpted 3D First-Person Weapon Models.
   */

  const RARITIES = {
    common: {
      id: 'common',
      label: '普通',
      color: '#d9d2c5',
      bg: 'rgba(217, 210, 197, 0.14)',
      border: 'rgba(217, 210, 197, 0.36)'
    },
    rare: {
      id: 'rare',
      label: '稀有',
      color: '#78d99c',
      bg: 'rgba(120, 217, 156, 0.15)',
      border: 'rgba(120, 217, 156, 0.44)'
    },
    epic: {
      id: 'epic',
      label: '史诗',
      color: '#c490ff',
      bg: 'rgba(196, 144, 255, 0.17)',
      border: 'rgba(196, 144, 255, 0.48)'
    },
    legendary: {
      id: 'legendary',
      label: '传说',
      color: '#f5be58',
      bg: 'rgba(245, 190, 88, 0.18)',
      border: 'rgba(245, 190, 88, 0.52)'
    },
    mythic: {
      id: 'mythic',
      label: '神话',
      color: '#ff7096',
      bg: 'rgba(255, 112, 150, 0.20)',
      border: 'rgba(255, 112, 150, 0.56)'
    }
  };

  const WEAPONS = [
    {
      id: 'classic_axe',
      name: '现代劈柴斧',
      origin: '现实 · 经典',
      rarity: 'common',
      mult: 1.0,
      speedMult: 1.0,
      critMult: 1.45,
      pierce: false,
      crossSplit: false,
      chainCount: 0,
      hardPower: 1,
      comboStep: 0.20,
      comboWindow: 3.6,
      vfxType: 'none',
      sfxType: 'wood',
      chipMult: 1.0,
      shortEffect: '经典原版劈砍手感',
      desc: '高强度黑柄配亮橙防滑握把，重心稳健，还原最纯粹的庭院劈柴手感。'
    },
    {
      id: 'cleaver',
      name: '阳江十八子菜刀',
      origin: '现实 · 厨具',
      rarity: 'common',
      mult: 1.25,
      speedMult: 1.22,
      critMult: 1.55,
      pierce: false,
      crossSplit: false,
      chainCount: 0,
      hardPower: 1,
      comboStep: 0.21,
      comboWindow: 3.8,
      vfxType: 'slash_silver',
      sfxType: 'cleaver',
      chipMult: 1.1,
      shortEffect: '轻快斩击 · 攻速 +22%',
      desc: '厨房大师级厚背片刀，落刀清脆利落，挥砍节奏比传统柴斧更快一筹。'
    },
    {
      id: 'hatchet',
      name: '露营手斧',
      origin: '现实 · 户外',
      rarity: 'common',
      mult: 1.30,
      speedMult: 1.30,
      critMult: 1.50,
      pierce: false,
      crossSplit: false,
      chainCount: 0,
      hardPower: 1,
      comboStep: 0.22,
      comboWindow: 3.8,
      vfxType: 'none',
      sfxType: 'wood',
      chipMult: 1.15,
      shortEffect: '极轻短柄 · 攻速 +30%',
      desc: '山野露营胡桃木短斧，单手灵巧收放自如，最适合细木高频连劈。'
    },
    {
      id: 'machete',
      name: '丛林开山砍刀',
      origin: '现实 · 荒野',
      rarity: 'common',
      mult: 1.35,
      speedMult: 1.15,
      critMult: 1.70,
      pierce: false,
      crossSplit: false,
      chainCount: 0,
      hardPower: 2,
      comboStep: 0.22,
      comboWindow: 3.8,
      vfxType: 'slash_silver',
      sfxType: 'machete',
      chipMult: 1.2,
      shortEffect: '银弧刀光 · 暴击 1.7x',
      desc: '高碳钢宽头开山刀，拉出银白弧形刀气，正中心劈入时暴击收益显著提升。'
    },
    {
      id: 'fire_axe',
      name: '消防破门斧',
      origin: '现实 · 救援',
      rarity: 'rare',
      mult: 1.75,
      speedMult: 1.05,
      critMult: 1.65,
      pierce: false,
      crossSplit: false,
      chainCount: 0,
      hardPower: 4,
      comboStep: 0.22,
      comboWindow: 3.8,
      vfxType: 'ember',
      sfxType: 'heavy',
      chipMult: 1.5,
      shortEffect: '破甲重锤 · 碎黑曜石',
      desc: '鲜红锻钢破拆斧配后鹤嘴尖刺，力沉势猛，能直接一斧击碎黑曜石等坚硬材料。'
    },
    {
      id: 'saw_blade',
      name: '重型锯齿砍刀',
      origin: '现实 · 工具',
      rarity: 'rare',
      mult: 1.80,
      speedMult: 1.12,
      critMult: 1.60,
      pierce: false,
      crossSplit: false,
      chainCount: 0,
      hardPower: 2,
      comboStep: 0.23,
      comboWindow: 3.9,
      vfxType: 'sawdust',
      sfxType: 'saw',
      chipMult: 2.3,
      shortEffect: '锯齿撕裂 · 2.3x 木屑狂飞',
      desc: '背开粗犷锯齿的重型丛林刀，每一次切入都会刮出大量木屑与锯末风暴。'
    },
    {
      id: 'mc_diamond_axe',
      name: 'MC · 钻石斧',
      origin: '游戏 · 我的世界',
      rarity: 'rare',
      mult: 2.20,
      speedMult: 1.15,
      critMult: 1.75,
      pierce: false,
      crossSplit: false,
      chainCount: 0,
      hardPower: 4,
      comboStep: 0.23,
      comboWindow: 4.0,
      vfxType: 'voxel_cyan',
      sfxType: 'voxel',
      chipMult: 1.5,
      shortEffect: '青蓝像素方块飞溅',
      desc: '方块世界的经典高效率附魔工具，劈开目标时爆出清脆像素块与复古方块音效！'
    },
    {
      id: 'katana',
      name: '居合武士刀',
      origin: '现实 / 影视',
      rarity: 'rare',
      mult: 2.30,
      speedMult: 1.26,
      critMult: 1.80,
      pierce: true,
      crossSplit: false,
      chainCount: 0,
      hardPower: 2,
      comboStep: 0.24,
      comboWindow: 4.0,
      vfxType: 'slash_silver',
      sfxType: 'katana',
      chipMult: 1.25,
      shortEffect: '一刀两断 · 穿透同排木块',
      desc: '玉钢折叠锻打名刀，寒光一闪即收鞘，锋锐剑气可直接沿切线贯穿同排多块原木。'
    },
    {
      id: 'chainsaw',
      name: '德州电锯',
      origin: '电影 / 现实',
      rarity: 'epic',
      mult: 2.80,
      speedMult: 1.08,
      critMult: 1.70,
      pierce: true,
      crossSplit: false,
      chainCount: 0,
      hardPower: 4,
      comboStep: 0.25,
      comboWindow: 4.1,
      vfxType: 'sawdust',
      sfxType: 'chainsaw',
      chipMult: 2.8,
      shortEffect: '链锯轰鸣 · 贯穿木屑风暴',
      desc: '橙色大马力汽油链锯，落下时伴随着狂暴引擎咆哮与漫天木屑穿透整排原木！'
    },
    {
      id: 'great_cleaver',
      name: '屠龙大砍刀',
      origin: '影视 · 武侠',
      rarity: 'epic',
      mult: 3.00,
      speedMult: 0.96,
      critMult: 1.85,
      pierce: true,
      crossSplit: true,
      chainCount: 0,
      hardPower: 3,
      comboStep: 0.25,
      comboWindow: 4.1,
      vfxType: 'slash_gold',
      sfxType: 'gong',
      chipMult: 1.8,
      shortEffect: '金环刀罡 · 贯穿 + 十字四瓣',
      desc: '金背厚刃带铜环，劈中厚木自动迸发金色刀罡与十字裂纹，一刀四瓣豪气干云。'
    },
    {
      id: 'buster_sword',
      name: '破坏剑',
      origin: '游戏 · 最终幻想',
      rarity: 'epic',
      mult: 3.10,
      speedMult: 0.95,
      critMult: 1.90,
      pierce: false,
      crossSplit: true,
      chainCount: 0,
      hardPower: 4,
      comboStep: 0.25,
      comboWindow: 4.2,
      vfxType: 'shock_gold',
      sfxType: 'greatsword',
      chipMult: 2.0,
      shortEffect: '魔晄重斩 · 十字裂变 + 破硬物',
      desc: '镶嵌双魔晶石的标志性巨剑，重斩落地引发金色震荡波，厚木瞬间裂成四份！'
    },
    {
      id: 'mc_netherite_axe',
      name: '下界合金斧',
      origin: '游戏 · 我的世界',
      rarity: 'epic',
      mult: 3.20,
      speedMult: 1.15,
      critMult: 1.85,
      pierce: false,
      crossSplit: false,
      chainCount: 0,
      hardPower: 5,
      hardBonus: 1.6,
      comboStep: 0.25,
      comboWindow: 4.2,
      vfxType: 'voxel_purple',
      sfxType: 'voxel',
      chipMult: 1.7,
      shortEffect: '暗紫像素 · 对硬物 1.6x 暴伤',
      desc: '远古残骸熔铸的黑紫像素神斧，面对黑曜石与诺基亚 3310 时触发额外 1.6 倍碎甲积分！'
    },
    {
      id: 'guillotine_fan',
      name: '40米大砍刀',
      origin: '热梗 · 神兵',
      rarity: 'legendary',
      mult: 4.00,
      speedMult: 1.0,
      critMult: 2.00,
      pierce: true,
      crossSplit: true,
      chainCount: 0,
      hardPower: 4,
      comboStep: 0.26,
      comboWindow: 4.3,
      vfxType: 'slash_silver',
      sfxType: 'katana',
      chipMult: 2.1,
      shortEffect: '超长刀身 · 全穿 + 四瓣裂变',
      desc: '允许你先跑 39 米的传说级超长刃！一刀下去贯穿全排同时四瓣爆裂。'
    },
    {
      id: 'lightsaber',
      name: '绝地光剑',
      origin: '电影 · 星球大战',
      rarity: 'legendary',
      mult: 4.20,
      speedMult: 1.24,
      critMult: 2.00,
      pierce: true,
      crossSplit: false,
      chainCount: 0,
      hardPower: 5,
      comboStep: 0.27,
      comboWindow: 4.4,
      vfxType: 'saber',
      sfxType: 'lightsaber',
      chipMult: 1.4,
      shortEffect: '等离子灼烧 · 贯穿无视硬度',
      desc: '高能凯伯水晶光刃，自带嗡鸣电弧，切口瞬间炙热余烬发光并轻松融断任何坚硬柱体。'
    },
    {
      id: 'leviathan',
      name: '利维坦之斧',
      origin: '游戏 · 战神',
      rarity: 'legendary',
      mult: 4.40,
      speedMult: 1.10,
      critMult: 2.00,
      pierce: false,
      crossSplit: false,
      chainCount: 1,
      hardPower: 4,
      comboStep: 0.27,
      comboWindow: 4.4,
      vfxType: 'frost',
      sfxType: 'frost',
      chipMult: 1.9,
      shortEffect: '冰霜符文 · 极寒碎冰连锁劈裂',
      desc: '矮人兄弟铸造的冰霜战斧，落斧迸裂冰晶碎屑，寒气自动震裂桩上另一块木头！'
    },
    {
      id: 'stormbreaker',
      name: '暴风战斧',
      origin: '电影 · 漫威',
      rarity: 'legendary',
      mult: 4.80,
      speedMult: 1.06,
      critMult: 2.05,
      pierce: true,
      crossSplit: false,
      chainCount: 2,
      hardPower: 5,
      comboStep: 0.28,
      comboWindow: 4.5,
      vfxType: 'lightning',
      sfxType: 'thunder',
      chipMult: 2.2,
      shortEffect: '召唤彩虹雷电 · 连锁劈 2 块',
      desc: '乌鲁金属配格鲁特树枝战斧，一斧引动天地雷鸣，青蓝电弧同时劈碎周边两块原木！'
    },
    {
      id: 'excalibur',
      name: '誓约胜利之剑',
      origin: '传说 / 影视',
      rarity: 'mythic',
      mult: 6.00,
      speedMult: 1.16,
      critMult: 2.25,
      pierce: true,
      crossSplit: true,
      chainCount: 1,
      hardPower: 5,
      comboStep: 0.30,
      comboWindow: 4.8,
      vfxType: 'holy',
      sfxType: 'holy',
      chipMult: 2.4,
      shortEffect: '圣剑光柱 · 贯穿 + 四瓣 + 连锁',
      desc: '湖中圣剑降临庭院！落剑召唤金色星光柱直冲天际，集贯穿、四瓣裂变与连锁光击于一体。'
    },
    {
      id: 'energy_katana',
      name: '赛博高频粒子刃',
      origin: '科幻 / 游戏',
      rarity: 'mythic',
      mult: 6.50,
      speedMult: 1.38,
      critMult: 2.30,
      pierce: true,
      crossSplit: false,
      chainCount: 2,
      hardPower: 5,
      comboStep: 0.34,
      comboWindow: 5.2,
      vfxType: 'cyber',
      sfxType: 'cyber',
      chipMult: 2.0,
      shortEffect: '极速高频 · 激光双连锁 · 超高连击',
      desc: '黑曜碳纤搭配高频脉冲等离子刃，攻速极快、双道激光连锁劈裂，将连击倍率推向极限！'
    },
    {
      id: 'ruler',
      name: '老师的不锈钢格尺',
      origin: '热梗 · 校园',
      rarity: 'common',
      mult: 1.20,
      speedMult: 1.36,
      critMult: 1.65,
      pierce: false,
      crossSplit: false,
      chainCount: 0,
      hardPower: 1,
      comboStep: 0.22,
      comboWindow: 3.9,
      vfxType: 'slash_silver',
      sfxType: 'slap',
      chipMult: 1.0,
      shortEffect: '疾风戒尺 · 攻速 +36%',
      desc: '教导主任珍藏 30cm 实心不锈钢直尺，破空一声脆响，唤起全班安静的肌肉记忆。'
    },
    {
      id: 'slipper',
      name: '老妈的红色人字拖',
      origin: '热梗 · 童年',
      rarity: 'common',
      mult: 1.45,
      speedMult: 1.32,
      critMult: 1.98,
      pierce: false,
      crossSplit: false,
      chainCount: 0,
      hardPower: 2,
      comboStep: 0.23,
      comboWindow: 4.0,
      vfxType: 'shock_gold',
      sfxType: 'slap',
      chipMult: 1.2,
      shortEffect: '因果律拍击 · 暴击 1.98x',
      desc: '自带百分百命中追踪的家庭终极威慑武器，啪的一声震碎木柴与一切顽固脾气。'
    },
    {
      id: 'salt_fish',
      name: '咸鱼大宝剑',
      origin: '热梗 · 躺平',
      rarity: 'common',
      mult: 1.55,
      speedMult: 1.18,
      critMult: 1.72,
      pierce: false,
      crossSplit: false,
      chainCount: 0,
      hardPower: 2,
      comboStep: 0.22,
      comboWindow: 3.9,
      vfxType: 'water_splash',
      sfxType: 'wet_slap',
      chipMult: 1.4,
      shortEffect: '甩水暴拍 · 咸鱼翻身',
      desc: '做人如果没有梦想，那跟咸鱼有什么区别？但风干三年的海咸鱼真能一巴掌劈开圆木！'
    },
    {
      id: 'baguette',
      name: '三天硬化法棍面包',
      origin: '热梗 · 美食',
      rarity: 'rare',
      mult: 1.95,
      speedMult: 1.10,
      critMult: 1.75,
      pierce: false,
      crossSplit: false,
      chainCount: 0,
      hardPower: 4,
      comboStep: 0.23,
      comboWindow: 4.0,
      vfxType: 'crumbs',
      sfxType: 'heavy',
      chipMult: 1.8,
      shortEffect: '莫氏硬度拉满 · 震碎砖石',
      desc: '在空气中静置 72 小时的正宗法式长棍，硬度媲美花岗岩，落下时漫天酥脆面包屑。'
    },
    {
      id: 'diamond_hoe',
      name: 'MC · 钻石锄',
      origin: '热梗 · 我的世界',
      rarity: 'rare',
      mult: 2.05,
      speedMult: 1.40,
      critMult: 1.70,
      pierce: false,
      crossSplit: false,
      chainCount: 0,
      hardPower: 2,
      comboStep: 0.24,
      comboWindow: 4.1,
      vfxType: 'voxel_cyan',
      sfxType: 'voxel',
      chipMult: 1.4,
      shortEffect: '不要用钻石做锄头 · 极速 +40%',
      desc: '解锁“终极奉献”的禁忌像素神具——虽然谁也不会拿它劈柴，但挥起来居然奇快无比！'
    },
    {
      id: 'pan',
      name: '绝地平底锅',
      origin: '游戏 · 吃鸡',
      rarity: 'rare',
      mult: 2.25,
      speedMult: 1.12,
      critMult: 1.88,
      pierce: false,
      crossSplit: false,
      chainCount: 0,
      hardPower: 4,
      comboStep: 0.23,
      comboWindow: 4.0,
      vfxType: 'shock_gold',
      sfxType: 'pan_clang',
      chipMult: 1.5,
      shortEffect: '铸铁铛鸣 · 防弹破甲重拍',
      desc: '连子弹都能弹开的四级防具！一锅盖拍下伴随厚实清越的铸铁“铛”响，专治硬骨头。'
    },
    {
      id: 'crowbar',
      name: '物理学圣剑（撬棍）',
      origin: '游戏 · 半条命',
      rarity: 'rare',
      mult: 2.45,
      speedMult: 1.24,
      critMult: 1.85,
      pierce: false,
      crossSplit: false,
      chainCount: 0,
      hardPower: 4,
      comboStep: 0.24,
      comboWindow: 4.1,
      vfxType: 'ember',
      sfxType: 'heavy',
      chipMult: 1.6,
      shortEffect: '科学破拆 · 高频脆响敲裂',
      desc: '戈登·弗里曼博士随身携带的鲜红实心钢撬棍，用纯正牛顿力学高效拆解一切木箱与方块。'
    },
    {
      id: 'keyboard',
      name: '青轴狂暴机械键盘',
      origin: '热梗 · 打工人',
      rarity: 'epic',
      mult: 3.15,
      speedMult: 1.26,
      critMult: 1.90,
      pierce: false,
      crossSplit: false,
      chainCount: 1,
      hardPower: 3,
      comboStep: 0.25,
      comboWindow: 4.2,
      vfxType: 'voxel_white',
      sfxType: 'keycap_burst',
      chipMult: 2.2,
      shortEffect: '满天键帽飞溅 · 愤怒连击',
      desc: '深夜改完第 18 版需求后的觉醒武器！重砸木桩爆出满天键帽与清脆青轴咔哒连响。'
    },
    {
      id: 'master_sword',
      name: '大师之剑',
      origin: '游戏 · 塞尔达',
      rarity: 'epic',
      mult: 3.35,
      speedMult: 1.20,
      critMult: 1.92,
      pierce: true,
      crossSplit: false,
      chainCount: 0,
      hardPower: 4,
      comboStep: 0.26,
      comboWindow: 4.3,
      vfxType: 'holy',
      sfxType: 'katana',
      chipMult: 1.7,
      shortEffect: '驱魔剑气 · 蓝金贯穿全排',
      desc: '沉睡在迷雾森林深处的海拉鲁驱魔之剑，剑锋清越，挥出淡蓝剑气一剑贯通圆木与矿石。'
    },
    {
      id: 'guitar',
      name: '摇滚烈焰电吉他',
      origin: '现实 · 摇滚',
      rarity: 'epic',
      mult: 3.40,
      speedMult: 1.08,
      critMult: 1.95,
      pierce: false,
      crossSplit: true,
      chainCount: 0,
      hardPower: 3,
      comboStep: 0.26,
      comboWindow: 4.3,
      vfxType: 'shock_gold',
      sfxType: 'guitar_chord',
      chipMult: 2.0,
      shortEffect: '强力和弦震波 · 一击四瓣',
      desc: '经典大红双缺角摇滚电吉他，砸下瞬间扫出饱满强力和弦，声浪直接震成四块！'
    },
    {
      id: 'mc_diamond_pickaxe',
      name: 'MC · 附魔钻石镐',
      origin: '游戏 · 我的世界',
      rarity: 'epic',
      mult: 3.55,
      speedMult: 1.22,
      critMult: 1.90,
      pierce: false,
      crossSplit: false,
      chainCount: 0,
      hardPower: 5,
      hardBonus: 2.0,
      comboStep: 0.26,
      comboWindow: 4.3,
      vfxType: 'voxel_cyan',
      sfxType: 'voxel',
      chipMult: 2.0,
      shortEffect: '效率 V 时运 III · 硬物 2.0x 暴伤',
      desc: '泛着附魔紫光的像素钻石镐，劈开钻石矿、红砖、黑曜石与同伴方块时触发双倍爆采红利！'
    },
    {
      id: 'guandao',
      name: '青龙偃月刀',
      origin: '历史 · 三国',
      rarity: 'legendary',
      mult: 4.55,
      speedMult: 1.02,
      critMult: 2.05,
      pierce: true,
      crossSplit: true,
      chainCount: 0,
      hardPower: 4,
      comboStep: 0.27,
      comboWindow: 4.5,
      vfxType: 'slash_gold',
      sfxType: 'gong',
      chipMult: 2.1,
      shortEffect: '八十二斤重刃 · 贯穿 + 十字裂木',
      desc: '冷艳锯青龙吞口重刃，刀光如秋水长天，沉雄斩落之际贯穿整排并十字分木。'
    },
    {
      id: 'frostmourne',
      name: '霜之哀伤',
      origin: '游戏 · 魔兽',
      rarity: 'legendary',
      mult: 4.90,
      speedMult: 1.12,
      critMult: 2.10,
      pierce: true,
      crossSplit: false,
      chainCount: 1,
      hardPower: 5,
      comboStep: 0.28,
      comboWindow: 4.6,
      vfxType: 'frost',
      sfxType: 'frost',
      chipMult: 2.0,
      shortEffect: '凛冬符文 · 贯穿 + 寒冰连锁',
      desc: '冰封王座符文巨剑，羊头护手霜气弥漫，一剑贯穿并迸发冰晶连锁冻结劈裂邻块。'
    },
    {
      id: 'jin_gu_bang',
      name: '如意金箍棒',
      origin: '神话 · 黑神话',
      rarity: 'legendary',
      mult: 5.20,
      speedMult: 1.16,
      critMult: 2.15,
      pierce: true,
      crossSplit: true,
      chainCount: 0,
      hardPower: 5,
      comboStep: 0.29,
      comboWindow: 4.7,
      vfxType: 'shock_gold',
      sfxType: 'gong',
      chipMult: 2.4,
      shortEffect: '一万三千五百斤 · 贯穿四瓣震地',
      desc: '两头鎏金箍、中段赤金祥云纹，重重一棍砸落风雷震荡，厚木奇物无一幸免！'
    },
    {
      id: 'yamato',
      name: '阎魔刀（次元斩）',
      origin: '游戏 · 鬼泣',
      rarity: 'mythic',
      mult: 6.40,
      speedMult: 1.38,
      critMult: 2.30,
      pierce: true,
      crossSplit: false,
      chainCount: 2,
      hardPower: 5,
      comboStep: 0.33,
      comboWindow: 5.1,
      vfxType: 'slash_cyan',
      sfxType: 'katana',
      chipMult: 2.1,
      shortEffect: '极速次元斩 · 全穿 + 双重空裂',
      desc: '撕裂空间的传世名刀，快至残影的居合拔刀斩在空中划出青蓝次元裂隙连劈三处！'
    },
    {
      id: 'nokia_hammer',
      name: '诺基亚 3310 战锤',
      origin: '热梗 · 宇宙最硬',
      rarity: 'mythic',
      mult: 6.80,
      speedMult: 1.06,
      critMult: 2.35,
      pierce: true,
      crossSplit: true,
      chainCount: 1,
      hardPower: 5,
      hardBonus: 1.85,
      comboStep: 0.31,
      comboWindow: 5.0,
      vfxType: 'shock_gold',
      sfxType: 'pan_clang',
      chipMult: 2.5,
      shortEffect: '宇宙最硬 · 贯穿四瓣 + 1.85x 碎硬',
      desc: '把一台完好无损的诺基亚 3310 焊在钢管顶端的终极因果武器——连黑曜石都得跪下唱征服！'
    }
  ];

  const WEAPON_MAP = {};
  for (let i = 0; i < WEAPONS.length; i++) {
    WEAPON_MAP[WEAPONS[i].id] = WEAPONS[i];
  }

  function getWeaponById(id) {
    return WEAPON_MAP[id] || WEAPONS[0];
  }

  // Single 30,000-point Pure-Luck Blind Box: ALL weapons inside with strictly equal 1/N random probability!
  const SINGLE_BLIND_BOX = {
    id: 'fate_crate',
    name: '命运盲盒',
    cost: 30000,
    desc: '收录全部 ' + WEAPONS.length + ' 件武器，好坏同池，严格均等概率，纯看手气。'
  };

  function rollEqualBlindBox(excludeWeaponId) {
    // Strictly uniform 1/N random draw across all weapons — zero rarity weighting!
    let pool = WEAPONS;
    if (excludeWeaponId && WEAPONS.length > 1) {
      pool = WEAPONS.filter(function (w) {
        return w.id !== excludeWeaponId;
      });
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  /**
   * 20-Level Milestone Talent Ladder:
   * - 4 Stages per track (Lv.1-5 / Lv.6-10 / Lv.11-15 / Lv.16-20)
   * - Each stage unlocks naturally via total chopped objects (no brick walls, steady motivation)
   * - Every 5th level activates a transformative qualitative perk!
   */
  function buildCostCurve(baseCost, growth) {
    const arr = [];
    for (let i = 0; i < 20; i++) {
      const raw = baseCost * Math.pow(growth, i);
      // Round cleanly to nice human-readable numbers
      const mag = raw >= 100000 ? 5000 : raw >= 20000 ? 1000 : raw >= 5000 ? 500 : raw >= 1000 ? 100 : 50;
      arr.push(Math.round(raw / mag) * mag);
    }
    return arr;
  }

  const MASTERY_UPGRADES = [
    {
      id: 'swift',
      name: '疾风挥斧',
      maxLevel: 20,
      stageLogs: [0, 8, 25, 60],
      costs: buildCostCurve(450, 1.42),
      perks: [
        { lv: 5, title: '顺手连劈', desc: '连击倍率上限提升至 x12' },
        { lv: 10, title: '连击狂热', desc: '10 连击以上额外 +25% 极速攻速' },
        { lv: 15, title: '无影连斩', desc: '连击持续时间额外延长 +1.5 秒' },
        { lv: 20, title: '斩风宗师', desc: '高连击时每刀附加 +18% 疾风倍率' }
      ],
      desc: '加快所有武器的挥砍与收招节奏，延展连击窗口。',
      formatBonus: function (lv) {
        return '攻速 +' + Math.round(lv * 4.5) + '% · 连击 +' + (lv * 0.16).toFixed(1) + 's';
      }
    },
    {
      id: 'power',
      name: '裂木重击',
      maxLevel: 20,
      stageLogs: [0, 10, 30, 70],
      costs: buildCostCurve(550, 1.43),
      perks: [
        { lv: 5, title: '破坚入木', desc: '全武器破硬等级额外 +1' },
        { lv: 10, title: '震裂余波', desc: '25% 几率顺带震裂旁边一块站立木块' },
        { lv: 15, title: '穿心重劈', desc: '中心暴击伤害倍率额外 +40%' },
        { lv: 20, title: '开山之力', desc: '震裂余波升至 45%，破硬额外 +2' }
      ],
      desc: '强化基础斩击分、破硬穿透力与木块飞溅冲击力。',
      formatBonus: function (lv) {
        return '重击分 +' + lv * 7 + '% · 破硬 +' + (lv >= 20 ? 2 : lv >= 5 ? 1 : 0);
      }
    },
    {
      id: 'harvest',
      name: '珍材丰收',
      maxLevel: 20,
      stageLogs: [0, 12, 35, 80],
      costs: buildCostCurve(650, 1.44),
      perks: [
        { lv: 5, title: '奇物觅踪', desc: '方木、豆腐、红砖、金砖等异形奇物显著增多' },
        { lv: 10, title: '整木狂赏', desc: '整木清台额外奖励翻倍 (2.0x)' },
        { lv: 15, title: '金石双收', desc: '劈碎异形特殊物体额外获得 +50% 积分' },
        { lv: 20, title: '万木归仓', desc: '清台奖励 3.0x，图鉴收集加成翻倍' }
      ],
      desc: '全面加成积分收益，并引出更多高价值的异形奇物。',
      formatBonus: function (lv) {
        return '收益 +' + lv * 9 + '% · 奇物涌现';
      }
    },
    {
      id: 'luck',
      name: '鸿运手气',
      maxLevel: 20,
      stageLogs: [0, 15, 40, 90],
      costs: buildCostCurve(750, 1.44),
      perks: [
        { lv: 5, title: '天选一刀', desc: '每次落斧额外 14% 触发幸运暴击' },
        { lv: 10, title: '盲盒回血', desc: '30000 盲盒丢弃武器时返还 35% 积分' },
        { lv: 15, title: '免单再抽', desc: '开启盲盒有 25% 几率免扣 30000 积分' },
        { lv: 20, title: '欧皇降临', desc: '丢弃返还升至 50%，暴击倍率额外 +60%' }
      ],
      desc: '提升暴击概率与暴击倍数，并解锁盲盒回血与免单机制（不改变 1/18 均等抽率）。',
      formatBonus: function (lv) {
        return '暴击率 +' + lv * 2.5 + '% · 暴击 +' + lv * 6 + '%';
      }
    }
  ];

  function getMasteryStageUnlockReq(track, nextLevel) {
    // Stage 0: lv 1-5, Stage 1: lv 6-10, Stage 2: lv 11-15, Stage 3: lv 16-20
    const stageIdx = Math.min(3, Math.floor((nextLevel - 1) / 5));
    return track.stageLogs[stageIdx] || 0;
  }

  function createTaperedWedgeBlade(len, backH, frontH, backThick, edgeThick, cheekCurve) {
    const segsZ = 6;
    const segsY = 6;
    const positions = [];
    const uvs = [];
    const indices = [];

    function profile(tZ, tY) {
      const h = (backH + (frontH - backH) * Math.pow(tZ, 0.85)) * 0.5;
      const arcZ = Math.cos(tY * Math.PI * 0.42) * 0.014 * Math.pow(tZ, 1.5);
      const z = -tZ * len - arcZ;
      const y = tY * h - (frontH - backH) * 0.08 * tZ;

      let halfT;
      if (tZ < 0.25) {
        halfT = backThick * 0.5;
      } else {
        const k = (tZ - 0.25) / 0.75;
        halfT =
          (backThick * 0.5) * (1 - Math.pow(k, cheekCurve || 1.15)) +
          (edgeThick * 0.5) * Math.pow(k, cheekCurve || 1.15);
      }
      return { z, y, halfT };
    }

    function addGridSide(signX) {
      const startIdx = positions.length / 3;
      for (let iz = 0; iz <= segsZ; iz++) {
        const tz = iz / segsZ;
        for (let iy = 0; iy <= segsY; iy++) {
          const ty = (iy / segsY) * 2 - 1;
          const p = profile(tz, ty);
          positions.push(signX * p.halfT, p.y, p.z);
          uvs.push(tz, iy / segsY);
        }
      }
      const stride = segsY + 1;
      for (let iz = 0; iz < segsZ; iz++) {
        for (let iy = 0; iy < segsY; iy++) {
          const a = startIdx + iz * stride + iy;
          const b = startIdx + (iz + 1) * stride + iy;
          const c = startIdx + iz * stride + (iy + 1);
          const d = startIdx + (iz + 1) * stride + (iy + 1);
          if (signX > 0) indices.push(a, c, d, a, d, b);
          else indices.push(a, d, c, a, b, d);
        }
      }
      return startIdx;
    }

    const leftStart = addGridSide(-1);
    const rightStart = addGridSide(1);
    const stride = segsY + 1;

    for (let iy = 0; iy < segsY; iy++) {
      const l0 = leftStart + segsZ * stride + iy;
      const l1 = leftStart + segsZ * stride + iy + 1;
      const r0 = rightStart + segsZ * stride + iy;
      const r1 = rightStart + segsZ * stride + iy + 1;
      indices.push(l0, l1, r1, l0, r1, r0);
    }
    for (let iy = 0; iy < segsY; iy++) {
      const l0 = leftStart + iy;
      const l1 = leftStart + iy + 1;
      const r0 = rightStart + iy;
      const r1 = rightStart + iy + 1;
      indices.push(l0, r1, l1, l0, r0, r1);
    }
    for (let iz = 0; iz < segsZ; iz++) {
      const lt0 = leftStart + iz * stride + segsY;
      const lt1 = leftStart + (iz + 1) * stride + segsY;
      const rt0 = rightStart + iz * stride + segsY;
      const rt1 = rightStart + (iz + 1) * stride + segsY;
      indices.push(lt0, rt0, rt1, lt0, rt1, lt1);

      const lb0 = leftStart + iz * stride;
      const lb1 = leftStart + (iz + 1) * stride;
      const rb0 = rightStart + iz * stride;
      const rb1 = rightStart + (iz + 1) * stride;
      indices.push(lb0, rb1, rb0, lb0, lb1, rb1);
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  }

  function createWeaponMesh(weaponId, metalNormal) {
    const root = new THREE.Group();
    const nOpt = metalNormal ? { normalMap: metalNormal, normalScale: new THREE.Vector2(0.42, 0.42) } : {};

    const blackMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.50, metalness: 0.16, envMapIntensity: 0.7 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xe68416, roughness: 0.44, metalness: 0.05, envMapIntensity: 0.65 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf2c229, roughness: 0.42, metalness: 0.08 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.36, metalness: 0.42, envMapIntensity: 0.9 });
    const walnutMat = new THREE.MeshStandardMaterial({ color: 0x673a1e, roughness: 0.56, metalness: 0.04, envMapIntensity: 0.6 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x422514, roughness: 0.72, metalness: 0.03 });
    const steelMat = new THREE.MeshStandardMaterial(Object.assign({ color: 0xbec8d2, roughness: 0.18, metalness: 0.92, envMapIntensity: 1.45 }, nOpt));
    const darkMetalMat = new THREE.MeshStandardMaterial(Object.assign({ color: 0x2c313a, roughness: 0.28, metalness: 0.88, envMapIntensity: 1.25 }, nOpt));
    const goldMat = new THREE.MeshStandardMaterial(Object.assign({ color: 0xe5b44c, roughness: 0.22, metalness: 0.92, envMapIntensity: 1.35 }, nOpt));
    const royalBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4798, roughness: 0.28, metalness: 0.65, envMapIntensity: 1.2 });

    function addShaft(mat, radius, height, yPos) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.9, radius, height, 16), mat);
      m.scale.set(0.78, 1, 1.18);
      m.position.y = yPos !== undefined ? yPos : height * 0.5;
      m.castShadow = true;
      root.add(m);
      return m;
    }

    if (weaponId === 'classic_axe') {
      addShaft(orangeMat, 0.023, 0.30, 0.15);
      for (let g = 0; g < 6; g++) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.020, 0.002, 6, 16), blackMat);
        rib.rotation.x = Math.PI / 2;
        rib.scale.set(0.84, 1.2, 1);
        rib.position.y = 0.05 + g * 0.044;
        root.add(rib);
      }
      addShaft(blackMat, 0.0205, 0.49, 0.54);
      const head = new THREE.Mesh(createTaperedWedgeBlade(0.158, 0.068, 0.132, 0.038, 0.003, 1.1), darkMetalMat);
      head.position.set(0, 0.755, 0.018);
      head.castShadow = true;
      root.add(head);
    } else if (weaponId === 'cleaver') {
      // Wide shiny kitchen cleaver
      addShaft(walnutMat, 0.020, 0.28, 0.36);
      const bolster = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.035, 14), goldMat);
      bolster.position.y = 0.51;
      root.add(bolster);

      const blade = new THREE.Mesh(createTaperedWedgeBlade(0.145, 0.31, 0.32, 0.014, 0.002, 0.9), steelMat);
      blade.position.set(0, 0.69, 0.01);
      blade.castShadow = true;
      root.add(blade);
    } else if (weaponId === 'hatchet') {
      // Compact walnut camp hatchet
      addShaft(walnutMat, 0.018, 0.66, 0.33);
      const head = new THREE.Mesh(createTaperedWedgeBlade(0.138, 0.056, 0.124, 0.032, 0.0025, 1.05), steelMat);
      head.position.set(0, 0.63, 0.014);
      head.castShadow = true;
      root.add(head);
    } else if (weaponId === 'machete' || weaponId === 'saw_blade') {
      addShaft(blackMat, 0.019, 0.28, 0.28);
      const blade = new THREE.Mesh(createTaperedWedgeBlade(0.095, 0.46, 0.49, 0.012, 0.002, 0.95), darkMetalMat);
      blade.position.set(0, 0.65, 0.006);
      blade.castShadow = true;
      root.add(blade);

      if (weaponId === 'saw_blade') {
        for (let t = 0; t < 11; t++) {
          const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.022, 4), steelMat);
          tooth.rotation.x = Math.PI / 2;
          tooth.position.set(0, 0.45 + t * 0.04, 0.018);
          root.add(tooth);
        }
      }
    } else if (weaponId === 'fire_axe') {
      addShaft(yellowMat, 0.020, 0.78, 0.39);
      const head = new THREE.Mesh(createTaperedWedgeBlade(0.168, 0.068, 0.146, 0.038, 0.0025, 1.1), redMat);
      head.position.set(0, 0.75, 0.016);
      head.castShadow = true;
      root.add(head);

      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.105, 8), steelMat);
      spike.rotation.x = Math.PI / 2;
      spike.position.set(0, 0.755, 0.068);
      root.add(spike);
    } else if (weaponId === 'mc_diamond_axe' || weaponId === 'mc_netherite_axe') {
      // Crisp 3D voxel-stepped Minecraft axe
      const handleMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.75 });
      const voxelMat =
        weaponId === 'mc_diamond_axe'
          ? new THREE.MeshStandardMaterial({
              color: 0x45e8e0,
              emissive: 0x106a6c,
              emissiveIntensity: 0.35,
              roughness: 0.22,
              metalness: 0.3,
              envMapIntensity: 1.3
            })
          : new THREE.MeshStandardMaterial({
              color: 0x3b313a,
              emissive: 0x261233,
              emissiveIntensity: 0.35,
              roughness: 0.28,
              metalness: 0.65,
              envMapIntensity: 1.2
            });

      const stick = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.78, 0.032), handleMat);
      stick.position.y = 0.39;
      stick.castShadow = true;
      root.add(stick);

      const cubes = [
        [0, 0.76, 0.0],
        [0, 0.76, -0.042],
        [0, 0.76, -0.084],
        [0, 0.718, -0.042],
        [0, 0.718, -0.084],
        [0, 0.718, -0.126],
        [0, 0.676, -0.084],
        [0, 0.676, -0.126],
        [0, 0.802, -0.042],
        [0, 0.802, -0.084]
      ];
      const cubeG = new THREE.BoxGeometry(0.042, 0.042, 0.042);
      for (let i = 0; i < cubes.length; i++) {
        const cb = new THREE.Mesh(cubeG, voxelMat);
        cb.position.set(cubes[i][0], cubes[i][1], cubes[i][2]);
        cb.castShadow = true;
        root.add(cb);
      }
      if (weaponId === 'mc_netherite_axe') {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.044, 0.044), goldMat);
        trim.position.set(0, 0.76, 0.0);
        root.add(trim);
      }
    } else if (weaponId === 'katana' || weaponId === 'guillotine_fan' || weaponId === 'energy_katana') {
      const isLong = weaponId === 'guillotine_fan';
      const isCyber = weaponId === 'energy_katana';
      const bladeLenY = isLong ? 0.82 : isCyber ? 0.56 : 0.54;
      const bladeDepth = isLong ? 0.095 : 0.058;

      addShaft(isCyber ? darkMetalMat : blackMat, 0.017, 0.26, 0.25);
      const tsuba = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.042, 0.010, 16),
        isCyber ? darkMetalMat : goldMat
      );
      tsuba.position.y = 0.385;
      root.add(tsuba);

      const bladeMat = isCyber
        ? new THREE.MeshStandardMaterial({
            color: 0x1b1e26,
            roughness: 0.24,
            metalness: 0.85,
            envMapIntensity: 1.2
          })
        : steelMat;

      const blade = new THREE.Mesh(
        createTaperedWedgeBlade(bladeDepth, bladeLenY, bladeLenY * 0.96, 0.009, 0.0018, 1.0),
        bladeMat
      );
      blade.position.set(0, 0.39 + bladeLenY * 0.5, 0.005);
      blade.castShadow = true;
      root.add(blade);

      if (isCyber) {
        const plasmaMat = new THREE.MeshStandardMaterial({
          color: 0xff4d88,
          emissive: 0xff2266,
          emissiveIntensity: 1.7,
          roughness: 0.15
        });
        const edge = new THREE.Mesh(new THREE.BoxGeometry(0.004, bladeLenY * 0.96, 0.010), plasmaMat);
        edge.position.set(0, 0.39 + bladeLenY * 0.5, -bladeDepth + 0.002);
        root.add(edge);
      }
    } else if (weaponId === 'chainsaw') {
      // Bright orange motorized housing + long silver saw bar
      addShaft(blackMat, 0.018, 0.22, 0.22);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.18, 0.14), orangeMat);
      body.position.set(0, 0.40, -0.01);
      body.castShadow = true;
      root.add(body);

      const handleBar = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.011, 8, 16, Math.PI), blackMat);
      handleBar.position.set(0, 0.44, 0.01);
      root.add(handleBar);

      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.42, 0.068), steelMat);
      bar.position.set(0, 0.68, -0.032);
      bar.castShadow = true;
      root.add(bar);

      const chain = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.43, 0.078), darkMetalMat);
      chain.position.set(0, 0.68, -0.032);
      chain.scale.set(0.75, 1, 1.04);
      root.add(chain);
    } else if (weaponId === 'great_cleaver') {
      addShaft(darkWoodMat, 0.020, 0.28, 0.26);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.005, 8, 16), goldMat);
      ring.position.set(0, 0.10, 0);
      root.add(ring);

      const blade = new THREE.Mesh(createTaperedWedgeBlade(0.145, 0.48, 0.56, 0.016, 0.002, 0.9), steelMat);
      blade.position.set(0, 0.66, 0.01);
      blade.castShadow = true;
      root.add(blade);

      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.48, 0.022), goldMat);
      spine.position.set(0, 0.64, 0.01);
      root.add(spine);
    } else if (weaponId === 'buster_sword' || weaponId === 'excalibur') {
      const isHoly = weaponId === 'excalibur';
      addShaft(isHoly ? royalBlueMat : darkMetalMat, 0.018, 0.26, 0.24);
      const guard = new THREE.Mesh(
        new THREE.BoxGeometry(0.044, 0.026, isHoly ? 0.18 : 0.15),
        isHoly ? goldMat : darkMetalMat
      );
      guard.position.set(0, 0.38, -0.02);
      root.add(guard);

      const blade = new THREE.Mesh(
        createTaperedWedgeBlade(isHoly ? 0.088 : 0.125, 0.56, isHoly ? 0.54 : 0.58, 0.016, 0.0022, 1.0),
        isHoly
          ? new THREE.MeshStandardMaterial({
              color: 0xeaf4ff,
              emissive: 0xffd266,
              emissiveIntensity: 0.45,
              roughness: 0.14,
              metalness: 0.88,
              envMapIntensity: 1.5
            })
          : steelMat
      );
      blade.position.set(0, 0.68, 0.008);
      blade.castShadow = true;
      root.add(blade);

      if (!isHoly) {
        const mMat = new THREE.MeshStandardMaterial({
          color: 0x52ffa8,
          emissive: 0x16c770,
          emissiveIntensity: 1.2,
          roughness: 0.2
        });
        const orb1 = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), mMat);
        orb1.position.set(0, 0.46, -0.02);
        const orb2 = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), mMat);
        orb2.position.set(0, 0.52, -0.02);
        root.add(orb1, orb2);
      }
    } else if (weaponId === 'lightsaber') {
      // Sleek chrome & black ribbed hilt + blazing plasma beam
      addShaft(steelMat, 0.020, 0.24, 0.24);
      for (let r = 0; r < 4; r++) {
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.018, 12), blackMat);
        grip.position.y = 0.16 + r * 0.032;
        root.add(grip);
      }
      const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.020, 0.04, 16), goldMat);
      emitter.position.y = 0.37;
      root.add(emitter);

      const coreMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x38f2ff,
        emissiveIntensity: 2.2,
        roughness: 0.1
      });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.58, 14), coreMat);
      beam.position.y = 0.67;
      root.add(beam);

      const auraMat = new THREE.MeshBasicMaterial({
        color: 0x26d8ff,
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const aura = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.030, 0.60, 14), auraMat);
      aura.position.y = 0.67;
      root.add(aura);
    } else if (weaponId === 'leviathan') {
      addShaft(walnutMat, 0.020, 0.80, 0.40);
      const head = new THREE.Mesh(createTaperedWedgeBlade(0.185, 0.070, 0.190, 0.040, 0.0025, 1.1), steelMat);
      head.position.set(0, 0.755, 0.018);
      head.castShadow = true;
      root.add(head);

      const frostMat = new THREE.MeshStandardMaterial({
        color: 0xaaf4ff,
        emissive: 0x38d8ff,
        emissiveIntensity: 1.5,
        roughness: 0.2
      });
      const rune = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.08), goldMat);
      rune.position.set(0, 0.755, -0.045);
      const frostRim = new THREE.Mesh(createTaperedWedgeBlade(0.022, 0.182, 0.188, 0.005, 0.0018, 1.0), frostMat);
      frostRim.position.set(0, 0.745, -0.160);
      root.add(rune, frostRim);
    } else if (weaponId === 'ruler') {
      // Sleek stainless steel 30cm teacher's ruler with etched tick marks
      const rulerBody = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.72, 0.056), steelMat);
      rulerBody.position.set(0, 0.42, 0);
      rulerBody.castShadow = true;
      root.add(rulerBody);
      for (let t = 0; t < 14; t++) {
        const tick = new THREE.Mesh(
          new THREE.BoxGeometry(0.0065, 0.003, t % 2 === 0 ? 0.020 : 0.012),
          blackMat
        );
        tick.position.set(0, 0.10 + t * 0.048, -0.018);
        root.add(tick);
      }
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.008, 12), blackMat);
      hole.rotation.z = Math.PI / 2;
      hole.position.set(0, 0.72, 0);
      root.add(hole);
    } else if (weaponId === 'slipper') {
      // Iconic red rubber flip-flop slipper!
      const soleMat = new THREE.MeshStandardMaterial({ color: 0xd63636, roughness: 0.72, metalness: 0.02 });
      const strapMat = new THREE.MeshStandardMaterial({ color: 0xf4ebe1, roughness: 0.65 });
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.42, 0.16), soleMat);
      sole.position.set(0, 0.42, 0);
      sole.castShadow = true;
      root.add(sole);
      const toeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.032, 16), soleMat);
      toeCap.rotation.z = Math.PI / 2;
      toeCap.position.set(0, 0.63, 0);
      root.add(toeCap);
      const heelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.032, 16), soleMat);
      heelCap.rotation.z = Math.PI / 2;
      heelCap.position.set(0, 0.21, 0);
      root.add(heelCap);
      // Y-shaped flip-flop straps
      const strapL = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.16, 8), strapMat);
      strapL.position.set(0.030, 0.50, -0.036);
      strapL.rotation.x = -0.35;
      strapL.rotation.z = -0.22;
      const strapR = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.16, 8), strapMat);
      strapR.position.set(0.030, 0.50, 0.036);
      strapR.rotation.x = 0.35;
      strapR.rotation.z = -0.22;
      root.add(strapL, strapR);
    } else if (weaponId === 'salt_fish') {
      // Silvery-blue stiff dried salted fish sword with big googly eye & tail fin!
      const fishBackMat = new THREE.MeshStandardMaterial({ color: 0x5c758c, roughness: 0.42, metalness: 0.35 });
      const fishBellyMat = new THREE.MeshStandardMaterial({ color: 0xd4dde4, roughness: 0.38, metalness: 0.25 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), fishBackMat);
      body.scale.set(0.55, 4.4, 1.35);
      body.position.set(0, 0.48, 0);
      body.castShadow = true;
      root.add(body);
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 10), fishBellyMat);
      belly.scale.set(0.50, 3.8, 1.05);
      belly.position.set(0, 0.48, -0.025);
      root.add(belly);
      // Tail grip fin
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.14, 4), fishBackMat);
      tail.scale.set(0.25, 1, 1.2);
      tail.position.set(0, 0.13, 0);
      root.add(tail);
      // Eyes on both sides
      const eyeW = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
      const eyeB = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2 });
      [-0.036, 0.036].forEach(function (ex) {
        const w = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), eyeW);
        w.position.set(ex, 0.72, 0.022);
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), eyeB);
        p.position.set(ex * 1.18, 0.72, 0.024);
        root.add(w, p);
      });
    } else if (weaponId === 'baguette') {
      // Golden crusty 3-day-hardened French baguette with diagonal slash scores
      const crustMat = new THREE.MeshStandardMaterial({ color: 0xc98a3c, roughness: 0.86, metalness: 0.0 });
      const scoreMat = new THREE.MeshStandardMaterial({ color: 0xebd09a, roughness: 0.90 });
      const loaf = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.050, 0.78, 16), crustMat);
      loaf.scale.set(0.86, 1, 1.12);
      loaf.position.y = 0.44;
      loaf.castShadow = true;
      root.add(loaf);
      const topCap = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 8), crustMat);
      topCap.scale.set(0.86, 0.8, 1.12);
      topCap.position.y = 0.83;
      const botCap = new THREE.Mesh(new THREE.SphereGeometry(0.050, 12, 8), crustMat);
      botCap.scale.set(0.86, 0.8, 1.12);
      botCap.position.y = 0.05;
      root.add(topCap, botCap);
      for (let s = 0; s < 5; s++) {
        const slash = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.016, 0.08), scoreMat);
        slash.position.set(0, 0.20 + s * 0.13, -0.026);
        slash.rotation.x = 0.42;
        root.add(slash);
      }
    } else if (weaponId === 'pan') {
      // Heavy black cast-iron PUBG frying pan!
      addShaft(blackMat, 0.016, 0.34, 0.18);
      const panRim = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.165, 0.046, 24), darkMetalMat);
      panRim.rotation.z = Math.PI / 2;
      panRim.position.set(0, 0.54, 0);
      panRim.castShadow = true;
      root.add(panRim);
      const panInner = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.155, 0.034, 22), blackMat);
      panInner.rotation.z = Math.PI / 2;
      panInner.position.set(0.010, 0.54, 0);
      root.add(panInner);
    } else if (weaponId === 'crowbar') {
      // Gordon Freeman's iconic red steel pry-crowbar
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.66, 10), redMat);
      bar.position.y = 0.38;
      bar.castShadow = true;
      root.add(bar);
      const hookA = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.11, 0.032), steelMat);
      hookA.position.set(0, 0.74, -0.022);
      hookA.rotation.x = 0.55;
      const hookB = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.09, 0.028), steelMat);
      hookB.position.set(0, 0.78, -0.076);
      hookB.rotation.x = 1.48;
      const claw = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.07, 0.032), steelMat);
      claw.position.set(0, 0.04, 0.014);
      claw.rotation.x = -0.35;
      root.add(hookA, hookB, claw);
    } else if (weaponId === 'mc_diamond_pickaxe' || weaponId === 'diamond_hoe') {
      const isPick = weaponId === 'mc_diamond_pickaxe';
      const handleMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.75 });
      const diamMat = new THREE.MeshStandardMaterial({
        color: 0x4aece4,
        emissive: isPick ? 0x6824cc : 0x106a6c,
        emissiveIntensity: isPick ? 0.52 : 0.32,
        roughness: 0.20,
        metalness: 0.35,
        envMapIntensity: 1.35
      });
      const stick = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.78, 0.032), handleMat);
      stick.position.y = 0.39;
      stick.castShadow = true;
      root.add(stick);
      const cubes = isPick
        ? [
            [0, 0.78, 0.0],
            [0, 0.78, -0.044],
            [0, 0.78, -0.088],
            [0, 0.74, -0.130],
            [0, 0.696, -0.172],
            [0, 0.78, 0.044],
            [0, 0.78, 0.088],
            [0, 0.74, 0.130],
            [0, 0.696, 0.172]
          ]
        : [
            [0, 0.78, 0.0],
            [0, 0.78, -0.044],
            [0, 0.78, -0.088],
            [0, 0.736, -0.130],
            [0, 0.736, -0.088]
          ];
      const cubeG = new THREE.BoxGeometry(0.042, 0.042, 0.042);
      for (let i = 0; i < cubes.length; i++) {
        const cb = new THREE.Mesh(cubeG, diamMat);
        cb.position.set(cubes[i][0], cubes[i][1], cubes[i][2]);
        cb.castShadow = true;
        root.add(cb);
      }
    } else if (weaponId === 'keyboard') {
      // RGB Mechanical Keyboard with colored Esc/Enter/Space keycaps!
      const kbBody = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.64, 0.22), darkMetalMat);
      kbBody.position.set(0, 0.44, 0);
      kbBody.castShadow = true;
      root.add(kbBody);
      const rgbMat = new THREE.MeshStandardMaterial({ color: 0x54e8ff, emissive: 0x38b6ff, emissiveIntensity: 1.4 });
      const rgbStrip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.645, 0.012), rgbMat);
      rgbStrip.position.set(0, 0.44, -0.106);
      root.add(rgbStrip);
      const whiteKeyMat = new THREE.MeshStandardMaterial({ color: 0xedeae2, roughness: 0.42 });
      const keyGeo = new THREE.BoxGeometry(0.016, 0.036, 0.032);
      for (let r = 0; r < 12; r++) {
        for (let c = 0; c < 4; c++) {
          const mat = r === 11 && c === 3 ? redMat : r === 0 && c === 0 ? royalBlueMat : whiteKeyMat;
          const k = new THREE.Mesh(keyGeo, mat);
          k.position.set(0.022, 0.17 + r * 0.047, -0.068 + c * 0.044);
          root.add(k);
        }
      }
    } else if (weaponId === 'guitar') {
      // Flaming red electric rock guitar
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.56, 0.048), walnutMat);
      neck.position.set(0, 0.28, 0);
      neck.castShadow = true;
      root.add(neck);
      const headStock = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.14, 0.066), blackMat);
      headStock.position.set(0, 0.04, 0.01);
      root.add(headStock);
      const bodyUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.042, 18), redMat);
      bodyUpper.rotation.z = Math.PI / 2;
      bodyUpper.position.set(0, 0.66, 0);
      bodyUpper.castShadow = true;
      const bodyLower = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.042, 18), redMat);
      bodyLower.rotation.z = Math.PI / 2;
      bodyLower.position.set(0, 0.56, 0.01);
      const pickguard = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.16, 0.12), new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.35 }));
      pickguard.position.set(0, 0.60, -0.02);
      root.add(bodyUpper, bodyLower, pickguard);
    } else if (weaponId === 'master_sword') {
      // Hyrule Master Sword (blue-purple winged crossguard + glowing silver-blue blade)
      const hyruleMat = new THREE.MeshStandardMaterial({ color: 0x3b48a8, roughness: 0.28, metalness: 0.72, envMapIntensity: 1.3 });
      addShaft(hyruleMat, 0.018, 0.25, 0.24);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.042, 0.13), hyruleMat);
      wingL.position.set(0, 0.39, -0.055);
      wingL.rotation.x = -0.32;
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.042, 0.13), hyruleMat);
      wingR.position.set(0, 0.39, 0.055);
      wingR.rotation.x = 0.32;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), goldMat);
      gem.position.set(0, 0.38, 0);
      const blade = new THREE.Mesh(
        createTaperedWedgeBlade(0.072, 0.56, 0.54, 0.014, 0.002, 1.0),
        new THREE.MeshStandardMaterial({ color: 0xdceeff, emissive: 0x3a9cff, emissiveIntensity: 0.32, roughness: 0.15, metalness: 0.90, envMapIntensity: 1.5 })
      );
      blade.position.set(0, 0.68, 0.008);
      blade.castShadow = true;
      root.add(wingL, wingR, gem, blade);
    } else if (weaponId === 'guandao') {
      // Guan Yu's Green Dragon Crescent Blade
      const jadePoleMat = new THREE.MeshStandardMaterial({ color: 0x1e4d3a, roughness: 0.42, metalness: 0.25 });
      addShaft(jadePoleMat, 0.019, 0.62, 0.30);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.08, 12), goldMat);
      collar.position.y = 0.60;
      const blade = new THREE.Mesh(createTaperedWedgeBlade(0.155, 0.32, 0.44, 0.018, 0.002, 1.05), steelMat);
      blade.position.set(0, 0.78, 0.012);
      blade.castShadow = true;
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.12, 8), redMat);
      tassel.position.set(0, 0.52, 0.038);
      root.add(collar, blade, tassel);
    } else if (weaponId === 'frostmourne') {
      // Lich King's Frostmourne runeblade
      addShaft(darkMetalMat, 0.019, 0.28, 0.25);
      const skull = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), steelMat);
      skull.position.set(0, 0.40, 0);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.032, 0.22), darkMetalMat);
      guard.position.set(0, 0.39, 0);
      const frostBladeMat = new THREE.MeshStandardMaterial({
        color: 0xc2e6ff,
        emissive: 0x249eff,
        emissiveIntensity: 0.55,
        roughness: 0.16,
        metalness: 0.88,
        envMapIntensity: 1.5
      });
      const blade = new THREE.Mesh(createTaperedWedgeBlade(0.098, 0.58, 0.54, 0.016, 0.002, 1.0), frostBladeMat);
      blade.position.set(0, 0.70, 0.008);
      blade.castShadow = true;
      root.add(skull, guard, blade);
    } else if (weaponId === 'jin_gu_bang') {
      // Sun Wukong's Ruyi Jingu Bang (Crimson shaft + glowing ornate golden ends)
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.96, 16), redMat);
      staff.position.y = 0.46;
      staff.castShadow = true;
      root.add(staff);
      [0.06, 0.86].forEach(function (gy) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.14, 16), goldMat);
        cap.position.y = gy;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.006, 8, 16), goldMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = gy + (gy > 0.5 ? -0.07 : 0.07);
        root.add(cap, ring);
      });
    } else if (weaponId === 'yamato') {
      // Vergil's Yamato (blue-white diamond wrap hilt + razor-sharp silver-cyan blade)
      addShaft(royalBlueMat, 0.016, 0.27, 0.25);
      const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.010, 16), goldMat);
      tsuba.position.y = 0.39;
      const blade = new THREE.Mesh(
        createTaperedWedgeBlade(0.054, 0.62, 0.60, 0.008, 0.0015, 1.0),
        new THREE.MeshStandardMaterial({ color: 0xe8f6ff, emissive: 0x3ec8ff, emissiveIntensity: 0.42, roughness: 0.10, metalness: 0.95, envMapIntensity: 1.6 })
      );
      blade.position.set(0, 0.70, 0.004);
      blade.castShadow = true;
      root.add(tsuba, blade);
    } else if (weaponId === 'nokia_hammer') {
      // Ultimate meme war hammer: a real Nokia 3310 bolted atop a steel pipe!
      addShaft(darkMetalMat, 0.020, 0.76, 0.38);
      const nokiaMat = new THREE.MeshStandardMaterial({ color: 0x26354d, roughness: 0.38, metalness: 0.35 });
      const lcdMat = new THREE.MeshStandardMaterial({ color: 0x8ea67a, emissive: 0x2a3b1e, emissiveIntensity: 0.35, roughness: 0.3 });
      const phone = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.11, 0.21), nokiaMat);
      phone.position.set(0, 0.77, -0.02);
      phone.castShadow = true;
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.090, 0.062, 0.075), lcdMat);
      screen.position.set(0, 0.78, -0.068);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.116, 0.036), steelMat);
      strap.position.set(0, 0.77, 0.0);
      root.add(phone, screen, strap);
    } else {
      // Stormbreaker (Groot wood handle + Uru axe/hammer + cyan lightning rim)
      const grootShaft = addShaft(darkWoodMat, 0.022, 0.84, 0.42);
      grootShaft.rotation.z = 0.02;

      const head = new THREE.Mesh(createTaperedWedgeBlade(0.205, 0.078, 0.214, 0.046, 0.0026, 1.15), darkMetalMat);
      head.position.set(0, 0.76, 0.020);
      head.castShadow = true;
      root.add(head);

      const hammerPoll = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.078, 0.065), darkMetalMat);
      hammerPoll.position.set(0, 0.76, 0.052);
      hammerPoll.castShadow = true;
      root.add(hammerPoll);

      const stormMat = new THREE.MeshStandardMaterial({
        color: 0x8ef5ff,
        emissive: 0x22c8ff,
        emissiveIntensity: 1.6,
        roughness: 0.2
      });
      const plasmaRim = new THREE.Mesh(createTaperedWedgeBlade(0.024, 0.205, 0.212, 0.005, 0.0018, 1.0), stormMat);
      plasmaRim.position.set(0, 0.755, -0.180);
      root.add(plasmaRim);
    }

    return root;
  }

  const CHOP_WEAPON_SCALE = 1.38;
  const INSPECT_WEAPON_SCALE = 0.72;

  function AxeController(parentScene, metalNormal) {
    this.scene = parentScene;
    this.metalNormal = metalNormal || null;
    this.weaponId = 'classic_axe';
    this.models = {};
    this.activeGroup = new THREE.Group();
    this.activeGroup.visible = false;
    this.inspectPivot = new THREE.Group();
    this.activeGroup.add(this.inspectPivot);
    this.scene.add(this.activeGroup);

    this.swinging = false;
    this.elapsed = 0;
    this.duration = 0.32;
    this.impactFired = false;
    this.onImpact = null;
    this.targetPos = new THREE.Vector3();
    this.yaw = 0;

    // Close-up 360° right-click weapon inspection state
    this.inspecting = false;
    this.inspectClosing = false;
    this.inspectBlend = 0;
    this.inspectElapsed = 0;
    this.inspectYaw = 0.58;
    this.inspectPitch = 0.14;
    this.inspectVelYaw = 0;
    this.inspectVelPitch = 0;
    this.inspectDist = 1.52;
    this.inspectDragging = false;
    this._camFwd = new THREE.Vector3();
    this._camRight = new THREE.Vector3();
    this._camUp = new THREE.Vector3();
    this._tmpBox = new THREE.Box3();
    this._tmpCenter = new THREE.Vector3();

    this.setWeapon('classic_axe');
  }

  AxeController.prototype._centerModelForInspect = function (model) {
    if (!model) return;
    if (!model.userData.localCenter) {
      const prevParent = model.parent;
      if (prevParent) prevParent.remove(model);
      model.position.set(0, 0, 0);
      model.rotation.set(0, 0, 0);
      model.scale.set(1, 1, 1);
      model.updateMatrixWorld(true);
      this._tmpBox.setFromObject(model);
      const center = new THREE.Vector3(0, 0.44, 0);
      if (!this._tmpBox.isEmpty()) {
        this._tmpBox.getCenter(center);
      }
      model.userData.localCenter = center;
      if (prevParent) prevParent.add(model);
    }
    const c = model.userData.localCenter;
    model.position.set(-c.x, -c.y, -c.z);
    model.rotation.set(0, 0, 0);
  };

  AxeController.prototype.setWeapon = function (weaponId) {
    this.weaponId = WEAPON_MAP[weaponId] ? weaponId : 'classic_axe';
    while (this.inspectPivot.children.length > 0) {
      this.inspectPivot.remove(this.inspectPivot.children[0]);
    }
    if (!this.models[this.weaponId]) {
      this.models[this.weaponId] = createWeaponMesh(this.weaponId, this.metalNormal);
    }
    const model = this.models[this.weaponId];
    if (this.inspecting) {
      this._centerModelForInspect(model);
    } else {
      model.position.set(0, 0, 0);
      model.rotation.set(0, 0, 0);
    }
    this.inspectPivot.add(model);
    this.inspectPivot.scale.setScalar(this.inspecting ? INSPECT_WEAPON_SCALE : CHOP_WEAPON_SCALE);
  };

  AxeController.prototype.isInspecting = function () {
    return this.inspecting && !this.inspectClosing;
  };

  AxeController.prototype.enterInspect = function () {
    this.swinging = false;
    this.inspecting = true;
    this.inspectClosing = false;
    this.inspectElapsed = 0;
    this.inspectYaw = 0.72;
    this.inspectPitch = 0.12;
    this.inspectVelYaw = 0;
    this.inspectVelPitch = 0;
    this.inspectDist = 1.52;
    this.inspectDragging = false;

    const model = this.models[this.weaponId];
    this._centerModelForInspect(model);
    this.inspectPivot.scale.setScalar(INSPECT_WEAPON_SCALE);
    this.activeGroup.visible = true;
  };

  AxeController.prototype.exitInspect = function (immediate) {
    if (!this.inspecting) return;
    if (immediate) {
      this.inspecting = false;
      this.inspectClosing = false;
      this.inspectBlend = 0;
      this.inspectPivot.position.set(0, 0, 0);
      this.inspectPivot.rotation.set(0, 0, 0);
      this.inspectPivot.scale.setScalar(CHOP_WEAPON_SCALE);
      const model = this.models[this.weaponId];
      if (model) {
        model.position.set(0, 0, 0);
        model.rotation.set(0, 0, 0);
      }
      if (!this.swinging) this.activeGroup.visible = false;
      return;
    }
    this.inspectClosing = true;
    this.inspectDragging = false;
  };

  AxeController.prototype.rotateInspect = function (dx, dy) {
    if (!this.inspecting || this.inspectClosing) return;
    this.inspectDragging = true;
    const dyaw = dx * 0.0115;
    const dpitch = dy * 0.0095;
    this.inspectYaw += dyaw;
    this.inspectPitch = Math.max(-1.32, Math.min(1.32, this.inspectPitch + dpitch));
    this.inspectVelYaw = dyaw * 20;
    this.inspectVelPitch = dpitch * 16;
  };

  AxeController.prototype.endInspectDrag = function () {
    this.inspectDragging = false;
  };

  AxeController.prototype.zoomInspect = function (deltaY) {
    if (!this.inspecting || this.inspectClosing) return;
    this.inspectDist = Math.max(1.02, Math.min(2.15, this.inspectDist + deltaY * 0.00075));
  };

  AxeController.prototype.triggerSwing = function (targetWorldPos, cameraYaw, speedMult, onImpact) {
    if (this.inspecting) {
      this.exitInspect(true);
    }
    this.swinging = true;
    this.elapsed = 0;
    this.duration = 0.33 / (speedMult || 1);
    this.impactFired = false;
    this.onImpact = onImpact;
    this.targetPos.copy(targetWorldPos);
    this.yaw = cameraYaw;
    this.inspectPivot.position.set(0, 0, 0);
    this.inspectPivot.rotation.set(0, 0, 0);
    this.inspectPivot.scale.setScalar(CHOP_WEAPON_SCALE);
    const model = this.models[this.weaponId];
    if (model) {
      model.position.set(0, 0, 0);
      model.rotation.set(0, 0, 0);
    }
    this.activeGroup.visible = true;
    this._applyPose(0);
  };

  AxeController.prototype._applyPose = function (t) {
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);

    // Calibrated for 1.38x heroic weapon scale so blade head lands dead-center on targetPos
    const distBehind = 0.96;
    const baseX = this.targetPos.x + sinY * distBehind;
    const baseZ = this.targetPos.z + cosY * distBehind;

    let swingAngle = 0;
    let liftY = 0;
    let forwardPush = 0;

    if (t < 0.20) {
      const k = t / 0.20;
      const ease = 1 - Math.pow(1 - k, 2);
      liftY = -0.38 * (1 - ease) + 0.20 * ease;
      swingAngle = -0.35 + 0.56 * ease;
      forwardPush = -0.10 * (1 - ease);
    } else if (t < 0.44) {
      const k = (t - 0.20) / 0.24;
      const ease = k * k * k;
      liftY = 0.20 * (1 - ease) - 0.05 * ease;
      swingAngle = 0.21 + 1.17 * ease;
      forwardPush = 0.08 * ease;
    } else if (t < 0.54) {
      const k = (t - 0.44) / 0.10;
      liftY = -0.05 - Math.sin(k * Math.PI) * 0.024;
      swingAngle = 1.38 + Math.sin(k * Math.PI) * 0.04;
      forwardPush = 0.08;
    } else {
      const k = (t - 0.54) / 0.46;
      const ease = k * k;
      liftY = -0.05 - 0.72 * ease;
      swingAngle = 1.38 - 0.85 * ease;
      forwardPush = 0.08 - 0.34 * ease;
    }

    this.activeGroup.position.set(
      baseX - sinY * forwardPush,
      this.targetPos.y - 0.22 + liftY,
      baseZ - cosY * forwardPush
    );
    this.activeGroup.rotation.set(0, this.yaw, 0);
    if (this.models[this.weaponId]) {
      this.models[this.weaponId].rotation.x = -swingAngle;
    }
  };

  AxeController.prototype.updateInspect = function (dt, camera) {
    if (!this.inspecting) {
      return { active: false, blend: 0, focusDist: null };
    }

    this.inspectElapsed += dt;
    if (this.inspectClosing) {
      this.inspectBlend = Math.max(0, this.inspectBlend - dt * 4.5);
      if (this.inspectBlend <= 0.001) {
        this.exitInspect(true);
        return { active: false, blend: 0, focusDist: null };
      }
    } else {
      this.inspectBlend = Math.min(1, this.inspectBlend + dt * 3.1);
    }

    // Smooth inertia + gentle slow showcase turn when user isn't actively dragging
    if (!this.inspectDragging) {
      this.inspectYaw += this.inspectVelYaw * dt;
      this.inspectPitch = Math.max(-1.32, Math.min(1.32, this.inspectPitch + this.inspectVelPitch * dt));
      const damp = Math.pow(0.018, dt);
      this.inspectVelYaw *= damp;
      this.inspectVelPitch *= damp;
      if (this.inspectElapsed > 1.05 && Math.abs(this.inspectVelYaw) < 0.15) {
        this.inspectYaw += dt * 0.26;
      }
    }

    const ease = 1 - Math.pow(1 - this.inspectBlend, 3);

    // CS:GO-style opening wrist-twirl flourish during the first 0.92 seconds
    let flourishSpin = 0;
    let flourishRoll = 0;
    if (!this.inspectClosing && this.inspectElapsed < 0.92) {
      const ft = this.inspectElapsed / 0.92;
      const fEase = 1 - Math.pow(1 - ft, 3);
      flourishSpin = (1 - fEase) * -Math.PI * 1.65;
      flourishRoll = Math.sin(ft * Math.PI) * 0.28;
    }

    camera.getWorldDirection(this._camFwd);
    this._camRight.set(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
    this._camUp.set(0, 1, 0).applyQuaternion(camera.quaternion).normalize();

    const slideX = (1 - ease) * 0.52;
    const slideY = (1 - ease) * -0.52 + 0.075 + Math.sin(this.inspectElapsed * 1.9) * 0.014 * ease;

    this.activeGroup.position
      .copy(camera.position)
      .addScaledVector(this._camFwd, this.inspectDist)
      .addScaledVector(this._camRight, slideX)
      .addScaledVector(this._camUp, slideY);
    this.activeGroup.quaternion.copy(camera.quaternion);

    // Rotate cleanly around weapon's true bounding-box center at a heroic diagonal showcase tilt
    this.inspectPivot.rotation.order = 'YXZ';
    this.inspectPivot.rotation.set(
      this.inspectPitch,
      this.inspectYaw + flourishSpin,
      -0.62 + flourishRoll + Math.sin(this.inspectElapsed * 1.25) * 0.03
    );
    this.inspectPivot.scale.setScalar(INSPECT_WEAPON_SCALE * (0.76 + 0.24 * ease));

    return { active: true, blend: ease, focusDist: this.inspectDist };
  };

  AxeController.prototype.update = function (dt) {
    if (this.inspecting || !this.swinging) return;

    this.elapsed += dt;
    const t = Math.min(1, this.elapsed / this.duration);
    this._applyPose(t);

    if (!this.impactFired && t >= 0.44) {
      this.impactFired = true;
      if (this.onImpact) this.onImpact();
    }

    if (t >= 1) {
      this.swinging = false;
      this.activeGroup.visible = false;
    }
  };

  AxeController.prototype.canQueueNow = function () {
    if (this.inspecting) return false;
    return !this.swinging || this.elapsed / this.duration >= 0.55;
  };

  window.FirewoodAxes = {
    RARITIES,
    WEAPONS,
    SINGLE_BLIND_BOX,
    MASTERY_UPGRADES,
    getWeaponById,
    getMasteryStageUnlockReq,
    rollEqualBlindBox,
    AxeController
  };
})();

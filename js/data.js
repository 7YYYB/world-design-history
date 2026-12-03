/* ==========================================================================
   CHRONICA — World Design History Curated Archive Dataset
   Comprehensive structured data powering the Atlas Studio, Bento Labs,
   Seven Epochs Gallery, Typography Atelier, and Command Palette.
   ========================================================================== */

window.CHRONICA_DATA = (function () {
  "use strict";

  /* ------------------------------------------------------------------------
     1. Interactive Design Lineage Studio — Graph Presets & Nodes
     ------------------------------------------------------------------------ */
  const LINEAGE_VIEWS = {
    modernism: {
      id: "modernism",
      title: "现代主义主脉",
      enTitle: "Modernist Lineage",
      breadcrumb: "Chronica / 世界设计史 / 现代主义核心演进",
      subtitle: "从 1851 年工艺反叛到 2026 年空间智能，追踪视觉秩序与工业文明的 8 次范式跃迁",
      defaultNode: "bauhaus",
      nodes: [
        {
          id: "arts-crafts",
          eraId: "arts-crafts",
          type: "origin",
          badge: "ORIGIN · 1861",
          title: "工艺美术运动",
          enTitle: "Arts & Crafts",
          year: "1861 — 1900",
          location: "London, United Kingdom",
          category: "手工艺复兴",
          status: "奠基思潮",
          statusColor: "#cfa06b",
          summary: "威廉·莫里斯反对工业化初期的粗制滥造，提出“忠实于材料”与诚实结构，点燃了现代设计伦理的第一束火种。",
          manifesto: "“不要在你的家中放置任何你认为既不实用又不美的东西。”",
          manifestoAuthor: "William Morris, 1880",
          pioneers: ["William Morris", "John Ruskin", "Philip Webb"],
          artifact: {
            name: "红屋 · Red House",
            year: "1859",
            note: "摒弃维多利亚繁复矫饰，回归砖木本真结构"
          },
          metrics: { rationality: 48, restraint: 54, democracy: 86, innovation: 72 },
          tags: ["诚实材料", "手工艺伦理", "反维多利亚"],
          x: 70,
          y: 64
        },
        {
          id: "art-nouveau",
          eraId: "art-nouveau",
          type: "movement",
          badge: "MOVEMENT · 1890",
          title: "新艺术与分离派",
          enTitle: "Art Nouveau & Secession",
          year: "1890 — 1910",
          location: "Paris · Vienna · Glasgow",
          category: "有机装饰过渡",
          status: "美学转型",
          statusColor: "#c87d65",
          summary: "摆脱历史主义仿古枷锁，以植物藤蔓的“鞭绳曲线”与维也纳分离派的几何平面，搭建起通往现代抽象的桥梁。",
          manifesto: "“为时代赋予艺术，为艺术赋予自由。”",
          manifestoAuthor: "Vienna Secession Motto, 1897",
          pioneers: ["Alphonse Mucha", "Hector Guimard", "Charles Rennie Mackintosh"],
          artifact: {
            name: "巴黎地铁铸铁入口",
            year: "1900",
            note: "将铸铁工业制造与自然植物曲线无缝融合"
          },
          metrics: { rationality: 42, restraint: 36, democracy: 64, innovation: 84 },
          tags: ["鞭绳曲线", "整体艺术", "铸铁与玻璃"],
          x: 70,
          y: 230
        },
        {
          id: "de-stijl",
          eraId: "bauhaus",
          type: "catalyst",
          badge: "CATALYST · 1917",
          title: "风格派与构成主义",
          enTitle: "De Stijl & Constructivism",
          year: "1917 — 1931",
          location: "Leiden · Moscow",
          category: "纯粹几何抽象",
          status: "结构突破",
          statusColor: "#f5cba7",
          summary: "蒙德里安与里特维尔德将世界抽象至垂直线、水平线与红黄蓝三原色，奠定了非对称平衡与模块化网格基因。",
          manifesto: "“普遍的和谐存在于纯粹的直线与原色比例之中。”",
          manifestoAuthor: "Piet Mondrian, 1917",
          pioneers: ["Piet Mondrian", "Gerrit Rietveld", "El Lissitzky"],
          artifact: {
            name: "红蓝椅 · Red and Blue Chair",
            year: "1918",
            note: "三维空间中的蒙德里安画作，彻底解构传统家具"
          },
          metrics: { rationality: 92, restraint: 88, democracy: 70, innovation: 95 },
          tags: ["新造型主义", "非对称网格", "原色比例"],
          x: 342,
          y: 64
        },
        {
          id: "bauhaus",
          eraId: "bauhaus",
          type: "core",
          badge: "CORE PARADIGM · 1919",
          title: "包豪斯现代主义",
          enTitle: "Staatliches Bauhaus",
          year: "1919 — 1933",
          location: "Weimar · Dessau, Germany",
          category: "现代设计教育基石",
          status: "核心范式",
          statusColor: "#7ea895",
          summary: "格罗皮乌斯将艺术、手工艺与机器大生产统一，确立“形式追随功能”与“少即是多”，铸就了整个 20 世纪的设计语法。",
          manifesto: "“艺术与技术的新统一——一切造型活动的终极目标是建筑。”",
          manifestoAuthor: "Walter Gropius, 1919",
          pioneers: ["Walter Gropius", "Mies van der Rohe", "Marcel Breuer", "Wassily Kandinsky"],
          artifact: {
            name: "瓦西里钢管椅 B3",
            year: "1925",
            note: "受自行车无缝钢管启发，工业轻量美学的里程碑"
          },
          metrics: { rationality: 96, restraint: 94, democracy: 92, innovation: 98 },
          tags: ["形式追随功能", "无衬线排版", "工业标准件"],
          x: 342,
          y: 224
        },
        {
          id: "swiss-style",
          eraId: "swiss-style",
          type: "system",
          badge: "SYSTEM · 1950",
          title: "瑞士国际主义平面",
          enTitle: "International Typographic Style",
          year: "1950 — 1970",
          location: "Zurich · Basel, Switzerland",
          category: "数学网格与字体",
          status: "信息秩序",
          statusColor: "#7ea895",
          summary: "以严格的数学模数网格、非对称留白、客观摄影与 Helvetica 无衬线字体，建立了当代信息架构与数字排版秩序。",
          manifesto: "“网格系统是助力，而非枷锁；它赋予视觉传达以客观明晰的节奏。”",
          manifestoAuthor: "Josef Müller-Brockmann, 1961",
          pioneers: ["Josef Müller-Brockmann", "Max Miedinger", "Armin Hofmann"],
          artifact: {
            name: "Neue Haas Grotesk (Helvetica)",
            year: "1957",
            note: "极致中立清晰的字体，成为全球公共标识与现代 UI 基石"
          },
          metrics: { rationality: 99, restraint: 97, democracy: 90, innovation: 89 },
          tags: ["模数网格", "客观明晰", "Helvetica"],
          x: 616,
          y: 86
        },
        {
          id: "ulm-braun",
          eraId: "braun-ulm",
          type: "system",
          badge: "INDUSTRIAL · 1955",
          title: "乌尔姆与博朗功能主义",
          enTitle: "HfG Ulm & Braun Functionalism",
          year: "1953 — 1975",
          location: "Ulm · Kronberg, Germany",
          category: "工业系统与好设计十诫",
          status: "器物典范",
          statusColor: "#f5cba7",
          summary: "迪特·拉姆斯提出“少，但更好（Weniger, aber besser）”，将电子仪器转化为如建筑般宁静克制、直觉易懂的日常艺术。",
          manifesto: "“好的设计是尽可能少的设计——回归纯净，回归简洁。”",
          manifestoAuthor: "Dieter Rams, 1976",
          pioneers: ["Dieter Rams", "Hans Gugelot", "Otl Aicher"],
          artifact: {
            name: "Braun SK4 白雪公主之棺",
            year: "1956",
            note: "首创透明有机玻璃盖与金属木质极简机身，启发后世苹果设计"
          },
          metrics: { rationality: 97, restraint: 99, democracy: 94, innovation: 93 },
          tags: ["少但更好", "诚实交互", "系统设计"],
          x: 616,
          y: 256
        },
        {
          id: "postmodern",
          eraId: "postmodern",
          type: "rebellion",
          badge: "REBELLION · 1981",
          title: "后现代与孟菲斯反叛",
          enTitle: "Postmodernism & Memphis",
          year: "1978 — 1992",
          location: "Milan · New York · London",
          category: "叙事与感性解放",
          status: "情绪解构",
          statusColor: "#c87d65",
          summary: "文丘里反击“少即枯燥”，索特萨斯与孟菲斯学派用鲜明撞色、隐喻符号与戏谑形态打破教条，重新找回设计的叙事温度。",
          manifesto: "“少即枯燥（Less is a bore）——设计应当拥有隐喻、幽默与情感。”",
          manifestoAuthor: "Robert Venturi / Ettore Sottsass",
          pioneers: ["Ettore Sottsass", "Paula Scher", "April Greiman"],
          artifact: {
            name: "Carlton 书架",
            year: "1981",
            note: "如雕塑图腾般的非对称色块层架，彻底颠覆实用主义冷漠"
          },
          metrics: { rationality: 46, restraint: 24, democracy: 72, innovation: 94 },
          tags: ["少即枯燥", "符号隐喻", "解构排版"],
          x: 342,
          y: 410
        },
        {
          id: "spatial-ai",
          eraId: "digital-spatial",
          type: "future",
          badge: "SYNTHESIS · 1984—2026",
          title: "人机界面与空间智能",
          enTitle: "Digital, Motion & Spatial Systems",
          year: "1984 — 2026",
          location: "Cupertino · Global",
          category: "软件、光影与生成式体验",
          status: "当代演进",
          statusColor: "#7ea895",
          summary: "融汇瑞士网格、博朗克制与后现代情感表达——从 Macintosh 像素图标、物理弹簧动效到当代空间计算与 AI 自适应界面。",
          manifesto: "“设计不仅是外观与感觉，设计关乎它如何自然地运转与回应人。”",
          manifestoAuthor: "Human Interface Synthesis",
          pioneers: ["Susan Kare", "Jony Ive", "John Maeda"],
          artifact: {
            name: "GUI 与动态设计系统",
            year: "1984—2026",
            note: "屏幕成为新建筑，物理惯性与微光材质重塑人类感知"
          },
          metrics: { rationality: 91, restraint: 88, democracy: 98, innovation: 99 },
          tags: ["物理动效", "设计系统", "空间光影"],
          x: 616,
          y: 416
        }
      ],
      edges: [
        { from: "arts-crafts", to: "art-nouveau", label: "美学解放" },
        { from: "arts-crafts", to: "de-stijl", label: "诚实结构" },
        { from: "art-nouveau", to: "bauhaus", label: "整体艺术" },
        { from: "de-stijl", to: "bauhaus", label: "几何原色" },
        { from: "bauhaus", to: "swiss-style", label: "网格排版" },
        { from: "bauhaus", to: "ulm-braun", label: "功能教学" },
        { from: "swiss-style", to: "spatial-ai", label: "信息层级" },
        { from: "ulm-braun", to: "spatial-ai", label: "硬件与极简" },
        { from: "swiss-style", to: "postmodern", label: "反叛教条", dashed: true },
        { from: "postmodern", to: "spatial-ai", label: "情感与叙事" }
      ]
    },

    typography: {
      id: "typography",
      title: "平面与字体谱系",
      enTitle: "Typography Evolution",
      breadcrumb: "Chronica / 世界设计史 / 字体与版式千年演进",
      subtitle: "从罗马图拉真石碑铭文到数字可变字体，文字如何在石刻、铅活字与像素中雕琢文明呼吸",
      defaultNode: "swiss-grid-type",
      nodes: [
        {
          id: "roman-trajan",
          eraId: "arts-crafts",
          type: "origin",
          badge: "INSCRIPTION · 113 AD",
          title: "罗马图拉真铭文体",
          enTitle: "Capitalis Monumentalis",
          year: "113 AD",
          location: "Rome, Italy",
          category: "古典衬线源头",
          status: "古典比例",
          statusColor: "#cfa06b",
          summary: "雕刻于图拉真纪念柱基座的大写字母，毛笔起收笔与凿刻工艺造就了永不过时的经典衬线与黄金几何比例。",
          manifesto: "“字母的几何骨架源于方圆相济的古典建筑秩序。”",
          manifestoAuthor: "Roman Lapidary Tradition",
          pioneers: ["Apollodorus of Damascus", "Edward Catich"],
          artifact: { name: "图拉真柱铭文碑", year: "113 AD", note: "西方衬线体大写比例的最高美学基准" },
          metrics: { rationality: 90, restraint: 94, democracy: 50, innovation: 85 },
          tags: ["石刻衬线", "古典比例", "人文起笔"],
          x: 75,
          y: 120
        },
        {
          id: "garamond-old",
          eraId: "arts-crafts",
          type: "movement",
          badge: "RENAISSANCE · 1540",
          title: "人文主义旧体铅字",
          enTitle: "Garamond & Venetian Old Style",
          year: "1470 — 1560",
          location: "Venice · Paris",
          category: "印刷可读性革命",
          status: "书籍黄金时代",
          statusColor: "#f5cba7",
          summary: "阿尔杜斯·马努提乌斯与克劳德·加拉蒙德创造出温润优雅的斜轴衬线铅字与斜体，使思想得以轻盈地随便携书籍流传。",
          manifesto: "“最伟大的字体如同水晶高脚杯，让读者专注美酒而非杯壁。”",
          manifestoAuthor: "Renaissance Print Tradition",
          pioneers: ["Claude Garamond", "Aldus Manutius", "Nicolas Jenson"],
          artifact: { name: "Garamond 活字冲模", year: "1540", note: "优雅倾斜重音轴，至今仍是典籍排版的灵魂" },
          metrics: { rationality: 82, restraint: 88, democracy: 90, innovation: 92 },
          tags: ["铅活字", "水晶高脚杯", "人文温暖"],
          x: 75,
          y: 310
        },
        {
          id: "bodoni-didot",
          eraId: "art-nouveau",
          type: "catalyst",
          badge: "NEOCLASSICAL · 1798",
          title: "现代高对比衬线体",
          enTitle: "Didot & Bodoni Modern",
          year: "1784 — 1818",
          location: "Parma · Paris",
          category: "启蒙理性与极致对比",
          status: "时尚与编辑感",
          statusColor: "#c87d65",
          summary: "得益于更光滑的造纸与铸字精度，博多尼与迪多将笔画粗细对比推向极致，垂直重音轴与发丝细衬线缔造出震撼的建筑感。",
          manifesto: "“美在于规整、明晰、优雅与恰到好处的克制。”",
          manifestoAuthor: "Giambattista Bodoni, 1818",
          pioneers: ["Giambattista Bodoni", "Firmin Didot"],
          artifact: { name: "Manuale Tipografico", year: "1818", note: "直接启发当代高奢杂志与新古典数字标题美学" },
          metrics: { rationality: 94, restraint: 91, democracy: 60, innovation: 90 },
          tags: ["发丝衬线", "高对比", "垂直轴线"],
          x: 345,
          y: 120
        },
        {
          id: "futura-geo",
          eraId: "bauhaus",
          type: "core",
          badge: "GEOMETRIC · 1927",
          title: "几何无衬线宣言",
          enTitle: "Futura & Universal Type",
          year: "1925 — 1930",
          location: "Frankfurt · Dessau",
          category: "先锋几何字体",
          status: "现代标志",
          statusColor: "#7ea895",
          summary: "保罗·伦纳以圆、三角、正方形构建出 Futura，剥离一切手写痕迹，将字母转化为属于机器与太空时代的纯粹几何符号。",
          manifesto: "“我们时代的字体，必须用圆规与直尺的当代精神重写。”",
          manifestoAuthor: "Paul Renner, 1927",
          pioneers: ["Paul Renner", "Herbert Bayer", "Jan Tschichold"],
          artifact: { name: "Futura 字体家族", year: "1927", note: "甚至随阿波罗 11 号登月铭牌留在了月球表面" },
          metrics: { rationality: 95, restraint: 92, democracy: 85, innovation: 97 },
          tags: ["几何构成", "新字体排印", "去装饰化"],
          x: 345,
          y: 310
        },
        {
          id: "swiss-grid-type",
          eraId: "swiss-style",
          type: "system",
          badge: "NEO-GROTESK · 1957",
          title: "新无衬线与瑞士网格",
          enTitle: "Helvetica · Univers · Grid",
          year: "1957 — 1972",
          location: "Münchenstein · Paris",
          category: "系统字体家族",
          status: "视觉标准",
          statusColor: "#7ea895",
          summary: "同年诞生的 Helvetica 与 Univers（首个完整编号字重矩阵）配合瑞士严谨网格，将排版推向高度客观、跨语种的通用科学。",
          manifesto: "“字体的含义在于内容本身，而不应靠花哨字形喧宾夺主。”",
          manifestoAuthor: "Massimo Vignelli / Adrian Frutiger",
          pioneers: ["Max Miedinger", "Adrian Frutiger", "Emil Ruder"],
          artifact: { name: "Univers 21 字重矩阵", year: "1957", note: "现代数字变量字体轴线的纸上先驱" },
          metrics: { rationality: 99, restraint: 98, democracy: 96, innovation: 94 },
          tags: ["字重矩阵", "客观中立", "高x高"],
          x: 620,
          y: 120
        },
        {
          id: "variable-editorial",
          eraId: "digital-spatial",
          type: "future",
          badge: "VARIABLE · 2016—2026",
          title: "可变字体与新古典复兴",
          enTitle: "Variable & Optical Revival",
          year: "2016 — 2026",
          location: "Global OpenType",
          category: "光学尺寸与动态字轴",
          status: "活态排版",
          statusColor: "#f5cba7",
          summary: "高分辨屏让纤细的新古典衬线得以在黑曜石界面重生，结合可变字轴与动态光学补偿，文字本身成为了响应式雕塑。",
          manifesto: "“排版不再凝固于铅块，而是随屏幕光影与阅读距离呼吸的流体。”",
          manifestoAuthor: "Contemporary Digital Typography",
          pioneers: ["Matthew Carter", "Tobias Frere-Jones", "OpenType 1.8"],
          artifact: { name: "光学尺寸可变衬线体系", year: "2020s", note: "古典发丝衬线与无衬线精密 UI 的当代合鸣" },
          metrics: { rationality: 93, restraint: 90, democracy: 97, innovation: 99 },
          tags: ["可变字轴", "新古典复兴", "光学补偿"],
          x: 620,
          y: 310
        }
      ],
      edges: [
        { from: "roman-trajan", to: "garamond-old", label: "铅字化" },
        { from: "garamond-old", to: "bodoni-didot", label: "极致对比" },
        { from: "bodoni-didot", to: "variable-editorial", label: "数字复兴", dashed: true },
        { from: "garamond-old", to: "futura-geo", label: "反叛抽象" },
        { from: "futura-geo", to: "swiss-grid-type", label: "系统矩阵" },
        { from: "swiss-grid-type", to: "variable-editorial", label: "屏幕清晰度" }
      ]
    },

    industrial: {
      id: "industrial",
      title: "工业与器物美学",
      enTitle: "Industrial Form",
      breadcrumb: "Chronica / 世界设计史 / 工业器物与人机形态",
      subtitle: "从水晶宫大博会到博朗极简家电与当代可穿戴硬件，人类如何赋予机器以温润与尊严",
      defaultNode: "braun-system",
      nodes: [
        {
          id: "crystal-palace",
          eraId: "arts-crafts",
          type: "origin",
          badge: "EXHIBITION · 1851",
          title: "水晶宫与模数建造",
          enTitle: "The Great Exhibition",
          year: "1851",
          location: "Hyde Park, London",
          category: "预制工业起点",
          status: "纪元揭幕",
          statusColor: "#cfa06b",
          summary: "约瑟夫·帕克斯顿用标准铸铁与玻璃在 9 个月内装配起宏伟的水晶宫，第一次向世界展示了工业标准化生产的惊人力量。",
          manifesto: "“光与标准模数构件，预示着建筑与器物的新纪元。”",
          manifestoAuthor: "Joseph Paxton, 1851",
          pioneers: ["Joseph Paxton", "Henry Cole"],
          artifact: { name: "伦敦水晶宫", year: "1851", note: "人类历史上第一座大型预制模块化玻璃钢铁建筑" },
          metrics: { rationality: 88, restraint: 72, democracy: 84, innovation: 96 },
          tags: ["预制模数", "铸铁玻璃", "万国博览会"],
          x: 75,
          y: 120
        },
        {
          id: "aeg-behrens",
          eraId: "bauhaus",
          type: "catalyst",
          badge: "IDENTITY · 1907",
          title: "德意志制造联盟与 AEG",
          enTitle: "Deutscher Werkbund",
          year: "1907 — 1914",
          location: "Berlin, Germany",
          category: "第一位工业设计师",
          status: "系统原型",
          statusColor: "#f5cba7",
          summary: "彼得·贝伦斯为 AEG 统一设计工厂建筑、电水壶、风扇与企业商标，开启现代工业设计与企业视觉识别（CI）先河。",
          manifesto: "“从沙发靠垫到城市规划，皆以统一秩序对待。”",
          manifestoAuthor: "Hermann Muthesius / Peter Behrens",
          pioneers: ["Peter Behrens", "Hermann Muthesius"],
          artifact: { name: "AEG 模块化电水壶", year: "1909", note: "通过标准化零件组合衍生多款形态，商业工业设计起点" },
          metrics: { rationality: 91, restraint: 86, democracy: 88, innovation: 94 },
          tags: ["企业识别", "标准化零件", "三巨头导师"],
          x: 75,
          y: 310
        },
        {
          id: "eames-organic",
          eraId: "braun-ulm",
          type: "movement",
          badge: "ORGANIC · 1946",
          title: "有机现代主义",
          enTitle: "Mid-Century Organic Form",
          year: "1945 — 1965",
          location: "Los Angeles · Copenhagen",
          category: "温暖人体工学",
          status: "经典器物",
          statusColor: "#c87d65",
          summary: "伊姆斯夫妇与北欧大师将热压胶合板、玻璃纤维与温和曲木注入现代主义，在理性结构中倾注亲肤的人体温度。",
          manifesto: "“以最低成本，将最好的设计带给最多的人。”",
          manifestoAuthor: "Charles & Ray Eames",
          pioneers: ["Charles & Ray Eames", "Hans Wegner", "Alvar Aalto"],
          artifact: { name: "Eames Lounge Chair 670", year: "1956", note: "如一副温润合手的棒球手套，永恒的舒适雕塑" },
          metrics: { rationality: 84, restraint: 82, democracy: 93, innovation: 92 },
          tags: ["热压曲木", "人体工学", "北欧暖意"],
          x: 345,
          y: 120
        },
        {
          id: "olivetti-human",
          eraId: "braun-ulm",
          type: "movement",
          badge: "POETIC · 1950",
          title: "奥利维蒂诗意工业",
          enTitle: "Olivetti Cultural Design",
          year: "1950 — 1970",
          location: "Ivrea · Milan, Italy",
          category: "意大利人文机器",
          status: "优雅先驱",
          statusColor: "#cfa06b",
          summary: "马塞洛·尼佐利与埃托雷·索特萨斯让打字机与早期个人计算机摆脱冰冷机械感，成为书桌上充满雕塑韵味的文化伙伴。",
          manifesto: "“机器应当充满诗意，服务于人的精神尊严。”",
          manifestoAuthor: "Adriano Olivetti",
          pioneers: ["Marcello Nizzoli", "Ettore Sottsass", "Mario Bellini"],
          artifact: { name: "Lettera 22 便携打字机", year: "1950", note: "MoMA 永久收藏，将机械键盘升华为优雅轻盈的雕塑" },
          metrics: { rationality: 85, restraint: 84, democracy: 89, innovation: 91 },
          tags: ["雕塑感外壳", "人文工厂", "意大利优雅"],
          x: 345,
          y: 310
        },
        {
          id: "braun-system",
          eraId: "braun-ulm",
          type: "core",
          badge: "FUNCTIONAL · 1956",
          title: "博朗精密克制体系",
          enTitle: "Braun Good Design System",
          year: "1955 — 1995",
          location: "Kronberg, Germany",
          category: "十诫与直觉界面",
          status: "永恒准则",
          statusColor: "#7ea895",
          summary: "哑光黑白灰机身、微点色彩功能提示、精准的拨轮与刻度网格——迪特·拉姆斯定义了现代消费电子的视觉语法。",
          manifesto: "“好设计是不显眼的，它为使用者留出自我表达的空间。”",
          manifestoAuthor: "Dieter Rams",
          pioneers: ["Dieter Rams", "Dietrich Lubs", "Fritz Eichler"],
          artifact: { name: "Braun T3 袖珍收音机 / ET66 计算器", year: "1958 / 1987", note: "跨越半个世纪直接启发 iPod 与 iOS 计算器" },
          metrics: { rationality: 98, restraint: 99, democracy: 95, innovation: 94 },
          tags: ["好设计十诫", "触觉刻度", "减法哲学"],
          x: 620,
          y: 120
        },
        {
          id: "ambient-hardware",
          eraId: "digital-spatial",
          type: "future",
          badge: "INTEGRATED · 2001—2026",
          title: "一体成型与环境感知硬件",
          enTitle: "Unibody & Ambient Computing",
          year: "2001 — 2026",
          location: "Cupertino · Tokyo · Global",
          category: "软硬无缝融合",
          status: "无界器物",
          statusColor: "#7ea895",
          summary: "从 CNC 一体成型铝金属到全面屏玻璃与空间计算头显，硬件外壳逐渐隐退，只留下光影、声音与直觉手势的纯净交互。",
          manifesto: "“当材料精度达到极致，技术便消融于无形体验之中。”",
          manifestoAuthor: "Contemporary Industrial Ethos",
          pioneers: ["Jony Ive", "Naoto Fukasawa", "Kenya Hara"],
          artifact: { name: "无意识设计与空间交互终端", year: "2007—2026", note: "软硬件界限消融，微触觉反馈与环境智能合二为一" },
          metrics: { rationality: 95, restraint: 96, democracy: 96, innovation: 98 },
          tags: ["一体成型", "无意识设计", "软硬共生"],
          x: 620,
          y: 310
        }
      ],
      edges: [
        { from: "crystal-palace", to: "aeg-behrens", label: "标准化" },
        { from: "aeg-behrens", to: "eames-organic", label: "批量美学" },
        { from: "aeg-behrens", to: "olivetti-human", label: "企业视觉" },
        { from: "eames-organic", to: "braun-system", label: "克制与人性" },
        { from: "olivetti-human", to: "braun-system", label: "日常仪器" },
        { from: "braun-system", to: "ambient-hardware", label: "直觉减法" },
        { from: "olivetti-human", to: "ambient-hardware", label: "情感材质", dashed: true }
      ]
    }
  };

  /* ------------------------------------------------------------------------
     2. Dieter Rams — Ten Principles of Good Design (Rotary Dial Lab)
     ------------------------------------------------------------------------ */
  const RAMS_PRINCIPLES = [
    {
      index: "01",
      title: "好设计是创新的",
      de: "Gutes Design ist innovativ",
      desc: "创新从不为了标新立异，而是与技术演进共生，拓展产品真实的可能边界。"
    },
    {
      index: "02",
      title: "好设计使产品实用",
      de: "Gutes Design macht ein Produkt brauchbar",
      desc: "产品不仅满足功能需求，更应照顾使用者的心理愉悦与审美尊严，剔除一切干扰实用的杂音。"
    },
    {
      index: "03",
      title: "好设计是美的",
      de: "Gutes Design ist ästhetisch",
      desc: "日常器物的审美品质悄然滋养我们的每日心境——唯有精雕细琢之物，方能长久动人。"
    },
    {
      index: "04",
      title: "好设计让产品不言自明",
      de: "Gutes Design macht ein Produkt verständlich",
      desc: "清晰的结构本身就是说明书；最好的界面让器物自己向使用者娓娓道来它的操作逻辑。"
    },
    {
      index: "05",
      title: "好设计是克制不突兀的",
      de: "Gutes Design ist unaufdringlich",
      desc: "满足功能的产品如同沉静的工具，既非炫耀的艺术品，也非累赘摆设，而为使用者留白。"
    },
    {
      index: "06",
      title: "好设计是诚实的",
      de: "Gutes Design ist ehrlich",
      desc: "不伪装成比自身更昂贵、更强大或更先进的幻象，更不以虚妄承诺操纵使用者。"
    },
    {
      index: "07",
      title: "好设计是经久耐看的",
      de: "Gutes Design ist langlebig",
      desc: "拒绝追逐转瞬即逝的流行噱头；正因不刻意时髦，它才能在数十年后依然优雅如初。"
    },
    {
      index: "08",
      title: "好设计贯彻至最后细节",
      de: "Gutes Design ist konsequent bis ins letzte Detail",
      desc: "绝无草率或偶然。每一毫米倒角、每一处对齐与反馈，都是对使用者最深沉的敬意。"
    },
    {
      index: "09",
      title: "好设计是环保友善的",
      de: "Gutes Design ist umweltfreundlich",
      desc: "珍惜自然资源，并同样克制视觉与精神污染，在全生命周期内温柔对待世界。"
    },
    {
      index: "10",
      title: "好设计是尽可能少的设计",
      de: "Weniger, aber besser",
      desc: "少，但更好——聚焦最纯粹的本质，拒绝非必要元素，回归明净与简朴的永恒力量。"
    }
  ];

  /* ------------------------------------------------------------------------
     3. Seven Epochs Curated Museum Gallery
     ------------------------------------------------------------------------ */
  const EPOCHS = [
    {
      id: "arts-crafts",
      num: "I",
      years: "1851 — 1900",
      title: "工艺美术运动",
      enTitle: "Arts & Crafts Movement",
      region: "London · Cotswolds",
      tagline: "在蒸汽轰鸣的工业黎明，以手艺与真诚为器物重铸灵魂",
      description: "面对 1851 年伦敦万国博览会充斥的矫饰机械仿制品，约翰·拉斯金与威廉·莫里斯发起了近代史上第一次设计伦理反思。他们强调“忠实于材料、显现结构之美”，将自然植物韵律与中世纪行会工匠精神融入织物、书籍装帧与建筑，为整个现代设计埋下了道德与审美的种子。",
      pioneers: ["William Morris", "John Ruskin", "Charles Ashbee"],
      works: [
        { name: "红屋 · Red House", year: "1859" },
        { name: "草莓小偷印花织物", year: "1883" },
        { name: "凯尔姆斯科特乔叟集", year: "1896" }
      ],
      swatches: [
        { name: "莫里斯靛蓝", hex: "#2A3E52" },
        { name: "红屋陶砖", hex: "#8E4B3B" },
        { name: "苔藓林绿", hex: "#4D634F" },
        { name: "羊皮纸暖白", hex: "#E7D9C1" }
      ],
      accentGlow: "rgba(182, 118, 86, 0.22)",
      motif: "morris"
    },
    {
      id: "art-nouveau",
      num: "II",
      years: "1890 — 1910",
      title: "新艺术与维也纳分离派",
      enTitle: "Art Nouveau & Vienna Secession",
      region: "Paris · Brussels · Vienna",
      tagline: "挣脱千年的古典仿古模板，在植物鞭绳曲线与金色几何中迎来世纪之交",
      description: "在世纪交替的欧洲，新艺术运动以奔放婉转的“鞭绳曲线”融合浮世绘扁平韵律与铁艺玻璃新技术；而在维也纳与格拉斯哥，分离派与麦金托什则将曲线提炼为庄严垂直的几何方格与金箔镶嵌，悄然铺平了走向 20 世纪纯粹抽象现代主义的道路。",
      pioneers: ["Alphonse Mucha", "Hector Guimard", "Gustav Klimt", "C.R. Mackintosh"],
      works: [
        { name: "吉斯蒙达戏剧海报", year: "1894" },
        { name: "巴黎地铁铸铁拱门", year: "1900" },
        { name: "维也纳分离派展览馆", year: "1898" }
      ],
      swatches: [
        { name: "分离派鎏金", hex: "#CFA06B" },
        { name: "孔雀铜绿", hex: "#50786D" },
        { name: "晚樱玫瑰", hex: "#B5726D" },
        { name: "铸铁墨灰", hex: "#2A2B2A" }
      ],
      accentGlow: "rgba(207, 160, 107, 0.24)",
      motif: "nouveau"
    },
    {
      id: "bauhaus",
      num: "III",
      years: "1919 — 1933",
      title: "包豪斯与现代主义奠基",
      enTitle: "Staatliches Bauhaus",
      region: "Weimar · Dessau · Berlin",
      tagline: "消除艺术家与工匠的壁垒，用圆、方、三角与钢管玻璃书写人类现代生活语法",
      description: "虽然仅存续十四载，包豪斯却重塑了全球建筑、家居、平面与设计教育。沃尔特·格罗皮乌斯汇聚康定斯基、克利、莫霍利-纳吉、布劳耶与密斯·凡·德·罗，在玻璃幕墙校舍中确立了基础造型课、非对称无衬线排版与可量产钢管家具，让“形式追随功能”成为跨越百年的信仰。",
      pioneers: ["Walter Gropius", "Mies van der Rohe", "Wassily Kandinsky", "Marcel Breuer"],
      works: [
        { name: "德绍包豪斯玻璃幕墙校舍", year: "1926" },
        { name: "瓦西里钢管椅 B3", year: "1925" },
        { name: "巴塞罗那展馆与座椅", year: "1929" }
      ],
      swatches: [
        { name: "构成朱红", hex: "#C85A42" },
        { name: "康氏明黄", hex: "#E5B95C" },
        { name: "普鲁士深蓝", hex: "#385B82" },
        { name: "德绍凝灰", hex: "#D6CFC5" }
      ],
      accentGlow: "rgba(245, 203, 167, 0.25)",
      motif: "bauhaus"
    },
    {
      id: "swiss-style",
      num: "IV",
      years: "1950 — 1970",
      title: "国际主义平面风格",
      enTitle: "International Typographic Style",
      region: "Zurich · Basel",
      tagline: "以数学模数网格与极度克制的留白，驯服战后喷涌而出的全球视觉信息",
      description: "二战后的瑞士成为客观视觉秩序的灯塔。约瑟夫·米勒-布罗克曼、阿明·霍夫曼与埃米尔·鲁德通过严谨的网格系统、左对齐无衬线字体（Helvetica / Univers）以及锐利黑白摄影，剥离主观煽情，创造出如交响乐谱般精密而富有韵律的当代排版语言。",
      pioneers: ["Josef Müller-Brockmann", "Max Miedinger", "Armin Hofmann", "Emil Ruder"],
      works: [
        { name: "Musica Viva 音乐会海报", year: "1955" },
        { name: "Helvetica 字体发布", year: "1957" },
        { name: "平面设计中的网格系统", year: "1961" }
      ],
      swatches: [
        { name: "瑞士朱砂", hex: "#C84B3D" },
        { name: "版画纯黑", hex: "#141312" },
        { name: "画报白纸", hex: "#EFECE6" },
        { name: "冷灰标尺", hex: "#7C7974" }
      ],
      accentGlow: "rgba(200, 125, 101, 0.22)",
      motif: "swiss"
    },
    {
      id: "braun-ulm",
      num: "V",
      years: "1955 — 1975",
      title: "乌尔姆、博朗与黄金中世纪",
      enTitle: "HfG Ulm, Braun & Mid-Century",
      region: "Ulm · Kronberg · Los Angeles",
      tagline: "少，但更好——当理性系统与温润人体工学相遇，日常电器升华为宁静艺术",
      description: "乌尔姆设计学院将设计推进至符号学与系统方法论高度；迪特·拉姆斯领导博朗团队打造的收音机、唱机与计算器以极端克制的比例与直觉操控震惊世界。与此同时，大西洋彼岸的伊姆斯夫妇与北欧大师用热压曲木赋予了现代主义温暖松弛的居家呼吸。",
      pioneers: ["Dieter Rams", "Otl Aicher", "Charles & Ray Eames", "Hans Gugelot"],
      works: [
        { name: "Braun SK4 唱机", year: "1956" },
        { name: "慕尼黑奥运视觉系统", year: "1972" },
        { name: "Eames 670 休闲椅", year: "1956" }
      ],
      swatches: [
        { name: "博朗象牙白", hex: "#E9E3D8" },
        { name: "旋钮暖橙", hex: "#D97943" },
        { name: "面板哑灰", hex: "#383633" },
        { name: "胡桃曲木", hex: "#7A553B" }
      ],
      accentGlow: "rgba(126, 168, 149, 0.20)",
      motif: "braun"
    },
    {
      id: "postmodern",
      num: "VI",
      years: "1978 — 1995",
      title: "后现代解构与孟菲斯",
      enTitle: "Postmodernism & Memphis",
      region: "Milan · New York · London",
      tagline: "“少即枯燥”——一场充满戏谑、隐喻、撞色与文化记忆的感性突围",
      description: "当现代主义玻璃盒子沦为冰冷商业千篇一律的教条，埃托雷·索特萨斯于 1981 年在米兰点燃了孟菲斯浪潮。设计师们重新拥抱波普色彩、历史断章、层压水磨石纹理与突破网格的实验排版，证明人类不仅需要效率，同样渴望故事、幽默与感官奇遇。",
      pioneers: ["Ettore Sottsass", "Paula Scher", "Wolfgang Weingart", "Philippe Starck"],
      works: [
        { name: "Carlton 几何图腾书架", year: "1981" },
        { name: "Public Theater 视觉身份", year: "1994" },
        { name: "Juicy Salif 外星人榨汁机", year: "1990" }
      ],
      swatches: [
        { name: "米兰珊瑚", hex: "#D67A6E" },
        { name: "松石釉绿", hex: "#68A69B" },
        { name: "波普鹅黄", hex: "#E6C16C" },
        { name: "水磨黑斑", hex: "#232126" }
      ],
      accentGlow: "rgba(214, 122, 110, 0.22)",
      motif: "memphis"
    },
    {
      id: "digital-spatial",
      num: "VII",
      years: "1984 — 2026",
      title: "数字界面与空间智能",
      enTitle: "Digital, Motion & Spatial Systems",
      region: "Cupertino · Zurich · Global",
      tagline: "光影、惯性与算法成为新材料，古典比例在无限画布上获得生命",
      description: "从苏珊·卡雷在 32×32 像素中点亮温暖的笑脸图标，到多点触控物理惯性、原子化设计系统、实时 WebGL 光影与空间计算界面，设计师不再只雕刻静止的纸张与金属——而是编织时间、动效反馈与人机共生的活态空间。",
      pioneers: ["Susan Kare", "Jony Ive", "John Maeda", "Spatial Pioneers"],
      works: [
        { name: "Macintosh 1984 图形界面", year: "1984" },
        { name: "多点触控惯性交互范式", year: "2007" },
        { name: "空间玻璃与生成式设计系统", year: "2024—2026" }
      ],
      swatches: [
        { name: "黑曜石镜面", hex: "#0E0D0C" },
        { name: "香槟微光", hex: "#F5CBA7" },
        { name: "空间雾银", hex: "#B9B2AA" },
        { name: "翡翠信号", hex: "#7EA895" }
      ],
      accentGlow: "rgba(245, 203, 167, 0.26)",
      motif: "spatial"
    }
  ];

  /* ------------------------------------------------------------------------
     4. Typography Atelier Specimens
     ------------------------------------------------------------------------ */
  const TYPE_SPECIMENS = {
    classical: {
      id: "classical",
      name: "古典人文衬线 · Classical Serif",
      meta: "ROMAN PROPORTION · 113 AD — 1818",
      fontFamily: "var(--font-serif)",
      defaultTracking: -0.02,
      defaultLeading: 1.06,
      defaultSize: 78,
      ratioNote: "1:1.618 黄金对比 · 高雅发丝衬线",
      anatomyNote: "承袭罗马铭文与博多尼高对比美学，在暗黑背景中展现雕塑般的明暗戏剧张力。",
      samples: [
        { text: "Firmitas, Utilitas, Venustas.", cn: "坚固、实用、愉悦 —— 维特鲁威《建筑十书》" },
        { text: "Proportion is eternal.", cn: "器物随时代更迭，比例与秩序永恒。" },
        { text: "Form follows timeless grace.", cn: "形式在理性与诗意之间达成平衡。" }
      ]
    },
    swiss: {
      id: "swiss",
      name: "瑞士理性无衬线 · Neo-Grotesk",
      meta: "SWISS INTERNATIONAL · 1957",
      fontFamily: "var(--font-sans)",
      defaultTracking: -0.035,
      defaultLeading: 1.08,
      defaultSize: 66,
      ratioNote: "高 x-Height · 水平切口 · 客观中立",
      anatomyNote: "1957 年诞生的瑞士新无衬线字体，均匀笔宽与紧凑负空间奠定了当代界面清晰度。",
      samples: [
        { text: "Weniger, aber besser.", cn: "少，但更好 —— 迪特·拉姆斯" },
        { text: "Grid is rhythmic clarity.", cn: "网格并非束缚，而是清晰节奏的支点。" },
        { text: "Clarity precedes beauty.", cn: "客观明晰的信息层级，本身即是现代之美。" }
      ]
    },
    editorialCn: {
      id: "editorialCn",
      name: "当代新古典宋体 · Editorial Song",
      meta: "CONTEMPORARY EDITORIAL · 2026",
      fontFamily: "var(--font-serif-cn)",
      defaultTracking: 0.04,
      defaultLeading: 1.24,
      defaultSize: 58,
      ratioNote: "横细竖粗 · 顿笔棱角 · 东方碑刻韵味",
      anatomyNote: "将宋刻本的刀法神韵与现代高分辨屏锐度融合，赋予中文标题庄重而克制的博物馆气质。",
      samples: [
        { text: "造物有道，器以载美。", cn: "从手艺真诚到数字秩序的百年设计回响。" },
        { text: "形随功能，意蕴生光。", cn: "在极致的克制与留白之中，感知文明温度。" },
        { text: "网格为骨，光影为魂。", cn: "古典建筑明暗法与当代交互系统的深层共鸣。" }
      ]
    }
  };

  /* ------------------------------------------------------------------------
     5. Philosophy Medallions (Hero Bento Left Card Interactive Orbs)
     ------------------------------------------------------------------------ */
  const PHILOSOPHY_ORBS = [
    {
      id: "proportion",
      symbol: "φ",
      label: "黄金尺度 · 1.618",
      era: "VITRUVIUS → LE CORBUSIER",
      quote: "“美是各部分之间符合数学规律的和谐比例，增一分则余，减一分则缺。”"
    },
    {
      id: "utility",
      symbol: "◎",
      label: "形式追随功能",
      era: "LOUIS SULLIVAN → BAUHAUS",
      quote: "“所有自然与人造之物的外在形态，都应诚实地回应其内在生命与用途。”"
    },
    {
      id: "restraint",
      symbol: "◇",
      label: "少，但更好",
      era: "MIES → DIETER RAMS",
      quote: "“真正的高级并非不断叠加元素，而是削去一切冗余后留下的宁静本质。”"
    }
  ];

  /* ------------------------------------------------------------------------
     6. Pipeline Stages (Hero Bento Right Card Interactive Glass Steps)
     ------------------------------------------------------------------------ */
  const PIPELINE_STAGES = [
    {
      id: "craft",
      step: "01",
      title: "工艺觉醒",
      en: "Craft & Ethics",
      year: "1861",
      summary: "反对粗制滥造，重申材料真实与造物尊严",
      tags: ["手艺", "诚实结构", "莫里斯"],
      quote: "William Morris 在红屋点燃了现代设计伦理的第一束微光。"
    },
    {
      id: "grid",
      step: "02",
      title: "理性网格",
      en: "Grid & Machine",
      year: "1919—1957",
      summary: "包豪斯几何造型与瑞士数学网格统一全球语法",
      tags: ["包豪斯", "模数", "无衬线"],
      quote: "视觉传达第一次像建筑与乐谱般，拥有了可复用、跨文化的精准骨架。"
    },
    {
      id: "synthesis",
      step: "03",
      title: "人本系统",
      en: "Human & Spatial",
      year: "1984—2026",
      summary: "物理动效、微光材质与空间智能重构人机共鸣",
      tags: ["直觉交互", "微动效", "空间计算"],
      quote: "屏幕成为当代万神殿——技术退居幕后，唯留自然流畅的人类感知。"
    }
  ];

  return {
    LINEAGE_VIEWS,
    RAMS_PRINCIPLES,
    EPOCHS,
    TYPE_SPECIMENS,
    PHILOSOPHY_ORBS,
    PIPELINE_STAGES
  };
})();

/* ==========================================================================
   TOPOGRAPHICA II — Regional Heritage, Cultural Palette & Solar Light Engine
   Provides curated city landmarks & cultural micro-stories, regional accent
   palettes, terrain intelligence, and real-time astronomical solar phase.
   ========================================================================== */

window.TopoCulture = (function () {
  "use strict";

  var REGIONS = [
    {
      id: "zz",
      name: "郑州 金水 / 郑东",
      city: "郑州市",
      state: "河南省",
      countryCode: "CN",
      lng: 113.6885,
      lat: 34.7690,
      zoom: 15.1,
      radiusKm: 95,
      isMountainous: false,
      regionTag: "中原 商都郑州",
      epithet: "黄河冲积平原 / 3600年商都文脉与中原夜色",
      paletteName: "殷商金 / 钧窑青",
      accentDark: "#dbb76e",
      accentDark2: "#7ab8b0",
      accentLight: "#9f7527",
      accentLight2: "#3a7f77",
      keywords: ["郑州", "金水", "郑东", "河南", "洛阳", "开封", "二七", "管城", "中原区", "zhengzhou", "henan", "honan"],
      landmarks: [
        { name: "河南博物院", cat: "heritage", catLabel: "中原风物", lng: 113.6719, lat: 34.7885, story: "金水区文博坐标 / 贾湖骨笛与莲鹤方壶所在" },
        { name: "千玺广场 (大玉米)", cat: "heritage", catLabel: "中原风物", lng: 113.7235, lat: 34.7755, story: "280m 灵感取自嵩岳寺塔 / 郑东如意湖天际线核心" },
        { name: "二七纪念塔", cat: "heritage", catLabel: "中原风物", lng: 113.6665, lat: 34.7524, story: "1971年双身并联塔身 / 老郑州城市精神原点" },
        { name: "郑州商代都城遗址", cat: "heritage", catLabel: "中原风物", lng: 113.6889, lat: 34.7491, story: "3600年前早商王都夯土城垣 / 商都文脉起点" },
        { name: "中原福塔", cat: "heritage", catLabel: "中原风物", lng: 113.7336, lat: 34.7254, story: "388m 全钢结构电视塔 / 俯瞰郑州平原全貌" },
        { name: "如意湖文化广场", cat: "park", catLabel: "公园绿地", lng: 113.7218, lat: 34.7736, story: "郑东生态水核 / 城市会客厅与夜跑滨水环道" },
        { name: "紫荆山公园", cat: "park", catLabel: "公园绿地", lng: 113.6815, lat: 34.7634, story: "金水河畔老城绿肺 / 四季荷塘与晨练烟火" },
        { name: "郑州记忆油化厂创意园", cat: "culture", catLabel: "人文街区", lng: 113.6556, lat: 34.7785, story: "1952年红砖老厂房 / 工业记忆与中原夜风味" },
        { name: "人民公园", cat: "park", catLabel: "公园绿地", lng: 113.6584, lat: 34.7595, story: "金水河穿园而过 / 老郑州绿荫与胡同记忆" },
        { name: "郑州东站", cat: "transit", catLabel: "交通枢纽", lng: 113.7787, lat: 34.7593, story: "米字形高铁网络核心 / 中原交通枢纽" }
      ]
    },
    {
      id: "hk",
      name: "香港 中环",
      city: "香港",
      state: "香港",
      countryCode: "HK",
      lng: 114.1588,
      lat: 22.2819,
      zoom: 15.2,
      radiusKm: 45,
      isMountainous: true,
      regionTag: "维港 太平山麓",
      epithet: "海湾群峰之畔 / 高密立体摩天与百年叮叮电车",
      paletteName: "维港青 / 霓虹银",
      accentDark: "#6cc0df",
      accentDark2: "#8ce0c5",
      accentLight: "#2c7fa0",
      accentLight2: "#3b8f79",
      keywords: ["香港", "中环", "维港", "九龙", "尖沙咀", "hong kong", "central", "kowloon"],
      landmarks: [
        { name: "中银大厦 (贝聿铭)", cat: "heritage", catLabel: "建筑名作", lng: 114.1615, lat: 22.2793, story: "节节高升竹节几何幕墙 / 维港最具辨识度棱面" },
        { name: "国际金融中心二期 (IFC)", cat: "heritage", catLabel: "建筑名作", lng: 114.1592, lat: 22.2855, story: "415m 维港岸线门户 / 金融中枢天际线地标" },
        { name: "大馆当代美术馆", cat: "culture", catLabel: "人文街区", lng: 114.1541, lat: 22.2814, story: "红砖警署古迹活化 / 中环半山艺术庭院" },
        { name: "中环天星码头", cat: "transit", catLabel: "交通节点", lng: 114.1618, lat: 22.2872, story: "百年绿白渡轮航线 / 跨越维港的海风记忆" },
        { name: "香港公园", cat: "park", catLabel: "公园绿地", lng: 114.1611, lat: 22.2772, story: "摩天楼群里的山坡绿洲 / 茶具文物馆所在" }
      ]
    },
    {
      id: "sh",
      name: "上海 陆家嘴",
      city: "上海市",
      state: "上海市",
      countryCode: "CN",
      lng: 121.5016,
      lat: 31.2369,
      zoom: 15.3,
      radiusKm: 65,
      isMountainous: false,
      regionTag: "沪上 黄浦江湾",
      epithet: "江湾摩天与梧桐洋房 / 江南烟雨中的现代折面",
      paletteName: "烟雨青 / 梧桐暖",
      accentDark: "#78bfa9",
      accentDark2: "#d8b888",
      accentLight: "#337e6b",
      accentLight2: "#9a7443",
      keywords: ["上海", "陆家嘴", "外滩", "浦东", "黄浦", "徐汇", "静安", "shanghai", "pudong"],
      landmarks: [
        { name: "上海中心大厦", cat: "heritage", catLabel: "城市坐标", lng: 121.5056, lat: 31.2335, story: "632m 螺旋双层玻璃幕墙 / 陆家嘴最高天际线" },
        { name: "浦东美术馆", cat: "culture", catLabel: "人文街区", lng: 121.4959, lat: 31.2397, story: "让努维尔白石镜厅 / 隔江框景万国建筑群" },
        { name: "外滩源与和平饭店", cat: "heritage", catLabel: "城市坐标", lng: 121.4905, lat: 31.2404, story: "1929年绿色铜顶建筑 / 浦西江岸历史天际线" },
        { name: "金茂大厦", cat: "heritage", catLabel: "城市坐标", lng: 121.5057, lat: 31.2353, story: "88层现代密檐宝塔比例 / 东方韵律超高层" },
        { name: "陆家嘴中心绿地", cat: "park", catLabel: "公园绿地", lng: 121.5021, lat: 31.2382, story: "金融峡谷中的下沉草坪与白玉兰湖泊" }
      ]
    },
    {
      id: "cq",
      name: "重庆 渝中半岛",
      city: "重庆市",
      state: "重庆市",
      countryCode: "CN",
      lng: 106.5770,
      lat: 29.5572,
      zoom: 15.1,
      radiusKm: 60,
      isMountainous: true,
      regionTag: "山城 两江交汇",
      epithet: "长江嘉陵江夹峙半岛 / 立体错层坡地与江雾灯火",
      paletteName: "雾都琥珀 / 嘉陵青",
      accentDark: "#e2a56c",
      accentDark2: "#79b4c4",
      accentLight: "#ad692f",
      accentLight2: "#357285",
      keywords: ["重庆", "渝中", "解放碑", "洪崖洞", "江北", "南岸", "chongqing"],
      landmarks: [
        { name: "洪崖洞临江崖壁", cat: "heritage", catLabel: "山城风物", lng: 106.5790, lat: 29.5622, story: "11层巴渝吊脚楼崖壁 / 一楼与顶楼皆通马路" },
        { name: "长江索道 (新华路站)", cat: "transit", catLabel: "山城风物", lng: 106.5872, lat: 29.5561, story: "横跨长江的空中公共巴士 / 雾都立体通勤符号" },
        { name: "来福士朝天扬帆", cat: "heritage", catLabel: "山城风物", lng: 106.5868, lat: 29.5661, story: "两江汇流嘴上的300m横向水晶连廊" },
        { name: "解放碑步行街", cat: "heritage", catLabel: "山城风物", lng: 106.5772, lat: 29.5575, story: "抗战胜利纪功碑 / 渝中半岛百年商业十字中心" },
        { name: "十八梯传统风貌区", cat: "culture", catLabel: "人文街区", lng: 106.5738, lat: 29.5529, story: "连接上下半城的青石长梯 / 老重庆市井烟火" }
      ]
    },
    {
      id: "bj",
      name: "北京 中轴线",
      city: "北京市",
      state: "北京市",
      countryCode: "CN",
      lng: 116.3972,
      lat: 39.9219,
      zoom: 15.0,
      radiusKm: 75,
      isMountainous: false,
      regionTag: "京华 壮美中轴",
      epithet: "7.8公里世界遗产中轴 / 红墙琉璃瓦与胡同棋盘",
      paletteName: "宫墙朱 / 琉璃金",
      accentDark: "#dc8272",
      accentDark2: "#dfbe78",
      accentLight: "#a64538",
      accentLight2: "#9a762b",
      keywords: ["北京", "故宫", "朝阳", "海淀", "东城", "西城", "beijing"],
      landmarks: [
        { name: "景山万春亭", cat: "heritage", catLabel: "京城古迹", lng: 116.3968, lat: 39.9242, story: "北京旧城中轴最高点 / 俯瞰紫禁城金瓦海" },
        { name: "紫禁城角楼", cat: "heritage", catLabel: "京城古迹", lng: 116.3924, lat: 39.9217, story: "九梁十八柱七十二条脊 / 护城河倒影经典机位" },
        { name: "北京鼓楼与钟楼", cat: "heritage", catLabel: "京城古迹", lng: 116.3958, lat: 39.9403, story: "元明清报时中心 / 红墙灰瓦胡同天际线" },
        { name: "什刹海前海", cat: "park", catLabel: "公园绿地", lng: 116.3928, lat: 39.9367, story: "大运河北端水脉 / 银锭观山与胡同夜色" },
        { name: "中国美术馆", cat: "culture", catLabel: "人文街区", lng: 116.4089, lat: 39.9255, story: "仿古阁楼檐口造型 / 东城文化核心" }
      ]
    },
    {
      id: "cd",
      name: "成都 锦官城",
      city: "成都市",
      state: "四川省",
      countryCode: "CN",
      lng: 104.0789,
      lat: 30.6542,
      zoom: 15.2,
      radiusKm: 75,
      isMountainous: false,
      regionTag: "天府 锦江慢城",
      epithet: "川西平原竹影茶香 / 古刹飞檐与松弛巷陌",
      paletteName: "锦官竹 / 芙蓉粉",
      accentDark: "#7ec69e",
      accentDark2: "#e4a4b6",
      accentLight: "#33845a",
      accentLight2: "#ae5f76",
      keywords: ["成都", "锦江", "武侯", "青羊", "四川", "chengdu", "sichuan"],
      landmarks: [
        { name: "大慈寺与太古里", cat: "heritage", catLabel: "蜀都风物", lng: 104.0835, lat: 30.6524, story: "千年唐代古刹旁川西青瓦街巷 / 古今共生肌理" },
        { name: "人民公园鹤鸣茶社", cat: "culture", catLabel: "人文街区", lng: 104.0566, lat: 30.6562, story: "百年竹椅盖碗茶 / 成都慢生活地理坐标" },
        { name: "安顺廊桥", cat: "heritage", catLabel: "蜀都风物", lng: 104.0884, lat: 30.6421, story: "锦江合江亭夜景地标 / 明清风格飞檐石桥" },
        { name: "宽窄巷子", cat: "heritage", catLabel: "蜀都风物", lng: 104.0531, lat: 30.6635, story: "清代少城满蒙兵丁巷陌 / 青砖黛瓦四合院" }
      ]
    },
    {
      id: "xa",
      name: "西安 长安城",
      city: "西安市",
      state: "陕西省",
      countryCode: "CN",
      lng: 108.9470,
      lat: 34.2594,
      zoom: 15.1,
      radiusKm: 75,
      isMountainous: false,
      regionTag: "关中 十三朝古都",
      epithet: "方正城墙合围棋盘 / 晨钟暮鼓与盛唐灯火",
      paletteName: "长安丹 / 青砖黛",
      accentDark: "#d8a86e",
      accentDark2: "#8aa3b8",
      accentLight: "#9c6d31",
      accentLight2: "#4d677c",
      keywords: ["西安", "长安", "陕西", "雁塔", "碑林", "xian", "xi'an", "shaanxi"],
      landmarks: [
        { name: "西安钟楼", cat: "heritage", catLabel: "古都坐标", lng: 108.9470, lat: 34.2594, story: "明代四街交汇中心 / 关中棋盘城郭原点" },
        { name: "西安鼓楼与回民街", cat: "heritage", catLabel: "古都坐标", lng: 108.9432, lat: 34.2610, story: "晨钟暮鼓对望 / 炭火烟霞与长安市集" },
        { name: "永宁门 (明城墙南门)", cat: "heritage", catLabel: "古都坐标", lng: 108.9469, lat: 34.2512, story: "13.7公里完整古代瓮城 / 城墙骑行入口" },
        { name: "碑林博物馆", cat: "culture", catLabel: "人文街区", lng: 108.9532, lat: 34.2537, story: "历代石刻书法宝库 / 孔庙古柏院落" }
      ]
    },
    {
      id: "tokyo",
      name: "东京 涩谷",
      city: "东京",
      state: "东京都",
      countryCode: "JP",
      lng: 139.7016,
      lat: 35.6595,
      zoom: 15.5,
      radiusKm: 55,
      isMountainous: false,
      regionTag: "关东 涩谷谷地",
      epithet: "轨道脉络与精密高密街区 / 霓虹夜色与神社森林",
      paletteName: "靛蓝灰 / 樱雾粉",
      accentDark: "#8fa6df",
      accentDark2: "#e0a5bd",
      accentLight: "#4963a2",
      accentLight2: "#aa6480",
      keywords: ["东京", "涩谷", "涉谷", "新宿", "银座", "tokyo", "shibuya", "shinjuku"],
      landmarks: [
        { name: "SHIBUYA SKY 展望台", cat: "heritage", catLabel: "都市坐标", lng: 139.7022, lat: 35.6584, story: "229m 露天屋顶剧场 / 俯瞰涩谷交叉口与富士山" },
        { name: "涩谷全向交叉口", cat: "transit", catLabel: "交通节点", lng: 139.7005, lat: 35.6595, story: "单次绿灯数千人交汇 / 现代都市流动节拍" },
        { name: "代代木公园与明治神宫", cat: "park", catLabel: "公园绿地", lng: 139.6949, lat: 35.6717, story: "十万株人工常绿林 / 闹市之畔的静谧森林" },
        { name: "宫下公园", cat: "culture", catLabel: "人文街区", lng: 139.7020, lat: 35.6620, story: "铁道上盖立体公园 / 涩谷年轻街区屋顶走廊" }
      ]
    },
    {
      id: "sf",
      name: "旧金山 诺布山",
      city: "San Francisco",
      state: "California",
      countryCode: "US",
      lng: -122.4119,
      lat: 37.7929,
      zoom: 15.2,
      radiusKm: 50,
      isMountainous: true,
      regionTag: "湾区 山海坡城",
      epithet: "太平洋平流海雾 / 陡峭棋盘街网与叮当缆车",
      paletteName: "金门橙 / 海雾蓝",
      accentDark: "#e08e6d",
      accentDark2: "#7eb6d4",
      accentLight: "#b45937",
      accentLight2: "#397493",
      keywords: ["旧金山", "三藩", "san francisco", "california", "nob hill"],
      landmarks: [
        { name: "泛美金字塔", cat: "heritage", catLabel: "建筑名作", lng: -122.4027, lat: 37.7952, story: "260m 白色尖锥结构 / 金融区极具辨识度剪影" },
        { name: "科伊特塔 (电报山)", cat: "heritage", catLabel: "建筑名作", lng: -122.4058, lat: 37.8024, story: "1933年装饰艺术观景塔 / 俯瞰金门大桥与湾区" },
        { name: "Powell 叮当缆车线", cat: "transit", catLabel: "交通节点", lng: -122.4080, lat: 37.7844, story: "世界上仅存的手工操作坡地缆车系统" },
        { name: "亨廷顿公园", cat: "park", catLabel: "公园绿地", lng: -122.4122, lat: 37.7920, story: "诺布山顶小广场 / 格雷斯大教堂正对绿荫" }
      ]
    },
    {
      id: "zurich",
      name: "苏黎世 河谷",
      city: "Zurich",
      state: "Zurich",
      countryCode: "CH",
      lng: 8.5417,
      lat: 47.3724,
      zoom: 15.1,
      radiusKm: 50,
      isMountainous: true,
      regionTag: "阿尔卑斯 利马特河",
      epithet: "冰川湖畔精密测绘 / 双塔教堂与山谷等高线",
      paletteName: "冰川青 / 石灰岩",
      accentDark: "#84c0dc",
      accentDark2: "#b6c5d4",
      accentLight: "#367898",
      accentLight2: "#5d6e7e",
      keywords: ["苏黎世", "瑞士", "zurich", "zürich", "switzerland"],
      landmarks: [
        { name: "苏黎世大教堂", cat: "heritage", catLabel: "历史名作", lng: 8.5441, lat: 47.3701, story: "罗马式双塔河岸剪影 / 老城东岸视觉锚点" },
        { name: "苏黎世联邦理工 ETH", cat: "culture", catLabel: "人文街区", lng: 8.5476, lat: 47.3764, story: "山坡露台俯瞰利马特河谷 / 科学圣殿" },
        { name: "林登霍夫山坡", cat: "park", catLabel: "公园绿地", lng: 8.5409, lat: 47.3730, story: "古罗马堡垒遗址林荫台地 / 老城观景平台" },
        { name: "苏黎世中央车站 HB", cat: "transit", catLabel: "交通节点", lng: 8.5402, lat: 47.3779, story: "瑞士精密铁路网心脏 / 欧洲准点枢纽" }
      ]
    }
  ];

  function haversineKm(lng1, lat1, lng2, lat2) {
    var R = 6371;
    var r = Math.PI / 180;
    var dLat = (lat2 - lat1) * r;
    var dLng = (lng2 - lng1) * r;
    var a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function getRegionById(id) {
    for (var i = 0; i < REGIONS.length; i++) {
      if (REGIONS[i].id === id) return REGIONS[i];
    }
    return null;
  }

  function resolveRegion(lat, lng, placeInfo) {
    var text = (
      (placeInfo && placeInfo.city ? placeInfo.city + " " : "") +
      (placeInfo && placeInfo.state ? placeInfo.state + " " : "") +
      (placeInfo && placeInfo.label ? placeInfo.label : "")
    ).toLowerCase();

    for (var i = 0; i < REGIONS.length; i++) {
      var reg = REGIONS[i];
      for (var k = 0; k < reg.keywords.length; k++) {
        if (text && text.indexOf(reg.keywords[k].toLowerCase()) !== -1) {
          return reg;
        }
      }
    }

    var best = null;
    var bestDist = Infinity;
    for (var j = 0; j < REGIONS.length; j++) {
      var r = REGIONS[j];
      var d = haversineKm(lng, lat, r.lng, r.lat);
      if (d <= (r.radiusKm || 65) && d < bestDist) {
        bestDist = d;
        best = r;
      }
    }
    if (best) return best;

    var absLat = Math.abs(lat);
    var belt = absLat < 23.5 ? "热带季风风貌" : absLat < 35 ? "亚热带城市肌理" : absLat < 55 ? "温带地貌肌理" : "高纬冷色地貌";
    var placeTitle = (placeInfo && (placeInfo.city || placeInfo.state || placeInfo.label)) || "实时坐标视区";
    return {
      id: "generic",
      name: placeTitle,
      city: (placeInfo && placeInfo.city) || "",
      state: (placeInfo && placeInfo.state) || "",
      countryCode: (placeInfo && placeInfo.countryCode) || "",
      lng: lng,
      lat: lat,
      isMountainous: false,
      regionTag: placeTitle,
      epithet: belt + " / 拖动准星探索当地建筑轮廓与街区脉络",
      paletteName: "测绘青 / 银灰",
      accentDark: "#8ab8d8",
      accentDark2: "#95ccb4",
      accentLight: "#3b6f96",
      accentLight2: "#3f8368",
      landmarks: []
    };
  }

  /* ------------------------------------------------------------------------
     Real-Time Local Solar Phase & Sculptural 3D Lighting Calculator
     ------------------------------------------------------------------------ */
  function computeSolarPhase(lat, lng, dateObj) {
    var now = dateObj || new Date();
    var utcHours = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
    // Approximate civil timezone from longitude (China uses UTC+8 uniformly inside CN)
    var tzOffset = Math.round(lng / 15);
    if (lng >= 73 && lng <= 135 && lat >= 18 && lat <= 54) {
      tzOffset = 8;
    }
    var localHours = ((utcHours + tzOffset) % 24 + 24) % 24;
    var hh = Math.floor(localHours);
    var mm = Math.floor((localHours - hh) * 60);
    var localTime = (hh < 10 ? "0" : "") + hh + ":" + (mm < 10 ? "0" : "") + mm;

    // Solar declination and true solar hour angle
    var startOfYear = Date.UTC(now.getUTCFullYear(), 0, 0);
    var dayOfYear = Math.floor((now.getTime() - startOfYear) / 86400000);
    var declRad = (-23.44 * Math.PI / 180) * Math.cos((2 * Math.PI / 365) * (dayOfYear + 10));
    var solarHours = ((utcHours + lng / 15) % 24 + 24) % 24;
    var hourAngleRad = ((solarHours - 12) * 15) * (Math.PI / 180);
    var latRad = lat * (Math.PI / 180);

    var sinElev =
      Math.sin(latRad) * Math.sin(declRad) +
      Math.cos(latRad) * Math.cos(declRad) * Math.cos(hourAngleRad);
    sinElev = Math.max(-1, Math.min(1, sinElev));
    var elevDeg = Math.asin(sinElev) * (180 / Math.PI);

    // Sculptural azimuth sweeps smoothly across south sky during day, moonlit west-northwest at night
    var rawAzimuth = (180 + (solarHours - 12) * 14 + 360) % 360;
    var azimuth = elevDeg > -4 ? rawAzimuth : 225;
    var polar = elevDeg > 8 ? Math.max(28, Math.min(54, 64 - elevDeg * 0.6)) : 44;

    if (elevDeg >= -6 && elevDeg < 6 && solarHours < 12) {
      return {
        phase: "dawn",
        label: "拂晓",
        localTime: localTime,
        elevationDeg: Math.round(elevDeg),
        azimuth: azimuth,
        polar: 52,
        lightColorDark: "#f2c6a6",
        lightColorLight: "#ffe6d1",
        lightIntensityDark: 0.62,
        lightIntensityLight: 0.56,
        horizonDark: "rgba(56, 46, 62, 0.44)",
        horizonLight: "rgba(246, 224, 208, 0.58)"
      };
    }
    if (elevDeg >= 6 && elevDeg < 22 && solarHours < 12) {
      return {
        phase: "morning",
        label: "晨光",
        localTime: localTime,
        elevationDeg: Math.round(elevDeg),
        azimuth: azimuth,
        polar: polar,
        lightColorDark: "#f6e7cf",
        lightColorLight: "#fff8ec",
        lightIntensityDark: 0.60,
        lightIntensityLight: 0.54,
        horizonDark: "rgba(38, 46, 58, 0.42)",
        horizonLight: "rgba(242, 238, 228, 0.56)"
      };
    }
    if (elevDeg >= 22) {
      return {
        phase: "midday",
        label: "日照",
        localTime: localTime,
        elevationDeg: Math.round(elevDeg),
        azimuth: azimuth,
        polar: polar,
        lightColorDark: "#eef3fa",
        lightColorLight: "#ffffff",
        lightIntensityDark: 0.58,
        lightIntensityLight: 0.52,
        horizonDark: "rgba(28, 36, 48, 0.42)",
        horizonLight: "rgba(238, 241, 244, 0.58)"
      };
    }
    if (elevDeg >= 4 && elevDeg < 22 && solarHours >= 12) {
      return {
        phase: "golden",
        label: "鎏金时刻",
        localTime: localTime,
        elevationDeg: Math.round(elevDeg),
        azimuth: azimuth,
        polar: 50,
        lightColorDark: "#f4c88c",
        lightColorLight: "#ffe4be",
        lightIntensityDark: 0.66,
        lightIntensityLight: 0.58,
        horizonDark: "rgba(64, 46, 36, 0.46)",
        horizonLight: "rgba(248, 225, 198, 0.60)"
      };
    }
    if (elevDeg >= -7 && elevDeg < 4 && solarHours >= 12) {
      return {
        phase: "dusk",
        label: "暮色",
        localTime: localTime,
        elevationDeg: Math.round(elevDeg),
        azimuth: 245,
        polar: 52,
        lightColorDark: "#d8a8b8",
        lightColorLight: "#eedde6",
        lightIntensityDark: 0.60,
        lightIntensityLight: 0.54,
        horizonDark: "rgba(44, 34, 54, 0.48)",
        horizonLight: "rgba(232, 224, 236, 0.58)"
      };
    }

    return {
      phase: "night",
      label: "夜幕",
      localTime: localTime,
      elevationDeg: Math.round(elevDeg),
      azimuth: 222,
      polar: 46,
      lightColorDark: "#dcebff",
      lightColorLight: "#eef2f8",
      lightIntensityDark: 0.78,
      lightIntensityLight: 0.54,
      horizonDark: "rgba(18, 25, 38, 0.42)",
      horizonLight: "rgba(228, 231, 238, 0.52)"
    };
  }

  return {
    REGIONS: REGIONS,
    getRegionById: getRegionById,
    resolveRegion: resolveRegion,
    computeSolarPhase: computeSolarPhase
  };
})();

/* ==========================================================================
   TOPOGRAPHICA II — Global Country & Province Architecture / Culture Atlas
   Provides rich curated landmarks, architecture, culture & drill-down detail
   for China provinces and 30+ countries worldwide (so "周边" is NEVER empty
   anywhere on Earth), random /tp @r teleport pool, regional palette, and
   real-time astronomical solar lighting.
   ========================================================================== */

window.TopoCulture = (function () {
  "use strict";

  // Regional & National Curated Atlas (Country / Province -> Landmarks + Drill-down Details)
  var ATLAS = [
    {
      id: "henan",
      title: "河南",
      subtitle: "中原商都与黄河文脉",
      countryCode: "CN",
      lng: 113.6885,
      lat: 34.7690,
      isMountainous: false,
      accentDark: "#dbb76e",
      accentLight: "#9f7527",
      keywords: ["河南", "郑州", "金水", "郑东", "荥阳", "洛阳", "开封", "安阳", "南阳", "许昌", "新乡", "焦作", "henan", "honan", "zhengzhou"],
      places: [
        {
          name: "千玺广场 (大玉米)",
          cat: "landmark",
          catLabel: "现代建筑",
          city: "郑州",
          lng: 113.721123,
          lat: 34.771927,
          summary: "280m 嵩岳寺塔意象超高层，郑东如意湖天际线核心",
          detail: "主楼建筑轮廓致敬登封北魏嵩岳寺塔，以圆柱形退台与铝合金遮阳格栅勾勒出极高辨识度的夜间塔身剪影，矗立于郑东新区如意湖北岸。",
          subspots: [
            { name: "如意湖滨水环道", lng: 113.7196, lat: 34.7706 },
            { name: "郑州国际会展中心", lng: 113.7224, lat: 34.7690 },
            { name: "河南艺术中心", lng: 113.717973, lat: 34.771547 }
          ]
        },
        {
          name: "河南博物院",
          cat: "culture",
          catLabel: "文博人文",
          city: "郑州",
          lng: 113.665993,
          lat: 34.789288,
          summary: "中原文明主殿，馆藏贾湖骨笛、莲鹤方壶与妇好鸮尊",
          detail: "主展馆取意登封元代观星台覆斗造型，系统呈现从裴李岗、仰韶、二里头夏商周至汉唐宋的中原礼乐与青铜文明。",
          subspots: [
            { name: "主展馆中庭", lng: 113.665993, lat: 34.789288 },
            { name: "文保中心与绿荫广场", lng: 113.6656, lat: 34.7878 }
          ]
        },
        {
          name: "二七纪念塔",
          cat: "landmark",
          catLabel: "历史地标",
          city: "郑州",
          lng: 113.660400,
          lat: 34.753335,
          summary: "1971年双身并联式仿古联体塔，郑州老城精神原点",
          detail: "全高 63 米的 14 层双塔并联结构，顶部配有报时钟楼与传统挑檐，见证京汉铁路百年记忆与郑州近代铁路枢纽崛起。",
          subspots: [
            { name: "德化百年老街", lng: 113.6596, lat: 34.7505 },
            { name: "二七广场中心", lng: 113.660400, lat: 34.753335 }
          ]
        },
        {
          name: "郑州商代都城遗址",
          cat: "culture",
          catLabel: "历史遗迹",
          city: "郑州",
          lng: 113.6889,
          lat: 34.7491,
          summary: "3600年前早商王都夯土城垣，中国古都叠压奇观",
          detail: "周长近 7 公里的商代夯土城墙绵延于现代市中心街巷之中，墙基之下与现代城廓重叠三千余年从未中断。",
          subspots: [
            { name: "商都遗址博物院", lng: 113.6894, lat: 34.7480 },
            { name: "东南城垣遗址公园", lng: 113.6942, lat: 34.7445 }
          ]
        },
        {
          name: "郑州记忆油化厂创意园",
          cat: "culture",
          catLabel: "工业人文",
          city: "郑州",
          lng: 113.6556,
          lat: 34.7785,
          summary: "1952年苏式红砖老厂房活化，老工业风貌与城市夜市",
          detail: "保留完整红砖锯齿屋顶车间、老烟囱与储油罐结构，如今聚集独立书店、手作工坊与中原风味夜集。",
          subspots: [
            { name: "红砖礼堂与烟囱广场", lng: 113.6556, lat: 34.7785 }
          ]
        },
        {
          name: "龙门石窟",
          cat: "culture",
          catLabel: "世界遗产",
          city: "洛阳",
          lng: 112.4697,
          lat: 34.5558,
          summary: "伊河两岸绵延千米的北魏至盛唐石刻艺术长廊",
          detail: "跨越四百余年开凿的 2300 余座窟龛依山临水而建，奉先寺卢舍那大佛雕像代表盛唐雕塑美学的巅峰。",
          subspots: [
            { name: "西山奉先寺", lng: 112.4694, lat: 34.5546 },
            { name: "伊水漫水桥观景台", lng: 112.4730, lat: 34.5552 }
          ]
        },
        {
          name: "少林寺与嵩山中岳",
          cat: "culture",
          catLabel: "名山古刹",
          city: "登封",
          lng: 112.9414,
          lat: 34.5082,
          summary: "嵩山少室山腹地禅宗祖庭，塔林与古刹群落",
          detail: "背靠五乳峰的古建筑群与现存 240 余座历代砖石墓塔组成的塔林，完整保留唐宋元明清各朝建筑形制。",
          subspots: [
            { name: "少林塔林", lng: 112.9368, lat: 34.5065 },
            { name: "嵩岳寺北魏砖塔", lng: 113.0161, lat: 34.5015 }
          ]
        },
        {
          name: "开封清明上河园与铁塔",
          cat: "culture",
          catLabel: "宋韵古城",
          city: "开封",
          lng: 114.3422,
          lat: 34.8124,
          summary: "北宋东京汴梁水系格局与千年琉璃八角铁塔",
          detail: "开封仍保留城摞城的水城肌理与北宋皇祐元年所建的开宝寺琉璃砖塔，展现东京梦华录中的水岸城市生活。",
          subspots: [
            { name: "开封北宋铁塔", lng: 114.3645, lat: 34.8168 },
            { name: "龙亭湖水面", lng: 114.3465, lat: 34.8108 }
          ]
        }
      ]
    },
    {
      id: "beijing",
      title: "北京",
      subtitle: "壮美中轴与胡同棋盘",
      countryCode: "CN",
      lng: 116.3972,
      lat: 39.9219,
      isMountainous: false,
      accentDark: "#dc8272",
      accentLight: "#a64538",
      keywords: ["北京", "故宫", "朝阳", "海淀", "东城", "西城", "beijing"],
      places: [
        { name: "故宫与角楼", cat: "landmark", catLabel: "世界遗产", city: "北京", lng: 116.3970, lat: 39.9163, summary: "明清皇家宫殿中轴核心，九梁十八柱角楼倒影护城河", detail: "占地 72 万平方米的木构建筑群严格沿南北中轴展开，西北角楼与筒子河构成北京最具辨识度的古建几何剪影。", subspots: [{ name: "西北角楼", lng: 116.3924, lat: 39.9217 }, { name: "景山万春亭", lng: 116.3968, lat: 39.9242 }] },
        { name: "北京鼓楼与什刹海", cat: "culture", catLabel: "胡同人文", city: "北京", lng: 116.3958, lat: 39.9403, summary: "元明清报时中心与大运河北端水巷胡同", detail: "红墙灰瓦的钟鼓楼统领旧城北端天际线，周边烟袋斜街、银锭桥与胡同院落保留最地道的京味慢生活。", subspots: [{ name: "银锭桥", lng: 116.3940, lat: 39.9396 }, { name: "钟楼广场", lng: 116.3958, lat: 39.9422 }] },
        { name: "天坛祈年殿", cat: "landmark", catLabel: "古典建筑", city: "北京", lng: 116.4128, lat: 39.8837, summary: "三重蓝琉璃攒尖顶，天圆地方祭天礼制杰作", detail: "以 28 根楠木柱隐喻四季、十二月与二十八宿，整座建筑不用一根大梁长檩，是中国古代木构力学与宇宙观的典范。", subspots: [{ name: "回音壁与圜丘", lng: 116.4128, lat: 39.8780 }] },
        { name: "国家大剧院", cat: "landmark", catLabel: "现代建筑", city: "北京", lng: 116.3895, lat: 39.9052, summary: "保罗安德鲁钛金属玻璃壳体，漂浮于人工湖面之上", detail: "半椭球体外壳由 18000 余块钛金属板与玻璃幕墙拼合，通过水下长廊步入剧场大厅，与传统红墙形成戏剧对照。", subspots: [{ name: "北侧人工湖倒影", lng: 116.3895, lat: 39.9065 }] }
      ]
    },
    {
      id: "shanghai",
      title: "上海",
      subtitle: "江湾摩天与梧桐街区",
      countryCode: "CN",
      lng: 121.5016,
      lat: 31.2369,
      isMountainous: false,
      accentDark: "#78bfa9",
      accentLight: "#337e6b",
      keywords: ["上海", "陆家嘴", "外滩", "浦东", "黄浦", "徐汇", "静安", "shanghai"],
      places: [
        { name: "上海中心大厦", cat: "landmark", catLabel: "超高层建筑", city: "上海", lng: 121.5056, lat: 31.2335, summary: "632m 螺旋双层玻璃幕墙，中国最高摩天大楼", detail: "建筑外形自下而上每层旋转约 1 度以削减 24% 风荷载，内部由 9 个空中花园垂直叠加构成垂直城市。", subspots: [{ name: "金茂大厦", lng: 121.5057, lat: 31.2353 }, { name: "陆家嘴中心绿地", lng: 121.5021, lat: 31.2382 }] },
        { name: "外滩万国建筑群", cat: "culture", catLabel: "历史风貌", city: "上海", lng: 121.4905, lat: 31.2404, summary: "黄浦江西岸 1.5 公里新古典与装饰艺术建筑长廊", detail: "以和平饭店绿色铜顶与海关大楼钟楼为轴，串联起近百年远东金融史与江岸步行长廊。", subspots: [{ name: "外白渡桥", lng: 121.4912, lat: 31.2443 }, { name: "浦东美术馆镜厅", lng: 121.4959, lat: 31.2397 }] },
        { name: "武康大楼与衡复风貌区", cat: "culture", catLabel: "梧桐人文", city: "上海", lng: 121.4375, lat: 31.2063, summary: "邬达克 1924 年船形红砖公寓，法国梧桐街角地标", detail: "坐落于五岔路口的锐角楔形地块上，法式文艺复兴立面配连续骑楼，周边延伸出老洋房与独立咖啡馆街网。", subspots: [{ name: "安福路街区", lng: 121.4418, lat: 31.2136 }] }
      ]
    },
    {
      id: "hongkong",
      title: "香港",
      subtitle: "维港群峰与高密立体都市",
      countryCode: "HK",
      lng: 114.1588,
      lat: 22.2819,
      isMountainous: true,
      accentDark: "#6cc0df",
      accentLight: "#2c7fa0",
      keywords: ["香港", "中环", "维港", "九龙", "尖沙咀", "hong kong", "kowloon"],
      places: [
        { name: "中银大厦 (贝聿铭)", cat: "landmark", catLabel: "现代建筑", city: "香港", lng: 114.1615, lat: 22.2793, summary: "竹节几何玻璃棱面塔楼，香港最经典结构美学地标", detail: "由四个不同高度的三角棱柱逐级收分而成，斜交钢架外露于银灰玻璃幕墙，抗台风且极具雕塑力量感。", subspots: [{ name: "香港公园茶具文物馆", lng: 114.1611, lat: 22.2772 }] },
        { name: "大馆当代美术馆", cat: "culture", catLabel: "古迹活化", city: "香港", lng: 114.1541, lat: 22.2814, summary: "16 座红砖警署与监狱古迹群结合赫尔佐格新馆", detail: "维多利亚式砖石院落与极简再生铝砖美术馆并置，在半山扶梯沿线形成极具层次的公共艺术庭院。", subspots: [{ name: "中环半山扶梯", lng: 114.1546, lat: 22.2827 }] },
        { name: "中环天星码头", cat: "transit", catLabel: "城市人文", city: "香港", lng: 114.1618, lat: 22.2872, summary: "自 1888 年起往返维多利亚港的百年绿白渡轮", detail: "以极其低廉的票价与海风木椅连接中环与尖沙咀，是感受维港两岸摩天楼群最从容的视角。", subspots: [{ name: "国际金融中心二期", lng: 114.1592, lat: 22.2855 }] },
        { name: "M+ 视觉文化博物馆", cat: "culture", catLabel: "当代艺术", city: "香港", lng: 114.1593, lat: 22.3010, summary: "西九海滨倒 T 形深绿陶瓦立面与巨型幕墙", detail: "由赫尔佐格与德梅隆设计，面朝维港的陶瓦幕墙与开阔海滨草坪构成香港最新的当代艺术聚落。", subspots: [{ name: "香港故宫文化博物馆", lng: 114.1546, lat: 22.3017 }] }
      ]
    },
    {
      id: "chongqing",
      title: "重庆",
      subtitle: "两江交汇立体山城",
      countryCode: "CN",
      lng: 106.5770,
      lat: 29.5572,
      isMountainous: true,
      accentDark: "#e2a56c",
      accentLight: "#ad692f",
      keywords: ["重庆", "渝中", "解放碑", "洪崖洞", "江北", "南岸", "chongqing"],
      places: [
        { name: "洪崖洞与千厮门大桥", cat: "culture", catLabel: "巴渝建筑", city: "重庆", lng: 106.5790, lat: 29.5622, summary: "11 层依崖叠建吊脚楼，1 楼与 11 楼皆直通城市马路", detail: "将川东山地吊脚楼形态推向极致，与斜拉红色千厮门大桥及嘉陵江江雾共同组成魔幻立体山城轮廓。", subspots: [{ name: "戴家巷崖壁步道", lng: 106.5762, lat: 29.5618 }] },
        { name: "长江索道", cat: "transit", catLabel: "山城交通", city: "重庆", lng: 106.5872, lat: 29.5561, summary: "横跨长江 1166 米的空中公共巴士", detail: "建于 1987 年，连接渝中半岛与南岸龙门浩，是重庆人日常通勤与俯瞰两江立体高差的活化石。", subspots: [{ name: "来福士朝天扬帆", lng: 106.5868, lat: 29.5661 }] },
        { name: "李子坝穿楼轻轨", cat: "landmark", catLabel: "立体奇观", city: "重庆", lng: 106.5370, lat: 29.5553, summary: "轨道交通 2 号线直接穿过 19 层居民楼中段", detail: "楼体与轻轨桥梁采用完全分离的独立承重与降噪结构，成为山城向垂直空间借路的标志性建筑工程。", subspots: [{ name: "鹅岭二厂文创园", lng: 106.5396, lat: 29.5529 }] }
      ]
    },
    {
      id: "sichuan",
      title: "四川",
      subtitle: "天府茶巷与川西山水",
      countryCode: "CN",
      lng: 104.0789,
      lat: 30.6542,
      isMountainous: false,
      accentDark: "#7ec69e",
      accentLight: "#33845a",
      keywords: ["四川", "成都", "锦江", "武侯", "青羊", "乐山", "都江堰", "sichuan", "chengdu"],
      places: [
        { name: "大慈寺与太古里", cat: "culture", catLabel: "古今街区", city: "成都", lng: 104.0835, lat: 30.6524, summary: "唐代古刹环绕川西青瓦坡顶低密里弄", detail: "保留六座清末民初院落并围绕千年大慈寺展开开放式青瓦街巷，把成都传统的慢节奏院落尺度和当代商业结合。", subspots: [{ name: "安顺廊桥", lng: 104.0884, lat: 30.6421 }] },
        { name: "鹤鸣茶社与人民公园", cat: "culture", catLabel: "市井人文", city: "成都", lng: 104.0566, lat: 30.6562, summary: "百年竹椅盖碗茶与川西园林慢生活坐标", detail: "始于 1923 年的露天茶馆群落紧邻池塘假山，采耳、铜壶冲茶与闲谈是成都最具温度的公共空间切片。", subspots: [{ name: "宽窄巷子", lng: 104.0531, lat: 30.6635 }] },
        { name: "都江堰水利工程", cat: "landmark", catLabel: "世界遗产", city: "都江堰", lng: 103.6108, lat: 31.0005, summary: "两千两百年无坝引水典范，至今仍在灌溉成都平原", detail: "鱼嘴分水堤、飞沙堰溢洪道与宝瓶口引水口三者精妙协作，顺应岷江水势自动分沙泄洪。", subspots: [{ name: "南桥夜景", lng: 103.6147, lat: 30.9963 }] }
      ]
    },
    {
      id: "shaanxi",
      title: "陕西",
      subtitle: "关中棋盘与十三朝古都",
      countryCode: "CN",
      lng: 108.9470,
      lat: 34.2594,
      isMountainous: false,
      accentDark: "#d8a86e",
      accentLight: "#9c6d31",
      keywords: ["陕西", "西安", "长安", "碑林", "雁塔", "咸阳", "shaanxi", "xian"],
      places: [
        { name: "西安明城墙与永宁门", cat: "landmark", catLabel: "古代城防", city: "西安", lng: 108.9469, lat: 34.2512, summary: "13.7 公里保存最完整的中国古代大型矩形城垣", detail: "明初在唐长安皇城基础上扩建，集护城河、吊桥、瓮城、箭楼与角楼于一体，至今仍是西安方正街网的骨架。", subspots: [{ name: "西安钟楼", lng: 108.9470, lat: 34.2594 }, { name: "碑林博物馆", lng: 108.9532, lat: 34.2537 }] },
        { name: "大雁塔与大唐不夜城", cat: "culture", catLabel: "唐风建筑", city: "西安", lng: 108.9642, lat: 34.2194, summary: "玄奘主持修建的七层方形楼阁式唐代砖塔", detail: "简练挺拔的七级砖塔历千余年屹立不倒，塔身仿木结构斗拱与砖雕门楣呈现盛唐气象。", subspots: [{ name: "陕西历史博物馆", lng: 108.9553, lat: 34.2242 }] }
      ]
    },
    {
      id: "guangdong",
      title: "广东",
      subtitle: "岭南骑楼与珠江新城",
      countryCode: "CN",
      lng: 113.3245,
      lat: 23.1065,
      isMountainous: false,
      accentDark: "#7bc2a8",
      accentLight: "#2e7f63",
      keywords: ["广东", "广州", "深圳", "佛山", "珠海", "东莞", "guangdong", "guangzhou", "shenzhen"],
      places: [
        { name: "广州塔与珠江两岸", cat: "landmark", catLabel: "现代建筑", city: "广州", lng: 113.319148, lat: 23.109015, summary: "600m 双曲面镂空钢结构塔身，新中轴珠江南岸坐标", detail: "由椭圆底面与旋转顶面拉出的轻盈纤细双曲面网壳结构，与对岸花城广场和广州大剧院隔江呼应。", subspots: [{ name: "广州大剧院 (扎哈)", lng: 113.3150, lat: 23.1188 }] },
        { name: "永庆坊与西关骑楼", cat: "culture", catLabel: "岭南人文", city: "广州", lng: 113.2412, lat: 23.1155, summary: "青砖趟栊门、满洲窗与粤剧艺术博物馆水岸街区", detail: "保留老西关麻石街巷与骑楼廊道，沿荔枝湾涌展开戏台、古宅与茶楼生活图景。", subspots: [{ name: "沙面历史建筑群", lng: 113.2422, lat: 23.1088 }] },
        { name: "深圳当代艺术与城市规划馆", cat: "landmark", catLabel: "先锋建筑", city: "深圳", lng: 114.0598, lat: 22.5489, summary: "蓝天组未来感折面金属与玻璃云朵中庭", detail: "以流线型银色金属雕塑云为核心连接两座独立展馆，体现深圳极具实验性的建筑精神。", subspots: [{ name: "莲花山顶广场", lng: 114.0587, lat: 22.5535 }] }
      ]
    },
    {
      id: "zhejiang",
      title: "浙江",
      subtitle: "西湖山水与江南宋韵",
      countryCode: "CN",
      lng: 120.1485,
      lat: 30.2465,
      isMountainous: false,
      accentDark: "#7ebdb0",
      accentLight: "#337d6f",
      keywords: ["浙江", "杭州", "宁波", "绍兴", "乌镇", "zhejiang", "hangzhou"],
      places: [
        { name: "西湖苏堤与雷峰夕照", cat: "culture", catLabel: "世界遗产", city: "杭州", lng: 120.1398, lat: 30.2370, summary: "三面云山一面城，十景水墨画卷式的城市湖泊", detail: "自白居易、苏轼疏浚筑堤以来形成的湖山城市格局，柳堤石桥与远处保俶塔、雷峰塔构成经典天际线。", subspots: [{ name: "断桥残雪", lng: 120.1514, lat: 30.2584 }, { name: "中国美术学院象山校区", lng: 120.0758, lat: 30.1466 }] },
        { name: "宁波博物馆 (王澍)", cat: "landmark", catLabel: "普利兹克建筑", city: "宁波", lng: 121.5473, lat: 29.8165, summary: "百万块回收老砖瓦砌筑的江南瓦爿墙山形建筑", detail: "将浙东传统民居拆迁留下的青砖、缸片与竹模混凝土结合，让建筑本身成为一座承载地域记忆的雕塑山体。", subspots: [{ name: "天一阁藏书楼", lng: 121.5396, lat: 29.8726 }] }
      ]
    },
    {
      id: "jiangsu",
      title: "江苏",
      subtitle: "园林水巷与金陵文脉",
      countryCode: "CN",
      lng: 120.6295,
      lat: 31.3241,
      isMountainous: false,
      accentDark: "#82bca8",
      accentLight: "#357a64",
      keywords: ["江苏", "苏州", "南京", "无锡", "扬州", "jiangsu", "suzhou", "nanjing"],
      places: [
        { name: "苏州博物馆 (贝聿铭)", cat: "landmark", catLabel: "建筑名作", city: "苏州", lng: 120.6280, lat: 31.3237, summary: "粉墙黛瓦几何片石假山，东方园林的现代转译", detail: "贝聿铭晚年封山之作，以深灰花岗岩代替传统小青瓦，在光影格栅与水庭之间把苏州园林几何化。", subspots: [{ name: "拙政园", lng: 120.6295, lat: 31.3241 }, { name: "平江路水巷", lng: 120.6345, lat: 31.3168 }] },
        { name: "南京明城墙与先锋书店", cat: "culture", catLabel: "金陵人文", city: "南京", lng: 118.7785, lat: 32.0492, summary: "六百年紫金山玄武湖城垣与地下防空洞独立书店", detail: "依山就势蜿蜒的明代城砖墙与梧桐遮荫的颐和路公馆区，勾勒出厚重而温润的金陵底色。", subspots: [{ name: "中山陵音乐台", lng: 118.8548, lat: 32.0575 }] }
      ]
    },
    {
      id: "japan",
      title: "日本",
      subtitle: "精密街区与传统木构美学",
      countryCode: "JP",
      lng: 139.7016,
      lat: 35.6595,
      isMountainous: false,
      accentDark: "#8fa6df",
      accentLight: "#4963a2",
      keywords: ["日本", "东京", "涩谷", "大阪", "京都", "横滨", "北海道", "japan", "tokyo", "kyoto", "osaka"],
      places: [
        { name: "SHIBUYA SKY 与涩谷十字口", cat: "landmark", catLabel: "都市坐标", city: "东京", lng: 139.7022, lat: 35.6584, summary: "229m 露天屋顶剧场，俯瞰东京轨道脉络与人潮交汇", detail: "站前全向十字路口每次绿灯汇聚数千行人，从屋顶玻璃平台可远眺明治神宫绿海与晴日富士山轮廓。", subspots: [{ name: "代代木公园与明治神宫", lng: 139.6949, lat: 35.6717 }, { name: "宫下公园", lng: 139.7020, lat: 35.6620 }] },
        { name: "京都清水寺与三年坂", cat: "culture", catLabel: "世界遗产", city: "京都", lng: 135.7850, lat: 34.9949, summary: "悬空 13 米无钉纯木构舞台与东山町屋石板坡道", detail: "139 根榉木巨柱以传统榫卯支撑起宏伟正殿舞台，山下二年坂三年坂完整保存江户风貌木格窗茶屋。", subspots: [{ name: "鸭川三条水岸", lng: 135.7717, lat: 35.0090 }] },
        { name: "直岛地中美术馆 (安藤忠雄)", cat: "landmark", catLabel: "建筑名作", city: "香川", lng: 133.9857, lat: 34.4494, summary: "埋入濑户内海山丘之下的清水混凝土光影美术馆", detail: "为不破坏海岛天际线，整座建筑隐藏于地下，仅凭精确切割的天井自然光映照莫奈睡莲与詹姆斯图瑞尔光空间。", subspots: [{ name: "直岛黄南瓜栈桥", lng: 133.9964, lat: 34.4446 }] }
      ]
    },
    {
      id: "brazil",
      title: "巴西",
      subtitle: "热带现代主义与雨林海岸",
      countryCode: "BR",
      lng: -47.8825,
      lat: -15.7942,
      isMountainous: false,
      accentDark: "#7bc99a",
      accentLight: "#2c8252",
      keywords: ["巴西", "里约", "圣保罗", "巴西利亚", "亚马逊", "amazonas", "brazil", "brasil", "rio", "são paulo", "sao gabriel"],
      places: [
        { name: "巴西利亚大教堂 (尼迈耶)", cat: "landmark", catLabel: "现代主义遗产", city: "巴西利亚", lng: -47.8755, lat: -15.7983, summary: "16 根双曲混凝土肋柱如向天空张开的白色王冠", detail: "建筑大师奥斯卡尼迈耶的代表作，阳光穿透巨大蓝白彩绘玻璃倾泻进下沉式圣殿，体现巴西热带现代主义的诗意轻盈。", subspots: [{ name: "三权广场与国会大厦", lng: -47.8641, lat: -15.7997 }] },
        { name: "救世基督像与面包山", cat: "landmark", catLabel: "海湾地标", city: "里约热内卢", lng: -43.2105, lat: -22.9519, summary: "科尔科瓦多山顶 38m 装饰艺术雕像，俯瞰瓜纳巴拉湾", detail: "高耸于雨林覆盖的花岗岩峰顶，将科帕卡巴纳海滩弧线、泻湖与山城立体地貌尽收眼底。", subspots: [{ name: "明日博物馆 (卡拉特拉瓦)", lng: -43.1795, lat: -22.8939 }, { name: "科帕卡巴纳海滨步道", lng: -43.1822, lat: -22.9711 }] },
        { name: "圣保罗艺术博物馆 MASP", cat: "culture", catLabel: "先锋建筑", city: "圣保罗", lng: -46.6559, lat: -23.5614, summary: "莉娜博巴尔迪 74 米无柱悬空红柱玻璃盒", detail: "整座博物馆仅由四根醒目红色混凝土巨柱架空，下方留出 70 余米开阔公共广场，馆内画作悬挂于透明水晶画架之上。", subspots: [{ name: "伊比拉布埃拉公园", lng: -46.6576, lat: -23.5874 }] },
        { name: "玛瑙斯亚马逊歌剧院", cat: "culture", catLabel: "雨林传奇", city: "玛瑙斯", lng: -60.0234, lat: -3.1303, summary: "热带雨林心脏地带的 19 世纪彩色瓷砖圆顶剧院", detail: "1896 年橡胶繁荣时期的奇迹建筑，穹顶由 36000 片法国彩釉瓷砖拼出巴西国旗色彩，至今仍在亚马逊河畔奏响交响乐。", subspots: [{ name: "黑河与索利蒙伊斯河交汇", lng: -59.9036, lat: -3.1361 }] }
      ]
    },
    {
      id: "argentina",
      title: "阿根廷",
      subtitle: "南美探戈之都与安第斯高原",
      countryCode: "AR",
      lng: -58.3816,
      lat: -34.6037,
      isMountainous: false,
      accentDark: "#7ab8dc",
      accentLight: "#30739c",
      keywords: ["阿根廷", "布宜诺斯艾利斯", "圣路易斯", "门多萨", "巴塔哥尼亚", "argentina", "buenos aires", "san luis", "mendoza"],
      places: [
        { name: "雅典人书店 (El Ateneo)", cat: "culture", catLabel: "空间名作", city: "布宜诺斯艾利斯", lng: -58.3943, lat: -34.5960, summary: "1919 年华丽大剧院改造而成的全球最美书店之一", detail: "保留镀金包厢、穹顶壁画与深红天鹅绒幕布，原舞台化身咖啡阅读区，被誉为南美巴黎的文化心脏。", subspots: [{ name: "科隆大剧院", lng: -58.3831, lat: -34.6011 }, { name: "方尖碑七九大道", lng: -58.3816, lat: -34.6037 }] },
        { name: "拉博卡彩色铁皮街区", cat: "culture", catLabel: "探戈人文", city: "布宜诺斯艾利斯", lng: -58.3627, lat: -34.6394, summary: "造船漆绘就的明快街头画廊与探戈发源地", detail: "早期意大利移民用码头剩余船漆涂刷波纹铁皮屋，如今卡米尼托步行街满是街头探戈舞者与色彩建筑。", subspots: [{ name: "女人桥 (卡拉特拉瓦)", lng: -58.3649, lat: -34.6079 }] },
        { name: "莫雷诺冰川与巴塔哥尼亚", cat: "park", catLabel: "自然奇观", city: "圣克鲁斯", lng: -73.0497, lat: -50.4957, summary: "安第斯南端仍在缓慢推进的 60 米高蓝冰冰墙", detail: "世界上少数仍在推进中的活冰川，湖畔栈道可近距离听见冰川崩裂沉入阿根廷湖的雷鸣回响。", subspots: [{ name: "菲茨罗伊峰徒步镇", lng: -72.8863, lat: -49.3315 }] }
      ]
    },
    {
      id: "switzerland",
      title: "瑞士",
      subtitle: "阿尔卑斯河谷与精密建筑",
      countryCode: "CH",
      lng: 8.5417,
      lat: 47.3724,
      isMountainous: true,
      accentDark: "#84c0dc",
      accentLight: "#367898",
      keywords: ["瑞士", "苏黎世", "日内瓦", "巴塞尔", "卢塞恩", "伯尔尼", "switzerland", "zurich", "zürich", "geneva", "basel"],
      places: [
        { name: "苏黎世大教堂与利马特河", cat: "landmark", catLabel: "历史名作", city: "苏黎世", lng: 8.5441, lat: 47.3701, summary: "罗马式双塔河岸剪影与贾科梅蒂彩绘玻璃窗", detail: "双塔雄踞利马特河东岸，与对岸圣母大教堂夏加尔花窗及林登霍夫高地共同构成极精密的中世纪河谷轮廓。", subspots: [{ name: "苏黎世联邦理工 ETH 露台", lng: 8.5476, lat: 47.3764 }, { name: "林登霍夫山坡", lng: 8.5409, lat: 47.3730 }] },
        { name: "瓦尔斯温泉浴场 (卒姆托)", cat: "landmark", catLabel: "普利兹克建筑", city: "格劳宾登", lng: 9.1806, lat: 46.6219, summary: "6 万块当地片麻岩叠砌的阿尔卑斯山谷静谧石室", detail: "彼得卒姆托以极简光线缝隙、石材肌理与不同水温的声学空间，打造出近乎神圣的山谷感官建筑。", subspots: [{ name: "瓦尔斯山谷村落", lng: 9.1803, lat: 46.6176 }] },
        { name: "洛桑劳力士学习中心 (SANAA)", cat: "landmark", catLabel: "先锋建筑", city: "洛桑", lng: 6.5682, lat: 46.5183, summary: "无隔墙起伏混凝土波浪与 14 个采光庭院", detail: "妹岛和世与西泽立卫将图书馆、咖啡馆与学习坡道融为一片连绵的白色地形，人们像在山坡上一样自由阅读。", subspots: [{ name: "日内瓦湖岸", lng: 6.5780, lat: 46.5145 }] }
      ]
    },
    {
      id: "usa",
      title: "美国",
      subtitle: "海岸坡城与现代摩天实验",
      countryCode: "US",
      lng: -122.4119,
      lat: 37.7929,
      isMountainous: true,
      accentDark: "#e08e6d",
      accentLight: "#b45937",
      keywords: ["美国", "旧金山", "纽约", "洛杉矶", "芝加哥", "西雅图", "united states", "san francisco", "new york", "california", "los angeles"],
      places: [
        { name: "泛美金字塔与诺布山", cat: "landmark", catLabel: "现代建筑", city: "旧金山", lng: -122.4027, lat: 37.7952, summary: "260m 白色尖锥塔楼与太平洋海雾中的坡地棋盘", detail: "1972 年落成的修长锥体让阳光得以透进金融区街道，周边叮当缆车沿陡坡穿梭于维多利亚建筑与海湾之间。", subspots: [{ name: "金门大桥南岸观景", lng: -122.4783, lat: 37.8199 }, { name: "科伊特塔", lng: -122.4058, lat: 37.8024 }] },
        { name: "古根海姆博物馆 (赖特)", cat: "landmark", catLabel: "建筑名作", city: "纽约", lng: -73.9590, lat: 40.7830, summary: "曼哈顿第五大道白色倒置螺旋混凝土坡道", detail: "弗兰克劳埃德赖特打破盒式美术馆常规，观众乘电梯直达玻璃穹顶，沿螺旋坡道缓缓下行观展。", subspots: [{ name: "中央公园水库", lng: -73.9626, lat: 40.7851 }, { name: "高线空中公园", lng: -74.0048, lat: 40.7480 }] },
        { name: "迪士尼音乐厅 (盖里)", cat: "culture", catLabel: "当代建筑", city: "洛杉矶", lng: -118.2498, lat: 34.0553, summary: "如风帆起伏的哑光不锈钢曲面雕塑音乐厅", detail: "弗兰克盖里的代表作，内部声学木质大厅如船体般温暖包裹乐团与观众。", subspots: [{ name: "布罗德美术馆", lng: -118.2505, lat: 34.0544 }] }
      ]
    },
    {
      id: "france",
      title: "法国",
      subtitle: "奥斯曼大道与塞纳河艺术轴",
      countryCode: "FR",
      lng: 2.3522,
      lat: 48.8566,
      isMountainous: false,
      accentDark: "#c9a8d8",
      accentLight: "#6f4e82",
      keywords: ["法国", "巴黎", "里昂", "马赛", "尼斯", "france", "paris"],
      places: [
        { name: "卢浮宫玻璃金字塔", cat: "culture", catLabel: "建筑与艺术", city: "巴黎", lng: 2.3358, lat: 48.8606, summary: "贝聿铭轻盈晶透几何金字塔与古典宫廷广场对话", detail: "673 块菱形与三角形玻璃构成优雅主入口，在拿破仑庭院内串联起欧洲最宏大的艺术收藏。", subspots: [{ name: "杜乐丽花园", lng: 2.3275, lat: 48.8635 }, { name: "蓬皮杜艺术中心", lng: 2.3522, lat: 48.8606 }] },
        { name: "埃菲尔铁塔与塞纳左岸", cat: "landmark", catLabel: "工程史诗", city: "巴黎", lng: 2.2945, lat: 48.8584, summary: "1889 年 330m 锻铁网格结构与左岸书摊文化", detail: "18038 个金属构件以精密桁架勾勒出工业时代的浪漫曲线，与战神广场和奥赛博物馆沿河呼应。", subspots: [{ name: "奥赛博物馆", lng: 2.3266, lat: 48.8600 }] }
      ]
    },
    {
      id: "uk",
      title: "英国",
      subtitle: "泰晤士河古今拼贴天际线",
      countryCode: "GB",
      lng: -0.1278,
      lat: 51.5074,
      isMountainous: false,
      accentDark: "#96b4cf",
      accentLight: "#446583",
      keywords: ["英国", "伦敦", "爱丁堡", "曼彻斯特", "牛津", "剑桥", "united kingdom", "london", "england", "scotland"],
      places: [
        { name: "泰特现代美术馆与千禧桥", cat: "culture", catLabel: "工业活化", city: "伦敦", lng: -0.0994, lat: 51.5076, summary: "河畔巨型发电厂涡轮大厅变身当代艺术圣殿", detail: "保留 99 米红砖大烟囱与宏伟工业尺度，由轻巧悬索千禧桥直连北岸圣保罗大教堂圆顶。", subspots: [{ name: "圣保罗大教堂", lng: -0.0984, lat: 51.5138 }, { name: "碎片大厦", lng: -0.0865, lat: 51.5045 }] },
        { name: "大英博物馆玻璃大中庭", cat: "culture", catLabel: "建筑与人文", city: "伦敦", lng: -0.1269, lat: 51.5194, summary: "诺曼福斯特 3312 块三角玻璃覆盖的欧洲最大有顶广场", detail: "流线型网壳穹顶轻覆于古典圆形阅览室四周，成为伦敦最具光影感的公共知识空间。", subspots: [{ name: "考文特花园", lng: -0.1228, lat: 51.5117 }] }
      ]
    },
    {
      id: "italy",
      title: "意大利",
      subtitle: "文艺复兴穹顶与地中海古城",
      countryCode: "IT",
      lng: 12.4964,
      lat: 41.9028,
      isMountainous: false,
      accentDark: "#dfa984",
      accentLight: "#9d613b",
      keywords: ["意大利", "罗马", "威尼斯", "佛罗伦萨", "米兰", "italy", "italia", "rome", "venice", "florence", "milan"],
      places: [
        { name: "罗马万神殿", cat: "landmark", catLabel: "建筑史诗", city: "罗马", lng: 12.4769, lat: 41.8986, summary: "近两千年跨度 43.3m 无钢筋混凝土巨型穹顶", detail: "穹顶正中 9 米圆形天窗将自然光束投入室内，随着日照在凹格穹顶缓慢移动，至今仍是建筑史的奇迹。", subspots: [{ name: "斗兽场", lng: 12.4922, lat: 41.8902 }] },
        { name: "威尼斯圣马可广场与大运河", cat: "culture", catLabel: "水城遗产", city: "威尼斯", lng: 12.3388, lat: 45.4342, summary: "无车潟湖水城、S 形大运河与拜占庭金顶教堂", detail: "400 余座桥梁连接 118 座小岛，水道与石巷构成世界上独一无二的步行与舟行城市尺度。", subspots: [{ name: "里亚托桥", lng: 12.3359, lat: 45.4380 }] }
      ]
    },
    {
      id: "germany",
      title: "德国",
      subtitle: "包豪斯理性与当代文化地标",
      countryCode: "DE",
      lng: 13.4050,
      lat: 52.5200,
      isMountainous: false,
      accentDark: "#a4b8cf",
      accentLight: "#4c627a",
      keywords: ["德国", "柏林", "慕尼黑", "汉堡", "法兰克福", "germany", "deutschland", "berlin", "munich", "hamburg"],
      places: [
        { name: "汉堡易北爱乐音乐厅", cat: "landmark", catLabel: "当代建筑", city: "汉堡", lng: 9.9841, lat: 53.5413, summary: "百年红砖港口仓库顶上生长出的玻璃波浪音乐殿堂", detail: "赫尔佐格与德梅隆在历史砖墙上方架起晶莹起伏的玻璃波峰，中层公共观景平台可 360° 俯瞰易北河港区。", subspots: [{ name: "仓库城运河街区", lng: 9.9922, lat: 53.5446 }] },
        { name: "柏林新国家美术馆 (密斯)", cat: "landmark", catLabel: "现代主义经典", city: "柏林", lng: 13.3679, lat: 52.5068, summary: "八根细柱托起 65 米见方黑色钢屋顶的极简神庙", detail: "密斯凡德罗“少即是多”的终极宣言，通透玻璃展厅与精准钢结构网格至今令人屏息。", subspots: [{ name: "勃兰登堡门", lng: 13.3777, lat: 52.5163 }] }
      ]
    },
    {
      id: "spain",
      title: "西班牙",
      subtitle: "高迪曲线与伊比利亚阳光街区",
      countryCode: "ES",
      lng: 2.1734,
      lat: 41.3851,
      isMountainous: false,
      accentDark: "#e3a67a",
      accentLight: "#a66234",
      keywords: ["西班牙", "巴塞罗那", "马德里", "毕尔巴鄂", "塞维利亚", "spain", "españa", "barcelona", "madrid"],
      places: [
        { name: "圣家堂与扩展区八角街块", cat: "landmark", catLabel: "建筑史诗", city: "巴塞罗那", lng: 2.1744, lat: 41.4036, summary: "高迪未竟百年的自然树干石柱与彩色光林教堂", detail: "内部如热带森林般分叉的石柱承受穹顶荷载，外部延伸出塞尔达规划的著名切角方形街块网格。", subspots: [{ name: "米拉之家", lng: 2.1620, lat: 41.3954 }] },
        { name: "毕尔巴鄂古根海姆博物馆", cat: "landmark", catLabel: "当代建筑", city: "毕尔巴鄂", lng: -2.9340, lat: 43.2687, summary: "钛金属曲面花瓣沿河绽放，凭一座建筑复兴整座工业城", detail: "弗兰克盖里设计的流动钛片在光线与河面倒影中随天色变幻金属光泽。", subspots: [{ name: "内维翁河岸步道", lng: -2.9310, lat: 43.2680 }] }
      ]
    },
    {
      id: "australia",
      title: "澳大利亚",
      subtitle: "南半球海湾帆影与海岸线",
      countryCode: "AU",
      lng: 151.2153,
      lat: -33.8568,
      isMountainous: false,
      accentDark: "#7ec5d6",
      accentLight: "#2f7a8c",
      keywords: ["澳大利亚", "澳洲", "悉尼", "墨尔本", "布里斯班", "australia", "sydney", "melbourne"],
      places: [
        { name: "悉尼歌剧院 (乌松)", cat: "landmark", catLabel: "世界遗产", city: "悉尼", lng: 151.2153, lat: -33.8568, summary: "三组白色球面瓷砖贝壳漂浮于悉尼港半岛尖端", detail: "所有巨大风帆壳体均切自同一几何球体表面，覆以逾百万片哑光与亮面瑞典瓷砖，在海风日光下熠熠生辉。", subspots: [{ name: "悉尼海港大桥", lng: 151.2108, lat: -33.8523 }, { name: "皇家植物园麦考利角", lng: 151.2225, lat: -33.8597 }] }
      ]
    },
    {
      id: "korea",
      title: "韩国",
      subtitle: "汉江现代流线与北村韩屋",
      countryCode: "KR",
      lng: 126.9780,
      lat: 37.5665,
      isMountainous: true,
      accentDark: "#96a8db",
      accentLight: "#4c5f94",
      keywords: ["韩国", "首尔", "釜山", "济州", "korea", "seoul", "busan"],
      places: [
        { name: "东大门设计广场 DDP", cat: "landmark", catLabel: "当代建筑", city: "首尔", lng: 127.0095, lat: 37.5665, summary: "扎哈哈迪德 45000 块异形铝板流线银色地景", detail: "无直角无立柱的连续曲面屋顶公园，夜间金属穿孔立面透出星光，成为首尔设计与夜间创意中枢。", subspots: [{ name: "北村韩屋村", lng: 126.9850, lat: 37.5826 }, { name: "清溪川水廊", lng: 126.9787, lat: 37.5691 }] }
      ]
    },
    {
      id: "singapore",
      title: "新加坡",
      subtitle: "垂直花园都市与热带绿建",
      countryCode: "SG",
      lng: 103.8591,
      lat: 1.2834,
      isMountainous: false,
      accentDark: "#79c89f",
      accentLight: "#2c7f55",
      keywords: ["新加坡", "滨海湾", "singapore"],
      places: [
        { name: "滨海湾花园与超级树", cat: "park", catLabel: "生态建筑", city: "新加坡", lng: 103.8636, lat: 1.2816, summary: "25~50m 垂直生态钢塔与无柱玻璃云雾冷室", detail: "将光伏发电、雨水收集与热带立体植物墙融于标志性超级树冠，诠释赤道花园城市的未来蓝本。", subspots: [{ name: "艺术科学博物馆莲花馆", lng: 103.8593, lat: 1.2863 }, { name: "星耀樟宜室内瀑布", lng: 103.9896, lat: 1.3602 }] }
      ]
    },
    {
      id: "egypt",
      title: "埃及",
      subtitle: "尼罗河谷与永恒几何纪念碑",
      countryCode: "EG",
      lng: 31.1342,
      lat: 29.9792,
      isMountainous: false,
      accentDark: "#dfbe78",
      accentLight: "#9d792d",
      keywords: ["埃及", "开罗", "吉萨", "卢克索", "egypt", "cairo", "giza"],
      places: [
        { name: "吉萨金字塔群与大埃及博物馆", cat: "landmark", catLabel: "人类奇迹", city: "吉萨", lng: 31.1342, lat: 29.9792, summary: "4500 年前精确对准正北的巨石几何圣殿", detail: "胡夫金字塔与狮身人面像矗立于尼罗河西岸沙漠边缘，与最新落成的三角透光石材大埃及博物馆隔沙相望。", subspots: [{ name: "狮身人面像", lng: 31.1376, lat: 29.9753 }] }
      ]
    },
    {
      id: "iceland",
      title: "冰岛",
      subtitle: "北大西洋火山玄武岩与极光",
      countryCode: "IS",
      lng: -21.9426,
      lat: 64.1466,
      isMountainous: true,
      accentDark: "#7ec8dc",
      accentLight: "#2f768c",
      keywords: ["冰岛", "雷克雅未克", "iceland", "reykjavik"],
      places: [
        { name: "哈帕音乐厅与哈尔格林姆斯教堂", cat: "landmark", catLabel: "北欧建筑", city: "雷克雅未克", lng: -21.9325, lat: 64.1504, summary: "奥拉维尔埃利亚松玄武岩晶体玻璃幕墙临海音乐厅", detail: "外立面致敬冰岛火山柱状玄武岩地貌，随极地天色折射出冰蓝、琥珀与极光色彩。", subspots: [{ name: "哈尔格林姆斯大教堂", lng: -21.9266, lat: 64.1417 }] }
      ]
    },
    {
      id: "peru",
      title: "秘鲁",
      subtitle: "安第斯云端石城与印加古道",
      countryCode: "PE",
      lng: -72.5450,
      lat: -13.1631,
      isMountainous: true,
      accentDark: "#c7b278",
      accentLight: "#877135",
      keywords: ["秘鲁", "利马", "库斯科", "马丘比丘", "peru", "lima", "cusco"],
      places: [
        { name: "马丘比丘云端古城", cat: "culture", catLabel: "世界遗产", city: "库斯科", lng: -72.5450, lat: -13.1631, summary: "海拔 2430m 安第斯山脊无灰浆精密干砌石城", detail: "15 世纪印加帝国建于乌鲁班巴河峡谷绝壁之上，石块间严丝合缝且与梯田天文观测点浑然一体。", subspots: [{ name: "库斯科武器广场", lng: -71.9785, lat: -13.5168 }] }
      ]
    }
  ];

  // Curated exciting pool for Minecraft /tp @r (Random Teleport!)
  var RANDOM_DESTINATIONS = [
    { name: "郑州 千玺广场 (大玉米)", lng: 113.721123, lat: 34.771927, zoom: 15.8 },
    { name: "香港 中环维港", lng: 114.1588, lat: 22.2819, zoom: 15.3 },
    { name: "东京 涩谷交叉口", lng: 139.7016, lat: 35.6595, zoom: 15.5 },
    { name: "京都 清水寺东山", lng: 135.7850, lat: 34.9949, zoom: 15.4 },
    { name: "上海 陆家嘴江湾", lng: 121.5016, lat: 31.2369, zoom: 15.3 },
    { name: "重庆 洪崖洞两江", lng: 106.5790, lat: 29.5622, zoom: 15.3 },
    { name: "北京 紫禁城角楼", lng: 116.3924, lat: 39.9217, zoom: 15.3 },
    { name: "苏州 贝聿铭博物馆", lng: 120.6280, lat: 31.3237, zoom: 15.6 },
    { name: "巴黎 卢浮宫与塞纳河", lng: 2.3358, lat: 48.8606, zoom: 15.4 },
    { name: "威尼斯 圣马可水城", lng: 12.3388, lat: 45.4342, zoom: 15.4 },
    { name: "巴塞罗那 圣家堂八角街网", lng: 2.1744, lat: 41.4036, zoom: 15.4 },
    { name: "纽约 曼哈顿中央公园", lng: -73.9654, lat: 40.7829, zoom: 15.1 },
    { name: "旧金山 诺布山与金融区", lng: -122.4027, lat: 37.7952, zoom: 15.3 },
    { name: "苏黎世 利马特河谷", lng: 8.5417, lat: 47.3724, zoom: 15.3 },
    { name: "伦敦 泰特现代与泰晤士河", lng: -0.0994, lat: 51.5076, zoom: 15.3 },
    { name: "悉尼 歌剧院海湾", lng: 151.2153, lat: -33.8568, zoom: 15.4 },
    { name: "新加坡 滨海湾花园", lng: 103.8636, lat: 1.2816, zoom: 15.3 },
    { name: "里约热内卢 瓜纳巴拉湾", lng: -43.2105, lat: -22.9519, zoom: 14.5 },
    { name: "布宜诺斯艾利斯 雅典人书店", lng: -58.3943, lat: -34.5960, zoom: 15.3 },
    { name: "吉萨 金字塔高原", lng: 31.1342, lat: 29.9792, zoom: 15.0 },
    { name: "雷克雅未克 哈帕港湾", lng: -21.9325, lat: 64.1504, zoom: 15.2 },
    { name: "汉堡 易北爱乐港区", lng: 9.9841, lat: 53.5413, zoom: 15.3 },
    { name: "首尔 东大门 DDP", lng: 127.0095, lat: 37.5665, zoom: 15.4 },
    { name: "西安 明城墙钟楼", lng: 108.9470, lat: 34.2594, zoom: 15.3 }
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

  function resolveRegion(lat, lng, placeInfo) {
    var text = (
      (placeInfo && placeInfo.country ? placeInfo.country + " " : "") +
      (placeInfo && placeInfo.state ? placeInfo.state + " " : "") +
      (placeInfo && placeInfo.city ? placeInfo.city + " " : "") +
      (placeInfo && placeInfo.label ? placeInfo.label : "")
    ).toLowerCase();
    var cc = ((placeInfo && placeInfo.countryCode) || "").toUpperCase();

    // 1. Keyword match (most accurate for provinces & countries)
    for (var i = 0; i < ATLAS.length; i++) {
      var a = ATLAS[i];
      for (var k = 0; k < a.keywords.length; k++) {
        if (text && text.indexOf(a.keywords[k].toLowerCase()) !== -1) {
          return a;
        }
      }
    }

    // 2. Country code match (for foreign nations like BR, AR, JP, FR, etc.)
    if (cc && cc !== "CN") {
      for (var c = 0; c < ATLAS.length; c++) {
        if (ATLAS[c].countryCode === cc) return ATLAS[c];
      }
    }

    // 3. Nearest atlas region by geographic distance (ensures EVERY coordinate on Earth gets rich context)
    var nearest = ATLAS[0];
    var bestDist = Infinity;
    for (var j = 0; j < ATLAS.length; j++) {
      var d = haversineKm(lng, lat, ATLAS[j].lng, ATLAS[j].lat);
      if (d < bestDist) {
        bestDist = d;
        nearest = ATLAS[j];
      }
    }

    // Within 650km, bind directly to that province/country atlas; further away, return nearest macro region with dynamic title
    if (bestDist <= 650) return nearest;
    var dynTitle = (placeInfo && (placeInfo.state || placeInfo.country || placeInfo.city)) || nearest.title;
    return {
      id: nearest.id,
      title: dynTitle,
      subtitle: nearest.subtitle,
      countryCode: cc || nearest.countryCode,
      lng: lng,
      lat: lat,
      isMountainous: false,
      accentDark: nearest.accentDark,
      accentLight: nearest.accentLight,
      places: nearest.places
    };
  }

  function pickRandomDestination(excludeLat, excludeLng) {
    var pool = RANDOM_DESTINATIONS.filter(function (d) {
      if (typeof excludeLat !== "number" || typeof excludeLng !== "number") return true;
      return haversineKm(excludeLng, excludeLat, d.lng, d.lat) > 200;
    });
    var list = pool.length ? pool : RANDOM_DESTINATIONS;
    return list[Math.floor(Math.random() * list.length)];
  }

  /* ------------------------------------------------------------------------
     Real-Time Local Solar Phase & Sculptural 3D Lighting Calculator
     ------------------------------------------------------------------------ */
  function computeSolarPhase(lat, lng, dateObj, overrideLocalHours) {
    var now = dateObj || new Date();
    var utcHours = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
    var tzOffset = Math.round(lng / 15);
    if (lng >= 73 && lng <= 135 && lat >= 18 && lat <= 54) {
      tzOffset = 8;
    }
    var hasOverride = typeof overrideLocalHours === "number" && isFinite(overrideLocalHours);
    var localHours = hasOverride
      ? ((overrideLocalHours % 24) + 24) % 24
      : ((utcHours + tzOffset) % 24 + 24) % 24;
    var hh = Math.floor(localHours);
    var mm = Math.floor((localHours - hh) * 60);
    var localTime = (hh < 10 ? "0" : "") + hh + ":" + (mm < 10 ? "0" : "") + mm;

    var startOfYear = Date.UTC(now.getUTCFullYear(), 0, 0);
    var dayOfYear = Math.floor((now.getTime() - startOfYear) / 86400000);
    var declRad = (-23.44 * Math.PI / 180) * Math.cos((2 * Math.PI / 365) * (dayOfYear + 10));
    // When user scrubs the diorama time slider, map slider hours directly to solar hour angle so 08:00 always yields crisp morning shadows everywhere
    var solarHours = hasOverride ? localHours : ((utcHours + lng / 15) % 24 + 24) % 24;
    var hourAngleRad = ((solarHours - 12) * 15) * (Math.PI / 180);
    var latRad = lat * (Math.PI / 180);

    var sinElev =
      Math.sin(latRad) * Math.sin(declRad) +
      Math.cos(latRad) * Math.cos(declRad) * Math.cos(hourAngleRad);
    sinElev = Math.max(-1, Math.min(1, sinElev));
    var elevDeg = Math.asin(sinElev) * (180 / Math.PI);
    var cosElev = Math.sqrt(Math.max(0, 1 - sinElev * sinElev));

    // True spherical-astronomy sun azimuth (0°=N, 90°=E, 180°=S, 270°=W)
    var denom = Math.cos(latRad) * cosElev;
    var sunAzimuthDeg;
    if (denom > 1e-4) {
      var cosAz = (Math.sin(declRad) - Math.sin(latRad) * sinElev) / denom;
      cosAz = Math.max(-1, Math.min(1, cosAz));
      sunAzimuthDeg = Math.acos(cosAz) * (180 / Math.PI);
      if (hourAngleRad > 0) sunAzimuthDeg = 360 - sunAzimuthDeg;
    } else {
      sunAzimuthDeg = solarHours < 12 ? 90 : 270;
    }

    var rawAzimuth = (180 + (solarHours - 12) * 14 + 360) % 360;
    var azimuth = elevDeg > -4 ? rawAzimuth : 225;
    var polar = elevDeg > 8 ? Math.max(28, Math.min(54, 64 - elevDeg * 0.6)) : 46;

    if (elevDeg >= -6 && elevDeg < 6 && solarHours < 12) {
      return {
        phase: "dawn", label: "拂晓", localTime: localTime, localHours: localHours,
        elevDeg: elevDeg, sunAzimuthDeg: sunAzimuthDeg, azimuth: azimuth, polar: 52,
        lightColorDark: "#f2c6a6", lightColorLight: "#ffe6d1", lightIntensityDark: 0.68, lightIntensityLight: 0.56,
        horizonDark: "rgba(56, 46, 62, 0.40)", horizonLight: "rgba(246, 224, 208, 0.54)"
      };
    }
    if (elevDeg >= 6 && elevDeg < 22 && solarHours < 12) {
      return {
        phase: "morning", label: "晨光", localTime: localTime, localHours: localHours,
        elevDeg: elevDeg, sunAzimuthDeg: sunAzimuthDeg, azimuth: azimuth, polar: polar,
        lightColorDark: "#f6e7cf", lightColorLight: "#fff8ec", lightIntensityDark: 0.66, lightIntensityLight: 0.54,
        horizonDark: "rgba(38, 46, 58, 0.38)", horizonLight: "rgba(242, 238, 228, 0.54)"
      };
    }
    if (elevDeg >= 22) {
      return {
        phase: "midday", label: "日照", localTime: localTime, localHours: localHours,
        elevDeg: elevDeg, sunAzimuthDeg: sunAzimuthDeg, azimuth: azimuth, polar: polar,
        lightColorDark: "#eef3fa", lightColorLight: "#ffffff", lightIntensityDark: 0.66, lightIntensityLight: 0.52,
        horizonDark: "rgba(28, 36, 48, 0.38)", horizonLight: "rgba(238, 241, 244, 0.54)"
      };
    }
    if (elevDeg >= 4 && elevDeg < 22 && solarHours >= 12) {
      return {
        phase: "golden", label: "鎏金", localTime: localTime, localHours: localHours,
        elevDeg: elevDeg, sunAzimuthDeg: sunAzimuthDeg, azimuth: azimuth, polar: 50,
        lightColorDark: "#f4c88c", lightColorLight: "#ffe4be", lightIntensityDark: 0.72, lightIntensityLight: 0.58,
        horizonDark: "rgba(64, 46, 36, 0.42)", horizonLight: "rgba(248, 225, 198, 0.56)"
      };
    }
    if (elevDeg >= -7 && elevDeg < 4 && solarHours >= 12) {
      return {
        phase: "dusk", label: "暮色", localTime: localTime, localHours: localHours,
        elevDeg: elevDeg, sunAzimuthDeg: sunAzimuthDeg, azimuth: 245, polar: 52,
        lightColorDark: "#d8a8b8", lightColorLight: "#eedde6", lightIntensityDark: 0.68, lightIntensityLight: 0.54,
        horizonDark: "rgba(44, 34, 54, 0.44)", horizonLight: "rgba(232, 224, 236, 0.54)"
      };
    }

    return {
      phase: "night", label: "夜幕", localTime: localTime, localHours: localHours,
      elevDeg: elevDeg, sunAzimuthDeg: sunAzimuthDeg, azimuth: 222, polar: 46,
      lightColorDark: "#dcebff", lightColorLight: "#eef2f8", lightIntensityDark: 0.78, lightIntensityLight: 0.54,
      horizonDark: "rgba(18, 25, 38, 0.42)", horizonLight: "rgba(228, 231, 238, 0.52)"
    };
  }

  return {
    ATLAS: ATLAS,
    RANDOM_DESTINATIONS: RANDOM_DESTINATIONS,
    resolveRegion: resolveRegion,
    pickRandomDestination: pickRandomDestination,
    computeSolarPhase: computeSolarPhase
  };
})();

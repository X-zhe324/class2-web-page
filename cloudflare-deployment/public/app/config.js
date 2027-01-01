/**
 * CS·2 Frontend Configuration (Single Source of Truth)
 * Privacy hard boundary: defaults to placeholder roster & artwork until class consent.
 */
export const CONFIG = {
  brand: 'CS·2',
  brandTitle: '二班共栖',
  portalBrand: '二班共栖',
  heroHeadline: '敬我们身上，那不可战胜的夏天',
  heroTagline: '青春永不退场',
  brandSubtitle: '26级计科二班 · 相聚的时光',
  brandEn: 'USTC CS 2026 · CLASS 2',
  unofficialNotice: '非官方学生自建班级纪念站 · UNOFFICIAL STUDENT ARCHIVE',
  totalMembers: 59,
  featuredSlotIndex: 58, // 0-based index for slot #59 sakura highlight

  // Forced privacy boundary until explicit class approval.
  privacyMode: 'placeholder',
  useRealRoster: false,
  showRealMemberPhotos: false,

  // Three verified clean USTC landmarks driven by Depth Anything V2 RG16 2.5D WebGL parallax
  campuses: [
    {
      id: 'northgate',
      num: '01',
      name: '老北门 · 樱花大道',
      shortName: '老北门',
      en: 'EAST CAMPUS · NORTH GATE',
      coord: '31.839°N / 117.269°E',
      hero: '/assets/renders/hero-01-northgate.webp',
      hero2x: '/assets/renders/hero-01-northgate@2x.webp',
      still: '/assets/renders/still-northgate.webp',
      depthColor: '/assets/renders/depth/northgate_color.webp',
      depthMap: '/assets/renders/depth/northgate_depth_rg16.png',
      pivotDepth: 0.5047,
      framing: { modelScale: 1.16, modelOffsetX: 0.04, modelOffsetY: -0.02 },
      aliveMode: 'sakura',
      living: {
        sakuraZones: [
          { u: 0.44, v: 0.35, d: 0.4032 },
          { u: 0.755, v: 0.42, d: 0.5262 },
        ],
        shimmer: { u: 0.56, v: 0.595, d: 0.4256 },
      },
      anchors: [
        { u: 0.56, v: 0.518, d: 0.6594, dx: 46, dy: -44, label: '北门牌匾', sub: 'USTC LINTEL', accent: 'blue' },
        { u: 0.545, v: 0.675, d: 0.5497, dx: -44, dy: 34, label: '中轴门道', sub: 'MAIN AXIS', accent: 'blue' },
        { u: 0.765, v: 0.465, d: 0.57, dx: -38, dy: -36, label: '关山樱廊', sub: 'SAKURA AVE', accent: 'sakura' },
      ],
      mapPos: { left: '22%', top: '26%' },
      desc: '四门垛一横梁三门格局的暖米白旧水泥校门，老紫藤盘绕，玉泉北路关山樱粉廊与御衣黄绿樱交织。',
    },
    {
      id: 'ruziniu',
      num: '02',
      name: '孺子牛雕像',
      shortName: '孺子牛',
      en: 'EAST CAMPUS · GUO MORUO RD',
      coord: '31.837°N / 117.267°E',
      hero: '/assets/renders/hero-02-ruziniu.webp',
      hero2x: '/assets/renders/hero-02-ruziniu@2x.webp',
      still: '/assets/renders/still-ruziniu.webp',
      depthColor: '/assets/renders/depth/ruziniu_color.webp',
      depthMap: '/assets/renders/depth/ruziniu_depth_rg16.png',
      pivotDepth: 0.6385,
      framing: { modelScale: 1.16, modelOffsetX: 0.14, modelOffsetY: -0.015 },
      aliveMode: 'birds',
      living: {
        perches: [
          { id: 'globe', u: 0.498, v: 0.12, d: 0.4849, delay: '0s', dur: '11s' },
          { id: 'bull-front', u: 0.415, v: 0.375, d: 0.6397, delay: '-3.8s', dur: '13s' },
          { id: 'bull-rear', u: 0.605, v: 0.358, d: 0.5369, delay: '-7.2s', dur: '12.5s' },
        ],
      },
      anchors: [
        { u: 0.498, v: 0.285, d: 0.7388, dx: 56, dy: -32, label: '白模球体', sub: 'WHITE GLOBE', accent: 'blue' },
        { u: 0.445, v: 0.445, d: 0.7778, dx: -52, dy: -26, label: '双牛雕塑', sub: 'RUZINIU', accent: 'blue' },
        { u: 0.498, v: 0.775, d: 0.719, dx: 54, dy: 12, label: '花岗岩基座', sub: 'PLINTH', accent: 'sakura' },
      ],
      mapPos: { left: '50%', top: '69%' },
      desc: '东区郭沫若路南侧开阔草坪，哑光白色水泥双牛推球雕塑，基座刻「孺子牛」与「七八级同学献」。',
    },
    {
      id: 'yexihu',
      num: '03',
      name: '也西湖',
      shortName: '也西湖',
      en: 'WEST CAMPUS · YEXI LAKE',
      coord: '31.838°N / 117.256°E',
      hero: '/assets/renders/hero-03-yexihu.webp',
      hero2x: '/assets/renders/hero-03-yexihu@2x.webp',
      still: '/assets/renders/still-yexihu.webp',
      depthColor: '/assets/renders/depth/yexihu_color.webp',
      depthMap: '/assets/renders/depth/yexihu_depth_rg16.png',
      pivotDepth: 0.4271,
      framing: { modelScale: 1.18, modelOffsetX: 0.13, modelOffsetY: -0.015 },
      aliveMode: 'swans',
      living: {
        swans: [
          { id: 'left', u: 0.345, v: 0.645, d: 0.5337, dir: 1, dur: '16s', delay: '0s', scale: 0.92 },
          { id: 'right', u: 0.675, v: 0.655, d: 0.5602, dir: -1, dur: '18s', delay: '-6s', scale: 0.84 },
        ],
        glints: [
          { u: 0.31, v: 0.61, d: 0.50 },
          { u: 0.37, v: 0.66, d: 0.54 },
          { u: 0.40, v: 0.60, d: 0.48 },
          { u: 0.62, v: 0.63, d: 0.52 },
          { u: 0.66, v: 0.67, d: 0.56 },
          { u: 0.72, v: 0.63, d: 0.53 },
          { u: 0.71, v: 0.44, d: 0.34 },
        ],
      },
      anchors: [
        { u: 0.496, v: 0.365, d: 0.2131, dx: 48, dy: -36, label: '一心亭', sub: 'PAVILION', accent: 'blue' },
        { u: 0.455, v: 0.545, d: 0.4146, dx: -44, dy: 28, label: '九曲木桥', sub: 'ZIGZAG BRIDGE', accent: 'blue' },
        { u: 0.68, v: 0.585, d: 0.4502, dx: 44, dy: -22, label: '黑天鹅湾', sub: 'SWAN COVE', accent: 'sakura' },
      ],
      mapPos: { left: '78%', top: '28%' },
      desc: '镜面湖水中立起水杉，深棕原木九曲桥连通湖心一心亭，黑天鹅与临湖树影映照西区校园。',
    },
  ],

  // Compressed real 3D GLB models for Archive (ONLY high-confidence identified Hyper3D assets; null = awaiting model)
  sceneModels: {
    welcome: '/assets/models/welcome.glb',
    autumn: null,
    basketball: '/assets/models/basketball.glb',
    winter: null,
    study: null,
    books: null,
    campus: null,
    friends: null,
    garden: null,
    lights: '/assets/models/lights.glb',
  },

  // 10 dark-studio Cycles PBR object renders mapped by scene slug
  sceneObjects: {
    welcome: '/assets/renders/obj-welcome.webp',
    autumn: '/assets/renders/obj-autumn.webp',
    basketball: '/assets/renders/obj-basketball.webp',
    winter: '/assets/renders/obj-winter.webp',
    study: '/assets/renders/obj-study.webp',
    books: '/assets/renders/obj-books.webp',
    campus: '/assets/renders/obj-campus.webp',
    friends: '/assets/renders/obj-friends.webp',
    garden: '/assets/renders/obj-garden.webp',
    lights: '/assets/renders/obj-lights.webp',
  },

  // 10 cool-blue industrial survey covers for Endfield Blue mode (legacy /scenes/*.svg stays for Warm Memory skin)
  sceneCovers: {
    welcome: '/assets/renders/cover-welcome.webp',
    autumn: '/assets/renders/cover-autumn.webp',
    basketball: '/assets/renders/cover-basketball.webp',
    winter: '/assets/renders/cover-winter.webp',
    study: '/assets/renders/cover-study.webp',
    books: '/assets/renders/cover-books.webp',
    campus: '/assets/renders/cover-campus.webp',
    friends: '/assets/renders/cover-friends.webp',
    garden: '/assets/renders/cover-garden.webp',
    lights: '/assets/renders/cover-lights.webp',
  },

  sceneCodename: {
    welcome: 'WELCOME',
    autumn: 'AUTUMN',
    basketball: 'HOOPS',
    winter: 'FIRESIDE',
    study: 'STUDY',
    books: 'ARCHIVE',
    campus: 'CAMPUS',
    friends: 'SQUAD',
    garden: 'GARDEN',
    lights: 'CINEMA',
  },

  sceneCampusMap: {
    welcome: 'northgate',
    basketball: 'northgate',
    campus: 'northgate',
    friends: 'ruziniu',
    autumn: 'yexihu',
    study: 'yexihu',
    books: 'yexihu',
    winter: 'ruziniu',
    lights: 'ruziniu',
    garden: 'northgate',
  },

  profileFields: [
    ['birthday', '生日', 'date'],
    ['hometown', '家乡', 'text'],
    ['hobbies', '爱好', 'textarea'],
    ['signature', '个性签名', 'textarea'],
    ['favoriteBook', '喜欢的书籍', 'text'],
    ['favoriteMusic', '喜欢的音乐', 'text'],
    ['favoriteMovie', '喜欢的电影', 'text'],
    ['favoriteFood', '喜欢的美食', 'text'],
    ['favoriteGame', '喜欢的游戏', 'text'],
    ['favoriteCharacter', '喜欢的二次元或三次元人物', 'textarea'],
  ],

  // 5 peer branches strictly matching SITE_STRUCTURE.md + Terminal shortcut
  navItems: [
    { route: '/home', label: '宇宙总览', short: 'OVERVIEW', en: '01 / OVERVIEW', icon: 'overview' },
    { route: '/entry', label: '班级回忆', short: 'MEMORIES', en: '02 / MEMORIES', icon: 'memories' },
    { route: '/community', label: '社区交流', short: 'COMMUNITY', en: '03 / COMMUNITY', icon: 'community' },
    { route: '/bulletin', label: '公告栏', short: 'BULLETIN', en: '04 / BULLETIN', icon: 'bulletin' },
    { route: '/games', label: '小游戏', short: 'GAMES', en: '05 / GAMES', icon: 'games' },
    { route: '/terminal', label: '班级终端', short: 'TERMINAL', en: '06 / TERMINAL', icon: 'terminal' },
  ],
  subNavItems: [
    { route: '/route', label: '全线地形图', en: 'ROUTE' },
    { route: '/section', label: '时间剖面', en: 'SECTION' },
    { route: '/archive', label: '活动档案', en: 'ARCHIVE' },
    { route: '/notes', label: '同学手记', en: 'NOTES' },
    { route: '/gallery', label: '影像记录', en: 'GALLERY' },
    { route: '/profile', label: '班级工牌', en: 'PROFILE' },
    { route: '/admin', label: '管理后台', en: 'ADMIN' },
  ],
};

export function inferSceneSlug(activity) {
  const src = String(activity?.cover || activity?.photos?.[0] || '');
  const m = src.match(/\/(?:scenes|assets\/renders)\/(?:cover-)?([a-z]+)\.(?:svg|webp)/i);
  if (m && CONFIG.sceneObjects[m[1]]) return m[1];
  return null;
}

export function resolveActivityCover(activity, { warm = false } = {}) {
  const raw = String(activity?.cover || activity?.photos?.[0] || '');
  if (raw.startsWith('/uploads/') || /^https?:\/\//i.test(raw) || raw.startsWith('data:')) {
    return raw;
  }
  const slug = inferSceneSlug(activity) || 'campus';
  if (warm) return `/scenes/${slug}.svg`;
  return CONFIG.sceneCovers[slug] || `/assets/renders/cover-campus.webp`;
}

export function getActivityCampus(activity) {
  if (activity?.campus && CONFIG.campuses.some(c => c.id === activity.campus)) return activity.campus;
  const slug = inferSceneSlug(activity);
  return CONFIG.sceneCampusMap[slug] || 'northgate';
}

export function getActivityCodename(activity, index = 0) {
  if (activity?.codename) return String(activity.codename).toUpperCase();
  const slug = inferSceneSlug(activity);
  return CONFIG.sceneCodename[slug] || `ACT-${String(index + 1).padStart(2, '0')}`;
}

export function buildPlaceholderRoster() {
  return Array.from({ length: CONFIG.totalMembers }, (_, i) => {
    const num = String(i + 1).padStart(2, '0');
    return {
      slot: i + 1,
      num,
      unit: `UNIT-${num}`,
      displayName: `同学 #${num}`,
      apiName: `UNIT-${num}`,
      isPlaceholder: true,
      highlight: i === CONFIG.featuredSlotIndex,
    };
  });
}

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

  // Three verified USTC landmarks rendered via Blender 5.2.2 Cycles PBR + HDRI + 3-point lighting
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
      turntableDir: '/assets/renders/turntable/northgate',
      turntableFrames: 31,
      mapPos: { left: '22%', top: '26%' },
      desc: '四门垛一横梁三门格局的暖米黄旧水泥校门，老紫藤盘绕，玉泉北路关山樱粉廊中点缀 3 株稀缺御衣黄绿樱。',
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
      turntableDir: '/assets/renders/turntable/ruziniu',
      turntableFrames: 17,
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
      turntableDir: '/assets/renders/turntable/yexihu',
      turntableFrames: 17,
      mapPos: { left: '78%', top: '28%' },
      desc: '镜面湖水中立起金红水杉，深棕原木九曲桥连通湖心一心亭，黑天鹅与临湖小屋映照西区图书馆。',
    },
  ],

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

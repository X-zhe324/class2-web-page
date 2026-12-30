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

  // Default privacy boundary: set to 'real' only after explicit class approval.
  privacyMode: 'placeholder', // 'placeholder' | 'real'
  useRealRoster: false,
  showRealMemberPhotos: false,

  // Three campus hero scenes
  campuses: [
    {
      id: 'east',
      num: '01',
      name: '东区',
      en: 'EAST CAMPUS',
      coord: '31.839°N / 117.269°E',
      hero: '/assets/renders/hero-01-east.webp',
      hero2x: '/assets/renders/hero-01-east@2x.webp',
      still: '/assets/renders/still-east.webp',
      mapPos: { left: '20%', top: '19%' },
      desc: '观测穹顶与高架连廊交汇之地，迎新与赛事的起点。',
    },
    {
      id: 'west',
      num: '02',
      name: '西区',
      en: 'WEST CAMPUS',
      coord: '31.838°N / 117.256°E',
      hero: '/assets/renders/hero-02-west.webp',
      hero2x: '/assets/renders/hero-02-west@2x.webp',
      still: '/assets/renders/still-west.webp',
      mapPos: { left: '47%', top: '76%' },
      desc: '临水图书馆与跨湖弧桥，秋日散步与期末自习的日常坐标。',
    },
    {
      id: 'gaoxin',
      num: '03',
      name: '高新区',
      en: 'HI-TECH CAMPUS',
      coord: '31.825°N / 117.131°E',
      hero: '/assets/renders/hero-03-gaoxin.webp',
      hero2x: '/assets/renders/hero-03-gaoxin@2x.webp',
      still: '/assets/renders/still-gaoxin.webp',
      mapPos: { left: '72%', top: '19%' },
      desc: '阶梯科研楼与双天线阵列，夜色与围炉长谈的新空间。',
    },
  ],

  // 10 dark-studio object renders mapped by scene slug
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
    welcome: 'east',
    basketball: 'east',
    campus: 'east',
    friends: 'west',
    autumn: 'west',
    study: 'west',
    books: 'west',
    winter: 'gaoxin',
    lights: 'gaoxin',
    garden: 'gaoxin',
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

  navItems: [
    { route: '/home', label: '宇宙总览', short: 'OVERVIEW', en: '01 / OVERVIEW' },
    { route: '/entry', label: '班级回忆', short: 'MEMORIES', en: '02 / MEMORIES' },
    { route: '/community', label: '社区交流', short: 'COMMUNITY', en: '03 / COMMUNITY' },
    { route: '/bulletin', label: '公告栏', short: 'BULLETIN', en: '04 / BULLETIN' },
    { route: '/games', label: '小游戏', short: 'GAMES', en: '05 / GAMES' },
    { route: '/terminal', label: '班级终端', short: 'TERMINAL', en: '06 / TERMINAL' },
  ],
  subNavItems: [
    { route: '/archive', label: '活动档案', en: 'ARCHIVE' },
    { route: '/notes', label: '同学手记', en: 'NOTES' },
    { route: '/gallery', label: '影像记录', en: 'GALLERY' },
    { route: '/profile', label: '班级档案', en: 'PROFILE' },
    { route: '/sphere', label: '3D 照片球', en: 'SPHERE' },
    { route: '/admin', label: '管理后台', en: 'ADMIN' },
  ],
};

export function inferSceneSlug(activity) {
  const src = String(activity?.cover || activity?.photos?.[0] || '');
  const m = src.match(/\/scenes\/([a-z]+)\.svg/i);
  if (m && CONFIG.sceneObjects[m[1]]) return m[1];
  return null;
}

export function getActivityCampus(activity) {
  if (activity?.campus && CONFIG.campuses.some(c => c.id === activity.campus)) return activity.campus;
  const slug = inferSceneSlug(activity);
  return CONFIG.sceneCampusMap[slug] || 'east';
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

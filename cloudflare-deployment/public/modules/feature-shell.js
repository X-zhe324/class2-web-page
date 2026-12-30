import { currentAccount } from '/modules/auth-client.js';

const featureData = {
  community: {
    section: '03 / COMMUNITY',
    title: '让每一次相遇，<br><em>都能继续。</em>',
    description: '这里将承载同学资料、好友申请、私聊和班级群组。账号与管理员审核基础已经接入，实时交流模块会在此处继续生长。',
    note: '下一阶段：好友关系 · 私聊与群聊 · 消息通知',
  },
  bulletin: {
    section: '04 / NOTICEBOARD',
    title: '重要的消息，<br><em>一起看见。</em>',
    description: '班级公告、活动安排和需要留意的消息，会在这里集中呈现。后续可以接上站内通知和经过授权的邮箱推送。',
    note: '下一阶段：公告发布 · 置顶与归档 · 通知偏好',
  },
  games: {
    section: '05 / PLAYGROUND',
    title: '给青春一点，<br><em>轻松的回合。</em>',
    description: '给二班留一块轻松的角落。小游戏模块会与社区账号连接，未来可以加入班级挑战、排行榜和共同纪念。',
    note: '下一阶段：小游戏接入 · 班级挑战 · 成绩看板',
  },
};

const key = document.body.dataset.feature;
const feature = featureData[key];
if (feature) {
  document.querySelector('#featureLabel').textContent = feature.section;
  document.querySelector('#featureTitle').innerHTML = feature.title;
  document.querySelector('#featureDescription').textContent = feature.description;
  document.querySelector('#featureNote').textContent = feature.note;
  document.title = `${key === 'community' ? '社区交流' : key === 'bulletin' ? '公告栏' : '小游戏'} · 二班共栖`;
  document.querySelector(`.nav-link[data-nav="${key}"]`)?.classList.add('is-current');
  document.querySelectorAll('.nav-link').forEach((link) => {
    if (link.dataset.nav === key) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

document.querySelector('#featureLogin').addEventListener('click', () => window.location.assign('/?login=1'));
document.querySelector('#featureJoin').addEventListener('click', () => window.location.assign('/?register=1'));

try {
  const { user } = await currentAccount();
  const button = document.querySelector('#featureLogin');
  button.textContent = user.role === 'admin' ? '打开管理后台 ↗' : `${user.displayName || user.username} 已登录`;
  if (user.role === 'admin') button.addEventListener('click', () => window.location.assign('/admin/'));
} catch { /* The portal remains usable while signed out. */ }

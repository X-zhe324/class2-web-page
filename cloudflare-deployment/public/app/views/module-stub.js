import { openAccountModal } from '../ui/account-modal.js';

const MODULE_SPECS = {
  community: {
    num: '02',
    code: 'COMMUNITY',
    title: '社区交流',
    desc: '规划中的二班线上共同空间。未来将支持好友申请、私聊与班级群组；目前为模块占位页，欢迎先申请班级社区账号。',
    features: [
      ['好友与名片', 'MOD-A', '基于审核通过的班级账号发起好友申请、查看已同意公开的同学档案。'],
      ['私聊与群组', 'MOD-B', '支持同学私信与课程/社团话题群聊，消息状态与权限由后端统一校验。'],
      ['身份与隐私', 'MOD-C', '手机号与邮箱验证、站内通知与退订开关将在后续阶段补齐。'],
    ],
  },
  bulletin: {
    num: '03',
    code: 'BULLETIN',
    title: '公告栏',
    desc: '班级通知与活动预告的统一发布入口。目前为模块占位页，正式公告管理与置顶订阅将在后续后端版本接入。',
    features: [
      ['置顶通知', 'BLT-01', '重要班级事务、课程提醒与活动时间表集中置顶展示。'],
      ['活动预告', 'BLT-02', '与「活动档案」和「时间剖面」联动，报名结束后沉淀至照片球。'],
      ['协作发布', 'BLT-03', '仅管理员与协管账号拥有发布、编辑与撤回公告的权限。'],
    ],
  },
  games: {
    num: '04',
    code: 'GAMES',
    title: '小游戏',
    desc: '为二班准备的轻量休闲互动区。目前为模块占位页，小游戏玩法、联机房间与班级排行榜尚未上线。',
    features: [
      ['轻量即玩', 'GME-01', '零构建原生 Canvas / DOM 互动小游戏，桌面与手机均流畅可玩。'],
      ['班级榜单', 'GME-02', '关联已审核的班级社区账号，记录趣味挑战与周榜成绩。'],
      ['隐私边界', 'GME-03', '排行榜默认仅显示昵称/呼号，未登录访客可试玩但暂不计入榜单。'],
    ],
  },
};

export function createModuleStubView(key) {
  const spec = MODULE_SPECS[key] || MODULE_SPECS.community;
  return function renderModuleStub(container, { navigate }) {
    container.innerHTML = `
      <section class="module-view dot-grid" aria-label="${spec.title}">
        <div class="subpage-bar">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <button class="btn-outline btn-sm" type="button" data-go="/home">← 返回总览</button>
            <span class="tag-num">${spec.num} // ${spec.code}</span>
          </div>
          <div class="module-sibling-bar">
            <button class="${key === 'community' ? 'btn-accent' : 'btn-outline'} btn-sm" type="button" data-go="/community">社区交流</button>
            <button class="${key === 'bulletin' ? 'btn-accent' : 'btn-outline'} btn-sm" type="button" data-go="/bulletin">公告栏</button>
            <button class="${key === 'games' ? 'btn-accent' : 'btn-outline'} btn-sm" type="button" data-go="/games">小游戏</button>
            <button class="btn-outline btn-sm" type="button" data-go="/entry">班级回忆 ↗</button>
          </div>
        </div>

        <div class="module-giant-num" aria-hidden="true">${spec.num}</div>

        <div class="module-hero">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <span class="hazard hazard-sm"></span>
            <span class="mono" style="font-size:10px;color:var(--accent);font-weight:700;letter-spacing:.12em">MODULE RESERVED · 即将接入</span>
          </div>
          <h1>${spec.title}</h1>
          <p>${spec.desc}</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button class="btn-accent btn-sm" type="button" id="msRegister">创建社区账号 »</button>
            <button class="btn-outline btn-sm" type="button" id="msLogin">登录</button>
          </div>
        </div>

        <div class="module-feature-grid">
          ${spec.features.map(([title, code, text]) => `
            <article class="module-feature-card">
              <span class="tag-num" style="align-self:flex-start">${code}</span>
              <h3>${title}</h3>
              <p>${text}</p>
            </article>
          `).join('')}
        </div>
      </section>
    `;

    container.querySelectorAll('[data-go]').forEach(el => el.addEventListener('click', () => navigate(el.dataset.go)));
    container.querySelector('#msLogin').addEventListener('click', () => openAccountModal('login', navigate));
    container.querySelector('#msRegister').addEventListener('click', () => openAccountModal('register', navigate));
  };
}

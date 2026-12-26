(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const stage = $('#stage'), world = $('#world'), frontWorld=$('#frontWorld'), main=$('main'), titleLabel = $('#hoverTitle');
  const detailModal = $('#detailModal'), formModal = $('#formModal');
  let activities = [], cards = [];
  const maxRoll = 15 * Math.PI / 180;
  const maxPitch = 60 * Math.PI / 180;
  let yaw = 0, pitch = -4 * Math.PI / 180;
  let roll = 0, velocityX = 0, velocityY = 0, previousFrameTime = 0;
  let pointer = null, moved = 0, suppressClick = false, selected = null, editingActivityId = null, photoIndex = 0, activePhotoUrl = '';
  const fallback = '/scenes/campus.svg';

  async function authorizedFetch(url, options = {}) {
    let token = sessionStorage.getItem('classMemoryCloudflareAdminToken');
    if (!token) token = window.prompt('请输入管理员密码');
    if (!token) throw new Error('已取消管理员验证');
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await fetch(url, {
        ...options,
        headers: { ...(options.headers || {}), Authorization: `Bearer ${token}` },
      });
      if (response.status !== 401) {
        sessionStorage.setItem('classMemoryCloudflareAdminToken', token);
        return response;
      }
      sessionStorage.removeItem('classMemoryCloudflareAdminToken');
      if (attempt === 0) {
        token = window.prompt('管理员密码不正确，请重试');
        if (!token) throw new Error('已取消管理员验证');
      }
    }
    throw new Error('管理员密码不正确');
  }

  async function readJsonResponse(response, action) {
    const body = await response.text();
    if (!body.trim()) {
      throw new Error(`${action}失败（HTTP ${response.status}）。服务器没有返回内容，请刷新页面后重试。`);
    }
    try {
      return JSON.parse(body);
    } catch {
      throw new Error(response.ok
        ? `${action}失败。服务器返回的数据无法解析，请稍后重试。`
        : `${action}失败（HTTP ${response.status}）。请稍后重试。`);
    }
  }

  function orbitView(dx, dy) {
    yaw = (yaw + dx) % (2 * Math.PI);
    const nextPitch = pitch - dy;
    const limitedPitch = Math.max(-maxPitch, Math.min(maxPitch, nextPitch));
    const reachedPitchLimit = limitedPitch !== nextPitch;
    pitch = limitedPitch;
    return reachedPitchLimit;
  }

  function circularDrag(pointer, x, y) {
    const ax = pointer.x - pointer.centerX, ay = pointer.y - pointer.centerY;
    const bx = x - pointer.centerX, by = y - pointer.centerY;
    const before = Math.hypot(ax, ay), after = Math.hypot(bx, by);
    const dx = bx - ax, dy = by - ay, distance = Math.hypot(dx, dy);
    if (!distance) return null;
    if (Math.min(before, after) < pointer.dragScale * .28 ||
        Math.abs(after - before) > Math.max(2, distance * .5)) {
      pointer.arc = null;
      return null;
    }
    const turn = Math.atan2(ax*by - ay*bx, ax*bx + ay*by);
    const arc = pointer.arc ??= {dx, dy, turn:0, active:false};
    arc.turn += turn;
    // A straight stroke near the rim also changes polar angle. Require its heading to turn as well.
    const headingChange = Math.atan2(arc.dx*dy - arc.dy*dx, arc.dx*dx + arc.dy*dy);
    if (Math.abs(arc.turn) > .1 && headingChange * Math.sign(arc.turn) > .09) arc.active = true;
    return arc.active ? turn : null;
  }

  async function loadActivities() {
    try {
      const response = await fetch('/api/activities');
      if (!response.ok) throw new Error('网络响应异常');
      activities = await response.json();
    } catch {
      activities = [
        {id:'sample-1',title:'迎新见面会',date:'2026-09-05',description:'新学期的第一场相聚，从自我介绍和一张合照开始。',cover:'/scenes/welcome.svg',photos:['/scenes/welcome.svg','/scenes/friends.svg'],sample:true},
        {id:'sample-2',title:'校园秋日漫步',date:'2026-10-18',description:'沿着校园熟悉的小路散步，把秋天和笑声一起收藏。',cover:'/scenes/autumn.svg',photos:['/scenes/autumn.svg','/scenes/garden.svg'],sample:true},
        {id:'sample-3',title:'班级篮球友谊赛',date:'2026-11-02',description:'球场上的配合与呐喊，是属于我们的热烈下午。',cover:'/scenes/basketball.svg',photos:['/scenes/basketball.svg','/scenes/friends.svg'],sample:true},
        {id:'sample-4',title:'冬日围炉分享',date:'2026-12-12',description:'热茶、点心和这一年的故事，慢慢聊到天色变暗。',cover:'/scenes/winter.svg',photos:['/scenes/winter.svg','/scenes/lights.svg'],sample:true},
        {id:'sample-5',title:'期末加油自习日',date:'2026-12-18',description:'一起复习、互相打气，给忙碌的学期一个温暖收尾。',cover:'/scenes/study.svg',photos:['/scenes/study.svg','/scenes/books.svg'],sample:true},
        ...Array.from({length:23},(_,i)=>{const scenes=['welcome','autumn','basketball','winter','study','books','campus','friends','garden','lights'];const titles=['图书馆小组讨论','操场落日合照','社团体验下午','桂花树下聊天','宿舍电影之夜','班级生日祝福','实验室初体验','周末公园野餐','迎新晚会后台','冬至饺子时光','晨光校园散步','编程小组冲刺','学期结束合影','春日草坪聊天','课程展示日','校园集市逛展','清晨早餐约会','期中复习互助','桂香小路合影','小组项目庆功','雪后校园散步','新学期返校日','春游出发合照'];const scene=scenes[(i+5)%scenes.length];return{id:`sample-${i+6}`,title:titles[i],date:`2026-${String((i%4)+9).padStart(2,'0')}-${String((i%25)+1).padStart(2,'0')}`,description:'和同学们一起度过的日常片段，值得放进班级相册慢慢回看。',cover:`/scenes/${scene}.svg`,photos:[`/scenes/${scene}.svg`,`/scenes/${scenes[(i+6)%scenes.length]}.svg`],sample:true};})
      ];
    }
    renderSphere();
  }

  function renderSphere() {
    world.replaceChildren(); cards = [];
    const count = activities.length, goldenAngle = Math.PI * (3 - Math.sqrt(5));
    activities.forEach((item, index) => {
      const y = 1 - ((index + .5) / count) * 2;
      const radius = Math.sqrt(1 - y * y), theta = goldenAngle * index;
      const cos = Math.cos(theta), sin = Math.sin(theta);
      const normal = [cos * radius, -y, sin * radius];
      const right = [sin, 0, -cos];
      const down = [y * cos, radius, y * sin];
      const card = document.createElement('button');
      card.type = 'button'; card.className = 'card'; card.dataset.index = index; card.draggable = false;
      card.setAttribute('aria-label', `查看活动：${item.title}`);
      const img = document.createElement('img'); img.alt = item.title; img.draggable = false; img.src = item.cover || fallback;
      img.onerror = () => { img.src = fallback; };
      card.append(img);
      card.addEventListener('pointerenter', () => { if (!pointer) { titleLabel.textContent = item.title; titleLabel.classList.add('show'); } });
      card.addEventListener('pointerleave', () => titleLabel.classList.remove('show'));
      card.addEventListener('click', event => {
        if (suppressClick) { event.preventDefault(); suppressClick=false; return; }
        if (moved > 6) { event.preventDefault(); moved=0; return; }
        openDetails(item);
      });
      cards.push({element:card,normal,right,down});
    });
    updateSphere();
  }

  function updateSphere() {
    const radius = Math.min(innerWidth * .42, innerHeight * .36) * 1.3;
    const cosYaw = Math.cos(yaw), sinYaw = Math.sin(yaw);
    const cosPitch = Math.cos(pitch), sinPitch = Math.sin(pitch);
    const cosRoll = Math.cos(roll), sinRoll = Math.sin(roll);
    // The same view transform applies to every anchor and both axes of its photo.
    function toView([x, y, z]) {
      const ax = x*cosYaw + z*sinYaw, az = z*cosYaw - x*sinYaw;
      const ay = y*cosPitch - az*sinPitch;
      return [ax*cosRoll - ay*sinRoll, ax*sinRoll + ay*cosRoll, y*sinPitch + az*cosPitch];
    }
    world.style.transform = 'none';
    const ordered = cards.map(card => {
      const [nx, ny, nz] = toView(card.normal);
      const depth = nz * radius;
      const perspective = Math.max(.97,Math.min(1.03,1800/(1800-depth*.32)));
      const frontness = (nz + 1) / 2;
      const size = perspective;
      const opacity = .58 + frontness * .42;
      const [rx, ry, rz] = toView(card.right);
      const [dx, dy, dz] = toView(card.down);
      const targetWorld=nz>.10?frontWorld:world;
      if(card.element.parentNode!==targetWorld)targetWorld.append(card.element);
      card.element.style.transform = `matrix3d(${rx},${ry},${rz},0,${dx},${dy},${dz},0,${nx},${ny},${nz},0,${nx*radius},${ny*radius},${depth},1) scale(${size})`;
      card.element.style.opacity = opacity.toFixed(2);
      card.element.style.setProperty('--shade', `${(.28 * (1-frontness)).toFixed(2)}`);
      card.element.style.setProperty('--blur', `${(.38 * (1-frontness)).toFixed(2)}px`);
      return {element:card.element,z:nz};
    });
    ordered.sort((a,b)=>a.z-b.z).forEach((item,index)=>{item.element.style.zIndex=String(index);});
  }

  function animate() {
    const frameTime = performance.now();
    const frameScale = previousFrameTime ? Math.min(2.5, (frameTime - previousFrameTime) / 16.667) : 1;
    previousFrameTime = frameTime;
    if (!pointer && Math.hypot(velocityX, velocityY) > .00035) {
      const reachedPitchLimit = orbitView(velocityX * frameScale, velocityY * frameScale);
      const damping = Math.pow(.94, frameScale);
      velocityX *= damping;
      velocityY = reachedPitchLimit ? 0 : velocityY * damping;
    }
    updateSphere(); requestAnimationFrame(animate);
  }
  function preventSelection(event) { event.preventDefault(); }
  ['mousedown','dragstart','selectstart'].forEach(type => main.addEventListener(type, preventSelection));
  main.addEventListener('pointerdown', event => {
    if (event.target.closest('button') && event.target.closest('.card') === null) return;
    event.preventDefault();
    suppressClick=false;
    const bounds = stage.getBoundingClientRect();
    const dragScale = Math.max(1, Math.min(bounds.width, bounds.height) * .52);
    pointer = {
      id:event.pointerId, x:event.clientX, y:event.clientY, time:event.timeStamp, dragScale,
      centerX:bounds.left + bounds.width/2, centerY:bounds.top + bounds.height/2,
      arc:null, card:event.target.closest('.card')
    };
    moved = 0; velocityX = 0; velocityY = 0;
    stage.classList.add('dragging'); main.setPointerCapture(event.pointerId);
  });
  main.addEventListener('pointermove', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    const dx=event.clientX-pointer.x, dy=event.clientY-pointer.y;
    if (!dx && !dy) return;
    const turn = circularDrag(pointer, event.clientX, event.clientY);
    moved += Math.hypot(dx,dy); pointer.x=event.clientX;pointer.y=event.clientY;
    const elapsed = Math.max(8, event.timeStamp - pointer.time);
    pointer.time = event.timeStamp;
    if (turn !== null) {
      roll = Math.max(-maxRoll, Math.min(maxRoll, roll + turn));
      velocityX = 0;
      velocityY = 0;
    } else {
      const dragX = (dx*Math.cos(roll) + dy*Math.sin(roll)) / pointer.dragScale;
      const dragY = (dy*Math.cos(roll) - dx*Math.sin(roll)) / pointer.dragScale;
      const reachedPitchLimit = orbitView(dragX, dragY);
      const speedScale = (16.667 / elapsed) * .72;
      velocityX = dragX * speedScale + velocityX * .28;
      velocityY = reachedPitchLimit ? 0 : dragY * speedScale + velocityY * .28;
    }
    updateSphere();
  });
  const release = event => {
    if(pointer && (!event || pointer.id===event.pointerId) && moved<=6 && pointer.card){
      const item=activities[Number(pointer.card.dataset.index)];
      if(item){openDetails(item);suppressClick=true;}
    }
    pointer=null;stage.classList.remove('dragging');
  };
  main.addEventListener('pointerup',release); main.addEventListener('pointercancel',release);
  window.addEventListener('resize',updateSphere); requestAnimationFrame(animate);

  function openDetails(item) {
    selected=item; photoIndex=0;
    $('#detailTitle').textContent=item.title; $('#detailDate').textContent=item.date;
    $('#detailDescription').textContent=item.pages?.[0]?.text||item.description;
    $('#deleteButton').style.display='inline-block';
    $('#editActivityButton').style.display='inline-block';
    showPhoto(); detailModal.classList.add('open'); detailModal.setAttribute('aria-hidden','false');
  }
  function showPhoto() {
    const photos=selected?.photos?.length?selected.photos:[selected?.cover||fallback];
    photoIndex=(photoIndex+photos.length)%photos.length; activePhotoUrl=photos[photoIndex]||fallback;
    const image=$('#detailImage'); image.src=activePhotoUrl; image.onerror=()=>{image.src=fallback;};
    $('#detailDescription').textContent=selected?.pages?.[photoIndex]?.text||selected?.description||'';
    $('#photoCount').textContent=`${photoIndex+1} / ${photos.length}`;
    $('#prevPhoto').style.display=photos.length>1?'block':'none'; $('#nextPhoto').style.display=photos.length>1?'block':'none';
  }
  let changingPhoto=false;
  function shufflePhoto(direction) {
    const photos=selected?.photos?.length?selected.photos:[selected?.cover||fallback];
    if(photos.length<2||changingPhoto)return;
    changingPhoto=true;
    const card=$('.detail-card');
    card.classList.remove('shuffle-in','shuffle-out');
    void card.offsetWidth;
    card.classList.add(direction>0?'shuffle-out':'shuffle-out-back');
    window.setTimeout(()=>{
      photoIndex=(photoIndex+direction+photos.length)%photos.length;
      showPhoto();
      card.classList.remove('shuffle-out','shuffle-out-back');
      card.classList.add(direction>0?'shuffle-in':'shuffle-in-back');
      window.setTimeout(()=>{card.classList.remove('shuffle-in','shuffle-in-back');changingPhoto=false;},460);
    },300);
  }
  $('#prevPhoto').addEventListener('click',()=>shufflePhoto(-1));
  $('#nextPhoto').addEventListener('click',()=>shufflePhoto(1));
  $('#detailImage').addEventListener('click',()=>shufflePhoto(1));
  $('#deleteButton').addEventListener('click',async()=>{
    if(!selected||!window.confirm(`确定删除「${selected.title}」吗？`))return;
    try{const response=await authorizedFetch(`/api/activities/${encodeURIComponent(selected.id)}`,{method:'DELETE'});const result=await readJsonResponse(response,'删除活动');if(!response.ok)throw new Error(result.error||'删除失败');detailModal.classList.remove('open');await loadActivities();toast('活动已删除');}
    catch(error){toast(error.message);}
  });

  function addStoryPage(page={}) {
    const list=$('#storyPages');
    if(list.children.length>=12){toast('每张卡片最多添加 12 页');return;}
    const block=document.createElement('article');block.className='story-page';block.dataset.image=page.image||'';
    const heading=document.createElement('div');heading.className='story-page-top';
    const pageName=document.createElement('strong');pageName.className='story-page-number';
    const remove=document.createElement('button');remove.type='button';remove.className='remove-page-btn';remove.textContent='移除此页';
    remove.addEventListener('click',()=>{if(list.children.length<=1){toast('至少保留一页图文');return;}block.remove();renumberStoryPages();});
    heading.append(pageName,remove);
    const preview=document.createElement('img');preview.className='page-preview';preview.alt='该页照片预览';preview.src=page.image||'';preview.hidden=!page.image;
    const imageLabel=document.createElement('label');imageLabel.className='page-file-label';imageLabel.append(document.createTextNode('照片'));
    const file=document.createElement('input');file.type='file';file.accept='image/*';file.className='page-file';
    file.addEventListener('change',()=>{const picked=file.files[0];if(picked){block.dataset.image='';preview.src=URL.createObjectURL(picked);preview.hidden=false;}});
    imageLabel.append(file);
    const textLabel=document.createElement('label');textLabel.className='page-text-label';textLabel.append(document.createTextNode('这一页的文字'));
    const text=document.createElement('textarea');text.className='page-text';text.rows=2;text.maxLength=600;text.placeholder='为这张照片写一句话或一段回忆';text.value=page.text||'';textLabel.append(text);
    block.append(heading,preview,imageLabel,textLabel);list.append(block);renumberStoryPages();
  }
  function renumberStoryPages(){[...$('#storyPages').children].forEach((page,index)=>{page.querySelector('.story-page-number').textContent=`第 ${index+1} 页`;page.querySelector('.page-file').name=`pageImage${index}`;});}
  function startEditing(item=null){
    editingActivityId=item?.id||null;
    const form=$('#activityForm');form.reset();$('#storyPages').replaceChildren();
    $('#formEyebrow').textContent=item?'班级记忆 · 编辑卡片':'班级记忆 · 新卡片';
    $('#formHeading').textContent=item?'编辑图文故事':'创建故事卡';
    form.elements.title.value=item?.title||'';form.elements.date.value=item?.date||'';form.elements.description.value=item?.description||'';
    const pages=item?.pages?.length?item.pages:(item?.photos?.length?item.photos.map(image=>({image,text:item.description||''})):[{image:item?.cover||'',text:item?.description||''}]);
    pages.forEach(page=>addStoryPage(page));
    $('#formStatus').textContent='';
    if(item){detailModal.classList.remove('open');detailModal.setAttribute('aria-hidden','true');}
    formModal.classList.add('open');formModal.setAttribute('aria-hidden','false');
  }
  $('#editActivityButton').addEventListener('click',()=>{if(selected)startEditing(selected);});
  $('#addStoryPage').addEventListener('click',()=>addStoryPage());
  $('#addButton').addEventListener('click',()=>startEditing());
  document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>{
    const modal=button.closest('.modal');modal.classList.remove('open');modal.setAttribute('aria-hidden','true');
  }));
  document.querySelectorAll('.modal').forEach(modal=>modal.addEventListener('click',event=>{if(event.target===modal){modal.classList.remove('open');modal.setAttribute('aria-hidden','true');}}));
  $('#menuButton').addEventListener('click',()=>toast('拖动照片球，点击照片查看活动记录'));

  $('#activityForm').addEventListener('submit',async event=>{
    event.preventDefault();const status=$('#formStatus'),blocks=[...$('#storyPages').children];
    if(blocks.some(block=>!block.dataset.image&&!block.querySelector('.page-file').files[0])){status.textContent='请为每一页选择一张照片。';return;}
    status.textContent='正在保存图文卡…';
    try{const data=new FormData(event.currentTarget);data.append('pageManifest',JSON.stringify(blocks.map(block=>({image:block.dataset.image,text:block.querySelector('.page-text').value}))));
      const response=await authorizedFetch(editingActivityId?`/api/activities/${encodeURIComponent(editingActivityId)}`:'/api/activities',{method:editingActivityId?'PUT':'POST',body:data});const result=await readJsonResponse(response,'保存活动图文卡');if(!response.ok)throw new Error(result.error||'保存失败');
      formModal.classList.remove('open');formModal.setAttribute('aria-hidden','true');editingActivityId=null;await loadActivities();toast('卡片已保存');
    }catch(error){status.textContent=error.message;}
  });
  window.addEventListener('keydown',event=>{if(event.key==='Escape')document.querySelectorAll('.modal.open').forEach(modal=>{modal.classList.remove('open');modal.setAttribute('aria-hidden','true');});if(detailModal.classList.contains('open')&&event.key==='ArrowRight')shufflePhoto(1);if(detailModal.classList.contains('open')&&event.key==='ArrowLeft')shufflePhoto(-1);});
  let toastTimer;function toast(message){const node=$('#toast');node.textContent=message;node.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>node.classList.remove('show'),2300);}
  loadActivities();
})();

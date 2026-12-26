const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const root = __dirname;
const dataDir = path.join(root, 'data');
const uploadDir = path.join(root, 'uploads');
const dataFile = path.join(dataDir, 'activities.json');
const classmateStoriesFile = path.join(dataDir, 'classmate-stories.json');
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(uploadDir, { recursive: true });
const samples = [
  ['迎新见面会','2026-09-05','新学期的第一场相聚，从自我介绍和一张合照开始。','welcome'],
  ['校园秋日漫步','2026-10-18','沿着校园熟悉的小路散步，把秋天和笑声一起收藏。','autumn'],
  ['班级篮球友谊赛','2026-11-02','球场上的配合与呐喊，是属于我们的热烈下午。','basketball'],
  ['冬日围炉分享','2026-12-12','热茶、点心和这一年的故事，慢慢聊到天色变暗。','winter'],
  ['期末加油自习日','2026-12-18','一起复习、互相打气，给忙碌的学期一个温暖收尾。','study'],
  ['图书馆小组讨论','2026-10-08','围着一张桌子整理思路，也分享彼此的好点子。','books'],
  ['操场落日合照','2026-10-25','晚霞刚好落在操场边，我们停下来拍了一张合照。','campus'],
  ['社团体验下午','2026-09-20','尝试新活动，认识新朋友，给校园生活添一点新鲜感。','friends'],
  ['桂花树下聊天','2026-10-12','路过熟悉的桂花树，聊起最近的小目标和新计划。','garden'],
  ['宿舍电影之夜','2026-11-08','选一部大家都喜欢的电影，带上零食一起放松。','lights'],
  ['班级生日祝福','2026-11-16','为最近过生日的同学准备祝福和一份小小惊喜。','friends'],
  ['实验室初体验','2026-09-28','第一次一起完成课程实验，记录下认真又忙碌的模样。','study'],
  ['周末公园野餐','2026-11-23','带上简单的点心，到公园里晒太阳、聊聊天。','garden'],
  ['迎新晚会后台','2026-09-14','演出开始前互相帮忙，后台也有很多值得记住的时刻。','lights'],
  ['冬至饺子时光','2026-12-21','一起包饺子、吃热乎的晚餐，给冬天添一点暖意。','winter'],
  ['晨光校园散步','2026-10-03','趁早课前走一段安静的校园小路，开启清爽的一天。','campus'],
  ['编程小组冲刺','2026-12-05','分工协作完成课程项目，也把过程中的经验记下来。','books'],
  ['学期结束合影','2026-12-26','把这个学期的片段收进相册，期待下一次再相聚。','welcome'],
  ['春日草坪聊天','2027-03-20','春天回到校园，大家在草坪边分享假期见闻。','garden'],
  ['课程展示日','2026-11-29','认真准备的成果终于登场，同学们在台下互相支持。','study'],
  ['校园集市逛展','2026-10-30','一起逛校园摊位，看看同学们准备的创意和小作品。','friends'],
  ['清晨早餐约会','2026-09-11','早课前一起吃早餐，用轻松的聊天开启新的一天。','welcome'],
  ['期中复习互助','2026-11-12','整理知识点、互相讲题，把复习过程变成团队合作。','books'],
  ['桂香小路合影','2026-10-15','在校园树影和暖阳之间，留下这一季的班级合照。','autumn'],
  ['小组项目庆功','2026-12-09','项目顺利完成后一起吃顿饭，聊聊过程里的收获。','lights'],
  ['雪后校园散步','2027-01-08','冬日校园难得铺上薄雪，大家一起出门走走。','winter'],
  ['新学期返校日','2027-02-26','回到熟悉的教室，分享假期见闻和新学期计划。','campus'],
  ['春游出发合照','2027-03-28','春游出发前在集合点拍照，记录期待满满的早晨。','garden']
].map(([title,date,description,scene],i)=>({id:`sample-${i+1}`,title,date,description,cover:`/scenes/${scene}.svg`,photos:[`/scenes/${scene}.svg`,`/scenes/${['campus','friends','lights','garden','books'][i]}.svg`],sample:true}));
function readActivities(){try{return JSON.parse(fs.readFileSync(dataFile,'utf8'));}catch{return samples;}}
function saveActivities(items){const temp=`${dataFile}.${process.pid}.tmp`;fs.writeFileSync(temp,JSON.stringify(items,null,2));fs.renameSync(temp,dataFile);}
if(!fs.existsSync(dataFile))saveActivities(samples);
const storage=multer.diskStorage({destination:uploadDir,filename:(req,file,cb)=>cb(null,`${Date.now()}-${crypto.randomBytes(5).toString('hex')}${path.extname(file.originalname).toLowerCase()}`)});
const upload=multer({storage,limits:{fileSize:12*1024*1024,files:13},fileFilter:(req,file,cb)=>cb(null,/^image\/(jpeg|png|webp|gif|avif)$/.test(file.mimetype))});
app.use(express.json());
app.use('/uploads',express.static(uploadDir));
app.use('/scenes',express.static(path.join(root,'scenes')));
app.get('/api/activities',(req,res)=>res.json(readActivities()));
function readClassmateStories(){try{return JSON.parse(fs.readFileSync(classmateStoriesFile,'utf8'));}catch{return {};}}
function saveClassmateStories(stories){const temp=`${classmateStoriesFile}.${process.pid}.tmp`;fs.writeFileSync(temp,JSON.stringify(stories,null,2));fs.renameSync(temp,classmateStoriesFile);}
function getClassmateName(name){
  const clean=String(name||'').trim();
  if(!clean||clean.length>40||clean.includes('/'))return null;
  let roster=[];try{roster=JSON.parse(fs.readFileSync(path.join(root,'entry','names.json'),'utf8'));}catch{}
  return roster.includes(clean)?clean:null;
}
const classmateProfileFields=['birthday','hometown','hobbies','signature','favoriteBook','favoriteMusic','favoriteMovie','favoriteFood','favoriteGame','favoriteCharacter'];
function collectClassmateStory(req,name,previous={}){
  let manifest=[];try{manifest=JSON.parse(req.body.pageManifest||'[]');}catch{throw new Error('图文页数据无法读取，请重新编辑后保存。');}
  if(!Array.isArray(manifest)||manifest.length>12)throw new Error('每张同学卡片最多 12 页图文内容。');
  const files=new Map((req.files||[]).map(file=>[file.fieldname,file]));
  const pages=manifest.map((page,index)=>{
    const file=files.get(`pageImage${index}`);
    const image=file?`/uploads/${file.filename}`:page.image;
    if(!image||(!image.startsWith('/scenes/')&&!image.startsWith('/uploads/')))throw new Error(`第 ${index+1} 页照片地址无效或尚未选择照片。`);
    const text=String(page.text||'').trim();
    if(!text)throw new Error(`请为第 ${index+1} 页填写文字。`);
    return {image,text};
  });
  return {name,pages,profile:previous.profile||{},updatedAt:new Date().toISOString()};
}
app.get('/api/classmates/:name',(req,res)=>{
  const name=getClassmateName(req.params.name);if(!name)return res.status(400).json({error:'姓名不存在'});
  const story=readClassmateStories()[name]||{name,pages:[],profile:{}};
  res.json({...story,profile:story.profile||{}});
});
app.put('/api/classmates/:name',upload.any(),(req,res)=>{
  const name=getClassmateName(req.params.name);if(!name)return res.status(400).json({error:'姓名不存在'});
  const stories=readClassmateStories(),previous=stories[name]||{name,pages:[]};
  try{
    const story=collectClassmateStory(req,name,previous);
    if(story.pages.length||classmateProfileFields.some(field=>story.profile?.[field]))stories[name]=story;else delete stories[name];
    saveClassmateStories(stories);removeUnusedUploads(previous,story);res.json(story);
  }catch(error){res.status(400).json({error:error.message||'保存失败'});}
});
app.put('/api/classmates/:name/profile',express.json(),(req,res)=>{
  const name=getClassmateName(req.params.name);if(!name)return res.status(400).json({error:'姓名不存在'});
  const stories=readClassmateStories(),previous=stories[name]||{name,pages:[],profile:{}};
  const profile=Object.fromEntries(classmateProfileFields.map(field=>[field,String(req.body?.[field]||'').trim().slice(0,600)]));
  const story={...previous,name,pages:Array.isArray(previous.pages)?previous.pages:[],profile,updatedAt:new Date().toISOString()};
  if(story.pages.length||classmateProfileFields.some(field=>profile[field]))stories[name]=story;else delete stories[name];
  saveClassmateStories(stories);res.json(story);
});
app.delete('/api/classmates/:name',(req,res)=>{
  const name=getClassmateName(req.params.name);if(!name)return res.status(400).json({error:'姓名不存在'});
  const stories=readClassmateStories(),previous=stories[name]||{name,pages:[]};
  delete stories[name];saveClassmateStories(stories);removeUnusedUploads(previous,{});res.json({ok:true});
});
function collectStoryItem(req, previous=null){
  const {title,date,description}=req.body;
  if(!title?.trim()||!date||!description?.trim())throw new Error('请填写卡片标题、日期和说明。');
  let manifest=[];
  try{manifest=JSON.parse(req.body.pageManifest||'[]');}catch{throw new Error('图文页数据无法读取，请重新编辑后保存。');}
  if(!Array.isArray(manifest)||manifest.length<1||manifest.length>12)throw new Error('每张卡片需要 1 到 12 页图文内容。');
  const files=new Map((req.files||[]).map(file=>[file.fieldname,file]));
  const pages=manifest.map((page,index)=>{
    const file=files.get(`pageImage${index}`);
    const image=file?`/uploads/${file.filename}`:page.image;
    if(!image)throw new Error(`第 ${index+1} 页还没有选择照片。`);
    const text=String(page.text||'').trim();
    if(!text)throw new Error(`请为第 ${index+1} 页填写文字。`);
    return {image,text};
  });
  return {id:previous?.id||crypto.randomUUID(),title:title.trim(),date,description:description.trim(),cover:pages[0].image,photos:pages.map(page=>page.image),pages,sample:false};
}
function removeUnusedUploads(previous,next){
  const retained=new Set([next.cover,...(next.photos||[]),...(next.pages||[]).map(page=>page.image)].filter(Boolean));
  const candidates=[previous.cover,...(previous.photos||[]),...(previous.pages||[]).map(page=>page.image)];
  const referenced=new Set();
  for(const item of [...readActivities(),...Object.values(readClassmateStories())]){
    for(const url of [item.cover,...(item.photos||[]),...(item.pages||[]).map(page=>page.image)]){
      if(typeof url==='string'&&url.startsWith('/uploads/'))referenced.add(path.basename(url));
    }
  }
  for(const url of candidates){
    if(url?.startsWith('/uploads/')&&!retained.has(url)&&!referenced.has(path.basename(url)))fs.rmSync(path.join(uploadDir,path.basename(url)),{force:true});
  }
}
app.post('/api/activities',upload.any(),(req,res)=>{
  try{const item=collectStoryItem(req);const items=readActivities();items.unshift(item);saveActivities(items);res.status(201).json(item);}
  catch(error){res.status(400).json({error:error.message||'保存失败'});}
});
app.put('/api/activities/:id',upload.any(),(req,res)=>{
  const items=readActivities(),index=items.findIndex(item=>item.id===req.params.id);
  if(index<0)return res.status(404).json({error:'活动不存在'});
  try{const previous=items[index],updated=collectStoryItem(req,previous);items[index]=updated;saveActivities(items);removeUnusedUploads(previous,updated);res.json(updated);}
  catch(error){res.status(400).json({error:error.message||'保存失败'});}
});
app.delete('/api/activities/:id',(req,res)=>{const items=readActivities();const item=items.find(a=>a.id===req.params.id);if(!item)return res.status(404).json({error:'活动不存在'});saveActivities(items.filter(a=>a.id!==item.id));removeUnusedUploads(item,{});res.json({ok:true});});
app.use(express.static(root));
const port=process.env.PORT||3000;app.listen(port,()=>console.log(`班级照片球已启动：http://localhost:${port}`));

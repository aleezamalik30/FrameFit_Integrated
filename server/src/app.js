const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const wrap = fn => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next);
const fail = (status,message) => Object.assign(new Error(message),{status});
const ok = (res,data,status=200) => res.status(status).json({success:true,data});
const hex = x => typeof x==='string' && /^#[0-9a-f]{6}$/i.test(x);
const id = x => typeof x==='string' && /^[a-f\d]{24}$/i.test(x);
const str = (x,max=200) => typeof x==='string' && x.trim().length>0 && x.trim().length<=max;
const safe = u => ({_id:String(u._id),name:u.name,email:u.email,isDisabled:u.isDisabled,createdAt:u.createdAt});
function json(v, fallback) {
  if (v===undefined) return fallback;
  if (typeof v!=='string') return v;
  try {return JSON.parse(v)} catch {throw fail(400,'Invalid JSON field')}
}
function frameFields(b, partial=false) {
  const out={};
  for(const k of ['name','type','description','code','series','category','style','materialInfo','lensInfo','measurements','fitGuide']) if(b[k]!==undefined) {
    if(!str(b[k],k==='description'?2000:300)) throw fail(400,'Invalid '+k);
    out[k]=b[k].trim();
  }
  if(!partial && (!out.name || !out.type)) throw fail(400,'name and type required');
  if(b.price!==undefined) {const n=Number(b.price);if(b.price===''||!Number.isFinite(n)||n<0)throw fail(400,'Invalid price');out.price=n}
  for(const k of ['colours','lensTints']) if(b[k]!==undefined) {
    const a=json(b[k]);if(!Array.isArray(a)||a.length>100||a.some(v=>!v||!str(v.name,80)||!hex(v.hex)))throw fail(400,'Invalid '+k);
    out[k]=a.map(v=>({name:v.name.trim(),hex:v.hex}));
  }
  if(b.materials!==undefined) {const a=json(b.materials);if(!Array.isArray(a)||a.some(v=>!str(v,80)))throw fail(400,'Invalid materials');out.materials=a}
  if(b.modelConfig!==undefined) {const v=json(b.modelConfig);if(!v||Array.isArray(v)||typeof v!=='object')throw fail(400,'Invalid modelConfig');out.modelConfig=v}
  if(b.stock!==undefined) {const n=Number(b.stock);if(b.stock===''||!Number.isInteger(n)||n<0)throw fail(400,'Invalid stock');out.stock=n}
  if(b.isActive!==undefined) {const v=json(b.isActive);if(typeof v!=='boolean')throw fail(400,'Invalid isActive');out.isActive=v}
  return out;
}
function createApp(db, opts={}) {
  const {User,Frame,SavedLook,Favourite,Order,Subscriber,Message,Review}=db;
  const staffPath=opts.adminPath||process.env.ADMIN_PATH||'';
  const staffOn=/^[a-z0-9-]{12,64}$/i.test(staffPath);
  const hits=new Map();
  const limit=(req,res,next)=>{const k=req.ip+req.path,now=Date.now();let h=hits.get(k);if(!h||now>h.until){h={n:0,until:now+15*60*1000};hits.set(k,h)}if(++h.n>20)return next(fail(429,'Too many attempts, try again later'));next()};
  const secret=opts.secret||process.env.JWT_SECRET;
  if(!secret)throw new Error('JWT secret required');
  const uploadDir=opts.uploadDir||path.resolve(__dirname,'../uploads');
  fs.mkdirSync(uploadDir,{recursive:true});
  const app=express();
  app.disable('x-powered-by');
  const clientOrigin=opts.clientUrl||process.env.CLIENT_URL||'http://localhost:5173';
  const clientOrigins=process.env.NODE_ENV==='production'
    ? [clientOrigin]
    : [...new Set([clientOrigin,'http://localhost:5173','http://127.0.0.1:5173'])];
  // Development: allow any localhost port (Live Server, Vite, etc.)
  if(process.env.NODE_ENV!=='production')clientOrigins.push(/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/);
  app.use(cors({origin:clientOrigins}));
  app.use(express.json({limit:'1mb'}));
  app.use('/uploads',express.static(uploadDir,{dotfiles:'deny',setHeaders:res=>res.setHeader('X-Content-Type-Options','nosniff')}));
  const auth=wrap(async(req,res,next)=>{
    const m=/^Bearer (.+)$/.exec(req.headers.authorization||'');
    if(!m)throw fail(401,'Authentication required');
    let payload;try{payload=jwt.verify(m[1],secret,{algorithms:['HS256']})}catch{throw fail(401,'Invalid or expired token')}
    if(!id(payload.sub))throw fail(401,'Invalid token');
    const u=await User.findById(payload.sub);
    if(!u||u.isDisabled)throw fail(401,'Account unavailable');
    req.user=u;next();
  });
  const admin=(req,res,next)=>req.user.role==='admin'?next():next(fail(404,'Route not found'));
  const token=u=>jwt.sign({},secret,{subject:String(u._id),expiresIn:process.env.JWT_EXPIRES_IN||'7d',algorithm:'HS256'});
  const checkId=(req,res,next)=>id(req.params.id||req.params.frameId)?next():next(fail(400,'Invalid ID'));
  const api=express.Router();
  const staff=express.Router();
  api.get('/health',(req,res)=>ok(res,{status:'ok'}));
  api.get('/frames/:id/reviews',checkId,wrap(async(req,res)=>ok(res,await Review.find({frameId:req.params.id}).sort('-createdAt').limit(50).select('name rating comment createdAt'))));
  api.post('/frames/:id/reviews',limit,auth,checkId,wrap(async(req,res)=>{
    const rating=Number(req.body?.rating),comment=req.body?.comment;
    if(!Number.isInteger(rating)||rating<1||rating>5||!str(comment,1000))throw fail(400,'Rating (1-5) and comment required');
    if(!await Frame.findOne({_id:req.params.id,isActive:true}))throw fail(404,'Frame not found');
    // One review per user per frame: posting again updates the old one.
    await Review.updateOne({frameId:req.params.id,userId:req.user._id},{$set:{name:req.user.name,rating,comment:comment.trim()}},{upsert:true,runValidators:true});
    ok(res,{saved:true},201);
  }));
  api.post('/auth/register',limit,wrap(async(req,res)=>{
    const {name,email,password}=req.body||{};
    if(!str(name,100)||!str(email,254)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())||typeof password!=='string'||password.length<8||Buffer.byteLength(password)>72)throw fail(400,'Valid name, email and password (8+ characters, max 72 bytes) required');
    const e=email.trim().toLowerCase();
    if(await User.findOne({email:e}))throw fail(409,'Email already registered');
    const u=await User.create({name:name.trim(),email:e,passwordHash:await bcrypt.hash(password,12),role:'user',isDisabled:false});
    return ok(res,{user:safe(u),token:token(u)},201);
  }));
  api.post('/auth/login',limit,wrap(async(req,res)=>{
    const {email,password}=req.body||{};
    if(!str(email,254)||typeof password!=='string'||Buffer.byteLength(password)>72)throw fail(400,'Email and password required');
    const query=User.findOne({email:email.trim().toLowerCase()});
    // Support schemas that exclude passwordHash by default.
    const u=await (typeof query.select==='function'?query.select('+passwordHash'):query);
    if(!u||u.isDisabled||!await bcrypt.compare(password,u.passwordHash))throw fail(401,'Invalid credentials or account unavailable');
    ok(res,{user:safe(u),token:token(u)});
  }));
  api.post('/auth/logout',auth,(req,res)=>ok(res,{message:'Clear the client token'}));
  api.get('/auth/me',auth,(req,res)=>ok(res,safe(req.user)));
  api.get('/frames',wrap(async(req,res)=>{
    const {q,type,colour,lensTint,sort,page}=req.query;
    const f={isActive:true};
    if(q!==undefined){if(!str(q,100))throw fail(400,'Invalid search');f.name={$regex:q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),$options:'i'}}
    if(type!==undefined){if(!str(type,80))throw fail(400,'Invalid type');f.type=type}
    for(const [key,val] of [['colours',colour],['lensTints',lensTint]]) if(val!==undefined){if(!hex(val))throw fail(400,'Invalid colour');f[key+'.hex']=val}
    const sorts={name:'name',price:'price','-price':'-price','-name':'-name'};
    if(sort!==undefined&&!Object.hasOwn(sorts,sort))throw fail(400,'Invalid sort');
    const p=page===undefined?1:Number(page);if(!Number.isSafeInteger(p)||p<1||p>10000)throw fail(400,'Invalid page');
    const rows=await Frame.find(f).sort(sorts[sort]||'name').skip((p-1)*50).limit(50);
    ok(res,rows);
  }));
  api.get('/frames/:id',checkId,wrap(async(req,res)=>{
    const f=await Frame.findOne({_id:req.params.id,isActive:true});if(!f)throw fail(404,'Frame not found');ok(res,f);
  }));
  const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:20*1024*1024,files:6,fields:15,fieldSize:1024*1024}}).fields([{name:'images',maxCount:5},{name:'model',maxCount:1}]);
  function saveFiles(files) {
    const pending=[];
    for(const [field,arr] of Object.entries(files||{}))for(const f of arr){
      const b=f.buffer;let ext;
      if(field==='model'&&b.length>=12&&b.toString('ascii',0,4)==='glTF'&&b.readUInt32LE(4)===2&&b.readUInt32LE(8)===b.length)ext='glb';
      if(field==='images'&&b.length>=8){
        if(b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))ext='png';
        else if(b[0]===255&&b[1]===216&&b[2]===255)ext='jpg';
        else if(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP')ext='webp';
      }
      if(!ext)throw fail(400,'Unsupported file content');
      pending.push({field,b,name:crypto.randomUUID()+'.'+ext});
    }
    const result={imageUrls:[]};
    for(const f of pending){fs.writeFileSync(path.join(uploadDir,f.name),f.b,{flag:'wx'});const url='/uploads/'+f.name;if(f.field==='model')result.modelUrl=url;else result.imageUrls.push(url)}
    return result;
  }
  staff.post('/frames',auth,admin,upload,wrap(async(req,res)=>{
    const fields=frameFields(req.body||{});const assets=saveFiles(req.files);
    const f=await Frame.create({...fields,...assets,isActive:fields.isActive??true,createdBy:req.user._id});
    ok(res,f,201);
  }));
  staff.patch('/frames/:id',auth,admin,checkId,upload,wrap(async(req,res)=>{
    const f=await Frame.findById(req.params.id);if(!f)throw fail(404,'Frame not found');
    const fields=frameFields(req.body||{},true), assets=saveFiles(req.files);
    if(assets.imageUrls.length)fields.imageUrls=assets.imageUrls;
    if(assets.modelUrl)fields.modelUrl=assets.modelUrl;
    Object.assign(f,fields);await f.save();ok(res,f);
  }));
  staff.delete('/frames/:id',auth,admin,checkId,wrap(async(req,res)=>{
    const f=await Frame.findById(req.params.id);if(!f)throw fail(404,'Frame not found');if(req.query.hard)await f.deleteOne();else{f.isActive=false;await f.save()}ok(res,{id:String(f._id)});
  }));
  staff.get('/users',auth,admin,wrap(async(req,res)=>ok(res,(await User.find({})).map(safe))));
  staff.patch('/users/:id/status',auth,admin,checkId,wrap(async(req,res)=>{
    if(typeof req.body?.isDisabled!=='boolean')throw fail(400,'Boolean isDisabled required');
    if(String(req.user._id)===req.params.id&&req.body.isDisabled)throw fail(400,'Cannot disable own account');
    const u=await User.findById(req.params.id);if(!u)throw fail(404,'User not found');u.isDisabled=req.body.isDisabled;await u.save();ok(res,safe(u));
  }));
  api.get('/looks',auth,wrap(async(req,res)=>ok(res,await SavedLook.find({userId:req.user._id}))));
  api.post('/looks',auth,wrap(async(req,res)=>{
    const {frameId,frameColour,lensTint,name}=req.body||{};
    if(!id(frameId)||!hex(frameColour)||!hex(lensTint)||!str(name,100))throw fail(400,'Invalid look');
    if(!await Frame.findOne({_id:frameId,isActive:true}))throw fail(404,'Frame not found');
    const extra={};
    if(req.body.optionalSnapshotUrl!==undefined) {
      const v=req.body.optionalSnapshotUrl;
      if(!str(v,2048)||!/^https:\/\//i.test(v))throw fail(400,'Snapshot URL must be an HTTPS URL');
      let url;try{url=new URL(v)}catch{throw fail(400,'Invalid snapshot URL')}
      if(url.protocol!=='https:'||url.username||url.password)throw fail(400,'Invalid snapshot URL');
      extra.optionalSnapshotUrl=v;
    }
    if(req.body.customization!==undefined) {
      const c=req.body.customization;
      if(!c||typeof c!=='object'||Array.isArray(c)||!c.parts||typeof c.parts!=='object'||Array.isArray(c.parts))throw fail(400,'Invalid customization');
      const parts={};
      for(const key of ['frame','lens']) {
        const v=c.parts[key];if(!v)continue;
        if(!hex(v.color)||!['matte','glossy','metallic','glass'].includes(v.material)||!['none','leather','fabric','wood'].includes(v.texture))throw fail(400,'Invalid part customization');
        parts[key]={color:v.color,material:v.material,texture:v.texture,emissiveOn:v.emissiveOn===true};
      }
      if(!parts.frame||!parts.lens)throw fail(400,'Both frame and lens required');
      // Refuse to silently drop data when the team's schema has not been extended.
      if(!SavedLook.schema || !SavedLook.schema.path('customization'))throw fail(409,'Database schema must support customization before saving full designs');
      extra.customization={parts};
    }
    const look=await SavedLook.create({userId:req.user._id,frameId,frameColour,lensTint,name:name.trim(),...extra,shareToken:crypto.randomBytes(24).toString('hex')});
    ok(res,look,201);
  }));
  api.patch('/looks/:id',auth,checkId,wrap(async(req,res)=>{
    if(!str(req.body?.name,100))throw fail(400,'Invalid name');
    const l=await SavedLook.findOne({_id:req.params.id,userId:req.user._id});if(!l)throw fail(404,'Look not found');
    l.name=req.body.name.trim();await l.save();ok(res,l);
  }));
  api.delete('/looks/:id',auth,checkId,wrap(async(req,res)=>{
    const l=await SavedLook.findOne({_id:req.params.id,userId:req.user._id});if(!l)throw fail(404,'Look not found');await l.deleteOne();ok(res,{id:req.params.id});
  }));
  api.get('/looks/shared/:token',wrap(async(req,res)=>{
    if(!/^[a-f0-9]{48}$/.test(req.params.token))throw fail(404,'Look not found');
    const l=await SavedLook.findOne({shareToken:req.params.token});if(!l)throw fail(404,'Look not found');
    const f=await Frame.findOne({_id:l.frameId,isActive:true});if(!f)throw fail(404,'Frame unavailable');
    ok(res,{name:l.name,frameId:String(l.frameId),frameColour:l.frameColour,lensTint:l.lensTint,...(l.optionalSnapshotUrl?{optionalSnapshotUrl:l.optionalSnapshotUrl}:{}),...(l.customization?{customization:l.customization}:{}),frame:f});
  }));
  api.get('/favourites',auth,wrap(async(req,res)=>ok(res,await Favourite.find({userId:req.user._id}))));
  api.post('/favourites/:frameId',auth,checkId,wrap(async(req,res)=>{
    if(!await Frame.findOne({_id:req.params.frameId,isActive:true}))throw fail(404,'Frame not found');
    const key={userId:req.user._id,frameId:req.params.frameId};
    let f=await Favourite.findOne(key);if(!f)f=await Favourite.create(key);ok(res,f,201);
  }));
  api.delete('/favourites/:frameId',auth,checkId,wrap(async(req,res)=>{
    const f=await Favourite.findOne({userId:req.user._id,frameId:req.params.frameId});if(!f)throw fail(404,'Favourite not found');await f.deleteOne();ok(res,{frameId:req.params.frameId});
  }));
  const email=x=>{if(!str(x,254)||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(x.trim()))throw fail(400,'Valid email required');return x.trim().toLowerCase()};
  api.post('/orders',limit,wrap(async(req,res)=>{
    const b=req.body||{};
    if(!str(b.customer,100)||!str(b.city,100)||!str(b.address,250)||!Array.isArray(b.items)||!b.items.length||b.items.length>20)throw fail(400,'Invalid order');
    const items=[];
    for(const i of b.items){
      if(!i||!id(i.frameId)||!Number.isInteger(i.qty)||i.qty<1||i.qty>20)throw fail(400,'Invalid order item');
      const f=await Frame.findOne({_id:i.frameId,isActive:true});if(!f)throw fail(404,'Frame unavailable');
      // Price always comes from the database, never from the browser.
      items.push({frameId:i.frameId,name:f.name,size:String(i.size||'M').slice(0,5),color:String(i.color||'').slice(0,40),qty:i.qty,price:f.price});
    }
    const contact=email(b.email);
    // Reserve stock first; give it back if anything fails.
    const taken=[];
    let o;
    try{
      for(const i of items){
        const r=await Frame.updateOne({_id:i.frameId,stock:{$gte:i.qty}},{$inc:{stock:-i.qty}});
        if(!r.modifiedCount)throw fail(409,i.name+' is out of stock or has less quantity available');
        taken.push(i);
      }
      o=await Order.create({number:'FF-ORD-'+crypto.randomBytes(4).toString('hex').toUpperCase(),customer:b.customer.trim(),email:contact,city:b.city.trim(),address:b.address.trim(),items,total:items.reduce((t,i)=>t+i.price*i.qty,0)});
    }catch(error){
      for(const i of taken)await Frame.updateOne({_id:i.frameId},{$inc:{stock:i.qty}});
      throw error;
    }
    ok(res,{number:o.number,total:o.total},201);
  }));
  api.post('/subscribers',limit,wrap(async(req,res)=>{
    const e=email(req.body?.email);
    try {
      if(!await Subscriber.findOne({email:e}))await Subscriber.create({email:e});
    } catch(error) {
      if(error.code!==11000)throw error;
    }
    ok(res,{subscribed:true},201);
  }));
  api.post('/messages',limit,wrap(async(req,res)=>{
    const {name,email:contactEmail,message}=req.body||{};
    if(!str(name,100)||!str(message,2000))throw fail(400,'Name and message are required');
    const record=await Message.create({name:name.trim(),email:email(contactEmail),message:message.trim()});
    ok(res,{sent:true,id:String(record._id)},201);
  }));
  // Private management area: lives at a secret path and answers 404 to everyone else.
  staff.post('/login',limit,wrap(async(req,res)=>{
    const {email:e,password}=req.body||{};
    if(!str(e,254)||typeof password!=='string'||Buffer.byteLength(password)>72)throw fail(401,'Invalid credentials');
    const query=User.findOne({email:e.trim().toLowerCase()});
    const u=await (typeof query.select==='function'?query.select('+passwordHash'):query);
    if(!u||u.isDisabled||u.role!=='admin'||!await bcrypt.compare(password,u.passwordHash))throw fail(401,'Invalid credentials');
    ok(res,{token:token(u)});
  }));
  staff.get('/data',auth,admin,wrap(async(req,res)=>ok(res,{frames:await Frame.find({}),orders:await Order.find({}),subscribers:await Subscriber.find({}),messages:await Message.find({}),users:(await User.find({})).map(safe),favourites:(await Favourite.find({})).length})));
  if(staffOn){
    api.use('/'+staffPath,staff);
    app.get('/'+staffPath,(req,res)=>{res.set({'Cache-Control':'no-store','X-Robots-Tag':'noindex'});res.sendFile(path.resolve(__dirname,'../private/console.html'))});
  }
  app.use('/api',api);
  app.use(express.static(path.resolve(__dirname,'../../client')));
  app.use((req,res)=>res.status(404).json({success:false,message:'Route not found'}));
  app.use((err,req,res,next)=>{
    let status=err.status||500,message=err.message;
    if(err.code===11000){status=409;message='Duplicate record'}
    else if(err.name==='ValidationError'||err.name==='CastError'||err instanceof multer.MulterError||err.type==='entity.parse.failed'){status=400;message='Invalid request data'}
    if(status>=500)message='Internal server error';
    res.status(status).json({success:false,message});
  });
  return app;
}
module.exports={createApp};

const {test}=require('node:test');
const assert=require('node:assert/strict');
const request=require('supertest');
const {createApp}=require('../src/app');
const bcrypt=require('bcrypt');
const jwt=require('jsonwebtoken');
const secret='test-secret-012345678901234567890123456789';
const uid='000000000000000000000001', aid='000000000000000000000002', fid='000000000000000000000003';
function setup(options={}){
 const users=[],frames=[],looks=[],favs=[],orders=[],subscribers=[],messages=[];let n=10;
 const match=(o,q)=>Object.entries(q).every(([k,v])=>String(o[k])===String(v));
 function model(rows){return {
  async findOne(q){return rows.find(x=>match(x,q))||null},
  async findById(id){return rows.find(x=>String(x._id)===String(id))||null},
  async create(data){const o={_id:(n++).toString(16).padStart(24,'0'),...data,async save(){return this},async deleteOne(){rows.splice(rows.indexOf(this),1)}};rows.push(o);return o},
  find(q){const a=rows.filter(x=>match(x,q));const chain={sort(){return chain},skip(){return chain},limit(){return Promise.resolve(a)},then(resolve,reject){return Promise.resolve(a).then(resolve,reject)}};return chain}
 }}
 const db={Order:model(orders),Subscriber:model(subscribers),Message:model(messages),User:model(users),Frame:model(frames),SavedLook:model(looks),Favourite:model(favs)};
 const app=createApp(db,{secret,adminPath:'staff-test-path-123',uploadDir:require('path').join(require('os').tmpdir(),'framefit-test'),...(options.clientUrl?{clientUrl:options.clientUrl}:{})});
 return {db,app,users,frames,looks,favs,orders,subscribers,messages,token:id=>jwt.sign({},secret,{subject:id})};
}
test('auth, admin, ownership, looks, favourites and disabled accounts',async()=>{
 const {db,app,token,users}=setup();const r=request(app);
 await db.User.create({_id:aid,name:'Admin',email:'admin@example.com',role:'admin',isDisabled:false,passwordHash:await bcrypt.hash('password123',4)});
 const admin='Bearer '+token(aid);
 let res=await r.post('/api/auth/register').send({name:'User',email:'user@example.com',password:'password123',role:'admin'});
 assert.equal(res.status,201);assert.equal(res.body.data.user.role,undefined);assert.equal(users.at(-1).role,'user');assert.equal(res.body.data.user.passwordHash,undefined);
 const user='Bearer '+res.body.data.token;const userId=res.body.data.user._id;
 assert.equal((await r.post('/api/auth/register').send({name:'User',email:'user@example.com',password:'password123'})).status,409);
 assert.equal((await r.post('/api/auth/login').send({email:'user@example.com',password:'wrong'})).status,401);
 assert.equal((await r.post('/api/auth/login').send({email:'user@example.com',password:'password123'})).status,200);
 assert.equal((await r.get('/api/auth/me')).status,401);
 assert.equal((await r.get('/api/auth/me').set('Authorization',user)).status,200);
 assert.equal((await r.post('/api/staff-test-path-123/frames').set('Authorization',user).send({name:'Test',type:'round'})).status,404);
 res=await r.post('/api/staff-test-path-123/frames').set('Authorization',admin).send({name:'Round',type:'round',price:10,colours:[{name:'Black',hex:'#000000'}],lensTints:[{name:'Grey',hex:'#777777'}]});
 assert.equal(res.status,201);const frameId=res.body.data._id;
 assert.equal((await r.get('/api/frames')).body.data.length,1);
 assert.equal((await r.get('/api/frames/'+frameId)).status,200);
 assert.equal((await r.patch('/api/staff-test-path-123/frames/'+frameId).set('Authorization',admin).send({price:12})).status,200);
 res=await r.post('/api/looks').set('Authorization',user).send({frameId,frameColour:'#000000',lensTint:'#777777',name:'My look'});
 assert.equal(res.status,201);const look=res.body.data;
 assert.equal((await r.get('/api/looks').set('Authorization',user)).body.data.length,1);
 assert.equal((await r.patch('/api/looks/'+look._id).set('Authorization',admin).send({name:'Other'})).status,404);
 assert.equal((await r.patch('/api/looks/'+look._id).set('Authorization',user).send({name:'Renamed'})).status,200);
 assert.equal((await r.get('/api/looks/shared/'+look.shareToken)).body.data.name,'Renamed');
 assert.equal((await r.post('/api/favourites/'+frameId).set('Authorization',user)).status,201);
 assert.equal((await r.get('/api/favourites').set('Authorization',user)).body.data.length,1);
 assert.equal((await r.delete('/api/favourites/'+frameId).set('Authorization',user)).status,200);
 assert.equal((await r.get('/api/staff-test-path-123/users').set('Authorization',user)).status,404);
 assert.equal((await r.get('/api/staff-test-path-123/users').set('Authorization',admin)).status,200);
 assert.equal((await r.patch('/api/staff-test-path-123/users/'+userId+'/status').set('Authorization',admin).send({isDisabled:true})).status,200);
 assert.equal((await r.get('/api/auth/me').set('Authorization',user)).status,401);
 assert.equal((await r.patch('/api/staff-test-path-123/users/'+userId+'/status').set('Authorization',admin).send({isDisabled:false})).status,200);
 assert.equal((await r.post('/api/auth/logout').set('Authorization',user)).status,200);
 assert.equal((await r.delete('/api/looks/'+look._id).set('Authorization',user)).status,200);
 assert.equal((await r.delete('/api/staff-test-path-123/frames/'+frameId).set('Authorization',admin)).status,200);
 assert.equal((await r.get('/api/frames/'+frameId)).status,404);
});
test('private area is hidden; orders use database prices',async()=>{
 const {db,app,orders}=setup();const r=request(app);
 await db.User.create({_id:aid,email:'a@example.com',role:'user',isDisabled:false,passwordHash:await bcrypt.hash('password123',4)});
 assert.equal((await r.post('/api/staff-test-path-123/login').send({email:'a@example.com',password:'password123'})).status,401);
 assert.equal((await r.get('/api/admin/users')).status,404);
 await db.Frame.create({_id:fid,name:'X',price:500,isActive:true});db.Frame.updateOne=async()=>({modifiedCount:1});
 const res=await r.post('/api/orders').send({customer:'A',email:'a@example.com',city:'Lahore',address:'Street 1',items:[{frameId:fid,qty:2,price:1}]});
 assert.equal(res.status,201);assert.equal(res.body.data.total,1000);
 assert.equal(orders.length,1);assert.equal(orders[0].items[0].price,500);
 assert.equal((await r.get('/')).status,200);
});
test('contact messages are stored and newsletter signups are repeat-safe',async()=>{
 const {app,messages,subscribers}=setup();const r=request(app);
 let res=await r.post('/api/messages').send({name:'Test User',email:'USER@example.com',message:'Please contact me',attachment:'data:image/jpeg;base64,SGVsbG8='});
 assert.equal(res.status,201);assert.equal(messages.length,1);
 assert.deepEqual({name:messages[0].name,email:messages[0].email,message:messages[0].message},{name:'Test User',email:'user@example.com',message:'Please contact me'});
 assert.equal(messages[0].attachment,undefined);
 assert.equal((await r.post('/api/messages').send({name:'User',email:'bad-email',message:'Hello'})).status,400);
 assert.equal((await r.post('/api/subscribers').send({email:'USER@example.com'})).status,201);
 assert.equal((await r.post('/api/subscribers').send({email:'user@example.com'})).status,201);
 assert.equal(subscribers.length,1);assert.equal(subscribers[0].email,'user@example.com');
});
test('local frontend origin can make API requests even with a stale CLIENT_URL setting',async()=>{
 const {app}=setup({clientUrl:'http://localhost:5000'});const r=request(app);
 const res=await r.options('/api/auth/login').set('Origin','http://localhost:5173').set('Access-Control-Request-Method','POST');
 assert.equal(res.headers['access-control-allow-origin'],'http://localhost:5173');
});

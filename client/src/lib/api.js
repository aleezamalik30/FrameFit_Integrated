import {demoFrames as seedFrames,demoUsers} from '../data/mockData.js';
const API_URL=(import.meta.env.VITE_API_URL||'http://localhost:5000/api').replace(/\/$/,'');
const MOCK=String(import.meta.env.VITE_USE_MOCKS??'true').toLowerCase()==='true';
const TOKEN_KEY='framefit:token';
export const tokenStore={get:()=>localStorage.getItem(TOKEN_KEY),set:t=>localStorage.setItem(TOKEN_KEY,t),clear:()=>localStorage.removeItem(TOKEN_KEY)};
const MOCK_KEY='framefit:mock-state';
const freshMockState=()=>({frames:[...seedFrames],users:[...demoUsers],looks:[],favourites:[]});
function readMockState(){try{const raw=localStorage.getItem(MOCK_KEY);if(raw){const parsed=JSON.parse(raw);if(parsed&&Array.isArray(parsed.frames)&&Array.isArray(parsed.users))return {...freshMockState(),...parsed};}}catch{}return freshMockState();}
let mockState=readMockState();
let demoFrames=mockState.frames;let mockUsers=mockState.users;let mockLooks=mockState.looks;let mockFavourites=mockState.favourites;
function persistMockState(){try{localStorage.setItem(MOCK_KEY,JSON.stringify({frames:demoFrames,users:mockUsers,looks:mockLooks,favourites:mockFavourites}));}catch(error){console.warn('FrameFit mock data could not be persisted in this browser.',error);}}
const ok=data=>({success:true,data});
async function imageDataUrl(file){
 try{
  if(typeof createImageBitmap==='function'){
   const bitmap=await createImageBitmap(file);const scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();return canvas.toDataURL('image/jpeg',0.78);
  }
 }catch{}
 return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});
}

async function mock(method,path,body){
 const parsed=new URL(path,'http://framefit.local'), pathname=parsed.pathname;
 if(pathname==='/auth/register'&&method==='POST'){if(typeof body.name!=='string'||!body.name.trim()||typeof body.email!=='string'||!body.email.includes('@')||typeof body.password!=='string'||body.password.length<8)throw {status:400,message:'Valid name, email and password (8+ characters) required'};const email=body.email.toLowerCase();if(mockUsers.some(u=>u.email===email))throw {status:409,message:'Email already registered'};const u={_id:crypto.randomUUID().replaceAll('-','').slice(0,24),name:body.name,email,role:'user',isDisabled:false,createdAt:new Date().toISOString(),password:body.password};mockUsers.push(u);persistMockState();return ok({user:publicUser(u),token:'mock.'+u._id});}
 if(pathname==='/auth/login'&&method==='POST'){const u=mockUsers.find(x=>x.email===body.email.toLowerCase()&&x.password===body.password&&!x.isDisabled);if(!u)throw {status:401,message:'Invalid credentials or account unavailable'};return ok({user:publicUser(u),token:'mock.'+u._id});}
 const user=currentMockUser(); if(pathname==='/auth/me'&&method==='GET'){if(!user)throw {status:401,message:'Authentication required'};return ok(publicUser(user));}
 if(pathname==='/auth/logout'&&method==='POST')return ok({message:'Clear the client token'});
 if(pathname==='/frames'&&method==='GET'){let a=[...demoFrames].filter(f=>f.isActive);const q=parsed.searchParams.get('q')?.toLowerCase(),t=parsed.searchParams.get('type'),c=parsed.searchParams.get('colour'),lt=parsed.searchParams.get('lensTint'),sort=parsed.searchParams.get('sort')||'name';if(q)a=a.filter(f=>f.name.toLowerCase().includes(q));if(t)a=a.filter(f=>f.type===t);if(c)a=a.filter(f=>f.colours.some(x=>x.hex.toLowerCase()===c.toLowerCase()));if(lt)a=a.filter(f=>f.lensTints.some(x=>x.hex.toLowerCase()===lt.toLowerCase()));a.sort((x,y)=>sort==='-price'?y.price-x.price:sort==='price'?x.price-y.price:sort==='-name'?y.name.localeCompare(x.name):x.name.localeCompare(y.name));return ok(a.slice(((Number(parsed.searchParams.get('page'))||1)-1)*50, (Number(parsed.searchParams.get('page'))||1)*50));}
 if(pathname.startsWith('/frames/')&&method==='GET'){const f=demoFrames.find(x=>x._id===pathname.split('/')[2]&&x.isActive);if(!f)throw {status:404,message:'Frame not found'};return ok(f);}
 if(pathname==='/frames'&&method==='POST'){if(user?.role!=='admin')throw {status:403,message:'Admin required'};const f={...body,_id:crypto.randomUUID().replaceAll('-','').slice(0,24),imageUrls:body.imageUrls||[],isActive:true};demoFrames.push(f);persistMockState();return ok(f);}
 if(pathname.startsWith('/frames/')&&method==='PATCH'){if(user?.role!=='admin')throw {status:403,message:'Admin required'};const f=demoFrames.find(x=>x._id===pathname.split('/')[2]);Object.assign(f,body);persistMockState();return ok(f);}
 if(pathname.startsWith('/frames/')&&method==='DELETE'){if(user?.role!=='admin')throw {status:403,message:'Admin required'};const f=demoFrames.find(x=>x._id===pathname.split('/')[2]);f.isActive=false;persistMockState();return ok({id:f._id});}
 if(pathname==='/admin/users'&&method==='GET'){if(user?.role!=='admin')throw {status:403,message:'Admin required'};return ok(mockUsers.map(publicUser));}
 if(pathname.startsWith('/admin/users/')&&method==='PATCH'){if(user?.role!=='admin')throw {status:403,message:'Admin required'};const u=mockUsers.find(x=>x._id===pathname.split('/')[3]);u.isDisabled=body.isDisabled;persistMockState();return ok(publicUser(u));}
 if(pathname==='/looks'&&method==='GET'){if(!user)throw {status:401,message:'Authentication required'};return ok(mockLooks.filter(x=>x.userId===user._id));}
 if(pathname==='/looks'&&method==='POST'){if(!user)throw {status:401,message:'Authentication required'};const l={...body,_id:crypto.randomUUID().replaceAll('-','').slice(0,24),userId:user._id,shareToken:crypto.randomUUID().replaceAll('-','').repeat(2).slice(0,48),createdAt:new Date().toISOString()};mockLooks.push(l);persistMockState();return ok(l);}
 if(pathname.startsWith('/looks/shared/')){const l=mockLooks.find(x=>x.shareToken===pathname.split('/')[3]);if(!l)throw {status:404,message:'Look not found'};const {name,frameId,frameColour,lensTint,optionalSnapshotUrl,customization}=l;const frame=demoFrames.find(f=>f._id===frameId&&f.isActive);if(!frame)throw {status:404,message:'Frame unavailable'};return ok({name,frameId,frameColour,lensTint,...(optionalSnapshotUrl?{optionalSnapshotUrl}:{}),...(customization?{customization}:{}),frame});}
 if(pathname.startsWith('/looks/')&&method==='PATCH'){const l=mockLooks.find(x=>x._id===pathname.split('/')[2]&&x.userId===user?._id);if(!l)throw {status:404,message:'Look not found'};l.name=body.name;persistMockState();return ok(l);}
 if(pathname.startsWith('/looks/')&&method==='DELETE'){mockLooks=mockLooks.filter(x=>x._id!==pathname.split('/')[2]||x.userId!==user?._id);persistMockState();return ok({id:pathname.split('/')[2]});}
 if(pathname==='/favourites'&&method==='GET'){if(!user)throw {status:401,message:'Authentication required'};return ok(mockFavourites.filter(x=>x.userId===user._id));}
 if(pathname.startsWith('/favourites/')&&method==='POST'){if(!user)throw {status:401,message:'Authentication required'};const frameId=pathname.split('/')[2];let f=mockFavourites.find(x=>x.userId===user._id&&x.frameId===frameId);if(!f){f={_id:crypto.randomUUID().replaceAll('-','').slice(0,24),userId:user._id,frameId};mockFavourites.push(f);persistMockState();}return ok(f);}
 if(pathname.startsWith('/favourites/')&&method==='DELETE'){mockFavourites=mockFavourites.filter(x=>x.userId!==user?._id||x.frameId!==pathname.split('/')[2]);persistMockState();return ok({frameId:pathname.split('/')[2]});}
 throw {status:404,message:'Mock route not implemented'};
}
function publicUser(u){const {_id,name,email,role,isDisabled,createdAt}=u;return {_id,name,email,role,isDisabled,createdAt};}
function currentMockUser(){const t=tokenStore.get();const u=t?.startsWith('mock.')?mockUsers.find(x=>x._id===t.slice(5)):null;return u&&!u.isDisabled?u:null;}
export async function request(path,{method='GET',body,formData,auth=true,headers={}}={}){
 if(MOCK){let mockBody=body||{};if(formData instanceof FormData){mockBody={};const uploadedImages=[];for(const [k,v] of formData.entries()){if(typeof File!=='undefined'&&v instanceof File){if(k==='images'&&v.type.startsWith('image/'))uploadedImages.push(await imageDataUrl(v));if(k==='model'&&v.name.toLowerCase().endsWith('.glb')){const known=['glasses-aviator.glb','glasses-browline.glb','glasses-rectangle.glb','glasses-round.glb','glasses-square.glb','glasses-wayfarer.glb'];if(known.includes(v.name))mockBody.modelUrl='/models/'+v.name;}continue;}try{mockBody[k]=JSON.parse(v)}catch{mockBody[k]=v}}if(uploadedImages.length)mockBody.imageUrls=uploadedImages;}const result=await mock(method,path,mockBody);return result.data;}
 const h={...headers};if(auth&&tokenStore.get())h.Authorization=`Bearer ${tokenStore.get()}`;
 let payload=formData||body;
 if(body&&!(body instanceof FormData))h['Content-Type']='application/json';
 let res;
 try{res=await fetch(API_URL+path,{method,headers:h,body:body instanceof FormData?body:formData||(body?JSON.stringify(body):undefined)});}
 catch{throw {status:0,message:'Cannot reach the FrameFit API. Check the server and VITE_API_URL.'};}
 let data;try{data=await res.json()}catch{throw {status:res.status,message:'The server returned an unreadable response.'};}
 if(!res.ok||data.success===false)throw {status:res.status,message:data.message||'Request failed'};
 return data.data;
}
export const api={
 register:b=>request('/auth/register',{method:'POST',body:b,auth:false}),
 login:b=>request('/auth/login',{method:'POST',body:b,auth:false}),
 logout:()=>request('/auth/logout',{method:'POST'}),
 me:()=>request('/auth/me'),
 frames:params=>{const clean=Object.fromEntries(Object.entries(params||{}).filter(([,v])=>v!==undefined&&v!==null&&v!==''));return request('/frames'+(Object.keys(clean).length?'?'+new URLSearchParams(clean):''),{auth:false})},
 frame:id=>request('/frames/'+id,{auth:false}),
 createFrame:formData=>request('/frames',{method:'POST',formData}),
 updateFrame:(id,formData)=>request('/frames/'+id,{method:'PATCH',formData}),
 deleteFrame:id=>request('/frames/'+id,{method:'DELETE'}),
 users:()=>request('/admin/users'),
 setUserStatus:(id,isDisabled)=>request('/admin/users/'+id+'/status',{method:'PATCH',body:{isDisabled}}),
 looks:()=>request('/looks'),
 saveLook:b=>request('/looks',{method:'POST',body:b}),
 renameLook:(id,name)=>request('/looks/'+id,{method:'PATCH',body:{name}}),
 deleteLook:id=>request('/looks/'+id,{method:'DELETE'}),
 sharedLook:t=>request('/looks/shared/'+t,{auth:false}),
 favourites:()=>request('/favourites'),
 addFavourite:id=>request('/favourites/'+id,{method:'POST'}),
 removeFavourite:id=>request('/favourites/'+id,{method:'DELETE'})
};

export const BRAND={name:'FrameFit',tagline:'Find your frame. See it on you.',description:'Explore the collection, compare real product details and see supported frames on you with virtual try-on.',email:'hello@framefit.demo',phone:'Student project demo',hours:'Online experience',address:'FrameFit university project'};
export const CATEGORIES=[{slug:'glasses',name:'Glasses',blurb:'Explore frames and find a look that feels like you.'}];
export const getCategoryBySlug=s=>CATEGORIES.find(c=>c.slug===s);
export const colorName=h=>({ '#111827':'Black','#0B2A6B':'Navy','#78350F':'Brown','#F59E0B':'Gold','#93C5FD':'Sky Blue','#14B8A6':'Teal','#DC2626':'Red'}[String(h||'').toUpperCase()]||h);
export const cap=s=>s?s[0].toUpperCase()+s.slice(1):'';
export const money=n=>`$${Number(n||0).toFixed(0)}`;
export const slugForCategoryName=()=> 'glasses';
export const NAV_LINKS=[{to:'/favourites',label:'Favourites'}];
export const FOOTER={support:[{to:'/explore',label:'Explore glasses'}],company:[{to:'/favourites',label:'Favourites'}],policies:[],social:[]};

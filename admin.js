(function(){
var c=window.KHALIFA_CONFIG,db=window.supabase&&c?window.supabase.createClient(c.supabaseUrl,c.supabaseKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'implicit'}}):null,$=function(id){return document.getElementById(id)},rows=[],adminEmail='af8440653@gmail.com',checking=false,setupRequired=false;
function msg(id,s,bad){var e=$(id);if(e){e.textContent=s;e.style.color=bad?'#b00020':'#087443'}}
function showLoginMode(mode){
$('password-setup').hidden=mode!=='setup';
$('password-login-wrap').hidden=mode!=='password';
$('login').hidden=!(mode==='password'&&setupRequired);
}
async function openAdmin(user){
if(!user||(user.email||'').toLowerCase()!==adminEmail){await db.auth.signOut();msg('login-msg','هذا البريد غير مصرح له بإدارة الموقع.',true);return}
var meta=user.user_metadata||{};
if(meta.admin_password_set!==true){$('admin-login').hidden=false;$('admin-panel').hidden=true;showLoginMode('setup');msg('login-msg','تم تأكيد بريد المدير. أنشئ كلمة مرور خاصة لفتح لوحة التحكم بعد ذلك.',false);return}
var claim=await db.rpc('claim_site_admin');
if(claim.error){msg('login-msg','تعذر اعتماد صلاحية المدير: '+claim.error.message,true);return}
var a=await db.from('site_admins').select('user_id').eq('user_id',user.id).maybeSingle();
if(!a.error&&a.data){$('admin-login').hidden=true;$('admin-panel').hidden=false;await load()}
else msg('login-msg','تم التحقق من البريد لكن صلاحية المدير لم تُعتمد.',true);
}
async function check(){
if(!db||checking)return;checking=true;
try{
var hash=new URLSearchParams(location.hash.replace(/^#/,'')),authError=hash.get('error_description')||hash.get('error');
if(authError){msg('login-msg','تعذر تأكيد الدخول: '+authError.replace(/\\+/g,' '),true);history.replaceState(null,'',location.pathname+location.search);checking=false;return}
var sessionResult=await db.auth.getSession(),session=sessionResult.data&&sessionResult.data.session;
if(!session){$('admin-login').hidden=false;$('admin-panel').hidden=true;var setup=await db.rpc('admin_password_setup_required');setupRequired=!setup.error&&setup.data===true;showLoginMode('password');checking=false;return}
var userResult=await db.auth.getUser(),user=userResult.data&&userResult.data.user;
await openAdmin(user);
}catch(e){msg('login-msg','حدث خطأ أثناء إكمال تسجيل الدخول: '+(e.message||e),true)}
checking=false;
}
async function initializeAuth(){
if(!db){msg('login-msg','تعذر الاتصال بقاعدة البيانات.',true);return}
try{
var params=new URLSearchParams(location.search),code=params.get('code');
if(code){var exchanged=await db.auth.exchangeCodeForSession(code);if(exchanged.error)msg('login-msg','تعذر إكمال رابط الدخول: '+exchanged.error.message,true);else history.replaceState(null,'',location.pathname)}
await check();
db.auth.onAuthStateChange(function(event,session){
if(event==='PASSWORD_RECOVERY'&&session){showLoginMode('setup');msg('login-msg','اكتب كلمة المرور الجديدة لإكمال الدخول.',false);return}
if(session&&['SIGNED_IN','TOKEN_REFRESHED','INITIAL_SESSION'].includes(event))Promise.resolve().then(check);
});
}catch(e){msg('login-msg','تعذر قراءة رابط التأكيد: '+(e.message||e),true)}
}
async function upload(inputId,column){var file=$(inputId).files[0];if(!file)return;msg('image-status','جاري رفع الصورة...');var ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,''),path='site/'+column+'-'+Date.now()+'.'+ext;var up=await db.storage.from(c.storageBucket).upload(path,file,{upsert:true,contentType:file.type});if(up.error){msg('image-status','فشل الرفع: '+up.error.message,true);return}var url=db.storage.from(c.storageBucket).getPublicUrl(path).data.publicUrl;var setting={};setting[column]=url;var saved=await db.from('site_settings').update(setting).eq('id',1);msg('image-status',saved.error?'تعذر حفظ الإعداد: '+saved.error.message:'تم حفظ الصورة بنجاح.');}
var imageMap={'logo-file':'logo_url','home-file':'home_hero_image_url','client-file':'client_banner_image_url','product-page-file':'product_page_banner_image_url'};Object.keys(imageMap).forEach(function(id){var input=$(id);if(input)input.addEventListener('change',function(){upload(id,imageMap[id])})});
async function stats(){var a=await db.from('page_views').select('id',{count:'exact',head:true}),b=await db.from('page_views').select('id',{count:'exact',head:true}).not('product_id','is',null),p=await db.from('products').select('id',{count:'exact',head:true});$('total-views').textContent=a.count==null?'—':a.count.toLocaleString('en-US');$('product-views').textContent=b.count==null?'—':b.count.toLocaleString('en-US');$('product-count').textContent=p.count==null?'—':p.count}
async function load(){var r=await db.from('products').select('*').order('sort_order',{ascending:true});if(r.error){$('admin-products').textContent='تعذر تحميل المنتجات: '+r.error.message;return}rows=r.data||[];var ir=await db.from('product_images').select('product_id,image_url,sort_order').order('sort_order');var images=ir.data||[];await stats();$('admin-products').innerHTML=rows.map(function(p,i){var pics=images.filter(function(x){return x.product_id===p.id});return '<section class="admin-product"><button type="button" class="admin-product-open" aria-expanded="false" data-admin-product="'+escapeAttr(p.slug)+'"><span>'+escapeHtml(p.name)+'</span><small>فتح صور المنتج وتفاصيله　⌄</small></button><div class="admin-product-content" hidden><div class="admin-product-preview">'+(pics.length?pics.map(function(x){return '<img src="'+escapeAttr(x.image_url)+'" alt="صورة عمل">'}).join(''):'<span>لم تضاف صور لهذا المنتج بعد</span>')+'</div><div class="admin-product-grid"><label>اسم المنتج<input id="name-'+i+'" value="'+escapeAttr(p.name)+'"></label><label>الرابط المختصر<input id="slug-'+i+'" value="'+escapeAttr(p.slug)+'"></label><label>السعر بالمتر بالجنيه<input type="number" min="0" id="price-'+i+'" value="'+Number(p.price_egp||0)+'"></label><label>ترتيب العرض<input type="number" id="order-'+i+'" value="'+Number(p.sort_order||0)+'"></label></div><label>وصف مختصر<input id="short-'+i+'" value="'+escapeAttr(p.short_description||'')+'"></label><label>التفاصيل<textarea id="desc-'+i+'" rows="3">'+escapeHtml(p.details||'')+'</textarea></label><label>صور المنتج (يمكن اختيار أكثر من صورة)<input type="file" accept="image/*" id="images-'+i+'" multiple></label><div class="admin-product-actions"><button class="btn btn-red" data-save="'+i+'">حفظ التعديلات</button><button class="danger-btn" data-delete="'+i+'">حذف المنتج</button><span id="status-'+i+'"></span></div></div></section>'}).join('');document.querySelectorAll('[data-admin-product]').forEach(function(b){b.onclick=function(){var panel=b.nextElementSibling,panelOpen=!panel.hidden;panel.hidden=panelOpen;b.setAttribute('aria-expanded',String(!panelOpen));b.querySelector('small').textContent=panelOpen?'فتح صور المنتج وتفاصيله　⌄':'إخفاء تفاصيل المنتج　⌃'}});var requested=new URLSearchParams(location.search).get('product');if(requested){var target=document.querySelector('[data-admin-product="'+CSS.escape(requested)+'"]');if(target){target.click();target.scrollIntoView({behavior:'smooth',block:'start'})}}document.querySelectorAll('[data-save]').forEach(function(b){b.onclick=function(){save(+b.dataset.save)}});document.querySelectorAll('[data-delete]').forEach(function(b){b.onclick=function(){remove(+b.dataset.delete)}})}
function escapeHtml(s){return String(s||'').replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}function escapeAttr(s){return escapeHtml(s)}
async function save(i){var p=rows[i],data={name:$('name-'+i).value.trim(),slug:$('slug-'+i).value.trim(),price_egp:Number($('price-'+i).value),short_description:$('short-'+i).value,details:$('desc-'+i).value,sort_order:Number($('order-'+i).value)};var r=await db.from('products').update(data).eq('id',p.id);var files=Array.from($('images-'+i).files||[]);if(!r.error&&files.length){var existing=await db.from('product_images').select('sort_order').eq('product_id',p.id).order('sort_order',{ascending:false}).limit(1);var start=existing.data&&existing.data.length?Number(existing.data[0].sort_order)+1:0;for(var n=0;n<files.length;n++){var f=files[n],ext=(f.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,''),path='products/'+p.id+'-'+Date.now()+'-'+n+'.'+ext,up=await db.storage.from(c.storageBucket).upload(path,f,{upsert:false,contentType:f.type});if(up.error){r=up;break}var url=db.storage.from(c.storageBucket).getPublicUrl(path).data.publicUrl;var ins=await db.from('product_images').insert({product_id:p.id,image_url:url,alt_text:p.name,sort_order:start+n});if(ins.error){r=ins;break}}}msg('status-'+i,r.error?'تعذر الحفظ: '+r.error.message:'تم الحفظ بنجاح — التغييرات تظهر في صفحة العميل.');if(!r.error)load()}
async function add(){var name=prompt('اكتب اسم المنتج الجديد');if(!name)return;var slug=prompt('اكتب رابطًا مختصرًا بالإنجليزية (مثال: acrylic-letters)');if(!slug)return;var r=await db.from('products').insert({name:name,slug:slug,short_description:'',details:'',price_egp:0,price_label:'سعر المتر',is_active:true,sort_order:rows.length}).select();if(r.error){alert('تعذر إضافة المنتج: '+r.error.message);return}load()}
async function remove(i){var p=rows[i];if(!confirm('هل تريد حذف المنتج '+p.name+'؟'))return;var r=await db.from('products').delete().eq('id',p.id);if(r.error){alert('تعذر حذف المنتج: '+r.error.message);return}load()}
$('login').onclick=async function(){
if(!db){msg('login-msg','تعذر الاتصال بقاعدة البيانات.',true);return}
var redirectUrl=new URL('admin.html',location.href).href;
var r=await db.auth.resetPasswordForEmail(adminEmail,{redirectTo:redirectUrl});
if(r.error)msg('login-msg','تعذر إرسال رابط إعداد كلمة المرور لمرة واحدة: '+r.error.message,true);
else msg('login-msg','تم إرسال رابط تأكيد لمرة واحدة إلى بريد المدير لإعداد كلمة المرور فقط. بعد حفظها، سيكون الدخول بالرقم السري دون استخدام البريد.',false);
};
$('password-login').onclick=async function(){
var password=$('admin-password').value;
if(!password){msg('login-msg','اكتب كلمة المرور أولًا.',true);return}
var r=await db.auth.signInWithPassword({email:adminEmail,password:password});
if(r.error){msg('login-msg','تعذر الدخول: '+r.error.message,true);return}
var marked=await db.auth.updateUser({data:{admin_password_set:true}});
if(marked.error){msg('login-msg','تم التحقق من كلمة المرور لكن تعذر حفظ حالة الإعداد: '+marked.error.message,true);return}
await openAdmin(marked.data.user);
};
$('save-admin-password').onclick=async function(){
var p=$('new-admin-password').value,q=$('confirm-admin-password').value;
if(p.length<8){msg('login-msg','كلمة المرور يجب ألا تقل عن 8 أحرف.',true);return}
if(p!==q){msg('login-msg','كلمتا المرور غير متطابقتين.',true);return}
var r=await db.auth.updateUser({password:p,data:{admin_password_set:true}});
if(r.error){msg('login-msg','تعذر حفظ كلمة المرور: '+r.error.message,true);return}
msg('login-msg','تم إنشاء كلمة المرور. جاري فتح لوحة التحكم...',false);
await openAdmin(r.data.user);
};
$('logout').onclick=function(){db.auth.signOut().then(function(){location.href='index.html'})};$('add-product').onclick=add;initializeAuth();
})();
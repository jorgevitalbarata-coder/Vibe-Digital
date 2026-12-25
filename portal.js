(() => {
'use strict';
const BUCKET='vibe-client-files';
const $=id=>document.getElementById(id);
let supabase=null,user=null,isAdmin=false,projects=[],posts=[],portfolioItems=[],profiles=[],requests=[],projectRequests=[],activity=[],activityExpanded=false,files=[],projectNotifications=[],clientPlanRequests=[],chatMessages=[],chatFavorites=[],crmOpportunities=[],crmInteractions=[],activeChatClientId=null,chatHoldTimer=null,mode='login';
let realtimeChannel=null,refreshInterval=null,liveRefreshTimeout=null,dataRefreshInProgress=false,dataRefreshQueued=false,visibilityRefreshBound=false;
const THEME_KEY='vibeDigitalTheme';
const VIBE_THEME_KEY='vibeDigitalBrandTheme';
const VIBE_THEMES=['electric-royal','crimson-red','emerald-green','amber-gold','electric-violet','cyan-pulse','coral-orange','magenta-rose','lime-chartreuse','indigo-navy','teal-mint','terracotta-rust','orchid-plum','canary-yellow','slate-charcoal','sky-cobalt'];
function applyPortalTheme(theme){
 const selected=theme==='dark'?'dark':'light';
 document.documentElement.dataset.theme=selected;
 document.querySelectorAll('[data-theme-choice]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.themeChoice===selected)));
 return selected;
}
function applyVibeBrandTheme(theme){
 const selected=VIBE_THEMES.includes(theme)?theme:'electric-royal';
 document.documentElement.dataset.vibeTheme=selected;
 document.querySelectorAll('[data-vibe-theme-choice]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.vibeThemeChoice===selected)));
 return selected;
}
function showThemeStatus(message){const status=$('themeStatus');if(status)status.textContent=message}
async function persistVibeTheme(theme){
 const selected=applyVibeBrandTheme(theme);
 try{
  if(!supabase||!user)throw new Error('Inicia sessão para guardar o tema na tua conta.');
  const {data,error}=await supabase.auth.updateUser({data:{vibe_brand_theme:selected}});
  if(error)throw error;
  user=data.user||{...user,user_metadata:{...(user.user_metadata||{}),vibe_brand_theme:selected}};
  try{localStorage.setItem(VIBE_THEME_KEY,selected)}catch{}
  showThemeStatus('Tema '+selected+' guardado na tua conta.');
  return true;
 }catch(error){
  showThemeStatus('Não foi possível guardar o tema: '+(error.message||'erro desconhecido'));
  return false;
 }
}
applyPortalTheme(localStorage.getItem(THEME_KEY)||'light');
applyVibeBrandTheme(localStorage.getItem(VIBE_THEME_KEY)||'electric-royal');
document.querySelectorAll('[data-theme-choice]').forEach(button=>button.addEventListener('click',async()=>{
 const selected=applyPortalTheme(button.dataset.themeChoice);
 try{localStorage.setItem(THEME_KEY,selected)}catch{}
 if(supabase&&user){const {data,error}=await supabase.auth.updateUser({data:{vibe_display_mode:selected}});if(error)showThemeStatus('Modo alterado neste dispositivo, mas não foi possível sincronizar a conta.');else{if(data?.user)user=data.user;showThemeStatus(selected==='dark'?'Modo escuro guardado na conta.':'Modo claro guardado na conta.');}}
 else showThemeStatus(selected==='dark'?'Modo escuro ativado.':'Modo claro ativado.');
}));
document.querySelectorAll('[data-vibe-theme-choice]').forEach(button=>button.addEventListener('click',()=>persistVibeTheme(button.dataset.vibeThemeChoice)));
const RETURN_KEY='vibeDigitalAfterLogin';
function safeReturnTarget(raw){
 if(!raw)return '';
 try{const target=new URL(raw,window.location.origin);if(target.origin!==window.location.origin||!['/','/index.html'].includes(target.pathname)||target.hash!=='#contacto')return '';return target.pathname+target.hash;}catch{return ''}
}
const requestedReturn=safeReturnTarget(new URLSearchParams(window.location.search).get('returnTo'));
if(requestedReturn)localStorage.setItem(RETURN_KEY,requestedReturn);
function redirectAfterLogin(){
 const target=requestedReturn||safeReturnTarget(localStorage.getItem(RETURN_KEY));
 if(!target)return false;
 localStorage.removeItem(RETURN_KEY);
 window.location.replace(target);
 return true;
}
const navItems=()=>isClientUI()?[['overview','house','Início'],['projects','folder','Projetos'],['plans','credit-card','Planos'],['chat','messages-square','Chat'],['notifications','bell','Notificações'],['content','file-text','Conteúdos'],['approvals','check-circle','Aprovações'],['files','folder-open','Centro de ficheiros'],['referrals','gift','Recomendações'],['help','circle-help','Centro de ajuda'],['settings','settings','Definições']]:[['overview','house','Início'],['projects','folder','Projetos'],['archived','archive','Arquivados / Terminados'],['project-requests','inbox','Pedidos de projetos'],['deliveries','package-check','Entregas'],['monthly-plans','credit-card','Planos mensais'],['admin-notifications','bell','Notificações'],['universe-publications','camera','Universo Vibe — Publicações'],['content','file-text','Conteúdos'],['approvals','check-circle','Aprovações'],['clients','users','Clientes'],['chat','messages-square','Chat'],['requests','clipboard-list','Pedidos'],['rejected','ban','Recusados'],['files','folder-open','Centro de ficheiros'],['referrals','gift','Recomendações'],['finances','banknote','Finanças'],['statistics','chart-no-axes-combined','Estatísticas'],['help','circle-help','Centro de ajuda'],['settings','settings','Definições']];
function say(id,msg){if($(id))$(id).textContent=msg}
function setAvatar(profile){const box=$('avatar');if(!box)return;const metadata=profile?.user_metadata||{};const identities=profile?.identities||[];const googleIdentity=identities.find(item=>item.provider==='google');const providers=profile?.app_metadata?.providers||[];const isGoogle=profile?.app_metadata?.provider==='google'||providers.includes('google')||Boolean(googleIdentity);const rawPicture=isGoogle?(metadata.avatar_url||metadata.picture||metadata.photo_url||googleIdentity?.identity_data?.avatar_url||googleIdentity?.identity_data?.picture||googleIdentity?.identity_data?.avatar||''):'';let picture='';try{const url=new URL(rawPicture);if(url.protocol==='https:')picture=url.href}catch{}if(picture){box.innerHTML='<img src="'+escapeHtml(picture)+'" alt="Fotografia de perfil" referrerpolicy="no-referrer">';box.classList.add('has-photo')}else{const name=(metadata.full_name||metadata.name||profile?.full_name||profile?.email||'V').trim();box.textContent=(name[0]||'V').toLocaleUpperCase('pt-PT');box.classList.remove('has-photo')}}
function closeAccountMenu(){const menu=$('accountMenu'),button=$('avatar');if(!menu||!button)return;menu.classList.add('hidden');button.setAttribute('aria-expanded','false')}
function toggleAccountMenu(){const menu=$('accountMenu'),button=$('avatar');if(!menu||!button)return;const opening=menu.classList.contains('hidden');menu.classList.toggle('hidden',!opening);button.setAttribute('aria-expanded',String(opening))}
async function setAuthenticatedUser(authUser){user=authUser;const {data,error}=await supabase.rpc('is_vibe_admin');if(error)throw error;isAdmin=data===true;const meta=authUser?.user_metadata||{};applyPortalTheme(meta.vibe_display_mode||'light');applyVibeBrandTheme(meta.vibe_brand_theme||'electric-royal');try{localStorage.setItem(THEME_KEY,meta.vibe_display_mode||'light');localStorage.setItem(VIBE_THEME_KEY,meta.vibe_brand_theme||'electric-royal')}catch{};}
function escapeHtml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function switchAuth(next){mode=next;$('loginTab').classList.toggle('active',mode==='login');$('signupTab').classList.toggle('active',mode==='signup');$('nameField').classList.toggle('hidden',mode!=='signup');$('fullName').required=mode==='signup';$('authSubmit').textContent=mode==='login'?'Entrar na minha área ➜':'Criar a minha conta ➜';$('authPassword').autocomplete=mode==='login'?'current-password':'new-password';say('authStatus','')}
$('loginTab').onclick=()=>switchAuth('login');$('signupTab').onclick=()=>switchAuth('signup');
$('togglePassword').onclick=()=>{const input=$('authPassword'),show=input.type==='password';input.type=show?'text':'password';$('togglePassword').innerHTML=show?'<i data-lucide="eye-off"></i>':'<i data-lucide="eye"></i>';window.lucide?.createIcons();$('togglePassword').setAttribute('aria-label',show?'Ocultar palavra-passe':'Mostrar palavra-passe');$('togglePassword').setAttribute('aria-pressed',String(show));$('togglePassword').title=show?'Ocultar palavra-passe':'Mostrar palavra-passe'};
function showApp(){
 if(redirectAfterLogin())return;
 $('authView').classList.add('hidden');$('appView').classList.remove('hidden');document.querySelectorAll('.admin-only').forEach(el=>el.classList.toggle('hidden',!isAdmin));document.querySelectorAll('.client-only').forEach(el=>el.classList.toggle('hidden',isAdmin));
 setAvatar(user);
 $('userName').textContent=user.user_metadata?.full_name||user.email.split('@')[0];
 $('userRole').innerHTML=isAdmin?'<i data-lucide="shield-check"></i> Administrador':'<i data-lucide="user-round"></i> Área de cliente';
 $('settingsEmail').textContent=user.email;$('settingsRole').innerHTML=isAdmin?'<i data-lucide="shield-check"></i> Administrador':'<i data-lucide="user-round"></i> Cliente';$('accountMenuEmail').textContent=user.email||'';$('accountMenuRole').textContent=isAdmin?'Administrador':'Área de cliente';
 $('welcomeLabel').textContent=isAdmin?'PAINEL DE ADMINISTRAÇÃO':'ÁREA DE CLIENTE';
 $('welcomeTitle').textContent=isAdmin?'Olá, Jorge.':'Olá, '+(user.user_metadata?.full_name||'vamos a isso')+'.';
 $('welcomeText').textContent=isAdmin?'Aqui está a visão geral da Vibe Digital.':'Aqui tens tudo o que precisas para acompanhar o teu projeto.';
 // A data atual é apresentada no cabeçalho.
 renderNav();if(!isAdmin)window.dispatchEvent(new Event('vibe:client-ready'));const requestedPanel=new URLSearchParams(window.location.search).get('view');if(requestedPanel&&['notifications','plans','chat'].includes(requestedPanel)&&(!isAdmin||requestedPanel==='chat'))openView(requestedPanel);const globalSearch=$('globalClientSearch');if(globalSearch&&!globalSearch.dataset.bound){globalSearch.dataset.bound='1';globalSearch.addEventListener('input',renderGlobalSearchResults);document.addEventListener('click',event=>{const box=$('globalSearchResults');if(box&&!event.target.closest('.global-client-search'))box.hidden=true})}loadData();startLiveUpdates();window.dispatchEvent(new Event('vibe:portal-ready'));
}
const NAV_ICON_SVG={
 house:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
 folder:'<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
 archive:'<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10h14V9M10 13h4"/>',
 inbox:'<path d="M4 4h16l2 11v4H2v-4z"/><path d="M2 14h6l2 3h4l2-3h6"/>',
 'package-check':'<path d="m12 3 9 5-9 5-9-5z"/><path d="M3 8v9l9 5 9-5V8M12 13v9"/><path d="m9 16 2 2 4-4"/>',
 'credit-card':'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
 bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
 'messages-square':'<path d="M21 11.5a7.5 7.5 0 0 1-8 7.5 8 8 0 0 1-4-.9L3 20l1.8-4.5A7 7 0 0 1 5 12a7.5 7.5 0 0 1 8-7.5 7.5 7.5 0 0 1 8 7z"/>',
 'file-text':'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>',
 camera:'<path d="M14 4h-4l-2 3H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
 'check-circle':'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
 'folder-open':'<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v2H5l-2 8z"/><path d="M3 19h16l2-8H5z"/>',
  settings:'<path d="M10.2 2.5h3.6l.5 2.3a7.6 7.6 0 0 1 1.5.9l2.2-.8 1.8 3.1-1.7 1.6a7.7 7.7 0 0 1 0 1.8l1.7 1.6-1.8 3.1-2.2-.8a7.6 7.6 0 0 1-1.5.9l-.5 2.3h-3.6l-.5-2.3a7.6 7.6 0 0 1-1.5-.9l-2.2.8-1.8-3.1 1.7-1.6a7.7 7.7 0 0 1 0-1.8L4.2 8l1.8-3.1 2.2.8a7.6 7.6 0 0 1 1.5-.9z"/><circle cx="12" cy="11.5" r="3.1"/>',
 users:'<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M20 8v6M23 11h-6"/>',
 gift:'<path d="M20 12v10H4V12M2 7h20v5H2zM12 7v15M12 7H7.5a2.5 2.5 0 1 1 2.5-2.5C10 6 12 7 12 7zM12 7h4.5A2.5 2.5 0 1 0 14 4.5C14 6 12 7 12 7z"/>',
 'circle-help':'<circle cx="12" cy="12" r="10"/><path d="M9.6 9a2.5 2.5 0 1 1 4.3 1.8c-1.1 1.1-1.9 1.4-1.9 3.2M12 17.5h.01"/>',
 'clipboard-list':'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5h6v3H9zM9 12h6M9 16h6"/>',
 'more-horizontal':'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
 ban:'<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>'
};
function navIcon(name){return '<svg class="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+(NAV_ICON_SVG[name]||NAV_ICON_SVG.folder)+'</svg>'}
function renderNav(){const nav=navItems(),html=nav.map(([id,ico,label],i)=>'<button type="button" class="side-link '+(i===0?'active':'')+'" data-view="'+id+'"><span class="nav-icon" aria-hidden="true">'+navIcon(ico)+'</span><span class="nav-label">'+label+'</span></button>').join('');$('sideNav').innerHTML=html;$('mobileNav').innerHTML=html;document.querySelectorAll('#sideNav [data-view],#mobileNav [data-view]').forEach(b=>b.onclick=()=>openView(b.dataset.view))}
function openView(id){document.querySelectorAll('.section-view').forEach(v=>v.classList.remove('active'));$('view-'+id)?.classList.add('active');document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===id));if(id==='deliveries'&&typeof renderDeliveryClients==='function')renderDeliveryClients();if(id==='notifications'&&!isAdmin)refreshPushButton();if(id==='help'||id==='referrals')window.dispatchEvent(new CustomEvent('vibe:feature-view-open',{detail:id}));}
function statusTag(status){let c=status==='Concluído'||status==='Aprovado'||status==='Publicado'?'':status==='A aguardar cliente'||status==='Em revisão'||status==='Novo'?'orange':'blue';return '<span class="tag '+c+'">'+escapeHtml(status||'Em preparação')+'</span>'}
async function loadData(){
 if(!supabase)return;
 if(dataRefreshInProgress){dataRefreshQueued=true;return}
 dataRefreshInProgress=true;
 try{
  const [p,q,cl,req,pr,act,pn,planReq,chats,favorites,crmOpp,crmInt]=await Promise.all([
   supabase.from('projects').select('*').order('created_at',{ascending:false}),
   supabase.from('content_posts').select('*').order('created_at',{ascending:false}),
   isAdmin?supabase.from('contact_requests').select('*').order('created_at',{ascending:false}):Promise.resolve({data:[]}),
   supabase.from('project_requests').select('*').order('created_at',{ascending:false}),
   supabase.from('activity_logs').select('*').order('created_at',{ascending:false}).limit(100),
   !isAdmin?supabase.from('project_notifications').select('*').order('created_at',{ascending:false}).limit(50):Promise.resolve({data:[]}),
   supabase.from('client_plan_requests').select('*').order('created_at',{ascending:false}),
   supabase.from('chat_messages').select('*').order('created_at',{ascending:true}).limit(1000),
   supabase.from('chat_favorites').select('*'),
   isAdmin?supabase.from('crm_opportunities').select('*').order('created_at',{ascending:false}):Promise.resolve({data:[]}),
   isAdmin?supabase.from('crm_interactions').select('*').order('occurred_at',{ascending:false}):Promise.resolve({data:[]})
  ]);
  for(const [label,result] of [['projetos',p],['conteúdos',q],['clientes',cl],['pedidos de contacto',req],['pedidos de projetos',pr],['atividade',act],['notificações',pn],['pedidos de planos',planReq],['conversas',chats],['favoritos',favorites],['oportunidades CRM',crmOpp],['interações CRM',crmInt]])if(result?.error)console.warn('Erro ao carregar '+label,result.error);
  projects=p.data||[];posts=q.data||[];profiles=cl.data||[];requests=req.data||[];projectRequests=pr.data||[];activity=act.data||[];projectNotifications=pn.data||[];clientPlanRequests=planReq.data||[];chatMessages=chats.data||[];chatFavorites=favorites.data||[];crmOpportunities=crmOpp.data||[];crmInteractions=crmInt.data||[];
  await loadFiles();
  renderData();
 }catch(error){
  console.warn('Não foi possível atualizar o painel:',error);
 }finally{
  dataRefreshInProgress=false;
  if(dataRefreshQueued){dataRefreshQueued=false;window.setTimeout(loadData,250)}
 }
}
let fileFolders=[],currentFileFolder='';
async function loadFiles(){
 files=[];fileFolders=[];
 if(!supabase||!user)return;
 const roots=isAdmin?customerProfiles().map(profile=>profile.id):[user.id];
 const visited=new Set();
 async function walk(path,clientId,depth=0){
  if(depth>8||visited.has(path))return;
  visited.add(path);
  const {data,error}=await supabase.storage.from(BUCKET).list(path,{limit:1000,sortBy:{column:'created_at',order:'desc'}});
  if(error)throw new Error('Não foi possível listar "'+path+'": '+error.message);
  for(const item of data||[]){
   if(!item?.name)continue;
   const fullPath=path+'/'+item.name;
   if(item.name==='.vibe-folder'){
    fileFolders.push({name:path.split('/').pop(),path,client_id:clientId});
    continue;
   }
   // Entradas de diretório no Storage têm id e metadata nulos.
   // Ficheiros reais têm um id e/ou metadata; não confundir pastas com ficheiros.
   const isStoredObject=item.id!==null&&item.id!==undefined || (item.metadata!==null&&item.metadata!==undefined);
   if(isStoredObject){
    files.push({name:item.name,path:fullPath,created_at:item.created_at||item.updated_at||item.metadata?.lastModified,metadata:item.metadata||{},size:Number(item.metadata?.size||item.metadata?.contentLength)||0,client_id:clientId});
   }else{
    fileFolders.push({name:item.name,path:fullPath,client_id:clientId});
    await walk(fullPath,clientId,depth+1);
   }
  }
 }
 for(const root of roots){
  try{await walk(root,root)}catch(error){console.error(error);say('fileCenterStatus',error.message)}
 }
 fileFolders=[...new Map(fileFolders.map(folder=>[folder.path,folder])).values()];
 files=[...new Map(files.map(file=>[file.path,file])).values()];
 const selectedRoot=fileFolderRoot();
 if(!selectedRoot){currentFileFolder='';return}
 if(!currentFileFolder||!(currentFileFolder===selectedRoot||currentFileFolder.startsWith(selectedRoot+'/'))){
  currentFileFolder=selectedRoot;
 }
}

function customerProfiles(){return profiles.filter(p=>String(p.id)!==String(user?.id)&&String(p.id)!=='bafc9688-be59-40ef-984f-59bedc9757aa'&&String(p.email||'').toLowerCase()!=='vibedigital.suport@gmail.com')}
function findClientProjectRequests(profile){
 return projectRequests
  .filter(r=>String(r.client_id||'')===String(profile.id))
  .sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
}
function renderClients(){
 const box=$('allClients');if(!box||!isAdmin)return;
 const globalQuery=$('globalClientSearch')?.value.trim().toLocaleLowerCase('pt-PT')||'';
 const localQuery=$('crmClientSearch')?.value.trim().toLocaleLowerCase('pt-PT')||'';
 const query=[globalQuery,localQuery].filter(Boolean).join(' ');
 const statusFilter=$('crmClientStatusFilter')?.value||'';
 const accounts=customerProfiles();
 const activeOpps=crmOpportunities.filter(o=>!['Ganho','Perdido'].includes(o.stage));
 const openValue=activeOpps.reduce((sum,o)=>sum+(Number(o.value)||0),0);
 const summary=[
  ['Clientes',accounts.length,'Contas registadas','users'],
  ['Ativos',accounts.filter(c=>(c.crm_status||'Ativo')==='Ativo').length,'Clientes ativos','user-check'],
  ['Oportunidades',activeOpps.length,'Em acompanhamento','briefcase-business'],
  ['Valor em aberto',crmFormatMoney(openValue),'Pipeline comercial','wallet']
 ];
 $('crmSummary').innerHTML=summary.map(s=>'<article class="stat"><div class="stat-top"><span>'+s[0]+'</span><span class="stat-icon"><i data-lucide="'+s[3]+'"></i></span></div><strong style="font-size:'+(s[0]==='Valor em aberto'?'20px':'27px')+'">'+s[1]+'</strong><small>'+s[2]+'</small></article>').join('');
 window.lucide?.createIcons();
 const matches=accounts.filter(c=>{
  const hay=[c.full_name,c.email,c.company,c.phone].join(' ').toLocaleLowerCase('pt-PT');
  return (!query||hay.includes(query))&&(!statusFilter||(c.crm_status||'Ativo')===statusFilter);
 });
 box.className=matches.length?'':'empty';
 box.innerHTML=!accounts.length?'Ainda não existem contas de cliente. Os novos contactos recebidos ficam na secção «Pedidos».':!matches.length?'Não foram encontrados clientes com estes filtros.':'<div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Contacto</th><th>Projetos</th><th>Oportunidades</th><th>Estado</th><th></th></tr></thead><tbody>'+matches.map(c=>{
  const clientProjects=projects.filter(p=>String(p.client_id)===String(c.id));
  const clientOpps=crmOpportunities.filter(o=>String(o.client_id)===String(c.id)&&!['Ganho','Perdido'].includes(o.stage));
  const status=c.crm_status||'Ativo';
  return '<tr class="client-row"><td><b>'+escapeHtml(c.full_name||'Cliente')+'</b><small style="display:block;color:#91a0b0">'+escapeHtml(c.company||'Conta Vibe Digital')+'</small></td><td>'+escapeHtml(c.email||'—')+'<small style="display:block;color:#91a0b0">'+escapeHtml(c.phone||'Sem telefone')+'</small></td><td>'+clientProjects.length+'</td><td>'+clientOpps.length+'</td><td>'+statusTag(status)+'</td><td><button class="action" data-crm-client="'+escapeHtml(c.id)+'" type="button">Abrir ficha</button></td></tr>';
 }).join('')+'</tbody></table></div>';
 box.querySelectorAll('[data-crm-client]').forEach(button=>button.onclick=()=>openCrmClient(button.dataset.crmClient));
 const search=$('crmClientSearch'),filter=$('crmClientStatusFilter');
 if(search&&!search.dataset.bound){search.dataset.bound='1';search.addEventListener('input',renderClients)}
 if(filter&&!filter.dataset.bound){filter.dataset.bound='1';filter.addEventListener('change',renderClients)}
}
function crmFormatMoney(value){return new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR'}).format(Number(value)||0)}
function crmLocalDateTime(){
 const d=new Date(),offset=d.getTimezoneOffset()*60000;
 return new Date(d.getTime()-offset).toISOString().slice(0,16);
}
function openCrmClient(id){
 const client=profiles.find(p=>String(p.id)===String(id));if(!client||!isAdmin)return;
 $('crmClientModalTitle').textContent=client.full_name||'Ficha do cliente';
 const opportunities=crmOpportunities.filter(o=>String(o.client_id)===String(id));
 const interactions=crmInteractions.filter(i=>String(i.client_id)===String(id));
 const clientProjects=projects.filter(p=>String(p.client_id)===String(id));
 const body=$('crmClientModalBody');
 body.innerHTML=
 '<form data-crm-form="profile" data-client-id="'+escapeHtml(id)+'"><div class="crm-section"><h4>Dados do cliente</h4><div class="crm-form-grid">'+
 '<div class="field"><label>Nome</label><input name="full_name" maxlength="160" required value="'+escapeHtml(client.full_name||'')+'"></div>'+
 '<div class="field"><label>Email da conta</label><input value="'+escapeHtml(client.email||'')+'" disabled></div>'+
 '<div class="field"><label>Empresa / marca</label><input name="company" maxlength="160" value="'+escapeHtml(client.company||'')+'"></div>'+
 '<div class="field"><label>Telefone</label><input name="phone" maxlength="40" value="'+escapeHtml(client.phone||'')+'"></div>'+
 '<div class="field"><label>Morada</label><input name="address" maxlength="300" value="'+escapeHtml(client.address||'')+'"></div>'+
 '<div class="field"><label>Estado comercial</label><select name="crm_status">'+['Potencial','Ativo','Inativo','Arquivado'].map(s=>'<option'+((client.crm_status||'Ativo')===s?' selected':'')+'>'+s+'</option>').join('')+'</select></div></div>'+
 '<div class="field"><label>Notas internas</label><textarea name="crm_notes" maxlength="4000" placeholder="Contexto, preferências e informação importante…">'+escapeHtml(client.crm_notes||'')+'</textarea></div>'+
 '<div class="modal-actions"><button class="primary small" type="submit">Guardar dados</button></div><div class="status" data-crm-status="profile"></div></div></form>'+
 '<div class="crm-section"><h4>Oportunidades comerciais</h4><form data-crm-form="opportunity" data-client-id="'+escapeHtml(id)+'"><div class="crm-form-grid">'+
 '<div class="field"><label>Nome da oportunidade</label><input name="title" maxlength="160" required placeholder="Ex.: Novo website"></div>'+
 '<div class="field"><label>Valor estimado (€)</label><input name="value" type="number" min="0" step="0.01" value="0"></div>'+
 '<div class="field"><label>Etapa</label><select name="stage"><option>Novo contacto</option><option>Em negociação</option><option>Proposta enviada</option><option>Ganho</option><option>Perdido</option></select></div>'+
 '<div class="field"><label>Data prevista de conclusão</label><input name="expected_close_date" type="date"></div></div>'+
 '<div class="field"><label>Notas</label><textarea name="notes" maxlength="2000" placeholder="Detalhes da oportunidade…"></textarea></div><button class="primary small" type="submit">+ Adicionar oportunidade</button><div class="status" data-crm-status="opportunity"></div></form>'+
 (opportunities.length?opportunities.map(o=>'<div class="crm-entry"><div class="crm-entry-main"><b>'+escapeHtml(o.title)+'</b><small>'+crmFormatMoney(o.value)+' · '+(o.expected_close_date?'Previsão: '+new Date(o.expected_close_date+'T12:00:00').toLocaleDateString('pt-PT'):'Sem data prevista')+'</small>'+(o.notes?'<p>'+escapeHtml(o.notes)+'</p>':'')+'</div><div class="crm-entry-actions"><select data-crm-stage="'+escapeHtml(o.id)+'">'+['Novo contacto','Em negociação','Proposta enviada','Ganho','Perdido'].map(s=>'<option'+(o.stage===s?' selected':'')+'>'+s+'</option>').join('')+'</select><button class="action" type="button" data-crm-delete-opportunity="'+escapeHtml(o.id)+'">Eliminar</button></div></div>').join(''):'<div class="crm-empty">Ainda não existem oportunidades para este cliente.</div>')+'</div>'+
 '<div class="crm-section"><h4>Histórico de contactos</h4><form data-crm-form="interaction" data-client-id="'+escapeHtml(id)+'"><div class="crm-form-grid">'+
 '<div class="field"><label>Tipo de contacto</label><select name="interaction_type"><option>Chamada</option><option>Reunião</option><option>Email</option><option>Mensagem</option><option>Outro</option></select></div>'+
 '<div class="field"><label>Data e hora</label><input name="occurred_at" type="datetime-local" value="'+crmLocalDateTime()+'"></div>'+
 '<div class="field" style="grid-column:1/-1"><label>Assunto</label><input name="subject" maxlength="160" required placeholder="Ex.: Reunião de apresentação"></div></div>'+
 '<div class="field"><label>Resumo / notas</label><textarea name="notes" maxlength="3000" placeholder="O que foi falado e próximos passos…"></textarea></div><button class="primary small" type="submit">+ Registar contacto</button><div class="status" data-crm-status="interaction"></div></form>'+
 (interactions.length?interactions.map(i=>'<div class="crm-entry"><div class="crm-entry-main"><b>'+escapeHtml(i.subject)+'</b><small>'+escapeHtml(i.interaction_type)+' · '+new Date(i.occurred_at).toLocaleString('pt-PT')+'</small>'+(i.notes?'<p>'+escapeHtml(i.notes)+'</p>':'')+'</div><div class="crm-entry-actions"><button class="action" type="button" data-crm-delete-interaction="'+escapeHtml(i.id)+'">Eliminar</button></div></div>').join(''):'<div class="crm-empty">Ainda não existem contactos registados.</div>')+'</div>'+
 '<div class="crm-section"><h4>Projetos associados</h4>'+(clientProjects.length?clientProjects.map(p=>'<div class="crm-entry"><div class="crm-entry-main"><b>'+escapeHtml(p.title)+'</b><small>'+escapeHtml(p.status)+'</small></div></div>').join(''):'<div class="crm-empty">Este cliente ainda não tem projetos associados.</div>')+'</div>';
 $('crmClientModalBack').classList.remove('hidden');
}
$('crmClientModalClose')?.addEventListener('click',()=>$('crmClientModalBack').classList.add('hidden'));
$('crmClientModalBack')?.addEventListener('click',event=>{if(event.target===$('crmClientModalBack'))$('crmClientModalBack').classList.add('hidden')});
$('crmClientModalBody')?.addEventListener('submit',async event=>{
 const form=event.target.closest('form[data-crm-form]');if(!form||!adminActionsAllowed())return;
 event.preventDefault();
 const kind=form.dataset.crmForm,id=form.dataset.clientId,data=new FormData(form);
 const status=form.querySelector('[data-crm-status]');if(status)status.textContent='A guardar…';
 try{
  let result;
  if(kind==='profile'){
   result=await supabase.from('profiles').update({
    full_name:String(data.get('full_name')||'').trim(),company:String(data.get('company')||'').trim(),
    phone:String(data.get('phone')||'').trim(),address:String(data.get('address')||'').trim(),
    crm_status:String(data.get('crm_status')||'Ativo'),crm_notes:String(data.get('crm_notes')||'').trim()
   }).eq('id',id);
  }else if(kind==='opportunity'){
   result=await supabase.from('crm_opportunities').insert({
    client_id:id,title:String(data.get('title')||'').trim(),value:Number(data.get('value')||0),
    stage:String(data.get('stage')||'Novo contacto'),expected_close_date:data.get('expected_close_date')||null,
    notes:String(data.get('notes')||'').trim(),created_by:user.id
   });
  }else if(kind==='interaction'){
   const raw=String(data.get('occurred_at')||'');
   result=await supabase.from('crm_interactions').insert({
    client_id:id,interaction_type:String(data.get('interaction_type')||'Outro'),
    subject:String(data.get('subject')||'').trim(),notes:String(data.get('notes')||'').trim(),
    occurred_at:raw?new Date(raw).toISOString():new Date().toISOString(),created_by:user.id
   });
  }
  if(result?.error)throw result.error;
  await loadData();openCrmClient(id);
 }catch(error){if(status)status.textContent='Não foi possível guardar: '+error.message;else alert('Não foi possível guardar: '+error.message)}
});
$('crmClientModalBody')?.addEventListener('change',async event=>{
 const select=event.target.closest('[data-crm-stage]');if(!select||!adminActionsAllowed())return;
 const id=select.dataset.crmStage;
 const {error}=await supabase.from('crm_opportunities').update({stage:select.value,updated_at:new Date().toISOString()}).eq('id',id);
 if(error){alert('Não foi possível atualizar a oportunidade: '+error.message);return}
 await loadData();
 const opportunity=crmOpportunities.find(o=>o.id===id);if(opportunity)openCrmClient(opportunity.client_id);
});
$('crmClientModalBody')?.addEventListener('click',async event=>{
 const removeOpp=event.target.closest('[data-crm-delete-opportunity]'),removeInteraction=event.target.closest('[data-crm-delete-interaction]');
 if(!adminActionsAllowed()||(!removeOpp&&!removeInteraction))return;
 const isOpp=Boolean(removeOpp),id=(removeOpp||removeInteraction).dataset[isOpp?'crmDeleteOpportunity':'crmDeleteInteraction'];
 const record=(isOpp?crmOpportunities:crmInteractions).find(x=>x.id===id);if(!record||!confirm('Eliminar este registo do CRM?'))return;
 const {error}=await supabase.from(isOpp?'crm_opportunities':'crm_interactions').delete().eq('id',id);
 if(error){alert('Não foi possível eliminar: '+error.message);return}
 await loadData();openCrmClient(record.client_id);
});
function renderGlobalSearchResults(){
 const input=$('globalClientSearch');if(!input||!isAdmin)return;
 const query=input.value.trim().toLocaleLowerCase('pt-PT');
 let box=$('globalSearchResults');
 if(!box){box=document.createElement('div');box.id='globalSearchResults';box.className='global-search-results';box.hidden=true;box.setAttribute('role','listbox');input.parentElement.appendChild(box)}
 if(!query){box.hidden=true;box.innerHTML='';return}
 const includes=value=>String(value??'').toLocaleLowerCase('pt-PT').includes(query);
 const records=[];
 const add=(items,type,view,icon,titleOf,detailOf,idOf,openAction)=>{
  for(const item of items||[]){
   const title=String(titleOf(item)||type),detail=String(detailOf(item)||'');
   const haystack=[title,detail,...Object.values(item||{}).filter(v=>typeof v==='string')].join(' ');
   if(includes(haystack))records.push({type,view,icon,title,detail,id:idOf(item),openAction});
  }
 };
 add(customerProfiles(),'Cliente','clients','users',x=>x.full_name||x.email,x=>x.email,x=>x.id,'client');
 add(projects,'Projeto','projects','folder',x=>x.title,x=>[x.status,x.description,x.client_name].filter(Boolean).join(' · '),x=>x.id);
 add(projectRequests,'Pedido de projeto / subprojeto','project-requests','inbox',x=>x.title,x=>[x.service,x.decision_status,x.request_type,x.description].filter(Boolean).join(' · '),x=>x.id,'project-request');
 add(requests,'Pedido de contacto','requests','clipboard-list',x=>x.name||x.full_name||x.subject||x.email,x=>[x.email,x.status||x.decision_status,x.business,x.message].filter(Boolean).join(' · '),x=>x.id,'contact-request');
 add(posts,'Conteúdo','content','file-text',x=>x.title,x=>[x.platform,x.status,x.caption].filter(Boolean).join(' · '),x=>x.id);
 add(portfolioItems,'Publicação do Universo Vibe','universe-publications','camera',x=>x.title,x=>[x.category,x.description].filter(Boolean).join(' · '),x=>x.id);
 add(clientPlanRequests,'Pedido de plano mensal','monthly-plans','credit-card',x=>x.plan_name||x.title,x=>[x.status,x.description].filter(Boolean).join(' · '),x=>x.id);
 add(monthlyPlanSubscriptions,'Plano mensal','monthly-plans','credit-card',x=>x.plan_name,x=>[x.status,x.billing_status,x.monthly_price].filter(v=>v!==null&&v!==undefined).join(' · '),x=>x.id);
 add(monthlyPlanResponses,'Resposta a proposta','monthly-plans','message-square',x=>x.message||x.response||x.status,x=>[x.status,x.created_at].filter(Boolean).join(' · '),x=>x.id);
 add(monthlyPlanPayments,'Pagamento de plano','monthly-plans','receipt',x=>x.reference||x.notes||x.method,x=>[x.amount,x.status,x.paid_at].filter(Boolean).join(' · '),x=>x.id);
 add(chatMessages,'Mensagem de chat','chat','messages-square',x=>x.body||x.message,x=>[x.sender_role,x.created_at].filter(Boolean).join(' · '),x=>x.client_id);
 add(activity,'Atividade','overview','activity',x=>x.title||x.action||x.event_type,x=>[x.description,x.created_at].filter(Boolean).join(' · '),x=>x.id);
 add(projectTimelineEvents,'Atualização de projeto','projects','clock',x=>x.title,x=>[x.description,x.created_at].filter(Boolean).join(' · '),x=>x.project_id);
 add(projectNotifications,'Notificação','admin-notifications','bell',x=>x.title||x.message,x=>[x.body,x.created_at].filter(Boolean).join(' · '),x=>x.id);
 add(notificationDeliveryLogs,'Registo de notificação','admin-notifications','send',x=>x.recipient_email||x.channel||x.status,x=>[x.event_type,x.error_message,x.attempted_at].filter(Boolean).join(' · '),x=>x.id);
 add(files,'Ficheiro','files','file',x=>x.name,x=>x.path,x=>x.path);
 const results=records.sort((a,b)=>Number(b.title.toLocaleLowerCase('pt-PT').startsWith(query))-Number(a.title.toLocaleLowerCase('pt-PT').startsWith(query))).slice(0,20);
 box.innerHTML=results.length?results.map((r,i)=>'<button type="button" class="global-search-result" role="option" data-global-search-index="'+i+'"><span class="global-search-result-icon"><i data-lucide="'+r.icon+'"></i></span><span class="global-search-result-copy"><b>'+escapeHtml(r.title)+'</b><small>'+escapeHtml(r.type+' · '+r.detail)+'</small></span></button>').join(''):'<div class="global-search-empty">Não foram encontrados resultados.</div>';
 box._results=results;box.hidden=false;window.lucide?.createIcons();
 box.querySelectorAll('[data-global-search-index]').forEach(button=>button.addEventListener('click',()=>{
  const result=box._results?.[Number(button.dataset.globalSearchIndex)];if(!result)return;
  box.hidden=true;input.blur();openView(result.view);
  if(result.openAction==='client')openClientDetails(result.id);
  if(result.openAction==='project-request')openProjectRequestDetails(result.id);
  if(result.openAction==='contact-request')openRequestDetails(result.id);
 }));
}
function projectParent(project){return projects.find(p=>p.id===project.parent_project_id)||null}
function renderProjectsTable(){
 if(!projects.length)return '<div class="empty"><span>'+(isAdmin?'Ainda não existem projetos aprovados ou em espera. Analisa os pedidos dos clientes na secção Pedidos.':'Ainda não existem projetos associados.')+'</span>'+(isAdmin?'':'<button class="secondary" type="button" data-empty-action="project">Pedir um projeto</button>')+'</div>';
 const ordered=projects.slice().sort((a,b)=>{
  const aRoot=a.parent_project_id?1:0,bRoot=b.parent_project_id?1:0;
  if(aRoot!==bRoot)return aRoot-bRoot;
  return new Date(a.created_at)-new Date(b.created_at);
 });
 return '<div class="table-wrap"><table><thead><tr><th>Projeto</th><th>Tipo</th><th>Estado</th><th>Descrição</th>'+(isAdmin?'<th>Código privado</th>':'')+'</tr></thead><tbody>'+
 ordered.map(p=>{const parent=projectParent(p);return '<tr><td><b>'+(parent?'↪️ ':'')+escapeHtml(p.title)+'</b></td><td>'+(parent?'Subprojeto de '+escapeHtml(parent.title):'Projeto principal')+'</td><td>'+statusTag(p.status)+'</td><td>'+escapeHtml(p.description||'—').replace(/\n/g,'<br>')+'</td>'+(isAdmin?'<td><b>'+escapeHtml(p.public_tracking_code||'—')+'</b></td>':'')+'</tr>'}).join('')+
 '</tbody></table></div>';
}
function renderClientProjectRequests(){
 const container=$('clientProjectRequests');if(!container)return;
 if(!projectRequests.length){container.className='empty';container.textContent='Ainda não enviaste pedidos de projetos.';return}
 container.className='';
 container.innerHTML='<div class="table-wrap"><table><thead><tr><th>Pedido</th><th>Tipo</th><th>Data</th><th>Estado</th><th>Projeto criado</th></tr></thead><tbody>'+
 projectRequests.map(r=>{const created=projects.find(p=>p.project_request_id===r.id);const parent=projects.find(p=>p.id===r.parent_project_id);return '<tr><td><b>'+escapeHtml(r.title)+'</b><small style="display:block;color:#91a0b0">'+escapeHtml(r.service)+' · '+(r.is_monthly?'Plano mensal':'Projeto pontual')+'</small></td><td>'+(r.request_type==='Subprojeto'?'Subprojeto de '+escapeHtml(parent?.title||'projeto existente'):'Projeto novo')+'</td><td>'+new Date(r.created_at).toLocaleDateString('pt-PT')+'</td><td>'+statusTag(r.decision_status)+'</td><td>'+(created?escapeHtml(created.title)+' · '+statusTag(created.status):'—')+'</td></tr>'}).join('')+
 '</tbody></table></div>';
}
function renderAdminProjectRequests(){
 const container=$('projectRequestsAdmin');if(!container||!isAdmin)return;
 const activeProjectRequests=projectRequests.filter(r=>r.decision_status!=='Recusado');
 if(!activeProjectRequests.length){container.className='empty';container.textContent='Não existem pedidos de projetos por analisar.';return}
 container.className='';
 container.innerHTML='<div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Pedido</th><th>Tipo</th><th>Data</th><th>Estado</th><th></th></tr></thead><tbody>'+
 activeProjectRequests.map(r=>{const profile=profiles.find(p=>p.id===r.client_id);const parent=projects.find(p=>p.id===r.parent_project_id);return '<tr><td><b>'+escapeHtml(profile?.full_name||'Cliente')+'</b><small style="display:block;color:#91a0b0">'+escapeHtml(profile?.email||'')+'</small></td><td><b>'+escapeHtml(r.title)+'</b><small style="display:block;color:#91a0b0">'+escapeHtml(r.service)+' · '+(r.is_monthly?'Plano mensal':'Projeto pontual')+'</small></td><td>'+(r.request_type==='Subprojeto'?'Subprojeto de '+escapeHtml(parent?.title||'projeto'):'Projeto novo')+'</td><td>'+new Date(r.created_at).toLocaleDateString('pt-PT')+'</td><td>'+statusTag(r.decision_status)+'</td><td><button class="action" type="button" data-project-request-detail="'+r.id+'">Ver pedido</button></td></tr>'}).join('')+
 '</tbody></table></div>';
 document.querySelectorAll('[data-project-request-detail]').forEach(b=>b.onclick=()=>openProjectRequestDetails(b.dataset.projectRequestDetail));
}
function renderData(){
 const pending=posts.filter(p=>p.status==='Em revisão').length;
 const activeDashboardProjects=projects.filter(p=>!p.archived_at&&p.status!=='Concluído');
 const stats=isAdmin?[[ 'Clientes',customerProfiles().length,'Contas registadas','users'],['Projetos',activeDashboardProjects.length,'Projetos ativos','folder'],['Conteúdos',posts.length,'Publicações planeadas','file-text'],['Pedidos',requests.filter(r=>(r.decision_status||'Pendente')==='Pendente').length+projectRequests.filter(r=>r.decision_status==='Pendente').length ,'Por analisar','inbox']]:[['Projetos',projects.length,'Projetos associados','folder'],['Pedidos',projectRequests.filter(r=>r.decision_status==='Pendente').length ,'A aguardar decisão','inbox'],['Aprovações',pending ,'A aguardar a tua resposta','check-circle'],['Concluídos',projects.filter(p=>p.status==='Concluído').length ,'Etapas concluídas','check-check']];
 $('stats').innerHTML=stats.map(s=>'<article class="stat"><div class="stat-top"><span>'+s[0]+'</span><span class="stat-icon"><i data-lucide="'+s[3]+'"></i></span></div><strong>'+s[1]+'</strong><small>'+s[2]+'</small></article>').join('');window.lucide?.createIcons();
 const dashboardProjectList=isAdmin?activeDashboardProjects:projects;
 $('projectList').innerHTML=dashboardProjectList.length?dashboardProjectList.slice(0,5).map(p=>'<div class="item"><div><b>'+escapeHtml(p.title)+'</b><small>'+escapeHtml(p.description||'Projeto Vibe Digital')+'</small></div>'+statusTag(p.status)+'</div>').join(''):'<div class="empty"><span>'+(isAdmin?'Não existem trabalhos ativos. Os arquivados e terminados estão na secção própria.' :'Ainda não existem projetos associados.')+'</span>'+(isAdmin?'':'<button class="secondary" type="button" data-empty-action="project">Pedir um projeto</button>')+'</div>';
 $('recentPosts').innerHTML=posts.length?posts.slice(0,5).map(p=>'<div class="item"><div><b>'+escapeHtml(p.title)+'</b><small>'+escapeHtml(p.platform)+' · '+(p.publish_date?new Date(p.publish_date+'T12:00:00').toLocaleDateString('pt-PT'):'Data por definir')+'</small></div>'+statusTag(p.status)+'</div>').join(''):'<div class="empty"><span>Ainda não existem conteúdos.</span><button class="secondary" type="button" data-empty-action="post">'+(isAdmin?'Adicionar conteúdo':'Ver conteúdos')+'</button></div>';
 $('allProjects').innerHTML=renderProjectsTable();
 document.querySelectorAll('[data-empty-action]').forEach(button=>button.onclick=()=>{const action=button.dataset.emptyAction;if(action==='project'&&!isAdmin)openProjectRequestModal('Projeto novo');else if(action==='post'&&isAdmin)openModal('post');else if(action==='post')openView('content')});
 $('allPosts').innerHTML=posts.length?'<div class="table-wrap"><table><thead><tr><th>Conteúdo</th><th>Plataforma</th><th>Publicação</th><th>Estado</th><th></th></tr></thead><tbody>'+posts.map(p=>'<tr><td><b>'+escapeHtml(p.title)+'</b></td><td>'+escapeHtml(p.platform)+'</td><td>'+(p.publish_date?new Date(p.publish_date+'T12:00:00').toLocaleDateString('pt-PT'):'—')+'</td><td>'+statusTag(p.status)+'</td><td>'+(isAdmin?'':'<button class="action" data-approve="'+p.id+'" data-decision="Aprovado">Aprovar</button> <button class="action" data-approve="'+p.id+'" data-decision="Alterações pedidas">Pedir alterações</button>')+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty">Ainda não existem conteúdos.</div>';
 renderClients();
 if($('globalClientSearch')?.value.trim())renderGlobalSearchResults();
 renderClientProjectRequests();
 renderAdminProjectRequests();
 const pendingPosts=posts.filter(p=>p.status==='Em revisão');
 $('approvalList').innerHTML=pendingPosts.length?pendingPosts.map(p=>'<div class="item"><div><b>'+escapeHtml(p.title)+'</b><small>'+escapeHtml(p.platform)+'</small></div><div><button class="action" data-approve="'+p.id+'" data-decision="Aprovado">Aprovar</button> <button class="action" data-approve="'+p.id+'" data-decision="Alterações pedidas">Pedir alterações</button></div></div>').join(''):'<div class="empty">Não tens conteúdos pendentes de aprovação.</div>';
 $('quickActions').innerHTML=(isAdmin?[['folder','Ver projetos','projects'],['inbox','Pedidos de projetos','project-requests'],['package-check','Entregar materiais','deliveries'],['file-plus','Adicionar conteúdo','post']]:[['plus','Novo projeto','new-project-request'],['check-circle','Ver aprovações','approvals'],['folder-open','Ver materiais','files']]).map(x=>'<button '+(x[2]==='project'||x[2]==='post'?'data-modal="'+x[2]+'"':'data-view="'+x[2]+'"')+'><span><i data-lucide="'+x[0]+'"></i></span>'+x[1]+'</button>').join('');
 window.lucide?.createIcons();
 const quickBox=$('quickActions');
 quickBox.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>b.dataset.view==='new-project-request'?openProjectRequestModal('Projeto novo'):openView(b.dataset.view));
 document.querySelectorAll('[data-modal]').forEach(b=>b.onclick=()=>openModal(b.dataset.modal));
 const newProjectButton=$('newProjectRequestBtn');if(newProjectButton)newProjectButton.onclick=()=>openProjectRequestModal('Projeto novo');
  const newSubprojectButton=$('newSubprojectRequestBtn');if(newSubprojectButton)newSubprojectButton.onclick=()=>openProjectRequestModal('Subprojeto');
 document.querySelectorAll('[data-view="new-project-request"]').forEach(b=>b.onclick=()=>openProjectRequestModal('Projeto novo'));
 document.querySelectorAll('[data-approve]').forEach(b=>b.onclick=()=>approvePost(b.dataset.approve,b.dataset.decision));
 const visibleActivity=activityExpanded?activity:activity.slice(0,5);
 const groupedActivity=visibleActivity.reduce((groups,a)=>{
  const date=new Date(a.created_at),key=date.toLocaleDateString('pt-PT');
  (groups[key]||(groups[key]=[])).push(a);
  return groups;
 },{});
 const activityMarkup=Object.entries(groupedActivity).map(([date,entries])=>'<section class="activity-date-group"><div class="activity-date-heading">'+escapeHtml(date)+'</div>'+entries.map(a=>'<div class="item activity-entry" data-activity-id="'+escapeHtml(a.id)+'"><div><b>'+escapeHtml(a.description)+'</b><small>'+new Date(a.created_at).toLocaleTimeString('pt-PT',{hour:'2-digit',minute:'2-digit'})+'</small></div>'+(adminActionsAllowed()?'<span class="activity-admin-hint"><i data-lucide="more-horizontal"></i></span>':'')+'</div>').join('')+'</section>').join('');
 $('activityList').className=activity.length?'activity-feed':'empty';
 $('activityList').innerHTML=activity.length
  ?activityMarkup+(activity.length>5?'<button class="action activity-more" id="activityMoreBtn" type="button">'+(activityExpanded?'Mostrar menos':'Ver Mais')+'</button>':'')
  :'Ainda não existem atualizações.';
 window.lucide?.createIcons();const activityMoreBtn=$('activityMoreBtn');
 if(activityMoreBtn)activityMoreBtn.onclick=()=>{activityExpanded=!activityExpanded;renderData()};
 if(adminActionsAllowed())document.querySelectorAll('[data-activity-id]').forEach(item=>item.addEventListener('contextmenu',async event=>{
  event.preventDefault();
  const id=item.dataset.activityId,entry=activity.find(a=>String(a.id)===String(id));
  if(!entry||!adminActionsAllowed())return;
  if(!confirm('Queres apagar esta atividade?'))return;
  const {error}=await supabase.from('activity_logs').delete().eq('id',id);
  if(error){alert('Não foi possível apagar a atividade: '+error.message);return}
  activity=activity.filter(a=>String(a.id)!==String(id));
  renderData();
 }));
 const activeRequests=requests.filter(r=>(r.decision_status||'Pendente')!=='Recusado');
 const rejectedRequests=requests.filter(r=>r.decision_status==='Recusado');
 const requestRows=rows=>rows.length?'<div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Projeto / marca</th><th>Serviço</th><th>Data</th><th>Decisão</th><th></th></tr></thead><tbody>'+rows.map(r=>'<tr><td class="request-client-cell" data-request-client="'+r.id+'" title="Clica duas vezes para abrir os dados do pedido" style="cursor:pointer"><b>'+escapeHtml(r.name)+'</b><br>'+escapeHtml(r.email)+'</td><td>'+escapeHtml(r.business||'—')+'</td><td>'+escapeHtml(r.service||'—')+'</td><td>'+new Date(r.created_at).toLocaleDateString('pt-PT')+'</td><td>'+statusTag(r.decision_status||'Pendente')+'</td><td><button class="action" data-request-detail="'+r.id+'">Ver pedido</button></td></tr>').join('')+'</tbody></table></div>':'<div class="empty">Não existem pedidos nesta secção.</div>';
 $('requestsList').className='';$('requestsList').innerHTML=requestRows(activeRequests);
 $('rejectedList').className='';
 const rejectedProjectRequests=projectRequests.filter(r=>r.decision_status==='Recusado');
 const rejectedProjectRows=rejectedProjectRequests.length
  ? '<h4 style="margin:22px 0 10px">Pedidos de projetos recusados</h4><div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Projeto</th><th>Tipo</th><th>Data</th><th></th></tr></thead><tbody>'+
    rejectedProjectRequests.map(r=>{const profile=profiles.find(p=>p.id===r.client_id);return '<tr><td>'+escapeHtml(profile?.full_name||'Cliente')+'<small style="display:block;color:#91a0b0">'+escapeHtml(profile?.email||'')+'</small></td><td>'+escapeHtml(r.title)+'</td><td>'+(r.request_type==='Subprojeto'?'Subprojeto':'Projeto novo')+'</td><td>'+new Date(r.created_at).toLocaleDateString('pt-PT')+'</td><td><button class="action" type="button" data-project-request-detail="'+r.id+'">Ver pedido</button></td></tr>'}).join('')+
   '</tbody></table></div>' : '';
 $('rejectedList').innerHTML=requestRows(rejectedRequests)+rejectedProjectRows;
 document.querySelectorAll('[data-request-detail]').forEach(b=>b.onclick=()=>openRequestDetails(b.dataset.requestDetail));
 document.querySelectorAll('[data-project-request-detail]').forEach(b=>b.onclick=()=>openProjectRequestDetails(b.dataset.projectRequestDetail));
 document.querySelectorAll('[data-request-client]').forEach(cell=>cell.ondblclick=()=>openRequestDetails(cell.dataset.requestClient));
 const clientSelect=$('fileClientSelect');if(clientSelect){const previous=clientSelect.value,clients=fileCustomerProfiles();clientSelect.innerHTML='<option value="">Seleciona um cliente</option>'+clients.map(p=>'<option value="'+p.id+'">'+escapeHtml(p.full_name||p.email)+' — '+escapeHtml(p.email)+'</option>').join('');clientSelect.classList.toggle('hidden',!adminActionsAllowed());if(clients.some(p=>p.id===previous))clientSelect.value=previous;else if(clients.length)clientSelect.value=clients[0].id;const picker=document.getElementById('fileClientPicker');if(picker)picker.classList.toggle('hidden',!adminActionsAllowed());if(typeof renderFileClientPicker==='function')renderFileClientPicker();}
 if(!currentFileFolder)currentFileFolder='';
 renderFileCenter();
}
function fileKind(file){
 const mime=String(file.mimetype||file.metadata?.mimetype||'').toLowerCase(),ext=(file.name.split('.').pop()||'').toLowerCase();
 if(mime.startsWith('image/')||['jpg','jpeg','png','webp','gif','svg'].includes(ext))return 'image';
 if(mime.startsWith('video/')||['mp4','webm','mov','m4v'].includes(ext))return 'video';
 if(['zip','rar','7z'].includes(ext))return 'archive';
 if(mime.includes('pdf')||mime.includes('text')||['pdf','txt','doc','docx','xls','xlsx','ppt','pptx','csv'].includes(ext))return 'document';
 return 'other';
}
function fileKindLabel(kind){return ({image:'Imagem',video:'Vídeo',archive:'Arquivo ZIP',document:'Documento',other:'Outro'})[kind]||'Ficheiro'}
function fileSizeLabel(bytes){if(!bytes)return 'Tamanho indisponível';const units=['B','KB','MB','GB'];let n=bytes,i=0;while(n>=1024&&i<units.length-1){n/=1024;i++}return n.toLocaleString('pt-PT',{maximumFractionDigits:1})+' '+units[i]}
function fileFolderRoot(){
 return isAdmin?($('fileClientSelect')?.value||''):user?.id||'';
}
function fileFolderNameValid(name){
 return !!name&&name.length<=50&&!/[\\/]/.test(name)&&!/^\.+$/.test(name)&&!/[<>:"|?*]/.test(name);
}
function renderFileCenter(){
 const box=$('filesList');if(!box)return;
 const root=fileFolderRoot();
 if(!root&&isAdmin){
  box.className='file-center-grid empty';box.textContent='Seleciona um cliente para veres e organizares as respetivas pastas e ficheiros.';
  $('fileFolderBreadcrumb').textContent='Seleciona um cliente';$('fileFolderBack').disabled=true;$('fileFolderCreate').disabled=true;
  return;
 }
 $('fileFolderCreate').disabled=false;
 const current=currentFileFolder||root;
 const relative=current===root?'':current.slice(root.length+1);
 $('fileFolderBreadcrumb').textContent=relative?relative.split('/').join(' / '):'Raiz';
 $('fileFolderBack').disabled=current===root;
 const query=($('fileSearch')?.value||'').trim().toLocaleLowerCase('pt-PT');
 const kind=$('fileTypeFilter')?.value||'';
 const clientFilter=isAdmin?root:'';
 const folders=fileFolders.filter(folder=>folder.client_id===root&&folder.path.slice(0,folder.path.lastIndexOf('/'))===current)
  .sort((a,b)=>a.name.localeCompare(b.name,'pt-PT'));
 const clientFiles=files.filter(file=>String(file.client_id)===String(root));
 const clientFolders=fileFolders.filter(folder=>String(folder.client_id)===String(root));
 let visible=clientFiles.filter(file=>{
  const parent=file.path.slice(0,file.path.lastIndexOf('/'));
  const label=file.name.toLocaleLowerCase('pt-PT');
  return parent===current&&(!query||label.includes(query))&&(!kind||fileKind(file)===kind);
 });
 const sort=$('fileSort')?.value||'newest';
 visible.sort((a,b)=>sort==='oldest'?new Date(a.created_at||0)-new Date(b.created_at||0):sort==='name'?a.name.localeCompare(b.name,'pt-PT'):sort==='largest'?(b.size||0)-(a.size||0):new Date(b.created_at||0)-new Date(a.created_at||0));
 const totalSize=clientFiles.reduce((sum,file)=>sum+(file.size||0),0);
 const stats=$('fileCenterStats');if(stats)stats.innerHTML=[['Ficheiros',clientFiles.length,'files'],['Pastas',clientFolders.length,'folder'],['Imagens',clientFiles.filter(f=>fileKind(f)==='image').length,'image'],['Espaço listado',fileSizeLabel(totalSize),'hard-drive']].map(x=>'<article class="stat"><div class="stat-top"><span>'+x[0]+'</span><span class="stat-icon"><i data-lucide="'+x[2]+'"></i></span></div><strong>'+x[1]+'</strong></article>').join('');
 const count=$('fileCountLabel');if(count)count.textContent=visible.length+' ficheiro(s) · '+folders.length+' pasta(s)';
 const cards=[];
 for(const folder of folders){
  cards.push('<article class="file-card file-folder-card" data-folder-path="'+escapeHtml(folder.path)+'"><div class="file-card-top"><span class="file-type-icon"><i data-lucide="folder"></i></span></div><button class="file-card-name file-folder-open" type="button" data-folder-open="'+escapeHtml(folder.path)+'">'+escapeHtml(folder.name)+'</button><div class="file-card-meta">Pasta</div><div class="file-card-actions"><button class="action" type="button" data-folder-open="'+escapeHtml(folder.path)+'">Abrir pasta</button><button class="action" type="button" data-folder-rename="'+escapeHtml(folder.path)+'">Editar nome</button></div></article>');
 }
 for(const file of visible){
  const kind=fileKind(file),client=profiles.find(p=>String(p.id)===String(file.client_id)),date=file.created_at?new Date(file.created_at).toLocaleDateString('pt-PT'):'Data indisponível';
  const clientLabel=isAdmin?'<span class="file-client-tag">'+escapeHtml(client?.full_name||client?.email||'Cliente')+'</span>':'';
  cards.push('<article class="file-card" data-file-path="'+escapeHtml(file.path)+'"><div class="file-card-top"><span class="file-type-icon"><i data-lucide="'+({image:'image',video:'video',archive:'archive',document:'file-text',other:'file'}[kind])+'"></i></span>'+clientLabel+'</div><div class="file-card-name" title="'+escapeHtml(file.name)+'">'+escapeHtml(file.name)+'</div><div class="file-card-meta">'+fileKindLabel(kind)+' · '+fileSizeLabel(file.size)+'<br>'+date+'</div><div class="file-card-actions"><button class="action" type="button" data-file-open="'+escapeHtml(file.path)+'">Abrir / transferir</button>'+(isAdmin?'<button class="action danger" type="button" data-file-delete="'+escapeHtml(file.path)+'">Eliminar</button>':'')+'</div></article>');
 }
 box.className=cards.length?'file-center-grid':'file-center-grid empty';
 box.innerHTML=cards.length?cards.join(''):(clientFiles.length||clientFolders.length?'Esta pasta ainda não tem conteúdo.':'Este cliente ainda não tem ficheiros. Cria uma pasta ou envia o primeiro ficheiro.');
 box.querySelectorAll('[data-folder-open]').forEach(button=>button.onclick=()=>{currentFileFolder=button.dataset.folderOpen;renderFileCenter()});
 box.querySelectorAll('[data-folder-rename]').forEach(button=>button.onclick=async()=>{
  const oldPath=button.dataset.folderRename,oldName=oldPath.split('/').pop(),newName=prompt('Novo nome da pasta:',oldName);
  if(newName===null)return;
  const clean=newName.trim();
  if(!fileFolderNameValid(clean)){alert('Nome inválido. Usa até 50 caracteres e não incluas / \\ : * ? " < > |.');return}
  if(clean===oldName)return;
  const parent=oldPath.slice(0,oldPath.lastIndexOf('/')),newPath=parent+'/'+clean;
  if(fileFolders.some(f=>f.path===newPath)){alert('Já existe uma pasta com esse nome.');return}
  button.disabled=true;
  const moving=files.filter(f=>f.path.startsWith(oldPath+'/')).sort((a,b)=>a.path.split('/').length-b.path.split('/').length);
  try{
   for(const file of moving){
    const target=newPath+file.path.slice(oldPath.length);
    const {error}=await supabase.storage.from(BUCKET).move(file.path,target);
    if(error)throw error;
   }
   if(currentFileFolder===oldPath||currentFileFolder.startsWith(oldPath+'/'))currentFileFolder=newPath+currentFileFolder.slice(oldPath.length);
   say('fileCenterStatus','Nome da pasta atualizado.');await loadData();
  }catch(error){say('fileCenterStatus','Não foi possível mudar o nome: '+error.message);await loadFiles();renderFileCenter()}
 });
 box.querySelectorAll('[data-file-open]').forEach(button=>button.onclick=async()=>{
  const {data,error}=await supabase.storage.from(BUCKET).createSignedUrl(button.dataset.fileOpen,120,{download:true});
  if(error){say('fileCenterStatus','Não foi possível abrir o ficheiro: '+error.message);return}
  window.open(data.signedUrl,'_blank','noopener');
 });
 box.querySelectorAll('[data-file-delete]').forEach(button=>button.onclick=async()=>{
  if(!isAdmin||!confirm('Eliminar definitivamente este ficheiro? Esta ação não pode ser desfeita.'))return;
  button.disabled=true;const {error}=await supabase.storage.from(BUCKET).remove([button.dataset.fileDelete]);
  if(error){say('fileCenterStatus','Não foi possível eliminar: '+error.message);button.disabled=false;return}
  say('fileCenterStatus','Ficheiro eliminado.');await loadData();
 });
 window.lucide?.createIcons();
}
let fileContextMenu=null;
function closeFileContextMenu(){
 if(fileContextMenu){fileContextMenu.remove();fileContextMenu=null}
}
function showFileContextMenu(event,type,path){
 closeFileContextMenu();
 fileContextMenu=document.createElement('div');
 fileContextMenu.className='file-context-menu';
 fileContextMenu.style.cssText='position:fixed;z-index:99999;min-width:170px;padding:6px;background:var(--panel,#fff);border:1px solid var(--line);border-radius:10px;box-shadow:0 12px 32px rgba(15,35,60,.18)';
 const action=document.createElement('button');
 action.type='button';action.textContent=type==='folder'?'Eliminar pasta':'Eliminar ficheiro';
 action.style.cssText='display:block;width:100%;padding:10px 12px;text-align:left;border:0;border-radius:7px;background:transparent;color:#b42318;font:600 12px Manrope;cursor:pointer';
 action.onclick=async()=>{
  closeFileContextMenu();
  if(!isAdmin)return;
  if(type==='file'){
   const file=files.find(item=>item.path===path);
   if(!file)return;
   if(!confirm('Eliminar definitivamente este ficheiro? Esta ação não pode ser desfeita.'))return;
   const {error}=await supabase.storage.from(BUCKET).remove([path]);
   if(error){say('fileCenterStatus','Não foi possível eliminar o ficheiro: '+error.message);return}
   say('fileCenterStatus','Ficheiro eliminado.');await loadData();return;
  }
  const contents=files.filter(item=>item.path.startsWith(path+'/'));
  const label=path.split('/').pop();
  if(!confirm('Eliminar a pasta "'+label+'" e todos os ficheiros e subpastas que contém? Esta ação não pode ser desfeita.'))return;
  const paths=contents.map(item=>item.path);
  try{
   for(let index=0;index<paths.length;index+=100){
    const {error}=await supabase.storage.from(BUCKET).remove(paths.slice(index,index+100));
    if(error)throw error;
   }
   if(currentFileFolder===path||currentFileFolder.startsWith(path+'/'))currentFileFolder=path.slice(0,path.lastIndexOf('/'));
   say('fileCenterStatus','Pasta eliminada.');await loadData();
  }catch(error){say('fileCenterStatus','Não foi possível eliminar a pasta: '+error.message);await loadFiles();renderFileCenter()}
 };
 fileContextMenu.appendChild(action);
 document.body.appendChild(fileContextMenu);
 const x=Math.min(event.clientX,window.innerWidth-190),y=Math.min(event.clientY,window.innerHeight-55);
 fileContextMenu.style.left=Math.max(6,x)+'px';fileContextMenu.style.top=Math.max(6,y)+'px';
}
$('filesList')?.addEventListener('contextmenu',event=>{
 const folder=event.target.closest('[data-folder-path]');
 const file=event.target.closest('[data-file-path]');
 if(!folder&&!file)return;
 event.preventDefault();
 if(!isAdmin){say('fileCenterStatus','Só a administração pode eliminar ficheiros e pastas.');return}
 showFileContextMenu(event,folder?'folder':'file',folder?.dataset.folderPath||file?.dataset.filePath);
});
document.addEventListener('click',event=>{if(fileContextMenu&&!fileContextMenu.contains(event.target))closeFileContextMenu()});
document.addEventListener('keydown',event=>{if(event.key==='Escape')closeFileContextMenu()});
$('fileFolderBack')?.addEventListener('click',()=>{
 const root=fileFolderRoot();if(!root||currentFileFolder===root)return;
 const parent=currentFileFolder.slice(0,currentFileFolder.lastIndexOf('/'));
 currentFileFolder=parent.length>=root.length?parent:root;renderFileCenter();
});
$('fileFolderCreate')?.addEventListener('click',async()=>{
 const root=fileFolderRoot();if(!root){say('fileCenterStatus','Seleciona primeiro um cliente.');return}
 const name=prompt('Nome da nova pasta:');if(name===null)return;
 const clean=name.trim();
 if(!fileFolderNameValid(clean)){alert('Nome inválido. Usa até 50 caracteres e não incluas / \\ : * ? " < > |.');return}
 const parent=currentFileFolder||root,path=parent+'/'+clean;
 if(fileFolders.some(f=>f.path===path)){alert('Já existe uma pasta com esse nome.');return}
 const button=$('fileFolderCreate');button.disabled=true;
 try{
  const marker=new Blob(['Vibe Digital folder'],{type:'text/plain'});
  const {error}=await supabase.storage.from(BUCKET).upload(path+'/.vibe-folder',marker,{upsert:false,contentType:'text/plain'});
  if(error)throw error;
  currentFileFolder=parent;
  // Recarrega diretamente o Storage: loadData pode estar ocupado e apenas enfileirar a atualização.
  await loadFiles();renderFileCenter();
  if(!fileFolders.some(folder=>folder.path===path))throw new Error('O Storage não confirmou a pasta na listagem. A pasta não foi apresentada.');
  say('fileCenterStatus','Pasta criada e confirmada na lista.');
 }catch(error){say('fileCenterStatus','Não foi possível criar a pasta: '+error.message)}
 finally{button.disabled=false}
});
['fileSearch','fileTypeFilter','fileSort'].forEach(id=>$(id)?.addEventListener(id==='fileSearch'?'input':'change',renderFileCenter));
$('fileClientSelect')?.addEventListener('change',async()=>{currentFileFolder=fileFolderRoot();say('fileCenterStatus','A atualizar ficheiros do cliente…');await loadFiles();renderFileCenter();});
function openProjectRequestModal(requestType='Projeto novo'){
 const form=$('projectRequestForm');if(!form)return;
 form.reset();
 $('projectRequestType').value=requestType;
 $('projectRequestStatus').textContent='';
 const parentSelect=$('projectRequestParent');
 const parentProjects=projects.filter(p=>!p.parent_project_id);
 parentSelect.innerHTML='<option value="">Seleciona o projeto principal</option>'+
  (parentProjects.length?parentProjects.map(p=>'<option value="'+p.id+'">'+escapeHtml(p.title)+'</option>').join(''):'<option value="" disabled>Não tens projetos aprovados para anexar</option>');
 const isSubproject=requestType==='Subprojeto';
 $('projectRequestParentField').classList.toggle('hidden',!isSubproject);
 parentSelect.required=isSubproject;
 $('projectRequestForm').querySelector('h3').textContent=isSubproject?'Pedido de subprojeto':'Pedido de novo projeto';
 $('projectRequestBack').classList.remove('hidden');
}
$('projectRequestService').addEventListener('change',()=>{
 $('projectRequestIsMonthly').value=$('projectRequestService').value==='Gestão de redes sociais'?'true':'false';
});
$('projectRequestType').onchange=()=>{
 const isSub=$('projectRequestType').value==='Subprojeto';
 $('projectRequestParentField').classList.toggle('hidden',!isSub);
 $('projectRequestParent').required=isSub;
 if(!isSub)$('projectRequestParent').value='';
};
$('projectRequestCancel').onclick=()=>$('projectRequestBack').classList.add('hidden');
$('projectRequestBack').onclick=e=>{if(e.target===$('projectRequestBack'))$('projectRequestBack').classList.add('hidden')};
$('projectRequestForm').onsubmit=async e=>{
 e.preventDefault();
 const title=$('projectRequestTitle').value.trim();
 const service=$('projectRequestService').value;
 const description=$('projectRequestDescription').value.trim();
 const requestType=$('projectRequestType').value;
 const parentId=requestType==='Subprojeto' ? $('projectRequestParent').value : null;
 const isMonthly=$('projectRequestIsMonthly').value==='true';
 if(!title||!service||description.length<10){say('projectRequestStatus','Preenche todos os campos. A descrição deve ter pelo menos 10 caracteres.');return}
 if(requestType==='Subprojeto'&&!parentId){say('projectRequestStatus','Seleciona o projeto principal a que este subprojeto ficará ligado.');return}
 const submit=$('projectRequestSubmit');submit.disabled=true;submit.textContent='A enviar…';
 try{
  const {error}=await supabase.from('project_requests').insert({
   client_id:user.id,request_type:requestType,parent_project_id:parentId,
   title,service,description,is_monthly:isMonthly,decision_status:'Pendente'
  });
  if(error)throw error;
  let emailNotified=false;
  try{
   const parentTitle=projects.find(p=>p.id===parentId)?.title||'—';
   const notification=new FormData();
   notification.append('name',user.user_metadata?.full_name||user.email||'Cliente');
   notification.append('email',user.email||'');
   notification.append('_replyto',user.email||'');
   notification.append('_subject',(requestType==='Subprojeto'?'Novo pedido de subprojeto: ':'Novo pedido de projeto: ')+title);
   notification.append('message',
    'Novo pedido recebido na Vibe Digital.\n\n'+
    'Cliente: '+(user.user_metadata?.full_name||'')+'\n'+
    'Email do cliente: '+(user.email||'')+'\n'+
    'Tipo: '+requestType+'\n'+
    'Projeto principal: '+(requestType==='Subprojeto'?parentTitle:'Não aplicável')+'\n'+
    'Nome: '+title+'\nServiço: '+service+'\nModalidade: '+(isMonthly?'Plano mensal':'Projeto pontual')+'\n\nDescrição:\n'+description+
    '\n\nAceder à administração: https://vibe-digital.onrender.com/portal.html'
   );
   const emailResponse=await fetch('https://formspree.io/f/mrpkobza',{
    method:'POST',body:notification,headers:{Accept:'application/json'}
   });
   emailNotified=emailResponse.ok;
  }catch(emailError){console.warn('Pedido guardado, mas a notificação por email não foi confirmada:',emailError)}
  $('projectRequestBack').classList.add('hidden');
  await loadData();
  alert(emailNotified
   ?'Pedido enviado! Já aparece na tua área de Projetos e na conta de administração. Foi também enviada uma notificação por email.'
   :'Pedido guardado e enviado para a conta de administração. Não foi possível confirmar o envio do email.');
 }catch(error){
  say('projectRequestStatus','Não foi possível enviar o pedido: '+(error.message||'erro desconhecido'));
 }finally{
  submit.disabled=false;submit.textContent='Enviar pedido';
 }
};
function openProjectRequestDetails(id){
 const r=projectRequests.find(x=>x.id===id);if(!r)return;
 const profile=profiles.find(p=>p.id===r.client_id);
 const parent=projects.find(p=>p.id===r.parent_project_id);
 $('requestDetailTitle').textContent=r.request_type==='Subprojeto'?'Pedido de subprojeto: '+r.title:'Novo projeto: '+r.title;
 $('requestDetailBody').innerHTML='<div class="item"><div><b>'+escapeHtml(profile?.full_name||'Cliente')+'</b><small>'+escapeHtml(profile?.email||'')+'</small></div>'+statusTag(r.decision_status)+'</div>'+
 '<div class="field"><label>Nome do projeto</label><div>'+escapeHtml(r.title)+'</div></div>'+
 '<div class="field"><label>Tipo de pedido</label><div>'+(r.request_type==='Subprojeto'?'Subprojeto':'Projeto novo')+'</div></div>'+
 (parent?'<div class="field"><label>Projeto principal</label><div>'+escapeHtml(parent.title)+'</div></div>':'')+
 '<div class="field"><label>Serviço pretendido</label><div>'+escapeHtml(r.service)+'</div></div>'+
 '<div class="field"><label>Modalidade</label><div>'+(r.is_monthly?'Plano mensal':'Projeto pontual')+'</div></div>'+
 '<div class="field"><label>Descrição do pedido</label><div style="white-space:pre-wrap;line-height:1.7">'+escapeHtml(r.description)+'</div></div>'+
 '<div class="field"><label>Data do pedido</label><div>'+new Date(r.created_at).toLocaleString('pt-PT')+'</div></div>'+
 (r.decision_note?'<div class="field"><label>Nota da administração</label><div>'+escapeHtml(r.decision_note)+'</div></div>':'');
 $('requestDetailStatus').textContent='';
 const isRejected=r.decision_status==='Recusado';
 $('requestDecisionActions').classList.toggle('hidden',r.decision_status==='Aceite');
 document.querySelector('[data-request-decision="Recusado"]').classList.toggle('hidden',isRejected);
 document.querySelector('[data-request-decision="Aceite"]').classList.toggle('hidden',isRejected||r.decision_status==='Aceite');
 const waitButton=document.querySelector('[data-request-decision="Em espera"]');
 waitButton.textContent=isRejected?'Voltar a colocar em espera':'Colocar em espera';
 document.querySelector('[data-request-decision="Aceite"]').textContent='Aceitar projeto';
 document.querySelectorAll('[data-request-decision]').forEach(b=>b.onclick=()=>updateProjectRequestDecision(id,b.dataset.requestDecision));
 $('requestDetailBack').classList.remove('hidden');
}
async function updateProjectRequestDecision(id,decision){
 const {error}=await supabase.from('project_requests').update({decision_status:decision,decided_by:user.id}).eq('id',id);
 if(error){say('requestDetailStatus','Não foi possível guardar a decisão: '+error.message);return}
 $('requestDetailBack').classList.add('hidden');
 await loadData();
 alert(decision==='Aceite'?'Projeto aceite e adicionado à conta do cliente.':decision==='Em espera'?'Pedido colocado em espera. O projeto fica marcado como aguardando.':'Pedido recusado.');
}
function openModal(type){$('modalBack').classList.remove('hidden');$('modalTitle').textContent='Adicionar conteúdo';const clientOptions=customerProfiles().map(p=>'<option value="'+p.id+'">'+escapeHtml(p.full_name||p.email)+' — '+escapeHtml(p.email)+'</option>').join('');$('modalFields').innerHTML='<div class="field"><label>Cliente</label><select name="client_id" required>'+clientOptions+'</select></div><div class="field"><label>Projeto (opcional)</label><select name="project_id"><option value="">Sem projeto associado</option>'+projects.map(p=>'<option value="'+p.id+'">'+escapeHtml(p.title)+'</option>').join('')+'</select></div><div class="field"><label>Título do conteúdo</label><input name="title" required placeholder="Ex.: Publicação de apresentação"></div><div class="field"><label>Plataforma</label><select name="platform"><option>Instagram</option><option>Facebook</option><option>TikTok</option><option>LinkedIn</option></select></div><div class="field"><label>Data prevista</label><input name="publish_date" type="date"></div><div class="field"><label>Legenda / notas</label><textarea name="caption"></textarea></div><div class="field"><label>Estado</label><select name="status"><option>Em preparação</option><option>Em revisão</option><option>Aprovado</option><option>Publicado</option></select></div>';$('dataForm').dataset.type='post'}
 $('modalCancel').onclick=()=>$('modalBack').classList.add('hidden');$('modalBack').onclick=e=>{if(e.target===$('modalBack'))$('modalBack').classList.add('hidden')};
$('dataForm').onsubmit=async e=>{e.preventDefault();const type=e.currentTarget.dataset.type,values=Object.fromEntries(new FormData(e.currentTarget).entries());if(!values.project_id)delete values.project_id;const result=await supabase.from('content_posts').insert(values);if(result.error){say('modalStatus',result.error.message);return}$('modalBack').classList.add('hidden');await loadData()};
async function approvePost(id,decision){const {error}=await supabase.rpc('submit_vibe_approval',{p_post_id:id,p_decision:decision,p_comment:''});if(error){alert('Não foi possível registar a decisão: '+error.message);return}await loadData();alert(decision==='Aprovado'?'Conteúdo aprovado.':'Pedido de alterações enviado.')}
function openClientDetails(id){
 const client=profiles.find(p=>String(p.id)===String(id));if(!client)return;
 const clientRequests=findClientProjectRequests(client);
 if(clientRequests.length===1){openProjectRequestDetails(clientRequests[0].id);return}
 $('requestDecisionActions').classList.add('hidden');
 $('requestDetailTitle').textContent='Projetos de '+(client.full_name||'cliente');
 $('requestDetailBody').innerHTML='<div class="item"><div><b>'+escapeHtml(client.full_name||'Cliente')+'</b><small>'+escapeHtml(client.email||'')+'</small></div></div>'+
  '<div class="field"><label>Email da conta</label><div>'+escapeHtml(client.email||'—')+'</div></div>'+
  '<div class="field"><label>Conta criada</label><div>'+new Date(client.created_at).toLocaleString('pt-PT')+'</div></div>'+
  (clientRequests.length
   ? '<div class="field"><label>Formulários de projeto enviados</label>'+clientRequests.map(r=>'<div class="item"><div><b>'+escapeHtml(r.title)+'</b><small>'+(r.request_type==='Subprojeto'?'Subprojeto':'Projeto novo')+' · '+new Date(r.created_at).toLocaleDateString('pt-PT')+'</small></div>'+statusTag(r.decision_status)+' <button type="button" class="action" data-client-project-form="'+r.id+'">Ver formulário</button></div>').join('')+'</div>'
   : '<div class="notice">Este cliente ainda não enviou um formulário através de «Criar projeto» ou «Criar subprojeto».</div>');
 $('requestDetailStatus').textContent=clientRequests.length?'Seleciona um pedido para consultar as respostas e decidir.':'';
 document.querySelectorAll('[data-client-project-form]').forEach(button=>button.onclick=()=>openProjectRequestDetails(button.dataset.clientProjectForm));
 $('requestDetailBack').classList.remove('hidden');
}
function openRequestDetails(id){
 const r=requests.find(x=>x.id===id);if(!r)return;
 $('requestDetailTitle').textContent=r.business||'Pedido de '+r.name;
 document.querySelector('[data-request-decision="Aceite"]').textContent='Aceitar cliente';
 $('requestDetailBody').innerHTML='<div class="item"><div><b>'+escapeHtml(r.name)+'</b><small>'+escapeHtml(r.email)+'</small></div>'+statusTag(r.decision_status||'Pendente')+'</div>'+
 '<div class="field"><label>Nome do projeto / marca</label><div>'+escapeHtml(r.business||'—')+'</div></div>'+
 '<div class="field"><label>Serviço pretendido</label><div>'+escapeHtml(r.service||'—')+'</div></div>'+
 '<div class="field"><label>O que o cliente pretende fazer</label><div style="white-space:pre-wrap;line-height:1.7">'+escapeHtml(r.message||'—')+'</div></div>'+
 '<div class="field"><label>Data do pedido</label><div>'+new Date(r.created_at).toLocaleString('pt-PT')+'</div></div>';
 $('requestDetailStatus').textContent='';
 const isRejected=r.decision_status==='Recusado';
 $('requestDecisionActions').classList.remove('hidden');
 document.querySelector('[data-request-decision="Recusado"]').classList.toggle('hidden',isRejected);
 document.querySelector('[data-request-decision="Aceite"]').classList.toggle('hidden',isRejected);
 const waitButton=document.querySelector('[data-request-decision="Em espera"]');
 waitButton.textContent=isRejected?'Voltar a colocar em espera':'Colocar em espera';
 $('requestDetailBack').classList.remove('hidden');
 document.querySelectorAll('[data-request-decision]').forEach(b=>b.onclick=()=>updateRequestDecision(id,b.dataset.requestDecision));
}
$('requestDetailClose').onclick=()=>$('requestDetailBack').classList.add('hidden');
$('requestDetailBack').onclick=e=>{if(e.target===$('requestDetailBack'))$('requestDetailBack').classList.add('hidden')};
async function updateRequestDecision(id,decision){
 const {error}=await supabase.from('contact_requests').update({decision_status:decision}).eq('id',id);
 if(error){say('requestDetailStatus','Não foi possível guardar a decisão: '+error.message);return}
 $('requestDetailBack').classList.add('hidden');
 await loadData();
 if(decision==='Aceite')alert('Cliente aceite. O projeto será associado automaticamente à conta com este email.');
 else if(decision==='Em espera')alert('Cliente colocado em espera. O projeto ficará registado com esse estado.');
 else alert('Pedido recusado. Foi movido para a secção Recusados.');
}
$('uploadFileBtn').onclick=async()=>{
 const input=$('fileInput'),chosen=Array.from(input.files||[]);
 if(!chosen.length){say('fileCenterStatus','Seleciona pelo menos um ficheiro.');return}
 if(chosen.some(file=>file.size>50*1024*1024)){say('fileCenterStatus','Cada ficheiro pode ter no máximo 50 MB.');return}
 const clientId=isClientPreview()?activeClientId():(isAdmin?$('fileClientSelect').value:user.id);
 if(!clientId){say('fileCenterStatus','Seleciona o cliente a quem pertencem os ficheiros.');return}
 const button=$('uploadFileBtn');button.disabled=true;button.textContent='A enviar…';let uploaded=0;const uploadedPaths=[];
 try{
  for(const file of chosen){
   const safeName=file.name.normalize('NFKD').replace(/[^\w.-]+/g,'_');
   const path=(currentFileFolder&&currentFileFolder.startsWith(clientId)?currentFileFolder:clientId)+'/'+Date.now()+'-'+crypto.randomUUID()+'-'+safeName;
   const {error}=await supabase.storage.from(BUCKET).upload(path,file,{upsert:false,contentType:file.type||'application/octet-stream'});
   if(error)throw new Error('Não foi possível enviar '+file.name+': '+error.message);
   uploaded++;uploadedPaths.push(path);
   const activityResult=await supabase.rpc('log_vibe_file_upload',{p_client_id:clientId,p_file_path:path});
   if(activityResult.error)console.warn('Ficheiro enviado, mas sem registo de atividade:',activityResult.error);
  }
  input.value='';await loadFiles();renderFileCenter();
  const missing=uploadedPaths.filter(path=>!files.some(file=>file.path===path));
  if(missing.length)throw new Error('O envio terminou, mas '+missing.length+' ficheiro(s) não apareceram na listagem. Atualiza a página e verifica as permissões do Storage.');
  say('fileCenterStatus',uploaded+' ficheiro(s) enviado(s) e confirmado(s) na lista.');
 }catch(error){say('fileCenterStatus',uploaded+' ficheiro(s) enviados. '+error.message);await loadFiles();renderFileCenter()}
 finally{button.disabled=false;button.innerHTML='<i data-lucide="upload"></i> Enviar ficheiros';window.lucide?.createIcons()}
};
$('avatar')?.addEventListener('click',e=>{e.stopPropagation();toggleAccountMenu()});
$('accountMenu')?.addEventListener('click',e=>e.stopPropagation());
document.addEventListener('click',closeAccountMenu);
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeAccountMenu()});
$('switchAccountBtn')?.addEventListener('click',async()=>{const button=$('switchAccountBtn');button.disabled=true;button.querySelector('span').textContent='A mudar de conta…';try{const {error}=await supabase.auth.signOut();if(error)throw error;location.reload()}catch(error){button.disabled=false;button.querySelector('span').textContent='Mudar de conta';alert('Não foi possível mudar de conta: '+error.message)}});
$('logoutBtn').onclick=async()=>{await supabase.auth.signOut();location.reload()};
$('authForm').onsubmit=async e=>{e.preventDefault();if(!supabase){say('authStatus','A área reservada ainda não está ligada ao Supabase.');return}const email=$('authEmail').value.trim(),password=$('authPassword').value,fullName=$('fullName').value.trim(),btn=$('authSubmit');if(mode==='signup'&&!fullName){say('authStatus','Escreve o teu nome para criares a conta.');$('fullName').focus();return}btn.disabled=true;btn.textContent='A processar…';try{let result;if(mode==='signup')result=await supabase.auth.signUp({email,password,options:{data:{full_name:fullName}}});else result=await supabase.auth.signInWithPassword({email,password});if(result.error)throw result.error;if(mode==='signup'&&!result.data.session){say('authStatus','A conta foi criada, mas falta confirmar o email. Se pretendes entrada imediata, confirma que «Confirm email» está desativado no Supabase.');}else if(result.data.user){await setAuthenticatedUser(result.data.user);showApp()}}catch(err){const code=err?.code||err?.message||'';const message=code.includes('invalid_credentials')?'Email ou palavra-passe incorretos. Confirma os dados ou usa «Esqueceu a palavra-passe?».':code.includes('user_already_exists')?'Já existe uma conta com este email. Escolhe «Iniciar sessão».':code.includes('weak_password')?'A palavra-passe é demasiado fraca. Escolhe outra com pelo menos 8 caracteres.':(err.message||'Não foi possível autenticar.');say('authStatus',message)}finally{btn.disabled=false;btn.textContent=mode==='login'?'Entrar na minha área ➜':'Criar a minha conta ➜'}};
$('googleSignIn').onclick=async()=>{if(!supabase){say('authStatus','A área reservada ainda não está ligada ao Supabase.');return}const btn=$('googleSignIn');btn.disabled=true;btn.textContent='A ligar ao Google…';try{const {error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:window.location.origin+window.location.pathname}});if(error)throw error}catch(error){say('authStatus','Não foi possível iniciar sessão com Google: '+(error.message||'erro desconhecido'));btn.disabled=false;btn.innerHTML='<span class="google-g">G</span>Continuar com Google'}};
$('forgotPassword').onclick=async()=>{const email=$('authEmail').value.trim();if(!email){say('authStatus','Escreve primeiro o teu email no campo acima.');$('authEmail').focus();return}const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+window.location.pathname});if(error){say('authStatus',error.message);return}say('authStatus','Se existir uma conta com este email, receberás uma mensagem com o link para criar uma nova palavra-passe.')};
$('backToLogin').onclick=()=>{ $('resetPasswordForm').classList.add('hidden');$('authForm').classList.remove('hidden');$('forgotLinkWrap').classList.remove('hidden');$('authTitle').textContent='Bem-vindo.';say('authStatus','')};
$('resetPasswordForm').onsubmit=async e=>{e.preventDefault();const password=$('newPassword').value,confirm=$('confirmNewPassword').value;if(password!==confirm){say('authStatus','As palavras-passe não coincidem.');return}const {error}=await supabase.auth.updateUser({password});if(error){say('authStatus',error.message);return}say('authStatus','Palavra-passe atualizada com sucesso. Já podes entrar.');$('resetPasswordForm').classList.add('hidden');$('authForm').classList.remove('hidden');$('forgotLinkWrap').classList.remove('hidden');$('authTitle').textContent='Bem-vindo.';$('authPassword').value=password;};
async function init(){if(window.VIBE_SUPABASE_URL&&window.VIBE_SUPABASE_ANON_KEY&&window.supabase){supabase=window.supabase.createClient(window.VIBE_SUPABASE_URL,window.VIBE_SUPABASE_ANON_KEY);const {data}=await supabase.auth.getSession();const recovery=window.location.hash.includes('type=recovery')||new URLSearchParams(window.location.search).get('recovery')==='1';if(recovery){$('authTitle').textContent='Nova palavra-passe';$('authForm').classList.add('hidden');$('forgotLinkWrap').classList.add('hidden');$('resetPasswordForm').classList.remove('hidden');say('authStatus','Define uma nova palavra-passe para a tua conta.')}else if(data.session){await setAuthenticatedUser(data.session.user);showApp()}}else{$('configNotice').classList.remove('hidden');$('configNotice').textContent='Configuração pendente: liga esta área ao Supabase para ativar o portal.'}}
init();

// Materiais organizados por projeto: apenas ficam disponíveis depois da aprovação.
let activeMaterialsProjectId=null;
function renderProjectsTable(){
 const visible= isAdmin ? projects.filter(p=>!p.archived_at&&p.status!=='Concluído') : projects;
 if(!visible.length)return '<div class="empty">'+(isAdmin?'Não existem trabalhos ativos. Os concluídos e arquivados ficam na secção própria.':'Ainda não existem projetos associados.')+'</div>';
 const ordered=visible.slice().sort((a,b)=>{
  const ar=a.parent_project_id?1:0,br=b.parent_project_id?1:0;
  if(ar!==br)return ar-br;
  return new Date(a.created_at)-new Date(b.created_at);
 });
 return '<div class="table-wrap"><table><thead><tr><th>Projeto</th><th>Tipo</th><th>Modalidade</th><th>Estado</th><th>Descrição</th><th>Materiais</th>'+(isAdmin?'<th>Ações</th>':'')+'</tr></thead><tbody>'+
 ordered.map(p=>{
  const parent=projects.find(x=>x.id===p.parent_project_id);
  const displayStatus=p.archived_at?'Arquivado':p.status;
  const modality=p.is_monthly?'Plano mensal':'Projeto pontual';
  const actions=isAdmin
   ? '<td><div class="project-actions"><button class="action" type="button" data-project-timeline="'+p.id+'">Cronologia</button><button class="action" type="button" data-project-deliver="'+p.id+'">Entregue</button><button class="action" type="button" data-project-archive="'+p.id+'">Arquivar</button></div></td>'
   : '';
  return '<tr><td><b>'+(parent?'↪️ ':'')+escapeHtml(p.title)+'</b></td><td>'+(parent?'Subprojeto de '+escapeHtml(parent.title):'Projeto principal')+'</td><td>'+statusTag(modality)+'</td><td>'+statusTag(displayStatus)+'</td><td>'+escapeHtml(p.description||'—').replace(/\n/g,'<br>')+'</td><td><button class="action" type="button" data-project-materials="'+p.id+'">Ver materiais</button></td>'+actions+'</tr>';
 }).join('')+
 '</tbody></table></div>';
}

const oldRenderDataForMaterials=renderData;
renderData=function(){oldRenderDataForMaterials();document.querySelectorAll('[data-project-materials]').forEach(b=>b.onclick=()=>openProjectMaterials(b.dataset.projectMaterials));};
async function openProjectMaterials(projectId){
 const project=projects.find(p=>p.id===projectId);if(!project)return;
 activeMaterialsProjectId=projectId;
 $('projectMaterialsTitle').textContent='Materiais — '+project.title;
 $('projectMaterialsDescription').textContent='Fotografias, vídeos e ficheiros associados a '+project.title+'.';
 $('projectMaterialsUpload').classList.toggle('hidden',!isAdmin);
 $('projectMaterialsStatus').textContent='';
 $('projectMaterialsInput').value='';
 $('projectMaterialsList').className='empty';$('projectMaterialsList').textContent='A carregar materiais…';
 $('projectMaterialsBack').classList.remove('hidden');
 await refreshProjectMaterials();
}
async function refreshProjectMaterials(){
 const project=projects.find(p=>p.id===activeMaterialsProjectId);if(!project)return;
 const folder=project.client_id+'/'+project.id;
 const {data,error}=await supabase.storage.from(BUCKET).list(folder,{limit:100,sortBy:{column:'created_at',order:'desc'}});
 const files=(data||[]).filter(f=>f.name&&f.id);
 const box=$('projectMaterialsList');
 if(error){box.className='empty';box.textContent='Não foi possível carregar os materiais: '+error.message;return}
 if(!files.length){box.className='empty';box.textContent='Ainda não foram adicionados materiais a este projeto.';return}
 box.className='';
 box.innerHTML=files.map(f=>'<div class="file-row"><div><b>'+escapeHtml(f.name)+'</b><small style="display:block;color:#91a0b0">'+new Date(f.created_at||Date.now()).toLocaleDateString('pt-PT')+' · '+(f.metadata?.mimetype?.startsWith('video/')?'Vídeo':f.metadata?.mimetype?.startsWith('image/')?'Imagem':'Ficheiro')+'</small></div><a href="#" data-project-file="'+escapeHtml(folder+'/'+f.name)+'">Abrir ➜</a></div>').join('');
 box.querySelectorAll('[data-project-file]').forEach(a=>a.onclick=async e=>{e.preventDefault();const {data,error}=await supabase.storage.from(BUCKET).createSignedUrl(a.dataset.projectFile,60);if(error){$('projectMaterialsStatus').textContent='Não foi possível abrir: '+error.message;return}window.open(data.signedUrl,'_blank','noopener')});
}
$('projectMaterialsClose').onclick=()=>$('projectMaterialsBack').classList.add('hidden');
$('projectMaterialsBack').onclick=e=>{if(e.target===$('projectMaterialsBack'))$('projectMaterialsBack').classList.add('hidden')};
$('projectMaterialsUploadBtn').onclick=async()=>{
 const project=projects.find(p=>p.id===activeMaterialsProjectId),input=$('projectMaterialsInput');
 if(!isAdmin||!project||!input.files.length)return;
 const chosen=Array.from(input.files);
 if(chosen.some(file=>file.size>50*1024*1024)){say('projectMaterialsStatus','Cada ficheiro tem de ter no máximo 50 MB.');return}
 const btn=$('projectMaterialsUploadBtn');btn.disabled=true;btn.textContent='A enviar…';let uploaded=0;
 try{
  for(const file of chosen){
   const safe=file.name.normalize('NFKD').replace(/[^\\w.-]+/g,'_');
   const path=project.client_id+'/'+project.id+'/'+Date.now()+'-'+uploaded+'-'+safe;
   const {data:stored,error}=await supabase.storage.from(BUCKET).upload(path,file,{upsert:false,contentType:file.type||'application/octet-stream'});
   if(error||!stored?.path)throw new Error('Erro ao enviar '+file.name+': '+(error?.message||'Storage não confirmou o objeto'));
   await registerClientFile({client_id:project.client_id,folder_id:null,storage_path:path,name:file.name,mimetype:file.type||'application/octet-stream',size:file.size,created_by:user.id});
   uploaded++;
   await supabase.rpc('log_vibe_file_upload',{p_client_id:project.client_id,p_file_path:path});
   await sendProjectNotification(project,path);
  }
  input.value='';say('projectMaterialsStatus',uploaded+' material(is) enviado(s) e registado(s).');
  await refreshProjectMaterials();await loadFiles();
 }catch(error){say('projectMaterialsStatus','Não foi possível concluir o envio: '+error.message);await refreshProjectMaterials()}
 finally{btn.disabled=false;btn.textContent='Enviar materiais'}
};

// Área de entrega da administração: os anexos são guardados no projeto escolhido.
function renderDeliveryProjects(){
 const clientSelect=$('deliveryClientSelect'),projectSelect=$('deliveryProjectSelect');
 if(!clientSelect||!projectSelect)return;
 const clientId=clientSelect.value,previous=projectSelect.value;
 const clientProjects=projects.filter(p=>p.client_id===clientId).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
 projectSelect.innerHTML='<option value="">'+(clientId?(clientProjects.length?'Seleciona um projeto':'Este cliente ainda não tem projetos aprovados'):'Seleciona primeiro um cliente')+'</option>'+
  clientProjects.map(p=>{const parent=projects.find(x=>x.id===p.parent_project_id);return '<option value="'+p.id+'">'+escapeHtml(p.title)+(parent?' — Subprojeto de '+escapeHtml(parent.title):'')+'</option>'}).join('');
 projectSelect.disabled=!clientId||!clientProjects.length;
 if(clientProjects.some(p=>p.id===previous))projectSelect.value=previous;
 const viewButton=$('viewDeliveredMaterialsBtn');if(viewButton)viewButton.disabled=!projectSelect.value;
}
function renderDeliveryClients(){
 const select=$('deliveryClientSelect');if(!select||!isAdmin)return;
 const previous=select.value;
 const clients=customerProfiles();
 select.innerHTML='<option value="">Seleciona um cliente</option>'+clients.map(p=>'<option value="'+p.id+'">'+escapeHtml(p.full_name||p.email)+' — '+escapeHtml(p.email)+'</option>').join('');
 if(clients.some(p=>p.id===previous))select.value=previous;
 renderDeliveryProjects();
}
const renderDataBeforeDelivery=renderData;
renderData=function(){renderDataBeforeDelivery();renderDeliveryClients();};
$('deliveryClientSelect').addEventListener('change',()=>{
 $('deliveryStatus').textContent='';
 renderDeliveryProjects();
});
$('deliveryProjectSelect').addEventListener('change',()=>{
 $('deliveryStatus').textContent='';
 $('viewDeliveredMaterialsBtn').disabled=!$('deliveryProjectSelect').value;
});
$('viewDeliveredMaterialsBtn').onclick=()=>{
 const id=$('deliveryProjectSelect').value;
 if(id)openProjectMaterials(id);
};
$('sendDeliveryBtn').onclick=async()=>{
 if(!isAdmin){say('deliveryStatus','Só a administração pode enviar materiais.');return}
 const clientId=$('deliveryClientSelect').value,projectId=$('deliveryProjectSelect').value;
 const project=projects.find(p=>p.id===projectId),input=$('deliveryFilesInput');
 const chosen=Array.from(input.files||[]);
 if(!clientId){say('deliveryStatus','Seleciona primeiro um cliente.');return}
 if(!project||project.client_id!==clientId){say('deliveryStatus','Seleciona um projeto pertencente a este cliente.');return}
 if(!chosen.length){say('deliveryStatus','Anexa pelo menos um ficheiro.');return}
 const maxSize=50*1024*1024;
 if(chosen.some(f=>f.size>maxSize)){say('deliveryStatus','Cada ficheiro pode ter no máximo 50 MB.');return}
 const allowed=new Set(['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime','video/x-m4v','application/pdf','text/plain','application/zip','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
 const extensions={'.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.gif':'image/gif','.mp4':'video/mp4','.webm':'video/webm','.mov':'video/quicktime','.m4v':'video/x-m4v','.pdf':'application/pdf','.txt':'text/plain','.zip':'application/zip','.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','.xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
 for(const file of chosen){
  const ext='.'+file.name.split('.').pop().toLowerCase();
  const mime=file.type||extensions[ext]||'';
  if(!allowed.has(mime)){say('deliveryStatus','Formato não permitido: '+file.name+'. Usa imagens, vídeos MP4/WEBM/MOV, PDF, TXT, ZIP, DOCX ou XLSX.');return}
 }
 const btn=$('sendDeliveryBtn');btn.disabled=true;btn.textContent='A enviar…';
 let uploaded=0;
 try{
  for(const file of chosen){
   const ext='.'+file.name.split('.').pop().toLowerCase();
   const mime=file.type||extensions[ext];
   const safe=file.name.normalize('NFKD').replace(/[^\w.-]+/g,'_');
   const path=project.client_id+'/'+project.id+'/'+Date.now()+'-'+uploaded+'-'+safe;
   const {data:stored,error}=await supabase.storage.from(BUCKET).upload(path,file,{upsert:false,contentType:mime});
   if(error||!stored?.path)throw new Error('Erro ao enviar '+file.name+': '+(error?.message||'Storage não confirmou o objeto'));
   await registerClientFile({client_id:project.client_id,folder_id:null,storage_path:path,name:file.name,mimetype:mime,size:file.size,created_by:user.id});
   uploaded++;
   try{await supabase.rpc('log_vibe_file_upload',{p_client_id:project.client_id,p_file_path:path});}catch(_){}
   await sendProjectNotification(project,path);
  }
  input.value='';
  say('deliveryStatus',uploaded+' ficheiro(s) enviado(s) para '+project.title+'. O cliente já os pode consultar em Projetos ➜ Ver materiais.');
  $('viewDeliveredMaterialsBtn').disabled=false;
 }catch(error){
  say('deliveryStatus',uploaded+' ficheiro(s) enviado(s). '+(error.message||'Ocorreu um erro durante o envio.'));
 }finally{
  btn.disabled=false;btn.textContent='Enviar entrega';
 }
};



// Atualizações automáticas: Realtime para mudanças imediatas e polling como segurança.
function queueLiveRefresh(){
 if(liveRefreshTimeout)window.clearTimeout(liveRefreshTimeout);
 liveRefreshTimeout=window.setTimeout(()=>{liveRefreshTimeout=null;loadData()},350);
}
function startLiveUpdates(){
 if(!supabase||!user)return;
 if(realtimeChannel){supabase.removeChannel(realtimeChannel);realtimeChannel=null}
 let channel=supabase.channel('vibe-dashboard-'+user.id)
  .on('postgres_changes',{event:'*',schema:'public',table:'projects',...(isAdmin?{}:{filter:'client_id=eq.'+user.id})},queueLiveRefresh)
  .on('postgres_changes',{event:'*',schema:'public',table:'project_requests',...(isAdmin?{}:{filter:'client_id=eq.'+user.id})},queueLiveRefresh)
  .on('postgres_changes',{event:'*',schema:'public',table:'content_posts',...(isAdmin?{}:{filter:'client_id=eq.'+user.id})},queueLiveRefresh)
  .on('postgres_changes',{event:'*',schema:'public',table:'activity_logs',...(isAdmin?{}:{filter:'client_id=eq.'+user.id})},queueLiveRefresh)
  .on('postgres_changes',{event:'*',schema:'public',table:'project_notifications',...(isAdmin?{}:{filter:'client_id=eq.'+user.id})},queueLiveRefresh)
  .on('postgres_changes',{event:'*',schema:'public',table:'chat_messages',...(isAdmin?{}:{filter:'client_id=eq.'+user.id})},queueLiveRefresh)
  .on('postgres_changes',{event:'*',schema:'public',table:'client_plan_requests',...(isAdmin?{}:{filter:'client_id=eq.'+user.id})},queueLiveRefresh);
 if(isAdmin){
  channel=channel
   .on('postgres_changes',{event:'*',schema:'public',table:'profiles'},queueLiveRefresh)
   .on('postgres_changes',{event:'*',schema:'public',table:'contact_requests'},queueLiveRefresh);
 }
 realtimeChannel=channel;
 channel.subscribe(status=>{
  if(status==='CHANNEL_ERROR'||status==='TIMED_OUT')console.warn('Realtime indisponível; será usada a atualização automática periódica.');
 });
 if(!refreshInterval)refreshInterval=window.setInterval(()=>{if(!document.hidden)loadData()},20000);
 if(!visibilityRefreshBound){
  visibilityRefreshBound=true;
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)loadData()});
  window.addEventListener('online',()=>loadData());
 }
}

// Subscrição de notificações push do cliente.
function decodeVapidKey(value){
 const normalized=value.replace(/-/g,'+').replace(/_/g,'/');
 const padded=normalized+'='.repeat((4-normalized.length%4)%4);
 const raw=atob(padded),bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 return bytes;
}

function euro(value){return new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR'}).format(Number(value)||0)}
function renderFinance(){
 if(!adminActionsAllowed())return;
 const clientSelect=$('financeClient'),projectSelect=$('financeProject');
 if(!clientSelect||!projectSelect)return;
 const oldClient=clientSelect.value,oldProject=projectSelect.value;
 clientSelect.innerHTML='<option value="">Sem cliente associado</option>'+customerProfiles().map(p=>'<option value="'+p.id+'">'+escapeHtml(p.full_name||p.email)+' — '+escapeHtml(p.email)+'</option>').join('');
 projectSelect.innerHTML='<option value="">Sem projeto associado</option>'+projects.map(p=>'<option value="'+p.id+'">'+escapeHtml(p.title)+'</option>').join('');
 if(customerProfiles().some(p=>p.id===oldClient))clientSelect.value=oldClient;
 if(projects.some(p=>p.id===oldProject))projectSelect.value=oldProject;
 const paidIncome=financeRecords.filter(r=>r.record_type==='Receita'&&r.status==='Pago').reduce((n,r)=>n+Number(r.amount),0)+monthlyPlanPayments.reduce((n,p)=>n+Number(p.amount),0);
 const paidExpense=financeRecords.filter(r=>r.record_type==='Despesa'&&r.status==='Pago').reduce((n,r)=>n+Number(r.amount),0);
 const pending=financeRecords.filter(r=>r.status==='Pendente').reduce((n,r)=>n+Number(r.amount),0);
 $('financeSummary').innerHTML=[['Receitas recebidas',euro(paidIncome),'banknote'],['Despesas pagas',euro(paidExpense),'receipt'],['Saldo registado',euro(paidIncome-paidExpense),'wallet'],['Por receber / pagar',euro(pending),'clock']].map(x=>'<article class="stat"><div class="stat-top"><span>'+x[0]+'</span><span class="stat-icon"><i data-lucide="'+x[2]+'"></i></span></div><strong style="font-size:21px">'+x[1]+'</strong></article>').join('');
 const box=$('financeRecordsList');
 box.className=financeRecords.length?'':'empty';
 box.innerHTML=financeRecords.length?'<div class="table-wrap"><table><thead><tr><th>Movimento</th><th>Tipo</th><th>Cliente</th><th>Valor</th><th>Estado</th><th>Data limite</th><th>Ações</th></tr></thead><tbody>'+financeRecords.map(r=>{
  const client=profiles.find(p=>p.id===r.client_id);
  return '<tr><td><b>'+escapeHtml(r.title)+'</b><small style="display:block;color:#91a0b0">'+escapeHtml(r.payment_method||'')+(r.reference?' · '+escapeHtml(r.reference):'')+'</small></td><td>'+escapeHtml(r.record_type)+'</td><td>'+escapeHtml(client?.full_name||client?.email||'—')+'</td><td><b>'+euro(r.amount)+'</b></td><td>'+statusTag(r.status)+'</td><td>'+(r.due_date?new Date(r.due_date+'T12:00:00').toLocaleDateString('pt-PT'):'—')+'</td><td><div class="project-actions">'+(r.status==='Pendente'?'<button class="action" data-finance-paid="'+r.id+'">Marcar pago</button>':'')+'<button class="action" data-finance-delete="'+r.id+'">Apagar</button></div></td></tr>';
 }).join('')+'</tbody></table></div>':'Ainda não existem movimentos financeiros. Regista acima receitas e despesas.';
 window.lucide?.createIcons();
}
function reportPeriodStart(){
 const value=$('reportPeriod')?.value||'180';
 if(value==='all')return null;
 const date=new Date();date.setHours(0,0,0,0);date.setDate(date.getDate()-Number(value)+1);return date;
}
function renderBusinessStatistics(){
 if(!adminActionsAllowed())return;
 const box=$('businessStatistics'),monthly=$('monthlyStatistics');if(!box||!monthly)return;
 const paidIncome=financeRecords.filter(r=>r.record_type==='Receita'&&r.status==='Pago').reduce((n,r)=>n+Number(r.amount),0)+monthlyPlanPayments.reduce((n,p)=>n+Number(p.amount),0);
 const paidExpense=financeRecords.filter(r=>r.record_type==='Despesa'&&r.status==='Pago').reduce((n,r)=>n+Number(r.amount),0);
 const active=projects.filter(p=>!p.archived_at&&p.status!=='Concluído').length;
 const completed=projects.filter(p=>p.status==='Concluído').length;
 const pending=projectRequests.filter(r=>r.decision_status==='Pendente').length+requests.filter(r=>(r.decision_status||'Pendente')==='Pendente').length;
 box.innerHTML=[['Clientes',customerProfiles().length,'users'],['Projetos ativos',active,'folder'],['Projetos concluídos',completed,'check-circle'],['Pedidos pendentes',pending,'inbox'],['Receitas recebidas',euro(paidIncome),'banknote'],['Saldo registado',euro(paidIncome-paidExpense),'wallet']].map(x=>'<article class="stat"><div class="stat-top"><span>'+x[0]+'</span><span class="stat-icon"><i data-lucide="'+x[2]+'"></i></span></div><strong style="font-size:22px">'+x[1]+'</strong></article>').join('');
 const months=[];
 for(let i=5;i>=0;i--){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-i);const key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');const income=financeRecords.filter(r=>r.record_type==='Receita'&&r.status==='Pago'&&(r.paid_at||r.created_at||'').slice(0,7)===key).reduce((n,r)=>n+Number(r.amount),0)+monthlyPlanPayments.filter(p=>(p.paid_at||'').slice(0,7)===key).reduce((n,p)=>n+Number(p.amount),0);const expense=financeRecords.filter(r=>r.record_type==='Despesa'&&r.status==='Pago'&&(r.paid_at||r.created_at||'').slice(0,7)===key).reduce((n,r)=>n+Number(r.amount),0);months.push({label:d.toLocaleDateString('pt-PT',{month:'long',year:'numeric'}),income,expense})}
 const max=Math.max(1,...months.flatMap(m=>[m.income,m.expense]));
 monthly.innerHTML='<table><thead><tr><th>Mês</th><th>Receitas</th><th>Despesas</th><th>Saldo</th><th>Evolução</th></tr></thead><tbody>'+months.map(m=>'<tr><td>'+escapeHtml(m.label)+'</td><td>'+euro(m.income)+'</td><td>'+euro(m.expense)+'</td><td><b>'+euro(m.income-m.expense)+'</b></td><td><div style="display:grid;gap:4px;min-width:100px"><span style="display:block;height:6px;border-radius:8px;background:#159b76;width:'+Math.round(m.income/max*100)+'%"></span><span style="display:block;height:6px;border-radius:8px;background:#e59a36;width:'+Math.round(m.expense/max*100)+'%"></span></div></td></tr>').join('')+'</tbody></table>';
 renderAutomaticReport();window.lucide?.createIcons();
}
function renderAutomaticReport(){
 if(!adminActionsAllowed())return;
 const summary=$('automaticReportSummary'),metrics=$('automaticReportMetrics'),details=$('automaticReportDetails');
 if(!summary||!metrics||!details)return;
 const start=reportPeriodStart(),inRange=value=>{if(!start)return true;if(!value)return false;const date=new Date(value);return !Number.isNaN(date.getTime())&&date>=start};
 const rangeLabel=$('reportPeriod')?.selectedOptions?.[0]?.textContent||'Últimos 6 meses';
 const clients=customerProfiles().filter(c=>inRange(c.created_at));
 const newProjects=projects.filter(p=>inRange(p.created_at));
 const finished=projects.filter(p=>p.status==='Concluído'&&inRange(p.finished_at||p.updated_at||p.created_at));
 const newProjectRequests=projectRequests.filter(r=>inRange(r.created_at));
 const newContactRequests=requests.filter(r=>inRange(r.created_at));
 const incomeRows=financeRecords.filter(r=>r.record_type==='Receita'&&r.status==='Pago'&&inRange(r.paid_at||r.created_at));
 const expenseRows=financeRecords.filter(r=>r.record_type==='Despesa'&&r.status==='Pago'&&inRange(r.paid_at||r.created_at));
 const planIncome=monthlyPlanPayments.filter(p=>inRange(p.paid_at));
 const income=incomeRows.reduce((n,r)=>n+Number(r.amount),0)+planIncome.reduce((n,p)=>n+Number(p.amount),0);
 const expense=expenseRows.reduce((n,r)=>n+Number(r.amount),0),balance=income-expense;
 const pending=projectRequests.filter(r=>r.decision_status==='Pendente').length+requests.filter(r=>(r.decision_status||'Pendente')==='Pendente').length;
 const rows=[['Clientes existentes',customerProfiles().length],['Novos clientes no período',clients.length],['Projetos criados no período',newProjects.length],['Projetos concluídos no período',finished.length],['Pedidos de projeto recebidos',newProjectRequests.length],['Pedidos de contacto recebidos',newContactRequests.length],['Receitas pagas',euro(income)],['Despesas pagas',euro(expense)],['Saldo',euro(balance)],['Pedidos pendentes (total atual)',pending]];
 const generated=new Date();
 summary.textContent='No período «'+rangeLabel+'», foram registados '+clients.length+' novos clientes, '+newProjects.length+' novos projetos e '+finished.length+' projetos concluídos. As receitas recebidas totalizaram '+euro(income)+', as despesas pagas '+euro(expense)+' e o saldo foi '+euro(balance)+'. Existem atualmente '+pending+' pedidos pendentes. Relatório atualizado automaticamente com os dados disponíveis.';
 $('reportGeneratedAt').textContent='Atualizado em '+generated.toLocaleString('pt-PT');
 metrics.innerHTML=[['Novos clientes',clients.length,'users'],['Novos projetos',newProjects.length,'folder-plus'],['Concluídos',finished.length,'check-circle'],['Pedidos recebidos',newProjectRequests.length+newContactRequests.length,'inbox'],['Receitas recebidas',euro(income),'trending-up'],['Despesas pagas',euro(expense),'receipt'],['Saldo do período',euro(balance),'wallet'],['Pedidos pendentes',pending,'clock']].map(x=>'<article class="stat"><div class="stat-top"><span>'+x[0]+'</span><span class="stat-icon"><i data-lucide="'+x[2]+'"></i></span></div><strong style="font-size:20px">'+x[1]+'</strong></article>').join('');
 details.innerHTML='<table><thead><tr><th>Indicador</th><th>Resultado</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+escapeHtml(r[0])+'</td><td><b>'+escapeHtml(r[1])+'</b></td></tr>').join('')+'</tbody></table>';
 window.lucide?.createIcons();
 const csv='\uFEFF'+[['Indicador','Resultado'],...rows].map(row=>row.map(cell=>'"'+String(cell??'').replace(/"/g,'""')+'"').join(';')).join('\r\n');
 const csvButton=$('reportCsvBtn');if(csvButton)csvButton.onclick=()=>{const blob=new Blob([csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='vibe-digital-relatorio-'+generated.toISOString().slice(0,10)+'.csv';document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url)};
 const printButton=$('reportPrintBtn');if(printButton)printButton.onclick=()=>{const win=window.open('','_blank');if(!win){alert('Permite a abertura da janela de impressão para exportar o relatório em PDF.');return}win.document.write('<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><title>Relatório Vibe Digital</title><style>body{font:14px Arial,sans-serif;color:#172b45;padding:32px}h1{color:#092448}small{color:#718198}table{width:100%;border-collapse:collapse;margin-top:24px}th,td{text-align:left;padding:11px;border-bottom:1px solid #ddd}th{background:#f2f6fb}.summary{line-height:1.7;background:#f4f8fd;padding:15px;border-radius:8px}</style></head><body><h1>Vibe Digital — Relatório</h1><small>'+escapeHtml(rangeLabel)+' · Gerado em '+escapeHtml(generated.toLocaleString('pt-PT'))+'</small><p class="summary">'+escapeHtml(summary.textContent)+'</p><table><thead><tr><th>Indicador</th><th>Resultado</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+escapeHtml(r[0])+'</td><td>'+escapeHtml(r[1])+'</td></tr>').join('')+'</tbody></table><script>window.onload=()=>window.print()<\/script></body></html>');win.document.close()};
}
$('reportPeriod')?.addEventListener('change',renderAutomaticReport);
$('financeRecordForm')?.addEventListener('submit',async e=>{
 e.preventDefault();if(!adminActionsAllowed())return;
 const button=$('financeSaveBtn');button.disabled=true;button.textContent='A guardar…';
 try{
  const status=$('financeRecordState').value;
  const row={title:$('financeTitle').value.trim(),record_type:$('financeType').value,amount:Number($('financeAmount').value),status,client_id:$('financeClient').value||null,project_id:$('financeProject').value||null,due_date:$('financeDueDate').value||null,paid_at:status==='Pago'?new Date().toISOString():null,payment_method:$('financeMethod').value,reference:$('financeReference').value.trim(),notes:$('financeNotes').value.trim(),created_by:user.id};
  const {error}=await supabase.from('finance_records').insert(row);if(error)throw error;
  e.currentTarget.reset();say('financeStatus','Movimento financeiro guardado.');await loadData();
 }catch(error){say('financeStatus','Não foi possível guardar: '+error.message)}
 finally{button.disabled=false;button.textContent='Registar movimento'}
});
document.addEventListener('click',async e=>{
 const paid=e.target.closest('[data-finance-paid]');const del=e.target.closest('[data-finance-delete]');
 if(paid){const id=paid.dataset.financePaid;const {error}=await supabase.from('finance_records').update({status:'Pago',paid_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',id);if(error){alert('Não foi possível atualizar: '+error.message);return}await loadData()}
 if(del){const id=del.dataset.financeDelete;if(!confirm('Apagar este movimento financeiro?'))return;const {error}=await supabase.from('finance_records').delete().eq('id',id);if(error){alert('Não foi possível apagar: '+error.message);return}await loadData()}
});

async function refreshPushButton(){
 const button=$('pushNotificationToggle'),status=$('pushSettingsStatus');
 if(!button||isAdmin)return;
 if(!('serviceWorker' in navigator)||!('PushManager' in window)||typeof Notification==='undefined'){
  button.disabled=true;button.textContent='Não suportado neste navegador';
  if(status)status.textContent='Este navegador ou dispositivo não suporta notificações push.';
  return;
 }
 if(!window.VIBE_VAPID_PUBLIC_KEY){
  button.disabled=true;button.textContent='Configuração pendente';
  if(status)status.textContent='As notificações ainda não estão configuradas no servidor.';
  return;
 }
 try{
  const {data:capabilities,error:capabilityError}=await supabase.functions.invoke('send-project-notification',{body:{action:'status'}});
  if(capabilityError||!capabilities?.pushConfigured){
   button.disabled=true;button.textContent='Configuração pendente';
   if(status)status.textContent='Os alertas push ainda não estão ativados no servidor. A administração tem de configurar as chaves VAPID nos Edge Function Secrets do Supabase.';
   return;
  }
  const registration=await navigator.serviceWorker.ready;
  const subscription=await registration.pushManager.getSubscription();
  button.disabled=false;
  button.textContent=subscription?'Desativar alertas':'Ativar alertas no telemóvel';
  if(status)status.textContent=Notification.permission==='denied'
   ?'As notificações estão bloqueadas nas definições do navegador.'
   :subscription?'Os alertas estão ativos neste dispositivo.':'Recebe um aviso quando a Vibe Digital disponibilizar novos materiais.';
 }catch(error){
  button.disabled=true;button.textContent='Indisponível';
  if(status)status.textContent='Não foi possível verificar este dispositivo.';
  console.warn('Push subscription status failed:',error);
 }
}
async function togglePushNotifications(){
 const button=$('pushNotificationToggle'),status=$('pushSettingsStatus');
 if(!button||!user||!isClientUI())return;
 button.disabled=true;button.textContent='A atualizar…';
 try{
  const permission=await Notification.requestPermission();
  if(permission!=='granted'){
   if(status)status.textContent='Não foi dada autorização para mostrar notificações.';
   return;
  }
  const registration=await navigator.serviceWorker.ready;
  const current=await registration.pushManager.getSubscription();
  if(current){
   const endpoint=current.endpoint;
   await current.unsubscribe();
   const {error}=await supabase.from('push_subscriptions').delete().eq('user_id',user.id).eq('endpoint',endpoint);
   if(error)throw error;
   if(status)status.textContent='Alertas desativados neste dispositivo.';
  }else{
   const subscription=await registration.pushManager.subscribe({
    userVisibleOnly:true,
    applicationServerKey:decodeVapidKey(window.VIBE_VAPID_PUBLIC_KEY)
   });
   const {error}=await supabase.from('push_subscriptions').upsert({
    user_id:user.id,
    endpoint:subscription.endpoint,
    subscription:subscription.toJSON(),
    updated_at:new Date().toISOString()
   },{onConflict:'endpoint'});
   if(error){await subscription.unsubscribe();throw error;}
   if(status)status.textContent='Alertas ativados neste dispositivo.';
  }
 }catch(error){
  if(status)status.textContent='Não foi possível configurar os alertas: '+(error.message||'erro desconhecido');
  console.warn('Could not update push subscription:',error);
 }finally{
  await refreshPushButton();
 }
}
if($('pushNotificationToggle'))$('pushNotificationToggle').addEventListener('click',togglePushNotifications);

async function sendProjectNotification(project,filePath){
 if(!supabase||!project||!filePath)return;
 try{
  const {data,error}=await supabase.functions.invoke('send-project-notification',{
   body:{client_id:project.client_id,project_id:project.id,file_path:filePath}
  });
  if(error)console.warn('A entrega ficou disponível, mas não foi possível enviar os alertas externos:',error);
  else console.info('Resultado dos alertas da entrega:',data?.delivery||data);
 }catch(error){console.warn('A entrega ficou disponível, mas os alertas externos falharam:',error);}
}

// Caixa de notificações do cliente: cada ficheiro entregue fica visível aqui.
function renderClientNotifications(){
 const box=$('clientNotificationsList'),badge=$('clientNotificationCount'),bell=$('clientNotificationsBtn');
 if(!box||!badge||!bell)return;
 const unread=projectNotifications.filter(n=>!n.is_read).length;
 badge.textContent=unread>99?'99+':String(unread);
 badge.classList.toggle('hidden',unread===0);
 bell.setAttribute('aria-label',unread?('Tens '+unread+' notificações por ler'):'Notificações');
 if(!isAdmin&&projectNotifications.length){
  box.className='';
  box.innerHTML=projectNotifications.map(n=>{
   const isProjectDelivery=String(n.file_path||'').startsWith('__delivery__/');
   const title=isProjectDelivery?(n.file_name==='Plano mensal a decorrer'?'Plano mensal a decorrer':'Projeto concluído'):'Nova entrega: '+escapeHtml(n.project_title);
   return '<article class="notification-item '+(!n.is_read?'unread':'')+'"><div class="notification-copy"><b>'+title+'</b><small>'+escapeHtml(n.project_title)+' · '+new Date(n.created_at).toLocaleString('pt-PT')+'</small><small>'+escapeHtml(n.message||'Foi disponibilizado um novo ficheiro no teu projeto.')+'</small></div><div class="notification-actions">'+(isProjectDelivery?'':'<button class="action" type="button" data-open-delivery="'+n.id+'">Abrir ficheiro</button>')+'<button class="action" type="button" data-open-delivery-project="'+n.id+'">Ver projeto</button></div></article>';
  }).join('');
  box.querySelectorAll('[data-open-delivery]').forEach(button=>button.onclick=()=>openDeliveredNotification(button.dataset.openDelivery,false));
  box.querySelectorAll('[data-open-delivery-project]').forEach(button=>button.onclick=()=>openDeliveredNotification(button.dataset.openDelivery,true));
 }else{
  box.className='empty';
  box.textContent='Ainda não recebeste novas entregas. Quando a Vibe Digital disponibilizar ficheiros, aparecem aqui.';
 }
}
async function openDeliveredNotification(notificationId,openProject){
 const notification=projectNotifications.find(n=>n.id===notificationId);
 if(!notification)return;
 const {error:readError}=await supabase.rpc('mark_project_notification_read',{p_notification_id:notificationId});
 if(readError)console.warn('Não foi possível marcar a notificação como lida:',readError);
 projectNotifications=projectNotifications.map(n=>n.id===notificationId?{...n,is_read:true}:n);
 renderClientNotifications();
 if(openProject||String(notification.file_path||'').startsWith('__delivery__/')){
  openProjectMaterials(notification.project_id);
  return;
 }
 const {data,error}=await supabase.storage.from(BUCKET).createSignedUrl(notification.file_path,60);
 if(error){alert('Não foi possível abrir o ficheiro: '+error.message);return}
 window.open(data.signedUrl,'_blank','noopener');
}
if($('clientNotificationsBtn'))$('clientNotificationsBtn').onclick=()=>openView('notifications');
function renderArchivedProjects(){
 const box=$('archivedProjects');if(!box||!isAdmin)return;
 const archived=projects.filter(p=>p.archived_at||p.status==='Concluído').sort((a,b)=>{
  const da=new Date(a.archived_at||a.finished_at||a.created_at),db=new Date(b.archived_at||b.finished_at||b.created_at);
  return db-da;
 });
 if(!archived.length){box.className='empty';box.textContent='Ainda não existem trabalhos arquivados ou terminados.';return}
 box.className='';
 box.innerHTML='<div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Projeto</th><th>Tipo</th><th>Estado</th><th>Data</th><th></th></tr></thead><tbody>'+
 archived.map(p=>{
  const client=profiles.find(x=>x.id===p.client_id),parent=projects.find(x=>x.id===p.parent_project_id);
  const label=p.archived_at?(p.status==='Concluído'?'Terminado e arquivado':'Arquivado'):'Terminado';
  const date=p.archived_at||p.finished_at||p.created_at;
  return '<tr><td><b>'+escapeHtml(client?.full_name||'Cliente')+'</b><small style="display:block;color:#91a0b0">'+escapeHtml(client?.email||'')+'</small></td><td><b>'+escapeHtml(p.title)+'</b></td><td>'+(parent?'Subprojeto de '+escapeHtml(parent.title):'Projeto principal')+'</td><td>'+statusTag(label)+'</td><td>'+new Date(date).toLocaleDateString('pt-PT')+'</td><td><div class="project-actions"><button class="action" type="button" data-project-materials="'+p.id+'">Ver materiais</button><button class="action" type="button" data-project-timeline="'+p.id+'">Cronologia</button><button class="action" type="button" data-project-restore="'+p.id+'">Repor nos ativos</button></div></td></tr>';
 }).join('')+
 '</tbody></table></div>';
 box.querySelectorAll('[data-project-materials]').forEach(b=>b.onclick=()=>openProjectMaterials(b.dataset.projectMaterials));
 box.querySelectorAll('[data-project-restore]').forEach(b=>b.onclick=()=>restoreProjectToActive(b.dataset.projectRestore));
}
async function finishProject(id){
 const project=projects.find(p=>p.id===id);if(!isAdmin||!project)return;
 if(!confirm('Queres marcar «'+project.title+'» como terminado? O trabalho ficará na secção Arquivados / Terminados.'))return;
 const {error}=await supabase.from('projects').update({status:'Concluído',finished_at:new Date().toISOString(),finished_by:user.id,previous_status:project.status}).eq('id',id);
 if(error){alert('Não foi possível terminar o trabalho: '+error.message);return}
 await loadData();
}
async function deliverProject(id){
 const project=projects.find(p=>p.id===id);if(!isAdmin||!project)return;
 const folder=project.client_id+'/'+project.id;
 const {data:storedFiles,error:listError}=await supabase.storage.from(BUCKET).list(folder,{limit:100,sortBy:{column:'created_at',order:'desc'}});
 if(listError){alert('Não foi possível verificar os materiais do projeto: '+listError.message);return}
 const attached=(storedFiles||[]).filter(f=>f.name&&f.id);
 if(!attached.length){
  alert('Antes de marcar como entregue, abre «Ver materiais» e envia os ficheiros finais para este projeto.');
  return;
 }
 const monthly=Boolean(project.is_monthly);
 const nextStatus=monthly?'A decorrer':'Concluído';
 const confirmText=monthly
  ? 'Queres confirmar a entrega de «'+project.title+'»? O cliente será avisado e o plano ficará com o estado «A decorrer».'
  : 'Queres confirmar a entrega de «'+project.title+'»? O cliente será avisado e o projeto passará a «Concluído».';
 if(!confirm(confirmText))return;
 const now=new Date().toISOString();
 const update=monthly
  ? {status:'A decorrer',finished_at:null,finished_by:null,previous_status:null}
  : {status:'Concluído',finished_at:now,finished_by:user.id,previous_status:project.status};
 const {error:updateError}=await supabase.from('projects').update(update).eq('id',id).eq('client_id',project.client_id);
 if(updateError){alert('Não foi possível atualizar o estado do projeto: '+updateError.message);return}
 const uniquePart=Date.now()+'-'+Math.random().toString(36).slice(2,8);
 const notification={
  client_id:project.client_id,project_id:project.id,
  file_path:'__delivery__/'+project.id+'/'+uniquePart,
  file_name:monthly?'Plano mensal a decorrer':'Projeto entregue',
  project_title:project.title,
  message:monthly
   ? 'A tua entrega foi disponibilizada. O plano mensal está agora a decorrer e os materiais estão em Projetos ➜ Ver materiais.'
   : 'O teu projeto foi entregue e está concluído. Os materiais estão disponíveis em Projetos ➜ Ver materiais.',
  is_read:false
 };
 const {error:notificationError}=await supabase.from('project_notifications').insert(notification);
 if(!notificationError)await sendProjectNotification(project,folder+'/'+attached[0].name);
 await loadData();
 if(notificationError){
  alert('O estado do projeto foi atualizado para «'+nextStatus+'», mas não foi possível criar a notificação: '+notificationError.message);
  return;
 }
 alert(monthly?'Entrega confirmada. O cliente foi avisado e o plano está «A decorrer».':'Entrega confirmada. O cliente foi avisado e o projeto está «Concluído».');
}
async function archiveProject(id){
 const project=projects.find(p=>p.id===id);if(!isAdmin||!project)return;
 if(!confirm('Queres arquivar «'+project.title+'»? Poderás voltar a colocá-lo nos projetos ativos.'))return;
 const {error}=await supabase.from('projects').update({archived_at:new Date().toISOString(),archived_by:user.id}).eq('id',id);
 if(error){alert('Não foi possível arquivar o trabalho: '+error.message);return}
 await loadData();
}
async function restoreProjectToActive(id){
 const project=projects.find(p=>p.id===id);if(!isAdmin||!project)return;
 if(!confirm('Queres repor «'+project.title+'» nos projetos ativos?'))return;
 const update={archived_at:null,archived_by:null};
 if(project.status==='Concluído'){
  update.status=project.previous_status||'Em curso';
  update.finished_at=null;update.finished_by=null;update.previous_status=null;
 }
 const {error}=await supabase.from('projects').update(update).eq('id',id);
 if(error){alert('Não foi possível repor o trabalho: '+error.message);return}
 await loadData();
}
const renderDataBeforeNotifications=renderData;
renderData=function(){
 renderDataBeforeNotifications();
 renderArchivedProjects();
 renderClientNotifications();
 renderClientPlans();
 renderChat();
 document.querySelectorAll('[data-project-deliver]').forEach(b=>b.onclick=()=>deliverProject(b.dataset.projectDeliver));
 document.querySelectorAll('[data-project-archive]').forEach(b=>b.onclick=()=>archiveProject(b.dataset.projectArchive));
};


const VIBE_PLANS=[
 {code:'essencial',name:'Essencial',tag:'',description:'Para começar a construir uma presença consistente.',price:'Preço negociável',features:['Planeamento mensal','Criação de publicações','Gestão de uma plataforma','Resumo de atividade']},
 {code:'crescimento',name:'Crescimento',tag:'Mais completo',description:'Para marcas que querem comunicar com regularidade.',price:'Preço negociável',features:['Estratégia de conteúdo','Posts, stories e reels','Gestão até duas plataformas','Calendário de publicações','Análise de desempenho']},
 {code:'medida',name:'À tua medida',tag:'Personalizado',description:'Uma solução desenhada para os objetivos do teu negócio.',price:'Preço negociável',features:['Estratégia personalizada','Conteúdo à tua medida','Plataformas a combinar','Acompanhamento dedicado']}
];
function renderClientPlans(){
 const box=$('clientPlansGrid'),history=$('clientPlanRequests');if(!box||isAdmin)return;
 box.innerHTML=VIBE_PLANS.map(p=>'<article class="client-plan-card '+(p.code==='crescimento'?'featured':'')+'">'+(p.tag?'<span class="tag blue">'+escapeHtml(p.tag)+'</span>':'')+'<h3>'+escapeHtml(p.name)+'</h3><p>'+escapeHtml(p.description)+'</p><strong>'+escapeHtml(p.price)+'</strong><ul>'+p.features.map(f=>'<li>'+escapeHtml(f)+'</li>').join('')+'</ul><button class="primary small" type="button" data-plan-request="'+p.code+'">'+(p.code==='medida'?'Falar connosco ➜':'Pedir proposta ➜')+'</button></article>').join('');
 box.querySelectorAll('[data-plan-request]').forEach(b=>b.onclick=()=>requestClientPlan(b.dataset.planRequest,b));
 if(history){
  const mine=clientPlanRequests.filter(r=>r.client_id===user.id);
  history.className=mine.length?'':'empty';
  history.innerHTML=mine.length?mine.map(r=>'<div class="item"><div><b>'+escapeHtml(r.plan_name)+'</b><small>'+new Date(r.created_at).toLocaleString('pt-PT')+'</small></div>'+statusTag(r.status)+'</div>').join(''):'Ainda não pediste nenhuma proposta.';
 }
}
async function requestClientPlan(code,button){
 const plan=VIBE_PLANS.find(p=>p.code===code);if(!plan||!user||!isClientUI())return;
 if(button?.disabled)return;
 if(button){button.disabled=true;button.textContent='A enviar…';}
 try{
  const {data:request,error:requestError}=await supabase.from('client_plan_requests').insert({client_id:activeClientId(),plan_code:plan.code,plan_name:plan.name,status:'Pendente'}).select('*').single();
  if(requestError)throw requestError;
  const body=plan.code==='medida'
   ?'Olá! Tenho interesse num plano personalizado («À tua medida»). Gostaria de conversar sobre os meus objetivos e receber uma proposta adaptada ao meu projeto.'
   :'Olá! Gostaria de pedir uma proposta para o plano «'+plan.name+'».\n\n'+plan.description+'\nInclui: '+plan.features.join('; ')+'.\n\nPodem enviar-me mais informações e uma proposta?';
  const {error:messageError}=await supabase.from('chat_messages').insert({client_id:activeClientId(),sender_id:user.id,sender_role:'client',body,plan_request_id:request.id});
  if(messageError)throw new Error('O pedido foi registado, mas não foi possível abrir a conversa: '+messageError.message);
  await loadData();openView('chat');say('chatStatus','Pedido enviado. A Vibe Digital já recebeu a tua mensagem.');
 }catch(error){alert(error.message||'Não foi possível pedir a proposta.');}
 finally{if(button){button.disabled=false;button.textContent=plan.code==='medida'?'Falar connosco ➜':'Pedir proposta ➜';}}
}
function renderChat(){
 const list=$('chatClientList'),thread=$('chatThread'),title=$('chatThreadTitle'),form=$('chatSendForm');
 if(!thread||!form)return;
 if(isAdmin){
  if(list){
   const clients=customerProfiles();
   list.innerHTML=clients.length?clients.map(c=>{
    const msgs=chatMessages.filter(m=>m.client_id===c.id),last=msgs[msgs.length-1];
    const pending=clientPlanRequests.filter(r=>r.client_id===c.id&&r.status==='Pendente').length;
    const fav=chatFavorites.some(f=>f.client_id===c.id&&f.user_id===user.id);return '<button class="chat-client '+(activeChatClientId===c.id?'active':'')+'" type="button" data-chat-client="'+c.id+'"><span class="chat-client-top"><b>'+escapeHtml(c.full_name||c.email)+'</b><span class="chat-fav-indicator">'+(fav?'⭐':'')+'</span></span><small>'+escapeHtml(c.email)+'</small><span>'+escapeHtml(last?.body||'Sem mensagens ainda')+'</span>'+(pending?'<em>'+pending+' pedido(s) de plano</em>':'')+'</button>';
   }).join(''):'<div class="empty">Ainda não existem clientes.</div>';
   window.lucide?.createIcons();list.querySelectorAll('[data-chat-client]').forEach(b=>b.onclick=()=>{activeChatClientId=b.dataset.chatClient;renderChat()});
  }
  const client=profiles.find(p=>p.id===activeChatClientId);
  if(!client){title.textContent='Seleciona um cliente';thread.className='empty';thread.textContent='Cada cliente tem uma conversa privada. Escolhe um cliente na lista.';form.classList.add('hidden');return}
  title.innerHTML='Conversa com '+escapeHtml(client.full_name||client.email)+' <button type="button" class="chat-star '+(chatFavorites.some(f=>f.client_id===client.id&&f.user_id===user.id)?'is-favorite':'')+'" id="chatFavoriteToggle" aria-label="Favoritar conversa" title="Favoritar conversa"><i data-lucide="star"></i></button>'; 
  form.classList.remove('hidden');window.lucide?.createIcons();
  const messages=chatMessages.filter(m=>m.client_id===client.id);
  thread.className='chat-thread';
  thread.innerHTML=messages.length?messages.map(m=>'<div class="chat-message '+(m.sender_role==='admin'?'mine':'theirs')+'" data-message-id="'+m.id+'" data-sender-id="'+m.sender_id+'"><div>'+escapeHtml(m.body).replace(/\n/g,'<br>')+'</div><small>'+(m.sender_role==='admin'?'Vibe Digital':escapeHtml(client.full_name||'Cliente'))+' · '+new Date(m.created_at).toLocaleString('pt-PT')+'</small></div>').join(''):'<div class="empty">Ainda não existem mensagens. Podes iniciar a conversa aqui.</div>';
 }else{
  if(list)list.classList.add('hidden');
  title.innerHTML='Conversa com a Vibe Digital <button type="button" class="chat-star '+(chatFavorites.some(f=>f.client_id===user.id&&f.user_id===user.id)?'is-favorite':'')+'" id="chatFavoriteToggle" aria-label="Favoritar conversa" title="Favoritar conversa"><i data-lucide="star"></i></button>'; 
  form.classList.remove('hidden');
  const messages=chatMessages.filter(m=>m.client_id===user.id);
  thread.className='chat-thread';
  thread.innerHTML=messages.length?messages.map(m=>'<div class="chat-message '+(m.sender_role==='client'?'mine':'theirs')+'" data-message-id="'+m.id+'" data-sender-id="'+m.sender_id+'"><div>'+escapeHtml(m.body).replace(/\n/g,'<br>')+'</div><small>'+(m.sender_role==='client'?'Tu':'Administração')+' · '+new Date(m.created_at).toLocaleString('pt-PT')+'</small></div>').join(''):'<div class="empty">Ainda não existem mensagens. Escolhe um plano ou envia uma mensagem para começar.</div>';
 }
 thread.scrollTop=thread.scrollHeight;
}

async function toggleChatFavorite(){
 const clientId=isAdmin?activeChatClientId:user?.id;if(!clientId)return;
 const existing=chatFavorites.find(f=>f.client_id===clientId&&f.user_id===user.id);
 try{
  if(existing){const {error}=await supabase.from('chat_favorites').delete().eq('client_id',clientId).eq('user_id',user.id);if(error)throw error;}
  else{const {error}=await supabase.from('chat_favorites').insert({client_id:clientId,user_id:user.id});if(error)throw error;}
  await loadData();
 }catch(error){say('chatStatus','Não foi possível atualizar os favoritos: '+error.message);}
}
document.addEventListener('click',e=>{if(e.target.closest('#chatFavoriteToggle')){e.preventDefault();toggleChatFavorite();}});
function closeChatMessageMenu(){document.querySelector('.chat-message-menu')?.remove();}
function canDeleteChatMessage(message){
 if(!message||!user)return false;
 // Na pré-visualização, o administrador é apresentado como cliente: só pode apagar mensagens que escreveu.
 if(isClientUI())return message.sender_id===user.id;
 return adminActionsAllowed();
}
async function deleteChatMessage(id){
 const message=chatMessages.find(m=>m.id===id);if(!message)return;
 if(!canDeleteChatMessage(message)){say('chatStatus','Só podes eliminar as tuas próprias mensagens.');closeChatMessageMenu();return;}
 if(!confirm('Queres eliminar esta mensagem?'))return;
 try{const {error}=await supabase.from('chat_messages').delete().eq('id',id);if(error)throw error;closeChatMessageMenu();await loadData();}
 catch(error){say('chatStatus','Não foi possível eliminar a mensagem: '+error.message);}
}
function showChatMessageMenu(id,x,y){
 const message=chatMessages.find(m=>m.id===id);if(!canDeleteChatMessage(message))return;
 closeChatMessageMenu();const menu=document.createElement('div');menu.className='chat-message-menu';menu.innerHTML='<button type="button">Eliminar mensagem</button>';
 document.body.appendChild(menu);menu.style.left=Math.max(8,Math.min(x,innerWidth-190))+'px';menu.style.top=Math.max(8,Math.min(y,innerHeight-65))+'px';menu.querySelector('button').onclick=()=>deleteChatMessage(id);
}
document.addEventListener('contextmenu',e=>{const b=e.target.closest('.chat-message[data-message-id]');if(!b)return;e.preventDefault();showChatMessageMenu(b.dataset.messageId,e.clientX,e.clientY);});
document.addEventListener('pointerdown',e=>{const b=e.target.closest('.chat-message[data-message-id]');if(!b||e.pointerType!=='touch')return;chatHoldTimer=setTimeout(()=>{const r=b.getBoundingClientRect();showChatMessageMenu(b.dataset.messageId,Math.min(r.left,innerWidth-195),Math.min(r.bottom,innerHeight-70));},550);});
['pointerup','pointercancel','pointermove','scroll'].forEach(n=>document.addEventListener(n,()=>{if(chatHoldTimer){clearTimeout(chatHoldTimer);chatHoldTimer=null;}},{passive:true}));
document.addEventListener('click',e=>{if(!e.target.closest('.chat-message-menu'))closeChatMessageMenu();});

$('chatSendForm')?.addEventListener('submit',async e=>{
 e.preventDefault();const input=$('chatMessageInput'),button=$('chatSendButton'),body=input.value.trim(),clientId=isClientUI()?activeClientId():activeChatClientId;
 if(!body||!clientId||button.disabled)return;
 button.disabled=true;
 try{
  const {error}=await supabase.from('chat_messages').insert({client_id:clientId,sender_id:user.id,sender_role:isClientUI()?'client':'admin',body});
  if(error)throw error;
  input.value='';await loadData();
 }catch(error){say('chatStatus','Não foi possível enviar: '+error.message);}
 finally{button.disabled=false;input.focus();}
});


/* Vibe Digital: pré-visualização segura, cronologia e gestão de planos mensais. */
let clientPreviewId=null;
let projectTimelineEvents=[];
let financeRecords=[];
let monthlyPlanSubscriptions=[];
let monthlyPlanResponses=[];
let monthlyPlanPayments=[];
let notificationDeliveryLogs=[];
let activeTimelineProjectId=null;
let activeMonthlyPlanId=null;
function isClientPreview(){return Boolean(isAdmin&&clientPreviewId)}
function isClientUI(){return !isAdmin||isClientPreview()}
function activeClientId(){return isClientPreview()?clientPreviewId:user?.id}
function activeClientProfile(){return isClientPreview()?(profiles.find(p=>String(p.id)===String(user?.id))||{id:user?.id,email:user?.email,full_name:user?.user_metadata?.full_name||user?.email?.split('@')[0]}):null}
function adminActionsAllowed(){return isAdmin&&!isClientPreview()}
function applyPortalMode(){
 const clientMode=isClientUI();
 document.querySelectorAll('.admin-only').forEach(el=>el.classList.toggle('hidden',!adminActionsAllowed()));
 document.querySelectorAll('.client-only').forEach(el=>el.classList.toggle('hidden',!clientMode));
 $('previewModeBanner')?.classList.toggle('hidden',!isClientPreview());
 $('previewExitBtn')?.classList.toggle('hidden',!isClientPreview());
 $('previewClientBtn')?.classList.toggle('hidden',!adminActionsAllowed());
 if(isClientPreview()){
  const profile=activeClientProfile();
  if(!profile){clientPreviewId=null;return applyPortalMode()}
  $('userName').textContent=profile.full_name||profile.email||'Cliente';
  $('userRole').textContent='';
  setAvatar(user);
  $('settingsEmail').textContent=profile.email||'—';
  $('settingsRole').innerHTML='<i data-lucide="eye"></i> Pré-visualização (sessão admin)';window.lucide?.createIcons();
  $('welcomeLabel').textContent='PRÉ-VISUALIZAÇÃO DA ÁREA DE CLIENTE';
  $('welcomeTitle').textContent='Olá, '+(profile.full_name||'cliente')+'.';
  $('welcomeText').textContent='Estás na interface de cliente da tua própria conta. Podes testar as funcionalidades; a sessão continua a ser de administração.';
  $('previewModeText').textContent='Modo de teste interativo: as alterações ficam guardadas apenas na tua própria conta e podem aparecer na administração. Nunca são aplicadas às contas dos clientes.';
 }else if(isAdmin){
  $('userName').textContent=user.user_metadata?.full_name||user.email.split('@')[0];
  $('userRole').textContent='Administrador';
  setAvatar(user);
  $('settingsEmail').textContent=user.email;
  $('settingsRole').textContent='Administrador';
  $('welcomeLabel').textContent='PAINEL DE ADMINISTRAÇÃO';
  $('welcomeTitle').textContent='Olá, Jorge.';
  $('welcomeText').textContent='Aqui está a visão geral da Vibe Digital.';
 }else{
  $('userName').textContent=user.user_metadata?.full_name||user.email.split('@')[0];
  $('userRole').textContent='Área de cliente';
  setAvatar(user);
  $('settingsEmail').textContent=user.email;
  $('settingsRole').textContent='Cliente';
  $('welcomeLabel').textContent='ÁREA DE CLIENTE';
  $('welcomeTitle').textContent='Olá, '+(user.user_metadata?.full_name||'vamos a isso')+'.';
  $('welcomeText').textContent='Aqui tens tudo o que precisas para acompanhar o teu projeto.';
 }
 if(isClientPreview()){
  ['newProjectRequestBtn','newSubprojectRequestBtn','pushNotificationToggle','uploadFileBtn','projectMaterialsUploadBtn','chatSendButton'].forEach(id=>{if($(id))$(id).disabled=false});
  $('fileInput')?.classList.remove('hidden');
  $('uploadFileBtn')?.classList.remove('hidden');
 }
}
function showApp(){
 if(redirectAfterLogin())return;
 $('authView').classList.add('hidden');$('appView').classList.remove('hidden');
 $('today').textContent=new Intl.DateTimeFormat('pt-PT',{dateStyle:'full'}).format(new Date());
 applyPortalMode();renderNav();
 if(isAdmin&&user?.id){try{const cached=JSON.parse(sessionStorage.getItem('vibeFileClients:'+user.id)||'[]');if(Array.isArray(cached)&&cached.length){profiles=cached;renderFileClientPicker()}}catch{}}
 const requestedPanel=new URLSearchParams(window.location.search).get('view');
 if(requestedPanel&&['notifications','plans','chat'].includes(requestedPanel)&&(!isAdmin||requestedPanel==='chat'))openView(requestedPanel);
 const globalSearch=$('globalClientSearch');
 if(globalSearch&&!globalSearch.dataset.bound){globalSearch.dataset.bound='1';globalSearch.addEventListener('input',renderGlobalSearchResults);document.addEventListener('click',event=>{const box=$('globalSearchResults');if(box&&!event.target.closest('.global-client-search'))box.hidden=true})}
 loadData();startLiveUpdates();
}
function renderNav(){
 const nav=navItems();
 const button=(item,className='side-link')=>'<button type="button" class="'+className+'" data-view="'+item[0]+'"><span class="nav-icon" aria-hidden="true">'+navIcon(item[1])+'</span><span class="nav-label">'+item[2]+'</span></button>';
 $('sideNav').innerHTML=nav.map((item,i)=>button(item,'side-link'+(i===0?' active':''))).join('');
 const primaryIds=isClientUI()?['overview','projects','chat','notifications']:['overview','projects','clients','chat'];
 const primary=primaryIds.map(id=>nav.find(item=>item[0]===id)).filter(Boolean);
 const extra=nav.filter(item=>!primaryIds.includes(item[0]));
 $('mobileNav').innerHTML=
  '<button type="button" class="mobile-nav-backdrop hidden" id="mobileNavBackdrop" aria-label="Fechar menu"></button>'+
  '<section class="mobile-nav-drawer hidden" id="mobileNavDrawer" aria-label="Mais secções">'+
   '<div class="mobile-nav-drawer-head"><b>Explorar espaço</b><button type="button" class="mobile-nav-close" data-mobile-nav-close aria-label="Fechar menu">'+navIcon('x')+'</button></div>'+
   '<div class="mobile-nav-more-grid">'+extra.map(item=>button(item,'side-link mobile-nav-extra')).join('')+'</div>'+
  '</section>'+
  '<div class="mobile-nav-bar">'+primary.map(item=>button(item,'mobile-nav-item')).join('')+
   '<button type="button" class="mobile-nav-more-trigger" id="mobileNavMoreBtn" aria-controls="mobileNavDrawer" aria-expanded="false"><span class="nav-icon" aria-hidden="true">'+navIcon('more-horizontal')+'</span><span class="nav-label">Mais</span></button>'+
  '</div>';
 document.querySelectorAll('#sideNav [data-view]').forEach(b=>b.onclick=()=>openView(b.dataset.view));
 document.querySelectorAll('#mobileNav [data-view]').forEach(b=>b.onclick=()=>openView(b.dataset.view));
 const trigger=$('mobileNavMoreBtn'),drawer=$('mobileNavDrawer'),backdrop=$('mobileNavBackdrop');
 trigger?.addEventListener('click',()=>{
  const opening=drawer?.classList.contains('hidden');
  drawer?.classList.toggle('hidden',!opening);backdrop?.classList.toggle('hidden',!opening);
  trigger.setAttribute('aria-expanded',String(Boolean(opening)));
 });
 backdrop?.addEventListener('click',closeMobileNavDrawer);
 $('mobileNav')?.querySelector('[data-mobile-nav-close]')?.addEventListener('click',closeMobileNavDrawer);
 const activeId=document.querySelector('.section-view.active')?.id?.replace('view-','')||'overview';
 trigger?.classList.toggle('active',!primary.some(item=>item[0]===activeId));
}
function closeMobileNavDrawer(){
 $('mobileNavDrawer')?.classList.add('hidden');
 $('mobileNavBackdrop')?.classList.add('hidden');
 $('mobileNavMoreBtn')?.setAttribute('aria-expanded','false');
}
function openView(id){
 document.querySelectorAll('.section-view').forEach(v=>v.classList.remove('active'));
 const active=$('view-'+id);
 active?.classList.add('active');
 $('appView')?.classList.toggle('view-without-welcome',id!=='overview');
 document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===id));
 const primaryMobileView=[...document.querySelectorAll('#mobileNav .mobile-nav-item[data-view]')].some(b=>b.dataset.view===id);
 $('mobileNavMoreBtn')?.classList.toggle('active',!primaryMobileView);closeMobileNavDrawer();
 if(id==='deliveries'&&typeof renderDeliveryClients==='function')renderDeliveryClients();
 if(id==='notifications'&&isClientUI())refreshPushButton();
 if(id==='monthly-plans'&&adminActionsAllowed())renderMonthlyPlanAdmin();
 if(id==='admin-notifications'&&adminActionsAllowed())refreshAdminNotificationStatus();
 if(id==='universe-publications'&&adminActionsAllowed())renderPortfolioAdmin();
 const app=$('appView'),layout=app?.querySelector('.layout'),main=app?.querySelector('.main');
 const resetScroll=()=>{
  const targets=[active,main,layout,app,document.documentElement,document.body];
  targets.forEach(el=>{if(el&&typeof el.scrollTo==='function')el.scrollTo({top:0,left:0,behavior:'instant'});else if(el)el.scrollTop=0;});
  let parent=active?.parentElement;
  while(parent&&parent!==app){if(parent.scrollHeight>parent.clientHeight+2)parent.scrollTop=0;parent=parent.parentElement;}
  window.scrollTo({top:0,left:0,behavior:'instant'});
 };
 resetScroll();
 requestAnimationFrame(()=>{resetScroll();requestAnimationFrame(resetScroll);});
 window.setTimeout(resetScroll,120);
}
async function loadFiles(){
 files=[];
 const folders=(isClientUI()?[activeClientId()]:customerProfiles().map(x=>x.id)).filter(Boolean);
 for(const clientId of folders){
  const walk=async(folder,depth=0)=>{
   const {data,error}=await supabase.storage.from(BUCKET).list(folder,{limit:200,sortBy:{column:'created_at',order:'desc'}});
   if(error){console.warn('Não foi possível listar '+folder,error);return}
   for(const item of data||[]){
    if(!item.name)continue;
    const path=folder+'/'+item.name;
    if(item.id){files.push({name:item.name,path,created_at:item.created_at,updated_at:item.updated_at,metadata:item.metadata||{},client_id:clientId,size:Number(item.metadata?.size||0),mimetype:item.metadata?.mimetype||''})}
    else if(depth<2)await walk(path,depth+1);
   }
  };
  await walk(clientId);
 }
}
loadData=async function(){
 if(!supabase)return;
 if(dataRefreshInProgress){dataRefreshQueued=true;return}
 dataRefreshInProgress=true;
 try{
  const clientProfilesPromise=isAdmin?supabase.from('profiles').select('id,full_name,email,created_at').order('created_at',{ascending:false}):Promise.resolve({data:[],error:null});
  if(isAdmin)clientProfilesPromise.then(result=>{
   if(result.error){fileClientLoadError=result.error.message||'erro desconhecido';renderFileClientPicker();return}
   profiles=result.data||[];fileClientLoadError='';
   if(user?.id){try{sessionStorage.setItem('vibeFileClients:'+user.id,JSON.stringify(profiles))}catch{}}
   renderFileClientPicker();
   loadFiles().catch(error=>{fileCenterError=error?.message||'Não foi possível carregar as pastas e os ficheiros.';renderFileCenter()});
  }).catch(error=>{fileClientLoadError=error?.message||'erro desconhecido';renderFileClientPicker()});
  if(adminActionsAllowed())refreshOverdueMonthlyPlans().catch(error=>console.warn('Atualização de planos:',error));
  const clientMode=isClientUI(),target=activeClientId();
  const [p,q,req,pr,act,pn,planReq,chats,favorites,timeline,subscriptions,responses,payments,logs,portfolioResult,financeResult]=await Promise.all([
   supabase.from('projects').select('*').order('created_at',{ascending:false}),
   supabase.from('content_posts').select('*').order('created_at',{ascending:false}),
   isAdmin?supabase.from('contact_requests').select('*').order('created_at',{ascending:false}):Promise.resolve({data:[]}),
   supabase.from('project_requests').select('*').order('created_at',{ascending:false}),
   supabase.from('activity_logs').select('*').order('created_at',{ascending:false}).limit(100),
   clientMode?supabase.from('project_notifications').select('*').order('created_at',{ascending:false}).limit(100):Promise.resolve({data:[]}),
   supabase.from('client_plan_requests').select('*').order('created_at',{ascending:false}),
   supabase.from('chat_messages').select('*').order('created_at',{ascending:true}).limit(1000),
   supabase.from('chat_favorites').select('*'),
   supabase.from('project_timeline').select('*').order('created_at',{ascending:false}).limit(500),
   supabase.from('monthly_plan_subscriptions').select('*').order('created_at',{ascending:false}),
   supabase.from('monthly_plan_responses').select('*').order('created_at',{ascending:false}),
   supabase.from('monthly_plan_payments').select('*').order('paid_at',{ascending:false}),
   adminActionsAllowed()?supabase.from('notification_delivery_logs').select('*').order('attempted_at',{ascending:false}).limit(100):Promise.resolve({data:[]}),
   supabase.from('portfolio_projects').select('*').order('sort_order',{ascending:true}).order('created_at',{ascending:false}),
    adminActionsAllowed()?supabase.from('finance_records').select('*').order('created_at',{ascending:false}):Promise.resolve({data:[]})
  ]);
  const clientProfilesResult=await clientProfilesPromise;
  if(clientProfilesResult.error)throw new Error('Não foi possível carregar os clientes: '+clientProfilesResult.error.message);
  profiles=clientProfilesResult.data||[];
  fileClientLoadError='';
  if(isAdmin&&user?.id){try{sessionStorage.setItem('vibeFileClients:'+user.id,JSON.stringify(profiles))}catch{}}
  const results=[['projetos',p],['conteúdos',q],['pedidos de contacto',req],['pedidos de projetos',pr],['atividade',act],['notificações',pn],['pedidos de planos',planReq],['conversas',chats],['favoritos',favorites],['cronologia',timeline],['planos mensais',subscriptions],['respostas a propostas',responses],['pagamentos',payments],['registos de notificações',logs],['portefólio',portfolioResult],['finanças',financeResult]];
  for(const [label,result] of results)if(result?.error)console.warn('Erro ao carregar '+label,result.error);
  const ownRows=rows=>(rows||[]).filter(row=>!isClientPreview()||row.client_id===target);
  projects=ownRows(p.data);posts=ownRows(q.data);requests=adminActionsAllowed()?(req.data||[]):[];
  projectRequests=ownRows(pr.data);activity=ownRows(act.data);projectNotifications=ownRows(pn.data);
  clientPlanRequests=ownRows(planReq.data);chatMessages=ownRows(chats.data);
  chatFavorites=isClientPreview()?[]:(favorites.data||[]);
  projectTimelineEvents=ownRows(timeline.data);
  monthlyPlanSubscriptions=ownRows(subscriptions.data);
  monthlyPlanResponses=ownRows(responses.data);
  monthlyPlanPayments=(payments.data||[]).filter(payment=>monthlyPlanSubscriptions.some(plan=>plan.id===payment.subscription_id));
  notificationDeliveryLogs=logs.data||[];
  portfolioItems=portfolioResult.data||[];
   financeRecords=financeResult.data||[];
  renderData();
  await renderFileClientPicker();
  if(!isAdmin)await loadFiles();
  renderFileCenter();
 }catch(error){console.warn('Não foi possível atualizar o painel:',error);fileClientLoadError=error?.message||'erro desconhecido';}
 finally{if(adminActionsAllowed())renderFileClientPicker();dataRefreshInProgress=false;if(dataRefreshQueued){dataRefreshQueued=false;window.setTimeout(loadData,250)}}
};
const vibeRenderDataBase=renderData;
renderData=function(){
 const originalAdmin=isAdmin;
 if(isClientPreview())isAdmin=false;
 try{vibeRenderDataBase();renderClientPlans();renderClientNotifications();renderChat();renderMonthlyPlanAdmin();renderAdminNotifications();applyPreviewRestrictions();}
 finally{isAdmin=originalAdmin;if(originalAdmin){renderFinance();renderBusinessStatistics()}window.dispatchEvent(new Event('vibe:portal-data-updated'))}
};
function applyPreviewRestrictions(){
 if(!isClientPreview())return;
 // A pré-visualização é interativa, mas todas as operações ficam limitadas ao ID do próprio administrador.
 ['newProjectRequestBtn','newSubprojectRequestBtn','projectRequestSubmit','uploadFileBtn','projectMaterialsUploadBtn','chatSendButton'].forEach(id=>{const control=$(id);if(control&&!control.dataset.busy)control.disabled=false});
 $('chatSendForm')?.classList.remove('hidden');
 $('projectMaterialsUpload')?.classList.remove('hidden');
 $('fileInput')?.classList.remove('hidden');
 $('uploadFileBtn')?.classList.remove('hidden');
 document.querySelectorAll('[data-plan-request],[data-monthly-response]').forEach(control=>{control.disabled=false});
}
renderProjectsTable=function(){
 const visible=isClientUI()?projects:projects.filter(p=>!p.archived_at&&p.status!=='Concluído');
 if(!visible.length)return '<div class="empty">'+(isClientUI()?'Ainda não existem projetos associados.':'Não existem trabalhos ativos. Os concluídos e arquivados ficam na secção própria.')+'</div>';
 const ordered=visible.slice().sort((a,b)=>(a.parent_project_id?1:0)-(b.parent_project_id?1:0)||new Date(a.created_at)-new Date(b.created_at));
 return '<div class="table-wrap"><table><thead><tr><th>Projeto</th><th>Tipo</th><th>Modalidade</th><th>Estado</th><th>Descrição</th><th>Materiais</th><th>Cronologia</th>'+(adminActionsAllowed()?'<th>Ações</th>':'')+'</tr></thead><tbody>'+
 ordered.map(p=>{
  const parent=projects.find(x=>x.id===p.parent_project_id);
  const actions=adminActionsAllowed()?'<td><div class="project-actions"><button class="action" type="button" data-project-deliver="'+p.id+'">Entregue</button><button class="action" type="button" data-project-archive="'+p.id+'">Arquivar</button></div></td>':'';
  return '<tr><td><b>'+(parent?'↪️ ':'')+escapeHtml(p.title)+'</b></td><td>'+(parent?'Subprojeto de '+escapeHtml(parent.title):'Projeto principal')+'</td><td>'+statusTag(p.is_monthly?'Plano mensal':'Projeto pontual')+'</td><td>'+statusTag(p.archived_at?'Arquivado':p.status)+'</td><td>'+escapeHtml(p.description||'—').replace(/\n/g,'<br>')+'</td><td><button class="action" type="button" data-project-materials="'+p.id+'">Ver materiais</button></td><td><button class="action" type="button" data-project-timeline="'+p.id+'">Ver cronologia</button></td>'+actions+'</tr>';
 }).join('')+'</tbody></table></div>';
};
const vibeOldProjectMaterials=openProjectMaterials;
openProjectMaterials=async function(projectId){
 await vibeOldProjectMaterials(projectId);
 if(isClientPreview())$('projectMaterialsUpload')?.classList.remove('hidden');
};
renderClientPlans=function(){
 const box=$('clientPlansGrid'),history=$('clientPlanRequests'),myPlans=$('clientMonthlyPlans');
 if(!box||!isClientUI())return;
 box.innerHTML=VIBE_PLANS.map(p=>'<article class="client-plan-card '+(p.code==='crescimento'?'featured':'')+'">'+(p.tag?'<span class="tag blue">'+escapeHtml(p.tag)+'</span>':'')+'<h3>'+escapeHtml(p.name)+'</h3><p>'+escapeHtml(p.description)+'</p><strong>Preço negociável</strong><ul>'+p.features.map(f=>'<li>'+escapeHtml(f)+'</li>').join('')+'</ul><button class="primary small" type="button" data-plan-request="'+p.code+'">'+(p.code==='medida'?'Falar connosco ➜':'Pedir proposta ➜')+'</button></article>').join('');
 box.querySelectorAll('[data-plan-request]').forEach(b=>b.onclick=()=>requestClientPlan(b.dataset.planRequest,b));
 if(history){
  const mine=clientPlanRequests.filter(r=>r.client_id===activeClientId());
  history.className=mine.length?'':'empty';
  history.innerHTML=mine.length?mine.map(r=>'<div class="item"><div><b>'+escapeHtml(r.plan_name)+'</b><small>'+new Date(r.created_at).toLocaleString('pt-PT')+'</small></div>'+statusTag(r.status)+'</div>').join(''):'Ainda não pediste nenhuma proposta.';
 }
 if(myPlans){
  const mine=monthlyPlanSubscriptions.filter(p=>p.client_id===activeClientId());
  myPlans.className=mine.length?'':'empty';
  myPlans.innerHTML=mine.length?mine.map(plan=>{
   const payments=monthlyPlanPayments.filter(x=>x.subscription_id===plan.id);
   const response=monthlyPlanResponses.filter(x=>x.subscription_id===plan.id&&x.proposal_version===plan.proposal_version).slice(-1)[0];
   const price=plan.monthly_price==null?'Valor a negociar':new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR'}).format(Number(plan.monthly_price))+' / mês';
   const canRespond=plan.status==='Proposta enviada'&&!response;
   return '<article class="plan-client-card"><div class="item"><div><b>'+escapeHtml(plan.plan_name)+'</b><small>'+escapeHtml(plan.status)+' · '+escapeHtml(plan.billing_status)+'</small></div><strong class="plan-price">'+escapeHtml(price)+'</strong></div><p>'+escapeHtml(plan.price_terms||'Preço negociável.')+'</p>'+(plan.start_date?'<small>Início: '+new Date(plan.start_date+'T12:00:00').toLocaleDateString('pt-PT')+'</small>':'')+(plan.next_billing_date?'<small> · Próxima renovação: '+new Date(plan.next_billing_date+'T12:00:00').toLocaleDateString('pt-PT')+'</small>':'')+(response?'<p>Resposta enviada: '+escapeHtml(response.decision)+(response.message?' — '+escapeHtml(response.message):'')+'</p>':'')+(canRespond?'<div class="plan-admin-actions"><button class="primary small" data-monthly-response="'+plan.id+'" data-decision="Aceite" '+(plan.monthly_price==null?'disabled':'')+'>Aceitar proposta</button><button class="secondary small" data-monthly-response="'+plan.id+'" data-decision="Pedir alteração">Pedir alteração</button><button class="secondary small" data-monthly-response="'+plan.id+'" data-decision="Recusado">Recusar</button></div>':'')+(payments.length?'<p><b>Pagamentos registados</b><br>'+payments.map(p=>new Date(p.paid_at).toLocaleDateString('pt-PT')+' · '+new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR'}).format(Number(p.amount))).join('<br>')+'</p>':'')+'</article>';
  }).join(''):'Ainda não existem propostas ou planos mensais associados à tua conta.';
  myPlans.querySelectorAll('[data-monthly-response]').forEach(b=>b.onclick=()=>respondToMonthlyPlan(b.dataset.monthlyResponse,b.dataset.decision));
 }
};
async function respondToMonthlyPlan(subscriptionId,decision){
 if(!user||!isClientUI())return;
 const clientId=activeClientId();
 const plan=monthlyPlanSubscriptions.find(p=>p.id===subscriptionId&&p.client_id===clientId);
 if(!plan||plan.status!=='Proposta enviada'||!plan.monthly_price)return;
 const message=decision==='Pedir alteração'?prompt('Que alteração gostarias de propor?')||'Gostaria de conversar sobre as condições.':'';
 try{
  const {error}=await supabase.from('monthly_plan_responses').insert({subscription_id:plan.id,client_id:clientId,decision,message,proposal_version:plan.proposal_version});
  if(error)throw error;
  await loadData();
 }catch(error){alert('Não foi possível enviar a resposta: '+(error.message||'erro desconhecido'))}
}
renderChat=function(){
 const list=$('chatClientList'),thread=$('chatThread'),title=$('chatThreadTitle'),form=$('chatSendForm');
 if(!thread||!form)return;
 if(!isClientUI()){
  if(list){
   const clients=customerProfiles();
   list.innerHTML=clients.length?clients.map(c=>{
    const msgs=chatMessages.filter(m=>m.client_id===c.id),last=msgs[msgs.length-1];
    const pending=clientPlanRequests.filter(r=>r.client_id===c.id&&r.status==='Pendente').length;
    const fav=chatFavorites.some(f=>f.client_id===c.id&&f.user_id===user.id);
    return '<button class="chat-client '+(activeChatClientId===c.id?'active':'')+'" type="button" data-chat-client="'+c.id+'"><span class="chat-client-top"><b>'+escapeHtml(c.full_name||c.email)+'</b><span class="chat-fav-indicator">'+(fav?'⭐':'')+'</span></span><small>'+escapeHtml(c.email)+'</small><span>'+escapeHtml(last?.body||'Sem mensagens ainda')+'</span>'+(pending?'<em>'+pending+' pedido(s) de plano</em>':'')+'</button>';
   }).join(''):'<div class="empty">Ainda não existem clientes.</div>';
   list.querySelectorAll('[data-chat-client]').forEach(b=>b.onclick=()=>{activeChatClientId=b.dataset.chatClient;renderChat()});
  }
  const client=profiles.find(p=>p.id===activeChatClientId);
  if(!client){title.textContent='Seleciona um cliente';thread.className='empty';thread.textContent='Escolhe um cliente na lista.';form.classList.add('hidden');return}
  title.textContent='Conversa com '+(client.full_name||client.email);
  form.classList.remove('hidden');
  const messages=chatMessages.filter(m=>m.client_id===client.id);
  thread.className='chat-thread';
  thread.innerHTML=messages.length?messages.map(m=>'<div class="chat-message '+(m.sender_role==='admin'?'mine':'theirs')+'" data-message-id="'+m.id+'" data-sender-id="'+m.sender_id+'"><div>'+escapeHtml(m.body).replace(/\n/g,'<br>')+'</div><small>'+(m.sender_role==='admin'?'Vibe Digital':escapeHtml(client.full_name||'Cliente'))+' · '+new Date(m.created_at).toLocaleString('pt-PT')+'</small></div>').join(''):'<div class="empty">Ainda não existem mensagens.</div>';
 }else{
  if(list)list.classList.add('hidden');
  const clientId=activeClientId(),profile=isClientPreview()?activeClientProfile():null;
  title.textContent='Conversa com a Vibe Digital'+(profile?' · '+(profile.full_name||profile.email):'');
  const messages=chatMessages.filter(m=>m.client_id===clientId);
  thread.className='chat-thread';
  thread.innerHTML=messages.length?messages.map(m=>'<div class="chat-message '+(m.sender_role==='client'?'mine':'theirs')+'"><div>'+escapeHtml(m.body).replace(/\n/g,'<br>')+'</div><small>'+(m.sender_role==='client'?'Tu':'Administração')+' · '+new Date(m.created_at).toLocaleString('pt-PT')+'</small></div>').join(''):'<div class="empty">Ainda não existem mensagens.</div>';
  form.classList.remove('hidden');
 }
 thread.scrollTop=thread.scrollHeight;
};
renderClientNotifications=function(){
 const box=$('clientNotificationsList'),badge=$('clientNotificationCount'),bell=$('clientNotificationsBtn');
 if(!box||!badge||!bell)return;
 const unread=projectNotifications.filter(n=>!n.is_read).length;
 badge.textContent=unread>99?'99+':String(unread);badge.classList.toggle('hidden',unread===0);
 bell.setAttribute('aria-label',unread?('Tens '+unread+' notificações por ler'):'Notificações');
 if(!isClientUI())return;
 if(projectNotifications.length){
  box.className='';
  box.innerHTML=projectNotifications.map(n=>{
   const path=String(n.file_path||'');
   const isDelivery=path.startsWith('__delivery__/');
   const isEvent=path.startsWith('__event__/');
   const isPlan=path.startsWith('__plan__/');
   const title=isPlan?'Atualização de plano':isEvent?'Atualização do projeto':isDelivery?(n.file_name==='Plano mensal a decorrer'?'Plano mensal a decorrer':'Projeto concluído'):'Novo ficheiro disponível';
   const action=isPlan?'<button class="action" type="button" data-open-plan="'+n.id+'">Ver planos</button>':isEvent?'<button class="action" type="button" data-open-event="'+n.id+'">Ver cronologia</button>':'<button class="action" type="button" data-open-delivery-project="'+n.id+'">Ver projeto</button>';
   return '<article class="notification-item '+(!n.is_read?'unread':'')+'"><div class="notification-copy"><b>'+title+'</b><small>'+escapeHtml(n.project_title||'Vibe Digital')+' · '+new Date(n.created_at).toLocaleString('pt-PT')+'</small><small>'+escapeHtml(n.message||n.file_name||'Tens uma nova atualização.')+'</small></div><div class="notification-actions">'+(isDelivery||(!isEvent&&!isPlan)?'<button class="action" type="button" data-open-delivery="'+n.id+'">Abrir ficheiro</button>':'')+action+'</div></article>';
  }).join('');
  box.querySelectorAll('[data-open-delivery]').forEach(b=>b.onclick=()=>openDeliveredNotification(b.dataset.openDelivery,false));
  box.querySelectorAll('[data-open-delivery-project]').forEach(b=>b.onclick=()=>openDeliveredNotification(b.dataset.openDelivery,true));
  box.querySelectorAll('[data-open-event]').forEach(b=>b.onclick=()=>openDeliveredNotification(b.dataset.openEvent,true));
  box.querySelectorAll('[data-open-plan]').forEach(b=>b.onclick=()=>openDeliveredNotification(b.dataset.openPlan,true));
 }else{box.className='empty';box.textContent='Ainda não recebeste atualizações. Quando houver novidades, aparecem aqui.'}
};
openDeliveredNotification=async function(notificationId,openProject){
 const notification=projectNotifications.find(n=>n.id===notificationId);if(!notification)return;
 {
  const {error}=await supabase.rpc('mark_project_notification_read',{p_notification_id:notificationId});
  if(error)console.warn('Não foi possível marcar a notificação como lida:',error);
 }
 projectNotifications=projectNotifications.map(n=>n.id===notificationId?{...n,is_read:true}:n);renderClientNotifications();
 const path=String(notification.file_path||'');
 if(path.startsWith('__plan__/')){openView('plans');return}
 if(path.startsWith('__event__/')){if(notification.project_id)openProjectTimeline(notification.project_id);else openView('projects');return}
 if(openProject||path.startsWith('__delivery__/')){if(notification.project_id)openProjectMaterials(notification.project_id);else openView('projects');return}
 const {data,error}=await supabase.storage.from(BUCKET).createSignedUrl(notification.file_path,60);
 if(error){alert('Não foi possível abrir o ficheiro: '+error.message);return}
 window.open(data.signedUrl,'_blank','noopener');
};
sendProjectNotification=async function(project,filePath){
 if(!supabase||!project||!filePath)return;
 try{
  const {data,error}=await supabase.functions.invoke('send-project-notification',{body:{client_id:project.client_id,project_id:project.id,file_path:filePath}});
  if(error)console.warn('O ficheiro ficou disponível, mas os alertas externos falharam:',error);
  else console.info('Resultado dos alertas:',data?.delivery||data);
 }catch(error){console.warn('Falha nos alertas externos:',error)}
};
async function sendNotificationById(notificationId){
 if(!notificationId)return;
 try{
  const {data,error}=await supabase.functions.invoke('send-project-notification',{body:{notification_id:notificationId}});
  if(error)console.warn('Notificação interna criada, mas o envio externo falhou:',error);
  else console.info('Canais de notificação:',data?.delivery||data);
 }catch(error){console.warn('Falha ao enviar notificação externa:',error)}
}
async function dispatchLatestProjectNotification(project,since=null){
 if(!project)return;
 let query=supabase.from('project_notifications').select('id').eq('client_id',project.client_id).eq('project_id',project.id);
 if(since)query=query.gte('created_at',since);
 const {data,error}=await query.order('created_at',{ascending:false}).limit(1).maybeSingle();
 if(error){console.warn('Não foi possível localizar a notificação:',error);return}
 if(data?.id)await sendNotificationById(data.id);
}
async function dispatchNotificationForPath(filePath){
 const {data,error}=await supabase.from('project_notifications').select('id').eq('file_path',filePath).order('created_at',{ascending:false}).limit(1).maybeSingle();
 if(error){console.warn(error);return}
 if(data?.id)await sendNotificationById(data.id);
}
function openProjectTimeline(projectId){
 const project=projects.find(p=>p.id===projectId);if(!project)return;
 activeTimelineProjectId=projectId;
 $('projectTimelineTitle').textContent='Cronologia — '+project.title;
 $('projectTimelineDescription').textContent='Histórico de etapas, entregas e atualizações deste projeto.';
 $('projectTimelineStatus').textContent='';
 $('projectTimelineForm').classList.toggle('hidden',!adminActionsAllowed());
 $('projectTimelineList').className='timeline-list empty';$('projectTimelineList').textContent='A carregar cronologia…';
 $('projectTimelineBack').classList.remove('hidden');
 loadProjectTimeline(projectId);
}
async function loadProjectTimeline(projectId){
 const {data,error}=await supabase.from('project_timeline').select('*').eq('project_id',projectId).order('created_at',{ascending:false});
 const box=$('projectTimelineList');
 if(error){box.className='empty';box.textContent='Não foi possível carregar a cronologia: '+error.message;return}
 const events=data||[];projectTimelineEvents=projectTimelineEvents.filter(e=>e.project_id!==projectId).concat(events);
 box.className=events.length?'timeline-list':'empty';
 box.innerHTML=events.length?events.map(event=>'<article class="timeline-event"><b>'+escapeHtml(event.title)+'</b><p>'+escapeHtml(event.description||'')+'</p><small>'+new Date(event.created_at).toLocaleString('pt-PT')+' · '+(event.actor_role==='admin'?'Vibe Digital':event.actor_role==='client'?'Cliente':'Sistema')+'</small></article>').join(''):'Ainda não existem atualizações para este projeto.';
}
$('projectTimelineForm')?.addEventListener('submit',async e=>{
 e.preventDefault();if(!adminActionsAllowed())return;
 const project=projects.find(p=>p.id===activeTimelineProjectId);if(!project)return;
 const title=$('projectTimelineEventTitle').value.trim(),description=$('projectTimelineEventDescription').value.trim();
 if(!title||!description)return;
 const btn=$('projectTimelineForm').querySelector('button[type="submit"]');btn.disabled=true;
 try{
  const {data,error}=await supabase.from('project_timeline').insert({
   project_id:project.id,client_id:project.client_id,actor_id:user.id,actor_role:'admin',
   event_type:'update',title,description,visible_to_client:true
  }).select('id').single();
  if(error)throw error;
  $('projectTimelineEventTitle').value='';$('projectTimelineEventDescription').value='';
  await loadProjectTimeline(project.id);await dispatchNotificationForPath('__event__/'+data.id);
  await loadData();say('projectTimelineStatus','Atualização publicada e adicionada à cronologia do cliente.');
 }catch(error){say('projectTimelineStatus','Não foi possível publicar: '+error.message)}
 finally{btn.disabled=false}
});
$('projectTimelineClose')?.addEventListener('click',()=>$('projectTimelineBack').classList.add('hidden'));
$('projectTimelineBack')?.addEventListener('click',e=>{if(e.target===$('projectTimelineBack'))$('projectTimelineBack').classList.add('hidden')});
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-project-timeline]');if(button)openProjectTimeline(button.dataset.projectTimeline);
});
function renderMonthlyPlanAdmin(){
 const requestsBox=$('adminMonthlyPlanRequests'),plansBox=$('adminMonthlyPlanSubscriptions'),responsesBox=$('adminMonthlyPlanResponses');
 if(!adminActionsAllowed())return;
 if(requestsBox){
  const pending=clientPlanRequests.filter(r=>r.status==='Pendente');
  requestsBox.className=pending.length?'':'empty';
  requestsBox.innerHTML=pending.length?'<div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Plano pedido</th><th>Data</th><th></th></tr></thead><tbody>'+pending.map(r=>{
   const client=profiles.find(p=>p.id===r.client_id);
   return '<tr><td><b>'+escapeHtml(client?.full_name||client?.email||'Cliente')+'</b><small>'+escapeHtml(client?.email||'')+'</small></td><td>'+escapeHtml(r.plan_name)+'</td><td>'+new Date(r.created_at).toLocaleDateString('pt-PT')+'</td><td><button class="action" data-monthly-create="'+r.id+'">Criar proposta</button></td></tr>';
  }).join('')+'</tbody></table></div>':'Não existem pedidos de planos por analisar.';
  requestsBox.querySelectorAll('[data-monthly-create]').forEach(b=>b.onclick=()=>openMonthlyPlanModal(b.dataset.monthlyCreate));
 }
 if(plansBox){
  plansBox.className=monthlyPlanSubscriptions.length?'':'empty';
  plansBox.innerHTML=monthlyPlanSubscriptions.length?'<div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Plano</th><th>Valor</th><th>Estado</th><th>Pagamento</th><th>Próxima data</th><th></th></tr></thead><tbody>'+monthlyPlanSubscriptions.map(plan=>{
   const client=profiles.find(p=>p.id===plan.client_id);
   const price=plan.monthly_price==null?'Por negociar':new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR'}).format(Number(plan.monthly_price))+'/mês';
   const toggle=['Ativo','Em pausa'].includes(plan.status)?'<button class="action" data-monthly-toggle="'+plan.id+'">'+(plan.status==='Em pausa'?'Retomar':'Pausar')+'</button>':'';
  const cancel=['Cancelado','Terminado','Recusado'].includes(plan.status)?'':'<button class="action" data-monthly-cancel="'+plan.id+'">Cancelar</button>';
  return '<tr><td>'+escapeHtml(client?.full_name||client?.email||'Cliente')+'</td><td><b>'+escapeHtml(plan.plan_name)+'</b></td><td>'+escapeHtml(price)+'</td><td>'+statusTag(plan.status)+'</td><td>'+statusTag(plan.billing_status)+'</td><td>'+(plan.next_billing_date?new Date(plan.next_billing_date+'T12:00:00').toLocaleDateString('pt-PT'):'—')+'</td><td><div class="plan-admin-actions"><button class="action" data-monthly-edit="'+plan.id+'">Editar</button>'+(plan.status==='Ativo'?'<button class="action" data-monthly-payment="'+plan.id+'">Registar pagamento</button>':'')+toggle+cancel+'</div></td></tr>';
  }).join('')+'</tbody></table></div>':'Ainda não existem planos mensais.';
  plansBox.querySelectorAll('[data-monthly-edit]').forEach(b=>b.onclick=()=>openMonthlyPlanModal(null,b.dataset.monthlyEdit));
  plansBox.querySelectorAll('[data-monthly-payment]').forEach(b=>b.onclick=()=>openMonthlyPaymentModal(b.dataset.monthlyPayment));
  plansBox.querySelectorAll('[data-monthly-toggle]').forEach(b=>b.onclick=()=>toggleMonthlyPlan(b.dataset.monthlyToggle));
  plansBox.querySelectorAll('[data-monthly-cancel]').forEach(b=>b.onclick=()=>setMonthlyPlanStatus(b.dataset.monthlyCancel,'Cancelado'));
 }
 if(responsesBox){
  responsesBox.className=monthlyPlanResponses.length?'':'empty';
  responsesBox.innerHTML=monthlyPlanResponses.length?monthlyPlanResponses.map(r=>{
   const plan=monthlyPlanSubscriptions.find(p=>p.id===r.subscription_id),client=profiles.find(p=>p.id===r.client_id);
   return '<div class="item"><div><b>'+escapeHtml(client?.full_name||'Cliente')+' · '+escapeHtml(plan?.plan_name||'Plano mensal')+'</b><small>'+escapeHtml(r.decision)+' · '+new Date(r.created_at).toLocaleString('pt-PT')+'</small><small>'+escapeHtml(r.message||'Sem comentário.')+'</small></div></div>';
  }).join(''):'Ainda não existem respostas às propostas.';
 }
}
function openMonthlyPlanModal(requestId=null,subscriptionId=null){
 if(!adminActionsAllowed())return;
 const form=$('monthlyPlanForm');form.reset();form.dataset.subscriptionId=subscriptionId||'';
 const request=clientPlanRequests.find(r=>r.id===requestId);
 const existing=monthlyPlanSubscriptions.find(p=>p.id===subscriptionId);
 const clients=customerProfiles();
 $('monthlyPlanClient').innerHTML='<option value="">Seleciona um cliente</option>'+clients.map(c=>'<option value="'+c.id+'">'+escapeHtml(c.full_name||c.email)+' — '+escapeHtml(c.email)+'</option>').join('');
 const chosenClient=existing?.client_id||request?.client_id||'';
 $('monthlyPlanClient').value=chosenClient;$('monthlyPlanClient').disabled=Boolean(existing);
 const fillProjects=()=>{
  const clientId=$('monthlyPlanClient').value;
  $('monthlyPlanProject').innerHTML='<option value="">Sem projeto associado</option>'+projects.filter(p=>p.client_id===clientId).map(p=>'<option value="'+p.id+'">'+escapeHtml(p.title)+'</option>').join('');
  if(existing?.project_id)$('monthlyPlanProject').value=existing.project_id;
 };
 $('monthlyPlanClient').onchange=fillProjects;fillProjects();
 $('monthlyPlanName').value=existing?.plan_name||request?.plan_name||'';
 $('monthlyPlanCode').value=existing?.plan_code||request?.plan_code||'medida';
 $('monthlyPlanPrice').value=existing?.monthly_price??'';
 $('monthlyPlanTerms').value=existing?.price_terms||'Preço negociável. Condições a confirmar com o cliente.';
 $('monthlyPlanStatus').value=existing?.status||(request?'Proposta enviada':'Em negociação');
 $('monthlyPlanStartDate').value=existing?.start_date||'';
 $('monthlyPlanNextDate').value=existing?.next_billing_date||'';
 $('monthlyPlanBillingStatus').value=existing?.billing_status||'Por definir';
 $('monthlyPlanAdminNotes').value=existing?.admin_notes||'';
 form.dataset.requestId=requestId||existing?.plan_request_id||'';
 $('monthlyPlanModalTitle').textContent=existing?'Editar plano mensal':'Criar proposta mensal';
 $('monthlyPlanStatusMessage').textContent='';
 $('monthlyPlanBack').classList.remove('hidden');
}
$('newMonthlyPlanBtn')?.addEventListener('click',()=>openMonthlyPlanModal());
$('monthlyPlanCancel')?.addEventListener('click',()=>$('monthlyPlanBack').classList.add('hidden'));
$('monthlyPlanBack')?.addEventListener('click',e=>{if(e.target===$('monthlyPlanBack'))$('monthlyPlanBack').classList.add('hidden')});
$('monthlyPlanForm')?.addEventListener('submit',async e=>{
 e.preventDefault();if(!adminActionsAllowed())return;
 const form=e.currentTarget,subscriptionId=form.dataset.subscriptionId,clientId=$('monthlyPlanClient').value;
 const status=$('monthlyPlanStatus').value,price=$('monthlyPlanPrice').value.trim();
 if(!clientId){say('monthlyPlanStatusMessage','Seleciona o cliente.');return}
 if(['Proposta enviada','Ativo'].includes(status)&&(!price||Number(price)<=0)){say('monthlyPlanStatusMessage','Define o valor mensal negociado antes de enviar ou ativar o plano.');return}
 const savedAt=new Date().toISOString();
 const payload={
  client_id:clientId,project_id:$('monthlyPlanProject').value||null,
  plan_request_id:form.dataset.requestId||null,plan_code:$('monthlyPlanCode').value,
  plan_name:$('monthlyPlanName').value.trim(),status,
  monthly_price:price?Number(price):null,currency:'EUR',
  price_terms:$('monthlyPlanTerms').value.trim(),
  start_date:$('monthlyPlanStartDate').value||null,
  next_billing_date:$('monthlyPlanNextDate').value||null,
  billing_status:$('monthlyPlanBillingStatus').value,
  admin_notes:$('monthlyPlanAdminNotes').value.trim()
 };
 const btn=$('monthlyPlanSave');btn.disabled=true;btn.textContent='A guardar…';
 try{
  let result;
  if(subscriptionId)result=await supabase.from('monthly_plan_subscriptions').update(payload).eq('id',subscriptionId).select('id').single();
  else result=await supabase.from('monthly_plan_subscriptions').insert({...payload,created_by:user.id}).select('id').single();
  if(result.error)throw result.error;
  if(form.dataset.requestId){
   const {error:requestUpdateError}=await supabase.from('client_plan_requests')
    .update({status:status==='Proposta enviada'?'Proposta enviada':'Em negociação'})
    .eq('id',form.dataset.requestId);
   if(requestUpdateError)console.warn('A proposta foi guardada, mas o estado do pedido não foi atualizado:',requestUpdateError);
  }
  const clientMessage='Atualização do plano mensal «'+payload.plan_name+'».\nEstado: '+status+'.\nValor: '+(payload.monthly_price==null?'a negociar':new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR'}).format(payload.monthly_price)+' / mês')+'.\nCondições: '+payload.price_terms+(status==='Proposta enviada'?'\nPodes consultar e responder na área Planos.':'');
  const {error:chatError}=await supabase.from('chat_messages').insert({
   client_id:clientId,sender_id:user.id,sender_role:'admin',body:clientMessage,
   plan_request_id:form.dataset.requestId||null
  });
  if(chatError)console.warn('A proposta foi guardada, mas a mensagem não foi enviada para o chat:',chatError);
  $('monthlyPlanBack').classList.add('hidden');await loadData();
  const created=monthlyPlanSubscriptions.find(p=>p.id===result.data.id);
  if(created?.project_id)await dispatchLatestProjectNotification({id:created.project_id,client_id:created.client_id},savedAt);
  else{
   const {data:n}=await supabase.from('project_notifications').select('id').eq('client_id',clientId).like('file_path','__plan__/'+result.data.id+'/%').gte('created_at',savedAt).order('created_at',{ascending:false}).limit(1).maybeSingle();
   if(n?.id)await sendNotificationById(n.id);
  }
 }catch(error){say('monthlyPlanStatusMessage','Não foi possível guardar a proposta: '+error.message)}
 finally{btn.disabled=false;btn.textContent='Guardar proposta'}
});
async function setMonthlyPlanStatus(id,status){
 if(!adminActionsAllowed())return;
 const before=monthlyPlanSubscriptions.find(p=>p.id===id);if(!before||before.status===status)return;
 const since=new Date().toISOString();
 const {error}=await supabase.from('monthly_plan_subscriptions').update({status}).eq('id',id);
 if(error){alert('Não foi possível atualizar o plano: '+error.message);return}
 if(before.plan_request_id){
  const requestStatus=status==='Ativo'?'Aceite':status==='Em negociação'?'Em negociação':status==='Recusado'?'Recusado':status;
  const {error:requestError}=await supabase.from('client_plan_requests').update({status:requestStatus}).eq('id',before.plan_request_id);
  if(requestError)console.warn('O estado do pedido de plano não foi sincronizado:',requestError);
 }
 if((status==='Cancelado'||status==='Terminado')&&before.project_id){
  const project=projects.find(p=>p.id===before.project_id);
  if(project&&project.status!=='Concluído'){
   const {error:projectError}=await supabase.from('projects').update({status:'Concluído',finished_at:since,finished_by:user.id,previous_status:project.status}).eq('id',project.id);
   if(projectError)console.warn('O plano foi atualizado, mas o projeto não foi concluído:',projectError);
  }
 }
 await loadData();
 if(before.project_id)await dispatchLatestProjectNotification({id:before.project_id,client_id:before.client_id},since);
 else{
  const {data:n}=await supabase.from('project_notifications').select('id').eq('client_id',before.client_id).like('file_path','__plan__/'+id+'/%').gte('created_at',since).order('created_at',{ascending:false}).limit(1).maybeSingle();
  if(n?.id)await sendNotificationById(n.id);
 }
}
async function toggleMonthlyPlan(id){
 const plan=monthlyPlanSubscriptions.find(p=>p.id===id);if(!plan||!['Ativo','Em pausa'].includes(plan.status))return;
 await setMonthlyPlanStatus(id,plan.status==='Em pausa'?'Ativo':'Em pausa');
}
function openMonthlyPaymentModal(id){
 if(!adminActionsAllowed())return;
 const plan=monthlyPlanSubscriptions.find(p=>p.id===id);if(!plan)return;
 activeMonthlyPlanId=id;$('monthlyPaymentForm').reset();
 $('monthlyPaymentPlanName').textContent=plan.plan_name+' · '+(plan.monthly_price??'Valor a definir')+' € / mês';
 $('monthlyPaymentAmount').value=plan.monthly_price??'';
 const today=new Date(),dateValue=today.toISOString().slice(0,10);
 const periodEnd=new Date(today);periodEnd.setMonth(periodEnd.getMonth()+1);periodEnd.setDate(periodEnd.getDate()-1);
 $('monthlyPaymentDate').value=dateValue;$('monthlyPaymentPeriodStart').value=dateValue;$('monthlyPaymentPeriodEnd').value=periodEnd.toISOString().slice(0,10);
 $('monthlyPaymentStatus').textContent='';$('monthlyPaymentBack').classList.remove('hidden');
}
$('monthlyPaymentCancel')?.addEventListener('click',()=>$('monthlyPaymentBack').classList.add('hidden'));
$('monthlyPaymentBack')?.addEventListener('click',e=>{if(e.target===$('monthlyPaymentBack'))$('monthlyPaymentBack').classList.add('hidden')});
$('monthlyPaymentForm')?.addEventListener('submit',async e=>{
 e.preventDefault();if(!adminActionsAllowed())return;
 const amount=Number($('monthlyPaymentAmount').value);
 if(!activeMonthlyPlanId||!Number.isFinite(amount)||amount<=0){say('monthlyPaymentStatus','Indica um valor válido.');return}
 const paidAt=new Date($('monthlyPaymentDate').value+'T12:00:00').toISOString();
 const savedAt=new Date().toISOString();
 try{
  const {error}=await supabase.from('monthly_plan_payments').insert({
   subscription_id:activeMonthlyPlanId,amount,currency:'EUR',paid_at:paidAt,
   period_start:$('monthlyPaymentPeriodStart').value||null,
   period_end:$('monthlyPaymentPeriodEnd').value||null,
   payment_method:$('monthlyPaymentMethod').value,
   reference:$('monthlyPaymentReference').value.trim(),notes:$('monthlyPaymentNotes').value.trim(),
   recorded_by:user.id
  });
  if(error)throw error;
  $('monthlyPaymentBack').classList.add('hidden');await loadData();
  const plan=monthlyPlanSubscriptions.find(p=>p.id===activeMonthlyPlanId);
  if(plan?.project_id)await dispatchLatestProjectNotification({id:plan.project_id,client_id:plan.client_id},savedAt);
  else{
   const {data:n}=await supabase.from('project_notifications').select('id').eq('client_id',plan?.client_id).like('file_path','__plan__/'+activeMonthlyPlanId+'/%').gte('created_at',savedAt).order('created_at',{ascending:false}).limit(1).maybeSingle();
   if(n?.id)await sendNotificationById(n.id);
  }
 }catch(error){say('monthlyPaymentStatus','Não foi possível registar o pagamento: '+error.message)}
});
function renderAdminNotifications(){
 const box=$('adminNotificationLogs');if(!box||!adminActionsAllowed())return;
 box.className=notificationDeliveryLogs.length?'':'empty';
 box.innerHTML=notificationDeliveryLogs.length?'<div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Canal</th><th>Estado</th><th>Data</th></tr></thead><tbody>'+notificationDeliveryLogs.map(log=>{
  const client=profiles.find(p=>p.id===log.client_id);
  return '<tr><td>'+escapeHtml(client?.full_name||client?.email||'Cliente')+'</td><td>'+escapeHtml(log.channel)+'</td><td>'+statusTag(log.status)+'</td><td>'+new Date(log.attempted_at).toLocaleString('pt-PT')+'</td></tr>';
 }).join('')+'</tbody></table></div>':'Ainda não existem envios registados.';
 const eventBox=$('adminEventNotifications');if(!eventBox)return;
 const events=[];
 projectRequests.forEach(r=>events.push({date:r.created_at,title:'Pedido de projeto: '+r.title,detail:(profiles.find(p=>p.id===r.client_id)?.full_name||'Cliente')+' · '+r.decision_status,view:'project-requests',icon:'folder-plus'}));
 requests.forEach(r=>events.push({date:r.created_at,title:'Pedido de contacto: '+(r.name||'Novo contacto'),detail:r.service||r.email||'Pedido recebido',view:'requests',icon:'mail'}));
 chatMessages.filter(m=>m.sender_role==='client').forEach(m=>events.push({date:m.created_at,title:'Nova mensagem de cliente',detail:String(m.body||'').slice(0,120),view:'chat',icon:'messages-square'}));
 posts.filter(p=>['Aprovado','Alterações pedidas'].includes(p.status)).forEach(p=>events.push({date:p.created_at,title:'Estado de conteúdo: '+p.title,detail:p.status+' · '+(profiles.find(c=>c.id===p.client_id)?.full_name||'Cliente'),view:'approvals',icon:'check-circle'}));
 activity.forEach(a=>events.push({date:a.created_at,title:a.event||a.event_type||'Atividade',detail:a.details||a.description||'',view:'projects',icon:'activity'}));
 events.sort((a,b)=>new Date(b.date||0)-new Date(a.date||0));
 eventBox.className=events.length?'':'empty';
 eventBox.innerHTML=events.length?events.slice(0,40).map(ev=>'<button type="button" class="notification-item" data-admin-event-view="'+ev.view+'" style="width:100%;border:0;background:transparent;text-align:left"><span class="notification-copy"><b>'+escapeHtml(ev.title)+'</b><small>'+escapeHtml(ev.detail)+' · '+(ev.date?new Date(ev.date).toLocaleString('pt-PT'):'')+'</small></span><span class="tag blue">Abrir</span></button>').join(''):'Ainda não existem eventos recentes.';
 eventBox.querySelectorAll('[data-admin-event-view]').forEach(b=>b.onclick=()=>openView(b.dataset.adminEventView));
}

async function refreshAdminNotificationStatus(){
 if(!adminActionsAllowed())return;
 const box=$('notificationChannelStatus');if(!box)return;
 box.className='empty';box.textContent='A verificar configuração dos canais…';
 try{
  const {data,error}=await supabase.functions.invoke('send-project-notification',{body:{action:'status'}});
  if(error)throw error;
  box.className='';
  box.innerHTML='<div class="item"><div><b>Notificações push</b><small>'+(data.pushConfigured?'Chaves VAPID configuradas':'Faltam VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY nos secrets das Edge Functions')+'</small></div>'+statusTag(data.pushConfigured?'Configurado':'Pendente')+'</div><div class="item"><div><b>Email</b><small>'+(data.emailConfigured?'Resend e remetente configurados':'Faltam RESEND_API_KEY e EMAIL_FROM nos secrets das Edge Functions')+'</small></div>'+statusTag(data.emailConfigured?'Configurado':'Pendente')+'</div><p class="hint">Os avisos dentro do portal continuam ativos independentemente destes dois canais.</p>';
 }catch(error){box.className='empty';box.textContent='Não foi possível consultar os canais: '+error.message}
}
$('refreshNotificationStatusBtn')?.addEventListener('click',refreshAdminNotificationStatus);
startLiveUpdates=function(){
 if(!supabase||!user)return;
 if(realtimeChannel){supabase.removeChannel(realtimeChannel);realtimeChannel=null}
 const filter=isClientUI()?'client_id=eq.'+activeClientId():null;
 let channel=supabase.channel('vibe-dashboard-'+user.id+(isClientPreview()?'-preview':''));
 const subscribe=(table)=>{channel=channel.on('postgres_changes',{event:'*',schema:'public',table,...(filter?{filter}:{})},queueLiveRefresh)};
 ['projects','project_requests','content_posts','activity_logs','project_notifications','chat_messages','client_plan_requests','project_timeline','monthly_plan_subscriptions','monthly_plan_responses','client_reference_items','client_briefings'].forEach(subscribe);
 channel=channel.on('postgres_changes',{event:'*',schema:'public',table:'monthly_plan_payments'},queueLiveRefresh);
 if(adminActionsAllowed()){
  ['profiles','contact_requests','notification_delivery_logs','crm_opportunities','crm_interactions'].forEach(subscribe);
 }
 realtimeChannel=channel;
 channel.subscribe(status=>{if(status==='CHANNEL_ERROR'||status==='TIMED_OUT')console.warn('Realtime indisponível; será usada a atualização automática periódica.')});
 if(!refreshInterval)refreshInterval=window.setInterval(()=>{if(!document.hidden)loadData()},20000);
 if(!visibilityRefreshBound){
  visibilityRefreshBound=true;
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)loadData()});
  window.addEventListener('online',()=>loadData());
 }
};
async function refreshPushButton(){
 const button=$('pushNotificationToggle'),status=$('pushSettingsStatus');
 if(!button||!isClientUI())return;
 if(!('serviceWorker'in navigator)||!('PushManager'in window)||typeof Notification==='undefined'){
  button.disabled=true;button.textContent='Não suportado neste navegador';
  if(status)status.textContent='Este navegador ou dispositivo não suporta notificações push.';return;
 }
 if(!window.VIBE_VAPID_PUBLIC_KEY){button.disabled=true;button.textContent='Configuração pendente';if(status)status.textContent='O canal push ainda não está configurado.';return}
 try{
  const {data:channels,error}=await supabase.functions.invoke('send-project-notification',{body:{action:'status'}});
  if(error)throw error;
  if(!channels?.pushConfigured){button.disabled=true;button.textContent='Push indisponível';if(status)status.textContent='Push ainda não configurado. '+(channels?.emailConfigured?'As notificações por email estão preparadas.':'O email também aguarda configuração.');return}
  const registration=await navigator.serviceWorker.ready,subscription=await registration.pushManager.getSubscription();
  button.disabled=false;button.textContent=subscription?'Desativar alertas':'Ativar alertas neste dispositivo';
  if(status)status.textContent=(subscription?'Push ativo neste dispositivo. ':'')+(channels.emailConfigured?'Email também configurado.':'Email ainda não configurado.');
 }catch(error){button.disabled=true;button.textContent='Indisponível';if(status)status.textContent='Não foi possível verificar os canais de notificação.'}
}
if($('pushNotificationToggle'))$('pushNotificationToggle').onclick=togglePushNotifications;
$('previewClientBtn')?.addEventListener('click',async()=>{
 if(!adminActionsAllowed()||!user?.id)return;
 clientPreviewId=user.id;
 applyPortalMode();renderNav();openView('overview');await loadData();
});
$('previewExitBtn')?.addEventListener('click',async()=>{
 if(!isClientPreview())return;
 clientPreviewId=null;applyPortalMode();renderNav();openView('overview');await loadData();
});
// Pré-visualização interativa limitada à conta autenticada da administração.

async function finishProject(id){
 const project=projects.find(p=>p.id===id);if(!adminActionsAllowed()||!project||project.status==='Concluído')return;
 if(!confirm('Queres marcar «'+project.title+'» como terminado?'))return;
 const since=new Date().toISOString();
 const {error}=await supabase.from('projects').update({status:'Concluído',finished_at:since,finished_by:user.id,previous_status:project.status}).eq('id',id);
 if(error){alert(error.message);return}
 await loadData();await dispatchLatestProjectNotification(project,since);
}
async function deliverProject(id){
 const project=projects.find(p=>p.id===id);if(!adminActionsAllowed()||!project)return;
 const folder=project.client_id+'/'+project.id;
 const {data:storedFiles,error:listError}=await supabase.storage.from(BUCKET).list(folder,{limit:100,sortBy:{column:'created_at',order:'desc'}});
 if(listError){alert('Não foi possível verificar os materiais: '+listError.message);return}
 const attached=(storedFiles||[]).filter(f=>f.name&&f.id);
 if(!attached.length){alert('Antes de marcar como entregue, envia os ficheiros finais para este projeto.');return}
 const monthly=Boolean(project.is_monthly),nextStatus=monthly?'A decorrer':'Concluído';
 if(project.status===nextStatus){alert(monthly?'Este plano mensal já está a decorrer.':'Este projeto já está concluído.');return}
 if(!confirm(monthly?'Confirmar a entrega e colocar o plano em «A decorrer»?':'Confirmar a entrega e concluir o projeto?'))return;
 const since=new Date().toISOString();
 const update=monthly?{status:'A decorrer',finished_at:null,finished_by:null,previous_status:null}:{status:'Concluído',finished_at:since,finished_by:user.id,previous_status:project.status};
 const {error}=await supabase.from('projects').update(update).eq('id',project.id).eq('client_id',project.client_id);
 if(error){alert('Não foi possível atualizar: '+error.message);return}
 await loadData();await dispatchLatestProjectNotification(project,since);
 alert(monthly?'Entrega confirmada. O cliente foi avisado e o plano está «A decorrer».':'Entrega confirmada. O cliente foi avisado e o projeto está «Concluído».');
}
async function archiveProject(id){
 const project=projects.find(p=>p.id===id);if(!adminActionsAllowed()||!project||project.archived_at)return;
 if(!confirm('Queres arquivar «'+project.title+'»?'))return;
 const since=new Date().toISOString();
 const {error}=await supabase.from('projects').update({archived_at:since,archived_by:user.id}).eq('id',id);
 if(error){alert(error.message);return}
 await loadData();await dispatchLatestProjectNotification(project,since);
}
async function restoreProjectToActive(id){
 const project=projects.find(p=>p.id===id);if(!adminActionsAllowed()||!project||(!project.archived_at&&project.status!=='Concluído'))return;
 if(!confirm('Queres repor «'+project.title+'» nos ativos?'))return;
 const since=new Date().toISOString();
 const update={archived_at:null,archived_by:null};
 if(project.status==='Concluído'){update.status=project.previous_status||'Em curso';update.finished_at=null;update.finished_by=null;update.previous_status=null}
 const {error}=await supabase.from('projects').update(update).eq('id',id);
 if(error){alert(error.message);return}
 await loadData();await dispatchLatestProjectNotification(project,since);
}
$('projectTimelineForm')?.querySelector('button[type="submit"]')?.addEventListener('click',()=>{});


async function refreshOverdueMonthlyPlans(){
 if(!adminActionsAllowed())return;
 const now=new Date().toISOString(),today=now.slice(0,10);
 const {data:updated,error}=await supabase.from('monthly_plan_subscriptions')
  .update({billing_status:'Em atraso'}).eq('status','Ativo')
  .lt('next_billing_date',today).in('billing_status',['Pendente','Por definir','Pago'])
  .select('id,client_id,project_id');
 if(error){console.warn('Não foi possível atualizar os planos em atraso:',error);return}
 for(const plan of updated||[]){
  let query=supabase.from('project_notifications').select('id').eq('client_id',plan.client_id).gte('created_at',now);
  query=plan.project_id?query.eq('project_id',plan.project_id):query.like('file_path','__plan__/'+plan.id+'/%');
  const {data:notifications}=await query.order('created_at',{ascending:false}).limit(1);
  if(notifications?.[0]?.id)await sendNotificationById(notifications[0].id);
 }
}


function portfolioPublicUrl(path){
 return supabase.storage.from('vibe-portfolio').getPublicUrl(path).data.publicUrl;
}
function renderPortfolioAdmin(){
 const box=$('portfolioAdminList');if(!box||!adminActionsAllowed())return;
 box.className=portfolioItems.length?'':'empty';
 box.innerHTML=portfolioItems.length?portfolioItems.map(item=>'<article class="portfolio-admin-card"><img src="'+escapeHtml(portfolioPublicUrl(item.image_path))+'" alt=""><div><b>'+escapeHtml(item.title)+'</b><small>'+escapeHtml(item.category||'Projeto')+' · '+(item.is_published?'Publicado no site':'Oculto do site')+'</small><small>'+escapeHtml(item.description||'Sem descrição')+'</small></div><div class="portfolio-admin-actions"><button class="action" type="button" data-portfolio-toggle="'+item.id+'">'+(item.is_published?'Ocultar':'Publicar')+'</button><button class="action" type="button" data-portfolio-delete="'+item.id+'">Eliminar</button></div></article>').join(''):'Ainda não publicaste projetos no Universo Vibe.';
 box.querySelectorAll('[data-portfolio-toggle]').forEach(button=>button.onclick=async()=>{if(!adminActionsAllowed())return;const item=portfolioItems.find(x=>x.id===button.dataset.portfolioToggle);if(!item)return;const {error}=await supabase.from('portfolio_projects').update({is_published:!item.is_published,updated_at:new Date().toISOString()}).eq('id',item.id);if(error){say('portfolioStatus','Não foi possível alterar a publicação: '+error.message);return}await loadData();renderPortfolioAdmin()});
 box.querySelectorAll('[data-portfolio-delete]').forEach(button=>button.onclick=async()=>{if(!adminActionsAllowed())return;const item=portfolioItems.find(x=>x.id===button.dataset.portfolioDelete);if(!item||!confirm('Eliminar «'+item.title+'» do portefólio?'))return;const {error}=await supabase.from('portfolio_projects').delete().eq('id',item.id);if(error){say('portfolioStatus','Não foi possível eliminar: '+error.message);return}const removed=await supabase.storage.from('vibe-portfolio').remove([item.image_path]);if(removed.error)console.warn('O registo foi removido, mas a imagem não:',removed.error);await loadData();renderPortfolioAdmin()});
}
$('portfolioUploadForm')?.addEventListener('submit',async event=>{
 event.preventDefault();if(!adminActionsAllowed())return;
 const form=event.currentTarget,file=$('portfolioImage').files?.[0],button=$('portfolioPublishBtn');
 if(!file){say('portfolioStatus','Escolhe uma imagem.');return}
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)){say('portfolioStatus','Usa uma imagem JPG, PNG ou WebP.');return}
 if(file.size>10*1024*1024){say('portfolioStatus','A imagem ultrapassa o limite de 10 MB.');return}
 const title=$('portfolioTitle').value.trim(),description=$('portfolioDescription').value.trim(),category=$('portfolioCategory').value,url=$('portfolioUrl').value.trim();
 if(url){try{const parsed=new URL(url);if(!['http:','https:'].includes(parsed.protocol))throw new Error();}catch{say('portfolioStatus','O link tem de começar por https:// ou http://.');return}}
 button.disabled=true;button.textContent='A publicar…';say('portfolioStatus','A carregar a imagem…');
 const extension=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
 const path=Date.now()+'-'+crypto.randomUUID()+'.'+extension;
 try{
  const uploaded=await supabase.storage.from('vibe-portfolio').upload(path,file,{upsert:false,contentType:file.type});
  if(uploaded.error)throw uploaded.error;
  const {error}=await supabase.from('portfolio_projects').insert({title,description,category,image_path:path,project_url:url,is_published:true,sort_order:portfolioItems.length});
  if(error){await supabase.storage.from('vibe-portfolio').remove([path]);throw error}
  form.reset();say('portfolioStatus','Projeto publicado no portefólio público com sucesso.');await loadData();renderPortfolioAdmin();
 }catch(error){say('portfolioStatus','Não foi possível publicar: '+error.message)}
 finally{button.disabled=false;button.innerHTML='<i data-lucide="camera"></i> Publicar no Universo Vibe';window.lucide?.createIcons()}
});

window.vibePortalState={getProfiles:()=>profiles,canManageFiles:()=>adminActionsAllowed(),reloadClients:()=>loadData()};
// Centro de Ficheiros v2 — pastas e documentos são registos reais, sempre isolados por client_id.
let fileCenterLoading=false;
let fileCenterError='';
let fileClientLoadError='';
function fileFolderRoot(){
 if(clientPreviewId)return clientPreviewId;
 if(isAdmin)return $('fileClientSelect')?.value||'';
 return user?.id||'';
}
function fileFolderNameValid(name){
 return !!name&&name.trim().length>0&&name.trim().length<=80&&!/[\\\\/<>:"|?*]/.test(name)&&!/^\\.+$/.test(name.trim());
}
let fileCenterRequestId=0;
function fileCenterCacheKey(clientId){
 return 'vibeFileCenter:'+String(user?.id||'anonymous')+':'+String(clientId);
}
function readFileCenterCache(clientId){
 try{
  const cached=JSON.parse(localStorage.getItem(fileCenterCacheKey(clientId))||'null');
  if(!cached||!Array.isArray(cached.folders)||!Array.isArray(cached.files))return false;
  fileFolders=cached.folders.filter(row=>row&&String(row.client_id)===String(clientId));
  files=cached.files.filter(row=>row&&String(row.client_id)===String(clientId));
  return true;
 }catch{return false}
}
function writeFileCenterCache(clientId){
 try{
  localStorage.setItem(fileCenterCacheKey(clientId),JSON.stringify({folders:fileFolders,files:files}));
 }catch(error){console.warn('Cache local do Centro de Ficheiros indisponível:',error)}
}
async function loadFiles(){
 const clientId=fileFolderRoot(),requestId=++fileCenterRequestId;
 fileCenterError='';
 if(!supabase||!user||!clientId){
  files=[];fileFolders=[];fileCenterLoading=false;renderFileCenter();return true;
 }
 // Mostra primeiro os dados guardados deste cliente; nunca mistura caches de clientes.
 const hasCache=readFileCenterCache(clientId);
 fileCenterLoading=!hasCache;
 renderFileCenter();
 try{
  const [folderResult,documentResult]=await Promise.all([
   supabase.from('client_file_folders').select('id,client_id,parent_id,name,created_at,updated_at,deleted_at').eq('client_id',clientId).is('deleted_at',null).order('name',{ascending:true}),
   supabase.from('client_file_documents').select('id,client_id,folder_id,storage_path,name,mimetype,size,created_at,deleted_at').eq('client_id',clientId).is('deleted_at',null).order('created_at',{ascending:false})
  ]);
  if(requestId!==fileCenterRequestId||String(fileFolderRoot())!==String(clientId))return true;
  if(folderResult.error)throw new Error('Erro ao carregar pastas: '+folderResult.error.message);
  if(documentResult.error)throw new Error('Erro ao carregar ficheiros: '+documentResult.error.message);
  fileFolders=(folderResult.data||[]).filter(row=>String(row.client_id)===String(clientId));
  files=(documentResult.data||[]).filter(row=>String(row.client_id)===String(clientId));
  writeFileCenterCache(clientId);
  if(currentFileFolder&&!fileFolders.some(folder=>folder.id===currentFileFolder))currentFileFolder='';
  fileCenterError='';
  return true;
 }catch(error){
  if(requestId!==fileCenterRequestId)return false;
  fileCenterError=hasCache?'':(error.message||'Não foi possível atualizar o Centro de Ficheiros.');
  console.error('Centro de Ficheiros:',error);
  if(!hasCache){files=[];fileFolders=[]}
  return false;
 }finally{
  if(requestId===fileCenterRequestId){fileCenterLoading=false;renderFileCenter()}
 }
}
function fileFolderBreadcrumbText(){
 const chain=[];let current=fileFolders.find(folder=>folder.id===currentFileFolder);
 while(current){chain.unshift(current.name);current=fileFolders.find(folder=>folder.id===current.parent_id)}
 return chain.length?'Raiz / '+chain.join(' / '):'Raiz';
}
function renderFileCenter(){
 const foldersBox=$('fileFoldersList'),documentsBox=$('fileDocumentsList');
 if(!foldersBox||!documentsBox)return;
 const root=fileFolderRoot();
 const stats=$('fileCenterStats');
 const count=$('fileCountLabel');
 const foldersCount=$('fileFoldersCount'),documentsCount=$('fileDocumentsCount');
 const breadcrumb=$('fileFolderBreadcrumb'),back=$('fileFolderBack'),create=$('fileFolderCreate');
 if(!root&&isAdmin){
  foldersBox.className='file-center-grid empty';foldersBox.textContent='Seleciona um cliente para veres as respetivas pastas.';
  documentsBox.className='file-center-grid empty';documentsBox.textContent='Seleciona um cliente para veres os respetivos ficheiros.';
  if(breadcrumb)breadcrumb.textContent='Seleciona um cliente';if(back)back.disabled=true;if(create)create.disabled=true;
  if(count)count.textContent='0 ficheiros · 0 pastas';
  if(foldersCount)foldersCount.textContent='0 pastas';if(documentsCount)documentsCount.textContent='0 ficheiros';
  if(stats)stats.innerHTML='';
  return;
 }
 if(create)create.disabled=false;
 if(breadcrumb)breadcrumb.textContent=fileFolderBreadcrumbText();
 if(back)back.disabled=!currentFileFolder;
 if(fileCenterLoading){
  const skeleton='<div class="file-skeleton"></div><div class="file-skeleton"></div><div class="file-skeleton"></div>';
  foldersBox.className='file-center-grid';foldersBox.innerHTML=skeleton;
  documentsBox.className='file-center-grid';documentsBox.innerHTML=skeleton;
  if(count)count.textContent='A carregar…';
  return;
 }
 if(fileCenterError){
  const errorHtml='<div class="file-error-state"><b>Não foi possível carregar os ficheiros.</b><p>'+escapeHtml(fileCenterError)+'</p><button class="action" type="button" data-file-retry>Tentar novamente</button></div>';
  foldersBox.className='file-center-grid empty';foldersBox.innerHTML=errorHtml;
  documentsBox.className='file-center-grid empty';documentsBox.innerHTML=errorHtml;
  if(count)count.textContent='Erro ao carregar';
  return;
 }
 const current=currentFileFolder||null;
 const query=($('fileSearch')?.value||'').trim().toLocaleLowerCase('pt-PT');
 const kind=$('fileTypeFilter')?.value||'';
 const sort=$('fileSort')?.value||'newest';
 const directFolders=fileFolders.filter(folder=>(folder.parent_id||null)===current&&(!query||folder.name.toLocaleLowerCase('pt-PT').includes(query))).sort((a,b)=>a.name.localeCompare(b.name,'pt-PT'));
 let directFiles=files.filter(file=>(file.folder_id||null)===current&&(!query||file.name.toLocaleLowerCase('pt-PT').includes(query))&&(!kind||fileKind(file)===kind));
 directFiles.sort((a,b)=>sort==='oldest'?new Date(a.created_at||0)-new Date(b.created_at||0):sort==='name'?a.name.localeCompare(b.name,'pt-PT'):sort==='largest'?(Number(b.size)||0)-(Number(a.size)||0):new Date(b.created_at||0)-new Date(a.created_at||0));
 const imageCount=files.filter(file=>fileKind(file)==='image').length;
 const totalSize=files.reduce((sum,file)=>sum+(Number(file.size)||0),0);
 if(stats)stats.innerHTML=[['Ficheiros',files.length,'files'],['Pastas',fileFolders.length,'folder'],['Imagens',imageCount,'image'],['Espaço listado',fileSizeLabel(totalSize),'hard-drive']].map(item=>'<article class="stat"><div class="stat-top"><span>'+item[0]+'</span><span class="stat-icon"><i data-lucide="'+item[2]+'"></i></span></div><strong>'+item[1]+'</strong></article>').join('');
 if(foldersCount)foldersCount.textContent=directFolders.length+' pasta(s)';
 if(documentsCount)documentsCount.textContent=directFiles.length+' ficheiro(s)';
 if(count)count.textContent=directFiles.length+' ficheiro(s) · '+directFolders.length+' pasta(s)';
 foldersBox.className=directFolders.length?'file-center-grid':'file-center-grid empty';
 foldersBox.innerHTML=directFolders.length?directFolders.map(folder=>{
  const childFolders=fileFolders.filter(child=>child.parent_id===folder.id).length;
  const childFiles=files.filter(file=>file.folder_id===folder.id).length;
  return '<article class="file-card file-folder-card" draggable="true" data-folder-id="'+escapeHtml(folder.id)+'"><div class="file-card-top"><span class="file-type-icon"><i data-lucide="folder"></i></span><span class="file-folder-count">'+(childFolders+childFiles)+' item(ns)</span></div><button class="file-card-name file-folder-open" type="button" data-folder-open="'+escapeHtml(folder.id)+'">'+escapeHtml(folder.name)+'</button><div class="file-card-meta">'+childFolders+' subpasta(s) · '+childFiles+' ficheiro(s)</div><div class="file-card-actions"><button class="action" type="button" data-folder-open="'+escapeHtml(folder.id)+'">Abrir pasta</button></div></article>';
 }).join(''):'Não existem pastas nesta localização.';
 documentsBox.className=directFiles.length?'file-center-grid':'file-center-grid empty';
 documentsBox.innerHTML=directFiles.length?directFiles.map(file=>{
  const kind=fileKind(file),date=file.created_at?new Date(file.created_at).toLocaleString('pt-PT'):'Data indisponível';
  return '<article class="file-card" draggable="true" data-file-id="'+escapeHtml(file.id)+'"><div class="file-card-top"><span class="file-type-icon"><i data-lucide="'+({image:'image',video:'video',archive:'archive',document:'file-text',other:'file'}[kind])+'"></i></span><span class="file-client-tag">'+fileKindLabel(kind)+'</span></div><div class="file-card-name" title="'+escapeHtml(file.name)+'">'+escapeHtml(file.name)+'</div><div class="file-card-meta">'+fileSizeLabel(Number(file.size)||0)+'<br>'+escapeHtml(date)+'</div><div class="file-card-actions"><button class="action" type="button" data-file-open="'+escapeHtml(file.id)+'">Abrir / transferir</button><button class="action danger" type="button" data-file-delete="'+escapeHtml(file.id)+'">Eliminar</button></div></article>';
 }).join(''):(current?'Esta pasta ainda não tem ficheiros.':'Ainda não existem ficheiros neste cliente.');

 // Arrastar um ficheiro para uma pasta move o registo no mesmo cliente.
 documentsBox.querySelectorAll('[data-file-id][draggable="true"]').forEach(card=>{
  card.addEventListener('dragstart',event=>{
   const file=files.find(item=>item.id===card.dataset.fileId);
   if(!file||!event.dataTransfer)return;
   event.dataTransfer.effectAllowed='move';
   event.dataTransfer.setData('application/x-vibe-file-id',file.id);
   event.dataTransfer.setData('text/plain',file.id);
   card.classList.add('file-card-dragging');
  });
  card.addEventListener('dragend',()=>card.classList.remove('file-card-dragging'));
 });
 // As pastas também podem ser arrastadas para outra pasta.
 foldersBox.querySelectorAll('[data-folder-id][draggable="true"]').forEach(card=>{
  card.addEventListener('dragstart',event=>{
   const folder=fileFolders.find(item=>String(item.id)===String(card.dataset.folderId));
   if(!folder||!event.dataTransfer)return;
   event.dataTransfer.effectAllowed='move';
   event.dataTransfer.setData('application/x-vibe-folder-id',folder.id);
   event.dataTransfer.setData('text/plain',folder.id);
   card.classList.add('file-card-dragging');
  });
  card.addEventListener('dragend',()=>card.classList.remove('file-card-dragging'));
 });
 foldersBox.querySelectorAll('[data-folder-id]').forEach(card=>{
  card.addEventListener('dragover',event=>{
   const types=event.dataTransfer?.types;
   if(!types?.includes('application/x-vibe-file-id')&&!types?.includes('application/x-vibe-folder-id'))return;
   event.preventDefault();event.dataTransfer.dropEffect='move';card.classList.add('file-folder-drop-target');
  });
  card.addEventListener('dragleave',event=>{
   if(!card.contains(event.relatedTarget))card.classList.remove('file-folder-drop-target');
  });
  card.addEventListener('drop',async event=>{
   const fileId=event.dataTransfer?.getData('application/x-vibe-file-id');
   const folderId=event.dataTransfer?.getData('application/x-vibe-folder-id');
   if(!fileId&&!folderId)return;
   event.preventDefault();event.stopPropagation();card.classList.remove('file-folder-drop-target');
   if(fileId)await moveClientFileToFolder(fileId,card.dataset.folderId);
   else await moveClientFolderIntoFolder(folderId,card.dataset.folderId);
  });
 });

 foldersBox.querySelectorAll('[data-folder-open]').forEach(button=>button.onclick=()=>{currentFileFolder=button.dataset.folderOpen;renderFileCenter()});
 documentsBox.querySelectorAll('[data-file-open]').forEach(button=>button.onclick=()=>openClientFile(button.dataset.fileOpen));
 documentsBox.querySelectorAll('[data-file-delete]').forEach(button=>button.onclick=()=>deleteClientFile(button.dataset.fileDelete));
 [foldersBox,documentsBox].forEach(box=>box.querySelectorAll('[data-file-retry]').forEach(button=>button.onclick=()=>loadFiles()));
 window.lucide?.createIcons();
}
async function moveClientFolderIntoFolder(sourceFolderId,targetFolderId){
 const source=fileFolders.find(item=>String(item.id)===String(sourceFolderId));
 const target=fileFolders.find(item=>String(item.id)===String(targetFolderId));
 const clientId=fileFolderRoot();
 if(!source||!target||!clientId||String(source.client_id)!==String(clientId)||String(target.client_id)!==String(clientId)){
  say('fileCenterStatus','Não foi possível mover: as duas pastas têm de pertencer ao mesmo cliente.');return;
 }
 if(String(source.id)===String(target.id)){
  say('fileCenterStatus','Não podes colocar uma pasta dentro dela própria.');return;
 }
 // Percorre os pais do destino para impedir ciclos (ex.: A dentro de B e B dentro de A).
 let ancestor=target,visited=new Set();
 while(ancestor&&!visited.has(String(ancestor.id))){
  if(String(ancestor.id)===String(source.id)){
   say('fileCenterStatus','Não podes mover uma pasta para dentro de uma das suas subpastas.');return;
  }
  visited.add(String(ancestor.id));
  ancestor=fileFolders.find(item=>String(item.id)===String(ancestor.parent_id));
 }
 if(String(source.parent_id||'')===String(target.id)){
  say('fileCenterStatus','Esta pasta já está dentro da pasta selecionada.');return;
 }
 if(fileFolders.some(item=>String(item.client_id)===String(clientId)&&String(item.parent_id||'')===String(target.id)&&String(item.id)!==String(source.id)&&item.name.toLocaleLowerCase('pt-PT')===source.name.toLocaleLowerCase('pt-PT'))){
  say('fileCenterStatus','Já existe uma pasta com esse nome no destino.');return;
 }
 const previousParent=source.parent_id||null;
 say('fileCenterStatus','A mover a pasta “'+source.name+'”…');
 try{
  const {data,error}=await supabase.from('client_file_folders')
   .update({parent_id:target.id,updated_at:new Date().toISOString()})
   .eq('id',source.id).eq('client_id',clientId).is('deleted_at',null)
   .select('id,parent_id').maybeSingle();
  if(error||!data?.id)throw new Error(error?.message||'A base de dados não confirmou a alteração.');
  source.parent_id=data.parent_id;
  writeFileCenterCache(clientId);
  renderFileCenter();
  say('fileCenterStatus','A pasta “'+source.name+'” foi movida para “'+target.name+'”.');
 }catch(error){
  source.parent_id=previousParent;
  renderFileCenter();
  say('fileCenterStatus','Não foi possível mover a pasta: '+(error?.message||'erro desconhecido'));
 }
}
async function moveClientFileToFolder(fileId,folderId){
 const file=files.find(item=>String(item.id)===String(fileId));
 const folder=fileFolders.find(item=>String(item.id)===String(folderId));
 const clientId=fileFolderRoot();
 if(!file||!folder||!clientId||String(file.client_id)!==String(clientId)||String(folder.client_id)!==String(clientId)){
  say('fileCenterStatus','Não foi possível mover: o ficheiro e a pasta têm de pertencer ao mesmo cliente.');return;
 }
 if(String(file.folder_id||'')===String(folder.id)){
  say('fileCenterStatus','Este ficheiro já está nesta pasta.');return;
 }
 const previousFolder=file.folder_id||null;
 say('fileCenterStatus','A mover “'+file.name+'”…');
 try{
  const {data,error}=await supabase.from('client_file_documents')
   .update({folder_id:folder.id})
   .eq('id',file.id).eq('client_id',clientId).is('deleted_at',null)
   .select('id,folder_id').maybeSingle();
  if(error||!data?.id)throw new Error(error?.message||'A base de dados não confirmou a alteração.');
  file.folder_id=data.folder_id;
  writeFileCenterCache(clientId);
  renderFileCenter();
  say('fileCenterStatus','“'+file.name+'” foi movido para “'+folder.name+'”.');
 }catch(error){
  file.folder_id=previousFolder;
  renderFileCenter();
  say('fileCenterStatus','Não foi possível mover o ficheiro: '+(error?.message||'erro desconhecido'));
 }
}
async function registerClientFile({client_id,folder_id=null,storage_path,name,mimetype='application/octet-stream',size=0,created_by=user?.id}){
 const row={client_id,folder_id,storage_path,name,mimetype,size:Number(size)||0,created_by};
 const {data,error}=await supabase.from('client_file_documents').insert(row).select('id,client_id,folder_id,storage_path,name,mimetype,size,created_at').single();
 if(error||!data?.id){
  await supabase.storage.from(BUCKET).remove([storage_path]);
  throw new Error('O ficheiro foi enviado, mas não foi possível registar os seus dados: '+(error?.message||'resposta inválida'));
 }
 return data;
}
async function openClientFile(documentId){
 const file=files.find(item=>item.id===documentId);if(!file)return;
 const {data,error}=await supabase.storage.from(BUCKET).createSignedUrl(file.storage_path,120,{download:true});
 if(error||!data?.signedUrl){say('fileCenterStatus','Não foi possível abrir o ficheiro: '+(error?.message||'link não disponível'));return}
 window.open(data.signedUrl,'_blank','noopener');
}
async function deleteClientFile(documentId){
 const file=files.find(item=>item.id===documentId);if(!file)return;
 if(!confirm('Eliminar definitivamente "'+file.name+'"?'))return;
 const clientId=fileFolderRoot(),stamp=new Date().toISOString();
 const {data,error}=await supabase.from('client_file_documents').update({deleted_at:stamp}).eq('id',documentId).eq('client_id',clientId).is('deleted_at',null).select('id').maybeSingle();
 if(error||!data?.id){say('fileCenterStatus','Não foi possível marcar o ficheiro para eliminação: '+(error?.message||'registo não encontrado'));return}
 const {error:storageError}=await supabase.storage.from(BUCKET).remove([file.storage_path]);
 if(storageError){
  await supabase.from('client_file_documents').update({deleted_at:null}).eq('id',documentId).eq('client_id',clientId);
  say('fileCenterStatus','O ficheiro não foi eliminado do armazenamento: '+storageError.message);await loadFiles();return;
 }
 say('fileCenterStatus','Ficheiro eliminado.');await loadFiles();
}
async function renameClientFolder(folderId){
 const folder=fileFolders.find(item=>item.id===folderId);if(!folder)return;
 const name=prompt('Novo nome da pasta:',folder.name);if(name===null)return;
 const clean=name.trim();if(!fileFolderNameValid(clean)){say('fileCenterStatus','Nome inválido. Usa até 80 caracteres e evita caracteres especiais.');return}
 if(clean===folder.name)return;
 const {data,error}=await supabase.from('client_file_folders').update({name:clean,updated_at:new Date().toISOString()}).eq('id',folderId).eq('client_id',fileFolderRoot()).is('deleted_at',null).select('id,name').maybeSingle();
 if(error||!data?.id){say('fileCenterStatus','Não foi possível renomear a pasta: '+(error?.message||'registo não encontrado'));return}
 await loadFiles();
 if(!fileFolders.some(item=>item.id===folderId&&item.name===clean)){say('fileCenterStatus','A alteração não foi confirmada na listagem.');return}
 say('fileCenterStatus','Pasta renomeada com sucesso.');
}
async function deleteClientFolder(folderId){
 const folder=fileFolders.find(item=>String(item.id)===String(folderId));if(!folder)return;
 const clientId=fileFolderRoot();
 if(!clientId||String(folder.client_id)!==String(clientId)){say('fileCenterStatus','Pasta de outro cliente: operação bloqueada.');return}
 // Reúne a pasta e todas as descendentes antes de eliminar.
 const subtree=new Set([String(folder.id)]);
 let changed=true;
 while(changed){
  changed=false;
  for(const item of fileFolders){
   if(String(item.client_id)===String(clientId)&&item.parent_id&&subtree.has(String(item.parent_id))&&!subtree.has(String(item.id))){
    subtree.add(String(item.id));changed=true;
   }
  }
 }
 const subtreeFolders=fileFolders.filter(item=>subtree.has(String(item.id)));
 const subtreeFiles=files.filter(item=>String(item.client_id)===String(clientId)&&item.folder_id&&subtree.has(String(item.folder_id)));
 if(!confirm('Eliminar a pasta "'+folder.name+'" e todo o seu conteúdo? Serão eliminadas '+subtreeFolders.length+' pasta(s) e '+subtreeFiles.length+' ficheiro(s). Esta ação não pode ser desfeita.'))return;
 const stamp=new Date().toISOString(),folderIds=subtreeFolders.map(item=>item.id),fileIds=subtreeFiles.map(item=>item.id);
 say('fileCenterStatus','A eliminar a pasta e todo o conteúdo…');
 try{
  if(fileIds.length){
   const {data,error}=await supabase.from('client_file_documents').update({deleted_at:stamp}).eq('client_id',clientId).in('id',fileIds).is('deleted_at',null).select('id');
   if(error||data?.length!==fileIds.length)throw new Error(error?.message||'Nem todos os ficheiros foram marcados para eliminação.');
  }
  const {data:deletedFolders,error:folderError}=await supabase.from('client_file_folders').update({deleted_at:stamp,updated_at:stamp}).eq('client_id',clientId).in('id',folderIds).is('deleted_at',null).select('id');
  if(folderError||deletedFolders?.length!==folderIds.length)throw new Error(folderError?.message||'Nem todas as pastas foram marcadas para eliminação.');
  const paths=subtreeFiles.map(item=>item.storage_path).filter(Boolean);
  for(let index=0;index<paths.length;index+=100){
   const {error}=await supabase.storage.from(BUCKET).remove(paths.slice(index,index+100));
   if(error)throw new Error('Os registos foram marcados, mas o Storage não conseguiu remover todos os ficheiros: '+error.message);
  }
  if(subtree.has(String(currentFileFolder)))currentFileFolder=folder.parent_id||'';
  await loadFiles();
  say('fileCenterStatus','Pasta e conteúdo eliminados: '+subtreeFolders.length+' pasta(s) e '+subtreeFiles.length+' ficheiro(s).');
 }catch(error){
  // Reverte os marcadores de eliminação quando a operação falha antes da remoção física.
  await Promise.all([
   fileIds.length?supabase.from('client_file_documents').update({deleted_at:null}).eq('client_id',clientId).in('id',fileIds):Promise.resolve({}),
   folderIds.length?supabase.from('client_file_folders').update({deleted_at:null}).eq('client_id',clientId).in('id',folderIds):Promise.resolve({})
  ]);
  await loadFiles();
  say('fileCenterStatus','Não foi possível concluir a eliminação: '+(error?.message||'erro desconhecido'));
 }
}
async function removeFileFromFolder(documentId){
 const file=files.find(item=>String(item.id)===String(documentId)),clientId=fileFolderRoot();
 if(!file||!clientId||String(file.client_id)!==String(clientId)){say('fileCenterStatus','Ficheiro de outro cliente: operação bloqueada.');return}
 if(!file.folder_id){say('fileCenterStatus','Este ficheiro já está na raiz do cliente.');return}
 const {data,error}=await supabase.from('client_file_documents').update({folder_id:null}).eq('id',file.id).eq('client_id',clientId).is('deleted_at',null).select('id,folder_id').maybeSingle();
 if(error||!data?.id){say('fileCenterStatus','Não foi possível tirar o ficheiro da pasta: '+(error?.message||'registo não encontrado'));return}
 file.folder_id=null;writeFileCenterCache(clientId);renderFileCenter();say('fileCenterStatus','Ficheiro retirado da pasta e colocado na raiz.');
}
async function removeFolderFromParent(folderId){
 const folder=fileFolders.find(item=>String(item.id)===String(folderId)),clientId=fileFolderRoot();
 if(!folder||!clientId||String(folder.client_id)!==String(clientId)){say('fileCenterStatus','Pasta de outro cliente: operação bloqueada.');return}
 if(!folder.parent_id){say('fileCenterStatus','Esta pasta já está na raiz do cliente.');return}
 const {data,error}=await supabase.from('client_file_folders').update({parent_id:null,updated_at:new Date().toISOString()}).eq('id',folder.id).eq('client_id',clientId).is('deleted_at',null).select('id,parent_id').maybeSingle();
 if(error||!data?.id){say('fileCenterStatus','Não foi possível tirar a pasta da pasta-mãe: '+(error?.message||'registo não encontrado'));return}
 folder.parent_id=null;writeFileCenterCache(clientId);renderFileCenter();say('fileCenterStatus','Pasta retirada da pasta-mãe e colocada na raiz. O conteúdo manteve-se.');
}
function closeFileContextMenu(){if(fileContextMenu){fileContextMenu.remove();fileContextMenu=null}}
function showFileContextMenu(event,type,id){
 closeFileContextMenu();
 const menu=document.createElement('div');menu.className='file-context-menu';
 const item=type==='folder'?fileFolders.find(row=>String(row.id)===String(id)):files.find(row=>String(row.id)===String(id));
 const actions=type==='folder'?[['Abrir pasta',()=>{currentFileFolder=id;renderFileCenter()}],...(item?.parent_id?[['Tirar desta pasta',()=>removeFolderFromParent(id)]]:[]),['Renomear pasta',()=>renameClientFolder(id)],['Eliminar pasta e conteúdo',()=>deleteClientFolder(id),'danger']]:[...(item?.folder_id?[['Tirar desta pasta',()=>removeFileFromFolder(id)]]:[]),['Eliminar ficheiro',()=>deleteClientFile(id),'danger']];
 actions.forEach(([label,action,style])=>{const button=document.createElement('button');button.type='button';button.textContent=label;if(style)button.className=style;button.onclick=()=>{closeFileContextMenu();action()};menu.appendChild(button)});
 document.body.appendChild(menu);const x=Math.min(event.clientX,window.innerWidth-190),y=Math.min(event.clientY,window.innerHeight-90);menu.style.left=Math.max(6,x)+'px';menu.style.top=Math.max(6,y)+'px';fileContextMenu=menu;
}
function bindFileContextMenus(){
 ['fileFoldersList','fileDocumentsList'].forEach(id=>$(id)?.addEventListener('contextmenu',event=>{
  const folder=event.target.closest('[data-folder-id]'),file=event.target.closest('[data-file-id]');
  if(!folder&&!file)return;
  event.preventDefault();showFileContextMenu(event,folder?'folder':'file',folder?.dataset.folderId||file?.dataset.fileId);
 }));
 document.addEventListener('click',event=>{if(fileContextMenu&&!fileContextMenu.contains(event.target))closeFileContextMenu()});
 document.addEventListener('keydown',event=>{if(event.key==='Escape')closeFileContextMenu()});
}
function bindFileCenterControls(){
 // Clonar os controlos remove listeners antigos que ainda escreviam marcadores .vibe-folder no Storage.
 for(const id of ['fileFolderCreate','fileFolderBack','fileClientSelect']){
  const old=$(id);if(old){const fresh=old.cloneNode(true);old.replaceWith(fresh)}
 }
 $('fileFolderCreate')?.addEventListener('click',async()=>{
  const clientId=fileFolderRoot();if(!clientId){say('fileCenterStatus','Seleciona primeiro um cliente.');return}
  const name=prompt('Nome da nova pasta:');if(name===null)return;
  const clean=name.trim();if(!fileFolderNameValid(clean)){say('fileCenterStatus','Nome inválido. Usa até 80 caracteres e evita caracteres especiais.');return}
  const parentId=currentFileFolder||null;
  if(fileFolders.some(folder=>folder.client_id===clientId&&folder.parent_id===parentId&&folder.name.toLocaleLowerCase('pt-PT')===clean.toLocaleLowerCase('pt-PT'))){say('fileCenterStatus','Já existe uma pasta com esse nome nesta localização.');return}
  const button=$('fileFolderCreate');button.disabled=true;
  try{
   const {data,error}=await supabase.from('client_file_folders').insert({client_id:clientId,parent_id:parentId,name:clean,created_by:user.id}).select('id,client_id,parent_id,name').single();
   if(error||!data?.id)throw new Error(error?.message||'A base de dados não confirmou a criação.');
   const refreshed=await loadFiles();
   if(!refreshed||!fileFolders.some(folder=>folder.id===data.id&&folder.client_id===clientId))throw new Error(fileCenterError||'A pasta foi gravada, mas não apareceu na listagem atualizada.');
   say('fileCenterStatus','Pasta criada e confirmada.');
  }catch(error){say('fileCenterStatus','Não foi possível criar a pasta: '+error.message)}
  finally{button.disabled=false}
 });
 $('fileFolderBack')?.addEventListener('click',()=>{
  if(!currentFileFolder)return;
  const current=fileFolders.find(folder=>folder.id===currentFileFolder);
  currentFileFolder=current?.parent_id||'';renderFileCenter();
 });
 $('fileClientSelect')?.addEventListener('change',async()=>{currentFileFolder='';await loadFiles()});
 bindFileContextMenus();
}
$('uploadFileBtn').onclick=async()=>{
 const input=$('fileInput'),chosen=Array.from(input?.files||[]);
 if(!chosen.length){say('fileCenterStatus','Seleciona pelo menos um ficheiro.');return}
 if(chosen.some(file=>file.size>50*1024*1024)){say('fileCenterStatus','Cada ficheiro pode ter no máximo 50 MB.');return}
 const clientId=fileFolderRoot();if(!clientId){say('fileCenterStatus','Seleciona o cliente antes de enviar ficheiros.');return}
 const folderId=currentFileFolder||null,button=$('uploadFileBtn');button.disabled=true;button.textContent='A enviar…';let uploaded=0;
 try{
  for(const file of chosen){
   const safeName=file.name.normalize('NFKD').replace(/[^\\w.-]+/g,'_');
   const path=clientId+'/'+(folderId||'root')+'/'+crypto.randomUUID()+'-'+safeName;
   const {data:stored,error}=await supabase.storage.from(BUCKET).upload(path,file,{upsert:false,contentType:file.type||'application/octet-stream'});
   if(error||!stored?.path)throw new Error('Não foi possível enviar '+file.name+': '+(error?.message||'o Storage não confirmou o objeto'));
   await registerClientFile({client_id:clientId,folder_id:folderId,storage_path:path,name:file.name,mimetype:file.type||'application/octet-stream',size:file.size,created_by:user.id});
   uploaded++;
   await supabase.rpc('log_vibe_file_upload',{p_client_id:clientId,p_file_path:path});
  }
  input.value='';const refreshed=await loadFiles();if(!refreshed)throw new Error(fileCenterError);
  say('fileCenterStatus',uploaded+' ficheiro(s) enviados e confirmados.');
 }catch(error){say('fileCenterStatus','Envio incompleto: '+error.message);await loadFiles()}
 finally{button.disabled=false;button.innerHTML='<i data-lucide="upload"></i> Upload de ficheiros';window.lucide?.createIcons()}
};
bindFileCenterControls();

function fileCustomerProfiles(){
 const rows=window.vibePortalState?.getProfiles?.()||[];
 return (Array.isArray(rows)?rows:[]).filter(profile=>profile&&profile.id&&String(profile.id)!=='bafc9688-be59-40ef-984f-59bedc9757aa'&&String(profile.email||'').toLowerCase()!=='vibedigital.suport@gmail.com');
}

/* A lista é sempre reconstruída a partir da tabela profiles no Supabase.
   Assim inclui contas existentes e novas contas sem depender de um array antigo. */
function renderFileClientPicker(){
 const picker=document.getElementById('fileClientPicker');
 const select=document.getElementById('fileClientSelect');
 const status=document.getElementById('fileClientPickerStatus');
 if(!picker||!select||!status)return;
 const allowed=window.vibePortalState?.canManageFiles?.()===true;
 picker.hidden=!allowed;
 picker.classList.toggle('hidden',!allowed);
 if(!allowed)return;
 // Usa imediatamente os perfis que loadData já carregou do Supabase.
 // Não faz uma segunda consulta que deixe o seletor preso em "A carregar".
 const previous=select.value;
 const clients=fileCustomerProfiles();
 select.innerHTML='<option value="">Seleciona um cliente</option>'+clients.map(profile=>'<option value="'+escapeHtml(profile.id)+'">'+escapeHtml(profile.full_name||profile.email||'Cliente')+' — '+escapeHtml(profile.email||'')+'</option>').join('');
 const selected=clients.some(profile=>String(profile.id)===String(previous))?previous:(clients[0]?.id||'');
 select.value=selected;
 select.disabled=clients.length===0;
 status.textContent=fileClientLoadError?'Não foi possível carregar os clientes: '+fileClientLoadError:clients.length?clients.length+' cliente(s) carregado(s).':'Não existem contas de cliente disponíveis.';
 let retry=status.parentElement?.querySelector('[data-retry-client-list]');
 if(fileClientLoadError&&!retry){retry=document.createElement('button');retry.type='button';retry.dataset.retryClientList='true';retry.className='secondary small';retry.textContent='Tentar novamente';retry.style.marginTop='8px';retry.addEventListener('click',()=>{retry.disabled=true;retry.textContent='A tentar…';window.vibePortalState?.reloadClients?.().finally(()=>{retry.disabled=false;retry.textContent='Tentar novamente'})});status.parentElement.appendChild(retry)}
 if(!fileClientLoadError&&retry)retry.remove();
}

window.vibePortalBridge={getSupabase:()=>supabase,getUser:()=>user,getIsAdmin:()=>isAdmin,getIsClientUI:()=>isClientUI(),getActiveClientId:()=>activeClientId(),getProfiles:()=>profiles,getProjects:()=>projects,refresh:()=>loadData()};
})();

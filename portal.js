(() => {
'use strict';
const BUCKET='vibe-client-files';
const $=id=>document.getElementById(id);
let supabase=null,user=null,isAdmin=false,projects=[],posts=[],profiles=[],requests=[],projectRequests=[],activity=[],files=[],projectNotifications=[],clientPlanRequests=[],chatMessages=[],chatFavorites=[],activeChatClientId=null,chatHoldTimer=null,mode='login';
let realtimeChannel=null,refreshInterval=null,liveRefreshTimeout=null,dataRefreshInProgress=false,dataRefreshQueued=false,visibilityRefreshBound=false;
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
const navItems=()=>isAdmin?[['overview','⌂','Visão geral'],['projects','▦','Projetos'],['archived','▣','Arquivados / Terminados'],['project-requests','◉','Pedidos de projetos'],['deliveries','⇧','Entregas'],['content','▤','Conteúdos'],['clients','♙','Clientes'],['chat','✉','Chat'],['requests','✉','Pedidos'],['rejected','⊘','Recusados'],['files','▧','Ficheiros'],['settings','⚙','Definições']]:[['overview','⌂','Visão geral'],['projects','▦','Projetos'],['plans','◇','Planos'],['chat','✉','Chat'],['notifications','♧','Notificações'],['content','▤','Conteúdos'],['approvals','✓','Aprovações'],['files','▧','Materiais'],['settings','⚙','Definições']];
function say(id,msg){if($(id))$(id).textContent=msg}
async function setAuthenticatedUser(authUser){user=authUser;const {data,error}=await supabase.rpc('is_vibe_admin');if(error)throw error;isAdmin=data===true}
function escapeHtml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function switchAuth(next){mode=next;$('loginTab').classList.toggle('active',mode==='login');$('signupTab').classList.toggle('active',mode==='signup');$('nameField').classList.toggle('hidden',mode!=='signup');$('authSubmit').textContent=mode==='login'?'Entrar na minha área ↗':'Criar a minha conta ↗';$('authPassword').autocomplete=mode==='login'?'current-password':'new-password';say('authStatus','')}
$('loginTab').onclick=()=>switchAuth('login');$('signupTab').onclick=()=>switchAuth('signup');
$('togglePassword').onclick=()=>{const input=$('authPassword'),show=input.type==='password';input.type=show?'text':'password';$('togglePassword').textContent=show?'◉':'◎';$('togglePassword').setAttribute('aria-label',show?'Ocultar palavra-passe':'Mostrar palavra-passe');$('togglePassword').setAttribute('aria-pressed',String(show));$('togglePassword').title=show?'Ocultar palavra-passe':'Mostrar palavra-passe'};
function showApp(){
 if(redirectAfterLogin())return;
 $('authView').classList.add('hidden');$('appView').classList.remove('hidden');document.querySelectorAll('.admin-only').forEach(el=>el.classList.toggle('hidden',!isAdmin));document.querySelectorAll('.client-only').forEach(el=>el.classList.toggle('hidden',isAdmin));
 $('avatar').textContent=(user.email||'V').slice(0,1).toUpperCase();
 $('userName').textContent=user.user_metadata?.full_name||user.email.split('@')[0];
 $('userRole').textContent=isAdmin?'Administrador':'Área de cliente';
 $('settingsEmail').textContent=user.email;$('settingsRole').textContent=isAdmin?'Administrador':'Cliente';
 $('welcomeLabel').textContent=isAdmin?'PAINEL DE ADMINISTRAÇÃO':'ÁREA DE CLIENTE';
 $('welcomeTitle').textContent=isAdmin?'Olá, Jorge.':'Olá, '+(user.user_metadata?.full_name||'vamos a isso')+'.';
 $('welcomeText').textContent=isAdmin?'Aqui está a visão geral da Vibe Digital.':'Aqui tens tudo o que precisas para acompanhar o teu projeto.';
 $('today').textContent=new Intl.DateTimeFormat('pt-PT',{dateStyle:'full'}).format(new Date());
 renderNav();const requestedPanel=new URLSearchParams(window.location.search).get('view');if(requestedPanel&&['notifications','plans','chat'].includes(requestedPanel)&&(!isAdmin||requestedPanel==='chat'))openView(requestedPanel);const globalSearch=$('globalClientSearch');if(globalSearch&&!globalSearch.dataset.bound){globalSearch.dataset.bound='1';globalSearch.addEventListener('input',()=>{openView('clients');renderClients()})}loadData();startLiveUpdates();
}
function renderNav(){const nav=navItems(),html=nav.map(([id,ico,label],i)=>'<button class="side-link '+(i===0?'active':'')+'" data-view="'+id+'"><span>'+ico+'</span>'+label+'</button>').join('');$('sideNav').innerHTML=html;$('mobileNav').innerHTML=html;document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>openView(b.dataset.view))}
function openView(id){document.querySelectorAll('.section-view').forEach(v=>v.classList.remove('active'));$('view-'+id)?.classList.add('active');document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===id));if(id==='deliveries'&&typeof renderDeliveryClients==='function')renderDeliveryClients();if(id==='notifications'&&!isAdmin)refreshPushButton();}
function statusTag(status){let c=status==='Concluído'||status==='Aprovado'||status==='Publicado'?'':status==='A aguardar cliente'||status==='Em revisão'||status==='Novo'?'orange':'blue';return '<span class="tag '+c+'">'+escapeHtml(status||'Em preparação')+'</span>'}
async function loadData(){
 if(!supabase)return;
 if(dataRefreshInProgress){dataRefreshQueued=true;return}
 dataRefreshInProgress=true;
 try{
  const [p,q,cl,req,pr,act,pn,planReq,chats,favorites]=await Promise.all([
   supabase.from('projects').select('*').order('created_at',{ascending:false}),
   supabase.from('content_posts').select('*').order('created_at',{ascending:false}),
   isAdmin?supabase.from('profiles').select('*').order('created_at',{ascending:false}):Promise.resolve({data:[]}),
   isAdmin?supabase.from('contact_requests').select('*').order('created_at',{ascending:false}):Promise.resolve({data:[]}),
   supabase.from('project_requests').select('*').order('created_at',{ascending:false}),
   supabase.from('activity_logs').select('*').order('created_at',{ascending:false}).limit(12),
   !isAdmin?supabase.from('project_notifications').select('*').order('created_at',{ascending:false}).limit(50):Promise.resolve({data:[]}),
   supabase.from('client_plan_requests').select('*').order('created_at',{ascending:false}),
   supabase.from('chat_messages').select('*').order('created_at',{ascending:true}).limit(1000),
   supabase.from('chat_favorites').select('*')
  ]);
  for(const [label,result] of [['projetos',p],['conteúdos',q],['clientes',cl],['pedidos de contacto',req],['pedidos de projetos',pr],['atividade',act],['notificações',pn],['pedidos de planos',planReq],['conversas',chats],['favoritos',favorites]])if(result?.error)console.warn('Erro ao carregar '+label,result.error);
  projects=p.data||[];posts=q.data||[];profiles=cl.data||[];requests=req.data||[];projectRequests=pr.data||[];activity=act.data||[];projectNotifications=pn.data||[];clientPlanRequests=planReq.data||[];chatMessages=chats.data||[];chatFavorites=favorites.data||[];
  await loadFiles();
  renderData();
 }catch(error){
  console.warn('Não foi possível atualizar o painel:',error);
 }finally{
  dataRefreshInProgress=false;
  if(dataRefreshQueued){dataRefreshQueued=false;window.setTimeout(loadData,250)}
 }
}
async function loadFiles(){
 files=[];
 const folders=isAdmin?customerProfiles().map(x=>x.id):[user.id];
 for(const folder of folders){const {data,error}=await supabase.storage.from(BUCKET).list(folder,{limit:100,sortBy:{column:'created_at',order:'desc'}});if(!error&&data)for(const f of data){if(f.name&&f.id)files.push({name:f.name,path:folder+'/'+f.name,created_at:f.created_at,metadata:f.metadata,client_id:folder})}}
}
function customerProfiles(){return profiles.filter(p=>String(p.id)!==String(user?.id))}
function findClientProjectRequests(profile){
 return projectRequests
  .filter(r=>String(r.client_id||'')===String(profile.id))
  .sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
}
function renderClients(){
 const query=$('globalClientSearch')?.value.trim().toLocaleLowerCase('pt-PT')||'';
 const accounts=customerProfiles();
 const matches=accounts.filter(c=>[c.full_name,c.email].some(v=>String(v||'').toLocaleLowerCase('pt-PT').includes(query)));
 $('allClients').innerHTML=!accounts.length?'<div class="empty">Ainda não existem contas de cliente. A conta de administração não aparece nesta lista.</div>':!matches.length?'<div class="empty">Não foram encontrados clientes com esse nome ou email.</div>':'<div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Email</th><th>Conta criada</th><th>Pedido de projeto</th><th></th></tr></thead><tbody>'+matches.map(c=>{
  const clientRequests=findClientProjectRequests(c),latest=clientRequests[0];
  const requestCell=latest
   ? '<b>'+escapeHtml(latest.title)+'</b><small style="display:block;color:#91a0b0">'+(latest.request_type==='Subprojeto'?'Subprojeto':'Projeto novo')+' · '+statusTag(latest.decision_status)+(clientRequests.length>1?' · +'+(clientRequests.length-1)+' pedido(s)':'')+'</small>'
   : '<span class="tag orange">Sem pedido de projeto</span>';
  return '<tr class="client-row" data-client-row="'+escapeHtml(c.id)+'" title="Faz duplo clique para abrir os formulários de projeto do cliente"><td><b>'+escapeHtml(c.full_name||'Cliente')+'</b></td><td>'+escapeHtml(c.email)+'</td><td>'+new Date(c.created_at).toLocaleDateString('pt-PT')+'</td><td>'+requestCell+'</td><td><button class="action" data-client-detail="'+escapeHtml(c.id)+'" type="button">Ver dados</button></td></tr>';
 }).join('')+'</tbody></table></div>';
 document.querySelectorAll('[data-client-row]').forEach(row=>row.ondblclick=()=>openClientDetails(row.dataset.clientRow));
 document.querySelectorAll('[data-client-detail]').forEach(button=>button.onclick=()=>openClientDetails(button.dataset.clientDetail));
}
function projectParent(project){return projects.find(p=>p.id===project.parent_project_id)||null}
function renderProjectsTable(){
 if(!projects.length)return '<div class="empty">Ainda não existem projetos aprovados ou em espera.</div>';
 const ordered=projects.slice().sort((a,b)=>{
  const aRoot=a.parent_project_id?1:0,bRoot=b.parent_project_id?1:0;
  if(aRoot!==bRoot)return aRoot-bRoot;
  return new Date(a.created_at)-new Date(b.created_at);
 });
 return '<div class="table-wrap"><table><thead><tr><th>Projeto</th><th>Tipo</th><th>Estado</th><th>Descrição</th></tr></thead><tbody>'+
 ordered.map(p=>{const parent=projectParent(p);return '<tr><td><b>'+(parent?'↳ ':'')+escapeHtml(p.title)+'</b></td><td>'+(parent?'Subprojeto de '+escapeHtml(parent.title):'Projeto principal')+'</td><td>'+statusTag(p.status)+'</td><td>'+escapeHtml(p.description||'—').replace(/\n/g,'<br>')+'</td></tr>'}).join('')+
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
 if(!projectRequests.length){container.className='empty';container.textContent='Ainda não existem pedidos de projetos.';return}
 container.className='';
 container.innerHTML='<div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Pedido</th><th>Tipo</th><th>Data</th><th>Estado</th><th></th></tr></thead><tbody>'+
 projectRequests.map(r=>{const profile=profiles.find(p=>p.id===r.client_id);const parent=projects.find(p=>p.id===r.parent_project_id);return '<tr><td><b>'+escapeHtml(profile?.full_name||'Cliente')+'</b><small style="display:block;color:#91a0b0">'+escapeHtml(profile?.email||'')+'</small></td><td><b>'+escapeHtml(r.title)+'</b><small style="display:block;color:#91a0b0">'+escapeHtml(r.service)+' · '+(r.is_monthly?'Plano mensal':'Projeto pontual')+'</small></td><td>'+(r.request_type==='Subprojeto'?'Subprojeto de '+escapeHtml(parent?.title||'projeto'):'Projeto novo')+'</td><td>'+new Date(r.created_at).toLocaleDateString('pt-PT')+'</td><td>'+statusTag(r.decision_status)+'</td><td><button class="action" type="button" data-project-request-detail="'+r.id+'">Ver pedido</button></td></tr>'}).join('')+
 '</tbody></table></div>';
 document.querySelectorAll('[data-project-request-detail]').forEach(b=>b.onclick=()=>openProjectRequestDetails(b.dataset.projectRequestDetail));
}
function renderData(){
 const pending=posts.filter(p=>p.status==='Em revisão').length;
 const stats=isAdmin?[[ 'Clientes',customerProfiles().length,'Contas registadas','♙'],['Projetos',projects.length,'Projetos acompanhados','▦'],['Conteúdos',posts.length,'Publicações planeadas','▤'],['Pedidos',requests.filter(r=>(r.decision_status||'Pendente')==='Pendente').length+projectRequests.filter(r=>r.decision_status==='Pendente').length,'Por analisar','✉']]:[['Projetos',projects.length,'Projetos associados','▦'],['Pedidos',projectRequests.filter(r=>r.decision_status==='Pendente').length,'A aguardar decisão','◉'],['Aprovações',pending,'A aguardar a tua resposta','✓'],['Concluídos',projects.filter(p=>p.status==='Concluído').length,'Etapas concluídas','✦']];
 $('stats').innerHTML=stats.map(s=>'<article class="stat"><div class="stat-top"><span>'+s[0]+'</span><span class="stat-icon">'+s[3]+'</span></div><strong>'+s[1]+'</strong><small>'+s[2]+'</small></article>').join('');
 $('projectList').innerHTML=projects.length?projects.slice(0,5).map(p=>'<div class="item"><div><b>'+escapeHtml(p.title)+'</b><small>'+escapeHtml(p.description||'Projeto Vibe Digital')+'</small></div>'+statusTag(p.status)+'</div>').join(''):'<div class="empty">Ainda não existem projetos associados.</div>';
 $('recentPosts').innerHTML=posts.length?posts.slice(0,5).map(p=>'<div class="item"><div><b>'+escapeHtml(p.title)+'</b><small>'+escapeHtml(p.platform)+' · '+(p.publish_date?new Date(p.publish_date+'T12:00:00').toLocaleDateString('pt-PT'):'Data por definir')+'</small></div>'+statusTag(p.status)+'</div>').join(''):'<div class="empty">Ainda não existem conteúdos.</div>';
 $('allProjects').innerHTML=renderProjectsTable();
 $('allPosts').innerHTML=posts.length?'<div class="table-wrap"><table><thead><tr><th>Conteúdo</th><th>Plataforma</th><th>Publicação</th><th>Estado</th><th></th></tr></thead><tbody>'+posts.map(p=>'<tr><td><b>'+escapeHtml(p.title)+'</b></td><td>'+escapeHtml(p.platform)+'</td><td>'+(p.publish_date?new Date(p.publish_date+'T12:00:00').toLocaleDateString('pt-PT'):'—')+'</td><td>'+statusTag(p.status)+'</td><td>'+(isAdmin?'':'<button class="action" data-approve="'+p.id+'" data-decision="Aprovado">Aprovar</button> <button class="action" data-approve="'+p.id+'" data-decision="Alterações pedidas">Pedir alterações</button>')+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty">Ainda não existem conteúdos.</div>';
 renderClients();
 renderClientProjectRequests();
 renderAdminProjectRequests();
 const pendingPosts=posts.filter(p=>p.status==='Em revisão');
 $('approvalList').innerHTML=pendingPosts.length?pendingPosts.map(p=>'<div class="item"><div><b>'+escapeHtml(p.title)+'</b><small>'+escapeHtml(p.platform)+'</small></div><div><button class="action" data-approve="'+p.id+'" data-decision="Aprovado">Aprovar</button> <button class="action" data-approve="'+p.id+'" data-decision="Alterações pedidas">Pedir alterações</button></div></div>').join(''):'<div class="empty">Não tens conteúdos pendentes de aprovação.</div>';
 $('quickActions').innerHTML=(isAdmin?[['▦','Ver projetos','projects'],['◉','Pedidos de projetos','project-requests'],['⇧','Entregar materiais','deliveries'],['▤','Adicionar conteúdo','post']]:[['＋','Novo projeto','new-project-request'],['✓','Ver aprovações','approvals'],['▧','Ver materiais','files']]).map(x=>'<button '+(x[2]==='project'||x[2]==='post'?'data-modal="'+x[2]+'"':'data-view="'+x[2]+'"')+'><span>'+x[0]+'</span>'+x[1]+'</button>').join('');
 document.querySelectorAll('[data-modal]').forEach(b=>b.onclick=()=>openModal(b.dataset.modal));
 const newProjectButton=$('newProjectRequestBtn');if(newProjectButton)newProjectButton.onclick=()=>openProjectRequestModal('Projeto novo');
  const newSubprojectButton=$('newSubprojectRequestBtn');if(newSubprojectButton)newSubprojectButton.onclick=()=>openProjectRequestModal('Subprojeto');
 document.querySelectorAll('[data-view="new-project-request"]').forEach(b=>b.onclick=()=>openProjectRequestModal('Projeto novo'));
 document.querySelectorAll('[data-approve]').forEach(b=>b.onclick=()=>approvePost(b.dataset.approve,b.dataset.decision));
 $('activityList').className=activity.length?'':'empty';
 $('activityList').innerHTML=activity.length?activity.map(a=>'<div class="item"><div><b>'+escapeHtml(a.description)+'</b><small>'+new Date(a.created_at).toLocaleString('pt-PT')+'</small></div></div>').join(''):'Ainda não existem atualizações.';
 const activeRequests=requests.filter(r=>(r.decision_status||'Pendente')!=='Recusado');
 const rejectedRequests=requests.filter(r=>r.decision_status==='Recusado');
 const requestRows=rows=>rows.length?'<div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Projeto / marca</th><th>Serviço</th><th>Data</th><th>Decisão</th><th></th></tr></thead><tbody>'+rows.map(r=>'<tr><td class="request-client-cell" data-request-client="'+r.id+'" title="Clica duas vezes para abrir os dados do pedido" style="cursor:pointer"><b>'+escapeHtml(r.name)+'</b><br>'+escapeHtml(r.email)+'</td><td>'+escapeHtml(r.business||'—')+'</td><td>'+escapeHtml(r.service||'—')+'</td><td>'+new Date(r.created_at).toLocaleDateString('pt-PT')+'</td><td>'+statusTag(r.decision_status||'Pendente')+'</td><td><button class="action" data-request-detail="'+r.id+'">Ver pedido</button></td></tr>').join('')+'</tbody></table></div>':'<div class="empty">Não existem pedidos nesta secção.</div>';
 $('requestsList').className='';$('requestsList').innerHTML=requestRows(activeRequests);
 $('rejectedList').className='';$('rejectedList').innerHTML=requestRows(rejectedRequests);
 document.querySelectorAll('[data-request-detail]').forEach(b=>b.onclick=()=>openRequestDetails(b.dataset.requestDetail));
 document.querySelectorAll('[data-request-client]').forEach(cell=>cell.ondblclick=()=>openRequestDetails(cell.dataset.requestClient));
 const clientSelect=$('fileClientSelect');if(clientSelect){clientSelect.innerHTML='<option value="">Seleciona um cliente</option>'+customerProfiles().map(p=>'<option value="'+p.id+'">'+escapeHtml(p.full_name||p.email)+' — '+escapeHtml(p.email)+'</option>').join('');clientSelect.classList.toggle('hidden',!isAdmin)}
 $('filesList').className=files.length?'':'empty';
 $('filesList').innerHTML=files.length?files.map(f=>'<div class="file-row"><div><b>'+escapeHtml(f.name)+'</b><small style="display:block;color:#91a0b0">'+(isAdmin?'Cliente: '+escapeHtml(profiles.find(p=>p.id===f.client_id)?.full_name||profiles.find(p=>p.id===f.client_id)?.email||'')+' · ':'')+new Date(f.created_at||Date.now()).toLocaleDateString('pt-PT')+'</small></div><a href="#" data-file="'+escapeHtml(f.path)+'">Abrir ficheiro ↗</a></div>').join(''):'Ainda não existem ficheiros.';
 document.querySelectorAll('[data-file]').forEach(a=>a.onclick=async e=>{e.preventDefault();const {data,error}=await supabase.storage.from(BUCKET).createSignedUrl(a.dataset.file,60);if(error){alert('Não foi possível abrir o ficheiro: '+error.message);return}window.open(data.signedUrl,'_blank','noopener')});
}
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
 $('requestDecisionActions').classList.toggle('hidden',r.decision_status==='Recusado'||r.decision_status==='Aceite');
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
function openModal(type){$('modalBack').classList.remove('hidden');$('modalTitle').textContent=type==='project'?'Criar novo projeto':'Adicionar conteúdo';const clientOptions=customerProfiles().map(p=>'<option value="'+p.id+'">'+escapeHtml(p.full_name||p.email)+' — '+escapeHtml(p.email)+'</option>').join('');$('modalFields').innerHTML=(type==='project'?'<div class="field"><label>Cliente</label><select name="client_id" required>'+clientOptions+'</select></div><div class="field"><label>Nome do projeto</label><input name="title" required placeholder="Ex.: Gestão de Instagram"></div><div class="field"><label>Descrição</label><textarea name="description"></textarea></div><div class="field"><label>Estado</label><select name="status"><option>Em preparação</option><option>Em curso</option><option>A aguardar cliente</option><option>Concluído</option></select></div>':'<div class="field"><label>Cliente</label><select name="client_id" required>'+clientOptions+'</select></div><div class="field"><label>Projeto (opcional)</label><select name="project_id"><option value="">Sem projeto associado</option>'+projects.map(p=>'<option value="'+p.id+'">'+escapeHtml(p.title)+'</option>').join('')+'</select></div><div class="field"><label>Título do conteúdo</label><input name="title" required placeholder="Ex.: Publicação de apresentação"></div><div class="field"><label>Plataforma</label><select name="platform"><option>Instagram</option><option>Facebook</option><option>TikTok</option><option>LinkedIn</option></select></div><div class="field"><label>Data prevista</label><input name="publish_date" type="date"></div><div class="field"><label>Legenda / notas</label><textarea name="caption"></textarea></div><div class="field"><label>Estado</label><select name="status"><option>Em preparação</option><option>Em revisão</option><option>Aprovado</option><option>Publicado</option></select></div>');$('dataForm').dataset.type=type}
$('modalCancel').onclick=()=>$('modalBack').classList.add('hidden');$('modalBack').onclick=e=>{if(e.target===$('modalBack'))$('modalBack').classList.add('hidden')};
$('dataForm').onsubmit=async e=>{e.preventDefault();const type=e.currentTarget.dataset.type,values=Object.fromEntries(new FormData(e.currentTarget).entries());if(!values.project_id)delete values.project_id;const result=await supabase.from(type==='project'?'projects':'content_posts').insert(values);if(result.error){say('modalStatus',result.error.message);return}$('modalBack').classList.add('hidden');await loadData()};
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
 $('requestDecisionActions').classList.toggle('hidden',r.decision_status==='Recusado');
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
$('uploadFileBtn').onclick=async()=>{const file=$('fileInput').files[0];if(!file){alert('Escolhe primeiro um ficheiro.');return}if(file.size>50*1024*1024){alert('O ficheiro ultrapassa o limite de 50 MB.');return}const clientId=isAdmin?$('fileClientSelect').value:user.id;if(!clientId){alert('Seleciona o cliente a quem pertence o ficheiro.');return}const safeName=file.name.normalize('NFKD').replace(/[^\w.-]+/g,'_');const path=clientId+'/'+Date.now()+'-'+safeName;$('uploadFileBtn').disabled=true;$('uploadFileBtn').textContent='A enviar…';const {error}=await supabase.storage.from(BUCKET).upload(path,file,{upsert:false,contentType:file.type||'application/octet-stream'});$('uploadFileBtn').disabled=false;$('uploadFileBtn').textContent='Enviar ficheiro';if(error){alert('Não foi possível enviar: '+error.message);return}const activityResult=await supabase.rpc('log_vibe_file_upload',{p_client_id:clientId,p_file_path:path});if(activityResult.error)console.warn('O ficheiro foi enviado, mas não foi possível registar a atividade:',activityResult.error);$('fileInput').value='';await loadData();alert('Ficheiro enviado com sucesso.')};
$('logoutBtn').onclick=async()=>{await supabase.auth.signOut();location.reload()};
$('authForm').onsubmit=async e=>{e.preventDefault();if(!supabase){say('authStatus','A área reservada ainda não está ligada ao Supabase.');return}const email=$('authEmail').value.trim(),password=$('authPassword').value,btn=$('authSubmit');btn.disabled=true;btn.textContent='A processar…';try{let result;if(mode==='signup')result=await supabase.auth.signUp({email,password,options:{data:{full_name:$('fullName').value.trim()}}});else result=await supabase.auth.signInWithPassword({email,password});if(result.error)throw result.error;if(mode==='signup'&&!result.data.session){say('authStatus','A conta foi criada, mas o Supabase ainda está a exigir confirmação por email. Desativa «Confirm email» nas definições de autenticação para permitir entrada imediata.');}else if(result.data.user){await setAuthenticatedUser(result.data.user);showApp()}}catch(err){say('authStatus',err.message||'Não foi possível autenticar.')}finally{btn.disabled=false;btn.textContent=mode==='login'?'Entrar na minha área ↗':'Criar a minha conta ↗'}};
$('googleSignIn').onclick=async()=>{if(!supabase){say('authStatus','A área reservada ainda não está ligada ao Supabase.');return}const btn=$('googleSignIn');btn.disabled=true;btn.textContent='A ligar ao Google…';const {error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:window.location.origin+window.location.pathname}});if(error){say('authStatus','Não foi possível iniciar sessão com Google: '+error.message);btn.disabled=false;btn.innerHTML='<span class="google-g">G</span>Continuar com Google'}};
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
   ? '<td><div class="project-actions"><button class="action" type="button" data-project-deliver="'+p.id+'">Entregue</button><button class="action" type="button" data-project-archive="'+p.id+'">Arquivar</button></div></td>'
   : '';
  return '<tr><td><b>'+(parent?'↳ ':'')+escapeHtml(p.title)+'</b></td><td>'+(parent?'Subprojeto de '+escapeHtml(parent.title):'Projeto principal')+'</td><td>'+statusTag(modality)+'</td><td>'+statusTag(displayStatus)+'</td><td>'+escapeHtml(p.description||'—').replace(/\n/g,'<br>')+'</td><td><button class="action" type="button" data-project-materials="'+p.id+'">Ver materiais</button></td>'+actions+'</tr>';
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
 box.innerHTML=files.map(f=>'<div class="file-row"><div><b>'+escapeHtml(f.name)+'</b><small style="display:block;color:#91a0b0">'+new Date(f.created_at||Date.now()).toLocaleDateString('pt-PT')+' · '+(f.metadata?.mimetype?.startsWith('video/')?'Vídeo':f.metadata?.mimetype?.startsWith('image/')?'Imagem':'Ficheiro')+'</small></div><a href="#" data-project-file="'+escapeHtml(folder+'/'+f.name)+'">Abrir ↗</a></div>').join('');
 box.querySelectorAll('[data-project-file]').forEach(a=>a.onclick=async e=>{e.preventDefault();const {data,error}=await supabase.storage.from(BUCKET).createSignedUrl(a.dataset.projectFile,60);if(error){$('projectMaterialsStatus').textContent='Não foi possível abrir: '+error.message;return}window.open(data.signedUrl,'_blank','noopener')});
}
$('projectMaterialsClose').onclick=()=>$('projectMaterialsBack').classList.add('hidden');
$('projectMaterialsBack').onclick=e=>{if(e.target===$('projectMaterialsBack'))$('projectMaterialsBack').classList.add('hidden')};
$('projectMaterialsUploadBtn').onclick=async()=>{
 const project=projects.find(p=>p.id===activeMaterialsProjectId),input=$('projectMaterialsInput');
 if(!isAdmin||!project||!input.files.length)return;
 const chosen=Array.from(input.files);
 if(chosen.some(f=>f.size>50*1024*1024)){say('projectMaterialsStatus','Cada ficheiro tem de ter no máximo 50 MB.');return}
 const btn=$('projectMaterialsUploadBtn');btn.disabled=true;btn.textContent='A enviar…';
 for(const file of chosen){
  const safe=file.name.normalize('NFKD').replace(/[^\w.-]+/g,'_');
  const path=project.client_id+'/'+project.id+'/'+Date.now()+'-'+safe;
  const {error}=await supabase.storage.from(BUCKET).upload(path,file,{upsert:false,contentType:file.type||'application/octet-stream'});
  if(error){say('projectMaterialsStatus','Erro ao enviar '+file.name+': '+error.message);btn.disabled=false;btn.textContent='Enviar materiais';return}
  await supabase.rpc('log_vibe_file_upload',{p_client_id:project.client_id,p_file_path:path});
  await sendProjectNotification(project,path);
 }
 btn.disabled=false;btn.textContent='Enviar materiais';input.value='';
 say('projectMaterialsStatus','Materiais enviados com sucesso.');
 await refreshProjectMaterials();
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
   const {error}=await supabase.storage.from(BUCKET).upload(path,file,{upsert:false,contentType:mime});
   if(error)throw new Error('Erro ao enviar '+file.name+': '+error.message);
   uploaded++;
   try{await supabase.rpc('log_vibe_file_upload',{p_client_id:project.client_id,p_file_path:path});}catch(_){}
   await sendProjectNotification(project,path);
  }
  input.value='';
  say('deliveryStatus',uploaded+' ficheiro(s) enviado(s) para '+project.title+'. O cliente já os pode consultar em Projetos → Ver materiais.');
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
 if(!button||!user||isAdmin)return;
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
  return '<tr><td><b>'+escapeHtml(client?.full_name||'Cliente')+'</b><small style="display:block;color:#91a0b0">'+escapeHtml(client?.email||'')+'</small></td><td><b>'+escapeHtml(p.title)+'</b></td><td>'+(parent?'Subprojeto de '+escapeHtml(parent.title):'Projeto principal')+'</td><td>'+statusTag(label)+'</td><td>'+new Date(date).toLocaleDateString('pt-PT')+'</td><td><div class="project-actions"><button class="action" type="button" data-project-materials="'+p.id+'">Ver materiais</button><button class="action" type="button" data-project-restore="'+p.id+'">Repor nos ativos</button></div></td></tr>';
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
   ? 'A tua entrega foi disponibilizada. O plano mensal está agora a decorrer e os materiais estão em Projetos → Ver materiais.'
   : 'O teu projeto foi entregue e está concluído. Os materiais estão disponíveis em Projetos → Ver materiais.',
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
 {code:'essencial',name:'Essencial',tag:'',description:'Para começar a construir uma presença consistente.',price:'Sob consulta',features:['Planeamento mensal','Criação de publicações','Gestão de uma plataforma','Resumo de atividade']},
 {code:'crescimento',name:'Crescimento',tag:'Mais completo',description:'Para marcas que querem comunicar com regularidade.',price:'Sob consulta',features:['Estratégia de conteúdo','Posts, stories e reels','Gestão até duas plataformas','Calendário de publicações','Análise de desempenho']},
 {code:'medida',name:'À tua medida',tag:'Personalizado',description:'Uma solução desenhada para os objetivos do teu negócio.',price:'Personalizado',features:['Estratégia personalizada','Conteúdo à tua medida','Plataformas a combinar','Acompanhamento dedicado']}
];
function renderClientPlans(){
 const box=$('clientPlansGrid'),history=$('clientPlanRequests');if(!box||isAdmin)return;
 box.innerHTML=VIBE_PLANS.map(p=>'<article class="client-plan-card '+(p.code==='crescimento'?'featured':'')+'">'+(p.tag?'<span class="tag blue">'+escapeHtml(p.tag)+'</span>':'')+'<h3>'+escapeHtml(p.name)+'</h3><p>'+escapeHtml(p.description)+'</p><strong>'+escapeHtml(p.price)+'</strong><ul>'+p.features.map(f=>'<li>'+escapeHtml(f)+'</li>').join('')+'</ul><button class="primary small" type="button" data-plan-request="'+p.code+'">'+(p.code==='medida'?'Falar connosco ↗':'Pedir proposta ↗')+'</button></article>').join('');
 box.querySelectorAll('[data-plan-request]').forEach(b=>b.onclick=()=>requestClientPlan(b.dataset.planRequest,b));
 if(history){
  const mine=clientPlanRequests.filter(r=>r.client_id===user.id);
  history.className=mine.length?'':'empty';
  history.innerHTML=mine.length?mine.map(r=>'<div class="item"><div><b>'+escapeHtml(r.plan_name)+'</b><small>'+new Date(r.created_at).toLocaleString('pt-PT')+'</small></div>'+statusTag(r.status)+'</div>').join(''):'Ainda não pediste nenhuma proposta.';
 }
}
async function requestClientPlan(code,button){
 const plan=VIBE_PLANS.find(p=>p.code===code);if(!plan||!user||isAdmin)return;
 if(button?.disabled)return;
 if(button){button.disabled=true;button.textContent='A enviar…';}
 try{
  const {data:request,error:requestError}=await supabase.from('client_plan_requests').insert({client_id:user.id,plan_code:plan.code,plan_name:plan.name,status:'Pendente'}).select('*').single();
  if(requestError)throw requestError;
  const body=plan.code==='medida'
   ?'Olá! Tenho interesse num plano personalizado («À tua medida»). Gostaria de conversar sobre os meus objetivos e receber uma proposta adaptada ao meu projeto.'
   :'Olá! Gostaria de pedir uma proposta para o plano «'+plan.name+'».\n\n'+plan.description+'\nInclui: '+plan.features.join('; ')+'.\n\nPodem enviar-me mais informações e uma proposta?';
  const {error:messageError}=await supabase.from('chat_messages').insert({client_id:user.id,sender_id:user.id,sender_role:'client',body,plan_request_id:request.id});
  if(messageError)throw new Error('O pedido foi registado, mas não foi possível abrir a conversa: '+messageError.message);
  await loadData();openView('chat');say('chatStatus','Pedido enviado. A Vibe Digital já recebeu a tua mensagem.');
 }catch(error){alert(error.message||'Não foi possível pedir a proposta.');}
 finally{if(button){button.disabled=false;button.textContent=plan.code==='medida'?'Falar connosco ↗':'Pedir proposta ↗';}}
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
    const fav=chatFavorites.some(f=>f.client_id===c.id&&f.user_id===user.id);return '<button class="chat-client '+(activeChatClientId===c.id?'active':'')+'" type="button" data-chat-client="'+c.id+'"><span class="chat-client-top"><b>'+escapeHtml(c.full_name||c.email)+'</b><span class="chat-fav-indicator">'+(fav?'★':'')+'</span></span><small>'+escapeHtml(c.email)+'</small><span>'+escapeHtml(last?.body||'Sem mensagens ainda')+'</span>'+(pending?'<em>'+pending+' pedido(s) de plano</em>':'')+'</button>';
   }).join(''):'<div class="empty">Ainda não existem clientes.</div>';
   list.querySelectorAll('[data-chat-client]').forEach(b=>b.onclick=()=>{activeChatClientId=b.dataset.chatClient;renderChat()});
  }
  const client=profiles.find(p=>p.id===activeChatClientId);
  if(!client){title.textContent='Seleciona um cliente';thread.className='empty';thread.textContent='Cada cliente tem uma conversa privada. Escolhe um cliente na lista.';form.classList.add('hidden');return}
  title.innerHTML='Conversa com '+escapeHtml(client.full_name||client.email)+' <button type="button" class="chat-star '+(chatFavorites.some(f=>f.client_id===client.id&&f.user_id===user.id)?'is-favorite':'')+'" id="chatFavoriteToggle" aria-label="Favoritar conversa" title="Favoritar conversa">'+(chatFavorites.some(f=>f.client_id===client.id&&f.user_id===user.id)?'★':'☆')+'</button>'; 
  form.classList.remove('hidden');
  const messages=chatMessages.filter(m=>m.client_id===client.id);
  thread.className='chat-thread';
  thread.innerHTML=messages.length?messages.map(m=>'<div class="chat-message '+(m.sender_role==='admin'?'mine':'theirs')+'" data-message-id="'+m.id+'" data-sender-id="'+m.sender_id+'"><div>'+escapeHtml(m.body).replace(/\n/g,'<br>')+'</div><small>'+(m.sender_role==='admin'?'Vibe Digital':escapeHtml(client.full_name||'Cliente'))+' · '+new Date(m.created_at).toLocaleString('pt-PT')+'</small></div>').join(''):'<div class="empty">Ainda não existem mensagens. Podes iniciar a conversa aqui.</div>';
 }else{
  if(list)list.classList.add('hidden');
  title.innerHTML='Conversa com a Vibe Digital <button type="button" class="chat-star '+(chatFavorites.some(f=>f.client_id===user.id&&f.user_id===user.id)?'is-favorite':'')+'" id="chatFavoriteToggle" aria-label="Favoritar conversa" title="Favoritar conversa">'+(chatFavorites.some(f=>f.client_id===user.id&&f.user_id===user.id)?'★':'☆')+'</button>'; 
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
async function deleteChatMessage(id){
 const message=chatMessages.find(m=>m.id===id);if(!message)return;
 if(!isAdmin&&message.sender_id!==user.id){say('chatStatus','Só podes eliminar as tuas próprias mensagens.');return;}
 if(!confirm('Queres eliminar esta mensagem?'))return;
 try{const {error}=await supabase.from('chat_messages').delete().eq('id',id);if(error)throw error;closeChatMessageMenu();await loadData();}
 catch(error){say('chatStatus','Não foi possível eliminar a mensagem: '+error.message);}
}
function showChatMessageMenu(id,x,y){
 const message=chatMessages.find(m=>m.id===id);if(!message||(!isAdmin&&message.sender_id!==user.id))return;
 closeChatMessageMenu();const menu=document.createElement('div');menu.className='chat-message-menu';menu.innerHTML='<button type="button">Eliminar mensagem</button>';
 document.body.appendChild(menu);menu.style.left=Math.max(8,Math.min(x,innerWidth-190))+'px';menu.style.top=Math.max(8,Math.min(y,innerHeight-65))+'px';menu.querySelector('button').onclick=()=>deleteChatMessage(id);
}
document.addEventListener('contextmenu',e=>{const b=e.target.closest('.chat-message[data-message-id]');if(!b)return;e.preventDefault();showChatMessageMenu(b.dataset.messageId,e.clientX,e.clientY);});
document.addEventListener('pointerdown',e=>{const b=e.target.closest('.chat-message[data-message-id]');if(!b||e.pointerType!=='touch')return;chatHoldTimer=setTimeout(()=>{const r=b.getBoundingClientRect();showChatMessageMenu(b.dataset.messageId,Math.min(r.left,innerWidth-195),Math.min(r.bottom,innerHeight-70));},550);});
['pointerup','pointercancel','pointermove','scroll'].forEach(n=>document.addEventListener(n,()=>{if(chatHoldTimer){clearTimeout(chatHoldTimer);chatHoldTimer=null;}},{passive:true}));
document.addEventListener('click',e=>{if(!e.target.closest('.chat-message-menu'))closeChatMessageMenu();});

$('chatSendForm')?.addEventListener('submit',async e=>{
 e.preventDefault();const input=$('chatMessageInput'),button=$('chatSendButton'),body=input.value.trim(),clientId=isAdmin?activeChatClientId:user?.id;
 if(!body||!clientId||button.disabled)return;
 button.disabled=true;
 try{
  const {error}=await supabase.from('chat_messages').insert({client_id:clientId,sender_id:user.id,sender_role:isAdmin?'admin':'client',body});
  if(error)throw error;
  input.value='';await loadData();
 }catch(error){say('chatStatus','Não foi possível enviar: '+error.message);}
 finally{button.disabled=false;input.focus();}
});

})();
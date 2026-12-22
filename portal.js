(() => {
'use strict';
const ADMIN_EMAIL='jorge.vital.barata@gmail.com', BUCKET='vibe-client-files';
const $=id=>document.getElementById(id);
let supabase=null,user=null,isAdmin=false,projects=[],posts=[],profiles=[],requests=[],activity=[],files=[],mode='login';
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
const navItems=()=>isAdmin?[['overview','⌂','Visão geral'],['projects','▦','Projetos'],['content','▤','Conteúdos'],['clients','♙','Clientes'],['requests','✉','Pedidos'],['rejected','⊘','Recusados'],['files','▧','Ficheiros'],['settings','⚙','Definições']]:[['overview','⌂','Visão geral'],['projects','▦','O meu projeto'],['content','▤','Conteúdos'],['approvals','✓','Aprovações'],['files','▧','Materiais'],['settings','⚙','Definições']];
function say(id,msg){if($(id))$(id).textContent=msg}
function escapeHtml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function switchAuth(next){mode=next;$('loginTab').classList.toggle('active',mode==='login');$('signupTab').classList.toggle('active',mode==='signup');$('nameField').classList.toggle('hidden',mode!=='signup');$('authSubmit').textContent=mode==='login'?'Entrar na minha área ↗':'Criar a minha conta ↗';$('authPassword').autocomplete=mode==='login'?'current-password':'new-password';say('authStatus','')}
$('loginTab').onclick=()=>switchAuth('login');$('signupTab').onclick=()=>switchAuth('signup');
$('togglePassword').onclick=()=>{const input=$('authPassword'),show=input.type==='password';input.type=show?'text':'password';$('togglePassword').textContent=show?'◉':'◎';$('togglePassword').setAttribute('aria-label',show?'Ocultar palavra-passe':'Mostrar palavra-passe');$('togglePassword').setAttribute('aria-pressed',String(show));$('togglePassword').title=show?'Ocultar palavra-passe':'Mostrar palavra-passe'};
function showApp(){
 if(redirectAfterLogin())return;
 $('authView').classList.add('hidden');$('appView').classList.remove('hidden');document.querySelectorAll('.admin-only').forEach(el=>el.classList.toggle('hidden',!isAdmin));
 $('avatar').textContent=(user.email||'V').slice(0,1).toUpperCase();
 $('userName').textContent=user.user_metadata?.full_name||user.email.split('@')[0];
 $('userRole').textContent=isAdmin?'Administrador':'Área de cliente';
 $('settingsEmail').textContent=user.email;$('settingsRole').textContent=isAdmin?'Administrador':'Cliente';
 $('welcomeLabel').textContent=isAdmin?'PAINEL DE ADMINISTRAÇÃO':'ÁREA DE CLIENTE';
 $('welcomeTitle').textContent=isAdmin?'Olá, Jorge.':'Olá, '+(user.user_metadata?.full_name||'vamos a isso')+'.';
 $('welcomeText').textContent=isAdmin?'Aqui está a visão geral da Vibe Digital.':'Aqui tens tudo o que precisas para acompanhar o teu projeto.';
 $('today').textContent=new Intl.DateTimeFormat('pt-PT',{dateStyle:'full'}).format(new Date());
 renderNav();const globalSearch=$('globalClientSearch');if(globalSearch&&!globalSearch.dataset.bound){globalSearch.dataset.bound='1';globalSearch.addEventListener('input',()=>{openView('clients');renderClients()})}loadData();
}
function renderNav(){const nav=navItems(),html=nav.map(([id,ico,label],i)=>'<button class="side-link '+(i===0?'active':'')+'" data-view="'+id+'"><span>'+ico+'</span>'+label+'</button>').join('');$('sideNav').innerHTML=html;$('mobileNav').innerHTML=html;document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>openView(b.dataset.view))}
function openView(id){document.querySelectorAll('.section-view').forEach(v=>v.classList.remove('active'));$('view-'+id)?.classList.add('active');document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===id));}
function statusTag(status){let c=status==='Concluído'||status==='Aprovado'||status==='Publicado'?'':status==='A aguardar cliente'||status==='Em revisão'||status==='Novo'?'orange':'blue';return '<span class="tag '+c+'">'+escapeHtml(status||'Em preparação')+'</span>'}
async function loadData(){
 if(!supabase)return;
 const [p,q,cl,req,act]=await Promise.all([
  supabase.from('projects').select('*').order('created_at',{ascending:false}),
  supabase.from('content_posts').select('*').order('created_at',{ascending:false}),
  isAdmin?supabase.from('profiles').select('*').order('created_at',{ascending:false}):Promise.resolve({data:[]}),
  isAdmin?supabase.from('contact_requests').select('*').order('created_at',{ascending:false}):Promise.resolve({data:[]}),
  supabase.from('activity_logs').select('*').order('created_at',{ascending:false}).limit(12)
 ]);
 for(const [label,result] of [['projetos',p],['conteúdos',q],['clientes',cl],['pedidos',req],['atividade',act]])if(result.error&&label!=='clientes'&&label!=='pedidos')console.warn('Erro ao carregar '+label,result.error);
 projects=p.data||[];posts=q.data||[];profiles=cl.data||[];requests=req.data||[];activity=act.data||[];
 await loadFiles();renderData();
}
async function loadFiles(){
 files=[];
 const folders=isAdmin?customerProfiles().map(x=>x.id):[user.id];
 for(const folder of folders){const {data,error}=await supabase.storage.from(BUCKET).list(folder,{limit:100,sortBy:{column:'created_at',order:'desc'}});if(!error&&data)for(const f of data){if(f.name&&f.id)files.push({name:f.name,path:folder+'/'+f.name,created_at:f.created_at,metadata:f.metadata,client_id:folder})}}
}
function customerProfiles(){return profiles.filter(p=>String(p.email||'').trim().toLowerCase()!==ADMIN_EMAIL)}
function findClientRequest(profile){
 const email=String(profile.email||'').trim().toLowerCase();
 return requests.filter(r=>String(r.client_id||'')===String(profile.id)||(email&&String(r.email||'').trim().toLowerCase()===email)).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at))[0]||null;
}
function renderClients(){
 const query=$('globalClientSearch')?.value.trim().toLocaleLowerCase('pt-PT')||'';
 const accounts=customerProfiles();
 const matches=accounts.filter(c=>[c.full_name,c.email].some(v=>String(v||'').toLocaleLowerCase('pt-PT').includes(query)));
 $('allClients').innerHTML=!accounts.length?'<div class="empty">Ainda não existem contas de cliente. A conta de administração não aparece nesta lista.</div>':!matches.length?'<div class="empty">Não foram encontrados clientes com esse nome ou email.</div>':'<div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Email</th><th>Conta criada</th><th>Pedido</th><th></th></tr></thead><tbody>'+matches.map(c=>{const req=findClientRequest(c);return '<tr class="client-row" data-client-row="'+escapeHtml(c.id)+'" title="Faz duplo clique para abrir os dados do cliente"><td><b>'+escapeHtml(c.full_name||'Cliente')+'</b></td><td>'+escapeHtml(c.email)+'</td><td>'+new Date(c.created_at).toLocaleDateString('pt-PT')+'</td><td>'+(req?statusTag(req.decision_status||'Pendente'):'<span class="tag orange">Sem formulário</span>')+'</td><td><button class="action" data-client-detail="'+escapeHtml(c.id)+'" type="button">Ver dados</button></td></tr>'}).join('')+'</tbody></table></div>';
 document.querySelectorAll('[data-client-row]').forEach(row=>row.ondblclick=()=>openClientDetails(row.dataset.clientRow));
 document.querySelectorAll('[data-client-detail]').forEach(button=>button.onclick=()=>openClientDetails(button.dataset.clientDetail));
}

function renderData(){
 const pending=posts.filter(p=>p.status==='Em revisão').length;
 const stats=isAdmin?[[ 'Clientes',customerProfiles().length,'Contas registadas','♙'],['Projetos',projects.length,'Projetos acompanhados','▦'],['Conteúdos',posts.length,'Publicações planeadas','▤'],['Pedidos',requests.filter(r=>(r.decision_status||'Pendente')==='Pendente').length,'Por analisar','✉']]:[['Projetos',projects.length,'Projetos associados','▦'],['Conteúdos',posts.length,'Publicações planeadas','▤'],['Aprovações',pending,'A aguardar a tua resposta','✓'],['Concluídos',projects.filter(p=>p.status==='Concluído').length,'Etapas concluídas','✦']];
 $('stats').innerHTML=stats.map(s=>'<article class="stat"><div class="stat-top"><span>'+s[0]+'</span><span class="stat-icon">'+s[3]+'</span></div><strong>'+s[1]+'</strong><small>'+s[2]+'</small></article>').join('');
 $('projectList').innerHTML=projects.length?projects.slice(0,5).map(p=>'<div class="item"><div><b>'+escapeHtml(p.title)+'</b><small>'+escapeHtml(p.description||'Projeto Vibe Digital')+'</small></div>'+statusTag(p.status)+'</div>').join(''):'<div class="empty">Ainda não existem projetos associados.</div>';
 $('recentPosts').innerHTML=posts.length?posts.slice(0,5).map(p=>'<div class="item"><div><b>'+escapeHtml(p.title)+'</b><small>'+escapeHtml(p.platform)+' · '+(p.publish_date?new Date(p.publish_date+'T12:00:00').toLocaleDateString('pt-PT'):'Data por definir')+'</small></div>'+statusTag(p.status)+'</div>').join(''):'<div class="empty">Ainda não existem conteúdos.</div>';
 $('allProjects').innerHTML=projects.length?'<div class="table-wrap"><table><thead><tr><th>Projeto</th><th>Estado</th><th>Descrição</th></tr></thead><tbody>'+projects.map(p=>'<tr><td><b>'+escapeHtml(p.title)+'</b></td><td>'+statusTag(p.status)+'</td><td>'+escapeHtml(p.description)+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty">Ainda não existem projetos.</div>';
 $('allPosts').innerHTML=posts.length?'<div class="table-wrap"><table><thead><tr><th>Conteúdo</th><th>Plataforma</th><th>Publicação</th><th>Estado</th><th></th></tr></thead><tbody>'+posts.map(p=>'<tr><td><b>'+escapeHtml(p.title)+'</b></td><td>'+escapeHtml(p.platform)+'</td><td>'+(p.publish_date?new Date(p.publish_date+'T12:00:00').toLocaleDateString('pt-PT'):'—')+'</td><td>'+statusTag(p.status)+'</td><td>'+(isAdmin?'':'<button class="action" data-approve="'+p.id+'" data-decision="Aprovado">Aprovar</button> <button class="action" data-approve="'+p.id+'" data-decision="Alterações pedidas">Pedir alterações</button>')+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty">Ainda não existem conteúdos.</div>';
 renderClients();
 const pendingPosts=posts.filter(p=>p.status==='Em revisão');
 $('approvalList').innerHTML=pendingPosts.length?pendingPosts.map(p=>'<div class="item"><div><b>'+escapeHtml(p.title)+'</b><small>'+escapeHtml(p.platform)+'</small></div><div><button class="action" data-approve="'+p.id+'" data-decision="Aprovado">Aprovar</button> <button class="action" data-approve="'+p.id+'" data-decision="Alterações pedidas">Pedir alterações</button></div></div>').join(''):'<div class="empty">Não tens conteúdos pendentes de aprovação.</div>';
 $('quickActions').innerHTML=(isAdmin?[['▦','Criar projeto','project'],['▤','Adicionar conteúdo','post']]:[['✓','Ver aprovações','approvals'],['▧','Ver materiais','files']]).map(x=>'<button '+(x[2]==='project'||x[2]==='post'?'data-modal="'+x[2]+'"':'data-view="'+x[2]+'"')+'><span>'+x[0]+'</span>'+x[1]+'</button>').join('');
 document.querySelectorAll('[data-modal]').forEach(b=>b.onclick=()=>openModal(b.dataset.modal));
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
function openModal(type){$('modalBack').classList.remove('hidden');$('modalTitle').textContent=type==='project'?'Criar novo projeto':'Adicionar conteúdo';const clientOptions=customerProfiles().map(p=>'<option value="'+p.id+'">'+escapeHtml(p.full_name||p.email)+' — '+escapeHtml(p.email)+'</option>').join('');$('modalFields').innerHTML=(type==='project'?'<div class="field"><label>Cliente</label><select name="client_id" required>'+clientOptions+'</select></div><div class="field"><label>Nome do projeto</label><input name="title" required placeholder="Ex.: Gestão de Instagram"></div><div class="field"><label>Descrição</label><textarea name="description"></textarea></div><div class="field"><label>Estado</label><select name="status"><option>Em preparação</option><option>Em curso</option><option>A aguardar cliente</option><option>Concluído</option></select></div>':'<div class="field"><label>Cliente</label><select name="client_id" required>'+clientOptions+'</select></div><div class="field"><label>Projeto (opcional)</label><select name="project_id"><option value="">Sem projeto associado</option>'+projects.map(p=>'<option value="'+p.id+'">'+escapeHtml(p.title)+'</option>').join('')+'</select></div><div class="field"><label>Título do conteúdo</label><input name="title" required placeholder="Ex.: Publicação de apresentação"></div><div class="field"><label>Plataforma</label><select name="platform"><option>Instagram</option><option>Facebook</option><option>TikTok</option><option>LinkedIn</option></select></div><div class="field"><label>Data prevista</label><input name="publish_date" type="date"></div><div class="field"><label>Legenda / notas</label><textarea name="caption"></textarea></div><div class="field"><label>Estado</label><select name="status"><option>Em preparação</option><option>Em revisão</option><option>Aprovado</option><option>Publicado</option></select></div>');$('dataForm').dataset.type=type}
$('modalCancel').onclick=()=>$('modalBack').classList.add('hidden');$('modalBack').onclick=e=>{if(e.target===$('modalBack'))$('modalBack').classList.add('hidden')};
$('dataForm').onsubmit=async e=>{e.preventDefault();const type=e.currentTarget.dataset.type,values=Object.fromEntries(new FormData(e.currentTarget).entries());if(!values.project_id)delete values.project_id;const result=await supabase.from(type==='project'?'projects':'content_posts').insert(values);if(result.error){say('modalStatus',result.error.message);return}$('modalBack').classList.add('hidden');await loadData()};
async function approvePost(id,decision){const {error}=await supabase.rpc('submit_vibe_approval',{p_post_id:id,p_decision:decision,p_comment:''});if(error){alert('Não foi possível registar a decisão: '+error.message);return}await loadData();alert(decision==='Aprovado'?'Conteúdo aprovado.':'Pedido de alterações enviado.')}
function openClientDetails(id){
 const client=profiles.find(p=>String(p.id)===String(id));if(!client)return;
 const linkedRequest=findClientRequest(client);
 if(linkedRequest){openRequestDetails(linkedRequest.id);return}
 $('requestDetailTitle').textContent=client.full_name||'Dados do cliente';
 $('requestDetailBody').innerHTML='<div class="item"><div><b>'+escapeHtml(client.full_name||'Cliente')+'</b><small>'+escapeHtml(client.email||'')+'</small></div><span class="tag orange">Sem formulário</span></div>'+
 '<div class="field"><label>Email da conta</label><div>'+escapeHtml(client.email||'—')+'</div></div>'+
 '<div class="field"><label>Conta criada</label><div>'+new Date(client.created_at).toLocaleString('pt-PT')+'</div></div>';
 $('requestDecisionActions').classList.add('hidden');
 $('requestDetailStatus').textContent='Este cliente ainda não submeteu o formulário de contacto. Os botões Aceitar, Colocar em espera e Recusar ficam disponíveis depois de existir um pedido.';
 $('requestDetailBack').classList.remove('hidden');
}
function openRequestDetails(id){
 const r=requests.find(x=>x.id===id);if(!r)return;
 $('requestDetailTitle').textContent=r.business||'Pedido de '+r.name;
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
$('uploadFileBtn').onclick=async()=>{const file=$('fileInput').files[0];if(!file){alert('Escolhe primeiro um ficheiro.');return}if(file.size>20*1024*1024){alert('O ficheiro ultrapassa o limite de 20 MB.');return}const clientId=isAdmin?$('fileClientSelect').value:user.id;if(!clientId){alert('Seleciona o cliente a quem pertence o ficheiro.');return}const safeName=file.name.normalize('NFKD').replace(/[^\w.-]+/g,'_');const path=clientId+'/'+Date.now()+'-'+safeName;$('uploadFileBtn').disabled=true;$('uploadFileBtn').textContent='A enviar…';const {error}=await supabase.storage.from(BUCKET).upload(path,file,{upsert:false,contentType:file.type||'application/octet-stream'});$('uploadFileBtn').disabled=false;$('uploadFileBtn').textContent='Enviar ficheiro';if(error){alert('Não foi possível enviar: '+error.message);return}const activityResult=await supabase.rpc('log_vibe_file_upload',{p_client_id:clientId,p_file_path:path});if(activityResult.error)console.warn('O ficheiro foi enviado, mas não foi possível registar a atividade:',activityResult.error);$('fileInput').value='';await loadData();alert('Ficheiro enviado com sucesso.')};
$('logoutBtn').onclick=async()=>{await supabase.auth.signOut();location.reload()};
$('authForm').onsubmit=async e=>{e.preventDefault();if(!supabase){say('authStatus','A área reservada ainda não está ligada ao Supabase.');return}const email=$('authEmail').value.trim(),password=$('authPassword').value,btn=$('authSubmit');btn.disabled=true;btn.textContent='A processar…';try{let result;if(mode==='signup')result=await supabase.auth.signUp({email,password,options:{data:{full_name:$('fullName').value.trim()}}});else result=await supabase.auth.signInWithPassword({email,password});if(result.error)throw result.error;if(mode==='signup'&&!result.data.session){say('authStatus','A conta foi criada, mas o Supabase ainda está a exigir confirmação por email. Desativa «Confirm email» nas definições de autenticação para permitir entrada imediata.');}else if(result.data.user){user=result.data.user;isAdmin=user.email?.toLowerCase()===ADMIN_EMAIL;showApp()}}catch(err){say('authStatus',err.message||'Não foi possível autenticar.')}finally{btn.disabled=false;btn.textContent=mode==='login'?'Entrar na minha área ↗':'Criar a minha conta ↗'}};
$('googleSignIn').onclick=async()=>{if(!supabase){say('authStatus','A área reservada ainda não está ligada ao Supabase.');return}const btn=$('googleSignIn');btn.disabled=true;btn.textContent='A ligar ao Google…';const {error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:window.location.origin+window.location.pathname}});if(error){say('authStatus','Não foi possível iniciar sessão com Google: '+error.message);btn.disabled=false;btn.innerHTML='<span class="google-g">G</span>Continuar com Google'}};
$('forgotPassword').onclick=async()=>{const email=$('authEmail').value.trim();if(!email){say('authStatus','Escreve primeiro o teu email no campo acima.');$('authEmail').focus();return}const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+window.location.pathname});if(error){say('authStatus',error.message);return}say('authStatus','Se existir uma conta com este email, receberás uma mensagem com o link para criar uma nova palavra-passe.')};
$('backToLogin').onclick=()=>{ $('resetPasswordForm').classList.add('hidden');$('authForm').classList.remove('hidden');$('forgotLinkWrap').classList.remove('hidden');$('authTitle').textContent='Bem-vindo.';say('authStatus','')};
$('resetPasswordForm').onsubmit=async e=>{e.preventDefault();const password=$('newPassword').value,confirm=$('confirmNewPassword').value;if(password!==confirm){say('authStatus','As palavras-passe não coincidem.');return}const {error}=await supabase.auth.updateUser({password});if(error){say('authStatus',error.message);return}say('authStatus','Palavra-passe atualizada com sucesso. Já podes entrar.');$('resetPasswordForm').classList.add('hidden');$('authForm').classList.remove('hidden');$('forgotLinkWrap').classList.remove('hidden');$('authTitle').textContent='Bem-vindo.';$('authPassword').value=password;};
async function init(){if(window.VIBE_SUPABASE_URL&&window.VIBE_SUPABASE_ANON_KEY&&window.supabase){supabase=window.supabase.createClient(window.VIBE_SUPABASE_URL,window.VIBE_SUPABASE_ANON_KEY);const {data}=await supabase.auth.getSession();const recovery=window.location.hash.includes('type=recovery')||new URLSearchParams(window.location.search).get('recovery')==='1';if(recovery){$('authTitle').textContent='Nova palavra-passe';$('authForm').classList.add('hidden');$('forgotLinkWrap').classList.add('hidden');$('resetPasswordForm').classList.remove('hidden');say('authStatus','Define uma nova palavra-passe para a tua conta.')}else if(data.session){user=data.session.user;isAdmin=user.email?.toLowerCase()===ADMIN_EMAIL;showApp()}}else{$('configNotice').classList.remove('hidden');$('configNotice').textContent='Configuração pendente: liga esta área ao Supabase para ativar o portal.'}}
init();
})();
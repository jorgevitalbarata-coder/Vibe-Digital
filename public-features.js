/* Vibe Digital — funcionalidades públicas */
(()=>{
'use strict';
const cfg=window.VIBE_SUPABASE_URL&&window.VIBE_SUPABASE_ANON_KEY;
if(!cfg||!window.supabase)return;
const db=window.supabase.createClient(window.VIBE_SUPABASE_URL,window.VIBE_SUPABASE_ANON_KEY);
const publicDb=window.supabase.createClient(window.VIBE_SUPABASE_URL,window.VIBE_SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const keyedClient=(header,value)=>window.supabase.createClient(window.VIBE_SUPABASE_URL,window.VIBE_SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:{[header]:value}}});
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safe=(v)=>String(v||'').trim();
async function notifyEmail(subject,name,email,message){
 try{
  const payload=new FormData();
  payload.append('_subject',subject);payload.append('name',name||'Visitante');
  payload.append('email',email||'');payload.append('_replyto',email||'');payload.append('message',message||'');
  const response=await fetch('https://formspree.io/f/mrpkobza',{method:'POST',headers:{Accept:'application/json'},body:payload});
  if(!response.ok)throw new Error('Formspree respondeu com '+response.status);
  return true;
 }catch(error){console.warn('Aviso por email não enviado:',error);return false}
}
const style=document.createElement('style');
style.textContent=`
.public-feature{max-width:1160px;margin:40px auto;padding:24px;border:1px solid #e5edf6;border-radius:20px;background:#fff;color:#132b49}
.public-feature h2{margin:0 0 8px;color:#092448;font:800 25px Manrope, sans-serif}
.public-feature p{color:#718198;line-height:1.6}
.public-feature form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.public-feature label{display:grid;gap:6px;color:#40546c;font-size:12px;font-weight:700}
.public-feature input,.public-feature textarea,.public-feature select{width:100%;padding:12px;border:1px solid #dce6f0;border-radius:10px;background:#f9fbfe;color:#132b49}
.public-feature textarea{min-height:90px;resize:vertical}.public-feature .wide{grid-column:1/-1}
.public-feature button{border:0;border-radius:999px;background:#126ff2;color:white;padding:12px 18px;font-weight:800;cursor:pointer}
.public-feature .feedback{font-size:13px;color:#126ff2;min-height:18px}
.public-news-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}
.public-news-card{border:1px solid #e5edf6;border-radius:14px;padding:17px}
.public-portfolio-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}
.public-portfolio-card{overflow:hidden;border:1px solid #e5edf6;border-radius:14px;background:#fff}
.public-portfolio-card img{display:block;width:100%;height:170px;object-fit:cover}
.public-portfolio-card>div{padding:16px}
.public-portfolio-card h3{margin:7px 0;color:#092448;font-size:17px}
.public-portfolio-card p{margin:0;color:#718198;font-size:13px;line-height:1.6}
.public-portfolio-card a{display:inline-block;margin-top:12px;color:#126ff2;font-weight:800;text-decoration:none}
.vibe-email-options{position:fixed;inset:0;z-index:12000;display:grid;place-items:center;padding:18px;background:#071a35a8}
.vibe-email-options[hidden]{display:none}
.vibe-email-options-card{width:min(440px,100%);padding:24px;border-radius:18px;background:#fff;box-shadow:0 24px 80px #061b3b40;color:#132b49}
.vibe-email-options-card h3{margin:0 0 7px;color:#092448;font-size:20px}
.vibe-email-options-card p{margin:0 0 17px;color:#718198;font-size:13px;line-height:1.5}
.vibe-email-option-list{display:grid;grid-template-columns:1fr 1fr;gap:9px}
.vibe-email-option-list a{display:block;padding:12px;border:1px solid #dce6f0;border-radius:10px;color:#126ff2;text-align:center;text-decoration:none;font-size:13px;font-weight:800}
.vibe-email-option-list a:hover{background:#f2f7ff;border-color:#126ff2}
.vibe-email-options-close{display:block;margin:15px 0 0 auto;padding:9px 13px;border:0;border-radius:9px;background:#eef3fa;color:#315b91;font-weight:800;cursor:pointer}
.side-help a.vibe-email-link{color:#126ff2!important;font-weight:800;text-decoration:underline;text-underline-offset:3px}
@media(max-width:600px){.public-email-option-list{grid-template-columns:1fr}.vibe-email-option-list{grid-template-columns:1fr}}
.public-admin-badge{display:inline-flex;align-items:center;justify-content:center;min-width:19px;height:19px;padding:0 6px;margin-left:8px;border-radius:20px;background:#e5484d;color:#fff;font-size:10px;font-weight:900}
.public-admin-toast{position:fixed;right:22px;top:22px;z-index:11000;background:#092448;color:#fff;padding:14px 18px;border-radius:12px;box-shadow:0 12px 35px #09244830;font-size:13px;font-weight:700}
.public-admin-badge{display:inline-flex;align-items:center;justify-content:center;min-width:19px;height:19px;padding:0 6px;margin-left:8px;border-radius:20px;background:#e5484d;color:#fff;font-size:10px;font-weight:900}
.public-admin-toast{position:fixed;right:22px;top:22px;z-index:11000;background:#092448;color:#fff;padding:14px 18px;border-radius:12px;box-shadow:0 12px 35px #09244830;font-size:13px;font-weight:700}
#vibeChatLauncher{position:fixed;right:22px;bottom:22px;z-index:10000;border:0;border-radius:999px;background:#126ff2;color:#fff;padding:15px 19px;font-weight:800;box-shadow:0 12px 32px #09244830;cursor:pointer}
#vibeChatPanel{position:fixed;right:22px;bottom:84px;z-index:10000;width:min(360px,calc(100vw - 28px));height:min(520px,calc(100dvh - 120px));background:white;border:1px solid #dce6f0;border-radius:18px;box-shadow:0 20px 60px #09244835;display:none;overflow:hidden;color:#132b49}
#vibeChatPanel.open{display:flex;flex-direction:column}#vibeChatPanel header{position:static;height:auto;padding:15px;background:#092448;color:white;font-weight:800;display:flex;justify-content:space-between}
#vibeChatMessages{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:9px}
.vibe-chat-msg{max-width:88%;padding:10px 12px;border-radius:13px;background:#eef5ff;font-size:13px;line-height:1.5;overflow-wrap:anywhere}
.vibe-chat-msg.admin{align-self:flex-end;background:#126ff2;color:white}
#vibeChatPanel form{display:grid;grid-template-columns:1fr auto;gap:7px;padding:10px;border-top:1px solid #e5edf6}
#vibeChatPanel input,#vibeChatPanel textarea{min-width:0;padding:10px;border:1px solid #dce6f0;border-radius:9px;font:13px inherit}
#vibeChatPanel textarea{grid-column:1/-1;min-height:65px;resize:vertical}
#vibeChatPanel button{border:0;border-radius:9px;background:#126ff2;color:white;padding:10px;font-weight:800;cursor:pointer}
@media(max-width:600px){.public-feature{margin:22px 15px;padding:18px}.public-feature form{grid-template-columns:1fr}.public-feature .wide{grid-column:auto}#vibeChatLauncher{right:14px;bottom:14px}#vibeChatPanel{right:14px;bottom:75px}}
`;
document.head.appendChild(style);

function installQuoteForm(){
 const form=$('contactForm');if(!form)return;
 form.hidden=false;const gate=$('contactLoginGate');if(gate)gate.hidden=true;
 if(!$('quoteBudget')){const message=$('message')?.closest('.field');if(message){const budget=document.createElement('div');budget.className='field';budget.innerHTML='<label for="quoteBudget">Orçamento previsto</label><select id="quoteBudget"><option value="">Ainda não definido</option><option>Até 50 €</option><option>50 € – 150 €</option><option>150 € – 300 €</option><option>300 € – 600 €</option><option>Mais de 600 €</option></select>';message.before(budget);const deadline=document.createElement('div');deadline.className='field';deadline.innerHTML='<label for="quoteDeadline">Prazo pretendido</label><select id="quoteDeadline"><option value="">Sem prazo definido</option><option>Urgente (até 1 semana)</option><option>2 a 4 semanas</option><option>1 a 2 meses</option><option>Flexível</option></select>';message.before(deadline);}}
 if(form.dataset.publicBound)return;form.dataset.publicBound='1';
 form.addEventListener('submit',async e=>{
  e.preventDefault();const button=form.querySelector('button[type=submit]'),status=$('formStatus');
  const vals=Object.fromEntries(new FormData(form).entries());
  button.disabled=true;status.textContent='A enviar pedido…';
  try{
   const {error}=await publicDb.from('public_quote_requests').insert({name:safe(vals.name),email:safe(vals.email),business:safe(vals.business),service:safe(vals.service),budget:safe($('quoteBudget')?.value),deadline:safe($('quoteDeadline')?.value),details:safe(vals.message)});
   if(error)throw error;
   notifyEmail('Novo pedido de orçamento — Vibe Digital',safe(vals.name),safe(vals.email),'Projeto: '+safe(vals.business)+'\\nServiço: '+safe(vals.service)+'\\nOrçamento: '+safe($('quoteBudget')?.value)+'\\nPrazo: '+safe($('quoteDeadline')?.value)+'\\n\\n'+safe(vals.message));
   status.textContent='Pedido recebido! A Vibe Digital entrará em contacto através do email indicado.';
   form.reset();
  }catch(err){status.textContent=err.message||'Não foi possível enviar. Tenta novamente.'}
  finally{button.disabled=false}
 });
}

function installTrackingAndNews(){
 const host=$('clientProjectTools');if(!host||host.dataset.installed==='1')return;host.dataset.installed='1';
 if(!$('publicProjectTracking')){
  const section=document.createElement('section');section.className='public-feature';section.id='publicProjectTracking';
  section.innerHTML='<h2>Acompanhar projeto</h2><p>Introduz o código privado que recebeste da Vibe Digital para consultar o estado do teu projeto.</p><form id="publicTrackingForm"><label class="wide">Código do projeto<input id="publicTrackingCode" maxlength="20" required placeholder="Ex.: A1B2C3D4E5"></label><button type="submit">Consultar estado</button><div class="feedback wide" id="publicTrackingResult" aria-live="polite"></div></form><hr style="border:0;border-top:1px solid #e5edf6;margin:24px 0"><h2>Pedir uma alteração</h2><p>Se já tens um projeto, podes enviar um pedido de alteração usando o mesmo código.</p><form id="publicChangeForm"><label>Nome<input id="changeName" maxlength="120" required></label><label>Email<input id="changeEmail" type="email" maxlength="254" required></label><label class="wide">Código do projeto<input id="changeCode" maxlength="20" required></label><label class="wide">Que alteração pretendes?<textarea id="changeDetails" minlength="10" maxlength="4000" required></textarea></label><button type="submit">Enviar pedido de alteração</button><div class="feedback wide" id="changeResult" aria-live="polite"></div></form>';
  host.appendChild(section);
 }
 if(!$('publicPortfolio')){const portfolio=document.createElement('section');portfolio.className='public-feature';portfolio.id='publicPortfolio';portfolio.innerHTML='<h2>Universo Vibe</h2><p>Descobre projetos, trabalhos e novidades partilhados pela Vibe Digital.</p><div class="public-portfolio-grid" id="publicPortfolioGrid">A carregar publicações…</div>';host.appendChild(portfolio)}
 if(!$('publicNews')){const news=document.createElement('section');news.className='public-feature';news.id='publicNews';news.innerHTML='<h2>Novidades Vibe Digital</h2><p>Acompanha os projetos, melhorias e notícias da Vibe Digital.</p><div class="public-news-grid" id="publicNewsGrid">A carregar novidades…</div>';host.appendChild(news)}
 $('publicTrackingForm')?.addEventListener('submit',async e=>{
  e.preventDefault();const out=$('publicTrackingResult');out.textContent='A consultar…';
  try{
   const code=safe($('publicTrackingCode').value).toUpperCase(),scoped=keyedClient('x-vibe-project-code',code);
   const {data:project,error}=await scoped.from('project_public_tracking').select('project_id,project_title,project_status,updated_at').eq('tracking_code',code).maybeSingle();
   if(error)throw error;
   if(!project){out.textContent='Não foi encontrado nenhum projeto com esse código.';return}
   const {data:history,error:historyError}=await scoped.from('project_public_tracking_history').select('project_status,created_at').eq('project_id',project.project_id).order('created_at',{ascending:false}).limit(30);
   if(historyError)throw historyError;
   out.innerHTML='<strong>Projeto: '+esc(project.project_title)+'</strong><p>Estado atual: '+esc(project.project_status)+'</p><div style="display:grid;gap:8px;margin-top:12px">'+(history||[]).map(item=>'<div style="padding:10px 12px;border-left:3px solid #126ff2;background:#f5f9ff;border-radius:7px"><b>'+esc(item.project_status)+'</b><small style="display:block;color:#718198;margin-top:3px">'+new Date(item.created_at).toLocaleString('pt-PT')+'</small></div>').join('')+'</div>';
  }catch(err){out.textContent=err.message||'Não foi possível consultar o estado.'}
 });
 $('publicChangeForm')?.addEventListener('submit',async e=>{e.preventDefault();const out=$('changeResult');out.textContent='A enviar…';try{const code=safe($('changeCode').value).toUpperCase(),scoped=keyedClient('x-vibe-project-code',code);const {data:project,error:lookupError}=await scoped.from('project_public_tracking').select('project_id').eq('tracking_code',code).maybeSingle();if(lookupError)throw lookupError;if(!project)throw new Error('Código de projeto inválido.');const {error}=await scoped.from('project_change_requests').insert({project_id:project.project_id,project_code:code,customer_name:safe($('changeName').value),customer_email:safe($('changeEmail').value),details:safe($('changeDetails').value)});if(error)throw error;notifyEmail('Novo pedido de alteração — Vibe Digital',$('changeName').value,$('changeEmail').value,'Código: '+code+'\\n\\n'+$('changeDetails').value);out.textContent='Pedido de alteração enviado. Obrigado!';e.currentTarget.reset()}catch(err){out.textContent=err.message||'Não foi possível enviar o pedido.'}}); publicDb.from('portfolio_projects').select('id,title,description,category,image_path,project_url,created_at').eq('is_published',true).order('sort_order',{ascending:true}).order('created_at',{ascending:false}).limit(12).then(({data,error})=>{const target=$('publicPortfolioGrid');if(!target)return;target.innerHTML=error?'<p>As publicações estarão disponíveis em breve.</p>':(data||[]).length?(data||[]).map(item=>'<article class="public-portfolio-card">'+(item.image_path?'<img src="'+esc(db.storage.from("vibe-portfolio").getPublicUrl(item.image_path).data.publicUrl)+'" alt="'+esc(item.title)+'" loading="lazy">':'')+'<div><small>'+esc(item.category||'Projeto')+'</small><h3>'+esc(item.title)+'</h3><p>'+esc(item.description||'')+'</p>'+(item.project_url&&(()=>{try{return ['http:','https:'].includes(new URL(item.project_url).protocol)}catch{return false}})()?'<a href="'+esc(item.project_url)+'" rel="noopener noreferrer">Ver projeto ↗</a>':'')+'</div></article>').join(''):'<p>Ainda não existem publicações disponíveis.</p>'}); publicDb.from('public_news').select('id,title,summary,body,image_path,created_at').eq('is_published',true).order('created_at',{ascending:false}).limit(12).then(({data,error})=>{const target=$('publicNewsGrid');if(!target)return;target.innerHTML=error?'<p>As novidades estarão disponíveis em breve.</p>':(data||[]).length?(data||[]).map(n=>'<article class="public-news-card">'+(n.image_path?'<img src="'+esc(db.storage.from("vibe-portfolio").getPublicUrl(n.image_path).data.publicUrl)+'" alt="'+esc(n.title)+'" loading="lazy" style="width:100%;max-height:220px;object-fit:cover;border-radius:10px">':'')+'<small>'+new Date(n.created_at).toLocaleDateString('pt-PT')+'</small><h3>'+esc(n.title)+'</h3><p>'+esc(n.summary||n.body)+'</p></article>').join(''):'<p>Ainda não existem novidades publicadas.</p>'});
}

function installVisitorChat(){
 if($('vibeChatLauncher'))return;
 const launcher=document.createElement('button');launcher.id='vibeChatLauncher';launcher.type='button';launcher.textContent='Falar com a Vibe';
 const panel=document.createElement('section');panel.id='vibeChatPanel';panel.innerHTML='<header><span>Chat Vibe Digital</span><button type="button" id="vibeChatClose" aria-label="Fechar chat">×</button></header><div id="vibeChatMessages"><p>Escreve-nos. A equipa responde por aqui.</p></div><form id="vibeChatForm"><input id="vibeChatName" maxlength="120" placeholder="O teu nome" required><input id="vibeChatEmail" type="email" maxlength="254" placeholder="O teu email" required><textarea id="vibeChatBody" maxlength="4000" placeholder="Escreve a tua mensagem…" required></textarea><button type="submit">Enviar</button></form>';
 document.body.append(launcher,panel);launcher.onclick=()=>panel.classList.toggle('open');$('vibeChatClose').onclick=()=>panel.classList.remove('open');
 const storageKey='vibeVisitorChatV1';let session;try{session=JSON.parse(localStorage.getItem(storageKey)||'null')}catch{}
 let visitorDb=session?.access_key?keyedClient('x-vibe-chat-key',session.access_key):null;
 async function connectVisitorRealtime(){/* O visitante recebe atualizações pelo ciclo de consulta abaixo. */}
 async function loadMessages(){if(!session?.thread_id||!visitorDb)return;const {data,error}=await visitorDb.from('visitor_chat_messages').select('id,sender_role,body,created_at').eq('thread_id',session.thread_id).order('created_at',{ascending:true});if(error)return;const box=$('vibeChatMessages');box.innerHTML=(data||[]).map(m=>'<div class="vibe-chat-msg '+(m.sender_role==='admin'?'admin':'')+'">'+esc(m.body)+'<small style="display:block;opacity:.7;margin-top:4px">'+new Date(m.created_at).toLocaleTimeString('pt-PT',{hour:'2-digit',minute:'2-digit'})+'</small></div>').join('');box.scrollTop=box.scrollHeight;}
 if(session?.thread_id){$('vibeChatName').value=session.name||'';$('vibeChatEmail').value=session.email||'';loadMessages();connectVisitorRealtime();window.vibeVisitorPoll=window.setInterval(loadMessages,5000)}
 $('vibeChatForm').addEventListener('submit',async e=>{e.preventDefault();const body=safe($('vibeChatBody').value);if(!body)return;const button=e.currentTarget.querySelector('button');button.disabled=true;try{
  if(!session){const access_key=crypto.randomUUID();visitorDb=keyedClient('x-vibe-chat-key',access_key);const name=safe($('vibeChatName').value),email=safe($('vibeChatEmail').value);const {data:thread,error:threadError}=await visitorDb.from('visitor_chat_threads').insert({access_key,visitor_name:name,visitor_email:email}).select('id').single();if(threadError)throw threadError;session={thread_id:thread.id,access_key,name,email};localStorage.setItem(storageKey,JSON.stringify(session));connectVisitorRealtime();}
  const {error}=await visitorDb.from('visitor_chat_messages').insert({thread_id:session.thread_id,sender_role:'visitor',body});if(error)throw error;
  if(!session.notified){notifyEmail('Nova conversa no chat — Vibe Digital',session.name,session.email,body);session.notified=true;localStorage.setItem(storageKey,JSON.stringify(session))}else notifyEmail('Nova mensagem no chat — Vibe Digital',session.name,session.email,body);
  $('vibeChatBody').value='';await loadMessages();if(!window.vibeVisitorPoll){window.vibeVisitorPoll=window.setInterval(loadMessages,5000)}
 }catch(err){alert(err.message||'Não foi possível enviar a mensagem.')}finally{button.disabled=false}});
}
async function installAdminTools(){
 if(!location.pathname.endsWith('portal.html')||$('publicRequestsAdminPanel'))return;
 const {data:isAdmin,error}=await db.rpc('is_vibe_admin');if(error||!isAdmin)return;
 const main=document.querySelector('main');if(!main)return;
 const panel=document.createElement('section');panel.className='section-view admin-only';panel.id='publicRequestsAdminPanel';
 panel.innerHTML='<section class="panel"><div class="panel-head"><h3>Pedidos públicos <span id="publicAdminUnreadCount"></span></h3><small>ORÇAMENTOS, ALTERAÇÕES E CHAT DE VISITANTES</small><button type="button" class="action" id="enablePublicNotifications">Ativar notificações neste dispositivo</button></div><div id="publicQuotesAdmin">A carregar orçamentos…</div></section><section class="panel"><div class="panel-head"><h3>Chat de visitantes</h3><small>CONVERSAS DO SITE</small></div><div id="visitorThreadsAdmin">A carregar conversas…</div><div id="visitorThreadMessages"></div><form id="visitorAdminReply" class="hidden"><textarea id="visitorAdminReplyBody" maxlength="4000" required placeholder="Responder ao visitante…"></textarea><button class="primary small" type="submit">Enviar resposta</button></form></section><section class="panel"><div class="panel-head"><h3>Pedidos de alteração</h3></div><div id="changeRequestsAdmin">A carregar…</div></section><section class="panel"><div class="panel-head"><h3>Códigos de acompanhamento</h3><small>PARTILHA O CÓDIGO COM O CLIENTE</small></div><div id="projectTrackingCodesAdmin">A carregar códigos…</div></section><section class="panel"><div class="panel-head"><h3>Novidades públicas</h3></div><form id="publicNewsAdminForm"><div class="field"><label>Título<input id="newsTitle" maxlength="160" required></label></div><div class="field"><label>Resumo<textarea id="newsSummary" maxlength="500" required></textarea></label></div><div class="field"><label>Texto completo<textarea id="newsBody" maxlength="5000"></textarea></label></div><div class="field"><label>Imagem (opcional)<input id="newsImage" type="file" accept="image/png,image/jpeg,image/webp"></label></div><label><input id="newsPublish" type="checkbox"> Publicar no site</label><button class="primary small" type="submit">Guardar novidade</button><div class="feedback" id="newsAdminStatus"></div></form><div id="newsAdminList"></div></section>';
 main.append(panel);
 const enableNotifications=$('enablePublicNotifications');
 enableNotifications?.addEventListener('click',async()=>{
  if(!('Notification' in window)){showAdminToast('Este navegador não suporta notificações de ambiente de trabalho.');return}
  const permission=await Notification.requestPermission();
  showAdminToast(permission==='granted'?'Notificações ativadas neste dispositivo.':'As notificações não foram autorizadas.');
 });
 const navs=[document.getElementById('sideNav'),document.getElementById('mobileNav')].filter(Boolean);
 const ensurePublicNav=()=>navs.forEach(nav=>{if(nav.querySelector('[data-view="public-requests"]'))return;const b=document.createElement('button');b.type='button';b.className='side-link';b.dataset.view='public-requests';b.innerHTML='<span class="nav-icon">✉</span><span class="nav-label">Pedidos públicos</span>';nav.append(b);b.onclick=()=>{document.querySelectorAll('.section-view').forEach(v=>v.classList.remove('active'));panel.classList.add('active');document.querySelectorAll('[data-view]').forEach(x=>x.classList.toggle('active',x.dataset.view==='public-requests'));localStorage.setItem(adminSeenKey,String(Date.now()));previousUnread=0;load()};});
 ensurePublicNav();navs.forEach(nav=>new MutationObserver(ensurePublicNav).observe(nav,{childList:true}));
 let activeThread=null,activeChannel=null;
 const adminSeenKey='vibePublicAdminLastSeen';
 const getSeen=()=>Number(localStorage.getItem(adminSeenKey)||0);
 let previousUnread=null;
 const showAdminToast=message=>{
  let toast=$('publicAdminToast');
  if(!toast){toast=document.createElement('div');toast.id='publicAdminToast';toast.className='public-admin-toast';toast.setAttribute('role','status');document.body.append(toast)}
  toast.textContent=message;
  window.clearTimeout(showAdminToast.timer);
  showAdminToast.timer=window.setTimeout(()=>toast.remove(),5500);
 };
 const updateUnread=(q,t,c,m)=>{
  const since=getSeen();
  const total=(q.data||[]).filter(x=>new Date(x.created_at).getTime()>since).length+
   (m.data||[]).filter(x=>new Date(x.created_at).getTime()>since).length+
   (c.data||[]).filter(x=>new Date(x.created_at).getTime()>since).length;
  navs.forEach(nav=>nav.querySelectorAll('[data-view="public-requests"] .nav-label').forEach(label=>{label.innerHTML='Pedidos públicos'+(total?'<span class="public-admin-badge">'+total+'</span>':'')}));
  const heading=$('publicAdminUnreadCount');if(heading)heading.innerHTML=total?'<span class="public-admin-badge">'+total+' por ver</span>':'';
  if(previousUnread!==null&&total>previousUnread){showAdminToast('Tens novos pedidos ou mensagens na Vibe Digital.');if('Notification' in window&&Notification.permission==='granted'){try{new Notification('Vibe Digital — novo pedido',{body:'Tens novos pedidos ou mensagens para consultar.',icon:'/assets/vibe-mark.png'})}catch{}}}
  previousUnread=total;
 };
 const openPublicAdmin=()=>{
  document.querySelectorAll('.section-view').forEach(v=>v.classList.remove('active'));
  panel.classList.add('active');
  document.querySelectorAll('[data-view]').forEach(x=>x.classList.toggle('active',x.dataset.view==='public-requests'));
  localStorage.setItem(adminSeenKey,String(Date.now()));
  previousUnread=0;load();
 };
 const quotes=$('publicQuotesAdmin'),threads=$('visitorThreadsAdmin'),messages=$('visitorThreadMessages'),changes=$('changeRequestsAdmin'),newsList=$('newsAdminList'),reply=$('visitorAdminReply'),codes=$('projectTrackingCodesAdmin');
 const load=async()=>{
  const [q,t,c,n,p,m]=await Promise.all([db.from('public_quote_requests').select('*').order('created_at',{ascending:false}).limit(100),db.from('visitor_chat_threads').select('*').order('updated_at',{ascending:false}).limit(100),db.from('project_change_requests').select('*,projects(title)').order('created_at',{ascending:false}).limit(100),db.from('public_news').select('*').order('created_at',{ascending:false}),db.from('projects').select('id,title,public_tracking_code').not('public_tracking_code','is',null).order('created_at',{ascending:false}),db.from('visitor_chat_messages').select('id,created_at').eq('sender_role','visitor').order('created_at',{ascending:false}).limit(100)]);
  updateUnread(q,t,c,m);
  quotes.innerHTML=q.error?esc(q.error.message):(q.data||[]).length?'<div class="table-wrap"><table><thead><tr><th>Nome / Email</th><th>Serviço</th><th>Orçamento</th><th>Prazo</th><th>Pedido</th><th>Data</th><th>Estado</th></tr></thead><tbody>'+(q.data||[]).map(x=>'<tr><td><b>'+esc(x.name)+'</b><small>'+esc(x.email)+'</small></td><td>'+esc(x.service)+'</td><td>'+esc(x.budget)+'</td><td>'+esc(x.deadline)+'</td><td>'+esc(x.details)+'</td><td>'+new Date(x.created_at).toLocaleString('pt-PT')+'</td><td><select data-quote-status="'+x.id+'"><option '+(x.status==='Novo'?'selected':'')+'>Novo</option><option '+(x.status==='Em análise'?'selected':'')+'>Em análise</option><option '+(x.status==='Respondido'?'selected':'')+'>Respondido</option><option '+(x.status==='Arquivado'?'selected':'')+'>Arquivado</option></select></td></tr>').join('')+'</tbody></table></div>':'Ainda não há orçamentos.';
  quotes.querySelectorAll('[data-quote-status]').forEach(select=>select.onchange=async()=>{const {error}=await db.from('public_quote_requests').update({status:select.value}).eq('id',select.dataset.quoteStatus);if(error)showAdminToast('Não foi possível atualizar o pedido: '+error.message)});
  threads.innerHTML=t.error?esc(t.error.message):(t.data||[]).length?(t.data||[]).map(x=>'<button class="action" data-vthread="'+x.id+'">'+esc(x.visitor_name)+' · '+esc(x.visitor_email)+' · '+new Date(x.updated_at).toLocaleString('pt-PT')+'</button>').join('<br>'):'Ainda não há conversas.';
  threads.querySelectorAll('[data-vthread]').forEach(b=>b.onclick=()=>openThread(b.dataset.vthread,(t.data||[]).find(x=>x.id===b.dataset.vthread)));
  if(codes)codes.innerHTML=p.error?esc(p.error.message):(p.data||[]).length?'<div class="table-wrap"><table><thead><tr><th>Projeto</th><th>Código privado</th></tr></thead><tbody>'+(p.data||[]).map(x=>'<tr><td>'+esc(x.title)+'</td><td><b>'+esc(x.public_tracking_code)+'</b></td></tr>').join('')+'</tbody></table></div>':'Ainda não há projetos com código.';
  changes.innerHTML=c.error?esc(c.error.message):(c.data||[]).length?(c.data||[]).map(x=>'<article class="public-news-card"><b>'+esc(x.projects?.title||'Projeto')+'</b><p>'+esc(x.customer_name)+' · '+esc(x.customer_email)+'</p><p>'+esc(x.details)+'</p><small>'+new Date(x.created_at).toLocaleString('pt-PT')+'</small><label>Estado <select data-change-status="'+x.id+'"><option '+(x.status==='Novo'?'selected':'')+'>Novo</option><option '+(x.status==='Em análise'?'selected':'')+'>Em análise</option><option '+(x.status==='A aguardar cliente'?'selected':'')+'>A aguardar cliente</option><option '+(x.status==='Concluído'?'selected':'')+'>Concluído</option><option '+(x.status==='Recusado'?'selected':'')+'>Recusado</option></select></label></article>').join(''):'Ainda não há pedidos de alteração.';
  changes.querySelectorAll('[data-change-status]').forEach(select=>select.onchange=async()=>{const {error}=await db.from('project_change_requests').update({status:select.value}).eq('id',select.dataset.changeStatus);if(error)showAdminToast('Não foi possível atualizar a alteração: '+error.message)});
  newsList.innerHTML=(n.data||[]).map(x=>'<p>'+(x.image_path?'<img src="'+esc(db.storage.from("vibe-portfolio").getPublicUrl(x.image_path).data.publicUrl)+'" alt="" style="width:52px;height:38px;object-fit:cover;border-radius:6px;vertical-align:middle"> ':'')+esc(x.title)+' · '+(x.is_published?'Publicado':'Rascunho')+' <button class="action" data-news-toggle="'+x.id+'" data-published="'+x.is_published+'">'+(x.is_published?'Ocultar':'Publicar')+'</button> <button class="action" data-news-delete="'+x.id+'">Apagar</button></p>').join('');
  newsList.querySelectorAll('[data-news-toggle]').forEach(b=>b.onclick=async()=>{await db.from('public_news').update({is_published:b.dataset.published!=='true'}).eq('id',b.dataset.newsToggle);load()});
  newsList.querySelectorAll('[data-news-delete]').forEach(b=>b.onclick=async()=>{if(confirm('Apagar esta novidade?')){await db.from('public_news').delete().eq('id',b.dataset.newsDelete);load()}});
 };
 async function openThread(id,thread){activeThread={id,thread};const {data,error}=await db.from('visitor_chat_messages').select('*').eq('thread_id',id).order('created_at');messages.innerHTML=error?esc(error.message):(data||[]).map(m=>'<div class="item"><div><b>'+(m.sender_role==='admin'?'Vibe Digital':esc(thread.visitor_name))+'</b><p>'+esc(m.body)+'</p><small>'+new Date(m.created_at).toLocaleString('pt-PT')+'</small></div></div>').join('');reply.classList.remove('hidden');if(activeChannel)db.removeChannel(activeChannel);activeChannel=db.channel('admin-visitor-'+id).on('postgres_changes',{event:'INSERT',schema:'public',table:'visitor_chat_messages',filter:'thread_id=eq.'+id},()=>openThread(id,thread)).subscribe()}
 reply.addEventListener('submit',async e=>{e.preventDefault();if(!activeThread)return;const body=safe($('visitorAdminReplyBody').value);if(!body)return;const {error}=await db.from('visitor_chat_messages').insert({thread_id:activeThread.id,sender_role:'admin',body});if(error){alert(error.message);return}$('visitorAdminReplyBody').value='';openThread(activeThread.id,activeThread.thread);});
 $('publicNewsAdminForm').addEventListener('submit',async e=>{
  e.preventDefault();const status=$('newsAdminStatus'),file=$('newsImage').files?.[0];let image_path='';
  try{
   if(file){
    if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('A imagem tem de ser JPG, PNG ou WebP.');
    if(file.size>10*1024*1024)throw new Error('A imagem não pode ultrapassar 10 MB.');
    const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
    image_path='news/'+crypto.randomUUID()+'.'+ext;
    const {error:uploadError}=await db.storage.from('vibe-portfolio').upload(image_path,file,{contentType:file.type,upsert:false});
    if(uploadError)throw uploadError;
   }
   const {error}=await db.from('public_news').insert({title:safe($('newsTitle').value),summary:safe($('newsSummary').value),body:safe($('newsBody').value),image_path,is_published:$('newsPublish').checked});
   if(error)throw error;
   status.textContent='Novidade guardada.';e.currentTarget.reset();load();
  }catch(error){status.textContent=error.message||'Não foi possível guardar a novidade.'}
 });
 await load();
 const channel=db.channel('vibe-public-admin').on('postgres_changes',{event:'*',schema:'public',table:'public_quote_requests'},load).on('postgres_changes',{event:'*',schema:'public',table:'visitor_chat_threads'},load).on('postgres_changes',{event:'INSERT',schema:'public',table:'visitor_chat_messages'},load).on('postgres_changes',{event:'*',schema:'public',table:'project_change_requests'},load).subscribe();
 window.setInterval(load,7000);
}
const bootAdminTools=()=>{const app=$('appView');if(app&&!app.classList.contains('hidden'))installAdminTools()};
const boot=()=>{installEmailOptions();if(!location.pathname.endsWith('portal.html')){installQuoteForm();installVisitorChat()}bootAdminTools()};
function installEmailOptions(){
 const link=$('vibeEmailOptionsLink'),modal=$('vibeEmailOptionsModal');if(!link||!modal||link.dataset.bound)return;link.dataset.bound='1';
 const close=()=>{modal.hidden=true;link.focus()};
 link.addEventListener('click',e=>{e.preventDefault();modal.hidden=false;modal.querySelector('a')?.focus()});
 $('vibeEmailOptionsClose')?.addEventListener('click',close);
 modal.addEventListener('click',e=>{if(e.target===modal)close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.hidden)close()});
}
window.addEventListener('vibe:client-ready',()=>{installTrackingAndNews();installEmailOptions()});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
const appView=$('appView');if(appView){new MutationObserver(bootAdminTools).observe(appView,{attributes:true,attributeFilter:['class']});const adminBootTimer=window.setInterval(()=>{if($('publicRequestsAdminPanel'))window.clearInterval(adminBootTimer);else bootAdminTools()},1800)}
})();
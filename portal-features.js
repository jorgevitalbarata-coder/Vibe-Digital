(() => {
'use strict';
const B=()=>window.vibePortalBridge, db=()=>B()?.getSupabase?.(), me=()=>B()?.getUser?.();
const isAdmin=()=>B()?.getIsAdmin?.()===true && B()?.getIsClientUI?.()!==true;
const preview=()=>B()?.getIsClientUI?.()===true && B()?.getIsAdmin?.()===true;
const clientId=()=>B()?.getActiveClientId?.()||me()?.id||null;
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=v=>v?new Date(String(v).length===10?v+'T12:00:00':v).toLocaleDateString('pt-PT'):'—';
const defaults=[['perfil','Confirma os teus dados','Revê o nome, o email e os contactos associados à tua conta.',10],['marca','Partilha a identidade da marca','Disponibiliza o logótipo, as cores e algumas referências da marca.',20],['briefing','Define os objetivos','Explica o público, os serviços e os resultados que pretendes alcançar.',30],['materiais','Disponibiliza materiais','Coloca os ficheiros essenciais no Centro de Ficheiros.',40],['arranque','Confirma o plano de trabalho','Revê o âmbito do projeto e os próximos passos com a Vibe Digital.',50]];
let started=false,loading=false,queued=false,historyTerm='',historyType='',templateTerm='',templateCategory='',helpTerm='',historyClient='',editingHelp=null,editingTemplate=null;
const data={tasks:[],onboard:[],templates:[],goals:[],rules:[],codes:[],referrals:[],articles:[],notifications:[],history:[],errors:{}};
function addStyles(){
 if($('vibeNewFeaturesCSS'))return;
 const s=document.createElement('style');s.id='vibeNewFeaturesCSS';
 s.textContent='.vibe-extra{margin-top:16px}.vibe-extra-error{padding:10px 12px;background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;border-radius:10px;font-size:11px;line-height:1.55;margin:10px 0}.vibe-extra-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.vibe-extra-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0}.vibe-extra-form .field{margin:0;min-width:0}.vibe-extra-form .full{grid-column:1/-1}.vibe-extra-form label{display:block;color:var(--muted);font-size:11px;font-weight:800;margin-bottom:5px}.vibe-extra-form input,.vibe-extra-form select,.vibe-extra-form textarea,.vibe-extra-toolbar input,.vibe-extra-toolbar select{width:100%;min-width:0;border:1px solid var(--line);border-radius:10px;background:#fff;color:var(--ink);padding:10px 12px;font:inherit;font-size:12px}.vibe-extra-form textarea{min-height:84px;resize:vertical}.vibe-extra-form button{justify-self:start}.vibe-extra-toolbar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:10px 0}.vibe-extra-toolbar>*{flex:1;min-width:150px}.vibe-extra-list{display:grid;gap:8px;margin-top:12px}.vibe-extra-row{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:12px 0;border-top:1px solid var(--line)}.vibe-extra-row:first-child{border-top:0}.vibe-extra-main{min-width:0;flex:1}.vibe-extra-main b{display:block;font-size:12px;color:var(--navy)}.vibe-extra-main small{display:block;color:var(--muted);font-size:10px;margin-top:4px;line-height:1.55}.vibe-extra-main p{white-space:pre-wrap;overflow-wrap:anywhere;font-size:11px;line-height:1.6;margin:7px 0 0;color:var(--ink)}.vibe-extra-actions{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.vibe-extra-empty{padding:16px;border:1px dashed var(--line);border-radius:11px;text-align:center;color:var(--muted);font-size:11px}.vibe-extra-progress{height:8px;background:var(--pale);border-radius:99px;overflow:hidden;margin:8px 0}.vibe-extra-progress span{display:block;height:100%;background:var(--blue);border-radius:inherit}.vibe-extra-body{white-space:pre-wrap;background:var(--pale);border-radius:10px;padding:12px;margin-top:8px;font-size:11px;line-height:1.65;overflow-wrap:anywhere}.vibe-extra-code{font:800 21px Manrope;letter-spacing:3px;color:var(--blue);padding:10px 14px;border:1px dashed var(--blue);border-radius:10px;display:inline-block;background:var(--pale)}.vibe-extra-article{border:1px solid var(--line);border-radius:12px;padding:14px;background:#fff}.vibe-extra-article h4{margin:0 0 5px;color:var(--navy);font:800 14px Manrope}.vibe-extra-article p{margin:0;color:var(--muted);font-size:11px;line-height:1.6}.vibe-extra-check{display:flex;align-items:flex-start;gap:10px;padding:12px 0;border-top:1px solid var(--line)}.vibe-extra-check input{width:17px;height:17px;margin-top:2px;accent-color:var(--blue)}.vibe-extra-check label{flex:1;font-size:12px;font-weight:800}.vibe-extra-check small{display:block;font-size:10px;font-weight:400;color:var(--muted);margin-top:4px;line-height:1.5}.vibe-extra-note,.vibe-extra-status{font-size:10px;color:var(--muted);line-height:1.6}.vibe-extra-status{min-height:16px;margin-top:8px}@media(max-width:700px){.vibe-extra-grid,.vibe-extra-form{grid-template-columns:1fr}.vibe-extra-form .full{grid-column:1}.vibe-extra-row{flex-direction:column}.vibe-extra-actions{width:100%}}';
 document.head.appendChild(s);
}
function ensureViews(){
 const main=document.querySelector('#appView .main');if(!main)return;
 ['referrals','help'].forEach(id=>{if(!$('view-'+id)){const n=document.createElement('div');n.className='section-view';n.id='view-'+id;main.appendChild(n)}});
}
const adminPanelIds=['vibeTasksHomePanel','vibeTasksProjectPanel','vibeOnboardHomePanel','vibeOnboardAdminPanel','vibeGoalsPanel','vibeRulesPanel'];
function panel(parent,id,title,sub,body,prepend){
 const p=$(parent);if(!p)return;
 let box=$(id);if(!box){box=document.createElement('section');box.id=id;box.className='panel vibe-extra';if(prepend)p.prepend(box);else p.appendChild(box)}
 const restricted=adminPanelIds.includes(id);
 box.classList.toggle('admin-only',restricted);
 box.hidden=restricted&&!isAdmin();
 box.innerHTML='<div class="panel-head"><div><h3>'+esc(title)+'</h3><small>'+esc(sub)+'</small></div></div>'+body;
}
function say(id,t){if($(id))$(id).textContent=t}
function featureError(...tables){
 const labels={internal_tasks:'tarefas internas',onboarding_steps:'onboarding',activity_logs:'histórico de atividade',content_templates:'modelos de conteúdo',business_goals:'objetivos e métricas',automation_rules:'automações',client_notifications:'notificações'};
 const issues=tables.filter(table=>data.errors[table]).map(table=>labels[table]+' — '+data.errors[table]);
 return issues.length?'<div class="vibe-extra-error">Não foi possível carregar '+esc(issues.join(' · '))+'. Os restantes dados continuam disponíveis.</div>':'';
}
function customerRows(){return (B()?.getProfiles?.()||[]).filter(p=>p&&p.id&&p.id!==me()?.id&&p.id!=='bafc9688-be59-40ef-984f-59bedc9757aa'&&String(p.email||'').toLowerCase()!=='vibedigital.suport@gmail.com')}
async function query(table,setup){let q=db().from(table).select('*');if(setup)q=setup(q);const {data:result,error}=await q;if(error){data.errors[table]=error.message;console.error('Vibe Digital · '+table+':',error);return []}delete data.errors[table];return result||[]}
async function activity(client,message,type){
 const {error}=await db().from('activity_logs').insert({actor_id:me().id,client_id:client||null,event:'Funcionalidade Vibe Digital',details:message,event_type:type||'vibe_feature',description:message});
 if(error)console.warn('Histórico:',error.message);
}
async function load(){
 if(!db()||!me())return;if(loading){queued=true;return}loading=true;
 try{
  const a=isAdmin();
  const result=await Promise.all([
   a?query('internal_tasks',q=>q.order('due_date',{ascending:true,nullsFirst:false})):Promise.resolve([]),
   query('onboarding_steps',q=>q.order('sort_order')),
   query('content_templates',q=>q.order('category').order('title')),
   a?query('business_goals',q=>q.order('created_at',{ascending:false})):Promise.resolve([]),
   a?query('automation_rules',q=>q.order('event_type')):Promise.resolve([]),
   query('referral_codes'),
   query('referral_leads',q=>q.order('created_at',{ascending:false})),
   query('help_articles',q=>q.order('sort_order').order('title')),
   a?Promise.resolve([]):query('client_notifications',q=>q.order('created_at',{ascending:false}).limit(100)),
   query('activity_logs',q=>q.order('created_at',{ascending:false}).limit(500))
  ]);
  [data.tasks,data.onboard,data.templates,data.goals,data.rules,data.codes,data.referrals,data.articles,data.notifications,data.history]=result;
  if(!a)data.notifications=data.notifications.filter(n=>n.client_id===clientId());
  if(a){
   const have=new Set(data.onboard.map(x=>x.client_id+'|'+x.step_key)),missing=[];
   customerRows().forEach(p=>defaults.forEach(([key,title,description,order])=>{if(!have.has(p.id+'|'+key))missing.push({client_id:p.id,step_key:key,title,description,sort_order:order})}));
   if(missing.length){const {error}=await db().from('onboarding_steps').upsert(missing,{onConflict:'client_id,step_key',ignoreDuplicates:true});if(!error)data.onboard=await query('onboarding_steps',q=>q.order('sort_order'));else{data.errors.onboarding_steps=error.message;console.warn('Onboarding:',error.message)}}
  }
  if(!a&&!preview()&&clientId()&&!data.codes.some(x=>x.client_id===clientId()))await makeCode(false);
  delete data.errors.module;
  render();
 }catch(error){console.error('Não foi possível carregar as funcionalidades adicionais:',error);data.errors.module=error?.message||String(error);render()}
 finally{loading=false;if(queued){queued=false;setTimeout(load,300)}}
}
function pill(v){return '<span class="tag blue">'+esc(v)+'</span>'}
function renderTasks(){
 if(!isAdmin())return;
 const taskItems=data.tasks.map(t=>{
  const c=customerRows().find(p=>p.id===t.client_id);
  return '<div class="vibe-extra-row"><div class="vibe-extra-main"><b>'+esc(t.title)+'</b><small>'+esc(c?.full_name||'Interna')+' · '+esc(t.assignee_name||'Sem responsável')+' · '+date(t.due_date)+' · '+esc(t.priority)+'</small></div><div class="vibe-extra-actions">'+pill(t.status)+'<select class="action" data-task-state="'+esc(t.id)+'"><option '+(t.status==='Por fazer'?'selected':'')+'>Por fazer</option><option '+(t.status==='Em curso'?'selected':'')+'>Em curso</option><option '+(t.status==='Concluída'?'selected':'')+'>Concluída</option></select><button class="action" data-task-delete="'+esc(t.id)+'">Eliminar</button></div></div>';
 });
 const taskRows=taskItems.join('')||'<div class="vibe-extra-empty">Ainda não existem tarefas internas.</div>';
 const clientOptions=customerRows().map(p=>'<option value="'+esc(p.id)+'">'+esc(p.full_name||p.email)+'</option>').join('');
 const projectOptions=(B()?.getProjects?.()||[]).map(p=>'<option value="'+esc(p.id)+'" data-client="'+esc(p.client_id)+'">'+esc(p.title)+'</option>').join('');
 const form='<form id="vTaskForm" class="vibe-extra-form"><div class="field"><label for="vTaskTitle">Tarefa</label><input id="vTaskTitle" required maxlength="180" placeholder="Ex.: Rever calendário editorial"></div><div class="field"><label for="vTaskClient">Cliente (opcional)</label><select id="vTaskClient"><option value="">Interna / sem cliente</option>'+clientOptions+'</select></div><div class="field"><label for="vTaskProject">Projeto (opcional)</label><select id="vTaskProject"><option value="">Sem projeto</option>'+projectOptions+'</select></div><div class="field"><label for="vTaskAssignee">Responsável</label><input id="vTaskAssignee" maxlength="120"></div><div class="field"><label for="vTaskPriority">Prioridade</label><select id="vTaskPriority"><option>Normal</option><option>Baixa</option><option>Alta</option><option>Urgente</option></select></div><div class="field"><label for="vTaskDue">Prazo</label><input id="vTaskDue" type="date"></div><div class="field full"><label for="vTaskDescription">Descrição</label><textarea id="vTaskDescription" maxlength="3000"></textarea></div><button class="primary small" type="submit">Criar tarefa</button><span class="vibe-extra-status" id="vTaskStatus"></span></form>';
 panel('view-overview','vibeTasksHomePanel','Tarefas internas','APENAS ADMINISTRAÇÃO',featureError('internal_tasks')+(taskItems.length?taskItems.slice(0,5).join(''):'<div class="vibe-extra-empty">Ainda não existem tarefas internas. Podes criar e organizar tarefas na gestão de tarefas.</div>')+'<button type="button" class="action" data-open-view="projects">Abrir gestão de tarefas</button>',true);
 panel('view-projects','vibeTasksProjectPanel','Gestão de tarefas internas','ORGANIZAÇÃO DA EQUIPA',featureError('internal_tasks')+form+'<div class="vibe-extra-list">'+taskRows+'</div>',true);
}
async function createTask(e){
 e.preventDefault();if(!isAdmin())return;
 const c=$('vTaskClient').value||null,p=$('vTaskProject').value||null,project=(B()?.getProjects?.()||[]).find(x=>x.id===p);
 if(p&&(!project||project.client_id!==c)){say('vTaskStatus','O projeto não pertence ao cliente selecionado.');return}
 const payload={title:$('vTaskTitle').value.trim(),description:$('vTaskDescription').value.trim(),client_id:c,project_id:p,assignee_name:$('vTaskAssignee').value.trim(),priority:$('vTaskPriority').value,due_date:$('vTaskDue').value||null,created_by:me().id};
 const {error}=await db().from('internal_tasks').insert(payload);if(error){say('vTaskStatus',error.message);return}
 e.currentTarget.reset();await activity(c,'Tarefa interna criada: '+payload.title,'task_created');await load();say('vTaskStatus','Tarefa criada.');
}
async function updateTask(id,status){if(!isAdmin())return;const t=data.tasks.find(x=>x.id===id);const {error}=await db().from('internal_tasks').update({status,updated_at:new Date().toISOString()}).eq('id',id);if(error){alert(error.message);return}if(status==='Concluída'&&t)await activity(t.client_id,'Tarefa concluída: '+t.title,'task_completed');await load()}
async function deleteTask(id){if(!isAdmin()||!confirm('Eliminar esta tarefa interna?'))return;const {error}=await db().from('internal_tasks').delete().eq('id',id);if(error)alert(error.message);else await load()}
function renderOnboarding(){
 if(!isAdmin()){
  const items=data.onboard.filter(x=>x.client_id===clientId()).sort((a,b)=>a.sort_order-b.sort_order);
  const done=items.filter(x=>x.is_completed).length,pc=items.length?Math.round(done/items.length*100):0;
  const steps=items.map(x=>'<div class="vibe-extra-check"><input type="checkbox" data-onboard="'+esc(x.id)+'" '+(x.is_completed?'checked':'')+' '+(preview()?'disabled':'')+'><label>'+esc(x.title)+'<small>'+esc(x.description)+'</small></label><span class="vibe-extra-note">'+(x.is_completed?'Concluída':'Por concluir')+'</span></div>').join('');
  const content=items.length?steps:'<div class="vibe-extra-empty">As etapas de integração ainda estão a ser preparadas. Atualiza o portal dentro de instantes.</div>';
  panel('view-overview','vibeOnboardPanel','Primeiros passos','ACOMPANHAMENTO DA TUA INTEGRAÇÃO',featureError('onboarding_steps')+'<b>'+done+' de '+items.length+' etapas concluídas</b><div class="vibe-extra-progress"><span style="width:'+pc+'%"></span></div><small class="vibe-extra-note">'+pc+'% concluído</small><div class="vibe-extra-list">'+content+'</div>',true);
 }else{
  const clients=customerRows();
  const totals=clients.reduce((acc,p)=>{
   const steps=data.onboard.filter(x=>x.client_id===p.id);
   acc.total+=steps.length;acc.done+=steps.filter(x=>x.is_completed).length;
   if(steps.length&&steps.some(x=>!x.is_completed))acc.pending++;
   return acc;
  },{total:0,done:0,pending:0});
  const overall=totals.total?Math.round(totals.done/totals.total*100):0;
  const homeBody=featureError('onboarding_steps')+'<div class="vibe-extra-grid"><article class="vibe-extra-article"><h4>'+clients.length+'</h4><p>Clientes acompanhados</p></article><article class="vibe-extra-article"><h4>'+totals.done+'/'+totals.total+'</h4><p>Etapas concluídas</p></article><article class="vibe-extra-article"><h4>'+overall+'%</h4><p>Progresso global</p></article></div><div class="vibe-extra-progress"><span style="width:'+overall+'%"></span></div><p class="vibe-extra-note">'+totals.pending+' cliente(s) com etapas por concluir.</p><button type="button" class="action" data-open-view="clients">Ver acompanhamento por cliente</button>';
  panel('view-overview','vibeOnboardHomePanel','Onboarding de clientes','RESUMO DA INTEGRAÇÃO',homeBody);
  const list=clients.map(p=>{
   const steps=data.onboard.filter(x=>x.client_id===p.id).sort((a,b)=>a.sort_order-b.sort_order);
   const done=steps.filter(x=>x.is_completed).length,pc=steps.length?Math.round(done/steps.length*100):0;
   const details=steps.map(x=>'<div class="vibe-extra-row"><div class="vibe-extra-main"><b>'+esc(x.title)+'</b><small>'+(x.is_completed?'Concluída':'Por concluir')+' · '+esc(x.description)+'</small></div></div>').join('');
   return '<article class="vibe-extra-article"><h4>'+esc(p.full_name||p.email||'Cliente')+'</h4><p>'+done+' de '+steps.length+' etapas concluídas · '+pc+'%</p><div class="vibe-extra-progress"><span style="width:'+pc+'%"></span></div><div class="vibe-extra-list">'+(details||'<div class="vibe-extra-empty">A preparar as etapas de integração deste cliente.</div>')+'</div></article>';
  }).join('');
  const empty=clients.length?'':'<div class="vibe-extra-empty">Ainda não foram carregadas contas de cliente. O portal atualiza esta lista quando termina de carregar os perfis.</div>';
  panel('view-clients','vibeOnboardAdminPanel','Acompanhamento de onboarding','PROGRESSO DOS NOVOS CLIENTES',featureError('onboarding_steps')+'<div class="vibe-extra-grid">'+list+empty+'</div>',true);
 }
}
async function toggleOnboard(id,checked){if(preview())return;const row=data.onboard.find(x=>x.id===id);if(!row||row.client_id!==clientId())return;const {error}=await db().from('onboarding_steps').update({is_completed:checked,completed_at:checked?new Date().toISOString():null,updated_at:new Date().toISOString()}).eq('id',id).eq('client_id',clientId());if(error)alert(error.message);else{await activity(clientId(),(checked?'Etapa concluída: ':'Etapa reaberta: ')+row.title,'onboarding');await load()}}
function historyKey(row){return String(row.event_type||row.event||'activity').trim().toLowerCase()||'activity'}
function historyLabel(row){
 const key=historyKey(row),labels={project:'Projeto',project_request:'Pedido de projeto',file:'Ficheiro',onboarding:'Integração',template:'Modelo de conteúdo',template_copy:'Modelo copiado',template_download:'Modelo descarregado',help_article:'Centro de ajuda',task_created:'Tarefa criada',task_completed:'Tarefa concluída',referral:'Recomendação',project_status_changed:'Estado do projeto',content_published:'Conteúdo publicado'};
 return labels[key]||row.event||'Atividade';
}
function applyHistoryFilters(){
 const search=historyTerm.toLocaleLowerCase('pt-PT');let visible=0;
 document.querySelectorAll('#vHistoryEntries [data-history-row]').forEach(row=>{
  const text=(row.dataset.historyText||'').toLocaleLowerCase('pt-PT');
  const matches=(!search||text.includes(search))&&(!historyType||row.dataset.historyKind===historyType);
  row.hidden=!matches;if(matches)visible++;
 });
 say('vHistoryCount',visible+' registo(s)');
 const empty=$('vHistoryNoResults'),hasRows=Boolean(document.querySelector('#vHistoryEntries [data-history-row]'));if(empty)empty.hidden=visible!==0||!hasRows;
}
function renderHistory(){
 const list=data.history.filter(x=>isAdmin()?(!historyClient||x.client_id===historyClient):x.client_id===clientId());
 const types=[...new Map(list.map(x=>[historyKey(x),historyLabel(x)])).entries()].sort((a,b)=>a[1].localeCompare(b[1],'pt-PT'));
 const clientOptions=customerRows().map(p=>'<option value="'+esc(p.id)+'" '+(historyClient===p.id?'selected':'')+'>'+esc(p.full_name||p.email)+'</option>').join('');
 const typeOptions=types.map(([key,label])=>'<option value="'+esc(key)+'" '+(historyType===key?'selected':'')+'>'+esc(label)+'</option>').join('');
 const rows=list.map(x=>{
  const title=x.description||x.details||historyLabel(x),detail=x.description&&x.details&&x.description!==x.details?x.details:'';
  const clientName=isAdmin()?customerRows().find(p=>p.id===x.client_id)?.full_name||'Administração':'A tua conta';
  const stamp=x.created_at?new Date(x.created_at):null;
  const time=stamp&&!Number.isNaN(stamp.getTime())?stamp.toLocaleString('pt-PT',{dateStyle:'short',timeStyle:'short'}):'Data indisponível';
  return '<article class="vibe-extra-row" data-history-row data-history-kind="'+esc(historyKey(x))+'" data-history-text="'+esc([title,detail,x.event,x.event_type,clientName].join(' '))+'"><div class="vibe-extra-main"><b>'+esc(title)+'</b><small>'+esc(historyLabel(x))+' · '+time+(isAdmin()?' · '+esc(clientName):'')+'</small>'+(detail?'<p>'+esc(detail)+'</p>':'')+'</div></article>';
 }).join('');
 const body=featureError('activity_logs')+'<div class="vibe-extra-grid"><article class="vibe-extra-article"><h4>'+list.length+'</h4><p>Registos disponíveis</p></article><article class="vibe-extra-article"><h4>'+types.length+'</h4><p>Tipos de atividade</p></article></div><div class="vibe-extra-toolbar"><input id="vHistorySearch" type="search" value="'+esc(historyTerm)+'" placeholder="Pesquisar no histórico…"><select id="vHistoryType"><option value="">Todos os tipos</option>'+typeOptions+'</select>'+(isAdmin()?'<select id="vHistoryClient"><option value="">Todos os clientes</option>'+clientOptions+'</select>':'')+'<button type="button" class="action" id="vHistoryRefresh">Atualizar</button><span class="vibe-extra-note" id="vHistoryCount">'+list.length+' registo(s)</span></div><div id="vHistoryEntries" class="vibe-extra-list">'+(rows||'<div class="vibe-extra-empty">Ainda não existem atividades registadas.</div>')+'</div><div id="vHistoryNoResults" class="vibe-extra-empty" hidden>Não existem atividades para os filtros selecionados.</div>';
 panel('view-overview','vibeHistoryPanel','Histórico de atividade','REGISTOS DA CONTA E DO PORTAL',body);
 applyHistoryFilters();
}
function applyTemplateFilters(){
 const search=templateTerm.toLocaleLowerCase('pt-PT');let visible=0;
 document.querySelectorAll('#vTemplateCards [data-template-card]').forEach(card=>{
  const text=(card.dataset.templateSearch||'').toLocaleLowerCase('pt-PT'),category=card.dataset.templateCategory||'';
  const matches=(!search||text.includes(search))&&(!templateCategory||category===templateCategory);
  card.hidden=!matches;if(matches)visible++;
 });
 say('vTemplateCount',visible+' modelo(s)');
 const empty=$('vTemplateNoResults'),hasCards=Boolean(document.querySelector('#vTemplateCards [data-template-card]'));if(empty)empty.hidden=visible!==0||!hasCards;
}
function renderTemplates(){
 const a=isAdmin(),list=data.templates.filter(x=>a||x.is_published);
 const categories=[...new Set(list.map(x=>x.category||'Geral'))].sort((x,y)=>x.localeCompare(y,'pt-PT'));
 const categoryOptions=categories.map(x=>'<option value="'+esc(x)+'" '+(templateCategory===x?'selected':'')+'>'+esc(x)+'</option>').join('');
 let body=a?'<form id="vTemplateForm" class="vibe-extra-form"><div class="field"><label for="vTemplateTitle">Nome do modelo</label><input id="vTemplateTitle" required maxlength="160"></div><div class="field"><label for="vTemplateCategory">Categoria</label><input id="vTemplateCategory" required maxlength="60" value="Geral"></div><div class="field full"><label for="vTemplateDescription">Descrição</label><input id="vTemplateDescription" maxlength="500"></div><div class="field full"><label for="vTemplateBody">Conteúdo</label><textarea id="vTemplateBody" required maxlength="30000"></textarea></div><label class="vibe-extra-note"><input id="vTemplatePublish" type="checkbox" checked> Disponibilizar aos clientes</label><button class="primary small" type="submit">Guardar modelo</button><button class="secondary small" id="vTemplateCancel" type="button" hidden>Cancelar edição</button><span id="vTemplateStatus" class="vibe-extra-status"></span></form>':'<p class="vibe-extra-note">Modelos disponibilizados pela Vibe Digital para consultar, copiar ou descarregar.</p>';
 body=featureError('content_templates')+body;
 body+='<div class="vibe-extra-toolbar"><input id="vTemplateSearch" type="search" value="'+esc(templateTerm)+'" placeholder="Pesquisar modelos…"><select id="vTemplateCategoryFilter"><option value="">Todas as categorias</option>'+categoryOptions+'</select><span class="vibe-extra-note" id="vTemplateCount">'+list.length+' modelo(s)</span></div><div class="vibe-extra-grid" id="vTemplateCards">'+(list.map(t=>'<article class="vibe-extra-article" data-template-card data-template-category="'+esc(t.category||'Geral')+'" data-template-search="'+esc([t.title,t.category,t.description,t.body].join(' '))+'"><h4>'+esc(t.title)+'</h4><p>'+esc(t.category)+' · '+esc(t.description)+'</p><div class="vibe-extra-body">'+esc(t.body)+'</div><div class="vibe-extra-actions"><button class="action" data-tcopy="'+esc(t.id)+'">Copiar</button><button class="action" data-tdownload="'+esc(t.id)+'">Descarregar</button>'+(a?'<button class="action" data-tedit="'+esc(t.id)+'">Editar</button><button class="action" data-ttoggle="'+esc(t.id)+'">'+(t.is_published?'Ocultar':'Publicar')+'</button><button class="action" data-tdelete="'+esc(t.id)+'">Eliminar</button>':'')+'</div></article>').join('')||'<div class="vibe-extra-empty">Ainda não existem modelos '+(a?'criados':'publicados')+'.</div>')+'</div><div id="vTemplateNoResults" class="vibe-extra-empty" hidden>Não existem modelos para os filtros selecionados.</div>';
 panel('view-files','vibeTemplatesPanel','Biblioteca de modelos','MODELOS REUTILIZÁVEIS',body,true);
 applyTemplateFilters();
}
async function saveTemplate(e){e.preventDefault();if(!isAdmin())return;const p={title:$('vTemplateTitle').value.trim(),category:$('vTemplateCategory').value.trim(),description:$('vTemplateDescription').value.trim(),body:$('vTemplateBody').value,is_published:$('vTemplatePublish').checked,created_by:me().id};const q=editingTemplate?db().from('content_templates').update({...p,updated_at:new Date().toISOString()}).eq('id',editingTemplate):db().from('content_templates').insert(p);const {error}=await q;if(error){say('vTemplateStatus',error.message);return}editingTemplate=null;e.currentTarget.reset();if($('vTemplateCancel'))$('vTemplateCancel').hidden=true;await activity(null,'Modelo guardado: '+p.title,'template');await load();say('vTemplateStatus','Modelo guardado.')}
function editTemplate(id){if(!isAdmin())return;const t=data.templates.find(x=>x.id===id);if(!t)return;editingTemplate=id;$('vTemplateTitle').value=t.title;$('vTemplateCategory').value=t.category;$('vTemplateDescription').value=t.description||'';$('vTemplateBody').value=t.body||'';$('vTemplatePublish').checked=t.is_published;$('vTemplateCancel').hidden=false;$('vTemplateTitle').focus()}
async function changeTemplate(id){if(!isAdmin())return;const t=data.templates.find(x=>x.id===id);if(!t)return;const next=!t.is_published;const {error}=await db().from('content_templates').update({is_published:next,updated_at:new Date().toISOString()}).eq('id',id);if(error){alert(error.message);return}await activity(null,(next?'Modelo publicado: ':'Modelo ocultado: ')+t.title,'template');await load()}
async function removeTemplate(id){if(!isAdmin()||!confirm('Eliminar este modelo?'))return;const t=data.templates.find(x=>x.id===id);const {error}=await db().from('content_templates').delete().eq('id',id);if(error){alert(error.message);return}await activity(null,'Modelo eliminado: '+(t?.title||'Modelo'),'template');await load()}
function download(name,content){const u=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download=name.replace(/[\\/:*?"<>|]+/g,'-');document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(u)}
function renderGoals(){
 if(!isAdmin())return;
 const items=data.goals.map(g=>{const pc=Math.min(100,Math.round(Number(g.current_value)/Number(g.target_value)*100));return '<div class="vibe-extra-row"><div class="vibe-extra-main"><b>'+esc(g.title)+'</b><small>'+esc(g.description)+' · '+esc(g.current_value)+' / '+esc(g.target_value)+' '+esc(g.unit)+' · '+(g.period_end?'Até '+date(g.period_end):'Sem data limite')+'</small><div class="vibe-extra-progress"><span style="width:'+pc+'%"></span></div></div><div class="vibe-extra-actions"><button class="action" data-goal-add="'+esc(g.id)+'">+1</button><button class="action" data-goal-edit="'+esc(g.id)+'">Editar valores</button><button class="action" data-goal-delete="'+esc(g.id)+'">Eliminar</button></div></div>'}).join('');
 const body=featureError('business_goals')+'<form id="vGoalForm" class="vibe-extra-form"><div class="field"><label for="vGoalTitle">Objetivo</label><input id="vGoalTitle" required maxlength="160"></div><div class="field"><label for="vGoalTarget">Meta</label><input id="vGoalTarget" type="number" step="0.01" min="0.01" required></div><div class="field"><label for="vGoalCurrent">Valor atual</label><input id="vGoalCurrent" type="number" step="0.01" min="0" value="0" required></div><div class="field"><label for="vGoalUnit">Unidade</label><input id="vGoalUnit" maxlength="30" value="unidades"></div><div class="field"><label for="vGoalStart">Início</label><input id="vGoalStart" type="date"></div><div class="field"><label for="vGoalEnd">Fim</label><input id="vGoalEnd" type="date"></div><div class="field full"><label for="vGoalDescription">Descrição</label><textarea id="vGoalDescription" maxlength="1000"></textarea></div><button class="primary small" type="submit">Criar objetivo</button><span id="vGoalStatus" class="vibe-extra-status"></span></form><div class="vibe-extra-list">'+(items||'<div class="vibe-extra-empty">Ainda não existem objetivos definidos.</div>')+'</div>';
 panel('view-statistics','vibeGoalsPanel','Objetivos e metas','ACOMPANHAMENTO INTERNO DA VIBE DIGITAL',body);
}
async function saveGoal(e){e.preventDefault();if(!isAdmin())return;const p={title:$('vGoalTitle').value.trim(),target_value:Number($('vGoalTarget').value),current_value:Number($('vGoalCurrent').value),unit:$('vGoalUnit').value.trim()||'unidades',period_start:$('vGoalStart').value||null,period_end:$('vGoalEnd').value||null,description:$('vGoalDescription').value.trim(),created_by:me().id};const {error}=await db().from('business_goals').insert(p);if(error){say('vGoalStatus',error.message);return}e.currentTarget.reset();await load();say('vGoalStatus','Objetivo criado.')}
async function updateGoal(id,patch){if(!isAdmin())return;const {error}=await db().from('business_goals').update({...patch,updated_at:new Date().toISOString()}).eq('id',id);if(error)alert(error.message);else await load()}
async function editGoal(id){const g=data.goals.find(x=>x.id===id),v=prompt('Valor atual:',String(g.current_value));if(v===null)return;const t=prompt('Meta:',String(g.target_value));if(t===null)return;const n=Number(v),m=Number(t);if(!Number.isFinite(n)||n<0||!Number.isFinite(m)||m<=0){alert('Valores inválidos.');return}await updateGoal(id,{current_value:n,target_value:m})}
async function deleteGoal(id){if(!isAdmin()||!confirm('Eliminar este objetivo?'))return;const {error}=await db().from('business_goals').delete().eq('id',id);if(error)alert(error.message);else await load()}
function renderRules(){
 if(!isAdmin())return;
 const body=featureError('automation_rules')+'<p class="vibe-extra-note">As regras são executadas na base de dados, sem APIs externas. Os clientes recebem avisos quando um projeto muda de estado, um conteúdo é publicado ou uma tarefa associada ao cliente é concluída.</p><div class="vibe-extra-list">'+data.rules.map(r=>'<div class="vibe-extra-row"><div class="vibe-extra-main"><b>'+esc(r.title)+'</b><small>'+esc(r.event_type)+'</small><p>'+esc(r.message_template)+'</p></div><div class="vibe-extra-actions"><label class="vibe-extra-note"><input type="checkbox" data-rule-toggle="'+esc(r.id)+'" '+(r.is_enabled?'checked':'')+'> Ativa</label><button class="action" data-rule-edit="'+esc(r.id)+'">Editar</button></div></div>').join('')+'</div>';
 panel('view-settings','vibeRulesPanel','Automatizações','REGRAS E NOTIFICAÇÕES AUTOMÁTICAS',body,true);
}
async function setRule(id,patch){if(!isAdmin())return;const {error}=await db().from('automation_rules').update({...patch,updated_at:new Date().toISOString()}).eq('id',id);if(error)alert(error.message);else await load()}
async function editRule(id){const r=data.rules.find(x=>x.id===id),t=prompt('Nome da regra:',r.title);if(t===null)return;const m=prompt('Mensagem (podes usar {title} e {status}):',r.message_template);if(m===null)return;if(t.trim().length<2||m.trim().length<3){alert('Texto inválido.');return}await setRule(id,{title:t.trim(),message_template:m.trim()})}
function newCode(){const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',a=new Uint8Array(8);crypto.getRandomValues(a);return Array.from(a,x=>chars[x%chars.length]).join('')}
async function makeCode(renderNow=true){if(!clientId()||preview())return null;const {data:row,error}=await db().from('referral_codes').insert({client_id:clientId(),code:newCode()}).select().single();if(error){console.warn('Código:',error.message);return null}data.codes.push(row);if(renderNow)renderReferrals();return row}
function renderReferrals(){
 const adminView=isAdmin(),leads=adminView?data.referrals:data.referrals.filter(x=>x.referrer_id===clientId());
 let body='';
 if(adminView){
  const clients=customerRows();
  const codeRows=data.codes.map(code=>{
   const client=clients.find(p=>p.id===code.client_id);
   const link=location.origin+'/?ref='+encodeURIComponent(code.code)+'#contacto';
   return '<div class="vibe-extra-row"><div class="vibe-extra-main"><b>'+esc(client?.full_name||client?.email||'Cliente')+'</b><small>'+esc(client?.email||'')+' · Código '+esc(code.code)+'</small></div><div class="vibe-extra-actions"><button class="action" data-ref-copy-admin="'+esc(code.client_id)+'">Copiar ligação</button></div></div>';
  }).join('')||'<div class="vibe-extra-empty">Os códigos dos clientes serão criados automaticamente quando as contas forem registadas.</div>';
  const leadRows=leads.map(r=>'<tr><td>'+esc(clients.find(p=>p.id===r.referrer_id)?.full_name||'Cliente')+'</td><td><b>'+esc(r.referred_name)+'</b><small style="display:block">'+esc(r.referred_email)+'</small></td><td>'+esc(r.referral_code)+'</td><td><select data-ref-status="'+esc(r.id)+'">'+['Pendente','Contactado','Convertido','Não avançou'].map(v=>'<option '+(r.status===v?'selected':'')+'>'+v+'</option>').join('')+'</select></td><td>'+date(r.created_at)+'</td></tr>').join('');
  body='<div class="vibe-extra-grid"><article class="vibe-extra-article"><h4>'+data.codes.length+'</h4><p>Códigos de recomendação emitidos</p></article><article class="vibe-extra-article"><h4>'+leads.length+'</h4><p>Recomendações recebidas</p></article></div><h4 style="margin:18px 0 6px">Códigos dos clientes</h4><div class="vibe-extra-list">'+codeRows+'</div><h4 style="margin:22px 0 6px">Recomendações recebidas</h4><div class="vibe-extra-note">Quando alguém entra no site através de uma ligação partilhada e envia um pedido de contacto, a recomendação aparece automaticamente aqui.</div><div class="table-wrap"><table><thead><tr><th>Recomendado por</th><th>Novo contacto</th><th>Código</th><th>Estado</th><th>Data</th></tr></thead><tbody>'+(leadRows||'<tr><td colspan="5">Ainda não existem recomendações registadas.</td></tr>')+'</tbody></table></div>'+(data.errors.referral_codes||data.errors.referral_leads?'<p class="vibe-extra-status">Erro ao carregar recomendações: '+esc(data.errors.referral_codes||data.errors.referral_leads)+'</p>':'');
 }else{
  const code=data.codes.find(x=>x.client_id===clientId()),link=code?location.origin+'/?ref='+encodeURIComponent(code.code)+'#contacto':'';
  body='<div class="vibe-extra-article"><h4>Partilha a Vibe Digital</h4><p>Recomenda os nossos serviços a alguém que possa precisar de apoio na presença digital. A recomendação fica associada à tua conta.</p><div style="margin-top:14px"><small class="vibe-extra-note">O teu código</small><div class="vibe-extra-code">'+(code?esc(code.code):'A preparar…')+'</div></div><p class="vibe-extra-note" style="overflow-wrap:anywhere;margin-top:8px">'+(code?esc(link):'O teu código será criado automaticamente.')+'</p>'+(code?'<button class="primary small" id="vCopyCode">Copiar ligação de recomendação</button>':'')+'</div><form id="vReferralForm" class="vibe-extra-form"><div class="field"><label for="vReferralName">Nome da pessoa</label><input id="vReferralName" required maxlength="120"></div><div class="field"><label for="vReferralEmail">Email da pessoa</label><input id="vReferralEmail" type="email" required maxlength="254"></div><div class="field full"><label for="vReferralDetails">Contexto (opcional)</label><textarea id="vReferralDetails" maxlength="2000" placeholder="Como conheces esta pessoa ou que serviço poderá interessar-lhe?"></textarea></div><label class="vibe-extra-note"><input type="checkbox" required> Confirmo que a pessoa aceita ser contactada pela Vibe Digital.</label><button class="primary small" type="submit" '+(!code||preview()?'disabled':'')+'>Enviar recomendação</button><span id="vReferralStatus" class="vibe-extra-status"></span></form><h4 style="margin-top:22px">As tuas recomendações</h4><div class="vibe-extra-list">'+(leads.map(r=>'<div class="vibe-extra-row"><div class="vibe-extra-main"><b>'+esc(r.referred_name)+'</b><small>'+esc(r.referred_email)+' · '+date(r.created_at)+'</small></div>'+pill(r.status)+'</div>').join('')||'<div class="vibe-extra-empty">Ainda não enviaste recomendações. As tuas recomendações futuras aparecerão aqui.</div>')+'</div>'+(data.errors.referral_codes||data.errors.referral_leads?'<p class="vibe-extra-status">Erro ao carregar recomendações: '+esc(data.errors.referral_codes||data.errors.referral_leads)+'</p>':'');
 }
 const view=$('view-referrals');if(view)view.innerHTML='<section class="panel"><div class="panel-head"><div><h3>Recomendações</h3><small>PROGRAMA DE RECOMENDAÇÃO</small></div></div>'+body+'</section>';
}
async function submitReferral(e){e.preventDefault();if(preview())return;const c=data.codes.find(x=>x.client_id===clientId());if(!c)return;const p={referrer_id:clientId(),referral_code:c.code,referred_name:$('vReferralName').value.trim(),referred_email:$('vReferralEmail').value.trim(),details:$('vReferralDetails').value.trim()};const {error}=await db().from('referral_leads').insert(p);if(error){say('vReferralStatus',error.message);return}e.currentTarget.reset();await activity(clientId(),'Recomendação enviada para '+p.referred_name,'referral');await load();say('vReferralStatus','Recomendação enviada.')}
async function updateReferral(id,status){if(!isAdmin())return;const {error}=await db().from('referral_leads').update({status,updated_at:new Date().toISOString()}).eq('id',id);if(error)alert(error.message);else await load()}
function renderHelp(){
 const adminView=isAdmin(),list=data.articles.filter(x=>adminView||x.is_published).filter(x=>!helpTerm||[x.title,x.category,x.summary,x.body].join(' ').toLowerCase().includes(helpTerm.toLowerCase()));
 const form=adminView?'<form id="vHelpForm" class="vibe-extra-form"><div class="field"><label for="vHelpTitle">Título</label><input id="vHelpTitle" required maxlength="160" placeholder="Ex.: Como acompanhar um projeto"></div><div class="field"><label for="vHelpSlug">Endereço (slug)</label><input id="vHelpSlug" required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxlength="100" placeholder="acompanhar-um-projeto"></div><div class="field"><label for="vHelpCategory">Categoria</label><input id="vHelpCategory" required maxlength="60" value="Geral"></div><div class="field"><label for="vHelpSummary">Resumo</label><input id="vHelpSummary" maxlength="500"></div><div class="field full"><label for="vHelpBody">Conteúdo</label><textarea id="vHelpBody" required maxlength="20000" placeholder="Escreve aqui as instruções passo a passo…"></textarea></div><label class="vibe-extra-note"><input id="vHelpPublish" type="checkbox" checked> Publicar artigo</label><button class="primary small" type="submit">Guardar artigo</button><button class="secondary small" id="vHelpCancel" type="button" hidden>Cancelar edição</button><span class="vibe-extra-status" id="vHelpStatus"></span></form>':'<p class="vibe-extra-note">Tutoriais e respostas para te ajudar a utilizar o Espaço de Trabalho da Vibe Digital.</p>';
 const cards=list.map(x=>'<article class="vibe-extra-article"><h4>'+esc(x.title)+'</h4><p>'+esc(x.category)+' · '+esc(x.summary)+'</p><div class="vibe-extra-body">'+esc(x.body)+'</div>'+(adminView?'<div class="vibe-extra-actions"><button class="action" data-help-edit="'+esc(x.id)+'">Editar</button><button class="action" data-help-toggle="'+esc(x.id)+'">'+(x.is_published?'Ocultar':'Publicar')+'</button><button class="action" data-help-delete="'+esc(x.id)+'">Eliminar</button></div>':'')+'</article>').join('');
 const error=data.errors.help_articles;
 const empty=error?'<div class="vibe-extra-empty">Não foi possível carregar os artigos: '+esc(error)+'</div>':'<div class="vibe-extra-empty">Ainda não existem artigos para esta pesquisa. A administração pode criar novos artigos nesta área.</div>';
 const html='<div class="vibe-extra-toolbar"><input id="vHelpSearch" type="search" value="'+esc(helpTerm)+'" placeholder="Pesquisar artigos e tutoriais…"><span class="vibe-extra-note">'+list.length+' artigo(s) disponíveis</span></div><div id="vHelpArticles" class="vibe-extra-grid">'+(cards||empty)+'</div><p class="vibe-extra-note">Também podes consultar o <a href="ajuda.html" target="_blank" rel="noopener">Centro de Ajuda público</a>.</p>';
 const view=$('view-help');if(view)view.innerHTML='<section class="panel"><div class="panel-head"><div><h3>Centro de ajuda</h3><small>ARTIGOS, TUTORIAIS E RESPOSTAS</small></div></div>'+form+html+'</section>';
}
async function saveHelp(e){e.preventDefault();if(!isAdmin())return;const p={title:$('vHelpTitle').value.trim(),slug:$('vHelpSlug').value.trim().toLowerCase(),category:$('vHelpCategory').value.trim(),summary:$('vHelpSummary').value.trim(),body:$('vHelpBody').value,is_published:$('vHelpPublish').checked,created_by:me().id};const q=editingHelp?db().from('help_articles').update({...p,updated_at:new Date().toISOString()}).eq('id',editingHelp):db().from('help_articles').insert(p);const {error}=await q;if(error){say('vHelpStatus',error.message);return}editingHelp=null;e.currentTarget.reset();await activity(null,'Artigo do Centro de Ajuda guardado: '+p.title,'help_article');await load();say('vHelpStatus','Artigo guardado.')}
function editHelp(id){const a=data.articles.find(x=>x.id===id);if(!a)return;editingHelp=id;$('vHelpTitle').value=a.title;$('vHelpSlug').value=a.slug;$('vHelpCategory').value=a.category;$('vHelpSummary').value=a.summary;$('vHelpBody').value=a.body;$('vHelpPublish').checked=a.is_published;$('vHelpCancel').hidden=false}
async function toggleHelp(id){if(!isAdmin())return;const a=data.articles.find(x=>x.id===id);const {error}=await db().from('help_articles').update({is_published:!a.is_published,updated_at:new Date().toISOString()}).eq('id',id);if(error)alert(error.message);else await load()}
async function deleteHelp(id){if(!isAdmin()||!confirm('Eliminar este artigo?'))return;const {error}=await db().from('help_articles').delete().eq('id',id);if(error)alert(error.message);else await load()}
function renderNotifications(){
 if(isAdmin())return;
 const body=featureError('client_notifications')+'<div class="vibe-extra-list">'+(data.notifications.map(n=>'<div class="vibe-extra-row"><div class="vibe-extra-main"><b>'+esc(n.title)+'</b><small>'+date(n.created_at)+' · '+(n.is_read?'Lida':'Por ler')+'</small><p>'+esc(n.message)+'</p></div>'+(n.is_read?'':'<button class="action" data-notification-read="'+esc(n.id)+'" '+(preview()?'disabled':'')+'>Marcar como lida</button>')+'</div>').join('')||'<div class="vibe-extra-empty">Ainda não existem notificações automáticas.</div>')+'</div>';
 panel('view-notifications','vibeAutoNotices','Atualizações automáticas','AVISOS DOS TEUS PROJETOS E CONTEÚDOS',body,true);
}
function render(){
 ensureViews();addStyles();
 if(!isAdmin())adminPanelIds.forEach(id=>{const el=$(id);if(el){el.hidden=true;el.replaceChildren()}});
 if(data.errors.module)panel('view-overview','vibeFeatureModuleError','Funcionalidades adicionais','ESTADO DO CARREGAMENTO','<div class="vibe-extra-error">Ocorreu um erro ao iniciar as funcionalidades: '+esc(data.errors.module)+'</div>');
 else $('vibeFeatureModuleError')?.remove();
 renderTasks();renderOnboarding();renderHistory();renderTemplates();renderGoals();renderRules();renderReferrals();renderHelp();renderNotifications();window.lucide?.createIcons();
}
document.addEventListener('submit',e=>{
 if(e.target.id==='vTaskForm')createTask(e);
 if(e.target.id==='vTemplateForm')saveTemplate(e);
 if(e.target.id==='vGoalForm')saveGoal(e);
 if(e.target.id==='vReferralForm')submitReferral(e);
 if(e.target.id==='vHelpForm')saveHelp(e);
});
document.addEventListener('input',e=>{
 const t=e.target;
 if(t.id==='vHistorySearch'){historyTerm=t.value;applyHistoryFilters()}
 if(t.id==='vTemplateSearch'){templateTerm=t.value;applyTemplateFilters()}
 if(t.id==='vHelpSearch'){helpTerm=t.value;document.querySelectorAll('#vHelpArticles .vibe-extra-article').forEach(n=>n.hidden=!n.textContent.toLowerCase().includes(helpTerm.toLowerCase()))}
});
document.addEventListener('change',e=>{
 const t=e.target;
 if(t.matches('[data-task-state]'))updateTask(t.dataset.taskState,t.value);
 if(t.id==='vTaskClient'){const client=t.value,project=$('vTaskProject');project?.querySelectorAll('option[data-client]').forEach(o=>o.hidden=Boolean(client)&&o.dataset.client!==client);if(project?.selectedOptions[0]?.hidden)project.value=''}
 if(t.matches('[data-onboard]'))toggleOnboard(t.dataset.onboard,t.checked);
 if(t.matches('[data-rule-toggle]'))setRule(t.dataset.ruleToggle,{is_enabled:t.checked});
 if(t.matches('[data-ref-status]'))updateReferral(t.dataset.refStatus,t.value);
 if(t.id==='vHistoryClient'){historyClient=t.value;renderHistory()}
 if(t.id==='vHistoryType'){historyType=t.value;applyHistoryFilters()}
 if(t.id==='vTemplateCategoryFilter'){templateCategory=t.value;applyTemplateFilters()}
});
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.openView){document.querySelectorAll('.section-view').forEach(x=>x.classList.remove('active'));$('view-'+b.dataset.openView)?.classList.add('active');document.querySelectorAll('[data-view]').forEach(x=>x.classList.toggle('active',x.dataset.view===b.dataset.openView))}
 if(b.dataset.taskDelete)deleteTask(b.dataset.taskDelete);
 if(b.id==='vHistoryRefresh')load();
 if(b.dataset.notificationRead)markNotification(b.dataset.notificationRead);
 if(b.dataset.tcopy){const t=data.templates.find(x=>x.id===b.dataset.tcopy);try{await navigator.clipboard.writeText(t?.body||'');b.textContent='Copiado';if(t&&!preview())await activity(isAdmin()?null:clientId(),'Modelo copiado: '+t.title,'template_copy')}catch{alert('Não foi possível copiar. Podes selecionar o texto do modelo.')}}
 if(b.dataset.tdownload){const t=data.templates.find(x=>x.id===b.dataset.tdownload);if(t){download(t.title+'.txt',t.body);if(!preview())await activity(isAdmin()?null:clientId(),'Modelo descarregado: '+t.title,'template_download')}}
 if(b.dataset.tedit)editTemplate(b.dataset.tedit);
 if(b.id==='vTemplateCancel'){editingTemplate=null;$('vTemplateForm')?.reset();b.hidden=true}
 if(b.dataset.ttoggle)changeTemplate(b.dataset.ttoggle);
 if(b.dataset.tdelete)removeTemplate(b.dataset.tdelete);
 if(b.dataset.goalAdd){const g=data.goals.find(x=>x.id===b.dataset.goalAdd);updateGoal(g.id,{current_value:Number(g.current_value)+1})}
 if(b.dataset.goalEdit)editGoal(b.dataset.goalEdit);
 if(b.dataset.goalDelete)deleteGoal(b.dataset.goalDelete);
 if(b.dataset.ruleEdit){const r=data.rules.find(x=>x.id===b.dataset.ruleEdit),title=prompt('Nome da regra:',r.title);if(title!==null){const message=prompt('Mensagem (podes usar {title} e {status}):',r.message_template);if(message!==null)setRule(r.id,{title:title.trim(),message_template:message.trim()})}}
 if(b.dataset.refCopyAdmin){const code=data.codes.find(x=>x.client_id===b.dataset.refCopyAdmin);if(code){try{await navigator.clipboard.writeText(location.origin+'/?ref='+encodeURIComponent(code.code)+'#contacto');b.textContent='Copiada'}catch{alert('Não foi possível copiar a ligação.')}}}
 if(b.id==='vCopyCode'||b.dataset.refCopy){const c=data.codes.find(x=>x.client_id===clientId());try{await navigator.clipboard.writeText(location.origin+'/?ref='+encodeURIComponent(c.code)+'#contacto');b.textContent='Ligação copiada'}catch{alert('Não foi possível copiar a ligação.')}}
 if(b.id==='vCreateCode'){await makeCode();await load()}
 if(b.dataset.helpEdit)editHelp(b.dataset.helpEdit);
 if(b.dataset.helpToggle)toggleHelp(b.dataset.helpToggle);
 if(b.dataset.helpDelete)deleteHelp(b.dataset.helpDelete);
 if(b.id==='vHelpCancel'){editingHelp=null;$('vHelpForm')?.reset();b.hidden=true}
});
async function setRule(id,patch){if(!isAdmin())return;const {error}=await db().from('automation_rules').update({...patch,updated_at:new Date().toISOString()}).eq('id',id);if(error)alert(error.message);else await load()}
async function markNotification(id){if(isAdmin()||preview())return;const {error}=await db().from('client_notifications').update({is_read:true}).eq('id',id).eq('client_id',clientId());if(error)alert(error.message);else await load()}
async function removeTemplate(id){if(!isAdmin()||!confirm('Eliminar este modelo?'))return;const {error}=await db().from('content_templates').delete().eq('id',id);if(error)alert(error.message);else await load()}
async function changeTemplate(id){if(!isAdmin())return;const t=data.templates.find(x=>x.id===id);const {error}=await db().from('content_templates').update({is_published:!t.is_published,updated_at:new Date().toISOString()}).eq('id',id);if(error)alert(error.message);else await load()}
async function saveGoal(e){e.preventDefault();if(!isAdmin())return;const p={title:$('vGoalTitle').value.trim(),target_value:Number($('vGoalTarget').value),current_value:Number($('vGoalCurrent').value),unit:$('vGoalUnit').value.trim()||'unidades',period_start:$('vGoalStart').value||null,period_end:$('vGoalEnd').value||null,description:$('vGoalDescription').value.trim(),created_by:me().id};const {error}=await db().from('business_goals').insert(p);if(error){say('vGoalStatus',error.message);return}e.currentTarget.reset();await load();say('vGoalStatus','Objetivo criado.')}
async function updateGoal(id,patch){if(!isAdmin())return;const {error}=await db().from('business_goals').update({...patch,updated_at:new Date().toISOString()}).eq('id',id);if(error)alert(error.message);else await load()}
async function editGoal(id){const g=data.goals.find(x=>x.id===id),value=prompt('Valor atual:',String(g.current_value));if(value===null)return;const target=prompt('Meta:',String(g.target_value));if(target===null)return;const v=Number(value),t=Number(target);if(!Number.isFinite(v)||v<0||!Number.isFinite(t)||t<=0){alert('Valores inválidos.');return}await updateGoal(id,{current_value:v,target_value:t})}
async function deleteGoal(id){if(!isAdmin()||!confirm('Eliminar este objetivo?'))return;const {error}=await db().from('business_goals').delete().eq('id',id);if(error)alert(error.message);else await load()}
async function makeCodeAndRender(){await makeCode();await load()}
function startVibeFeatures(){
 if(!db()||!me())return;
 ensureViews();addStyles();
 if(!started){
  started=true;
  let channel=db().channel('vibe-extra-'+me().id);
  ['onboarding_steps','content_templates','referral_codes','referral_leads','help_articles'].forEach(table=>{channel=channel.on('postgres_changes',{event:'*',schema:'public',table},()=>load())});
  if(isAdmin())['internal_tasks','business_goals','automation_rules','activity_logs'].forEach(table=>{channel=channel.on('postgres_changes',{event:'*',schema:'public',table},()=>load())});
  else {channel=channel.on('postgres_changes',{event:'*',schema:'public',table:'activity_logs',filter:'client_id=eq.'+(clientId()||'')},()=>load());channel=channel.on('postgres_changes',{event:'*',schema:'public',table:'client_notifications',filter:'client_id=eq.'+(clientId()||'')},()=>load())}
  channel.subscribe();
 }
 load();
}
window.vibePortalFeaturesStart=startVibeFeatures;
window.addEventListener('vibe:portal-ready',startVibeFeatures);
window.addEventListener('vibe:feature-view-open',event=>{if(event.detail==='help'||event.detail==='referrals')startVibeFeatures()});
window.addEventListener('vibe:portal-data-updated',()=>{
 if(!started){startVibeFeatures();return}
 clearTimeout(window.__vibeExtraRefresh);
 window.__vibeExtraRefresh=setTimeout(load,350);
});
window.addEventListener('vibe:client-ready',startVibeFeatures);
window.addEventListener('vibe:portal-profiles-updated',()=>{if(started)load();else startVibeFeatures()});
if(me()&&$('appView')&&!$('appView').classList.contains('hidden'))startVibeFeatures();
})();
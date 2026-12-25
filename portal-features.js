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
;
let started=false,loading=false,queued=false,ideaSearch='',ideaCategory='',ideaTheme='',ideaChannel='',ideaStatus='',ideaSort='recent',selectedIdea='',historyTerm='',historyType='',templateTerm='',templateCategory='',helpTerm='',historyClient='',goalSearch='',goalFilter='all',editingGoal=null,editingHelp=null,editingTemplate=null,editingRule=null,decisionFormOpen=false,editingDecisionId=null,viewingDecisionId=null;
const data={tasks:[],onboard:[],templates:[],goals:[],rules:[],codes:[],referrals:[],articles:[],notifications:[],history:[],brands:[],references:[],briefings:[],decisions:[],decisionAudit:[],ideas:[],ideaRefs:[],ideaVotes:[],ideaComments:[],ideaActivity:[],launchChecklists:[],launchItems:[],launchActivity:[],licenses:[],licenseProjects:[],licenseFiles:[],licenseAlerts:[],licenseExceptions:[],feedbackSessions:[],feedbackVersions:[],feedbackPins:[],feedbackComments:[],feedbackNotifications:[],feedbackActivity:[],resultArchives:[],resultVersions:[],errors:{}};
let selectedBrandClient='',editingLicenseId=null,licenseViewMode='cards',licenseSearch='',licenseCategoryFilter='',licenseStatusFilter='',resultViewMode='cards',selectedFeedbackSession='',selectedFeedbackVersion='',selectedResultId='',resultSearch='',resultYear='',resultChannel='';
function addStyles(){
 if($('vibeNewFeaturesCSS'))return;
 const s=document.createElement('style');s.id='vibeNewFeaturesCSS';
 s.textContent='.vibe-launch-card{border:1px solid var(--line);border-radius:13px;padding:14px;background:#fff;margin:12px 0}.vibe-launch-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}.vibe-launch-head h4{margin:0;color:var(--navy);font-size:14px}.vibe-launch-items{display:grid;gap:8px;margin-top:12px}.vibe-launch-item{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;padding:10px;border-top:1px solid var(--line);align-items:center}.vibe-launch-item b{display:block;font-size:11px;color:var(--navy)}.vibe-launch-item small{display:block;color:var(--muted);font-size:10px;margin-top:3px;line-height:1.5}.vibe-launch-item select{max-width:145px;border:1px solid var(--line);border-radius:8px;padding:7px;font:inherit;font-size:10px}.vibe-launch-progress{height:9px;background:var(--pale);border-radius:99px;overflow:hidden;margin:10px 0}.vibe-launch-progress span{display:block;height:100%;background:var(--blue)}.vibe-launch-alert{padding:11px;border-radius:10px;background:#fff4e8;color:#9a5711;font-size:11px;line-height:1.6;margin:10px 0}.vibe-launch-ok{padding:11px;border-radius:10px;background:#eaf8f1;color:#147653;font-size:11px;margin:10px 0}.vibe-launch-card textarea{width:100%;min-height:65px;border:1px solid var(--line);border-radius:9px;padding:9px;font:inherit;font-size:11px}@media(max-width:560px){.vibe-launch-item{grid-template-columns:1fr}.vibe-launch-item select{max-width:100%;width:100%}}.vibe-brand-preview{display:flex;align-items:center;gap:14px;padding:14px;border:1px solid var(--line);border-radius:13px;background:var(--pale);margin:12px 0}.vibe-brand-preview img{width:76px;height:76px;object-fit:contain;background:#fff;border:1px solid var(--line);border-radius:12px;padding:8px}.vibe-brand-preview>div:last-child{min-width:0}.vibe-brand-preview b,.vibe-brand-preview small{display:block}.vibe-brand-preview b{font:800 15px Manrope;color:var(--navy);overflow-wrap:anywhere}.vibe-brand-preview small{font-size:10px;color:var(--muted);margin-top:4px}.vibe-brand-placeholder{width:76px;height:76px;flex:0 0 76px;border:1px dashed #b7c8dc;border-radius:12px;display:grid;place-items:center;align-content:center;gap:5px;color:var(--muted);font-size:9px;text-align:center}.vibe-brand-color{display:flex;align-items:center;gap:9px}.vibe-brand-color input{width:48px;height:38px;padding:3px}.vibe-brand-color span{font-size:11px;color:var(--muted)}.vibe-brand-check{display:flex;align-items:center;gap:8px;font-size:11px;color:var(--ink)}.vibe-brand-check input{width:16px;height:16px}.vibe-extra{margin-top:16px}.vibe-extra-error{padding:10px 12px;background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;border-radius:10px;font-size:11px;line-height:1.55;margin:10px 0}.vibe-extra-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.vibe-extra-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0}.vibe-extra-form .field{margin:0;min-width:0}.vibe-extra-form .full{grid-column:1/-1}.vibe-extra-form label{display:block;color:var(--muted);font-size:11px;font-weight:800;margin-bottom:5px}.vibe-extra-form input,.vibe-extra-form select,.vibe-extra-form textarea,.vibe-extra-toolbar input,.vibe-extra-toolbar select{width:100%;min-width:0;border:1px solid var(--line);border-radius:10px;background:#fff;color:var(--ink);padding:10px 12px;font:inherit;font-size:12px}.vibe-extra-form textarea{min-height:84px;resize:vertical}.vibe-extra-form button{justify-self:start}.vibe-extra-toolbar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:10px 0}.vibe-extra-toolbar>*{flex:1;min-width:150px}.vibe-extra-list{display:grid;gap:8px;margin-top:12px}.vibe-extra-row{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:12px 0;border-top:1px solid var(--line)}.vibe-extra-row:first-child{border-top:0}.vibe-extra-main{min-width:0;flex:1}.vibe-extra-main b{display:block;font-size:12px;color:var(--navy)}.vibe-extra-main small{display:block;color:var(--muted);font-size:10px;margin-top:4px;line-height:1.55}.vibe-extra-main p{white-space:pre-wrap;overflow-wrap:anywhere;font-size:11px;line-height:1.6;margin:7px 0 0;color:var(--ink)}.vibe-extra-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap}.vibe-extra-head h4{min-width:0;overflow-wrap:anywhere}.vibe-extra-actions{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.vibe-extra-empty{padding:16px;border:1px dashed var(--line);border-radius:11px;text-align:center;color:var(--muted);font-size:11px}.vibe-extra-progress{height:8px;background:var(--pale);border-radius:99px;overflow:hidden;margin:8px 0}.vibe-extra-progress span{display:block;height:100%;background:var(--blue);border-radius:inherit}.vibe-extra-body{white-space:pre-wrap;background:var(--pale);border-radius:10px;padding:12px;margin-top:8px;font-size:11px;line-height:1.65;overflow-wrap:anywhere}.vibe-extra-code{font:800 21px Manrope;letter-spacing:3px;color:var(--blue);padding:10px 14px;border:1px dashed var(--blue);border-radius:10px;display:inline-block;background:var(--pale)}.vibe-extra-article{border:1px solid var(--line);border-radius:12px;padding:14px;background:#fff}.vibe-extra-article h4{margin:0 0 5px;color:var(--navy);font:800 14px Manrope}.vibe-extra-article p{margin:0;color:var(--muted);font-size:11px;line-height:1.6}.vibe-extra-check{display:flex;align-items:flex-start;gap:10px;padding:12px 0;border-top:1px solid var(--line)}.vibe-extra-check input{width:17px;height:17px;margin-top:2px;accent-color:var(--blue)}.vibe-extra-check label{flex:1;font-size:12px;font-weight:800}.vibe-extra-check small{display:block;font-size:10px;font-weight:400;color:var(--muted);margin-top:4px;line-height:1.5}.vibe-extra-note,.vibe-extra-status{font-size:10px;color:var(--muted);line-height:1.6}.vibe-extra-status{min-height:16px;margin-top:8px}@media(max-width:700px){.vibe-extra-grid,.vibe-extra-form{grid-template-columns:1fr}.vibe-extra-form .full{grid-column:1}.vibe-extra-row{flex-direction:column}.vibe-extra-actions{width:100%}}';
 document.head.appendChild(s);
}
function ensureViews(){
 const main=document.querySelector('#appView .main');if(!main)return;
 ['referrals','help'].forEach(id=>{if(!$('view-'+id)){const n=document.createElement('div');n.className='section-view';n.id='view-'+id;main.appendChild(n)}});
}
const adminPanelIds=['vibeTasksHomePanel','vibeTasksProjectPanel','vibeOnboardHomePanel','vibeOnboardAdminPanel','vibeGoalsPanel','vibeRulesPanel','vibeDecisionsPanel'];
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
 const labels={client_brand_profiles:'portal de marca',client_reference_items:'biblioteca de referências',client_briefings:'briefings inteligentes',project_decisions:'registo de decisões',project_decision_audit:'histórico de auditoria das decisões',internal_tasks:'tarefas internas',onboarding_steps:'onboarding',activity_logs:'histórico de atividade',content_templates:'modelos de conteúdo',business_goals:'objetivos e métricas',automation_rules:'automações',client_notifications:'notificações'};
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
  if(a){const alertResult=await db().rpc('generate_vibe_license_alerts');if(alertResult.error)console.warn('Alertas de licenças:',alertResult.error.message)}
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
   query('activity_logs',q=>q.order('created_at',{ascending:false}).limit(500)),
   query('client_brand_profiles'),
   query('client_reference_items',q=>q.order('created_at',{ascending:false})),
   query('client_briefings',q=>q.order('created_at',{ascending:false})),
   query('project_launch_checklists',q=>q.order('created_at',{ascending:false})),
   query('project_launch_checklist_items',q=>q.order('position')),
   query('project_launch_checklist_activity',q=>q.order('created_at',{ascending:false}).limit(1000)),
   a?query('project_decisions',q=>q.order('decision_date',{ascending:false}).order('created_at',{ascending:false})):Promise.resolve([]),
   a?query('project_decision_audit',q=>q.order('created_at',{ascending:false}).limit(3000)):Promise.resolve([]),
   query('idea_bank',q=>q.order('created_at',{ascending:false})),
   query('idea_bank_references',q=>q.order('created_at',{ascending:false})),
   query('idea_bank_votes'),
   query('idea_bank_comments',q=>q.order('created_at')),
   query('idea_bank_activity',q=>q.order('created_at',{ascending:false}).limit(1000)),
   a?query('vibe_asset_licenses',q=>q.order('updated_at',{ascending:false})):Promise.resolve([]),
   a?query('vibe_asset_license_projects'):Promise.resolve([]),
   a?query('vibe_asset_license_files',q=>q.order('created_at',{ascending:false})):Promise.resolve([]),
   a?query('vibe_asset_license_alerts',q=>q.order('created_at',{ascending:false})):Promise.resolve([]),
   a?query('vibe_asset_license_exceptions',q=>q.order('created_at',{ascending:false})):Promise.resolve([]),
   query('vibe_visual_feedback_sessions',q=>q.order('updated_at',{ascending:false})),
   query('vibe_visual_feedback_versions',q=>q.order('version_number',{ascending:false})),
   query('vibe_visual_feedback_pins',q=>q.order('created_at')),
   query('vibe_visual_feedback_comments',q=>q.order('created_at')),
   query('vibe_visual_feedback_notifications',q=>q.order('created_at',{ascending:false})),
   query('vibe_visual_feedback_activity',q=>q.order('created_at',{ascending:false}).limit(1000)),
   query('vibe_result_archives',q=>q.order('delivered_on',{ascending:false,nullsFirst:false}).order('created_at',{ascending:false})),
   query('vibe_result_versions',q=>q.order('version_number',{ascending:false})),
  ]);
  [data.tasks,data.onboard,data.templates,data.goals,data.rules,data.codes,data.referrals,data.articles,data.notifications,data.history,data.brands,data.references,data.briefings,data.launchChecklists,data.launchItems,data.launchActivity,data.decisions,data.decisionAudit,data.ideas,data.ideaRefs,data.ideaVotes,data.ideaComments,data.ideaActivity,data.licenses,data.licenseProjects,data.licenseFiles,data.licenseAlerts,data.licenseExceptions,data.feedbackSessions,data.feedbackVersions,data.feedbackPins,data.feedbackComments,data.feedbackNotifications,data.feedbackActivity,data.resultArchives,data.resultVersions]=result;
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
async function updateTask(id,status){if(!isAdmin())return;const t=data.tasks.find(x=>x.id===id);const {error}=await db().from('internal_tasks').update({status,updated_at:new Date().toISOString()}).eq('id',id);if(error){alert(error.message);return}if(status==='Concluída'&&t){if(t.source_visual_pin_id){const pinUpdate=await db().from('vibe_visual_feedback_pins').update({status:'em_analise',updated_at:new Date().toISOString()}).eq('id',t.source_visual_pin_id);if(pinUpdate.error)console.warn('Não foi possível atualizar o pin ligado à tarefa:',pinUpdate.error.message)}await activity(t.client_id,'Tarefa concluída: '+t.title,'task_completed')}await load()}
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
function goalStatus(g){
 const current=Number(g.current_value)||0,target=Number(g.target_value)||0;
 if(target>0&&current>=target)return 'Concluído';
 if(g.is_active===false)return 'Pausado';
 const now=new Date(),today=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
 if(g.period_start&&g.period_start>today)return 'Planeado';
 if(g.period_end&&g.period_end<today)return 'Atrasado';
 return 'Em curso';
}
function addGoalStyles(){
 if($('vibeGoalCSS'))return;
 const s=document.createElement('style');s.id='vibeGoalCSS';
 s.textContent='.vibe-goal-summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:14px 0 18px}.vibe-goal-stat{border:1px solid var(--line);border-radius:12px;padding:13px;background:linear-gradient(145deg,#fff,#f8fbff);min-width:0}.vibe-goal-stat small{display:block;color:var(--muted);font-size:10px}.vibe-goal-stat b{display:block;color:var(--navy);font:800 22px Manrope;margin-top:5px}.vibe-goal-list{display:grid;gap:12px;margin-top:12px}.vibe-goal-card{border:1px solid var(--line);background:#fff;border-radius:13px;padding:15px;min-width:0}.vibe-goal-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.vibe-goal-top b{font-size:13px;color:var(--navy);overflow-wrap:anywhere}.vibe-goal-state{font-size:9px;font-weight:900;border-radius:99px;background:#edf6ff;color:var(--blue);padding:6px 9px;white-space:nowrap}.vibe-goal-state.late{background:#fff3e8;color:#ad6411}.vibe-goal-state.done{background:#eaf8f1;color:#168467}.vibe-goal-state.paused{background:#f1f3f6;color:#718198}.vibe-goal-meta{display:block;color:var(--muted);font-size:10px;line-height:1.55;margin-top:6px}.vibe-goal-progress{height:9px;background:var(--pale);border-radius:99px;overflow:hidden;margin:11px 0 5px}.vibe-goal-progress span{display:block;height:100%;background:linear-gradient(90deg,var(--blue),#00a9ed);border-radius:inherit}.vibe-goal-percent{font-size:10px;font-weight:800;color:var(--blue)}.vibe-goal-description{color:var(--muted);font-size:11px;line-height:1.55;margin:7px 0}.vibe-goal-update{display:flex;gap:8px;align-items:end;flex-wrap:wrap;margin-top:12px}.vibe-goal-update label{display:grid;gap:5px;color:var(--muted);font-size:10px;font-weight:800}.vibe-goal-update input{width:140px;max-width:100%;border:1px solid var(--line);border-radius:8px;padding:8px 10px;color:var(--ink);font:inherit;font-size:11px}.vibe-goal-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;padding-top:10px;border-top:1px solid var(--line)}.vibe-goal-form-head{grid-column:1/-1;color:var(--navy);font-size:12px;font-weight:900}.vibe-goal-toolbar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:12px 0}.vibe-goal-toolbar input,.vibe-goal-toolbar select{flex:1;min-width:150px;border:1px solid var(--line);border-radius:9px;background:#fff;color:var(--ink);padding:10px;font:inherit;font-size:11px}@media(max-width:700px){.vibe-goal-summary{grid-template-columns:repeat(2,minmax(0,1fr))}.vibe-goal-top{align-items:flex-start}.vibe-goal-update input{width:100%}}';
 document.head.appendChild(s);
}
function applyGoalFilters(){
 const term=($('vGoalSearch')?.value??goalSearch).trim().toLowerCase(),state=$('vGoalFilter')?.value??goalFilter;
 let visible=0;
 document.querySelectorAll('#vibeGoalsPanel [data-goal-card]').forEach(card=>{
  const matchState=state==='all'||card.dataset.goalState===state,matchText=card.textContent.toLowerCase().includes(term);
  card.hidden=!(matchState&&matchText);if(!card.hidden)visible++;
 });
 const count=$('vGoalCount');if(count)count.textContent=visible+' de '+data.goals.length+' objetivo(s)';
 const empty=$('vGoalNoResults');if(empty)empty.hidden=visible!==0||data.goals.length===0;
}
function renderGoals(){
 if(!isAdmin())return;
 addGoalStyles();
 const editing=editingGoal?data.goals.find(g=>g.id===editingGoal):null;
 const states=['all','Em curso','Planeado','Atrasado','Concluído','Pausado'];
 const stateOptions=states.map(x=>'<option value="'+esc(x)+'" '+(goalFilter===x?'selected':'')+'>'+(x==='all'?'Todos os estados':esc(x))+'</option>').join('');
 const active=data.goals.filter(g=>g.is_active!==false&&goalStatus(g)!=='Concluído'),completed=data.goals.filter(g=>goalStatus(g)==='Concluído').length,late=data.goals.filter(g=>goalStatus(g)==='Atrasado').length;
 const average=active.length?Math.round(active.reduce((sum,g)=>sum+Math.min(100,Math.max(0,(Number(g.current_value)||0)/(Number(g.target_value)||1)*100)),0)/active.length):0;
 const summary='<div class="vibe-goal-summary"><div class="vibe-goal-stat"><small>Objetivos ativos</small><b>'+active.length+'</b></div><div class="vibe-goal-stat"><small>Concluídos</small><b>'+completed+'</b></div><div class="vibe-goal-stat"><small>Atrasados</small><b>'+late+'</b></div><div class="vibe-goal-stat"><small>Progresso médio</small><b>'+average+'%</b></div></div>';
 const list=data.goals.map(g=>{
  const current=Number(g.current_value)||0,target=Number(g.target_value)||0,pct=target>0?current/target*100:0,shown=Math.max(0,Math.round(pct)),state=goalStatus(g),stateClass=state==='Atrasado'?'late':state==='Concluído'?'done':state==='Pausado'?'paused':'';
  const period=(g.period_start?'Desde '+date(g.period_start):'Sem data de início')+' · '+(g.period_end?'Até '+date(g.period_end):'Sem prazo');
  return '<article class="vibe-goal-card" data-goal-card data-goal-state="'+esc(state)+'"><div class="vibe-goal-top"><b>'+esc(g.title)+'</b><span class="vibe-goal-state '+stateClass+'">'+state+'</span></div><small class="vibe-goal-meta">'+esc(String(current))+' / '+esc(String(target))+' '+esc(g.unit)+' · '+period+'</small><div class="vibe-goal-progress"><span style="width:'+Math.min(100,Math.max(0,pct))+'%"></span></div><span class="vibe-goal-percent">'+shown+'% da meta'+(pct>100?' · Meta ultrapassada':'')+'</span>'+(g.description?'<p class="vibe-goal-description">'+esc(g.description)+'</p>':'')+'<div class="vibe-goal-update"><label>Valor atual<input type="number" min="0" step="any" value="'+esc(String(current))+'" data-goal-progress="'+esc(g.id)+'"></label><button class="action" type="button" data-goal-save-progress="'+esc(g.id)+'">Guardar progresso</button></div><div class="vibe-goal-actions"><button class="action" type="button" data-goal-edit="'+esc(g.id)+'">Editar objetivo</button><button class="action" type="button" data-goal-toggle="'+esc(g.id)+'">'+(g.is_active===false?'Reativar':'Pausar')+'</button><button class="action" type="button" data-goal-delete="'+esc(g.id)+'">Eliminar</button></div></article>';
 }).join('');
 const body=featureError('business_goals')+'<form id="vGoalForm" class="vibe-extra-form"><div class="vibe-goal-form-head">'+(editing?'Editar objetivo':'Criar novo objetivo')+'</div><div class="field"><label for="vGoalTitle">Objetivo</label><input id="vGoalTitle" required maxlength="160" placeholder="Ex.: Aumentar a carteira de clientes" value="'+esc(editing?.title||'')+'"></div><div class="field"><label for="vGoalUnit">Unidade</label><input id="vGoalUnit" maxlength="30" value="'+esc(editing?.unit||'unidades')+'" placeholder="Ex.: clientes, €, publicações"></div><div class="field"><label for="vGoalTarget">Meta a atingir</label><input id="vGoalTarget" type="number" step="any" min="0.01" required value="'+(editing?esc(String(editing.target_value)):'')+'"></div><div class="field"><label for="vGoalCurrent">Valor atual</label><input id="vGoalCurrent" type="number" step="any" min="0" value="'+(editing?esc(String(editing.current_value)):'0')+'" required></div><div class="field"><label for="vGoalStart">Data de início</label><input id="vGoalStart" type="date" value="'+esc(editing?.period_start||'')+'"></div><div class="field"><label for="vGoalEnd">Prazo final</label><input id="vGoalEnd" type="date" value="'+esc(editing?.period_end||'')+'"></div><div class="field"><label for="vGoalActive">Estado</label><select id="vGoalActive"><option value="true" '+(!editing||editing.is_active!==false?'selected':'')+'>Ativo</option><option value="false" '+(editing?.is_active===false?'selected':'')+'>Pausado</option></select></div><div class="field full"><label for="vGoalDescription">Descrição</label><textarea id="vGoalDescription" maxlength="1000" placeholder="Descreve o resultado que pretendes alcançar…">'+esc(editing?.description||'')+'</textarea></div><div class="vibe-extra-actions"><button class="primary small" type="submit">'+(editing?'Guardar alterações':'Criar objetivo')+'</button>'+(editing?'<button class="secondary small" id="vGoalCancel" type="button">Cancelar edição</button>':'')+'</div><span id="vGoalStatus" class="vibe-extra-status"></span></form>'+summary+'<div class="vibe-goal-toolbar"><input id="vGoalSearch" type="search" value="'+esc(goalSearch)+'" placeholder="Pesquisar objetivos…"><select id="vGoalFilter">'+stateOptions+'</select><span class="vibe-extra-note" id="vGoalCount">'+data.goals.length+' objetivo(s)</span></div><div class="vibe-goal-list">'+(list||'<div class="vibe-extra-empty">Ainda não existem objetivos definidos. Cria o primeiro acima.</div>')+'</div><div class="vibe-extra-empty" id="vGoalNoResults" hidden>Não existem objetivos para os filtros selecionados.</div>';
 panel('view-statistics','vibeGoalsPanel','Objetivos e metas','ACOMPANHAMENTO INTERNO DA VIBE DIGITAL',body);applyGoalFilters();
}
const automationEventTypes=[
 {value:'project_status_changed',label:'Estado do projeto alterado',description:'Quando a Administração muda o estado de um projeto.',template:'O estado do projeto «{title}» foi atualizado para «{status}».'},
 {value:'content_published',label:'Conteúdo publicado',description:'Quando um conteúdo passa para o estado Publicado.',template:'O conteúdo «{title}» já foi publicado.'},
 {value:'task_completed',label:'Tarefa concluída',description:'Quando uma tarefa associada a um cliente passa para Concluída.',template:'A tarefa «{title}» foi concluída.'}
];
function ruleEventLabel(type){return automationEventTypes.find(x=>x.value===type)?.label||type}
function renderRules(){
 if(!isAdmin())return;
 const editing=editingRule?data.rules.find(r=>r.id===editingRule):null;
 const enabled=data.rules.filter(r=>r.is_enabled).length,disabled=data.rules.length-enabled;
 const eventOptions=automationEventTypes.map(e=>'<option value="'+esc(e.value)+'" '+((editing?.event_type||'project_status_changed')===e.value?'selected':'')+'>'+esc(e.label)+'</option>').join('');
 const rows=data.rules.map(r=>'<div class="vibe-extra-row"><div class="vibe-extra-main"><b>'+esc(r.title)+'</b><small>'+esc(ruleEventLabel(r.event_type))+' · '+(r.is_enabled?'Ativa':'Desativada')+'</small><p>'+esc(r.message_template)+'</p></div><div class="vibe-extra-actions"><label class="vibe-extra-note"><input type="checkbox" data-rule-toggle="'+esc(r.id)+'" '+(r.is_enabled?'checked':'')+'> Ativa</label><button type="button" class="action" data-rule-edit="'+esc(r.id)+'">Editar</button><button type="button" class="action" data-rule-delete="'+esc(r.id)+'">Eliminar</button></div></div>').join('');
 const form='<form id="vRuleForm" class="vibe-extra-form"><div class="field"><label for="vRuleTitle">Nome da automação</label><input id="vRuleTitle" required maxlength="120" value="'+esc(editing?.title||'')+'" placeholder="Ex.: Avisar quando o projeto muda de estado"></div><div class="field"><label for="vRuleEvent">Quando acontece</label><select id="vRuleEvent">'+eventOptions+'</select></div><div class="field full"><label for="vRuleMessage">Mensagem enviada ao cliente</label><textarea id="vRuleMessage" required maxlength="1000" placeholder="Podes usar {title} e {status}.">'+esc(editing?.message_template||'')+'</textarea><small class="vibe-extra-note">Variáveis disponíveis: <b>{title}</b> (nome do projeto, conteúdo ou tarefa) e <b>{status}</b> (estado atualizado, quando aplicável).</small></div><div class="vibe-extra-actions"><button class="primary small" type="submit">'+(editing?'Guardar alterações':'Criar automação')+'</button>'+(editing?'<button class="secondary small" id="vRuleCancel" type="button">Cancelar</button>':'')+'</div><span class="vibe-extra-status full" id="vRuleStatus"></span></form>';
 const summary='<div class="vibe-extra-grid"><article class="vibe-extra-article"><h4>'+data.rules.length+'</h4><p>Regras configuradas</p></article><article class="vibe-extra-article"><h4>'+enabled+'</h4><p>Regras ativas</p></article><article class="vibe-extra-article"><h4>'+disabled+'</h4><p>Regras desativadas</p></article></div>';
 const events='<div class="vibe-extra-article"><h4>Eventos suportados</h4><p>'+automationEventTypes.map(x=>esc(x.label)).join(' · ')+'</p><p class="vibe-extra-note">As notificações são processadas diretamente no Supabase, sem APIs pagas. Apenas a Administração pode gerir estas regras.</p></div>';
 panel('view-settings','vibeRulesPanel','Automações','REGRAS E NOTIFICAÇÕES AUTOMÁTICAS',summary+events+form+'<div class="vibe-extra-list">'+(rows||'<div class="vibe-extra-empty">Ainda não existem automações. Cria a primeira no formulário acima.</div>')+'</div>',true);
}
async function saveRule(e){
 e.preventDefault();if(!isAdmin())return;
 const title=$('vRuleTitle').value.trim(),eventType=$('vRuleEvent').value,messageTemplate=$('vRuleMessage').value.trim();
 if(title.length<2||messageTemplate.length<3){say('vRuleStatus','Preenche o nome e uma mensagem válida.');return}
 if(!automationEventTypes.some(x=>x.value===eventType)){say('vRuleStatus','Seleciona um evento suportado.');return}
 const wasEditing=Boolean(editingRule),payload={title,event_type:eventType,message_template:messageTemplate,updated_at:new Date().toISOString()};
 const q=wasEditing?db().from('automation_rules').update(payload).eq('id',editingRule):db().from('automation_rules').insert({...payload,created_by:me().id});
 const {error}=await q;if(error){say('vRuleStatus','Não foi possível guardar a automação: '+error.message);return}
 editingRule=null;await activity(null,(wasEditing?'Automação atualizada: ':'Automação criada: ')+title,'automation_rule');await load();say('vRuleStatus',wasEditing?'Alterações guardadas.':'Automação criada com sucesso.');
}
function editRule(id){
 if(!isAdmin())return;const rule=data.rules.find(x=>x.id===id);if(!rule)return;
 editingRule=id;renderRules();$('vRuleTitle')?.focus();$('vibeRulesPanel')?.scrollIntoView({behavior:'smooth',block:'start'});
}
function cancelRuleEdit(){editingRule=null;renderRules()}
async function setRule(id,patch){
 if(!isAdmin())return;const rule=data.rules.find(x=>x.id===id);
 const {error}=await db().from('automation_rules').update({...patch,updated_at:new Date().toISOString()}).eq('id',id);
 if(error){alert('Não foi possível atualizar a automação: '+error.message);return}
 if(Object.prototype.hasOwnProperty.call(patch,'is_enabled'))await activity(null,(patch.is_enabled?'Automação ativada: ':'Automação desativada: ')+(rule?.title||'Regra'),'automation_rule');
 await load();
}
async function deleteRule(id){
 if(!isAdmin())return;const rule=data.rules.find(x=>x.id===id);if(!rule||!confirm('Eliminar a automação "'+rule.title+'"? Esta ação não pode ser anulada.'))return;
 const {error}=await db().from('automation_rules').delete().eq('id',id);
 if(error){alert('Não foi possível eliminar a automação: '+error.message);return}
 await activity(null,'Automação eliminada: '+rule.title,'automation_rule');if(editingRule===id)editingRule=null;await load();
}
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

function brandRecord(id){return data.brands.find(x=>String(x.client_id)===String(id))||{}}
async function renderBrandPortal(){
 const clients=customerRows(),activeClient=isAdmin()?(selectedBrandClient||clients[0]?.id||''):clientId();
 if(isAdmin()&&!selectedBrandClient&&activeClient)selectedBrandClient=activeClient;
 const record=brandRecord(activeClient),client=clients.find(x=>String(x.id)===String(activeClient));
 let logoUrl='';
 if(record.logo_path){const {data:img}=await db().storage.from('vibe-client-files').createSignedUrl(record.logo_path,3600);logoUrl=img?.signedUrl||''}
 const options=clients.map(c=>'<option value="'+esc(c.id)+'" '+(c.id===activeClient?'selected':'')+'>'+esc(c.full_name||c.email||'Cliente')+'</option>').join('');
 const readonly=!isAdmin();
 const field=(label,name,value,type='text',placeholder='')=>'<div class="field"><label for="vBrand_'+name+'">'+label+'</label><input id="vBrand_'+name+'" name="'+name+'" type="'+type+'" value="'+esc(value||'')+'" placeholder="'+esc(placeholder)+'" '+(readonly?'readonly':'')+'></div>';
 const area=(label,name,value,placeholder='')=>'<div class="field full"><label for="vBrand_'+name+'">'+label+'</label><textarea id="vBrand_'+name+'" name="'+name+'" '+(readonly?'readonly':'')+' placeholder="'+esc(placeholder)+'">'+esc(value||'')+'</textarea></div>';
 const swatch=(label,name,value)=>'<div class="field"><label for="vBrand_'+name+'">'+label+'</label><div class="vibe-brand-color"><input id="vBrand_'+name+'" name="'+name+'" type="color" value="'+esc(/^#[0-9a-f]{6}$/i.test(value||'')?value:'#1A6BFF')+'" '+(readonly?'disabled':'')+'><span>'+esc(value||'#1A6BFF')+'</span></div></div>';
 const body=(isAdmin()?'<div class="vibe-extra-toolbar"><label for="vBrandClient">Cliente</label><select id="vBrandClient"><option value="">Seleciona um cliente</option>'+options+'</select></div>':'<p class="vibe-extra-note">Esta é a identidade de marca que a Vibe Digital utiliza como referência nos teus trabalhos.</p>')+
 (!activeClient?'<div class="vibe-extra-empty">Ainda não existem clientes para configurar.</div>':
 '<div class="vibe-brand-preview">'+(logoUrl?'<img src="'+esc(logoUrl)+'" alt="Logótipo de '+esc(record.brand_name||client?.full_name||'marca')+'">':'<div class="vibe-brand-placeholder"><i data-lucide="image"></i><span>Pré-visualização do logótipo</span></div>')+'<div><b>'+esc(record.brand_name||client?.company||client?.full_name||'Identidade da marca')+'</b><small>Pré-visualização da identidade visual</small></div></div>'+
 '<form id="vBrandForm" class="vibe-extra-form" data-client-id="'+esc(activeClient)+'">'+
 field('Nome da marca','brand_name',record.brand_name,'text','Nome público da marca')+
 field('Website','website_url',record.website_url,'url','https://')+
 field('Tipo de letra dos títulos','heading_font',record.heading_font||'Manrope')+
 field('Tipo de letra do texto','body_font',record.body_font||'DM Sans')+
 swatch('Cor principal','primary_color',record.primary_color||'#1A6BFF')+
 swatch('Cor secundária','secondary_color',record.secondary_color||'#071D3A')+
 swatch('Cor de destaque','accent_color',record.accent_color||'#16C6E8')+
 area('Tom de comunicação','tone_of_voice',record.tone_of_voice,'Ex.: próximo, profissional, descontraído…')+
 area('Público-alvo','target_audience',record.target_audience,'A quem se dirige a marca?')+
 area('Serviços e produtos','services',record.services,'Principais serviços, produtos e propostas de valor.')+
 area('Regras visuais','visual_guidelines',record.visual_guidelines,'Cores a privilegiar, estilos, elementos a evitar…')+
 area('Regras de comunicação','communication_rules',record.communication_rules,'Palavras preferidas, expressões a evitar, idioma…')+
 (isAdmin()?'<div class="field full"><label for="vBrandLogo">Logótipo (PNG, JPG, SVG ou WebP)</label><input id="vBrandLogo" name="logo" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml"><small class="vibe-extra-note">Máximo 10 MB. O ficheiro fica guardado na pasta privada do cliente.</small></div><div class="field full"><label class="vibe-brand-check"><input id="vBrandRemoveLogo" type="checkbox"> Remover o logótipo atual</label></div><button class="primary small" type="submit">Guardar identidade da marca</button>':'')+
 '<span class="vibe-extra-status" id="vBrandStatus" role="status" aria-live="polite"></span></form>');
 panel('view-clients','vibeBrandPortalPanel','Portal de marca','IDENTIDADE VISUAL E REGRAS DE CADA CLIENTE',body,true);
 $('vBrandClient')?.addEventListener('change',e=>{selectedBrandClient=e.target.value;renderBrandPortal()});
 document.querySelectorAll('#vBrandForm input[type="color"]').forEach(input=>input.addEventListener('input',()=>{input.nextElementSibling.textContent=input.value}));
 window.lucide?.createIcons();
}
async function saveBrandProfile(e){
 e.preventDefault();if(!isAdmin())return;
 const form=e.currentTarget,client=form.dataset.clientId;if(!client)return;
 const value=name=>form.elements[name]?.value?.trim()||'';
 const payload={client_id:client,brand_name:value('brand_name'),website_url:value('website_url'),heading_font:value('heading_font'),body_font:value('body_font'),primary_color:value('primary_color'),secondary_color:value('secondary_color'),accent_color:value('accent_color'),tone_of_voice:value('tone_of_voice'),target_audience:value('target_audience'),services:value('services'),visual_guidelines:value('visual_guidelines'),communication_rules:value('communication_rules'),updated_by:me().id,updated_at:new Date().toISOString()};
 const file=$('vBrandLogo')?.files?.[0],old=brandRecord(client).logo_path;
 if(file){
  if(file.size>10*1024*1024){say('vBrandStatus','O logótipo não pode ultrapassar 10 MB.');return}
  if(!['image/png','image/jpeg','image/webp','image/svg+xml'].includes(file.type)){say('vBrandStatus','Formato não suportado. Usa PNG, JPG, SVG ou WebP.');return}
  const safe=file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g,'-').slice(-90)||'logo';
  const path=client+'/brand/'+Date.now()+'-'+safe;
  const {error:uploadError}=await db().storage.from('vibe-client-files').upload(path,file,{upsert:false,contentType:file.type});
  if(uploadError){say('vBrandStatus','Não foi possível carregar o logótipo: '+uploadError.message);return}
  payload.logo_path=path;
 }else if($('vBrandRemoveLogo')?.checked)payload.logo_path=null;
 else if(old)payload.logo_path=old;
 const {error}=await db().from('client_brand_profiles').upsert(payload,{onConflict:'client_id'});
 if(error){if(file&&payload.logo_path)await db().storage.from('vibe-client-files').remove([payload.logo_path]);say('vBrandStatus','Não foi possível guardar: '+error.message);return}
 if(old&&payload.logo_path!==old)await db().storage.from('vibe-client-files').remove([old]);
 await activity(client,'Identidade da marca atualizada.','brand_profile');
 say('vBrandStatus','Identidade da marca guardada com sucesso.');
 await load();
}


function projectsFor(client){return (B()?.getProjects?.()||[]).filter(p=>!client||String(p.client_id)===String(client))}
async function renderReferences(){
 const admin=isAdmin(),clients=customerRows(),client=admin?'':clientId();
 const list=data.references.filter(x=>admin||String(x.client_id)===String(client));
 const clientOptions=clients.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.full_name||c.email||'Cliente')+'</option>').join('');
 const projectOptions=projectsFor(admin?'':client).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.title)+'</option>').join('');
 const form='<form id="vReferenceForm" class="vibe-extra-form">'+(admin?'<div class="field"><label for="vReferenceClient">Cliente</label><select id="vReferenceClient" required><option value="">Seleciona um cliente</option>'+clientOptions+'</select></div>':'')+
 '<div class="field"><label for="vReferenceProject">Projeto (opcional)</label><select id="vReferenceProject"><option value="">Biblioteca geral</option>'+projectOptions+'</select></div>'+
 '<div class="field"><label for="vReferenceTitle">Título</label><input id="vReferenceTitle" maxlength="180" required placeholder="Ex.: Estilo visual pretendido"></div>'+
 '<div class="field"><label for="vReferenceCategory">Categoria</label><select id="vReferenceCategory"><option>Inspiração</option><option>Concorrência</option><option>Identidade visual</option><option>Redes sociais</option><option>Website</option><option>Fotografia</option><option>Outro</option></select></div>'+
 '<div class="field full"><label for="vReferenceUrl">Ligação (opcional)</label><input id="vReferenceUrl" type="url" maxlength="2000" placeholder="https://…"></div>'+
 '<div class="field full"><label for="vReferenceFile">Imagem ou documento (opcional)</label><input id="vReferenceFile" type="file" accept="image/png,image/jpeg,image/webp,application/pdf"><small class="vibe-extra-note">Até 10 MB por ficheiro. Também podes guardar apenas uma ligação.</small></div>'+
 '<div class="field full"><label for="vReferenceDescription">O que devemos observar nesta referência?</label><textarea id="vReferenceDescription" maxlength="3000" placeholder="Cores, composição, linguagem, funcionalidades…"></textarea></div>'+
 '<button class="primary small" type="submit">Guardar referência</button><span id="vReferenceStatus" class="vibe-extra-status" role="status"></span></form>';
 const rows=await Promise.all(list.map(async item=>{
  const owner=clients.find(c=>String(c.id)===String(item.client_id));
  const project=projectsFor(item.client_id).find(p=>String(p.id)===String(item.project_id));
  let fileUrl='';
  if(item.file_path){const {data:obj}=await db().storage.from('vibe-client-files').createSignedUrl(item.file_path,3600);fileUrl=obj?.signedUrl||''}
  return '<article class="vibe-extra-article"><h4>'+esc(item.title)+'</h4><p>'+esc(item.category)+' · '+date(item.created_at)+(admin?' · '+esc(owner?.full_name||owner?.email||'Cliente'):'')+'</p>'+
   (item.description?'<div class="vibe-extra-body">'+esc(item.description)+'</div>':'')+
   '<div class="vibe-extra-actions">'+(item.reference_url?'<a class="action" href="'+esc(item.reference_url)+'" target="_blank" rel="noopener noreferrer">Abrir ligação</a>':'')+
   (fileUrl?'<a class="action" href="'+esc(fileUrl)+'" target="_blank" rel="noopener noreferrer">Ver ficheiro</a>':'')+
   '<button class="action" type="button" data-reference-delete="'+esc(item.id)+'">Eliminar</button></div></article>';
 })).then(x=>x.join(''));
 panel('view-files','vibeReferenceLibraryPanel','Biblioteca de referências','INSPIRAÇÕES, EXEMPLOS E MATERIAIS POR CLIENTE',featureError('client_reference_items')+form+'<div class="vibe-extra-grid">'+(rows||'<div class="vibe-extra-empty">Ainda não existem referências guardadas.</div>')+'</div>',true);
}
async function saveReference(e){
 e.preventDefault();
 const admin=isAdmin(),client=admin?$('vReferenceClient')?.value:clientId();
 if(!client){say('vReferenceStatus','Seleciona um cliente.');return}
 const title=$('vReferenceTitle').value.trim(),url=$('vReferenceUrl').value.trim(),file=$('vReferenceFile')?.files?.[0];
 if(!title){say('vReferenceStatus','Indica um título.');return}
 if(url&&!/^https?:\/\//i.test(url)){say('vReferenceStatus','A ligação deve começar por https:// ou http://.');return}
 if(file&&file.size>10*1024*1024){say('vReferenceStatus','O ficheiro não pode ultrapassar 10 MB.');return}
 if(file&&!['image/png','image/jpeg','image/webp','application/pdf'].includes(file.type)){say('vReferenceStatus','Formato não suportado. Usa PNG, JPG, WebP ou PDF.');return}
 let filePath=null,mediaType='link';
 if(file){
  const safe=file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g,'-').slice(-90)||'referencia';
  filePath=client+'/references/'+Date.now()+'-'+safe;
  const {error}=await db().storage.from('vibe-client-files').upload(filePath,file,{upsert:false,contentType:file.type});
  if(error){say('vReferenceStatus','Não foi possível carregar o ficheiro: '+error.message);return}
  mediaType=file.type.startsWith('image/')?'image':'document';
 }
 const project=$('vReferenceProject')?.value||null;
 if(project&&!projectsFor(client).some(p=>String(p.id)===String(project))){if(filePath)await db().storage.from('vibe-client-files').remove([filePath]);say('vReferenceStatus','O projeto selecionado não pertence a este cliente.');return}
 const payload={client_id:client,project_id:project,title,description:$('vReferenceDescription').value.trim(),reference_url:url||null,file_path:filePath,media_type:mediaType,category:$('vReferenceCategory').value,created_by:me().id};
 const {error}=await db().from('client_reference_items').insert(payload);
 if(error){if(filePath)await db().storage.from('vibe-client-files').remove([filePath]);say('vReferenceStatus','Não foi possível guardar: '+error.message);return}
 await activity(client,'Nova referência guardada: '+title,'reference');
 await load();
}
async function deleteReference(id){
 const item=data.references.find(x=>x.id===id);if(!item)return;
 if(!isAdmin()&&String(item.client_id)!==String(clientId()))return;
 if(!confirm('Eliminar esta referência?'))return;
 const {error}=await db().from('client_reference_items').delete().eq('id',id);
 if(error){alert(error.message);return}
 if(item.file_path)await db().storage.from('vibe-client-files').remove([item.file_path]);
 await load();
}
function renderBriefings(){
 const admin=isAdmin(),clients=customerRows();
 const list=data.briefings.filter(x=>admin||String(x.client_id)===String(clientId()));
 const clientOptions=clients.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.full_name||c.email||'Cliente')+'</option>').join('');
 const initialClient=admin?'':clientId();
 const projectOptions=projectsFor(initialClient).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.title)+'</option>').join('');
 const form='<form id="vBriefingForm" class="vibe-extra-form">'+(admin?'<div class="field"><label for="vBriefingClient">Cliente</label><select id="vBriefingClient" required><option value="">Seleciona um cliente</option>'+clientOptions+'</select></div>':'')+
 '<div class="field"><label for="vBriefingProject">Projeto (opcional)</label><select id="vBriefingProject"><option value="">Pedido / briefing geral</option>'+projectOptions+'</select></div>'+
 '<div class="field"><label for="vBriefingTitle">Nome do briefing</label><input id="vBriefingTitle" maxlength="180" required placeholder="Ex.: Campanha de lançamento"></div>'+
 '<div class="field"><label for="vBriefingService">Tipo de trabalho</label><select id="vBriefingService" required><option value="">Seleciona</option><option>Gestão de redes sociais</option><option>Criação de conteúdo</option><option>Estratégia digital</option><option>Identidade visual</option><option>Website</option><option>Campanha / lançamento</option><option>Outro</option></select><small class="vibe-extra-note" id="vBriefingSmartHint">Escolhe o serviço para receber orientações sobre o que incluir.</small></div>'+
 '<div class="field full"><label for="vBriefingObjective">Objetivo principal</label><textarea id="vBriefingObjective" required maxlength="3000" placeholder="O que queres alcançar com este trabalho?"></textarea></div>'+
 '<div class="field"><label for="vBriefingAudience">Público-alvo</label><textarea id="vBriefingAudience" maxlength="1500" placeholder="Quem queremos alcançar?"></textarea></div>'+
 '<div class="field"><label for="vBriefingPlatforms">Canais / plataformas</label><input id="vBriefingPlatforms" maxlength="500" placeholder="Instagram, TikTok, website…"></div>'+
 '<div class="field"><label for="vBriefingTone">Tom e linguagem</label><select id="vBriefingTone"><option value="">A definir</option><option>Profissional</option><option>Próximo e descontraído</option><option>Elegante e premium</option><option>Jovem e energético</option><option>Informativo</option><option>Criativo e ousado</option></select></div>'+
 '<div class="field"><label for="vBriefingDeadline">Prazo desejado</label><input id="vBriefingDeadline" type="date"></div>'+
 '<div class="field full"><label for="vBriefingVisual">Direção visual e referências</label><textarea id="vBriefingVisual" maxlength="3000" placeholder="Descreve o estilo, cores, exemplos ou ligações que gostas."></textarea></div>'+
 '<div class="field full"><label for="vBriefingDeliverables">O que deve ser entregue?</label><textarea id="vBriefingDeliverables" maxlength="3000" placeholder="Ex.: 8 publicações, 3 stories e uma página de apresentação."></textarea></div>'+
 '<div class="field full"><label for="vBriefingNotes">Informações adicionais</label><textarea id="vBriefingNotes" maxlength="3000" placeholder="Restrições, materiais disponíveis, pontos obrigatórios…"></textarea></div>'+
 '<button class="primary small" type="submit">Enviar briefing</button><span id="vBriefingStatus" class="vibe-extra-status" role="status" aria-live="polite"></span></form>';
 const rows=list.map(item=>{
  const owner=clients.find(c=>String(c.id)===String(item.client_id));
  const status=admin?'<select data-briefing-status="'+esc(item.id)+'"><option '+(item.status==='Recebido'?'selected':'')+'>Recebido</option><option '+(item.status==='Em análise'?'selected':'')+'>Em análise</option><option '+(item.status==='A aguardar cliente'?'selected':'')+'>A aguardar cliente</option><option '+(item.status==='Aprovado'?'selected':'')+'>Aprovado</option><option '+(item.status==='Concluído'?'selected':'')+'>Concluído</option></select>':'<span class="tag blue">'+esc(item.status)+'</span>';
  return '<article class="vibe-extra-article"><div class="vibe-extra-row"><div class="vibe-extra-main"><h4>'+esc(item.title)+'</h4><p>'+esc(item.service)+' · '+date(item.created_at)+(admin?' · '+esc(owner?.full_name||owner?.email||'Cliente'):'')+'</p></div>'+status+'</div>'+
   '<div class="vibe-extra-body"><b>Objetivo:</b> '+esc(item.objective)+'\n<b>Público:</b> '+esc(item.audience||'Não indicado')+'\n<b>Plataformas:</b> '+esc(item.platforms||'Não indicado')+'\n<b>Tom:</b> '+esc(item.tone||'A definir')+'\n<b>Prazo:</b> '+date(item.deadline)+'\n<b>Direção visual:</b> '+esc(item.visual_direction||'Não indicado')+'\n<b>Entregáveis:</b> '+esc(item.deliverables||'Não indicado')+'\n<b>Notas:</b> '+esc(item.extra_notes||'—')+'</div>'+
   (admin?'<div class="field"><label for="vBriefingNote_'+esc(item.id)+'">Nota interna / resposta ao cliente</label><textarea id="vBriefingNote_'+esc(item.id)+'" maxlength="3000">'+esc(item.admin_note||'')+'</textarea><button type="button" class="action" data-briefing-note="'+esc(item.id)+'">Guardar nota</button></div>':(item.admin_note?'<div class="vibe-extra-body"><b>Nota da Vibe Digital:</b> '+esc(item.admin_note)+'</div>':''))+'</article>';
 }).join('');
 panel('view-projects','vibeSmartBriefingsPanel','Briefings inteligentes','RECOLHA GUIADA DE OBJETIVOS E REQUISITOS',featureError('client_briefings')+'<p class="vibe-extra-note">O formulário organiza as informações essenciais e ajuda a equipa a preparar cada trabalho com menos trocas de mensagens.</p>'+form+'<div class="vibe-extra-list">'+(rows||'<div class="vibe-extra-empty">Ainda não existem briefings enviados.</div>')+'</div>',true);
}
async function saveBriefing(e){
 e.preventDefault();const admin=isAdmin(),client=admin?$('vBriefingClient')?.value:clientId();
 if(!client){say('vBriefingStatus','Seleciona um cliente.');return}
 const project=$('vBriefingProject')?.value||null;
 if(project&&!projectsFor(client).some(p=>String(p.id)===String(project))){say('vBriefingStatus','O projeto selecionado não pertence a este cliente.');return}
 const payload={client_id:client,project_id:project,title:$('vBriefingTitle').value.trim(),service:$('vBriefingService').value,objective:$('vBriefingObjective').value.trim(),audience:$('vBriefingAudience').value.trim(),platforms:$('vBriefingPlatforms').value.trim(),tone:$('vBriefingTone').value,deadline:$('vBriefingDeadline').value||null,visual_direction:$('vBriefingVisual').value.trim(),deliverables:$('vBriefingDeliverables').value.trim(),extra_notes:$('vBriefingNotes').value.trim(),created_by:me().id};
 if(!payload.title||!payload.service||!payload.objective){say('vBriefingStatus','Preenche o nome, o tipo de trabalho e o objetivo principal.');return}
 const {error}=await db().from('client_briefings').insert(payload);
 if(error){say('vBriefingStatus','Não foi possível enviar: '+error.message);return}
 await activity(client,'Briefing enviado: '+payload.title,'briefing');
 await load();
}
async function updateBriefing(id,patch){
 if(!isAdmin())return;
 const {error}=await db().from('client_briefings').update({...patch,updated_at:new Date().toISOString()}).eq('id',id);
 if(error){alert('Não foi possível atualizar o briefing: '+error.message);return}
 await load();
}



function addDecisionStyles(){
 if($('vibeDecisionCSS'))return;
 const st=document.createElement('style');st.id='vibeDecisionCSS';
 st.textContent='.vibe-decision-intro{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:6px 0 14px}.vibe-decision-intro p{margin:0;color:var(--muted);font-size:12px;line-height:1.6;flex:1;min-width:220px}.vibe-decision-form{display:grid;gap:12px;margin:12px 0 18px;padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--pale)}.vibe-decision-form-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}.vibe-decision-form-top b{display:block;color:var(--navy);font-size:15px}.vibe-decision-form-top small{display:block;color:var(--muted);font-size:11px;margin-top:4px;line-height:1.5}.vibe-decision-section{border:1px solid var(--line);border-radius:11px;background:#fff;padding:12px;min-width:0}.vibe-decision-section>summary{cursor:pointer;font-size:12px;font-weight:800;color:var(--navy);padding:3px}.vibe-decision-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:12px}.vibe-decision-grid .field{margin:0;min-width:0}.vibe-decision-grid .field:has(textarea){grid-column:span 1}.vibe-decision-grid label,.vibe-decision-change label{display:block;font-size:11px;color:var(--muted);font-weight:800;margin:0 0 5px}.vibe-decision-form input,.vibe-decision-form select,.vibe-decision-form textarea,.vibe-decision-change textarea{width:100%;min-width:0;max-width:100%;border:1px solid var(--line);border-radius:9px;padding:10px 11px;background:#fff;color:var(--ink);font:inherit;font-size:12px;box-sizing:border-box}.vibe-decision-form textarea,.vibe-decision-change textarea{min-height:78px;resize:vertical}.vibe-decision-option{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;border:1px solid var(--line);border-radius:10px;padding:10px;margin:10px 0}.vibe-decision-option-head{grid-column:1/-1;display:flex;justify-content:space-between;align-items:center}.vibe-decision-option-head b{font-size:11px;color:var(--navy)}.vibe-decision-option .field{min-width:0}.vibe-decision-option label{display:block;font-size:10px;color:var(--muted);font-weight:800;margin-bottom:4px}.vibe-decision-option input,.vibe-decision-option textarea,.vibe-decision-option select{width:100%;min-width:0;box-sizing:border-box;border:1px solid var(--line);border-radius:8px;padding:8px;font:inherit;font-size:11px}.vibe-decision-option textarea{min-height:62px}.vibe-decision-form-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.vibe-decision-change{border:1px solid #f1c98b;background:#fffaf0;border-radius:10px;padding:12px}.vibe-decision-filters{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0}.vibe-decision-filters input,.vibe-decision-filters select{min-width:0;max-width:100%;box-sizing:border-box;border:1px solid var(--line);border-radius:9px;padding:9px;background:#fff;color:var(--ink);font:inherit;font-size:11px}.vibe-decision-filters label{display:flex;align-items:center;gap:5px;font-size:10px;color:var(--muted);min-width:0}.vibe-decision-filters label input{width:100%}.vibe-decision-count{font-size:11px;color:var(--muted);margin:7px 0}.vibe-decision-tablewrap{width:100%;overflow-x:auto;border:1px solid var(--line);border-radius:11px}.vibe-decision-table{width:100%;min-width:850px;border-collapse:collapse;font-size:11px}.vibe-decision-table th,.vibe-decision-table td{padding:10px;text-align:left;border-bottom:1px solid var(--line);vertical-align:top}.vibe-decision-table th{color:var(--muted);font-size:10px;background:var(--pale);white-space:nowrap}.vibe-decision-table td b,.vibe-decision-table td small{display:block}.vibe-decision-table td b{color:var(--navy)}.vibe-decision-table td small{margin-top:4px;color:var(--muted);line-height:1.5}.vibe-decision-table tr:last-child td{border-bottom:0}.vibe-decision-detail{border:1px solid var(--line);border-radius:13px;padding:14px;margin-top:16px;background:#fff}.vibe-decision-detail-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}.vibe-decision-detail-head h4{margin:0;color:var(--navy);font-size:16px}.vibe-decision-detail-head small{display:block;color:var(--muted);margin-top:4px}.vibe-decision-detail h5{margin:16px 0 7px;color:var(--navy);font-size:12px}.vibe-decision-detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:12px}.vibe-decision-detail-row{min-width:0;padding:9px;border-radius:8px;background:var(--pale)}.vibe-decision-detail-row b{display:block;color:var(--muted);font-size:10px}.vibe-decision-detail-row span{display:block;color:var(--ink);font-size:11px;white-space:pre-wrap;overflow-wrap:anywhere;margin-top:4px}.vibe-decision-option-read{padding:10px;border:1px solid var(--line);border-radius:9px;margin:7px 0}.vibe-decision-option-read b{font-size:11px;color:var(--navy)}.vibe-decision-option-read p,.vibe-decision-option-read small{display:block;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--ink);font-size:10px;line-height:1.55}.vibe-decision-audit-item{padding:10px;border-left:2px solid var(--blue);background:var(--pale);margin:8px 0}.vibe-decision-audit-item>b{display:block;font-size:11px;color:var(--navy)}.vibe-decision-audit-item small{display:block;color:var(--muted);font-size:10px;margin-top:3px}.vibe-decision-audit-item ul{margin:7px 0 0;padding-left:17px;font-size:10px;line-height:1.6}.vibe-decision-audit-item li{overflow-wrap:anywhere}.vibe-decision-history{margin-top:7px}@media(max-width:760px){.vibe-decision-grid,.vibe-decision-detail-grid{grid-template-columns:1fr}.vibe-decision-filters{grid-template-columns:repeat(2,minmax(0,1fr))}.vibe-decision-option{grid-template-columns:1fr}.vibe-decision-option-head{grid-column:1}.vibe-decision-intro{align-items:flex-start}.vibe-decision-form{padding:9px}.vibe-decision-section{padding:10px}}@media(max-width:420px){.vibe-decision-filters{grid-template-columns:1fr}.vibe-decision-intro .vibe-extra-actions{width:100%}.vibe-decision-intro .vibe-extra-actions button{flex:1}}';
 document.head.appendChild(st);
}

const decisionCategories=['Estratégia','Design e identidade visual','Conteúdos','Redes sociais','Website','Orçamento e custos','Prazos e calendário','Alterações ao âmbito do projeto','Comunicação com o cliente','Outros'];
const decisionStatuses=['Registada','Em implementação','Implementada','Substituída por outra decisão'];
function todayISO(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function decisionClientName(id){const p=customerRows().find(x=>String(x.id)===String(id));return p?.full_name||p?.email||'Cliente'}
function decisionProjectName(id){const p=(B()?.getProjects?.()||[]).find(x=>String(x.id)===String(id));return p?.title||'Projeto'}
function decisionReplacedBy(id){return data.decisions.find(x=>String(x.supersedes_decision_id)===String(id))||null}
function decisionActorName(id){const p=(B()?.getProfiles?.()||[]).find(x=>String(x.id)===String(id));return p?.full_name||p?.email||id||'Utilizador não identificado'}
function decisionOptionsMarkup(options){
 const list=Array.isArray(options)&&options.length?options:[{}];
 return list.map((o,i)=>'<div class="vibe-decision-option" data-decision-option><div class="vibe-decision-option-head"><b>Alternativa '+(i+1)+'</b><button type="button" class="action" data-decision-option-remove aria-label="Remover alternativa '+(i+1)+'">Remover</button></div>'+
 '<div class="field"><label>Nome da alternativa</label><input data-option-name maxlength="160" value="'+esc(o.name||'')+'" placeholder="Ex.: Opção A"></div>'+
 '<div class="field"><label>Descrição</label><textarea data-option-description maxlength="1500" placeholder="Em que consiste?">'+esc(o.description||'')+'</textarea></div>'+
 '<div class="field"><label>Vantagens</label><textarea data-option-pros maxlength="1200">'+esc(o.pros||'')+'</textarea></div>'+
 '<div class="field"><label>Desvantagens</label><textarea data-option-cons maxlength="1200">'+esc(o.cons||'')+'</textarea></div>'+
 '<div class="field"><label>Resultado da avaliação</label><select data-option-result><option value="Por avaliar" '+((o.result||'Por avaliar')==='Por avaliar'?'selected':'')+'>Por avaliar</option><option value="Aprovada" '+(o.result==='Aprovada'?'selected':'')+'>Aprovada</option><option value="Rejeitada" '+(o.result==='Rejeitada'?'selected':'')+'>Rejeitada</option></select></div></div>').join('');
}
function decisionFormMarkup(record){
 const edit=Boolean(record),clients=customerRows(),projects=B()?.getProjects?.()||[];
 const clientOptions=clients.map(c=>'<option value="'+esc(c.id)+'" '+(record?.client_id===c.id?'selected':'')+'>'+esc(c.full_name||c.email||'Cliente')+'</option>').join('');
 const projectOptions=projects.filter(p=>!record||p.client_id===record.client_id).map(p=>'<option value="'+esc(p.id)+'" '+(record?.project_id===p.id?'selected':'')+'>'+esc(p.title)+'</option>').join('');
 const taskOptions=data.tasks.filter(t=>!record||t.project_id===record.project_id).map(t=>'<option value="'+esc(t.id)+'" '+(record?.related_task_id===t.id?'selected':'')+'>'+esc(t.title)+'</option>').join('');
 const oldLinks=Array.isArray(record?.related_links)?record.related_links:[];
 const linkFor=type=>oldLinks.find(x=>x.type===type)?.url||'';
 const field=(label,id,value,attrs)=>'<div class="field"><label for="'+id+'">'+label+'</label><input id="'+id+'" value="'+esc(value||'')+'" '+(attrs||'')+'></div>';
 const area=(label,id,value,attrs)=>'<div class="field"><label for="'+id+'">'+label+'</label><textarea id="'+id+'" '+(attrs||'')+'>'+esc(value||'')+'</textarea></div>';
 return '<form id="vDecisionForm" class="vibe-decision-form" data-edit-id="'+esc(record?.id||'')+'">'+
 '<div class="vibe-decision-form-top"><div><b>'+(edit?'Editar decisão':'Nova decisão')+'</b><small>'+(edit?'Todas as alterações ficam registadas no histórico de auditoria.':'Preenche os dados da decisão. O registo fica apenas disponível à Administração.')+'</small></div><button type="button" class="action" id="vDecisionCancel">Fechar</button></div>'+
 '<details class="vibe-decision-section" open><summary>1. Identificação</summary><div class="vibe-decision-grid">'+
 field('Título da decisão *','vDecisionTitle',record?.title,'required maxlength="180"')+
 '<div class="field"><label for="vDecisionClient">Cliente *</label><select id="vDecisionClient" required><option value="">Seleciona um cliente</option>'+clientOptions+'</select></div>'+
 '<div class="field"><label for="vDecisionProject">Projeto *</label><select id="vDecisionProject" required><option value="">Seleciona um projeto</option>'+projectOptions+'</select></div>'+
 field('Data da decisão *','vDecisionDate',record?.decision_date||todayISO(),'type="date" required')+
 '<div class="field"><label for="vDecisionCategory">Categoria *</label><select id="vDecisionCategory" required><option value="">Seleciona</option>'+decisionCategories.map(x=>'<option '+(record?.category===x?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select></div>'+
 field('Responsável interno *','vDecisionOwner',record?.internal_owner_name||(me()?.email||'Administração'),'required maxlength="160"')+
 area('Participantes do lado do cliente','vDecisionParticipants',record?.client_participants,'maxlength="1500" placeholder="Nome e função de quem participou…')+
 '</div></details>'+
 '<details class="vibe-decision-section" open><summary>2. Contexto</summary><div class="vibe-decision-grid">'+
 area('Contexto da situação *','vDecisionContext',record?.context,'required maxlength="5000"')+
 area('Motivo da decisão *','vDecisionReason',record?.reason,'required maxlength="3000"')+
 area('Problema ou necessidade identificada','vDecisionProblem',record?.problem,'maxlength="3000"')+
 area('Objetivo pretendido','vDecisionObjective',record?.objective,'maxlength="3000"')+
 '</div></details>'+
 '<details class="vibe-decision-section"><summary>3. Opções avaliadas</summary><p class="vibe-extra-note">Adiciona as alternativas consideradas e regista as vantagens, desvantagens e avaliação.</p><div id="vDecisionOptions">'+decisionOptionsMarkup(record?.evaluated_options)+'</div><button type="button" class="action" id="vDecisionAddOption">+ Adicionar alternativa</button></details>'+
 '<details class="vibe-decision-section" open><summary>4. Decisão final</summary><div class="vibe-decision-grid">'+
 area('Decisão tomada *','vDecisionFinal',record?.final_decision,'required maxlength="5000"')+
 area('Justificação da escolha *','vDecisionJustification',record?.justification,'required maxlength="3000"')+
 area('Resultado esperado','vDecisionExpected',record?.expected_result,'maxlength="3000"')+
 field('Data de entrada em vigor','vDecisionEffective',record?.effective_date,'type="date"')+
 '<div class="field"><label for="vDecisionStatus">Estado</label><select id="vDecisionStatus">'+decisionStatuses.map(x=>'<option '+((record?.status||'Registada')===x?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select></div>'+
 '</div></details>'+
 '<details class="vibe-decision-section" open><summary>5. Responsabilidades</summary><div class="vibe-decision-grid">'+
 field('Responsável pela execução','vDecisionExecutionOwner',record?.execution_owner_name,'maxlength="160"')+
 area('Ações necessárias','vDecisionActions',record?.required_actions,'maxlength="3000"')+
 field('Data-limite de execução','vDecisionDue',record?.due_date,'type="date"')+
 '</div></details>'+
 '<details class="vibe-decision-section" open><summary>6. Impacto no projeto</summary><div class="vibe-decision-grid">'+
 '<div class="field"><label for="vDecisionImpact">Impacto no projeto *</label><select id="vDecisionImpact" required><option '+((record?.project_impact||'')==='Sem impacto'?'selected':'')+'>Sem impacto</option><option '+(record?.project_impact==='Baixo'?'selected':'')+'>Baixo</option><option '+(record?.project_impact==='Médio'?'selected':'')+'>Médio</option><option '+(record?.project_impact==='Elevado'?'selected':'')+'>Elevado</option></select></div>'+
 '<div class="field"><label for="vDecisionDeadlineImpact">Afeta o prazo? *</label><select id="vDecisionDeadlineImpact"><option value="false" '+(!record?.deadline_impact?'selected':'')+'>Não</option><option value="true" '+(record?.deadline_impact?'selected':'')+'>Sim</option></select></div>'+
 field('Prazo anterior','vDecisionPreviousDeadline',record?.previous_deadline,'type="date"')+
 field('Novo prazo','vDecisionNewDeadline',record?.new_deadline,'type="date"')+
 area('Impacto no orçamento','vDecisionBudget',record?.budget_impact,'maxlength="1500" placeholder="Descreve alterações de custos, se existirem…')+
 area('Descrição das consequências','vDecisionImpactDescription',record?.impact_description,'maxlength="3000"')+
 '</div></details>'+
 '<details class="vibe-decision-section"><summary>7. Elementos associados</summary><div class="vibe-decision-grid">'+
 '<div class="field"><label for="vDecisionTask">Tarefa interna</label><select id="vDecisionTask"><option value="">Sem tarefa associada</option>'+taskOptions+'</select></div>'+
 field('ID do ficheiro no Centro de Ficheiros','vDecisionFileId',record?.related_file_id,'maxlength="36" placeholder="UUID do ficheiro (opcional)')+field('Ligação para o ficheiro','vDecisionFileUrl',linkFor('ficheiro'),'type="url" placeholder="https://…')+
 field('Ligação para entrega','vDecisionDeliveryUrl',linkFor('entrega'),'type="url" placeholder="https://…')+
 field('Ligação para mensagem/conversa','vDecisionMessageUrl',linkFor('mensagem'),'type="url" placeholder="https://…')+
 field('Ligação externa','vDecisionExternalUrl',linkFor('externa'),'type="url" placeholder="https://…')+
 '<div class="field"><label for="vDecisionSupersedes">Substitui uma decisão anterior</label><select id="vDecisionSupersedes" '+(edit?'disabled':'')+'><option value="">Não substitui outra decisão</option>'+data.decisions.filter(x=>x.id!==record?.id&&x.client_id===(record?.client_id||'')&&x.project_id===(record?.project_id||'')&&!decisionReplacedBy(x.id)).map(x=>'<option value="'+esc(x.id)+'" '+(record?.supersedes_decision_id===x.id?'selected':'')+'>'+esc(x.title)+'</option>').join('')+'</select></div>'+
 '</div></details>'+
 (edit?'<div class="vibe-decision-change"><label for="vDecisionChangeReason">Motivo desta alteração * (fica no histórico)</label><textarea id="vDecisionChangeReason" required maxlength="2000" placeholder="Explica por que motivo estás a corrigir ou atualizar o registo."></textarea></div>':'')+
 '<div class="vibe-decision-form-actions"><button class="primary small" type="submit">'+(edit?'Guardar alteração e registar no histórico':'Guardar decisão')+'</button><span class="vibe-extra-status" id="vDecisionStatusMessage" role="status" aria-live="polite"></span></div></form>';
}
function decisionExportRows(){
 const clients=customerRows(),projects=B()?.getProjects?.()||[];
 return data.decisions.filter(d=>{
  const c=clients.find(x=>x.id===d.client_id),p=projects.find(x=>x.id===d.project_id);
  const search=String(decisionFilters.search||'').trim().toLocaleLowerCase('pt-PT');
  const searchable=[d.title,d.context,d.reason,d.problem,d.objective,d.final_decision,d.justification,d.internal_owner_name,d.client_participants,d.execution_owner_name,d.required_actions,c?.full_name,c?.email,p?.title].join(' ').toLocaleLowerCase('pt-PT');
  return (!search||searchable.includes(search))&&(!decisionFilters.client||d.client_id===decisionFilters.client)&&(!decisionFilters.project||d.project_id===decisionFilters.project)&&(!decisionFilters.category||d.category===decisionFilters.category)&&(!decisionFilters.status||d.status===decisionFilters.status)&&(!decisionFilters.owner||String(d.internal_owner_name||'').toLocaleLowerCase('pt-PT').includes(decisionFilters.owner.toLocaleLowerCase('pt-PT')))&&(!decisionFilters.impact||d.project_impact===decisionFilters.impact)&&(!decisionFilters.from||d.decision_date>=decisionFilters.from)&&(!decisionFilters.to||d.decision_date<=decisionFilters.to);
 }).sort((a,b)=>{
  const mode=decisionFilters.sort||'date_desc';
  if(mode==='title')return a.title.localeCompare(b.title,'pt-PT');
  if(mode==='status')return a.status.localeCompare(b.status,'pt-PT');
  if(mode==='impact')return ['Sem impacto','Baixo','Médio','Elevado'].indexOf(b.project_impact)-['Sem impacto','Baixo','Médio','Elevado'].indexOf(a.project_impact);
  return String(b.decision_date).localeCompare(String(a.decision_date));
 });
}
let decisionFilters={search:'',client:'',project:'',category:'',status:'',owner:'',impact:'',from:'',to:'',sort:'date_desc'};

function decisionSortedRows(rows){
 const mode=decisionFilters.sort||'date_desc';
 return rows.slice().sort((a,b)=>{
  if(mode==='title')return a.title.localeCompare(b.title,'pt-PT');
  if(mode==='status')return a.status.localeCompare(b.status,'pt-PT');
  if(mode==='impact')return ['Sem impacto','Baixo','Médio','Elevado'].indexOf(b.project_impact)-['Sem impacto','Baixo','Médio','Elevado'].indexOf(a.project_impact);
  return String(b.decision_date).localeCompare(String(a.decision_date));
 });
}

function decisionAuditHtml(id){
 const history=data.decisionAudit.filter(x=>x.decision_id===id).sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at)));
 const names={title:'Título',client_id:'Cliente',project_id:'Projeto',category:'Categoria',decision_date:'Data da decisão',context:'Contexto',reason:'Motivo',problem:'Problema',objective:'Objetivo',evaluated_options:'Opções avaliadas',final_decision:'Decisão final',justification:'Justificação',expected_result:'Resultado esperado',effective_date:'Entrada em vigor',status:'Estado',internal_owner_name:'Responsável interno',client_participants:'Participantes',execution_owner_name:'Responsável pela execução',required_actions:'Ações necessárias',due_date:'Prazo de execução',project_impact:'Impacto',deadline_impact:'Afeta o prazo',previous_deadline:'Prazo anterior',new_deadline:'Novo prazo',budget_impact:'Orçamento',impact_description:'Consequências',related_task_id:'Tarefa associada',related_file_id:'Ficheiro associado',related_links:'Ligações',supersedes_decision_id:'Decisão substituída'};
 return '<div class="vibe-decision-history">'+(history.map(h=>{
  const changes=[];
  if(h.previous_values&&h.new_values)Object.keys(names).forEach(k=>{if(JSON.stringify(h.previous_values[k]??null)!==JSON.stringify(h.new_values[k]??null))changes.push('<li><b>'+names[k]+':</b> '+esc(typeof h.previous_values[k]==='object'?JSON.stringify(h.previous_values[k]):h.previous_values[k]??'—')+' → '+esc(typeof h.new_values[k]==='object'?JSON.stringify(h.new_values[k]):h.new_values[k]??'—')+'</li>')});
  return '<article class="vibe-decision-audit-item"><b>'+(h.action==='created'?'Decisão criada':h.action==='status_changed'?'Estado alterado':'Registo atualizado')+'</b><small>'+date(h.created_at)+' · '+esc(decisionActorName(h.actor_id))+' · '+esc(h.change_reason||'')+'</small>'+(changes.length?'<ul>'+changes.join('')+'</ul>':'')+'</article>';
 }).join('')||'<div class="vibe-extra-empty">Sem alterações registadas.</div>')+'</div>';
}
function renderDecisionDetail(){
 const d=data.decisions.find(x=>x.id===viewingDecisionId);if(!d)return '';
 const options=Array.isArray(d.evaluated_options)?d.evaluated_options:[];
 const links=Array.isArray(d.related_links)?d.related_links:[];
 const row=(label,value)=>'<div class="vibe-decision-detail-row"><b>'+label+'</b><span>'+esc(value||'—')+'</span></div>';
 return '<section class="vibe-decision-detail"><div class="vibe-decision-detail-head"><div><h4>'+esc(d.title)+'</h4><small>'+esc(decisionClientName(d.client_id))+' · '+esc(decisionProjectName(d.project_id))+'</small></div><div class="vibe-extra-actions"><button type="button" class="action" data-decision-edit="'+esc(d.id)+'">Editar com auditoria</button><button type="button" class="action" data-decision-export-csv="'+esc(d.id)+'">Exportar CSV</button><button type="button" class="action" data-decision-export-pdf="'+esc(d.id)+'">Exportar PDF</button><button type="button" class="action" data-decision-close>Fechar</button></div></div>'+
 '<div class="vibe-decision-detail-grid">'+row('Categoria',d.category)+row('Data',date(d.decision_date))+row('Entrada em vigor',date(d.effective_date))+row('Estado',d.status)+row('Responsável interno',d.internal_owner_name)+row('Participantes',d.client_participants)+row('Contexto',d.context)+row('Motivo',d.reason)+row('Problema',d.problem)+row('Objetivo',d.objective)+row('Decisão final',d.final_decision)+row('Justificação',d.justification)+row('Resultado esperado',d.expected_result)+row('Responsável pela execução',d.execution_owner_name)+row('Ações necessárias',d.required_actions)+row('Prazo de execução',date(d.due_date))+row('Impacto no projeto',d.project_impact)+row('Afeta o prazo',d.deadline_impact?'Sim':'Não')+row('Prazo anterior',date(d.previous_deadline))+row('Novo prazo',date(d.new_deadline))+row('Impacto no orçamento',d.budget_impact)+row('Consequências',d.impact_description)+row('ID do ficheiro',d.related_file_id)+row('ID da decisão substituída',d.supersedes_decision_id)+'</div>'+
 '<h5>Opções avaliadas</h5>'+(options.map(o=>'<article class="vibe-decision-option-read"><b>'+esc(o.name||'Alternativa')+' · '+esc(o.result||'Por avaliar')+'</b><p>'+esc(o.description||'')+'</p><small>Vantagens: '+esc(o.pros||'—')+' · Desvantagens: '+esc(o.cons||'—')+'</small></article>').join('')||'<p class="vibe-extra-note">Não foram registadas alternativas.</p>')+
 '<h5>Elementos associados</h5><div class="vibe-extra-actions">'+(d.related_task_id?'<button type="button" class="action" data-decision-task>Tarefa: '+esc(data.tasks.find(t=>t.id===d.related_task_id)?.title||d.related_task_id)+'</button>':'')+(d.related_file_id?'<span class="tag blue">Ficheiro: '+esc(d.related_file_id)+'</span>':'')+links.map(x=>'<a class="action" target="_blank" rel="noopener noreferrer" href="'+esc(x.url)+'">'+esc(x.label||x.type)+'</a>').join('')+'</div>'+
 '<h5>Relação com outras decisões</h5><div class="vibe-extra-actions">'+(d.supersedes_decision_id?'<button type="button" class="action" data-decision-open="'+esc(d.supersedes_decision_id)+'">Ver decisão que substituiu</button>':'')+(decisionReplacedBy(d.id)?'<button type="button" class="action" data-decision-open="'+esc(decisionReplacedBy(d.id).id)+'">Ver decisão que a substituiu</button>':'')+'</div><h5>Histórico imutável</h5>'+decisionAuditHtml(d.id)+'</section>';
}
function renderDecisions(){
 if(!isAdmin())return;
 addDecisionStyles();
 const clients=customerRows(),projects=B()?.getProjects?.()||[];
 const filtered=decisionExportRows(),allRows=decisionSortedRows(data.decisions);
 const clientOptions=clients.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.full_name||c.email||'Cliente')+'</option>').join('');
 const projectOptions=projects.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.title)+'</option>').join('');
 const selected=data.decisions.find(x=>x.id===editingDecisionId)||null;
 const form=decisionFormOpen||selected?decisionFormMarkup(selected):'';
 const rows=allRows.map(d=>'<tr data-decision-row data-search="'+esc([d.title,d.context,d.reason,d.final_decision,d.internal_owner_name,decisionClientName(d.client_id),decisionProjectName(d.project_id)].join(' ').toLocaleLowerCase('pt-PT'))+'" data-client="'+esc(d.client_id)+'" data-project="'+esc(d.project_id)+'" data-category="'+esc(d.category)+'" data-status="'+esc(d.status)+'" data-owner="'+esc(d.internal_owner_name||'')+'" data-impact="'+esc(d.project_impact)+'" data-date="'+esc(d.decision_date)+'"><td><b>'+esc(d.title)+'</b><small>'+esc(decisionClientName(d.client_id))+' · '+esc(decisionProjectName(d.project_id))+'</small></td><td>'+esc(d.category)+'</td><td>'+esc(d.internal_owner_name)+'</td><td>'+esc(d.status)+'</td><td>'+esc(date(d.decision_date))+'</td><td>'+esc(d.project_impact)+'</td><td><button type="button" class="action" data-decision-open="'+esc(d.id)+'">Ver</button></td></tr>').join('');
 const panelBody='<div class="vibe-decision-intro"><p>Registo interno de decisões, responsáveis, prazos e consequências. Apenas a Administração tem acesso.</p><div class="vibe-extra-actions"><button type="button" class="primary small" id="vDecisionNew">+ Nova decisão</button><button type="button" class="action" id="vDecisionCsv">Exportar CSV</button><button type="button" class="action" id="vDecisionPdf">Exportar PDF</button></div></div>'+
 form+
 '<div class="vibe-decision-filters"><input id="vDecisionSearch" type="search" placeholder="Pesquisar título, contexto, decisão, cliente…" value="'+esc(decisionFilters.search)+'"><select id="vDecisionFilterClient"><option value="">Todos os clientes</option>'+clientOptions+'</select><select id="vDecisionFilterProject"><option value="">Todos os projetos</option>'+projectOptions+'</select><select id="vDecisionFilterCategory"><option value="">Todas as categorias</option>'+decisionCategories.map(x=>'<option>'+esc(x)+'</option>').join('')+'</select><select id="vDecisionFilterStatus"><option value="">Todos os estados</option>'+decisionStatuses.map(x=>'<option>'+esc(x)+'</option>').join('')+'</select><input id="vDecisionFilterOwner" placeholder="Responsável" value="'+esc(decisionFilters.owner)+'"><select id="vDecisionFilterImpact"><option value="">Todos os impactos</option><option>Sem impacto</option><option>Baixo</option><option>Médio</option><option>Elevado</option></select><label>De <input id="vDecisionFilterFrom" type="date" value="'+esc(decisionFilters.from)+'"></label><label>Até <input id="vDecisionFilterTo" type="date" value="'+esc(decisionFilters.to)+'"></label><select id="vDecisionFilterSort"><option value="date_desc">Mais recentes</option><option value="title">Título</option><option value="status">Estado</option><option value="impact">Impacto</option></select></div>'+
 '<div class="vibe-decision-count">'+filtered.length+' decisão(ões)</div>'+
 '<div class="vibe-decision-tablewrap"><table class="vibe-decision-table"><thead><tr><th>Decisão / projeto</th><th>Categoria</th><th>Responsável</th><th>Estado</th><th>Data</th><th>Impacto</th><th></th></tr></thead><tbody id="vDecisionRows">'+rows+(allRows.length?'':'<tr id="vDecisionEmpty"><td colspan="7"><div class="vibe-extra-empty">Ainda não existem decisões. Usa «Nova decisão» para começar.</div></td></tr>')+'<tr id="vDecisionNoResults" hidden><td colspan="7"><div class="vibe-extra-empty">Não existem decisões para os filtros selecionados.</div></td></tr></tbody></table></div>'+
 (viewingDecisionId?renderDecisionDetail():'')+
 '<p class="vibe-extra-note">Os registos não podem ser eliminados. Para corrigir uma decisão, utiliza «Editar com auditoria» e indica o motivo da alteração.</p>';
 panel('view-projects','vibeDecisionsPanel','Registo de decisões','HISTÓRICO INTERNO, PESQUISÁVEL E AUDITÁVEL',panelBody,true);
 const set=(id,value)=>{if($(id))$(id).value=value||''};
 set('vDecisionFilterClient',decisionFilters.client);set('vDecisionFilterProject',decisionFilters.project);set('vDecisionFilterCategory',decisionFilters.category);set('vDecisionFilterStatus',decisionFilters.status);set('vDecisionFilterImpact',decisionFilters.impact);set('vDecisionFilterSort',decisionFilters.sort);applyDecisionFilterUI();
}
function applyDecisionFilterUI(){
 const get=id=>$(id)?.value||'';
 decisionFilters={search:get('vDecisionSearch'),client:get('vDecisionFilterClient'),project:get('vDecisionFilterProject'),category:get('vDecisionFilterCategory'),status:get('vDecisionFilterStatus'),owner:get('vDecisionFilterOwner'),impact:get('vDecisionFilterImpact'),from:get('vDecisionFilterFrom'),to:get('vDecisionFilterTo'),sort:get('vDecisionFilterSort')||'date_desc'};
 const rows=decisionExportRows(),visible=new Set(rows.map(x=>x.id));
 document.querySelectorAll('#vDecisionRows [data-decision-row]').forEach(row=>{row.hidden=!visible.has(row.querySelector('[data-decision-open]')?.dataset.decisionOpen)});
 const count=$('vibeDecisionsPanel')?.querySelector('.vibe-decision-count');if(count)count.textContent=rows.length+' decisão(ões)';
 const none=$('vDecisionNoResults');if(none)none.hidden=!(rows.length===0&&data.decisions.length>0);
 const empty=$('vDecisionEmpty');if(empty)empty.hidden=data.decisions.length>0;
}
function decisionReadForm(form){
 const value=id=>$(id)?.value?.trim()||'';
 const options=[...form.querySelectorAll('[data-decision-option]')].map(n=>({name:n.querySelector('[data-option-name]')?.value.trim()||'',description:n.querySelector('[data-option-description]')?.value.trim()||'',pros:n.querySelector('[data-option-pros]')?.value.trim()||'',cons:n.querySelector('[data-option-cons]')?.value.trim()||'',result:n.querySelector('[data-option-result]')?.value||'Por avaliar'})).filter(o=>o.name||o.description||o.pros||o.cons);
 const links=[['ficheiro','Ficheiro',value('vDecisionFileUrl')],['entrega','Entrega',value('vDecisionDeliveryUrl')],['mensagem','Mensagem/conversa',value('vDecisionMessageUrl')],['externa','Ligação externa',value('vDecisionExternalUrl')]].filter(x=>x[2]).map(x=>({type:x[0],label:x[1],url:x[2]}));
 return {client_id:value('vDecisionClient'),project_id:value('vDecisionProject'),title:value('vDecisionTitle'),category:value('vDecisionCategory'),decision_date:value('vDecisionDate'),internal_owner_name:value('vDecisionOwner'),client_participants:value('vDecisionParticipants'),context:value('vDecisionContext'),reason:value('vDecisionReason'),problem:value('vDecisionProblem'),objective:value('vDecisionObjective'),evaluated_options:options,final_decision:value('vDecisionFinal'),justification:value('vDecisionJustification'),expected_result:value('vDecisionExpected'),effective_date:value('vDecisionEffective')||null,status:value('vDecisionStatus'),execution_owner_name:value('vDecisionExecutionOwner'),required_actions:value('vDecisionActions'),due_date:value('vDecisionDue')||null,project_impact:value('vDecisionImpact'),deadline_impact:value('vDecisionDeadlineImpact')==='true',previous_deadline:value('vDecisionPreviousDeadline')||null,new_deadline:value('vDecisionNewDeadline')||null,budget_impact:value('vDecisionBudget'),impact_description:value('vDecisionImpactDescription'),related_task_id:value('vDecisionTask')||null,related_file_id:value('vDecisionFileId')||null,related_links:links,supersedes_decision_id:value('vDecisionSupersedes')||null};
}
async function saveDecision(e){
 e.preventDefault();if(!isAdmin())return;
 const form=e.currentTarget,editId=form.dataset.editId||null,p=decisionReadForm(form),msg=id=>say('vDecisionStatusMessage',id);
 const project=(B()?.getProjects?.()||[]).find(x=>x.id===p.project_id);
 if(!p.client_id||!p.project_id||!project||project.client_id!==p.client_id){msg('Seleciona um projeto que pertença ao cliente escolhido.');return}
 if(!p.title||!p.decision_date||!p.category||!p.internal_owner_name||!p.context||!p.reason||!p.final_decision||!p.justification){msg('Preenche todos os campos obrigatórios assinalados com *.');return}
 if(p.deadline_impact&&!p.new_deadline){msg('Indica o novo prazo, pois assinalaste que a decisão afeta o calendário.');return}
 if(p.related_file_id&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(p.related_file_id)){msg('O ID do ficheiro deve ser um UUID válido.');return}
 if(p.related_links.some(x=>!/^https?:\/\//i.test(x.url))){msg('As ligações devem começar por http:// ou https://.');return}
 if(p.related_task_id&&!data.tasks.some(t=>t.id===p.related_task_id&&t.project_id===p.project_id&&t.client_id===p.client_id)){msg('A tarefa selecionada não pertence ao projeto e cliente indicados.');return}
 if(p.supersedes_decision_id&&(!data.decisions.some(d=>d.id===p.supersedes_decision_id&&d.project_id===p.project_id&&d.client_id===p.client_id)||decisionReplacedBy(p.supersedes_decision_id)?.id!==editId&&decisionReplacedBy(p.supersedes_decision_id))){msg('A decisão substituída tem de pertencer ao mesmo projeto e cliente.');return}
 const existing=editId?data.decisions.find(x=>x.id===editId):null;
 if(editId&&!existing){msg('Não foi possível encontrar a decisão que estás a editar.');return}
 const reason=value=>$(value)?.value?.trim()||'';
 if(editId&&!reason('vDecisionChangeReason')){msg('Indica o motivo da alteração para o histórico.');return}
 const payload={...p,internal_owner_id:existing?.internal_owner_id||me().id,execution_owner_id:existing?.execution_owner_id||null,created_by:existing?.created_by||me().id,last_change_reason:editId?reason('vDecisionChangeReason'):'',updated_at:new Date().toISOString()};
 let result;
 if(editId)result=await db().from('project_decisions').update(payload).eq('id',editId).select().single();
 else result=await db().from('project_decisions').insert(payload).select().single();
 if(result.error){msg('Não foi possível guardar a decisão: '+result.error.message);return}
 const saved=result.data;
 if(!editId&&p.supersedes_decision_id){
  const old=data.decisions.find(d=>d.id===p.supersedes_decision_id);
  const {error}=await db().from('project_decisions').update({status:'Substituída por outra decisão',last_change_reason:'Substituída pela decisão "'+p.title+'".',updated_at:new Date().toISOString()}).eq('id',old.id);
  if(error){msg('A nova decisão foi criada, mas a decisão anterior não mudou de estado: '+error.message);await load();return}
 }
 editingDecisionId=null;decisionFormOpen=false;viewingDecisionId=saved.id;
 await load();
}
function renderDecisionsOptionControls(){
 const box=$('vDecisionOptions');if(!box)return;
 box.insertAdjacentHTML('beforeend',decisionOptionsMarkup([{}]));
}
function csvCell(value){
 let v=String(value??'');
 if(/^[\s]*[=+\-@]/.test(v))v="'"+v;
 return '"'+v.replace(/"/g,'""').replace(/\r?\n/g,' ')+'"';
}
function exportDecisionsCSV(onlyId){
 if(!isAdmin())return;
 const rows=(onlyId?data.decisions:decisionExportRows()).filter(d=>!onlyId||d.id===onlyId);
 const fields=[['ID','id'],['ID cliente','client_id'],['Cliente','client_name'],['ID projeto','project_id'],['Projeto','project_name'],['Título','title'],['Categoria','category'],['Data','decision_date'],['Contexto','context'],['Motivo','reason'],['Problema','problem'],['Objetivo','objective'],['Opções avaliadas','evaluated_options'],['Decisão final','final_decision'],['Justificação','justification'],['Resultado esperado','expected_result'],['Data efetiva','effective_date'],['Estado','status'],['Responsável interno','internal_owner_name'],['ID responsável','internal_owner_id'],['Participantes','client_participants'],['Responsável execução','execution_owner_name'],['Ações','required_actions'],['Prazo','due_date'],['Impacto projeto','project_impact'],['Afeta prazo','deadline_impact'],['Prazo anterior','previous_deadline'],['Novo prazo','new_deadline'],['Impacto orçamento','budget_impact'],['Consequências','impact_description'],['Tarefa associada','related_task_id'],['Ficheiro associado','related_file_id'],['Ligações associadas','related_links'],['Substitui decisão','supersedes_decision_id'],['Substituída por','replaced_by_id'],['Criado em','created_at'],['Atualizado em','updated_at']];
 const lines=[fields.map(x=>csvCell(x[0])).join(',')].concat(rows.map(d=>fields.map(x=>csvCell(x[1]==='client_name'?decisionClientName(d.client_id):x[1]==='project_name'?decisionProjectName(d.project_id):x[1]==='replaced_by_id'?decisionReplacedBy(d.id)?.id||'':x[1]==='evaluated_options'||x[1]==='related_links'?JSON.stringify(d[x[1]]||[]):d[x[1]])).join(',')));
 const blob=new Blob(['\uFEFF'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='vibe-registo-decisoes-'+todayISO()+'.csv';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
}
function exportDecisionsPDF(onlyId){
 if(!isAdmin())return;
 const rows=(onlyId?data.decisions:decisionExportRows()).filter(d=>!onlyId||d.id===onlyId);
 if(!rows.length){alert('Não existem decisões para exportar com os filtros atuais.');return}
 const filtersUsed=Object.entries(decisionFilters).filter(x=>x[1]).map(x=>x[0]+': '+x[1]).join(' · ')||'Sem filtros';
 const sections=rows.map(d=>{
  const audit=data.decisionAudit.filter(x=>x.decision_id===d.id).sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at)));
  const options=(d.evaluated_options||[]).map(o=>'<li><b>'+esc(o.name||'Alternativa')+'</b> — '+esc(o.description||'')+'<br>Vantagens: '+esc(o.pros||'—')+'<br>Desvantagens: '+esc(o.cons||'—')+'<br>Avaliação: '+esc(o.result||'Por avaliar')+'</li>').join('');
  const history=audit.map(x=>{
   const before=x.previous_values||{},after=x.new_values||{};
   const keys=['title','category','status','decision_date','context','reason','problem','objective','evaluated_options','final_decision','justification','expected_result','effective_date','internal_owner_name','client_participants','execution_owner_name','required_actions','due_date','deadline_impact','previous_deadline','new_deadline','project_impact','budget_impact','impact_description','related_task_id','related_file_id','related_links','supersedes_decision_id'];
   const changes=keys.filter(k=>JSON.stringify(before[k]??null)!==JSON.stringify(after[k]??null)).map(k=>k+': '+String(before[k]??'—')+' → '+String(after[k]??'—')).join(' | ');
   return '<li>'+esc(date(x.created_at))+' — '+esc(decisionActorName(x.actor_id))+' — '+esc(x.action)+' — '+esc(x.change_reason)+(changes?'<br>'+esc(changes):'')+'</li>';
  }).join('');
  const links=(d.related_links||[]).map(x=>'<li>'+esc(x.label||x.type)+': '+esc(x.url)+'</li>').join('');
  return '<article><h2>'+esc(d.title)+'</h2>'+
   '<p><b>Cliente:</b> '+esc(decisionClientName(d.client_id))+' · <b>Projeto:</b> '+esc(decisionProjectName(d.project_id))+'</p>'+
   '<p><b>Categoria:</b> '+esc(d.category)+' · <b>Data:</b> '+esc(date(d.decision_date))+' · <b>Estado:</b> '+esc(d.status)+'</p>'+
   '<h3>Contexto e enquadramento</h3><p>'+esc(d.context)+'</p><p><b>Motivo:</b> '+esc(d.reason)+'</p><p><b>Problema:</b> '+esc(d.problem||'—')+'</p><p><b>Objetivo:</b> '+esc(d.objective||'—')+'</p>'+
   '<h3>Opções avaliadas</h3><ul>'+options+'</ul>'+
   '<h3>Decisão final</h3><p>'+esc(d.final_decision)+'</p><p><b>Justificação:</b> '+esc(d.justification)+'</p><p><b>Resultado esperado:</b> '+esc(d.expected_result||'—')+'</p><p><b>Entrada em vigor:</b> '+esc(date(d.effective_date))+'</p>'+
   '<h3>Responsáveis e execução</h3><p><b>Responsável interno:</b> '+esc(d.internal_owner_name)+' · <b>Participantes do cliente:</b> '+esc(d.client_participants||'—')+'</p><p><b>Responsável pela execução:</b> '+esc(d.execution_owner_name||'—')+' · <b>Ações:</b> '+esc(d.required_actions||'—')+'</p><p><b>Prazo de execução:</b> '+esc(date(d.due_date))+'</p>'+
   '<h3>Impacto no projeto</h3><p><b>Nível:</b> '+esc(d.project_impact)+' · <b>Afeta prazo:</b> '+(d.deadline_impact?'Sim':'Não')+'</p><p><b>Prazo anterior:</b> '+esc(date(d.previous_deadline))+' · <b>Novo prazo:</b> '+esc(date(d.new_deadline))+'</p><p><b>Impacto no orçamento:</b> '+esc(d.budget_impact||'—')+'</p><p><b>Consequências:</b> '+esc(d.impact_description||'—')+'</p>'+
   '<h3>Elementos associados</h3><p><b>Tarefa:</b> '+esc(data.tasks.find(t=>t.id===d.related_task_id)?.title||d.related_task_id||'—')+' · <b>ID do ficheiro:</b> '+esc(d.related_file_id||'—')+' · <b>Decisão substituída:</b> '+esc(d.supersedes_decision_id||'—')+'</p><ul>'+links+'</ul>'+
   '<h3>Histórico de alterações</h3><ul>'+history+'</ul><p class="foot">ID da decisão: '+esc(d.id)+' · Exportado em '+esc(new Date().toLocaleString('pt-PT'))+'</p></article>';
 }).join('');
 const win=window.open('','_blank');if(!win){alert('O navegador bloqueou a janela de impressão. Permite janelas de pop-up para exportar PDF.');return}
 const title=onlyId?'Decisão individual':'Registo de decisões';
 win.document.open();
 win.document.write('<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><title>'+title+'</title><style>body{font:12px Arial,sans-serif;color:#14243a;margin:28px;line-height:1.55}header{border-bottom:3px solid #1769e8;padding-bottom:12px;margin-bottom:24px}h1{color:#12345b;font-size:23px;margin:0}h2{font-size:19px;color:#164b91}h3{font-size:13px;color:#164b91;margin-bottom:4px}p{white-space:pre-wrap;margin:4px 0 12px}article{page-break-after:always;border-bottom:1px solid #dce5ef;padding-bottom:24px}article:last-child{page-break-after:auto}.foot{font-size:10px;color:#68788b}li{margin:5px 0}@media print{body{margin:12mm}}</style></head><body><header><h1>vibedigital. · '+title+'</h1><p>Exportado em '+esc(new Date().toLocaleString('pt-PT'))+' · '+rows.length+' decisão(ões)</p><p>Filtros aplicados: '+esc(onlyId?'Exportação individual':filtersUsed)+'</p></header>'+sections+'</body></html>');
 win.document.close();win.focus();win.print();
}

const launchWebsiteItems=[
 ['SEO e indexação','Título SEO definido','SEO',true,false],['SEO e indexação','Meta description configurada','SEO',false,false],['SEO e indexação','URLs organizados','SEO',false,false],['SEO e indexação','Sitemap disponível','SEO',true,false],['SEO e indexação','Robots.txt verificado','SEO',false,false],['Segurança','Certificado SSL ativo','Segurança',true,false],['Segurança','HTTPS configurado','Segurança',true,false],['Segurança','Formulários testados','Segurança',true,false],['Design e responsividade','Versão desktop revista','Design',false,false],['Design e responsividade','Versão tablet revista','Design',false,false],['Design e responsividade','Versão mobile revista','Design',true,false],['Desempenho','Velocidade de carregamento verificada','Desempenho',false,false],['Medição e integrações','Analytics configurado, quando aplicável','Integrações',false,false],['Conteúdos','Textos revistos','Conteúdos',false,false],['Conteúdos','Direitos de utilização e licenças confirmados','Conteúdos',true,false],['Aprovação final','Cliente aprovou a versão final','Aprovação do cliente',true,true]
];
const launchCampaignItems=[
 ['Estratégia','Objetivo da campanha definido','Estratégia',true,false],['Estratégia','Público-alvo identificado','Estratégia',false,false],['Criativos e conteúdos','Textos aprovados','Conteúdos',false,true],['Criativos e conteúdos','Imagens e vídeos aprovados','Conteúdos',false,true],['Criativos e conteúdos','Direitos de utilização confirmados','Conteúdos',true,false],['Configuração','Ligações de destino testadas','Configuração',true,false],['Configuração','Pixels e Analytics verificados, quando aplicável','Integrações',false,false],['Configuração','Orçamento e limites confirmados','Configuração',true,false],['Aprovação','Cliente aprovou a configuração final','Aprovação do cliente',true,true]
];
function launchItemsFor(type){return (type==='campaign'?launchCampaignItems:launchWebsiteItems).map((x,i)=>({title:x[1],category:x[0],description:'Verificar: '+x[1].toLowerCase()+'.',is_critical:x[3],client_can_approve:x[4],priority:x[3]?'Crítico':'Normal',status:'Pendente',position:i}))}
function launchProjectName(id){return projectsFor('').find(p=>String(p.id)===String(id))?.title||'Projeto'}
function renderLaunchChecklists(){
 const admin=isAdmin(),clients=customerRows(),projects=projectsFor(admin?'':clientId());
 const rows=data.launchChecklists.filter(c=>admin||String(c.client_id)===String(clientId()));
 const clientOpts=clients.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.full_name||c.email||'Cliente')+'</option>').join('');
 const projectOpts=projects.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.title)+'</option>').join('');
 const create=admin?'<form id="vLaunchCreate" class="vibe-extra-form"><div class="field"><label>Cliente</label><select id="vLaunchClient" required><option value="">Seleciona um cliente</option>'+clientOpts+'</select></div><div class="field"><label>Projeto</label><select id="vLaunchProject" required><option value="">Seleciona um projeto</option></select></div><div class="field"><label>Tipo de lançamento</label><select id="vLaunchType"><option value="website">Website</option><option value="campaign">Campanha digital</option></select></div><div class="field"><label>Data prevista</label><input id="vLaunchDate" type="date"></div><div class="field full"><label>Nome do checklist</label><input id="vLaunchName" required maxlength="160" placeholder="Ex.: Lançamento do novo website"></div><button class="primary small" type="submit">Criar checklist</button><span class="vibe-extra-status" id="vLaunchCreateStatus"></span></form>':'<p class="vibe-extra-note">Acompanha aqui as verificações e aprovações do teu projeto.</p>';
 const cards=rows.map(c=>{
  const items=data.launchItems.filter(i=>i.checklist_id===c.id&&!i.is_archived).sort((a,b)=>a.position-b.position);
  const approved=items.filter(i=>i.status==='Aprovado').length,pc=items.length?Math.round(approved/items.length*100):0;
  const critical=items.filter(i=>i.is_critical&&i.status!=='Aprovado');
  const itemHtml=items.map(i=>'<div class="vibe-launch-item"><div><b>'+esc(i.title)+(i.is_critical?' · <span style="color:#b45309">Crítico</span>':'')+'</b><small>'+esc(i.category)+' · '+esc(i.responsible_name||'Sem responsável')+(i.notes?' · '+esc(i.notes):'')+'</small></div>'+(admin?'<div class="vibe-extra-actions"><select data-launch-status="'+esc(i.id)+'"><option '+(i.status==='Pendente'?'selected':'')+'>Pendente</option><option '+(i.status==='Em revisão'?'selected':'')+'>Em revisão</option><option '+(i.status==='Aprovado'?'selected':'')+'>Aprovado</option><option '+(i.status==='Bloqueado'?'selected':'')+'>Bloqueado</option></select><button type="button" class="action" data-launch-archive="'+esc(i.id)+'">Arquivar</button></div>':(i.client_can_approve&&i.status!=='Aprovado'?'<button type="button" class="action" data-launch-client-approve="'+esc(i.id)+'">Aprovar</button>':'<span class="tag blue">'+esc(i.status)+'</span>'))+'</div>').join('');
  const activity=data.launchActivity.filter(a=>a.checklist_id===c.id).slice(0,8).map(a=>'<div class="vibe-extra-row"><div class="vibe-extra-main"><small>'+date(a.created_at)+' · '+esc(a.action.replaceAll('_',' '))+(a.comment?' · '+esc(a.comment):'')+'</small></div></div>').join('');
  const block=critical.length?'<div class="vibe-launch-alert"><b>Lançamento bloqueado.</b> '+critical.length+' verificação(ões) crítica(s) por concluir: '+critical.map(i=>esc(i.title)).join(', ')+'.</div>':'<div class="vibe-launch-ok">Todos os requisitos críticos estão aprovados.</div>';
  const approval=admin?'<div class="vibe-extra-actions"><button type="button" class="action" data-launch-authorize="'+esc(c.id)+'" '+(critical.length||c.client_approval_status!=='Aprovado'?'disabled':'')+'>Autorizar lançamento</button><span class="vibe-extra-note">Aprovação do cliente: '+esc(c.client_approval_status)+'</span></div>':
   '<div class="field"><label>Versão / referência a aprovar</label><input id="vLaunchVersion_'+esc(c.id)+'" maxlength="160" value="'+esc(c.approved_version||'')+'" placeholder="Ex.: versão final 1.0"></div><div class="field"><label>Observações ou alterações necessárias</label><textarea id="vLaunchComment_'+esc(c.id)+'" maxlength="2000"></textarea></div><div class="vibe-extra-actions"><button type="button" class="action" data-launch-client-final="'+esc(c.id)+'" data-approved="true">Aprovar lançamento</button><button type="button" class="action" data-launch-client-final="'+esc(c.id)+'" data-approved="false">Solicitar alterações</button></div><small class="vibe-extra-note">A aprovação final do cliente não substitui a autorização da Administração.</small>';
  const add=admin?'<form class="vibe-extra-form" data-launch-add-item="'+esc(c.id)+'"><div class="field"><label>Nova verificação</label><input name="title" required maxlength="180"></div><div class="field"><label>Categoria</label><input name="category" value="Geral" maxlength="80"></div><div class="field"><label>Responsável</label><input name="responsible" maxlength="120"></div><div class="field"><label>Prazo</label><input name="due_date" type="date"></div><div class="field full"><label><input name="critical" type="checkbox"> Item crítico</label> <label><input name="client_approval" type="checkbox"> Cliente pode aprovar</label></div><button class="action" type="submit">Adicionar verificação</button></form>':'';
  return '<article class="vibe-launch-card"><div class="vibe-launch-head"><div><h4>'+esc(c.name)+'</h4><small>'+esc(launchProjectName(c.project_id))+' · '+(c.launch_type==='website'?'Website':'Campanha digital')+' · Publicação prevista: '+date(c.planned_launch_date)+'</small></div><span class="tag blue">'+esc(c.status)+'</span></div><div class="vibe-launch-progress"><span style="width:'+pc+'%"></span></div><small>'+pc+'% concluído · '+approved+'/'+items.length+' aprovados · '+items.filter(i=>i.status==='Pendente').length+' pendentes · '+items.filter(i=>i.status==='Bloqueado').length+' bloqueados</small>'+block+'<div class="vibe-launch-items">'+(itemHtml||'<div class="vibe-extra-empty">Sem verificações.</div>')+'</div>'+add+'<div class="vibe-extra-body"><b>Aprovação do cliente</b><p>Estado: '+esc(c.client_approval_status)+(c.admin_authorized_at?' · Administração autorizou em '+date(c.admin_authorized_at):'')+'</p>'+approval+'</div><h5>Histórico de atividade</h5>'+(activity||'<small class="vibe-extra-note">Ainda sem atividade.</small>')+'</article>';
 }).join('');
 panel('view-projects','vibeLaunchChecklistPanel','Checklist de lançamento','VERIFICAÇÕES, APROVAÇÕES E CONTROLO ANTES DA PUBLICAÇÃO',featureError('project_launch_checklists','project_launch_checklist_items','project_launch_checklist_activity')+create+'<div class="vibe-extra-list">'+(cards||'<div class="vibe-extra-empty">Ainda não existem checklists de lançamento para os projetos disponíveis.</div>')+'</div>',true);
 const projectSelect=$('vLaunchProject');
 $('vLaunchClient')?.addEventListener('change',e=>{if(projectSelect)projectSelect.innerHTML='<option value="">Seleciona um projeto</option>'+projectsFor(e.target.value).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.title)+'</option>').join('')});
}
async function createLaunchChecklist(e){
 e.preventDefault();if(!isAdmin())return;
 const client=$('vLaunchClient').value,project=$('vLaunchProject').value,type=$('vLaunchType').value;
 if(!projectsFor(client).some(p=>String(p.id)===String(project))){say('vLaunchCreateStatus','Seleciona um projeto pertencente ao cliente.');return}
 const {data:created,error}=await db().from('project_launch_checklists').insert({client_id:client,project_id:project,name:$('vLaunchName').value.trim(),launch_type:type,planned_launch_date:$('vLaunchDate').value||null,created_by:me().id}).select().single();
 if(error){say('vLaunchCreateStatus',error.message);return}
 const items=launchItemsFor(type).map(i=>({...i,checklist_id:created.id}));
 const {error:itemError}=await db().from('project_launch_checklist_items').insert(items);
 if(itemError){say('vLaunchCreateStatus','Checklist criado, mas não foi possível criar as verificações: '+itemError.message);return}
 await db().from('project_launch_checklist_activity').insert({checklist_id:created.id,action:'checklist_created',new_values:{name:created.name,launch_type:type},actor_id:me().id});
 await load();
}
async function updateLaunchItem(id,status){
 if(!isAdmin())return;const item=data.launchItems.find(x=>x.id===id);if(!item)return;
 const payload={status,completed_at:status==='Aprovado'?new Date().toISOString():null,approved_by:status==='Aprovado'?me().id:null,approved_at:status==='Aprovado'?new Date().toISOString():null,updated_at:new Date().toISOString()};
 const {error}=await db().from('project_launch_checklist_items').update(payload).eq('id',id);
 if(error){alert(error.message);return}
 const checklist=data.launchChecklists.find(c=>c.id===item.checklist_id);
 if(checklist?.client_approval_status==='Aprovado'&&status!=='Aprovado'){
  await db().from('project_launch_checklists').update({client_approval_status:'Pendente',client_approved_by:null,client_approved_at:null,approved_version:null,status:'Em preparação',updated_at:new Date().toISOString()}).eq('id',item.checklist_id);
  await db().from('project_launch_checklist_activity').insert({checklist_id:item.checklist_id,action:'client_approval_invalidated',comment:'Uma verificação foi alterada após a aprovação.',actor_id:me().id});
 }else if(checklist?.client_approval_status==='Aprovado'){
  const remaining=data.launchItems.filter(x=>x.checklist_id===item.checklist_id&&!x.is_archived&&x.id!==id&&x.is_critical&&x.status!=='Aprovado');
  if(!remaining.length)await db().from('project_launch_checklists').update({status:'Pronto para lançamento',updated_at:new Date().toISOString()}).eq('id',item.checklist_id);
 }
 await db().from('project_launch_checklist_activity').insert({checklist_id:item.checklist_id,item_id:id,action:'item_status_changed',previous_values:{status:item.status},new_values:{status},actor_id:me().id});
 await load();
}
async function archiveLaunchItem(id){
 if(!isAdmin()||!confirm('Arquivar esta verificação? O histórico será preservado.'))return;
 const item=data.launchItems.find(x=>x.id===id);if(!item)return;
 const {error}=await db().from('project_launch_checklist_items').update({is_archived:true,updated_at:new Date().toISOString()}).eq('id',id);
 if(error){alert(error.message);return}
 await db().from('project_launch_checklist_activity').insert({checklist_id:item.checklist_id,item_id:id,action:'item_archived',previous_values:{is_archived:false},new_values:{is_archived:true},actor_id:me().id});
 await load();
}
async function addLaunchItem(e){
 e.preventDefault();if(!isAdmin())return;const form=e.currentTarget,checklist=form.dataset.launchAddItem;
 const payload={checklist_id:checklist,title:form.elements.title.value.trim(),category:form.elements.category.value.trim()||'Geral',responsible_name:form.elements.responsible.value.trim()||null,due_date:form.elements.due_date.value||null,is_critical:form.elements.critical.checked,priority:form.elements.critical.checked?'Crítico':'Normal',client_can_approve:form.elements.client_approval.checked,position:data.launchItems.filter(x=>x.checklist_id===checklist).length};
 const {error}=await db().from('project_launch_checklist_items').insert(payload);if(error){alert(error.message);return}
 await db().from('project_launch_checklist_activity').insert({checklist_id:checklist,action:'item_added',new_values:payload,actor_id:me().id});await load();
}
async function clientApproveLaunchItem(id){
 const {error}=await db().rpc('client_update_launch_item',{p_item_id:id,p_status:'Aprovado',p_notes:null});if(error){alert(error.message);return}await load();
}
async function submitLaunchApproval(id,approved){
 const version=$('vLaunchVersion_'+id)?.value.trim()||'',comment=$('vLaunchComment_'+id)?.value.trim()||'';
 const {error}=await db().rpc('submit_project_launch_approval',{p_checklist_id:id,p_approved:approved,p_comment:comment,p_version:version});
 if(error){alert(error.message);return}await load();
}
async function authorizeLaunch(id){
 if(!isAdmin())return;if(!confirm('Autorizar o lançamento deste projeto?'))return;
 const {error}=await db().rpc('authorize_project_launch',{p_checklist_id:id});if(error){alert(error.message);return}await load();
}



function ensureWorkspaceStyles(){
 if($('vibeWorkspaceStyles'))return;
 const st=document.createElement('style');st.id='vibeWorkspaceStyles';
 st.textContent='.vw-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.vw-card{border:1px solid var(--line);border-radius:13px;padding:13px;background:var(--white);min-width:0}.vw-card h4{margin:0 0 5px;color:var(--navy);font-size:13px;overflow-wrap:anywhere}.vw-card p,.vw-muted{font-size:11px;line-height:1.55;color:var(--muted);margin:5px 0;overflow-wrap:anywhere}.vw-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0}.vw-kpi{padding:12px;border:1px solid var(--line);border-radius:11px;background:var(--pale)}.vw-kpi b{display:block;font:800 19px Manrope;color:var(--navy)}.vw-kpi span{font-size:10px;color:var(--muted)}.vw-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:12px 0}.vw-form .full{grid-column:1/-1}.vw-form label{display:block;font-size:10px;font-weight:800;color:var(--muted);margin-bottom:4px}.vw-form input,.vw-form select,.vw-form textarea,.vw-toolbar input,.vw-toolbar select{width:100%;min-width:0;border:1px solid var(--line);border-radius:9px;padding:9px 10px;background:#fff;color:var(--ink);font:inherit;font-size:11px}.vw-form textarea{min-height:68px;resize:vertical}.vw-toolbar{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.vw-toolbar>*{flex:1;min-width:130px}.vw-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:9px}.vw-pill{display:inline-flex;padding:4px 8px;border-radius:99px;background:var(--pale);color:var(--navy);font-size:10px;font-weight:800}.vw-status-ok{background:#e8f7ef;color:#13734d}.vw-status-warn{background:#fff5e8;color:#92580c}.vw-status-bad{background:#fff0f0;color:#a52a2a}.vw-empty{border:1px dashed var(--line);border-radius:11px;padding:14px;text-align:center;color:var(--muted);font-size:11px}.vw-file{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-top:1px solid var(--line);font-size:11px}.vw-pin-stage{position:relative;display:inline-block;max-width:100%;line-height:0;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--pale)}.vw-pin-stage img,.vw-pin-stage video{display:block;max-width:100%;max-height:520px;object-fit:contain}.vw-pin{position:absolute;transform:translate(-50%,-50%);width:25px;height:25px;border:2px solid #fff;border-radius:50%;background:#087bf0;color:#fff;font-size:10px;font-weight:900;box-shadow:0 2px 9px #0004;cursor:pointer}.vw-pin-stage.pin-mode{cursor:crosshair;outline:2px dashed var(--blue);outline-offset:3px}.vw-thread{border:1px solid var(--line);border-radius:11px;padding:10px;margin:8px 0}.vw-thread textarea{width:100%;min-height:55px;border:1px solid var(--line);border-radius:8px;padding:8px;font:inherit;font-size:11px}.vw-thread small{font-size:10px;color:var(--muted)}.vw-thread p{font-size:11px;white-space:pre-wrap;overflow-wrap:anywhere}.vw-preview{max-width:100%;border-radius:10px;border:1px solid var(--line)}.vw-metric{display:inline-block;margin:3px;padding:5px 8px;border-radius:8px;background:var(--pale);font-size:10px}@media(max-width:700px){.vw-grid,.vw-form{grid-template-columns:1fr}.vw-form .full{grid-column:1}.vw-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.vw-toolbar>*{min-width:100%}.vw-pin-stage img,.vw-pin-stage video{max-height:360px}}';
 document.head.appendChild(st);
}
function licenseState(item){
 if(item.status==='suspenso')return {label:'Suspenso',kind:'bad'};
 if(item.status==='descontinuado')return {label:'Arquivado',kind:'warn'};
 if(item.expires_on&&item.expires_on<new Date().toISOString().slice(0,10))return {label:'Expirado',kind:'bad'};
 if(item.usage_limit!==null&&item.usage_limit!==undefined&&Number(item.usage_count)>=Number(item.usage_limit))return {label:'Limite atingido',kind:'bad'};
 if(item.expires_on&&(new Date(item.expires_on+'T12:00:00')-new Date())/86400000<=30)return {label:'Atenção',kind:'warn'};
 if(!item.license_type||!item.rights_holder||!item.acquired_on)return {label:'Por verificar',kind:'warn'};
 return {label:'Conforme',kind:'ok'};
}
function renderLicenseManagement(){
 if(!isAdmin()){$('vibeLicensesPanel')?.remove();return}
 ensureWorkspaceStyles();
 const activeAll=data.licenses.filter(x=>x.status!=='descontinuado'),states=activeAll.map(licenseState),active=activeAll.filter(x=>(!licenseCategoryFilter||x.category===licenseCategoryFilter)&&(!licenseStatusFilter||(licenseStatusFilter==='expirado'?licenseState(x).label==='Expirado':x.status===licenseStatusFilter)));
 const expiring=activeAll.filter(x=>x.expires_on&&x.expires_on>=new Date().toISOString().slice(0,10)&&(new Date(x.expires_on+'T12:00:00')-new Date())/86400000<=30).length;
 const bad=states.filter(x=>x.kind==='bad').length,cost=activeAll.reduce((n,x)=>n+Number(x.acquisition_cost||0),0),projects=B()?.getProjects?.()||[];
 const editing=data.licenses.find(x=>x.id===editingLicenseId)||{},selectedProjects=data.licenseProjects.filter(x=>x.license_id===editingLicenseId).map(x=>x.project_id);
 const projectOptions=projects.map(p=>'<option value="'+esc(p.id)+'" '+(selectedProjects.includes(p.id)?'selected':'')+'>'+esc(p.title)+'</option>').join('');
 const form='<form id="vLicenseForm" class="vw-form"><div class="full"><b>'+(editingLicenseId?'Editar recurso':'Registar recurso')+'</b></div>'+
 '<div><label>Nome do recurso</label><input id="vLicenseName" maxlength="180" required value="'+esc(editing.name||'')+'"></div>'+
 '<div><label>Categoria</label><select id="vLicenseCategory">'+['Fonte','Imagem','Vídeo','Plugin','Elemento gráfico','Template','Outro'].map(v=>'<option '+((editing.category||'Fonte')===v?'selected':'')+'>'+v+'</option>').join('')+'</select></div>'+
 '<div><label>Fornecedor</label><input id="vLicenseSupplier" maxlength="180" value="'+esc(editing.supplier||'')+'"></div><div><label>Titular dos direitos</label><input id="vLicenseHolder" maxlength="180" value="'+esc(editing.rights_holder||'')+'"></div>'+
 '<div><label>Tipo de licença</label><input id="vLicenseType" maxlength="180" required value="'+esc(editing.license_type||'')+'"></div><div><label>Estado</label><select id="vLicenseStatus"><option value="ativo">Ativo</option><option value="suspenso" '+(editing.status==='suspenso'?'selected':'')+'>Suspenso</option><option value="descontinuado" '+(editing.status==='descontinuado'?'selected':'')+'>Arquivado</option></select></div>'+
 '<div><label>Data de aquisição</label><input id="vLicenseAcquired" type="date" value="'+esc(editing.acquired_on||'')+'"></div><div><label>Início da licença</label><input id="vLicenseStarts" type="date" value="'+esc(editing.starts_on||'')+'"></div>'+
 '<div><label>Validade / expiração</label><input id="vLicenseExpires" type="date" value="'+esc(editing.expires_on||'')+'"></div><div><label>Próxima renovação</label><input id="vLicenseRenewal" type="date" value="'+esc(editing.renewal_on||'')+'"></div>'+
 '<div><label>Custo de aquisição (€)</label><input id="vLicenseCost" type="number" min="0" step="0.01" value="'+esc(editing.acquisition_cost??'')+'"></div><div><label>Custo de renovação (€)</label><input id="vLicenseRenewCost" type="number" min="0" step="0.01" value="'+esc(editing.renewal_cost??'')+'"></div>'+
 '<div><label>Limite de utilização</label><input id="vLicenseLimit" type="number" min="0" step="1" value="'+esc(editing.usage_limit??'')+'"></div><div><label>Utilizações atuais</label><input id="vLicenseUsage" type="number" min="0" step="1" value="'+esc(editing.usage_count??0)+'"></div>'+
 '<div><label>Unidade de utilização</label><input id="vLicenseUnit" maxlength="60" value="'+esc(editing.usage_unit||'utilizações')+'"></div><div><label>Alertas (dias antes)</label><input id="vLicenseAlerts" value="'+esc((editing.alert_days||[30,15,7,1]).join(', '))+'"></div>'+
 '<div class="full"><label>Projetos associados</label><select id="vLicenseProjects" multiple size="4">'+projectOptions+'</select></div><div class="full"><label>Notas internas</label><textarea id="vLicenseNotes">'+esc(editing.internal_notes||'')+'</textarea></div>'+
 '<div class="full"><label>Tipo de documento</label><select id="vLicenseDocType"><option>Fatura</option><option>Recibo</option><option>Comprovativo</option><option>Contrato de licença</option><option>Termos de utilização</option><option>Outro</option></select></div><div class="full"><label>Faturas, recibos ou contratos (até 50 MB por ficheiro)</label><input id="vLicenseFiles" type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.docx,.xlsx"></div>'+
 '<div class="full vw-actions"><button class="primary small" type="submit">'+(editingLicenseId?'Guardar alterações':'Adicionar recurso')+'</button><button class="action" id="vLicenseCancel" type="button">Limpar</button><span id="vLicenseStatus" class="vw-muted"></span></div></form>';
 const cards=active.map(x=>{const st=licenseState(x),links=data.licenseProjects.filter(y=>y.license_id===x.id).map(y=>projects.find(p=>p.id===y.project_id)?.title).filter(Boolean),files=data.licenseFiles.filter(y=>y.license_id===x.id);
 return '<article class="vw-card"><div class="vw-actions" style="justify-content:space-between"><span class="vw-pill vw-status-'+st.kind+'">'+st.label+'</span><span class="vw-muted">'+esc(x.category)+'</span></div><h4>'+esc(x.name)+'</h4><p>'+esc(x.supplier||'Fornecedor não indicado')+' · '+esc(x.license_type||'Licença por definir')+'</p><p>Titular: '+esc(x.rights_holder||'Por indicar')+' · Expira: '+date(x.expires_on)+' · Renovação: '+date(x.renewal_on)+'</p><p>Utilização: '+esc(x.usage_count)+' / '+(x.usage_limit===null?'Sem limite':esc(x.usage_limit)+' '+esc(x.usage_unit))+' · Custo: '+esc(x.acquisition_cost??'—')+' €</p><p>Projetos: '+esc(links.join(', ')||'Sem projeto associado')+'</p>'+
 (files.length?files.map(f=>'<div class="vw-file"><span>'+esc(f.file_name)+' · '+esc(f.document_type)+'</span><button class="action" type="button" data-license-file="'+esc(f.id)+'">Abrir</button></div>').join(''):'')+
 '<div class="vw-actions"><button class="action" type="button" data-license-edit="'+esc(x.id)+'">Editar</button><button class="action" type="button" data-license-archive="'+esc(x.id)+'">Arquivar</button></div></article>'}).join('')||'<div class="vw-empty">Ainda não existem recursos registados.</div>';
 const tableRows=active.map(x=>{const st=licenseState(x),links=data.licenseProjects.filter(y=>y.license_id===x.id).map(y=>projects.find(p=>p.id===y.project_id)?.title).filter(Boolean);return '<tr><td>'+esc(x.name)+'</td><td>'+esc(x.category)+'</td><td><span class="vw-pill vw-status-'+st.kind+'">'+st.label+'</span></td><td>'+date(x.expires_on)+'</td><td>'+esc(links.join(', ')||'—')+'</td><td><button class="action" type="button" data-license-edit="'+esc(x.id)+'">Editar</button> <button class="action" type="button" data-license-archive="'+esc(x.id)+'">Arquivar</button></td></tr>'}).join('');
 const alerts=data.licenseAlerts.filter(a=>!a.resolved_at).slice(0,12).map(a=>'<div class="vw-file"><span>'+esc(a.message)+' · '+date(a.due_on)+'</span><span class="vw-pill vw-status-warn">'+esc(a.alert_type)+'</span></div>').join('')||'<div class="vw-empty">Sem alertas pendentes.</div>';
 const body='<div class="vw-kpis"><div class="vw-kpi"><b>'+active.length+'</b><span>Recursos ativos</span></div><div class="vw-kpi"><b>'+expiring+'</b><span>Expiram em 30 dias</span></div><div class="vw-kpi"><b>'+bad+'</b><span>Não conformes</span></div><div class="vw-kpi"><b>'+cost.toFixed(2)+' €</b><span>Custos de aquisição</span></div></div>'+
 '<div class="vw-section"><h4>Verificação de conformidade antes de publicar</h4><div class="vw-toolbar"><select id="vLicenseComplianceProject"><option value="">Seleciona um projeto</option>'+projects.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.title)+'</option>').join('')+'</select></div><div id="vLicenseComplianceResult" class="vw-empty">Seleciona um projeto para verificar as licenças associadas.</div></div><div class="vw-section"><h4>Alertas de validade e renovação</h4>'+alerts+'</div>'+form+
 '<div class="vw-section"><h4>Catálogo de recursos</h4><div class="vw-toolbar"><input id="vLicenseSearch" type="search" value="'+esc(licenseSearch)+'" placeholder="Pesquisar recurso, fornecedor ou titular…"><select id="vLicenseCategoryFilter"><option value="">Todas as categorias</option>'+['Fonte','Imagem','Vídeo','Plugin','Elemento gráfico','Template','Outro'].map(x=>'<option value="'+x+'" '+(licenseCategoryFilter===x?'selected':'')+'>'+x+'</option>').join('')+'</select><select id="vLicenseStatusFilter"><option value="">Todos os estados</option><option value="ativo" '+(licenseStatusFilter==='ativo'?'selected':'')+'>Ativo</option><option value="suspenso" '+(licenseStatusFilter==='suspenso'?'selected':'')+'>Suspenso</option><option value="expirado" '+(licenseStatusFilter==='expirado'?'selected':'')+'>Expirado</option></select><button class="action" type="button" data-license-view="cards">Cartões</button><button class="action" type="button" data-license-view="table">Tabela</button></div><div id="vLicenseCards" class="'+(licenseViewMode==='cards'?'vw-grid':'table-wrap')+'">'+(licenseViewMode==='cards'?cards:'<table><thead><tr><th>Recurso</th><th>Categoria</th><th>Estado</th><th>Validade</th><th>Aquisição / renovação</th><th>Projetos</th><th>Ações</th></tr></thead><tbody>'+tableRows+'</tbody></table>')+'</div></div>';
 panel('view-overview','vibeLicensesPanel','Gestão de licenças e recursos','CATÁLOGO INTERNO · DIREITOS DE UTILIZAÇÃO E CONFORMIDADE',body,true);
 $('vLicenseSearch')?.addEventListener('input',()=>{licenseSearch=$('vLicenseSearch').value;const term=licenseSearch.toLowerCase();$('vLicenseCards')?.querySelectorAll('.vw-card,tbody tr').forEach(card=>card.hidden=!card.textContent.toLowerCase().includes(term))});
}
async function saveLicense(e){
 e.preventDefault();if(!isAdmin())return;const val=id=>$(id)?.value||'';
 const alertDays=val('vLicenseAlerts').split(',').map(x=>Number(x.trim())).filter(x=>Number.isInteger(x)&&x>=0&&x<=365),limit=val('vLicenseLimit')===''?null:Number(val('vLicenseLimit'));
 const payload={name:val('vLicenseName').trim(),category:val('vLicenseCategory'),supplier:val('vLicenseSupplier').trim(),rights_holder:val('vLicenseHolder').trim(),license_type:val('vLicenseType').trim(),status:val('vLicenseStatus'),acquired_on:val('vLicenseAcquired')||null,starts_on:val('vLicenseStarts')||null,expires_on:val('vLicenseExpires')||null,renewal_on:val('vLicenseRenewal')||null,acquisition_cost:val('vLicenseCost')===''?null:Number(val('vLicenseCost')),renewal_cost:val('vLicenseRenewCost')===''?null:Number(val('vLicenseRenewCost')),usage_limit:limit,usage_count:Number(val('vLicenseUsage')||0),usage_unit:val('vLicenseUnit').trim()||'utilizações',alert_days:alertDays.length?alertDays:[30,15,7,1],internal_notes:val('vLicenseNotes').trim(),updated_at:new Date().toISOString()};
 if(!payload.name||!payload.license_type){say('vLicenseStatus','Indica o nome do recurso e o tipo de licença.');return}
 if((payload.acquisition_cost!==null&&payload.acquisition_cost<0)||(payload.renewal_cost!==null&&payload.renewal_cost<0)||payload.usage_count<0||(limit!==null&&limit<0)){say('vLicenseStatus','Os custos e limites não podem ser negativos.');return}
 let id=editingLicenseId;
 if(id){const {error}=await db().from('vibe_asset_licenses').update(payload).eq('id',id);if(error){say('vLicenseStatus',error.message);return}}
 else{const {data:created,error}=await db().from('vibe_asset_licenses').insert({...payload,created_by:me().id}).select('id').single();if(error){say('vLicenseStatus',error.message);return}id=created.id}
 const projectIds=Array.from($('vLicenseProjects')?.selectedOptions||[]).map(o=>o.value);
 let {error}=await db().from('vibe_asset_license_projects').delete().eq('license_id',id);if(error){say('vLicenseStatus','Recurso guardado, mas não foi possível atualizar os projetos: '+error.message);return}
 if(projectIds.length){const res=await db().from('vibe_asset_license_projects').insert(projectIds.map(project_id=>({license_id:id,project_id})));error=res.error;if(error){say('vLicenseStatus','Recurso guardado, mas falhou a associação a projetos: '+error.message);return}}
 for(const file of Array.from($('vLicenseFiles')?.files||[])){
  if(file.size>50*1024*1024){say('vLicenseStatus','O ficheiro '+file.name+' excede 50 MB.');continue}
  const safe=file.name.normalize('NFKD').replace(/[^\w.-]+/g,'_'),path=me().id+'/license-management/'+id+'/'+crypto.randomUUID()+'-'+safe;
  const up=await db().storage.from('vibe-client-files').upload(path,file,{upsert:false,contentType:file.type||'application/octet-stream'});
  if(up.error){say('vLicenseStatus','Recurso guardado. Falhou o anexo '+file.name+': '+up.error.message);continue}
  const meta=await db().from('vibe_asset_license_files').insert({license_id:id,storage_path:path,file_name:file.name,mime_type:file.type||'application/octet-stream',file_size:file.size,document_type:$('vLicenseDocType')?.value||'Comprovativo',uploaded_by:me().id});
  if(meta.error)say('vLicenseStatus','O ficheiro foi enviado, mas não ficou registado: '+meta.error.message);
 }
 editingLicenseId=null;await load();say('vLicenseStatus','Recurso guardado com sucesso.');
}
function renderLicenseCompliance(){
 if(!isAdmin())return;const projectId=$('vLicenseComplianceProject')?.value,box=$('vLicenseComplianceResult');if(!box)return;
 if(!projectId){box.className='vw-empty';box.textContent='Seleciona um projeto para verificar as licenças associadas.';return}
 const items=data.licenseProjects.filter(x=>x.project_id===projectId).map(x=>data.licenses.find(l=>l.id===x.license_id)).filter(Boolean);
 if(!items.length){box.className='vw-empty';box.textContent='Por verificar — não existem recursos/licenças associados a este projeto.';return}
 const states=items.map(x=>({item:x,state:licenseState(x)})),bad=states.filter(x=>x.state.kind==='bad'),warn=states.filter(x=>x.state.kind==='warn'),exception=data.licenseExceptions.find(x=>x.project_id===projectId&&!x.revoked_at),status=bad.length?'Não conforme':warn.length?'Atenção':'Conforme';
 box.className='vw-card';box.innerHTML='<span class="vw-pill '+(bad.length?'vw-status-bad':warn.length?'vw-status-warn':'vw-status-ok')+'">'+status+'</span><p>'+items.length+' recurso(s) associado(s). '+(bad.length?'A publicação não pode ser marcada como conforme enquanto existirem recursos não conformes.':warn.length?'Revê os recursos com informação incompleta ou renovação próxima.':'Todos os recursos associados cumprem os dados registados.')+'</p>'+states.map(x=>'<div class="vw-file"><span>'+esc(x.item.name)+'</span><span class="vw-pill vw-status-'+x.state.kind+'">'+x.state.label+'</span></div>').join('')+(exception?'<div class="vw-section"><span class="vw-pill vw-status-warn">Exceção registada — não conforme</span><p>'+esc(exception.reason)+'</p><button class="action" type="button" data-license-exception-revoke="'+esc(exception.id)+'">Revogar exceção</button></div>':bad.length?'<form id="vLicenseExceptionForm" class="vw-form"><div class="full"><label>Justificação da exceção (fica registada na auditoria)</label><textarea id="vLicenseExceptionReason" minlength="10" required maxlength="1500" placeholder="Explica por que motivo se autoriza uma exceção temporária…"></textarea></div><div class="full"><button class="action" type="submit">Registar exceção justificada</button></div></form>':'');
}
async function registerLicenseException(e){e.preventDefault();if(!isAdmin())return;const projectId=$('vLicenseComplianceProject')?.value,reason=$('vLicenseExceptionReason')?.value.trim();if(!projectId||!reason||reason.length<10){alert('Seleciona um projeto e escreve uma justificação com pelo menos 10 caracteres.');return}if(data.licenseExceptions.some(x=>x.project_id===projectId&&!x.revoked_at)){alert('Este projeto já tem uma exceção ativa.');return}const {error}=await db().from('vibe_asset_license_exceptions').insert({project_id:projectId,reason,created_by:me().id});if(error){alert(error.message);return}await load();renderLicenseCompliance()}
async function revokeLicenseException(id){if(!isAdmin())return;const {error}=await db().from('vibe_asset_license_exceptions').update({revoked_at:new Date().toISOString(),revoked_by:me().id}).eq('id',id);if(error)alert(error.message);else await load()}



let feedbackPinModeSession='';
function feedbackProjectsFor(client){return (B()?.getProjects?.()||[]).filter(p=>!client||String(p.client_id)===String(client))}
async function feedbackSignedUrl(version){
 if(!version)return '';
 if(version.storage_path){const {data:obj,error}=await db().storage.from('vibe-client-files').createSignedUrl(version.storage_path,900);if(error){console.warn(error.message);return ''}return obj?.signedUrl||''}
 return version.source_url||'';
}
function feedbackMentionOptions(session){
 if(isAdmin())return [{id:session.client_id,label:'Cliente'}];
 const profiles=B()?.getProfiles?.()||[],admins=[{id:'bafc9688-be59-40ef-984f-59bedc9757aa',label:'Administração'}];
 profiles.filter(p=>String(p.email||'').toLowerCase()==='vibedigital.suport@gmail.com').forEach(p=>admins.push({id:p.id,label:'Administração'}));
 return admins;
}
async function renderVisualFeedback(){
 ensureWorkspaceStyles();
 const admin=isAdmin(),projects=feedbackProjectsFor(admin?'':clientId()),clients=customerRows();
 const visible=data.feedbackSessions.filter(s=>admin||String(s.client_id)===String(clientId()));
 const clientOptions=clients.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.full_name||c.email||'Cliente')+'</option>').join('');
 const projectOptions=projects.map(p=>'<option value="'+esc(p.id)+'" data-client="'+esc(p.client_id)+'">'+esc(p.title)+'</option>').join('');
 const createForm='<form id="vFeedbackCreate" class="vw-form"><div class="full"><b>Nova sessão de feedback</b></div>'+
 (admin?'<div><label>Cliente</label><select id="vFeedbackClient" required><option value="">Seleciona um cliente</option>'+clientOptions+'</select></div>':'')+
 '<div><label>Projeto</label><select id="vFeedbackProject" required><option value="">Seleciona um projeto</option>'+projectOptions+'</select></div>'+
 '<div><label>Nome da revisão</label><input id="vFeedbackTitle" maxlength="180" required placeholder="Ex.: Publicação de lançamento — revisão"></div>'+
 '<div><label>Tipo de conteúdo</label><select id="vFeedbackType"><option>Imagem</option><option>Peça gráfica</option><option>Vídeo</option><option>Página web</option><option>Outro</option></select></div>'+
 '<div class="full"><label>URL de referência (opcional)</label><input id="vFeedbackUrl" type="url" maxlength="1000" placeholder="https://..."></div>'+
 '<div class="full"><label>Ficheiro inicial (para páginas web, anexa uma captura de ecrã para colocar pins)</label><input id="vFeedbackFile" type="file" accept="image/*,video/mp4,video/webm,video/quicktime,.pdf"></div>'+
 '<div class="full"><label>Descrição</label><textarea id="vFeedbackDescription" maxlength="3000"></textarea></div><div class="full vw-actions"><button class="primary small" type="submit">Criar sessão</button><span id="vFeedbackCreateStatus" class="vw-muted"></span></div></form>';
 const sessionCards=await Promise.all(visible.map(async session=>{
  const versions=data.feedbackVersions.filter(v=>v.session_id===session.id).sort((a,b)=>b.version_number-a.version_number);
  const selected=(selectedFeedbackSession===session.id&&versions.some(v=>v.id===selectedFeedbackVersion))?versions.find(v=>v.id===selectedFeedbackVersion):versions[0];
  const pins=data.feedbackPins.filter(p=>p.session_id===session.id&&(!selected||p.version_id===selected.id)).sort((a,b)=>a.pin_number-b.pin_number);
  const comments=data.feedbackComments.filter(c=>pins.some(p=>p.id===c.pin_id));
  const mediaUrl=await feedbackSignedUrl(selected);
  let media='<div class="vw-empty">Ainda não foi carregada uma versão deste conteúdo.</div>';
  if(selected&&(selected.mime_type||'').startsWith('image/'))media='<div class="vw-pin-stage '+(feedbackPinModeSession===session.id?'pin-mode':'')+'" data-feedback-stage="'+esc(session.id)+'"><img data-feedback-media src="'+esc(mediaUrl)+'" alt="'+esc(selected.file_name||session.title)+'">'+pins.map(p=>'<button type="button" class="vw-pin" style="left:'+(Number(p.x)*100)+'%;top:'+(Number(p.y)*100)+'%" title="Pin '+p.pin_number+'" data-feedback-pin-open="'+esc(p.id)+'">'+p.pin_number+'</button>').join('')+'</div>';
  else if(selected&&(selected.mime_type||'').startsWith('video/'))media='<div class="vw-pin-stage" data-feedback-stage="'+esc(session.id)+'"><video data-feedback-media src="'+esc(mediaUrl)+'" controls></video>'+pins.map(p=>'<button type="button" class="vw-pin" style="left:'+(Number(p.x)*100)+'%;top:'+(Number(p.y)*100)+'%" data-feedback-pin-open="'+esc(p.id)+'">'+p.pin_number+'</button>').join('')+'</div>';
  else if(selected&&mediaUrl)media='<a class="action" href="'+esc(mediaUrl)+'" target="_blank" rel="noopener">Abrir versão '+selected.version_number+'</a>';
  const versionSelect='<select data-feedback-version="'+esc(session.id)+'">'+versions.map(v=>'<option value="'+esc(v.id)+'" '+(selected?.id===v.id?'selected':'')+'>Versão '+v.version_number+' — '+esc(v.file_name||'Ligação externa')+' · '+date(v.created_at)+'</option>').join('')+'</select>';
  const pinThreads=pins.map(pin=>{
   const thread=comments.filter(c=>c.pin_id===pin.id);
   const pinStatus='<span class="vw-pill '+(pin.status==='resolvido'?'vw-status-ok':pin.status==='em_analise'?'vw-status-warn':'')+'">'+esc(pin.status.replace('_',' '))+'</span>';const pinTime=pin.timestamp_seconds!==null&&pin.timestamp_seconds!==undefined?' · '+Math.floor(pin.timestamp_seconds/60)+':'+String(Math.floor(pin.timestamp_seconds%60)).padStart(2,'0'):'';
   return '<div class="vw-thread" id="feedback-pin-'+esc(pin.id)+'"><div><b>Pin '+pin.pin_number+'</b> '+pinStatus+' <small> · '+date(pin.created_at)+pinTime+'</small></div><p>'+esc(pin.comment)+'</p>'+
    threadRows.map(c=>'<div class="vw-file"><span><b>'+(c.user_id===session.client_id?'Cliente':'Administração')+'</b></span><small>'+date(c.created_at)+'</small></div><p>'+esc(c.body)+'</p>').join('')+
    '<form data-feedback-comment-form="'+esc(pin.id)+'"><textarea name="body" required maxlength="2000" placeholder="Escreve uma resposta…"></textarea><div class="vw-actions">'+feedbackMentionOptions(session).map(m=>'<label class="vw-muted"><input type="checkbox" name="mention" value="'+esc(m.id)+'"> Mencionar '+esc(m.label)+'</label>').join('')+'<button class="action" type="submit">Responder</button>'+
    (admin?'<select data-feedback-status="'+esc(pin.id)+'"><option value="aberto" '+(pin.status==='aberto'?'selected':'')+'>Aberto</option><option value="em_analise" '+(pin.status==='em_analise'?'selected':'')+'>Em análise</option><option value="resolvido" '+(pin.status==='resolvido'?'selected':'')+'>Resolvido</option><option value="reaberto" '+(pin.status==='reaberto'?'selected':'')+'>Reaberto</option></select><button type="button" class="action" data-feedback-task="'+esc(pin.id)+'">Criar tarefa</button>':pin.status==='resolvido'?'<button type="button" class="action" data-feedback-reopen="'+esc(pin.id)+'">Reabrir</button>':pin.status==='em_analise'?'<button type="button" class="action" data-feedback-resolve="'+esc(pin.id)+'">Confirmar resolução</button>':'')+'</div></form></div>';
  }).join('');
  const addVersion='<form data-feedback-version-form="'+esc(session.id)+'" class="vw-form"><div class="full"><b>Adicionar versão</b></div><div><label>Ficheiro</label><input type="file" name="file" accept="image/*,video/mp4,video/webm,video/quicktime,.pdf"></div><div><label>URL alternativa</label><input name="url" type="url" placeholder="https://..."></div><div class="full"><label>Notas</label><input name="notes" maxlength="500" placeholder="O que mudou nesta versão?"></div><div class="full"><button class="action" type="submit">Adicionar versão</button></div></form>';
  return '<article class="vw-card"><div class="vw-actions"><span class="vw-pill">'+esc(session.source_type)+'</span><span class="vw-pill">'+esc(session.status)+'</span></div><h4>'+esc(session.title)+'</h4><p>'+esc(session.description||'')+' · '+esc((B()?.getProjects?.()||[]).find(p=>p.id===session.project_id)?.title||'Projeto')+'</p>'+
   '<div class="vw-toolbar">'+versionSelect+'<button class="action" type="button" data-feedback-pin-mode="'+esc(session.id)+'" '+(!selected?'disabled':'')+'>Adicionar pin</button></div>'+media+
   '<p class="vw-muted">'+(feedbackPinModeSession===session.id?'Modo de colocação ativo: clica na zona da imagem ou vídeo para adicionar um comentário.':'Seleciona uma versão e usa “Adicionar pin” para anotar.')+'</p>'+
   addVersion+'<div class="vw-section"><h4>Pins e conversas ('+pins.length+')</h4>'+(pinThreads||'<div class="vw-empty">Ainda não existem anotações nesta versão.</div>')+'</div></article>';
 })).then(x=>x.join(''));
 panel('view-projects','vibeVisualFeedbackPanel','Área de feedback visual','ANOTAÇÕES DIRETAS, VERSÕES E CONVERSAS POR PROJETO',createForm+(!preview()&&data.feedbackNotifications.filter(n=>!n.read_at).length?'<div class="vw-card"><b>'+data.feedbackNotifications.filter(n=>!n.read_at).length+' menção(ões) por ler</b> <button class="action" type="button" data-feedback-notifications-read>Marcar como lidas</button></div>':'')+(visible.length?'<div class="vw-grid">'+sessionCards+'</div>':'<div class="vw-empty">Ainda não existem sessões de feedback neste projeto.</div>'),true);
}
async function createFeedbackSession(e){
 e.preventDefault();if(preview())return;
 const projectId=$('vFeedbackProject').value,project=feedbackProjectsFor(isAdmin()?null:clientId()).find(p=>String(p.id)===String(projectId));
 if(!project){say('vFeedbackCreateStatus','Seleciona um projeto válido.');return}
 const client=isAdmin()?$('vFeedbackClient').value:clientId();
 if(!client||String(project.client_id)!==String(client)){say('vFeedbackCreateStatus','O projeto não pertence ao cliente selecionado.');return}
 const file=$('vFeedbackFile').files[0],url=$('vFeedbackUrl').value.trim();
 if(!file&&!url){say('vFeedbackCreateStatus','Adiciona um ficheiro ou uma ligação de referência.');return}
 if(file&&file.size>50*1024*1024){say('vFeedbackCreateStatus','O ficheiro excede 50 MB.');return}
 const payload={project_id:projectId,client_id:client,title:$('vFeedbackTitle').value.trim(),description:$('vFeedbackDescription').value.trim(),source_type:$('vFeedbackType').value,source_url:url,created_by:me().id};
 const {data:session,error}=await db().from('vibe_visual_feedback_sessions').insert(payload).select('*').single();
 if(error){say('vFeedbackCreateStatus',error.message);return}
 let path=null,mime='text/uri-list',name='Ligação externa',size=0;
 if(file){name=file.name;mime=file.type||'application/octet-stream';size=file.size;path=client+'/visual-feedback/'+session.id+'/'+crypto.randomUUID()+'-'+file.name.normalize('NFKD').replace(/[^\w.-]+/g,'_');const up=await db().storage.from('vibe-client-files').upload(path,file,{upsert:false,contentType:mime});if(up.error){say('vFeedbackCreateStatus','Sessão criada, mas o upload falhou: '+up.error.message);return}}
 const {error:verError}=await db().from('vibe_visual_feedback_versions').insert({session_id:session.id,version_number:1,storage_path:path,file_name:name,mime_type:mime,file_size:size,source_url:url,uploaded_by:me().id});
 if(verError){say('vFeedbackCreateStatus','Sessão criada, mas a versão não foi guardada: '+verError.message);return}
 selectedFeedbackSession=session.id;await activity(client,'Nova sessão de feedback visual: '+payload.title,'visual_feedback');await load();
}
async function addFeedbackVersion(e){
 e.preventDefault();const form=e.currentTarget,sessionId=form.dataset.feedbackVersionForm,session=data.feedbackSessions.find(x=>x.id===sessionId);if(!session||preview())return;
 const file=form.elements.file.files[0],url=form.elements.url.value.trim();if(!file&&!url){alert('Seleciona um ficheiro ou introduz uma ligação.');return}if(file&&file.size>50*1024*1024){alert('O ficheiro excede 50 MB.');return}
 const versions=data.feedbackVersions.filter(v=>v.session_id===sessionId),number=Math.max(0,...versions.map(v=>v.version_number))+1;let path=null,mime='text/uri-list',name='Ligação externa',size=0;
 if(file){name=file.name;mime=file.type||'application/octet-stream';size=file.size;path=session.client_id+'/visual-feedback/'+session.id+'/'+crypto.randomUUID()+'-'+file.name.normalize('NFKD').replace(/[^\w.-]+/g,'_');const up=await db().storage.from('vibe-client-files').upload(path,file,{upsert:false,contentType:mime});if(up.error){alert(up.error.message);return}}
 const {error}=await db().from('vibe_visual_feedback_versions').insert({session_id:sessionId,version_number:number,storage_path:path,file_name:name,mime_type:mime,file_size:size,source_url:url,notes:form.elements.notes.value.trim(),uploaded_by:me().id});if(error){alert(error.message);return}selectedFeedbackSession=sessionId;await load();
}
async function createFeedbackPin(sessionId,versionId,x,y,timestamp){
 const session=data.feedbackSessions.find(s=>s.id===sessionId),pins=data.feedbackPins.filter(p=>p.session_id===sessionId&&p.version_id===versionId);if(!session||preview())return;
 const comment=prompt('Descreve o que deve ser revisto nesta zona:');if(!comment?.trim())return;
 const number=Math.max(0,...pins.map(p=>p.pin_number))+1;
 const {data:pin,error}=await db().from('vibe_visual_feedback_pins').insert({session_id:sessionId,version_id:versionId,pin_number:number,x,y,timestamp_seconds:timestamp,comment:comment.trim(),created_by:me().id}).select('*').single();if(error){alert(error.message);return}
 const {error:commentError}=await db().from('vibe_visual_feedback_comments').insert({pin_id:pin.id,session_id:sessionId,user_id:me().id,body:comment.trim(),mentioned_user_ids:[]});if(commentError)console.warn(commentError.message);
 feedbackPinModeSession='';await load();
}
async function addFeedbackComment(e){
 e.preventDefault();if(preview())return;const form=e.currentTarget,pinId=form.dataset.feedbackCommentForm,pin=data.feedbackPins.find(p=>p.id===pinId);if(!pin)return;
 const body=form.elements.body.value.trim();if(!body)return;const mentioned=Array.from(form.querySelectorAll('input[name="mention"]:checked')).map(x=>x.value);
 const {error}=await db().from('vibe_visual_feedback_comments').insert({pin_id:pinId,session_id:pin.session_id,user_id:me().id,body,mentioned_user_ids:mentioned});if(error){alert(error.message);return}await load();
}
async function makeFeedbackTask(pinId){
 if(!isAdmin())return;const pin=data.feedbackPins.find(p=>p.id===pinId);if(!pin)return;const session=data.feedbackSessions.find(s=>s.id===pin.session_id);if(!session)return;
 if(data.tasks.some(t=>t.source_visual_pin_id===pinId)){alert('Já existe uma tarefa ligada a este pin.');return}
 const assignee=prompt('Responsável pela tarefa (opcional):','');if(assignee===null)return;const priority=prompt('Prioridade: Baixa, Normal, Alta ou Urgente','Normal');if(priority===null)return;const due=prompt('Prazo (AAAA-MM-DD, opcional):','');if(due===null)return;const dueDate=due.trim()||null;if(dueDate&&!/^\\d{4}-\\d{2}-\\d{2}$/.test(dueDate)){alert('Formato de prazo inválido.');return}const validPriority=['Baixa','Normal','Alta','Urgente'].includes(priority.trim())?priority.trim():'Normal';const {error}=await db().from('internal_tasks').insert({title:'Rever feedback: '+session.title+' · Pin '+pin.pin_number,description:pin.comment,client_id:session.client_id,project_id:session.project_id,assignee_name:assignee.trim(),priority:validPriority,due_date:dueDate, status:'Por fazer',created_by:me().id,source_visual_pin_id:pinId});
 if(error){alert('Não foi possível criar a tarefa: '+error.message);return}await activity(session.client_id,'Feedback visual convertido em tarefa: '+session.title+' · Pin '+pin.pin_number,'visual_feedback_task');await load();
}


let selectedResultClient='';
function resultMetrics(raw){
 return String(raw||'').split('\n').map(line=>line.trim()).filter(Boolean).map(line=>{const i=line.indexOf(':');return {label:(i<0?line:line.slice(0,i)).trim(),value:(i<0?'':line.slice(i+1)).trim()}})
}
async function renderResultsArchive(){
 ensureWorkspaceStyles();
 const admin=isAdmin(),clients=customerRows(),projects=B()?.getProjects?.()||[];
 const visible=data.resultArchives.filter(a=>admin||String(a.client_id)===String(clientId()));
 const years=[...new Set(visible.map(a=>a.delivered_on?String(a.delivered_on).slice(0,4):String(a.created_at||'').slice(0,4)).filter(Boolean))].sort().reverse();
 const channels=[...new Set(visible.map(a=>a.channel).filter(Boolean))].sort();
 const editingResult=data.resultArchives.find(a=>a.id===selectedResultId)||{};
 const clientOptions=clients.map(c=>'<option value="'+esc(c.id)+'" '+(selectedResultClient===c.id?'selected':'')+'>'+esc(c.full_name||c.email||'Cliente')+'</option>').join('');
 const formClientOptions=clients.map(c=>'<option value="'+esc(c.id)+'" '+(editingResult.client_id===c.id?'selected':'')+'>'+esc(c.full_name||c.email||'Cliente')+'</option>').join('');
 const projectOptions=projects.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.title)+'</option>').join('');
 const createForm=admin?'<form id="vResultCreate" class="vw-form"><div class="full"><b>'+(selectedResultId?'Editar resultado':'Novo registo de resultado')+'</b></div><div><label>Cliente</label><select id="vResultClient" required><option value="">Seleciona um cliente</option>'+formClientOptions+'</select></div><div><label>Projeto associado</label><select id="vResultProject"><option value="">Sem projeto</option>'+projects.map(p=>'<option value="'+esc(p.id)+'" '+(editingResult.project_id===p.id?'selected':'')+'>'+esc(p.title)+'</option>').join('')+'</select></div><div><label>Nome do trabalho</label><input id="vResultTitle" maxlength="180" required value="'+esc(editingResult.title||'')+'"></div><div><label>Tipo de serviço</label><select id="vResultService">'+['Website','Redes sociais','Campanha','Identidade visual','Design','Vídeo','Outro'].map(x=>'<option '+((editingResult.service_type||'Website')===x?'selected':'')+'>'+x+'</option>').join('')+'</select></div><div><label>Canal</label><input id="vResultChannel" maxlength="100" value="'+esc(editingResult.channel||'')+'" placeholder="Instagram, Website, Facebook…"></div><div><label>Data de início</label><input id="vResultStart" type="date" value="'+esc(editingResult.started_on||'')+'"></div><div><label>Data de conclusão</label><input id="vResultCompleted" type="date" value="'+esc(editingResult.completed_on||'')+'"></div><div><label>Data de entrega</label><input id="vResultDelivered" type="date" value="'+esc(editingResult.delivered_on||'')+'"></div><div class="full"><label>Resumo</label><textarea id="vResultSummary" maxlength="3000">'+esc(editingResult.summary||'')+'</textarea></div><div class="full"><label>Métricas (uma por linha: Indicador: valor)</label><textarea id="vResultMetrics" placeholder="Alcance: 12 500&#10;Interações: 860&#10;Cliques: 230">'+esc((editingResult.metrics||[]).map(m=>(m.label||'')+': '+(m.value||'')).join('\n'))+'</textarea></div><div class="full"><button class="primary small" type="submit">Guardar resultado</button><button class="action" id="vResultCancelEdit" type="button">Cancelar</button><span id="vResultCreateStatus" class="vw-muted"></span></div></form>':'';
 const toolbar='<div class="vw-toolbar"><input id="vResultSearch" type="search" value="'+esc(resultSearch)+'" placeholder="Pesquisar resultados…">'+
 (admin?'<select id="vResultClientFilter"><option value="">Todos os clientes</option>'+clientOptions+'</select>':'')+
 '<select id="vResultYear"><option value="">Todos os anos</option>'+years.map(y=>'<option '+(resultYear===y?'selected':'')+'>'+esc(y)+'</option>').join('')+'</select>'+
 '<select id="vResultChannel"><option value="">Todos os canais</option>'+channels.map(c=>'<option '+(resultChannel===c?'selected':'')+'>'+esc(c)+'</option>').join('')+'</select></div>';
 const filtered=visible.filter(a=>{
  const c=clients.find(x=>x.id===a.client_id),project=projects.find(x=>x.id===a.project_id),term=resultSearch.toLowerCase();
  const match=!term||(a.title+' '+a.description+' '+a.summary+' '+a.channel+' '+(c?.full_name||'')+' '+(project?.title||'')).toLowerCase().includes(term);
  const year=String(a.delivered_on||a.created_at||'').slice(0,4);
  return match&&(!resultYear||year===resultYear)&&(!resultChannel||a.channel===resultChannel)&&(!admin||!selectedResultClient||a.client_id===selectedResultClient);
 });
 const cards=(await Promise.all(filtered.map(async a=>{
  const versions=data.resultVersions.filter(v=>v.archive_id===a.id).sort((x,y)=>y.version_number-x.version_number),approved=versions.find(v=>v.is_approved),metrics=Array.isArray(a.metrics)?a.metrics:[];
  const project=projects.find(p=>p.id===a.project_id),client=clients.find(c=>c.id===a.client_id),coverUrl=approved&&(approved.mime_type||'').startsWith('image/')?await feedbackSignedUrl(approved):'';
  const metricHtml=metrics.map(m=>'<span class="vw-metric">'+esc(m.label||'Indicador')+': <b>'+esc(m.value||'—')+'</b></span>').join('');
  const versionRows=versions.map(v=>{const approver=(B()?.getProfiles?.()||[]).find(p=>p.id===v.approved_by);return '<div class="vw-file"><span><b>V'+v.version_number+'</b> · '+esc(v.file_name)+' · '+date(v.created_at)+' '+(v.is_approved?'<span class="vw-pill vw-status-ok">Aprovada · '+date(v.approved_at)+' · '+esc(approver?.full_name||'Administração')+'</span>':'')+'</span><div class="vw-actions">'+(admin?'<button class="action" type="button" data-result-approve="'+esc(v.id)+'">Aprovar</button><button class="action" type="button" data-result-download-toggle="'+esc(v.id)+'">'+(v.allow_download?'Desativar download':'Permitir download')+'</button>':'')+((admin||(a.status!=='arquivado'&&a.allow_download&&v.allow_download&&v.is_approved))?'<button class="action" type="button" data-result-open="'+esc(v.id)+'">Abrir / descarregar</button>':'<span class="vw-muted">Download indisponível</span>')+'</div></div>'}).join('');
  const upload=admin?'<form data-result-version-form="'+esc(a.id)+'" class="vw-form"><div class="full"><b>Adicionar pacote / versão</b></div><div><label>Ficheiro</label><input type="file" name="file" required></div><div><label>Descrição da versão</label><input name="label" maxlength="120" placeholder="Versão final, pacote editável…"></div><div class="full"><label>Notas</label><input name="notes" maxlength="500"></div><div class="full"><button class="action" type="submit">Enviar versão</button></div></form>':'';
  return '<article class="vw-card">'+(coverUrl?'<img class="vw-preview" src="'+esc(coverUrl)+'" alt="Capa de '+esc(a.title)+'">':'')+'<div class="vw-actions"><span class="vw-pill">'+esc(a.status)+'</span><span class="vw-pill">'+esc(a.service_type)+'</span></div><h4>'+esc(a.title)+'</h4><p>'+esc(client?.full_name||'Cliente')+' · '+esc(project?.title||'Sem projeto')+' · '+esc(a.channel||'Canal não indicado')+'</p><p>Entregue: '+date(a.delivered_on)+' · Aprovado: '+date(a.approved_on)+'</p><p>'+esc(a.summary||a.description||'Sem resumo.')+'</p>'+metricHtml+
  '<div class="vw-section"><h4>Versões e entregáveis</h4>'+(versionRows||'<div class="vw-empty">Ainda não existem ficheiros associados.</div>')+'</div>'+upload+
  (admin?'<div class="vw-actions"><button class="action" type="button" data-result-edit="'+esc(a.id)+'">Editar registo</button><button class="action" type="button" data-result-download-archive="'+esc(a.id)+'">'+(a.allow_download?'Bloquear downloads do cliente':'Permitir downloads do cliente')+'</button><button class="action" type="button" data-result-archive="'+esc(a.id)+'">'+(a.status==='arquivado'?'Restaurar':'Arquivar')+'</button></div>':'')+'</article>';
 }))).join('')||'<div class="vw-empty">Não existem resultados que correspondam à pesquisa.</div>';
 const rows=filtered.map(a=>{const c=clients.find(x=>x.id===a.client_id),p=projects.find(x=>x.id===a.project_id),v=data.resultVersions.find(x=>x.archive_id===a.id&&x.is_approved);return '<tr><td>'+esc(a.title)+'</td><td>'+esc(c?.full_name||'Cliente')+'</td><td>'+esc(p?.title||'—')+'</td><td>'+date(a.delivered_on)+'</td><td>'+esc(a.channel||'—')+'</td><td>'+esc(v?'V'+v.version_number:'Por aprovar')+'</td><td>'+(admin?'<button class="action" type="button" data-result-edit="'+esc(a.id)+'">Editar</button> <button class="action" type="button" data-result-download-archive="'+esc(a.id)+'">'+(a.allow_download?'Bloquear downloads':'Permitir downloads')+'</button> <button class="action" type="button" data-result-archive="'+esc(a.id)+'">'+(a.status==='arquivado'?'Restaurar':'Arquivar')+'</button> ':'')+(v&&(admin||(a.status!=='arquivado'&&a.allow_download&&v.allow_download&&v.is_approved))?'<button class="action" type="button" data-result-open="'+esc(v.id)+'">Abrir</button>':'—')+'</td></tr>'}).join('');
 const listHtml='<div class="table-wrap"><table><thead><tr><th>Trabalho</th><th>Cliente</th><th>Projeto</th><th>Entrega</th><th>Canal</th><th>Versão</th><th>Ações</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
 const body=createForm+toolbar+'<div class="vw-toolbar"><button class="action" type="button" data-result-view="cards">Cartões</button><button class="action" type="button" data-result-view="list">Lista</button></div><div id="vResultItems" class="'+(resultViewMode==='cards'?'vw-grid':'')+'">'+(resultViewMode==='cards'?cards:listHtml)+'</div>';
 panel('view-projects','vibeResultsArchivePanel','Arquivo de resultados','ENTREGÁVEIS FINAIS, VERSÕES APROVADAS E PORTFÓLIO',body,true);
 $('vResultSearch')?.addEventListener('input',e=>{resultSearch=e.target.value;const term=resultSearch.toLowerCase();$('vibeResultsArchivePanel')?.querySelectorAll('.vw-card,tbody tr').forEach(card=>card.hidden=!card.textContent.toLowerCase().includes(term))});
 $('vResultYear')?.addEventListener('change',e=>{resultYear=e.target.value;renderResultsArchive()});
 $('vResultChannel')?.addEventListener('change',e=>{resultChannel=e.target.value;renderResultsArchive()});
 $('vResultClientFilter')?.addEventListener('change',e=>{selectedResultClient=e.target.value;renderResultsArchive()});
}
async function createResultArchive(e){
 e.preventDefault();if(!isAdmin())return;
 const client=$('vResultClient').value,project=$('vResultProject').value||null;
 if(project&&!projectsFor(client).some(p=>String(p.id)===String(project))){say('vResultCreateStatus','O projeto não pertence ao cliente selecionado.');return}
 const payload={client_id:client,project_id:project,title:$('vResultTitle').value.trim(),service_type:$('vResultService').value,channel:$('vResultChannel').value.trim(),started_on:$('vResultStart').value||null,completed_on:$('vResultCompleted').value||null,delivered_on:$('vResultDelivered').value||null,summary:$('vResultSummary').value.trim(),metrics:resultMetrics($('vResultMetrics').value),updated_by:me().id};
 if(!payload.title){say('vResultCreateStatus','Indica o nome do trabalho.');return}
 if(selectedResultId){const {error}=await db().from('vibe_result_archives').update(payload).eq('id',selectedResultId);if(error){say('vResultCreateStatus',error.message);return}}else{const {error}=await db().from('vibe_result_archives').insert({...payload,status:'entregue',created_by:me().id});if(error){say('vResultCreateStatus',error.message);return}}
 selectedResultId='';await activity(client,'Resultado guardado no arquivo: '+payload.title,'result_archive');await load();
}
async function addResultVersion(e){
 e.preventDefault();if(!isAdmin())return;const form=e.currentTarget,archiveId=form.dataset.resultVersionForm,archive=data.resultArchives.find(x=>x.id===archiveId),file=form.elements.file.files[0];if(!archive||!file)return;
 if(file.size>50*1024*1024){alert('O ficheiro excede 50 MB.');return}
 const versions=data.resultVersions.filter(v=>v.archive_id===archiveId),number=Math.max(0,...versions.map(v=>v.version_number))+1,safe=file.name.normalize('NFKD').replace(/[^\w.-]+/g,'_'),path=archive.client_id+'/results/'+archive.id+'/'+crypto.randomUUID()+'-'+safe;
 const up=await db().storage.from('vibe-client-files').upload(path,file,{upsert:false,contentType:file.type||'application/octet-stream'});if(up.error){alert(up.error.message);return}
 const {error}=await db().from('vibe_result_versions').insert({archive_id:archiveId,version_number:number,version_label:form.elements.label.value.trim(),storage_path:path,file_name:file.name,mime_type:file.type||'application/octet-stream',file_size:file.size,notes:form.elements.notes.value.trim(),uploaded_by:me().id});
 if(error){alert('O ficheiro foi enviado, mas não ficou registado: '+error.message);return}
 await activity(archive.client_id,'Nova versão adicionada ao arquivo: '+archive.title+' · V'+number,'result_version');await load();
}
async function approveResultVersion(id){
 if(!isAdmin())return;const version=data.resultVersions.find(v=>v.id===id);if(!version)return;
 const archive=data.resultArchives.find(a=>a.id===version.archive_id);if(!archive)return;
 let {error}=await db().from('vibe_result_versions').update({is_approved:false}).eq('archive_id',archive.id);if(error){alert(error.message);return}
 const approved=await db().from('vibe_result_versions').update({is_approved:true,approved_by:me().id,approved_at:new Date().toISOString()}).eq('id',id);if(approved.error){alert(approved.error.message);return}
 const updated=await db().from('vibe_result_archives').update({status:'aprovado',approved_on:new Date().toISOString().slice(0,10),updated_by:me().id,updated_at:new Date().toISOString()}).eq('id',archive.id);if(updated.error){alert(updated.error.message);return}
 await activity(archive.client_id,'Versão aprovada: '+archive.title+' · V'+version.version_number,'result_approved');await load();
}
async function openResultVersion(id){
 const version=data.resultVersions.find(v=>v.id===id),archive=version&&data.resultArchives.find(a=>a.id===version.archive_id);if(!version||!archive)return;
 if(!isAdmin()&&(archive.status==='arquivado'||!archive.allow_download||!version.allow_download||!version.is_approved)){alert('Esta versão não está disponível para download.');return}
 const {data:obj,error}=await db().storage.from('vibe-client-files').createSignedUrl(version.storage_path,300,{download:version.file_name});if(error){alert(error.message);return}
 if(obj?.signedUrl)window.open(obj.signedUrl,'_blank','noopener');
}

const ideaCategories=['Publicações para redes sociais','Stories','Reels e vídeos','Campanhas digitais','Promoções e ofertas','Identidade visual','Website','Blog e artigos','Email marketing','Outras ideias'];
const ideaThemes=['Institucional','Educativo','Comercial','Sazonal','Informativo','Entretenimento'];
const ideaChannels=['Instagram','Facebook','TikTok','LinkedIn','Website','Blog','Email','Outros'];
function ideaVisible(){return data.ideas.filter(x=>isAdmin()||String(x.client_id)===String(clientId()))}
function applyIdeaFilters(){
 const term=ideaSearch.toLocaleLowerCase('pt-PT');
 document.querySelectorAll('#vIdeaCards [data-idea-card]').forEach(el=>{
  const ok=(!term||(el.dataset.search||'').includes(term))&&(!ideaCategory||el.dataset.category===ideaCategory)&&(!ideaTheme||el.dataset.theme===ideaTheme)&&(!ideaChannel||el.dataset.channel===ideaChannel)&&(!ideaStatus||el.dataset.status===ideaStatus);
  el.hidden=!ok;
 });
}
function renderIdeaBank(){
 const admin=isAdmin(),clients=customerRows(),clientOpts=clients.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.full_name||c.email||'Cliente')+'</option>').join('');
 const rows=ideaVisible().slice();
 if(ideaSort==='votes')rows.sort((a,b)=>data.ideaVotes.filter(v=>v.idea_id===b.id).length-data.ideaVotes.filter(v=>v.idea_id===a.id).length);
 else if(ideaSort==='priority'){const rank={Urgente:4,Alta:3,Normal:2,Baixa:1};rows.sort((a,b)=>(rank[b.priority]||0)-(rank[a.priority]||0))}
 const catOpts=ideaCategories.map(x=>'<option>'+esc(x)+'</option>').join('');
 const form='<form id="vIdeaForm" class="vibe-extra-form">'+(admin?'<div class="field"><label for="vIdeaClient">Cliente</label><select id="vIdeaClient" required><option value="">Seleciona um cliente</option>'+clientOpts+'</select></div>':'')+
 '<div class="field"><label for="vIdeaTitle">Título</label><input id="vIdeaTitle" required maxlength="180" placeholder="Ex.: Série de dicas semanais"></div>'+
 '<div class="field"><label for="vIdeaCategory">Categoria</label><select id="vIdeaCategory" required>'+catOpts+'</select></div>'+
 '<div class="field"><label for="vIdeaTheme">Tema</label><select id="vIdeaTheme"><option value="">Sem tema</option>'+ideaThemes.map(x=>'<option>'+x+'</option>').join('')+'</select></div>'+
 '<div class="field"><label for="vIdeaChannel">Canal</label><select id="vIdeaChannel"><option value="">Sem canal definido</option>'+ideaChannels.map(x=>'<option>'+x+'</option>').join('')+'</select></div>'+
 '<div class="field"><label for="vIdeaSuggestedPriority">Prioridade sugerida</label><select id="vIdeaSuggestedPriority"><option>Normal</option><option>Baixa</option><option>Alta</option><option>Urgente</option></select></div><div class="field"><label for="vIdeaTags">Tags (separadas por vírgulas)</label><input id="vIdeaTags" maxlength="500" placeholder="ex.: verão, bastidores, dicas"></div>'+
 '<div class="field full"><label for="vIdeaDescription">Notas ou descrição</label><textarea id="vIdeaDescription" maxlength="3000" placeholder="Descreve a ideia, o formato ou o objetivo…"></textarea></div>'+
 '<div class="field"><label for="vIdeaUrl">Referência visual / ligação</label><input id="vIdeaUrl" type="url" maxlength="2000" placeholder="https://…"></div>'+
 '<div class="field"><label for="vIdeaFile">Imagem ou documento (opcional)</label><input id="vIdeaFile" type="file" accept="image/png,image/jpeg,image/webp,application/pdf"></div>'+
 '<button class="primary small" type="submit">Guardar ideia</button><span id="vIdeaStatus" class="vibe-extra-status" role="status"></span></form>';
 const cards=rows.map(x=>{
  const owner=clients.find(c=>String(c.id)===String(x.client_id));
  const votes=data.ideaVotes.filter(v=>v.idea_id===x.id),mine=votes.some(v=>v.user_id===me().id),voterNames=votes.map(v=>{const p=clients.find(c=>c.id===v.user_id);return p?.full_name||p?.email||(v.user_id===me().id?'Tu':'Administração')});
  const comments=data.ideaComments.filter(c=>c.idea_id===x.id);
  const refs=data.ideaRefs.filter(r=>r.idea_id===x.id);
  const selected=selectedIdea===x.id;
  const isOwner=String(x.created_by)===String(me().id);
  const refHtml=refs.map(r=>'<div class="vibe-extra-actions">'+(r.url?'<a class="action" href="'+esc(r.url)+'" target="_blank" rel="noopener noreferrer">Abrir referência</a>':'')+(r.file_path?'<button class="action" type="button" data-idea-ref-open="'+esc(r.id)+'">Ver ficheiro</button>':'')+'<small>'+esc(r.description||r.reference_type)+'</small>'+(admin||isOwner?'<button class="action" type="button" data-idea-ref-delete="'+esc(r.id)+'">Remover</button>':'')+'</div>').join('');
  const audit=data.ideaActivity.filter(a=>a.idea_id===x.id).slice(0,12).map(a=>'<div class="vibe-extra-row"><div class="vibe-extra-main"><small>'+date(a.created_at)+' · '+esc(a.action.replaceAll('_',' '))+'</small></div></div>').join('');
  const commentHtml=comments.map(c=>{const p=clients.find(z=>z.id===c.user_id);return '<div class="vibe-extra-row"><div class="vibe-extra-main"><b>'+esc(p?.full_name||(c.user_id===me().id?'Tu':'Administração'))+'</b><small>'+date(c.created_at)+'</small><p>'+esc(c.content)+'</p></div></div>'}).join('');
  const adminControls=admin?'<div class="vibe-extra-actions"><label class="vibe-extra-note">Estado <select data-idea-state="'+esc(x.id)+'"><option '+(x.status==='Nova'?'selected':'')+'>Nova</option><option '+(x.status==='Em análise'?'selected':'')+'>Em análise</option><option '+(x.status==='Aprovada'?'selected':'')+'>Aprovada</option><option '+(x.status==='Em preparação'?'selected':'')+'>Em preparação</option><option '+(x.status==='Rejeitada'?'selected':'')+'>Rejeitada</option><option '+(x.status==='Arquivada'?'selected':'')+'>Arquivada</option><option '+(x.status==='Convertida'?'selected':'')+'>Convertida</option></select></label><label class="vibe-extra-note">Prioridade <select data-idea-priority="'+esc(x.id)+'"><option '+(x.priority==='Baixa'?'selected':'')+'>Baixa</option><option '+(x.priority==='Normal'?'selected':'')+'>Normal</option><option '+(x.priority==='Alta'?'selected':'')+'>Alta</option><option '+(x.priority==='Urgente'?'selected':'')+'>Urgente</option></select></label></div>':'';
  const edit=isOwner&&x.status==='Nova'&&!x.converted_at?'<button type="button" class="action" data-idea-edit="'+esc(x.id)+'">Editar</button>':'';
  const conversion=admin&&['Aprovada','Em preparação'].includes(x.status)&&!x.converted_at?'<button type="button" class="action" data-idea-convert="'+esc(x.id)+'">Converter em tarefa/projeto</button>':'';
  const detail=selected?'<div class="vibe-extra-body"><p>'+esc(x.description||'Sem notas adicionais.')+'</p><p><b>Tags:</b> '+esc((x.tags||[]).join(', ')||'—')+' · <b>Tema:</b> '+esc(x.theme||'—')+' · <b>Canal:</b> '+esc(x.channel||'—')+'</p><h5>Referências</h5>'+(refHtml||'<small class="vibe-extra-note">Sem referências anexadas.</small>')+'<h5>Comentários</h5>'+(commentHtml||'<small class="vibe-extra-note">Ainda sem comentários.</small>')+'<h5>Histórico</h5>'+(audit||'<small class="vibe-extra-note">Sem atividade registada.</small>')+'<form class="vibe-extra-form" data-idea-comment-form="'+esc(x.id)+'"><div class="field full"><label>Adicionar comentário</label><textarea name="content" required maxlength="3000" placeholder="Escreve um comentário ou sugestão…"></textarea></div><button class="action" type="submit">Comentar</button></form>'+adminControls+'<div class="vibe-extra-actions">'+edit+conversion+(admin?'<button type="button" class="action" data-idea-archive="'+esc(x.id)+'">Arquivar</button>':'')+'</div>'+(x.converted_to_id?'<p><b>Convertida:</b> '+esc(x.converted_to_type==='task'?'Tarefa interna':'Projeto')+' · '+esc(x.converted_to_id)+' <button type="button" class="action" data-idea-open-converted="'+esc(x.converted_to_type)+'">Abrir área associada</button>'+'</p>':'')+'</div>':'';
  const search=[x.title,x.description,x.category,x.theme,x.channel,(x.tags||[]).join(' '),owner?.full_name||owner?.email].join(' ').toLocaleLowerCase('pt-PT');
  return '<article class="vibe-extra-article" data-idea-card data-search="'+esc(search)+'" data-category="'+esc(x.category)+'" data-theme="'+esc(x.theme||'')+'" data-channel="'+esc(x.channel||'')+'"><div class="vibe-extra-head"><h4>'+esc(x.title)+'</h4><span class="tag blue">'+esc(x.status)+'</span></div><p>'+esc(x.category)+' · '+esc(x.priority)+' · '+date(x.created_at)+(admin?' · '+esc(owner?.full_name||owner?.email||'Cliente'):'')+'</p>'+(x.description?'<p>'+esc(x.description.slice(0,240))+'</p>':'')+'<div class="vibe-extra-actions"><span class="tag">'+votes.length+' voto(s)</span><button type="button" class="action" data-idea-vote="'+esc(x.id)+'">'+(mine?'Retirar voto':'Votar')+'</button><button type="button" class="action" data-idea-open="'+esc(x.id)+'">'+(selected?'Fechar detalhes':'Detalhes e comentários')+'</button></div>'+detail+'</article>';
 }).join('');
 const body=featureError('idea_bank','idea_bank_references','idea_bank_votes','idea_bank_comments')+form+
 '<div class="vibe-extra-toolbar"><input id="vIdeaSearch" placeholder="Pesquisar título, notas, tags ou autor…" value="'+esc(ideaSearch)+'"><select id="vIdeaCategory"><option value="">Todas as categorias</option>'+ideaCategories.map(x=>'<option '+(ideaCategory===x?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select><select id="vIdeaTheme"><option value="">Todos os temas</option>'+ideaThemes.map(x=>'<option '+(ideaTheme===x?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select><select id="vIdeaChannel"><option value="">Todos os canais</option>'+ideaChannels.map(x=>'<option '+(ideaChannel===x?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select><select id="vIdeaSort"><option value="recent" '+(ideaSort==='recent'?'selected':'')+'>Mais recentes</option><option value="votes" '+(ideaSort==='votes'?'selected':'')+'>Mais votadas</option><option value="priority" '+(ideaSort==='priority'?'selected':'')+'>Maior prioridade</option></select></div>'+
 '<div class="vibe-extra-grid" id="vIdeaCards">'+(cards||'<div class="vibe-extra-empty">Ainda não existem ideias. Adiciona a primeira ideia para começar.</div>')+'</div>';
 panel('view-projects','vibeIdeaBankPanel','Banco de Ideias','IDEIAS, REFERÊNCIAS E OPORTUNIDADES PARA DESENVOLVER',body,true);
 applyIdeaFilters();
}
async function createIdea(e){
 e.preventDefault();const admin=isAdmin(),client=admin?$('vIdeaClient')?.value:clientId();
 if(!client){say('vIdeaStatus','Seleciona o cliente associado.');return}
 const title=$('vIdeaTitle').value.trim(),url=$('vIdeaUrl').value.trim(),file=$('vIdeaFile')?.files?.[0];
 if(!title){say('vIdeaStatus','Indica um título.');return}
 if(url&&!/^https?:\/\//i.test(url)){say('vIdeaStatus','A ligação deve começar por https:// ou http://.');return}
 if(file&&(file.size>10*1024*1024||!['image/png','image/jpeg','image/webp','application/pdf'].includes(file.type))){say('vIdeaStatus','Usa PNG, JPG, WebP ou PDF até 10 MB.');return}
 const payload={client_id:client,title,description:$('vIdeaDescription').value.trim(),category:$('vIdeaCategory').value,theme:$('vIdeaTheme').value||null,channel:$('vIdeaChannel').value||null,tags:$('vIdeaTags').value.split(',').map(x=>x.trim()).filter(Boolean).slice(0,20),priority:'Normal',suggested_priority:$('vIdeaSuggestedPriority')?.value||'Normal',created_by:me().id};
 const {data:created,error}=await db().from('idea_bank').insert(payload).select().single();
 if(error){say('vIdeaStatus','Não foi possível guardar a ideia: '+error.message);return}
 let filePath=null;
 if(url||file){
  if(file){const safe=file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g,'-').slice(-80)||'referencia';filePath=client+'/idea-bank/'+created.id+'/'+Date.now()+'-'+safe;const up=await db().storage.from('vibe-client-files').upload(filePath,file,{upsert:false,contentType:file.type});if(up.error){say('vIdeaStatus','A ideia foi guardada, mas o ficheiro falhou: '+up.error.message);await load();return}}
  const {error:refError}=await db().from('idea_bank_references').insert({idea_id:created.id,reference_type:file?(file.type.startsWith('image/')?'image':'document'):'link',file_path:filePath,url:url||null,description:file?.name||'Ligação de referência',created_by:me().id});
  if(refError)say('vIdeaStatus','Ideia guardada; referência não foi associada: '+refError.message);
 }
 await activity(client,'Nova ideia no Banco de Ideias: '+title,'idea_created');
 e.currentTarget.reset();selectedIdea=created.id;await load();
}
async function updateIdea(id,patch){
 const idea=data.ideas.find(x=>x.id===id);if(!idea||!isAdmin())return;
 const {error}=await db().from('idea_bank').update({...patch,updated_at:new Date().toISOString()}).eq('id',id);
 if(error){alert(error.message);return}
 await load();
}
async function editIdea(id){
 const idea=data.ideas.find(x=>x.id===id);if(!idea||String(idea.created_by)!==String(me().id)||idea.status!=='Nova'||idea.converted_at)return;
 const title=prompt('Título da ideia:',idea.title);if(title===null)return;
 const description=prompt('Notas ou descrição:',idea.description||'');if(description===null)return;
 const {error}=await db().from('idea_bank').update({title:title.trim(),description:description.trim(),updated_at:new Date().toISOString()}).eq('id',id);
 if(error)alert(error.message);else await load();
}
async function toggleIdeaVote(id){
 const existing=data.ideaVotes.find(v=>v.idea_id===id&&v.user_id===me().id);
 if(existing){const {error}=await db().from('idea_bank_votes').delete().eq('id',existing.id);if(error){alert(error.message);return}}
 else{const {error}=await db().from('idea_bank_votes').insert({idea_id:id,user_id:me().id});if(error){alert(error.message);return}}
 await load();
}
async function addIdeaComment(e){
 e.preventDefault();const ideaId=e.currentTarget.dataset.ideaCommentForm,content=e.currentTarget.elements.content.value.trim();if(!content)return;
 const {error}=await db().from('idea_bank_comments').insert({idea_id:ideaId,user_id:me().id,content});
 if(error){alert(error.message);return}await load();
}
async function deleteIdeaReference(id){
 const ref=data.ideaRefs.find(x=>x.id===id);if(!ref)return;
 if(!isAdmin()&&String(data.ideas.find(x=>x.id===ref.idea_id)?.created_by)!==String(me().id))return;
 if(!confirm('Remover esta referência?'))return;
 const {error}=await db().from('idea_bank_references').delete().eq('id',id);if(error){alert(error.message);return}
 if(ref.file_path)await db().storage.from('vibe-client-files').remove([ref.file_path]);await load();
}
async function archiveIdea(id){
 if(!isAdmin()||!confirm('Arquivar esta ideia?'))return;
 const {error}=await db().from('idea_bank').update({status:'Arquivada',archived_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',id);
 if(error){alert(error.message);return}await load();
}
function openIdeaConversion(id){
 if(!isAdmin())return;const idea=data.ideas.find(x=>x.id===id);if(!idea||idea.converted_at)return;
 const projects=projectsFor(idea.client_id),projectOpts=projects.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.title)+'</option>').join('');
 const panelBody='<form id="vIdeaConvertForm" class="vibe-extra-form" data-idea-id="'+esc(id)+'"><div class="field"><label>Tipo de conversão</label><select name="type"><option value="task">Tarefa interna</option><option value="project">Novo projeto</option></select></div><div class="field"><label>Projeto (para tarefa)</label><select name="project_id"><option value="">Sem projeto</option>'+projectOpts+'</select></div><div class="field"><label>Responsável</label><input name="assignee" maxlength="120"></div><div class="field"><label>Prioridade</label><select name="priority"><option>Normal</option><option>Baixa</option><option>Alta</option><option>Urgente</option></select></div><div class="field"><label>Prazo</label><input name="due_date" type="date"></div><div class="field full"><label>Descrição adicional</label><textarea name="description" maxlength="3000">'+esc(idea.description||'')+'</textarea></div><button class="primary small" type="submit">Criar e associar</button><button class="action" type="button" data-idea-open="'+esc(id)+'">Cancelar</button></form>';
 const p=$('vibeIdeaBankPanel');if(p){let old=$('vIdeaConvertArea');if(!old){old=document.createElement('div');old.id='vIdeaConvertArea';p.appendChild(old)}old.innerHTML='<h4>Converter: '+esc(idea.title)+'</h4>'+panelBody;old.scrollIntoView({behavior:'smooth',block:'center'})}
}
async function convertIdea(e){
 e.preventDefault();if(!isAdmin())return;
 const form=e.currentTarget,id=form.dataset.ideaId,idea=data.ideas.find(x=>x.id===id);if(!idea||idea.converted_at)return;
 const type=form.elements.type.value,description=form.elements.description.value.trim()||idea.description||idea.title;
 let convertedId=null;
 if(type==='task'){
  const projectId=form.elements.project_id.value||null;
  if(projectId&&!projectsFor(idea.client_id).some(p=>String(p.id)===String(projectId))){alert('O projeto não pertence ao cliente da ideia.');return}
  const {data:task,error}=await db().from('internal_tasks').insert({title:idea.title,description,client_id:idea.client_id,project_id:projectId,assignee_name:form.elements.assignee.value.trim(),priority:form.elements.priority.value,due_date:form.elements.due_date.value||null,created_by:me().id}).select().single();
  if(error){alert('Não foi possível criar a tarefa: '+error.message);return}convertedId=task.id;
 }else{
  const {data:project,error}=await db().from('projects').insert({client_id:idea.client_id,title:idea.title,description,status:'Em preparação',is_monthly:false}).select().single();
  if(error){alert('Não foi possível criar o projeto: '+error.message);return}convertedId=project.id;
 }
 const {error:updateError}=await db().from('idea_bank').update({status:'Convertida',converted_to_type:type,converted_to_id:convertedId,converted_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',id);
 if(updateError){alert('O elemento foi criado, mas não foi possível ligar à ideia: '+updateError.message+' ID criado: '+convertedId);return}
 await activity(idea.client_id,'Ideia convertida em '+(type==='task'?'tarefa interna':'pedido de projeto')+': '+idea.title,'idea_converted');
 selectedIdea=id;await load();$('vIdeaConvertArea')?.remove();
}

function render(){
 ensureViews();addStyles();
 if(!isAdmin())adminPanelIds.forEach(id=>{const el=$(id);if(el){el.hidden=true;el.replaceChildren()}});
 if(data.errors.module)panel('view-overview','vibeFeatureModuleError','Funcionalidades adicionais','ESTADO DO CARREGAMENTO','<div class="vibe-extra-error">Ocorreu um erro ao iniciar as funcionalidades: '+esc(data.errors.module)+'</div>');
 else $('vibeFeatureModuleError')?.remove();
 renderTasks();renderIdeaBank();renderBrandPortal();renderReferences();renderBriefings();renderLaunchChecklists();renderDecisions();renderOnboarding();renderHistory();renderTemplates();renderGoals();renderRules();renderReferrals();renderHelp();renderNotifications();renderLicenseManagement();renderVisualFeedback();renderResultsArchive();window.lucide?.createIcons();
}
document.addEventListener('submit',e=>{
 if(e.target.id==='vTaskForm')createTask(e);
 if(e.target.id==='vIdeaForm')createIdea(e);
 if(e.target.matches('[data-idea-comment-form]'))addIdeaComment(e);
 if(e.target.id==='vIdeaConvertForm')convertIdea(e);
 if(e.target.id==='vLicenseForm')saveLicense(e);
 if(e.target.id==='vLicenseExceptionForm')registerLicenseException(e);
 if(e.target.id==='vFeedbackCreate')createFeedbackSession(e);
 if(e.target.id==='vResultCreate')createResultArchive(e);
 if(e.target.matches('[data-result-version-form]'))addResultVersion(e);
 if(e.target.matches('[data-feedback-comment-form]'))addFeedbackComment(e);
 if(e.target.matches('[data-feedback-version-form]'))addFeedbackVersion(e);
 if(e.target.id==='vBrandForm')saveBrandProfile(e);
 if(e.target.id==='vReferenceForm')saveReference(e);
 if(e.target.id==='vBriefingForm')saveBriefing(e);
 if(e.target.id==='vLaunchCreate')createLaunchChecklist(e);
 if(e.target.matches('[data-launch-add-item]'))addLaunchItem(e);
 if(e.target.id==='vDecisionForm')saveDecision(e);
 if(e.target.id==='vTemplateForm')saveTemplate(e);
 if(e.target.id==='vGoalForm')saveGoal(e);
 if(e.target.id==='vRuleForm')saveRule(e);
 if(e.target.id==='vReferralForm')submitReferral(e);
 if(e.target.id==='vHelpForm')saveHelp(e);
});
document.addEventListener('input',e=>{
 const t=e.target;
 if(t.id==='vIdeaSearch'){ideaSearch=t.value;applyIdeaFilters()}
 if(t.id==='vHistorySearch'){historyTerm=t.value;applyHistoryFilters()}
 if(t.id==='vTemplateSearch'){templateTerm=t.value;applyTemplateFilters()}
 if(t.id==='vHelpSearch'){helpTerm=t.value;document.querySelectorAll('#vHelpArticles .vibe-extra-article').forEach(n=>n.hidden=!n.textContent.toLowerCase().includes(helpTerm.toLowerCase()))}
 if(t.id==='vGoalSearch'){goalSearch=t.value;applyGoalFilters()}
 if(t.id==='vDecisionSearch'||t.id==='vDecisionFilterOwner')applyDecisionFilterUI();
});
document.addEventListener('change',e=>{
 const t=e.target;
 if(t.matches('[data-task-state]'))updateTask(t.dataset.taskState,t.value);
 if(t.matches('[data-idea-state]'))updateIdea(t.dataset.ideaState,{status:t.value});
 if(t.matches('[data-idea-priority]'))updateIdea(t.dataset.ideaPriority,{priority:t.value});
 if(t.id==='vLicenseComplianceProject')renderLicenseCompliance();
 if(t.id==='vLicenseCategoryFilter'){licenseCategoryFilter=t.value;renderLicenseManagement()}
 if(t.id==='vLicenseStatusFilter'){licenseStatusFilter=t.value;renderLicenseManagement()}
 if(t.matches('[data-feedback-version]')){selectedFeedbackSession=t.dataset.feedbackVersion;selectedFeedbackVersion=t.value;renderVisualFeedback()}
 if(t.id==='vFeedbackClient'){const client=t.value,select=$('vFeedbackProject');if(select)select.innerHTML='<option value="">Seleciona um projeto</option>'+feedbackProjectsFor(client).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.title)+'</option>').join('')}
 if(t.id==='vResultClient'){const client=t.value,select=$('vResultProject');if(select)select.innerHTML='<option value="">Sem projeto</option>'+projectsFor(client).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.title)+'</option>').join('')}

 if(t.matches('[data-feedback-status]')){if(!isAdmin())return;db().from('vibe_visual_feedback_pins').update({status:t.value,updated_at:new Date().toISOString()}).eq('id',t.dataset.feedbackStatus).then(({error})=>{if(error)alert(error.message);else load()})}
 if(t.id.startsWith('vDecisionFilter')&&t.id!=='vDecisionFilterOwner'){applyDecisionFilterUI();if(t.id==='vDecisionFilterSort')renderDecisions();}
 if(t.id==='vDecisionClient'){
  const client=t.value,projects=(B()?.getProjects?.()||[]).filter(p=>p.client_id===client);
  const select=$('vDecisionProject');if(select)select.innerHTML='<option value="">Seleciona um projeto</option>'+projects.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.title)+'</option>').join('');
  const previous=$('vDecisionSupersedes');if(previous)previous.innerHTML='<option value="">Não substitui outra decisão</option>'+data.decisions.filter(d=>d.client_id===client&&d.project_id===(select?.value||'')).map(d=>'<option value="'+esc(d.id)+'">'+esc(d.title)+'</option>').join('');
 }
 if(t.id==='vDecisionProject'){
  const client=$('vDecisionClient')?.value,project=t.value,previous=$('vDecisionSupersedes');
  if(previous)previous.innerHTML='<option value="">Não substitui outra decisão</option>'+data.decisions.filter(d=>d.client_id===client&&d.project_id===project).map(d=>'<option value="'+esc(d.id)+'">'+esc(d.title)+'</option>').join('');
  const tasks=$('vDecisionTask');if(tasks)tasks.innerHTML='<option value="">Sem tarefa associada</option>'+data.tasks.filter(x=>x.client_id===client&&x.project_id===project).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.title)+'</option>').join('');
 }
 if(t.id==='vBriefingService'){
  const hints={
   'Gestão de redes sociais':'Indica as redes, a frequência pretendida, os temas e a ação que queres que o público realize.',
   'Criação de conteúdo':'Explica os formatos, temas, quantidade aproximada e materiais que já tens.',
   'Estratégia digital':'Partilha a situação atual, os principais desafios, os objetivos e como vais medir resultados.',
   'Identidade visual':'Descreve a personalidade da marca, aplicações necessárias, referências e elementos a evitar.',
   'Website':'Indica as páginas necessárias, funcionalidades, conteúdos disponíveis e exemplos de sites de que gostas.',
   'Campanha / lançamento':'Indica o produto ou novidade, a data, a mensagem principal e o público a alcançar.',
   'Outro':'Explica o contexto, o resultado esperado e qualquer requisito importante.'
  };
  const hint=$('vBriefingSmartHint');if(hint)hint.textContent=hints[t.value]||'Escolhe o serviço para receber orientações sobre o que incluir.';
 }
 if(t.id==='vReferenceClient'||t.id==='vBriefingClient'){
  const projectId=t.id==='vReferenceClient'?'vReferenceProject':'vBriefingProject';
  const select=$(projectId),client=t.value;
  if(select)select.innerHTML='<option value="">Biblioteca geral / sem projeto</option>'+projectsFor(client).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.title)+'</option>').join('');
 }
 if(t.matches('[data-briefing-status]'))updateBriefing(t.dataset.briefingStatus,{status:t.value});
 if(t.matches('[data-launch-status]'))updateLaunchItem(t.dataset.launchStatus,t.value);
 if(t.id==='vTaskClient'){const client=t.value,project=$('vTaskProject');project?.querySelectorAll('option[data-client]').forEach(o=>o.hidden=Boolean(client)&&o.dataset.client!==client);if(project?.selectedOptions[0]?.hidden)project.value=''}
 if(t.matches('[data-onboard]'))toggleOnboard(t.dataset.onboard,t.checked);
 if(t.matches('[data-rule-toggle]'))setRule(t.dataset.ruleToggle,{is_enabled:t.checked});
 if(t.matches('[data-ref-status]'))updateReferral(t.dataset.refStatus,t.value);
 if(t.id==='vIdeaCategory'){ideaCategory=t.value;applyIdeaFilters()}
 if(t.id==='vIdeaTheme'){ideaTheme=t.value;applyIdeaFilters()}
 if(t.id==='vIdeaChannel'){ideaChannel=t.value;applyIdeaFilters()}
 if(t.id==='vIdeaStatus'){ideaStatus=t.value;applyIdeaFilters()}
 if(t.id==='vIdeaSort'){ideaSort=t.value;renderIdeaBank()}
 if(t.id==='vHistoryClient'){historyClient=t.value;renderHistory()}
 if(t.id==='vHistoryType'){historyType=t.value;applyHistoryFilters()}
 if(t.id==='vTemplateCategoryFilter'){templateCategory=t.value;applyTemplateFilters()}
 if(t.id==='vGoalFilter'){goalFilter=t.value;applyGoalFilters()}
});
document.addEventListener('click',async e=>{
 const feedbackStage=e.target.closest('[data-feedback-stage]');
 if(feedbackStage&&feedbackPinModeSession===feedbackStage.dataset.feedbackStage&&!e.target.closest('[data-feedback-pin-open]')){const media=feedbackStage.querySelector('[data-feedback-media]'),rect=media?.getBoundingClientRect();if(rect&&rect.width&&rect.height){const x=Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width)),y=Math.max(0,Math.min(1,(e.clientY-rect.top)/rect.height)),sid=feedbackStage.dataset.feedbackStage,version=data.feedbackVersions.filter(v=>v.session_id===sid).sort((a,b)=>b.version_number-a.version_number)[0];if(version)createFeedbackPin(sid,version.id,x,y,media.tagName==='VIDEO'?media.currentTime:null)}}
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.openView){document.querySelectorAll('.section-view').forEach(x=>x.classList.remove('active'));$('view-'+b.dataset.openView)?.classList.add('active');document.querySelectorAll('[data-view]').forEach(x=>x.classList.toggle('active',x.dataset.view===b.dataset.openView))}
 if(b.dataset.taskDelete)deleteTask(b.dataset.taskDelete);
 if(b.dataset.ideaVote)toggleIdeaVote(b.dataset.ideaVote);
 if(b.dataset.ideaOpenConverted){if(b.dataset.ideaOpenConverted==='task')$('vibeTasksProjectPanel')?.scrollIntoView({behavior:'smooth',block:'start'});else $('view-projects')?.scrollIntoView({behavior:'smooth',block:'start'});}
 if(b.dataset.ideaRefOpen){const ref=data.ideaRefs.find(r=>r.id===b.dataset.ideaRefOpen);if(ref?.file_path){const {data:obj,error}=await db().storage.from('vibe-client-files').createSignedUrl(ref.file_path,3600);if(error)alert(error.message);else if(obj?.signedUrl)window.open(obj.signedUrl,'_blank','noopener')}}
 if(b.dataset.ideaOpen){selectedIdea=selectedIdea===b.dataset.ideaOpen?'':b.dataset.ideaOpen;renderIdeaBank()}
 if(b.dataset.ideaEdit)editIdea(b.dataset.ideaEdit);
  if(b.dataset.ideaConvert)openIdeaConversion(b.dataset.ideaConvert);
 if(b.dataset.ideaArchive)archiveIdea(b.dataset.ideaArchive);
 if(b.dataset.ideaRefDelete)deleteIdeaReference(b.dataset.ideaRefDelete);

 if(b.dataset.licenseView){licenseViewMode=b.dataset.licenseView;renderLicenseManagement()}
 if(b.dataset.licenseEdit){editingLicenseId=b.dataset.licenseEdit;renderLicenseManagement();$('vLicenseName')?.focus();$('vibeLicensesPanel')?.scrollIntoView({behavior:'smooth',block:'start'})}
 if(b.id==='vLicenseCancel'){editingLicenseId=null;renderLicenseManagement()}
 if(b.dataset.licenseExceptionRevoke)revokeLicenseException(b.dataset.licenseExceptionRevoke);
 if(b.dataset.licenseArchive){if(isAdmin()&&confirm('Arquivar este recurso? O histórico e os comprovativos serão preservados.')){const {error}=await db().from('vibe_asset_licenses').update({status:'descontinuado',updated_at:new Date().toISOString()}).eq('id',b.dataset.licenseArchive);if(error)alert(error.message);else await load()}}
 if(b.dataset.licenseFile){const f=data.licenseFiles.find(x=>x.id===b.dataset.licenseFile);if(f&&isAdmin()){const {data:obj,error}=await db().storage.from('vibe-client-files').createSignedUrl(f.storage_path,300);if(error)alert(error.message);else if(obj?.signedUrl)window.open(obj.signedUrl,'_blank','noopener')}}
 if(b.dataset.feedbackPinMode){feedbackPinModeSession=feedbackPinModeSession===b.dataset.feedbackPinMode?'':b.dataset.feedbackPinMode;renderVisualFeedback()}
 if(b.dataset.feedbackPinOpen){$('feedback-pin-'+b.dataset.feedbackPinOpen)?.scrollIntoView({behavior:'smooth',block:'center'})}
 if(b.dataset.feedbackReopen){const {error}=await db().rpc('reopen_vibe_visual_feedback_pin',{p_pin_id:b.dataset.feedbackReopen});if(error)alert(error.message);else await load()}
 if(b.dataset.feedbackResolve){const {error}=await db().rpc('resolve_vibe_visual_feedback_pin',{p_pin_id:b.dataset.feedbackResolve});if(error)alert(error.message);else await load()}
 if(b.dataset.feedbackTask)makeFeedbackTask(b.dataset.feedbackTask);
 if(b.hasAttribute('data-feedback-notifications-read')&&!preview()){const ids=data.feedbackNotifications.filter(n=>!n.read_at).map(n=>n.id);if(ids.length){const {error}=await db().from('vibe_visual_feedback_notifications').update({read_at:new Date().toISOString()}).in('id',ids).eq('user_id',me().id);if(error)alert(error.message);else await load()}}

 if(b.dataset.resultView){resultViewMode=b.dataset.resultView;renderResultsArchive()}
 if(b.dataset.resultApprove)approveResultVersion(b.dataset.resultApprove);
 if(b.dataset.resultEdit){selectedResultId=b.dataset.resultEdit;renderResultsArchive();$('vResultTitle')?.focus();$('vibeResultsArchivePanel')?.scrollIntoView({behavior:'smooth',block:'start'})}
 if(b.id==='vResultCancelEdit'){selectedResultId='';renderResultsArchive()}
 if(b.dataset.resultOpen)openResultVersion(b.dataset.resultOpen);
 if(b.dataset.resultDownloadToggle){const v=data.resultVersions.find(x=>x.id===b.dataset.resultDownloadToggle);if(isAdmin()&&v){const {error}=await db().from('vibe_result_versions').update({allow_download:!v.allow_download}).eq('id',v.id);if(error)alert(error.message);else await load()}}
 if(b.dataset.resultDownloadArchive){const a=data.resultArchives.find(x=>x.id===b.dataset.resultDownloadArchive);if(isAdmin()&&a){const {error}=await db().from('vibe_result_archives').update({allow_download:!a.allow_download,updated_by:me().id,updated_at:new Date().toISOString()}).eq('id',a.id);if(error)alert(error.message);else await load()}}
 if(b.dataset.resultArchive){const a=data.resultArchives.find(x=>x.id===b.dataset.resultArchive);if(isAdmin()&&a){const next=a.status==='arquivado'?'entregue':'arquivado';const {error}=await db().from('vibe_result_archives').update({status:next,updated_by:me().id,updated_at:new Date().toISOString()}).eq('id',a.id);if(error)alert(error.message);else await load()}}
 if(b.dataset.launchClientApprove)clientApproveLaunchItem(b.dataset.launchClientApprove);
 if(b.dataset.launchArchive)archiveLaunchItem(b.dataset.launchArchive);
 if(b.dataset.launchClientFinal)submitLaunchApproval(b.dataset.launchClientFinal,b.dataset.approved==='true');
 if(b.dataset.launchAuthorize)authorizeLaunch(b.dataset.launchAuthorize);
 if(b.id==='vDecisionNew'){editingDecisionId=null;decisionFormOpen=true;viewingDecisionId=null;renderDecisions();$('vibeDecisionsPanel')?.scrollIntoView({behavior:'smooth',block:'start'})}
 if(b.id==='vDecisionCancel'){editingDecisionId=null;decisionFormOpen=false;renderDecisions()}
 if(b.id==='vDecisionAddOption')renderDecisionsOptionControls();
 if(b.hasAttribute('data-decision-option-remove')){const group=b.closest('[data-decision-option]');if(group){group.remove();document.querySelectorAll('#vDecisionOptions [data-decision-option]').forEach((el,i)=>{const label=el.querySelector('.vibe-decision-option-head b');if(label)label.textContent='Alternativa '+(i+1)})}}
 if(b.dataset.decisionOpen){viewingDecisionId=b.dataset.decisionOpen;editingDecisionId=null;decisionFormOpen=false;renderDecisions()}
 if(b.dataset.decisionEdit){editingDecisionId=b.dataset.decisionEdit;decisionFormOpen=true;viewingDecisionId=b.dataset.decisionEdit;renderDecisions();$('vibeDecisionsPanel')?.scrollIntoView({behavior:'smooth',block:'start'})}
 if(b.hasAttribute('data-decision-close')){viewingDecisionId=null;renderDecisions()}
 if(b.hasAttribute('data-decision-task'))$('vibeTasksProjectPanel')?.scrollIntoView({behavior:'smooth',block:'start'});
 if(b.id==='vDecisionCsv')exportDecisionsCSV();
 if(b.id==='vDecisionPdf')exportDecisionsPDF();
 if(b.dataset.decisionExportCsv)exportDecisionsCSV(b.dataset.decisionExportCsv);
 if(b.dataset.decisionExportPdf)exportDecisionsPDF(b.dataset.decisionExportPdf);
 if(b.dataset.referenceDelete)deleteReference(b.dataset.referenceDelete);
 if(b.dataset.briefingNote){const id=b.dataset.briefingNote;updateBriefing(id,{admin_note:$('vBriefingNote_'+id)?.value.trim()||''})}
 if(b.id==='vHistoryRefresh')load();
 if(b.dataset.notificationRead)markNotification(b.dataset.notificationRead);
 if(b.dataset.tcopy){const t=data.templates.find(x=>x.id===b.dataset.tcopy);try{await navigator.clipboard.writeText(t?.body||'');b.textContent='Copiado';if(t&&!preview())await activity(isAdmin()?null:clientId(),'Modelo copiado: '+t.title,'template_copy')}catch{alert('Não foi possível copiar. Podes selecionar o texto do modelo.')}}
 if(b.dataset.tdownload){const t=data.templates.find(x=>x.id===b.dataset.tdownload);if(t){download(t.title+'.txt',t.body);if(!preview())await activity(isAdmin()?null:clientId(),'Modelo descarregado: '+t.title,'template_download')}}
 if(b.dataset.tedit)editTemplate(b.dataset.tedit);
 if(b.id==='vTemplateCancel'){editingTemplate=null;$('vTemplateForm')?.reset();b.hidden=true}
 if(b.dataset.ttoggle)changeTemplate(b.dataset.ttoggle);
 if(b.dataset.tdelete)removeTemplate(b.dataset.tdelete);
 if(b.dataset.goalSaveProgress)saveGoalProgress(b.dataset.goalSaveProgress);
 if(b.dataset.goalEdit)editGoal(b.dataset.goalEdit);
 if(b.dataset.goalToggle)toggleGoal(b.dataset.goalToggle);
 if(b.dataset.goalDelete)deleteGoal(b.dataset.goalDelete);
 if(b.id==='vGoalCancel')cancelGoalEdit();
 if(b.dataset.ruleEdit)editRule(b.dataset.ruleEdit);
 if(b.dataset.ruleDelete)deleteRule(b.dataset.ruleDelete);
 if(b.id==='vRuleCancel')cancelRuleEdit();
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
async function saveGoal(e){
 e.preventDefault();if(!isAdmin())return;
 const title=$('vGoalTitle').value.trim(),target=Number($('vGoalTarget').value),current=Number($('vGoalCurrent').value),start=$('vGoalStart').value||null,end=$('vGoalEnd').value||null;
 if(!title||!Number.isFinite(target)||target<=0||!Number.isFinite(current)||current<0){say('vGoalStatus','Confirma o nome e os valores da meta.');return}
 if(start&&end&&end<start){say('vGoalStatus','O prazo final não pode ser anterior à data de início.');return}
 const wasEditing=Boolean(editingGoal),p={title,target_value:target,current_value:current,unit:$('vGoalUnit').value.trim()||'unidades',period_start:start,period_end:end,description:$('vGoalDescription').value.trim(),is_active:$('vGoalActive').value==='true',updated_at:new Date().toISOString()};
 const q=wasEditing?db().from('business_goals').update(p).eq('id',editingGoal):db().from('business_goals').insert({...p,created_by:me().id});
 const {error}=await q;if(error){say('vGoalStatus',error.message);return}
 const message=(wasEditing?'Objetivo atualizado: ':'Objetivo criado: ')+title;editingGoal=null;await activity(null,message,'business_goal');await load();say('vGoalStatus',wasEditing?'Alterações guardadas.':'Objetivo criado.');
}
async function updateGoal(id,patch,message){
 if(!isAdmin())return;
 const {error}=await db().from('business_goals').update({...patch,updated_at:new Date().toISOString()}).eq('id',id);
 if(error){say('vGoalStatus',error.message);return false}
 if(message)await activity(null,message,'business_goal');await load();return true;
}
function editGoal(id){
 if(!isAdmin())return;const g=data.goals.find(x=>x.id===id);if(!g)return;
 editingGoal=id;renderGoals();$('vGoalTitle')?.focus();$('vibeGoalsPanel')?.scrollIntoView({behavior:'smooth',block:'start'});
}
async function saveGoalProgress(id){
 if(!isAdmin())return;const g=data.goals.find(x=>x.id===id),input=document.querySelector('[data-goal-progress="'+id+'"]');
 if(!g||!input)return;const value=Number(input.value);
 if(!Number.isFinite(value)||value<0){alert('Introduz um valor igual ou superior a zero.');return}
 await updateGoal(id,{current_value:value},'Progresso atualizado: '+g.title+' ('+value+' '+g.unit+').');
}
async function toggleGoal(id){
 if(!isAdmin())return;const g=data.goals.find(x=>x.id===id);if(!g)return;
 const active=g.is_active===false;await updateGoal(id,{is_active:active},(active?'Objetivo reativado: ':'Objetivo pausado: ')+g.title);
}
function cancelGoalEdit(){editingGoal=null;renderGoals()}
async function deleteGoal(id){
 if(!isAdmin()||!confirm('Eliminar este objetivo? Esta ação não pode ser anulada.'))return;
 const g=data.goals.find(x=>x.id===id),{error}=await db().from('business_goals').delete().eq('id',id);
 if(error){alert(error.message);return}
 await activity(null,'Objetivo eliminado: '+(g?.title||'Objetivo'),'business_goal');editingGoal=null;await load();
}
async function makeCodeAndRender(){await makeCode();await load()}
function startVibeFeatures(){
 if(!db()||!me())return;
 ensureViews();addStyles();
 if(!started){
  started=true;
  let channel=db().channel('vibe-extra-'+me().id);
  ['onboarding_steps','content_templates','referral_codes','referral_leads','help_articles','client_brand_profiles','client_reference_items','client_briefings','project_launch_checklists','project_launch_checklist_items','project_launch_checklist_activity','idea_bank','idea_bank_references','idea_bank_votes','idea_bank_comments','idea_bank_activity','vibe_visual_feedback_sessions','vibe_visual_feedback_versions','vibe_visual_feedback_pins','vibe_visual_feedback_comments','vibe_visual_feedback_notifications','vibe_result_archives','vibe_result_versions'].forEach(table=>{channel=channel.on('postgres_changes',{event:'*',schema:'public',table},()=>load())});
  if(isAdmin())['internal_tasks','business_goals','automation_rules','activity_logs','project_decisions','project_decision_audit','project_launch_checklist_templates','vibe_asset_licenses','vibe_asset_license_projects','vibe_asset_license_files','vibe_asset_license_alerts','vibe_asset_license_exceptions','vibe_visual_feedback_activity','vibe_result_audit'].forEach(table=>{channel=channel.on('postgres_changes',{event:'*',schema:'public',table},()=>load())});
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
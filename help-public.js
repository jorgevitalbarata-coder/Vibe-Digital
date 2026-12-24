(() => {
'use strict';
const list=document.getElementById('helpArticles');
const search=document.getElementById('helpSearch');
const categories=document.getElementById('helpCategories');
let articles=[],category='Todas',term='';
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
function render(){
 const visible=articles.filter(article=>(category==='Todas'||article.category===category)&&(!term||[article.title,article.category,article.summary,article.body].join(' ').toLocaleLowerCase('pt-PT').includes(term)));
 const groups=['Todas',...new Set(articles.map(article=>article.category).filter(Boolean))];
 categories.innerHTML=groups.map(item=>'<button type="button" class="category '+(item===category?'active':'')+'" data-help-category="'+escapeHtml(item)+'">'+escapeHtml(item)+'</button>').join('');
 list.innerHTML=visible.length?visible.map(article=>'<article class="article"><div class="meta">'+escapeHtml(article.category)+'</div><h2>'+escapeHtml(article.title)+'</h2><p class="summary">'+escapeHtml(article.summary)+'</p><details><summary>Ler artigo</summary><div class="body">'+escapeHtml(article.body)+'</div></details></article>').join(''):'<div class="state">Não foram encontrados artigos para esta pesquisa.</div>';
}
async function load(){
 try{
  if(!window.supabase?.createClient||!window.VIBE_SUPABASE_URL||!window.VIBE_SUPABASE_ANON_KEY)throw new Error('O Centro de Ajuda ainda não está configurado.');
  const client=window.supabase.createClient(window.VIBE_SUPABASE_URL,window.VIBE_SUPABASE_ANON_KEY);
  const {data,error}=await client.from('help_articles').select('id,slug,title,category,summary,body,sort_order').eq('is_published',true).order('sort_order').order('title');
  if(error)throw error;
  articles=data||[];render();
 }catch(error){list.innerHTML='<div class="state">Não foi possível carregar os artigos. Tenta novamente mais tarde.</div>';console.warn('Centro de Ajuda:',error.message)}
}
search.addEventListener('input',()=>{term=search.value.toLocaleLowerCase('pt-PT').trim();render()});
categories.addEventListener('click',event=>{const button=event.target.closest('[data-help-category]');if(!button)return;category=button.dataset.helpCategory;render()});
load();
})();
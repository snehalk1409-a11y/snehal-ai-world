'use strict';
const $=id=>document.getElementById(id),db=window.StudioCloud?.client;
const node=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n};
const sections={overview:['Overview','Current figures from your database'],customers:['Customers','Verified accounts and support-role management'],business:['Business','Manually recorded income and expenses; no payment transactions'],settings:['Platform settings','Plan pricing, spending budget and premium generation safety switch'],support:['Support','Customer tickets and responses'],audit:['Audit log','Recent founder and support actions']};
let role='',current='overview',epoch=0,pageEpoch=0,sessionUser=null;
function show(id,on){$(id).hidden=!on}
function note(text){$('notice').textContent=text}
function gate(text,login=false){role='';epoch++;pageEpoch++;$('panel').replaceChildren();show('workspace',false);show('gate',true);show('mfa',false);show('login',login);$('gateStatus').textContent=text}
async function rpc(name,args={}){if(!db)throw Error('Supabase connection is unavailable');const {data,error}=await db.rpc(name,args);if(error)throw Error(error.message);return data}
const api=(action,payload={})=>rpc('saw_admin_console',{p_action:action,p_payload:payload});
function resetMfa(){show('mfaForm',false);show('enrollArea',false);show('qrArea',false);$('qr').removeAttribute('src');$('secret').textContent='';$('otp').value='';$('factor').replaceChildren();$('mfaStatus').textContent=''}
async function boot(){
 const stamp=++epoch;try{
  if(!db)return gate('Connection unavailable. Reload the page.');
  const {data,error}=await db.auth.getUser();if(stamp!==epoch)return;
  sessionUser=error?null:data.user;show('signOut',!!sessionUser);
  if(!sessionUser)return gate('Sign in with your verified account to access the console.',true);
  const access=await rpc('saw_admin_access');if(stamp!==epoch)return;
  if(!['founder','support'].includes(access?.role))return gate('This account does not have an authorized admin role.');
  role=access.role;
  if(!access.mfa){$('panel').replaceChildren();show('workspace',false);show('gate',true);show('login',false);show('mfa',true);$('gateStatus').textContent='Your admin account is recognized. Verify your second factor to continue.';resetMfa();await prepareMfa(stamp);return}
  resetMfa();show('mfa',false);show('gate',false);show('workspace',true);
  $('who').textContent=(role==='founder'?'Founder · Super Admin':'Support administrator')+' — '+(sessionUser.email||'');
  $('nav').replaceChildren();
  const visible=role==='founder'?Object.keys(sections):['overview','support'];
  for(const key of visible){const b=node('button',sections[key][0]);b.type='button';b.dataset.section=key;b.onclick=()=>load(key);$('nav').append(b)}
  if(!visible.includes(current))current='overview';await load(current)
 }catch(e){if(stamp===epoch)gate('Could not verify access: '+e.message,true)}
}
async function prepareMfa(stamp){
 const {data,error}=await db.auth.mfa.listFactors();if(error)throw Error(error.message);if(stamp!==epoch)return;
 const factors=(data.totp||[]).filter(f=>f.status==='verified');
 if(factors.length){for(const f of factors)$('factor').add(new Option(f.friendly_name||'Authenticator',f.id));show('mfaForm',true)}
 else show('enrollArea',true);
}
$('enroll').onclick=async()=>{
 $('enroll').disabled=true;$('mfaStatus').textContent='Creating your authenticator setup…';
 try{
  const {data,error}=await db.auth.mfa.enroll({factorType:'totp',friendlyName:'Snehal AI World '+Date.now()});if(error)throw Error(error.message);
  if(!data?.totp?.qr_code?.startsWith('data:image/'))throw Error('Authenticator setup did not return an image.');
  $('qr').src=data.totp.qr_code;$('secret').textContent=data.totp.secret||'';
  $('factor').replaceChildren(new Option('New authenticator',data.id));show('qrArea',true);show('mfaForm',true);$('mfaStatus').textContent='Scan the QR code and enter the current code. Keep setup key private.';
 }catch(e){$('mfaStatus').textContent=e.message;$('enroll').disabled=false}
};
$('mfaForm').onsubmit=async e=>{
 e.preventDefault();const btn=e.submitter;btn.disabled=true;
 $('mfaStatus').textContent='Verifying…';
 try{const factorId=$('factor').value,code=$('otp').value.trim();if(!/^\d{6}$/.test(code))throw Error('Enter a six-digit code.');
  const result=await db.auth.mfa.challengeAndVerify({factorId,code});if(result.error)throw Error(result.error.message);
  resetMfa();await boot();
 }catch(err){$('otp').value='';$('mfaStatus').textContent=err.message}finally{btn.disabled=false;$('enroll').disabled=false}
};
$('signOut').onclick=async()=>{try{const {error}=await db.auth.signOut();if(error)throw error;sessionUser=null;show('signOut',false);gate('Signed out. Sign in again to access the console.',true)}catch(e){gate(e.message,true)}};
const money=p=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(Number(p||0)/100);
const date=v=>v?new Date(v).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}):'—';
function card(title,text){const c=node('section',undefined,'card');c.append(node('h2',title));if(text)c.append(node('p',text));return c}
function tiles(data){const w=node('div',undefined,'tiles');for(const [label,value] of data){const c=node('div',undefined,'tile');c.append(node('span',label),node('strong',String(value??'—')));w.append(c)}return w}
function table(headers,rows){if(!rows.length)return node('p','No records yet.','muted');const w=node('div',undefined,'table-wrap'),t=node('table'),head=node('thead'),tr=node('tr');headers.forEach(h=>tr.append(node('th',h)));head.append(tr);t.append(head);const body=node('tbody');for(const row of rows){const tr=node('tr');for(const value of row){const td=node('td');td.append(value instanceof Node?value:document.createTextNode(String(value??'—')));tr.append(td)}body.append(tr)}t.append(body);w.append(t);return w}
let fieldSequence=0;function field(form,label,name,opts={}){const wrap=node('div',undefined,opts.wide?'wide':''),l=node('label',label),i=node(opts.tag||'input');i.name=name;i.id='f-'+name+'-'+(++fieldSequence);l.htmlFor=i.id;if(opts.type)i.type=opts.type;if(opts.value!==undefined)i.value=opts.value;for(const k of ['min','max','step','maxLength','placeholder'])if(opts[k]!==undefined)i[k]=opts[k];i.required=opts.required!==false;if(opts.options){for(const [v,t] of opts.options)i.add(new Option(t,v));i.value=opts.value||opts.options[0][0]}wrap.append(l,i);form.append(wrap);return i}
function actionForm(text,fn){const f=node('form'),b=node('button',text,'primary');b.type='submit';f.onsubmit=async e=>{e.preventDefault();b.disabled=true;note('Saving…');try{await fn(f);await load(current);note('Saved successfully.')}catch(err){note(err.message)}finally{b.disabled=false}};return [f,b]}
async function load(key){
 const stamp=++pageEpoch;current=key;for(const b of $('nav').children){if(b.dataset.section===key)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}
 $('sectionTitle').textContent=sections[key][0];$('sectionDesc').textContent=sections[key][1];$('panel').replaceChildren();$('panel').setAttribute('aria-busy','true');note('Loading…');$('reload').disabled=true;
 try{
  let data=await api({overview:'overview',customers:'customers',business:'ledger',settings:'settings',support:'tickets',audit:'audit'}[key]);
  if(stamp!==pageEpoch)return;const renderer={overview,customers,business,settings,support,audit}[key];$('panel').append(renderer(data));note('');
 }catch(e){if(stamp===pageEpoch){$('panel').replaceChildren();note('Unable to load: '+e.message);if(/role|MFA|permission|privilege/i.test(e.message))gate('Your admin authorization changed. Sign in again to continue.',true)}}
 finally{if(stamp===pageEpoch){$('reload').disabled=false;$('panel').setAttribute('aria-busy','false')}}
}
function overview(d){const f=document.createDocumentFragment();f.append(tiles([['Total registered accounts',d.total_users],['Verified accounts',d.verified_users],['Signed in last 30 days',d.active_30d],['New registrations · 30 days',d.new_30d],['Cloud studio drafts',d.studio_drafts],['Saved export records',d.studio_exports],['Open support tickets',d.open_tickets],['Active 24-hour trials',d.verified_trials]]));const g=card('Registration growth','Compared with the previous 30-day period.');const percent=d.previous_30d>0?Math.round((d.new_30d-d.previous_30d)/d.previous_30d*100)+'%':'No comparison baseline';g.append(tiles([['Current 30 days',d.new_30d],['Previous 30 days',d.previous_30d],['Change',percent]]));f.append(g);const s=card('Studio operations','Browser animation is free. Only saved export metadata is counted; local exports without a saved record are not tracked.');s.append(tiles([['Saved video projects',d.video_projects],['Other projects',d.projects]]));f.append(s);return f}
function customers(rows){const c=card('Latest 100 registered accounts','Support role can view support tickets only. The founder role is protected.');c.append(table(['Account','Verified','Last sign-in','Saved exports','Role'],rows.map(r=>{let controls=node('div');controls.append(node('p',r.role));if(r.role!=='founder'&&r.verified){const b=node('button',r.role==='support'?'Revoke support':'Grant support','secondary');b.onclick=async()=>{const next=r.role==='support'?'customer':'support';if(!confirm('Change '+r.email+' to '+next+'?'))return;b.disabled=true;try{await api('set_support_role',{user_id:r.id,role:next});await load('customers');note('Role updated.')}catch(e){note(e.message);b.disabled=false}};controls.append(b)}return [r.display_name?r.display_name+' · '+r.email:r.email,r.verified?'Yes':'No',date(r.last_sign_in_at),r.saved_exports,controls]})));return c}
function business(d){const f=document.createDocumentFragment(),profit=d.income_paise-d.expense_paise;f.append(tiles([['Recorded income · '+d.month,money(d.income_paise)],['Recorded expenses · '+d.month,money(d.expense_paise)],['Recorded net · '+d.month,money(profit)]]));const c=card('Record an actual transaction','Manual bookkeeping only, not a payment processor. Use actual received income or incurred expenses. Entries are retained for audit.');const [form,b]=actionForm('Add ledger entry',async()=>{const v=Object.fromEntries(new FormData(form));await api('record_ledger',{kind:v.kind,amount_paise:Math.round(Number(v.amount)*100),note:v.note,occurred_on:v.occurred_on})});field(form,'Type','kind',{tag:'select',options:[['expense','Expense'],['income','Received income']]});field(form,'Amount (₹)','amount',{type:'number',min:.01,max:1000000,step:.01});field(form,'Description / reference','note',{maxLength:160});field(form,'Date','occurred_on',{type:'date',value:new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())});form.append(b);c.append(form);f.append(c);const history=card('Recent ledger entries');history.append(table(['Date','Type','Amount','Description'],d.entries.map(x=>[x.occurred_on,x.kind,money(x.amount_paise),x.note])));f.append(history);return f}
function settings(d){const c=card('Subscription and safety controls','Pricing updates the public catalog. Checkout and credits remain disabled. The ₹1,000 budget is a planning limit; paid processing cannot begin until an actual provider spending cap is configured.');const [form,b]=actionForm('Save platform settings',async()=>{const v=Object.fromEntries(new FormData(form));await api('save_settings',{starter_inr:Number(v.starter_inr),creator_inr:Number(v.creator_inr),pro_inr:Number(v.pro_inr),monthly_limit_inr:Number(v.monthly_limit_inr),premium_paused:form.elements.premium_paused.checked})});form.className='form-grid';for(const [key,label] of [['starter_inr','Starter monthly price (₹)'],['creator_inr','Creator monthly price (₹)'],['pro_inr','Pro monthly price (₹)']])field(form,label,key,{type:'number',min:1,max:10000,value:d[key]});field(form,'Monthly budget (₹, maximum 1000)','monthly_limit_inr',{type:'number',min:0,max:1000,value:d.monthly_limit_inr});const l=node('label','', 'wide'),check=node('input');check.type='checkbox';check.name='premium_paused';check.checked=d.premium_paused;l.append(check,document.createTextNode('Pause premium requests (paid provider remains disabled regardless)'));form.append(l,b);c.append(form,node('p','Founder subscription: ₹0 · Customer trial: 24 hours · Secure payments: not configured','muted'));return c}
function support(rows){const f=document.createDocumentFragment();if(!rows.length)f.append(card('No tickets yet','Customer tickets appear here when submitted from My Account.'));for(const t of rows){const c=card(t.subject);c.append(node('p',t.email+' · '+date(t.created_at)+' · '+t.status),node('div',t.message,'message'));const [form,b]=actionForm('Save response',async()=>{await api('reply_ticket',{id:t.id,reply:form.elements.reply.value,close:form.elements.close.checked})});field(form,'Response','reply',{tag:'textarea',maxLength:2000,value:t.reply||''});const l=node('label'),check=node('input');check.name='close';check.type='checkbox';check.checked=t.status==='closed';l.append(check,document.createTextNode('Close ticket'));form.append(l,b);c.append(form);f.append(c)}return f}
function audit(rows){const c=card('Latest 100 audit events','Server-recorded changes to settings, support responses, roles and manual ledger.');c.append(table(['Date','Action','Actor','Details'],rows.map(x=>[date(x.created_at),x.action,x.actor,JSON.stringify(x.details)])));return c}
$('reload').onclick=()=>load(current);
if(db)db.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'){show('signOut',false);gate('Signed out.',true)}else if(event==='SIGNED_IN'&&sessionUser===null)setTimeout(boot,0)});
boot();

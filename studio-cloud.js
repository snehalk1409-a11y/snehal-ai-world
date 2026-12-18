// Shared private cloud-project client. Only the Supabase publishable key belongs here.
(function(){
  'use strict';
  if(!window.supabase?.createClient)return;
  const client=window.supabase.createClient('https://zsjervzgwvmdeyacgwuq.supabase.co','sb_publishable_JEYP2wzGy0O66q0nxcIa6Q_jl0EMCXs');
  const table='talking_studio_projects';
  function unwrap(res){if(res.error)throw new Error(res.error.message);return res.data}
  async function user(){const {data,error}=await client.auth.getUser();if(error&&!data?.user)return null;return data.user}
  async function requiredUser(){const u=await user();if(!u)throw Error('Sign in to your account first.');return u}
  window.StudioCloud={
    user,client,
    onAuth(cb){return client.auth.onAuthStateChange(cb)},
    async list(){const u=await requiredUser();return unwrap(await client.from(table).select('id,title,settings,kind,export_details,created_at').eq('user_id',u.id).order('created_at',{ascending:false}).limit(50))},
    async save(settings,kind,details){const u=await requiredUser();const title=String(settings.title||'Untitled project').trim().slice(0,80)||'Untitled project';return unwrap(await client.from(table).insert({user_id:u.id,title,settings,kind,export_details:details}))},
    async remove(id){const u=await requiredUser();return unwrap(await client.from(table).delete().eq('id',id).eq('user_id',u.id))}
  };
})();

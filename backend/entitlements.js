// Evaluate exclusively on the server from a verified Supabase Auth user.
// Local Talking Objects generation is always free. Premium jobs need an entitlement AND provider readiness;
// no billing integration exists yet, so paid customer access is not granted here.
const DAY=24*60*60*1000;
function entitlement(user,now=Date.now()){
 if(!user?.id)return {plan:'guest',premiumEligible:false,trialEndsAt:null};
 const meta=user.app_metadata||{};
 if(meta.founder_access===true||meta.role==='admin')return {plan:'founder',premiumEligible:true,trialEndsAt:null};
 const created=Date.parse(user.created_at||'');
 if(!Number.isFinite(created)||created>now)return {plan:'unavailable',premiumEligible:false,trialEndsAt:null};
 const end=created+DAY;
 return {plan:now<end?'trial':'trial_expired',premiumEligible:now<end,trialEndsAt:new Date(end).toISOString()};
}
module.exports={entitlement,DAY};

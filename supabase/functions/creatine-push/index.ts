import webpush from 'npm:web-push@3.6.7'
import {createClient} from 'npm:@supabase/supabase-js@2'
const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
Deno.serve(async req=>{
 if(req.method!=='POST'||!req.headers.get('x-job')) return new Response(null,{status:403})
 const {data:config}=await db.from('ff_push_config').select().eq('id',1).single().throwOnError()
 if(config.secret!==req.headers.get('x-job'))return new Response(null,{status:403})
 if(!config.keys){
   await db.from('ff_push_config').update({keys:webpush.generateVAPIDKeys()}).eq('id',1).is('keys',null).throwOnError()
   return Response.json({ready:true})
 }
 const now=new Date()
 const zone='Europe/Vienna'
 const day=now.toLocaleDateString('sv-SE',{timeZone:zone})
 const hour=now.toLocaleTimeString('de-AT',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:zone}).slice(0,2)
 const slot=day+'-'+hour
 const options={TTL:3600,topic:'fitflow-creatine',vapidDetails:{subject:'https://ifvlhfhyeqgodvhbdxbv.supabase.co',...config.keys}}
 const build=(endpoint:string)=>webpush.generateRequestDetails({endpoint},null,options)
 if(new URL(req.url).searchParams.has('check')){
   const r=build('https://fcm.googleapis.com/fcm/send/test')
   return Response.json({signed:!!r.headers.Authorization,day,hour})
 }
 if(!['08','18'].includes(hour))return Response.json({skipped:true})
 const {data:devices}=await db.from('ff_creatine_push').select().throwOnError()
 let count=0
 for(const {endpoint,uid,sent} of devices){
   if(sent===slot)continue
   const {data:taken}=await db.from('ff_creatine_days').select('day').eq('day',day).eq('uid',uid).throwOnError()
   if(taken.length)continue
   const r=build(endpoint)
   const result=await fetch(endpoint,{method:'POST',headers:r.headers,body:new Uint8Array(),redirect:'error',signal:AbortSignal.timeout(8000)})
   if([404,410].includes(result.status))await db.from('ff_creatine_push').delete().eq('endpoint',endpoint).throwOnError()
   else if(result.ok){
     await db.from('ff_creatine_push').update({sent:slot}).eq('endpoint',endpoint).throwOnError()
     count++
   }
 }
 return Response.json({count})
})
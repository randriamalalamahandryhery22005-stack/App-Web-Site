import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {status, headers:{...cors,"Content-Type":"application/json"}});

function slug(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .replace(/[^a-z0-9-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,48) || "mon-site";
}
async function generate(prompt: string, language: string, type: string) {
  const key = Deno.env.get("OPENAI_API_KEY");
  if (!key) throw new Error("Configurez OPENAI_API_KEY dans les secrets Supabase.");
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method:"POST",
    headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json"},
    body:JSON.stringify({
      model:Deno.env.get("OPENAI_MODEL") || "gpt-4.1-mini",
      temperature:0.7,
      response_format:{type:"json_object"},
      messages:[
        {role:"system",content:`Tu es un développeur web senior et directeur artistique. Crée un site statique professionnel, complet, responsive et mobile-first. Réponds uniquement en JSON sous la forme {"files":[{"file":"index.html","data":"..."},{"file":"style.css","data":"..."},{"file":"app.js","data":"..."}]}. Génère exactement ces trois fichiers. Le HTML doit référencer style.css et app.js. Aucun framework, aucun build, aucun secret côté navigateur. Accessibilité, SEO, navigation fonctionnelle. Langue : ${language}. Type de site : ${type}.`},
        {role:"user",content:prompt}
      ]
    })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error?.message || `Erreur OpenAI ${response.status}`);
  let content = data?.choices?.[0]?.message?.content || "";
  content = content.trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,"");
  const parsed = JSON.parse(content);
  const allowed = ["index.html","style.css","app.js"];
  if (!Array.isArray(parsed.files)) throw new Error("Réponse IA invalide.");
  const files = parsed.files.filter((f:any)=>allowed.includes(f.file)&&typeof f.data==="string");
  for (const name of allowed) if (!files.some((f:any)=>f.file===name)) throw new Error(`Fichier manquant : ${name}`);
  return files;
}
async function deploy(name:string, files:any[]) {
  const token = Deno.env.get("VERCEL_TOKEN");
  if (!token) throw new Error("Configurez VERCEL_TOKEN dans les secrets Supabase.");
  const team = Deno.env.get("VERCEL_TEAM_ID");
  const query = team ? `?teamId=${encodeURIComponent(team)}` : "";
  const uploaded = [];
  for (const file of files) {
    const bytes = new TextEncoder().encode(file.data);
    const digestBuffer = await crypto.subtle.digest("SHA-1",bytes);
    const sha = [...new Uint8Array(digestBuffer)].map(b=>b.toString(16).padStart(2,"0")).join("");
    const upload = await fetch(`https://api.vercel.com/v2/files${query}`,{
      method:"POST",
      headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/octet-stream","x-vercel-digest":sha},
      body:bytes
    });
    if (!upload.ok && upload.status !== 409) throw new Error(`Transfert Vercel impossible (${upload.status}) : ${(await upload.text()).slice(0,250)}`);
    uploaded.push({file:file.file,sha,size:bytes.byteLength});
  }
  const response = await fetch(`https://api.vercel.com/v13/deployments${query}`,{
    method:"POST",
    headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},
    body:JSON.stringify({name,files:uploaded,projectSettings:{framework:null},target:"production"})
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result?.error?.message || `Erreur Vercel ${response.status}`);
  if (!result.url) throw new Error("Vercel n'a pas retourné de lien.");
  return {url:`https://${result.url}`,deploymentId:result.id,state:result.readyState || result.status || "BUILDING"};
}
serve(async (req)=>{
  if(req.method==="OPTIONS") return new Response("ok",{headers:cors});
  if(req.method!=="POST") return reply({error:"Méthode non autorisée."},405);
  try {
    const body=await req.json();
    const prompt=String(body.prompt||"").trim();
    if(prompt.length<20||prompt.length>7000) return reply({error:"La description doit contenir entre 20 et 7000 caractères."},400);
    const name=slug(String(body.projectName||"mon-site"));
    const language=String(body.language||"français").slice(0,40);
    const type=String(body.type||"Site vitrine").slice(0,60);
    const files=await generate(prompt,language,type);
    const result=await deploy(name,files);
    return reply({ok:true,...result});
  } catch(e) {
    console.error(e);
    return reply({error:e instanceof Error?e.message:"Erreur serveur."},500);
  }
});
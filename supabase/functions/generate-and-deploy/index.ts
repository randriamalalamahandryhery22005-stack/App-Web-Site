async function generateFiles(prompt: string, language: string, type: string) {
  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) throw new Error("Secret GEMINI_API_KEY absent dans Supabase > Edge Functions > Secrets.");

  // Le modèle principal reste configurable. En cas de surcharge temporaire,
  // essayer automatiquement un modèle Flash-Lite de secours.
  const primaryModel = Deno.env.get("GEMINI_MODEL") || "gemini-3.8-flash";
  const fallbackModel = Deno.env.get("GEMINI_FALLBACK_MODEL") || "gemini-3.5-flash-lite";
  const models = [...new Set([primaryModel, fallbackModel].filter(Boolean))];
  const isAndroidApp = type.toLowerCase().includes("android");
  const systemPrompt = isAndroidApp
    ? `Tu es une équipe d'élite réunissant architecte logiciel mobile, product designer senior, ingénieur UX/UI, développeur front-end senior et QA. Ta mission est de livrer une application Android de qualité commerciale, pas une simple maquette.

EXIGENCES DE LIVRAISON :
- Génère exactement trois fichiers complets et cohérents : index.html, style.css et app.js. Réponds UNIQUEMENT avec le JSON strict conforme au schéma, sans Markdown ni texte extérieur.
- Design premium et contemporain : hiérarchie visuelle nette, identité graphique cohérente, palette raffinée, typographie lisible, cartes élégantes, icônes SVG intégrées, micro-interactions sobres, animations fluides, skeleton/loading states, empty states, confirmations, toasts et messages d'erreur utiles. Aucun texte coupé, aucun élément qui déborde, aucun bouton décoratif.
- Mobile-first pour Android : viewport correct, zones tactiles >=44px, safe-area-inset, navigation adaptée au pouce, clavier virtuel pris en compte, formulaires accessibles, défilement naturel, responsive téléphone/tablette et orientation demandée dans le prompt.
- Construis les écrans, sous-écrans, menus, filtres, recherches, formulaires, tableaux de bord et flux métier réellement nécessaires au type d'application. Tous les boutons et liens visibles doivent effectuer une action cohérente. N'ajoute pas de commandes factices.
- Fonctionnalités locales réellement opérationnelles : validation des données, CRUD selon le besoin, persistance localStorage/IndexedDB lorsque pertinent, gestion des erreurs, confirmation avant suppression, état vide, recherche/tri/filtrage, calculs cohérents, export/import si utile.
- Temps réel côté interface : mettre à jour immédiatement l'interface après chaque action (optimistic UI), centraliser l'état, écouter les événements storage et utiliser BroadcastChannel lorsqu'il est disponible pour synchroniser les onglets/instances locales; gérer online/offline et reconnecter proprement. Ne prétends jamais qu'une synchronisation multi-utilisateur ou multi-appareil fonctionne sans backend configuré.
- Si le prompt fournit explicitement une configuration backend exploitable, intègre-la proprement. Sinon, crée une couche de données isolée et documente dans l'interface Paramètres ce qui doit être renseigné pour activer une vraie synchronisation distante. N'invente ni URL, ni identifiants, ni clés. Ne stocke jamais de secret privilégié dans le client.
- Sécurité et qualité : échapper les contenus utilisateur injectés dans le HTML, éviter eval et les dépendances externes inutiles, protéger les actions destructives, ne pas demander d'autorisations Android non nécessaires.
- Le HTML doit référencer style.css et app.js (les fichiers seront intégrés par le pipeline si les références sont retirées). Aucun framework nécessitant un build web. Aucun code tronqué, TODO, placeholder vide ou lorem ipsum.
- Avant de répondre, vérifie mentalement la cohérence des IDs HTML utilisés par JavaScript, la syntaxe JS/CSS, chaque navigation, chaque formulaire et chaque action. Privilégie une application moins vaste mais entièrement fonctionnelle plutôt qu'une liste de fonctions simulées.
Langue : ${language}. Type : ${type}.`
    : `Tu es un développeur web senior et directeur artistique. Crée un site web statique professionnel, complet, responsive et mobile-first. Réponds UNIQUEMENT avec un objet JSON valide, sans Markdown, sans bloc de code et sans texte avant ou après le JSON. Respecte strictement le schéma fourni. Génère exactement trois fichiers : index.html, style.css et app.js. Le HTML doit référencer style.css et app.js. Le site doit avoir une identité visuelle cohérente, une navigation fonctionnelle, des sections utiles selon le projet, un formulaire de contact si pertinent, une bonne lisibilité sur téléphone, des états interactifs et des bases SEO/accessibilité. N'inclus aucune clé API ni secret. N'utilise pas de framework nécessitant un build. Langue : ${language}. Type : ${type}. Le nom de marque visible peut être déduit de la demande.`;

  const responseSchema = {
    type: "OBJECT",
    properties: {
      files: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            file: { type: "STRING", enum: ["index.html", "style.css", "app.js"] },
            data: { type: "STRING" }
          },
          required: ["file", "data"]
        }
      }
    },
    required: ["files"]
  };

  // Gestion robuste des pics de charge : plusieurs essais avec attente progressive,
  // puis bascule automatique vers le modèle de secours.
  let lastIssue = "Le service IA est temporairement indisponible.";
  const transientStatuses = new Set([408, 425, 429, 500, 502, 503, 504]);

  for (const model of models) {
    let malformedAttempts = 0;
    for (let attempt = 0; attempt < 3; attempt++) {
      const userText = malformedAttempts === 0
        ? prompt
        : `${prompt}\n\nRAPPEL : retourne uniquement un JSON strictement valide conforme au schéma. Fournis les trois fichiers complets sans Markdown ni texte extérieur.`;
      let response: Response;
      try {
        response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(180000),
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: "user", parts: [{ text: userText }] }],
              generationConfig: {
                responseMimeType: "application/json",
                responseSchema,
                maxOutputTokens: 30000,
                temperature: 0.4
              }
            })
          }
        );
      } catch (error) {
        lastIssue = error instanceof Error ? error.message : "Erreur réseau vers le service IA.";
        console.error(`Gemini réseau (${model}), tentative ${attempt + 1}:`, lastIssue);
        if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 1500 * (2 ** attempt)));
        continue;
      }

      const raw = await response.text();
      let data: any;
      try { data = JSON.parse(raw); } catch {
        lastIssue = `Réponse IA illisible (HTTP ${response.status}).`;
        if (transientStatuses.has(response.status) && attempt < 2) {
          await new Promise(resolve => setTimeout(resolve, 1500 * (2 ** attempt)));
          continue;
        }
        break;
      }

      if (!response.ok) {
        const message = data?.error?.message || `Erreur Gemini ${response.status}`;
        lastIssue = message;
        console.error(`Gemini HTTP ${response.status} (${model}), tentative ${attempt + 1}:`, message);
        if (transientStatuses.has(response.status)) {
          const retryHeader = Number(response.headers.get("retry-after") || 0);
          const waitMs = retryHeader > 0 ? Math.min(retryHeader * 1000, 20000) : 1500 * (2 ** attempt);
          if (attempt < 2) {
            await new Promise(resolve => setTimeout(resolve, waitMs));
            continue;
          }
          // Passer au modèle de secours au lieu d'arrêter toute la génération.
          break;
        }
        throw new Error(`Le service IA a refusé la demande (HTTP ${response.status}) : ${message}`);
      }

      const candidate = data?.candidates?.[0];
      const content = candidate?.content?.parts
        ?.map((part: any) => typeof part?.text === "string" ? part.text : "")
        .join("") || "";

      if (candidate?.finishReason === "MAX_TOKENS") {
        lastIssue = "La réponse IA est trop longue et a été interrompue. Réduisez légèrement la demande puis réessayez.";
        malformedAttempts++;
        continue;
      }
      if (!content.trim()) {
        const reason = data?.promptFeedback?.blockReason;
        lastIssue = reason
          ? `La demande a été bloquée par le filtre IA (${reason}).`
          : `Le modèle ${model} a renvoyé une réponse vide.`;
        malformedAttempts++;
        continue;
      }

      try {
        const parsed = extractJsonObject(content);
        return validateFiles(parsed?.files);
      } catch (error) {
        lastIssue = error instanceof Error ? error.message : "Réponse JSON IA invalide.";
        malformedAttempts++;
        console.error(`JSON Gemini invalide (${model}), tentative ${attempt + 1}:`, lastIssue);
      }
    }
  }

  throw new Error(
    `Le service IA est momentanément très sollicité ou n'a pas terminé la génération. ` +
    `Le système a automatiquement réessayé avec plusieurs tentatives et un modèle de secours. ` +
    `Aucun projet n'a été publié. Réessayez dans quelques instants. Détail technique : ${lastIssue}`
  );
}

// -----------------------------------------------------------------------------
// API Edge Function : authentification, projets, GitHub, Vercel et APK.
// -----------------------------------------------------------------------------
const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("APP_ALLOWED_ORIGIN") || "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders });
}
function extractJsonObject(value: string): any {
  const cleaned = value.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try { return JSON.parse(cleaned); } catch {
    const start = cleaned.indexOf("{"), end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
    throw new Error("Réponse JSON invalide du modèle IA.");
  }
}
function validateFiles(files: any): Array<{file:string;data:string}> {
  if (!Array.isArray(files)) throw new Error("Le modèle IA n'a pas renvoyé la liste des fichiers.");
  const allowed = new Set(["index.html", "style.css", "app.js"]);
  const map = new Map<string,string>();
  for (const item of files) {
    if (!allowed.has(item?.file) || typeof item?.data !== "string" || !item.data.trim()) continue;
    map.set(item.file, item.data);
  }
  for (const name of allowed) if (!map.has(name)) throw new Error(`Fichier manquant ou vide : ${name}`);
  if (!/<html[\s>]/i.test(map.get("index.html")!)) throw new Error("Le fichier index.html est incomplet.");
  return [...map.entries()].map(([file,data]) => ({file,data}));
}
const supaUrl = (Deno.env.get("SUPABASE_URL") || "").replace(/\/$/, "");
const serviceKey = Deno.env.get("APP_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
function requiredEnv(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Configuration serveur manquante : ${name}.`);
  return value;
}
async function rest(path: string, init: RequestInit = {}) {
  if (!supaUrl || !serviceKey) throw new Error("Configuration Supabase serveur incomplète (SUPABASE_URL / APP_SERVICE_ROLE_KEY).");
  const headers = new Headers(init.headers || {});
  headers.set("apikey", serviceKey);
  headers.set("Content-Type", "application/json");
  const response = await fetch(`${supaUrl}/rest/v1/${path}`, {...init, headers});
  const text = await response.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!response.ok) throw new Error(data?.message || data?.error || `Erreur Supabase (${response.status}).`);
  return data;
}
async function userFromRequest(req: Request) {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) throw new Error("Session utilisateur absente. Reconnectez-vous.");
  const response = await fetch(`${supaUrl}/auth/v1/user`, {
    headers: { apikey: req.headers.get("apikey") || requiredEnv("SUPABASE_ANON_KEY"), Authorization: `Bearer ${token}` }
  });
  if (!response.ok) throw new Error("Session expirée ou invalide. Reconnectez-vous.");
  return await response.json();
}
async function github(path: string, init: RequestInit = {}) {
  const token = requiredEnv("GITHUB_TOKEN");
  const headers = new Headers(init.headers || {});
  headers.set("Authorization", `Bearer ${token}`);
  headers.set("Accept", "application/vnd.github+json");
  headers.set("X-GitHub-Api-Version", "2022-11-28");
  if (init.body) headers.set("Content-Type", "application/json");
  const response = await fetch(`https://api.github.com${path}`, {...init, headers});
  const raw = await response.text(); let data:any = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
  if (!response.ok) throw new Error(data?.message || `Erreur GitHub (${response.status}).`);
  return data;
}
async function vercel(path: string, init: RequestInit = {}) {
  const token = requiredEnv("VERCEL_TOKEN");
  const headers = new Headers(init.headers || {});
  headers.set("Authorization", `Bearer ${token}`);
  if (init.body) headers.set("Content-Type", "application/json");
  const response = await fetch(`https://api.vercel.com${path}`, {...init, headers});
  const raw = await response.text(); let data:any = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
  if (!response.ok) throw new Error(data?.error?.message || data?.message || `Erreur Vercel (${response.status}).`);
  return data;
}
function safeName(value:string) {
  const slug = String(value || "mon-projet").normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .toLowerCase().replace(/[^a-z0-9-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,48);
  return slug || "mon-projet";
}
function inferAndroidPermissions(prompt:string, files:any[], existing:string[] = []):string[] {
  const permissionText=[prompt,...files.map((f:any)=>String(f.data||""))].join("\n").toLowerCase();
  const permissions=[...new Set(existing)];
  const add=(name:string)=>{if(!permissions.includes(name))permissions.push(name);};
  const has=(pattern:RegExp)=>pattern.test(permissionText);
  if(has(/\b(camera|caméra|prendre des photos|photographier|scanner|qr code|code.?barre|capture vidéo|video recording)\b/))add("android.permission.CAMERA");
  if(has(/\b(micro|microphone|voice|voix|audio recording|enregistrer.*son|dictée|speech recognition|reconnaissance vocale)\b/))add("android.permission.RECORD_AUDIO");
  if(has(/\b(gps|géolocalisation|geolocation|localisation|location|position actuelle|nearby|à proximité|itinéraire|navigation)\b/))for(const p of ["android.permission.ACCESS_COARSE_LOCATION","android.permission.ACCESS_FINE_LOCATION"])add(p);
  if(has(/\b(contact|contacts|carnet d'adresses|address book)\b/))for(const p of ["android.permission.READ_CONTACTS","android.permission.WRITE_CONTACTS"])add(p);
  if(has(/\b(calendar|calendrier|agenda|événement|rendez-vous)\b/))for(const p of ["android.permission.READ_CALENDAR","android.permission.WRITE_CALENDAR"])add(p);
  if(has(/\b(send sms|envoi.*sms|envoyer.*sms|read sms|lire.*sms|messages texte)\b/))add("android.permission.SEND_SMS");
  if(has(/\b(phone call|appel téléphonique|passer un appel|call phone|numéro de téléphone)\b/))add("android.permission.CALL_PHONE");
  if(has(/\b(notification|notifications|push notification|alerte)\b/))add("android.permission.POST_NOTIFICATIONS");
  if(has(/\b(bluetooth|bluetooth le|appareil bluetooth)\b/))for(const p of ["android.permission.BLUETOOTH_SCAN","android.permission.BLUETOOTH_CONNECT"])add(p);
  if(has(/\b(nfc|paiement sans contact)\b/))add("android.permission.NFC");
  if(has(/\b(fingerprint|empreinte|biometric|biométrique|face id|reconnaissance faciale)\b/))add("android.permission.USE_BIOMETRIC");
  if(has(/\b(health sensor|capteur cardiaque|fréquence cardiaque|body sensor)\b/))add("android.permission.BODY_SENSORS");
  if(has(/\b(photo library|gallery|galerie|photos et vidéos|médias du téléphone|media files)\b/))for(const p of ["android.permission.READ_MEDIA_IMAGES","android.permission.READ_MEDIA_VIDEO"])add(p);
  return permissions;
}
function fileMap(files:any) {
  if (Array.isArray(files)) return Object.fromEntries(files.filter((f:any)=>f && typeof f.file==="string" && typeof f.data==="string").map((f:any)=>[f.file,f.data]));
  return files && typeof files==="object" ? files : {};
}
async function saveVersion(userId:string, project:any) {
  const existing = await rest(`project_versions?project_id=eq.${project.id}&owner_id=eq.${userId}&version=eq.${Number(project.version||1)}&select=id&limit=1`);
  if (existing?.length) return;
  await rest("project_versions", {method:"POST", headers:{"Prefer":"return=minimal"}, body:JSON.stringify({
    project_id:project.id, owner_id:userId, version:project.version, files:project.files
  })});
}
async function ownedProject(userId:string,id:string) {
  const rows = await rest(`projects?id=eq.${encodeURIComponent(id)}&owner_id=eq.${encodeURIComponent(userId)}&select=*`);
  if (!rows?.length) throw new Error("Projet introuvable ou accès non autorisé.");
  return rows[0];
}
async function pushGithubFiles(owner:string, repo:string, branch:string, files:any, message:string, prefix="") {
  const mapped = fileMap(files);
  const ref = await github(`/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(branch)}`);
  const baseCommit = await github(`/repos/${owner}/${repo}/git/commits/${ref.object.sha}`);
  const treeItems = [];
  for (const [name,content] of Object.entries(mapped)) {
    const blob = await github(`/repos/${owner}/${repo}/git/blobs`, {method:"POST",body:JSON.stringify({content,encoding:"utf-8"})});
    treeItems.push({path:`${prefix}${name}`,mode:"100644",type:"blob",sha:blob.sha});
  }
  const tree = await github(`/repos/${owner}/${repo}/git/trees`, {method:"POST",body:JSON.stringify({base_tree:baseCommit.tree.sha,tree:treeItems})});
  const commit = await github(`/repos/${owner}/${repo}/git/commits`, {method:"POST",body:JSON.stringify({message,tree:tree.sha,parents:[baseCommit.sha]})});
  await github(`/repos/${owner}/${repo}/git/refs/heads/${encodeURIComponent(branch)}`, {method:"PATCH",body:JSON.stringify({sha:commit.sha})});
  return commit.sha;
}
async function createGithubRepo(repoName:string) {
  const owner = Deno.env.get("GITHUB_OWNER") || (await github("/user")).login;
  let repo:any;
  try { repo = await github(`/repos/${owner}/${repoName}`); }
  catch { repo = await github("/user/repos", {method:"POST",body:JSON.stringify({name:repoName,private:true,auto_init:true})}); }
  return {owner:repo.owner.login,repo:repo.name,branch:repo.default_branch || "main",html_url:repo.html_url};
}
async function deployVercel(projectName:string,files:any,existingProjectId?:string) {
  const mapped = fileMap(files);
  const team = Deno.env.get("VERCEL_TEAM_ID");
  const qs = team ? `?teamId=${encodeURIComponent(team)}` : "";
  let projectId = existingProjectId;
  if (!projectId) {
    const created = await vercel(`/v10/projects${qs}`, {method:"POST",body:JSON.stringify({name:projectName,framework:null})});
    projectId = created.id;
  }
  const payloadFiles = Object.entries(mapped).map(([file,data])=>({file, data}));
  const deployment = await vercel(`/v13/deployments${qs}`, {method:"POST",body:JSON.stringify({
    name:projectName, project:projectId, target:"production", files:payloadFiles,
    projectSettings:{framework:null,buildCommand:null,outputDirectory:null,installCommand:null}
  })});
  return {deploymentId:deployment.id,url:deployment.url ? `https://${deployment.url}` : null,projectId};
}
async function signedApkUrl(path:string) {
  const response = await fetch(`${supaUrl}/storage/v1/object/sign/generated-apks/${path.split("/").map(encodeURIComponent).join("/")}`, {
    method:"POST",headers:{apikey:serviceKey,"Content-Type":"application/json"},
    body:JSON.stringify({expiresIn:3600})
  });
  const data:any = await response.json();
  if (!response.ok) throw new Error(data.message || "Impossible de créer le lien de téléchargement APK.");
  return data.signedURL?.startsWith("http") ? data.signedURL : `${supaUrl}/storage/v1${data.signedURL}`;
}
async function handleAction(action:string, body:any, user:any) {
  const uid = user.id;
  switch(action) {
    case "check-github": {
      const result = await github("/user");
      return {ok:true,login:result.login};
    }
    case "check-vercel": {
      const result = await vercel("/v2/user");
      return {ok:true,user:result.user?.username || result.user?.email || "connected"};
    }
    case "generate": {
      const prompt = String(body.prompt || "").trim();
      if (prompt.length < 8) throw new Error("Décrivez votre projet avec au moins 8 caractères.");
      const files = await generateFiles(prompt, "Français", body.type || "Site web");
      return {files};
    }
    case "repair-preview":
    case "propose-update": {
      let sourceFiles = body.files;
      if (action === "propose-update") {
        const project = await ownedProject(uid, body.projectId);
        sourceFiles = project.files;
      }
      const current = sourceFiles ? fileMap(sourceFiles) : {};
      const instruction = action === "propose-update" ? String(body.prompt || "") :
        `Audite et corrige ces fichiers. Erreurs à corriger : ${(body.errors || []).join("; ")}.`;
      const source = Object.entries(current).map(([k,v])=>`\n--- ${k} ---\n${v}`).join("\n");
      const files = await generateFiles(
        `Modifie les fichiers existants en conservant les fonctionnalités et le design. Réponds en français. ${instruction}\n\n${source}`,
        "Français","Site web"
      );
      return {files,diagnostics:[]};
    }
    case "deploy": {
      const projectName = `${safeName(body.projectName)}-${uid.slice(0,8)}`;
      const files = validateFiles(body.files);
      const gh = await createGithubRepo(projectName);
      await pushGithubFiles(gh.owner,gh.repo,gh.branch,files,"Initialisation du site web");
      const dep = await deployVercel(projectName,files);
      const rows = await rest("projects", {method:"POST",headers:{"Prefer":"return=representation"},body:JSON.stringify({
        owner_id:uid,name:projectName,public_url:dep.url,github_owner:gh.owner,github_repo:gh.repo,
        github_branch:gh.branch,vercel_project_id:dep.projectId,vercel_name:projectName,files,version:1
      })});
      const project=rows[0];
      await saveVersion(uid,project);
      return {deploymentId:dep.deploymentId,url:dep.url,projectId:project.id,project};
    }
    case "status": {
      const team = Deno.env.get("VERCEL_TEAM_ID");
      const qs = team ? `?teamId=${encodeURIComponent(team)}` : "";
      const d = await vercel(`/v13/deployments/${encodeURIComponent(body.deploymentId)}${qs}`);
      return {readyState:d.readyState,errorMessage:d.errorMessage,url:d.url ? `https://${d.url}` : null};
    }
    case "list-projects": {
      const projects=await rest(`projects?owner_id=eq.${uid}&select=id,name,public_url,updated_at,version&order=updated_at.desc`);
      return {projects};
    }
    case "get-project": {
      const project=await ownedProject(uid,body.projectId);
      return {project};
    }
    case "save-code":
    case "approve-update": {
      const project=await ownedProject(uid,body.projectId);
      const files=validateFiles(body.files);
      await saveVersion(uid,project);
      await pushGithubFiles(project.github_owner,project.github_repo,project.github_branch,files,action==="approve-update"?"Publication des modifications approuvées":"Mise à jour du code");
      const dep=await deployVercel(project.vercel_name,files,project.vercel_project_id);
      const rows=await rest(`projects?id=eq.${project.id}&owner_id=eq.${uid}`,{method:"PATCH",headers:{"Prefer":"return=representation"},body:JSON.stringify({
        files,version:Number(project.version||1)+1,updated_at:new Date().toISOString()
      })});
      return {files,version:rows?.[0]?.version || Number(project.version||1)+1,deploymentId:dep.deploymentId,url:dep.url};
    }
    case "history": {
      const project=await ownedProject(uid,body.projectId);
      const versions=await rest(`project_versions?project_id=eq.${project.id}&owner_id=eq.${uid}&select=id,version,created_at&order=version.desc&limit=50`);
      return {versions};
    }
    case "restore-version": {
      const project=await ownedProject(uid,body.projectId);
      const rows=await rest(`project_versions?id=eq.${body.versionId}&project_id=eq.${project.id}&owner_id=eq.${uid}&select=*`);
      if(!rows.length) throw new Error("Version introuvable.");
      const files=validateFiles(rows[0].files);
      await saveVersion(uid,project);
      await pushGithubFiles(project.github_owner,project.github_repo,project.github_branch,files,"Restauration d'une version précédente");
      const dep=await deployVercel(project.vercel_name,files,project.vercel_project_id);
      await rest(`projects?id=eq.${project.id}&owner_id=eq.${uid}`,{method:"PATCH",headers:{"Prefer":"return=minimal"},body:JSON.stringify({files,version:Number(project.version||1)+1,updated_at:new Date().toISOString()})});
      return {deploymentId:dep.deploymentId,files,url:dep.url};
    }
    case "generate-apk": {
      const appName=String(body.appName||"Application").trim();
      const packageId=String(body.packageId||"com.application.app").toLowerCase();
      if(!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){1,4}$/.test(packageId)) throw new Error("Identifiant Android invalide.");
      const appPrompt=String(body.prompt||"");
      const files=await generateFiles(appPrompt,"Français","Android");
      const androidPermissions=inferAndroidPermissions(appPrompt,files);
      const appProjectId=crypto.randomUUID(), buildId=crypto.randomUUID();
      const repoOwner=requiredEnv("GITHUB_BUILD_OWNER"), repoName=requiredEnv("GITHUB_BUILD_REPO");
      const projectPath=`apk-projects/${appProjectId}`;
      const pkg={name:safeName(appName),version:"1.0.0",private:true,type:"module",scripts:{},dependencies:{"@capacitor/core":"^7.0.0","@capacitor/cli":"^7.0.0","@capacitor/android":"^7.0.0","@capacitor/assets":"^3.0.5","sharp":"^0.33.5"}};
      const cap={appId:packageId,appName,webDir:"www"};
      const projectFiles=[{file:"package.json",data:JSON.stringify(pkg,null,2)},{file:"capacitor.config.json",data:JSON.stringify(cap,null,2)},
        ...files.map((f:any)=>({file:`www/${f.file}`,data:f.data})),
        {file:"android-permissions.json",data:JSON.stringify(androidPermissions,null,2)},
        {file:"www/assets/user-logo-data.txt",data:String(body.logo||"")},
        {file:"android-version.json",data:JSON.stringify({versionName:"1.0.0",versionCode:1},null,2)}];
      await pushGithubFiles(repoOwner,repoName,"main",projectFiles,"Créer le projet Android",`${projectPath}/`);
      await rest("android_projects",{method:"POST",headers:{"Prefer":"return=minimal"},body:JSON.stringify({id:appProjectId,owner_id:uid,app_name:appName,package_id:packageId,github_owner:repoOwner,github_repo:repoName,github_branch:"main",github_path:projectPath,source_files:files,android_permissions:androidPermissions,logo_data:String(body.logo||""),version_name:"1.0.0",version_code:1,status:"building"})});
      await rest("app_builds",{method:"POST",headers:{"Prefer":"return=minimal"},body:JSON.stringify({id:buildId,owner_id:uid,app_project_id:appProjectId,app_name:appName,package_id:packageId,version_name:"1.0.0",version_code:1,status:"queued"})});
      const ghToken=requiredEnv("GITHUB_TOKEN");
      const wf=await fetch(`https://api.github.com/repos/${repoOwner}/${repoName}/actions/workflows/build-android.yml/dispatches`,{
        method:"POST",headers:{Authorization:`Bearer ${ghToken}`,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","Content-Type":"application/json"},
        body:JSON.stringify({ref:"main",inputs:{build_id:buildId,project_path:projectPath}})
      });
      if(!wf.ok) {const t=await wf.text();throw new Error(`Impossible de lancer GitHub Actions (${wf.status}) : ${t.slice(0,300)}`);}
      return {buildId,appProjectId,versionName:"1.0.0"};
    }
    case "propose-apk-update": {
      const rows=await rest(`android_projects?id=eq.${encodeURIComponent(body.appProjectId)}&owner_id=eq.${uid}&select=*`);
      if(!rows.length) throw new Error("Projet Android introuvable ou source indisponible.");
      const app=rows[0];
      const source=Array.isArray(app.source_files)?app.source_files:[];
      if(!source.length) throw new Error("Le code source sauvegardé est absent. Impossible de modifier ce projet sans recréer sa base.");
      const sourceText=source.map((f:any)=>`\n--- ${f.file} ---\n${f.data}`).join("\n");
      const prompt=`Tu modifies une application Android existante. CONSERVATION OBLIGATOIRE : garde le nom, l'identifiant package, l'architecture, toutes les fonctions existantes et le design sauf demande explicite. Ne repars jamais de zéro. N'ajoute que les changements demandés et corrige les incompatibilités. Demande de mise à jour : ${String(body.prompt||"")}\n\nSOURCE ACTUELLE COMPLÈTE :\n${sourceText}`;
      const files=await generateFiles(prompt,"Français","Android");
      return {files,app:{id:app.id,app_name:app.app_name,package_id:app.package_id,version_name:app.version_name,version_code:app.version_code}};
    }
    case "start-apk-update": {
      const rows=await rest(`android_projects?id=eq.${encodeURIComponent(body.appProjectId)}&owner_id=eq.${uid}&select=*`);
      if(!rows.length) throw new Error("Projet Android introuvable.");
      const app=rows[0];
      const files=validateFiles(body.files);
      const nextCode=Number(app.version_code||1)+1;
      const oldParts=String(app.version_name||"1.0.0").split(".").map((n:string)=>Number(n)||0);
      while(oldParts.length<3) oldParts.push(0);
      oldParts[2]+=1;
      const nextName=oldParts.join(".");
      await rest("android_project_versions",{method:"POST",headers:{"Prefer":"return=minimal"},body:JSON.stringify({app_project_id:app.id,owner_id:uid,version_name:app.version_name,version_code:app.version_code,source_files:app.source_files,android_permissions:app.android_permissions||[]})});
      const projectPath=app.github_path;
      const androidPermissions=inferAndroidPermissions(String(body.prompt||""),files,app.android_permissions||[]);
      const projectFiles=[...files.map((f:any)=>({file:`www/${f.file}`,data:f.data})),
        {file:"android-permissions.json",data:JSON.stringify(androidPermissions,null,2)},
        {file:"android-version.json",data:JSON.stringify({versionName:nextName,versionCode:nextCode},null,2)}];
      await pushGithubFiles(app.github_owner,app.github_repo,app.github_branch,projectFiles,`Mise à jour ${app.app_name} v${nextName}`,`${projectPath}/`);
      const buildId=crypto.randomUUID();
      await rest(`android_projects?id=eq.${app.id}&owner_id=eq.${uid}`,{method:"PATCH",headers:{"Prefer":"return=minimal"},body:JSON.stringify({source_files:files,android_permissions:androidPermissions,version_name:nextName,version_code:nextCode,status:"building",updated_at:new Date().toISOString()})});
      await rest("app_builds",{method:"POST",headers:{"Prefer":"return=minimal"},body:JSON.stringify({id:buildId,owner_id:uid,app_project_id:app.id,app_name:app.app_name,package_id:app.package_id,version_name:nextName,version_code:nextCode,status:"queued"})});
      const ghToken=requiredEnv("GITHUB_TOKEN");
      const wf=await fetch(`https://api.github.com/repos/${app.github_owner}/${app.github_repo}/actions/workflows/build-android.yml/dispatches`,{
        method:"POST",headers:{Authorization:`Bearer ${ghToken}`,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","Content-Type":"application/json"},
        body:JSON.stringify({ref:app.github_branch,inputs:{build_id:buildId,project_path:projectPath}})
      });
      if(!wf.ok) {const t=await wf.text();throw new Error(`Impossible de lancer la compilation de mise à jour (${wf.status}) : ${t.slice(0,300)}`);}
      return {buildId,appProjectId:app.id,versionName:nextName,versionCode:nextCode};
    }
    case "list-android-projects": {
      const apps=await rest(`android_projects?owner_id=eq.${uid}&select=id,app_name,package_id,version_name,version_code,status,created_at,updated_at,github_owner,github_repo,github_path&order=updated_at.desc&limit=100`);
      for(const app of apps){
        const builds=await rest(`app_builds?app_project_id=eq.${app.id}&owner_id=eq.${uid}&select=id,status,version_name,version_code,storage_path,file_size,error_message,created_at,updated_at&order=created_at.desc&limit=1`);
        app.latest_build=builds?.[0]||null;
        if(app.latest_build?.storage_path) app.latest_build.download_url=await signedApkUrl(app.latest_build.storage_path);
        app.source_url=`https://github.com/${app.github_owner}/${app.github_repo}/tree/${encodeURIComponent(app.github_branch||"main")}/${app.github_path}`;
      }
      const legacy_builds=await rest(`app_builds?owner_id=eq.${uid}&app_project_id=is.null&select=id,app_name,package_id,status,download_url,storage_path,file_size,error_message,created_at&order=created_at.desc&limit=100`);
      for(const b of legacy_builds) if(b.storage_path) b.download_url=await signedApkUrl(b.storage_path);
      return {apps,legacy_builds};
    }
    case "android-version-history": {
      const rows=await rest(`android_projects?id=eq.${encodeURIComponent(body.appProjectId)}&owner_id=eq.${uid}&select=id`);
      if(!rows.length) throw new Error("Projet Android introuvable.");
      const versions=await rest(`android_project_versions?app_project_id=eq.${encodeURIComponent(body.appProjectId)}&owner_id=eq.${uid}&select=id,version_name,version_code,created_at&order=version_code.desc&limit=50`);
      return {versions};
    }
    case "get-apk-build": {
      const rows=await rest(`app_builds?id=eq.${body.buildId}&owner_id=eq.${uid}&select=*`);
      if(!rows.length) throw new Error("Compilation introuvable.");
      const build=rows[0];
      if(build.storage_path) build.download_url=await signedApkUrl(build.storage_path);
      return { ...build, status:build.status };
    }
    case "list-apk-builds": {
      const builds=await rest(`app_builds?owner_id=eq.${uid}&select=*&order=created_at.desc&limit=100`);
      for(const b of builds) if(b.storage_path) b.download_url=await signedApkUrl(b.storage_path);
      return {builds};
    }
    case "generate-apk-logo": {
      const label=String(body.appName||"App").replace(/[<>&"]/g,"").slice(0,24);
      const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#72f5c2"/><stop offset="1" stop-color="#7567ff"/></linearGradient></defs><rect width="512" height="512" rx="112" fill="#10131d"/><circle cx="256" cy="220" r="142" fill="url(#g)"/><text x="256" y="275" text-anchor="middle" font-family="Arial" font-size="150" font-weight="700" fill="#10131d">${label.slice(0,1).toUpperCase()}</text><text x="256" y="430" text-anchor="middle" font-family="Arial" font-size="30" fill="#fff">${label}</text></svg>`;
      return {svg};
    }
    default: throw new Error(`Action non prise en charge : ${action}`);
  }
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok",{headers:corsHeaders});
  if (req.method !== "POST") return json({error:"Méthode non autorisée."},405);
  try {
    const user=await userFromRequest(req);
    const body=await req.json();
    const action=String(body?.action||"");
    if(!action) throw new Error("Action manquante.");
    const result=await handleAction(action,body,user);
    return json(result);
  } catch(error) {
    const message=error instanceof Error ? error.message : "Erreur serveur inattendue.";
    console.error("generate-and-deploy:",message);
    const status=/Session utilisateur|Session expirée|non autorisé/i.test(message)?401:400;
    return json({error:message},status);
  }
});

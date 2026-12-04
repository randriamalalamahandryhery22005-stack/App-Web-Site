import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-api-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400"
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
}

function slugify(value: string) {
  return value.toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "mon-site";
}

function androidPackageId(value: string) {
  let part = value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  if (!part) part = 'application';
  if (!/^[a-z]/.test(part)) part = `app${part}`;
  return `com.${part.slice(0, 45)}.app`;
}

function getTeamQuery() {
  const teamId = Deno.env.get("VERCEL_TEAM_ID");
  return teamId ? `?teamId=${encodeURIComponent(teamId)}` : "";
}

function extractJsonObject(text: string): any {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  try { return JSON.parse(cleaned); } catch { /* Try to isolate the JSON object below. */ }

  // Some model responses contain a short preamble or trailing text. Extract the
  // first complete object while respecting braces inside quoted strings.
  const first = cleaned.indexOf("{");
  if (first < 0) throw new Error("Aucun objet JSON trouvé dans la réponse Gemini.");
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = first; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        const candidate = cleaned.slice(first, i + 1);
        try { return JSON.parse(candidate); } catch {
          // A trailing comma is a common minor formatting error.
          return JSON.parse(candidate.replace(/,\s*([}\]])/g, "$1"));
        }
      }
    }
  }
  throw new Error("La réponse JSON Gemini semble incomplète ou tronquée.");
}

async function generateFiles(prompt: string, language: string, type: string) {
  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) throw new Error("Secret GEMINI_API_KEY absent dans Supabase > Edge Functions > Secrets.");

  const model = Deno.env.get("GEMINI_MODEL") || "gemini-3.8-flash";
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

  // Retry once with an explicit JSON-only correction instruction. This handles
  // occasional malformed model output without asking the user to retry manually.
  let lastIssue = "Réponse Gemini invalide.";
  for (let attempt = 0; attempt < 2; attempt++) {
    const userText = attempt === 0
      ? prompt
      : `${prompt}\n\nRAPPEL IMPÉRATIF : ta réponse précédente n'était pas un JSON exploitable. Recommence et retourne uniquement un JSON strictement valide conforme au schéma. N'ajoute aucun commentaire, Markdown ou texte hors JSON. Réduis légèrement le contenu si nécessaire pour terminer les trois fichiers.`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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

    const raw = await response.text();
    let data: any;
    try { data = JSON.parse(raw); } catch {
      throw new Error(`Réponse Gemini illisible (${response.status}).`);
    }
    if (!response.ok) {
      const message = data?.error?.message || `Erreur Gemini ${response.status}`;
      throw new Error(message);
    }

    const candidate = data?.candidates?.[0];
    const content = candidate?.content?.parts
      ?.map((part: any) => typeof part?.text === "string" ? part.text : "")
      .join("") || "";

    if (candidate?.finishReason === "MAX_TOKENS") {
      lastIssue = "Gemini a tronqué la génération (MAX_TOKENS). Réduisez la demande ou augmentez la limite de sortie.";
      console.error("Gemini MAX_TOKENS, tentative:", attempt + 1);
      continue;
    }
    if (!content.trim()) {
      const reason = data?.promptFeedback?.blockReason;
      lastIssue = reason
        ? `Gemini a bloqué la demande (${reason}).`
        : `Gemini a retourné une réponse vide${candidate?.finishReason ? ` (${candidate.finishReason})` : ""}.`;
      console.error(lastIssue);
      continue;
    }

    try {
      const parsed = extractJsonObject(content);
      return validateFiles(parsed?.files);
    } catch (error) {
      lastIssue = error instanceof Error ? error.message : "JSON Gemini invalide.";
      console.error("JSON Gemini invalide, tentative:", attempt + 1, "finishReason:", candidate?.finishReason, "détail:", lastIssue, "longueur:", content.length, "début:", content.slice(0, 1200));
    }
  }

  throw new Error(`[GEMINI_JSON_FIX_V2] ${lastIssue} Gemini n'a pas fourni les trois fichiers dans un JSON valide après deux tentatives. Ouvrez Supabase > Edge Functions > generate-and-deploy > Logs. Si ce marqueur n'apparaît pas dans l'erreur, la nouvelle Edge Function n'a pas été déployée.`);
}

function validateFiles(input: any) {
  const allowed = ["index.html", "style.css", "app.js"];
  if (!Array.isArray(input)) throw new Error("L'IA n'a pas retourné la liste des fichiers.");
  const files: { file: string; data: string }[] = [];
  for (const name of allowed) {
    const found = input.find((item: any) => item?.file === name && typeof item?.data === "string");
    if (!found) throw new Error(`Fichier requis manquant : ${name}`);
    if (found.data.length > 900_000) throw new Error(`Le fichier ${name} est trop volumineux.`);
    files.push({ file: name, data: found.data });
  }
  const total = files.reduce((sum, file) => sum + new TextEncoder().encode(file.data).byteLength, 0);
  if (total > 2_000_000) throw new Error("Le site généré est trop volumineux. Simplifiez la demande et réessayez.");
  return files;
}

function base64EncodeUtf8(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function githubRequest(path: string, token: string, init: RequestInit = {}) {
  const response = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      "Authorization": `Bearer ${token}`,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      ...(init.headers || {})
    }
  });
  const raw = await response.text();
  let data: any = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch { /* keep empty response */ }
  if (!response.ok) {
    const detail = data?.message || raw.slice(0, 500) || `GitHub HTTP ${response.status}`;
    const accepted = response.headers.get("x-accepted-github-permissions") || "";
    let hint = "";
    if (response.status === 403 && /Resource not accessible by personal access token|Resource not accessible by integration/i.test(detail)) {
      if (/\/user\/repos/.test(path)) hint = " Autorisation requise pour créer un dépôt : Repository creation (write) ou Administration (write), avec accès au compte propriétaire.";
      else if (/\/contents\//.test(path)) hint = " Autorisation requise sur le dépôt cible : Contents (read and write). Vérifiez aussi que ce dépôt est sélectionné dans le PAT.";
      else if (/\/actions\/workflows\/.+\/dispatches/.test(path)) hint = " Autorisation requise sur le dépôt source : Actions (read and write). Le workflow doit être actif et accepter workflow_dispatch.";
      else hint = " Vérifiez les permissions du PAT et son accès au dépôt ciblé.";
      if (accepted) hint += ` Permissions indiquées par GitHub : ${accepted}.`;
      hint += " Après modification des permissions, régénérez le token si nécessaire puis remplacez GITHUB_TOKEN dans Supabase > Edge Functions > Secrets.";
    }
    throw new Error(`GitHub (${response.status}) : ${detail}${hint}`);
  }
  return data;
}

async function createGithubRepository(projectName: string, inputFiles: any[]) {
  const token = Deno.env.get("GITHUB_TOKEN");
  if (!token) throw new Error("Secret GITHUB_TOKEN absent. Ajoutez un Personal Access Token GitHub avec les droits de création de dépôt et Contents: Read and write dans Supabase > Edge Functions > Secrets.");

  const user = await githubRequest("/user", token);
  const owner = String(user?.login || "");
  if (!owner) throw new Error("Impossible d'identifier le compte GitHub lié au GITHUB_TOKEN.");

  const random = Array.from(crypto.getRandomValues(new Uint8Array(3)))
    .map((byte) => byte.toString(16).padStart(2, "0")).join("");
  const repoName = `${projectName}-${random}`.slice(0, 95);
  const repo = await githubRequest("/user/repos", token, {
    method: "POST",
    body: JSON.stringify({
      name: repoName,
      description: `Site web ${projectName} généré automatiquement`,
      private: true,
      auto_init: true
    })
  });

  const branch = String(repo?.default_branch || "main");
  const files = validateFiles(inputFiles);
  for (const file of files) {
    await githubRequest(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/contents/${encodeURIComponent(file.file)}`, token, {
      method: "PUT",
      body: JSON.stringify({
        message: `Add ${file.file} for ${projectName}`,
        content: base64EncodeUtf8(file.data),
        branch
      })
    });
  }

  console.log("GitHub repository created and files committed:", `${owner}/${repoName}`);
  return {
    owner,
    repo: repoName,
    fullName: `${owner}/${repoName}`,
    htmlUrl: repo.html_url,
    branch
  };
}

async function createVercelProjectFromGithub(projectName: string, github: { fullName: string; repo: string }) {
  const token = Deno.env.get("VERCEL_TOKEN");
  if (!token) throw new Error("Secret VERCEL_TOKEN absent dans Supabase > Edge Functions > Secrets.");
  const teamQuery = getTeamQuery();

  // Keep the requested name; never silently create a differently named project.
  const candidateNames = [projectName];
  let lastStatus = 0;
  let lastDetail = "";

  for (const candidateName of [...new Set(candidateNames)]) {
    const response = await fetch(`https://api.vercel.com/v11/projects${teamQuery}`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        name: candidateName,
        framework: null
      })
    });
    const raw = await response.text();
    let result: any;
    try { result = raw ? JSON.parse(raw) : {}; } catch {
      throw new Error(`Réponse Vercel illisible lors de la création du projet (${response.status}).`);
    }

    if (response.ok) {
      if (!result?.id) throw new Error("Vercel a créé une réponse sans identifiant de projet.");
      console.log("Vercel project connected to GitHub:", result.name, github.fullName, result.id);
      return result;
    }

    lastStatus = response.status;
    lastDetail = result?.error?.message || result?.message || `Erreur Vercel ${response.status}`;
    const isNameConflict = response.status === 409 || /already exists|already in use|name.*taken|project.*exists/i.test(lastDetail);
    if (isNameConflict) {
      throw new Error(`Le nom « ${projectName} » est déjà utilisé dans ce compte Vercel. Choisissez un autre nom puis relancez la publication.`);
    }

    if (response.status === 403 || /permission|create a project|forbidden/i.test(lastDetail)) {
      throw new Error(`Les fichiers sont bien enregistrés dans GitHub (${github.fullName}), mais Vercel refuse de créer le projet : ${lastDetail}. Vérifiez que le VERCEL_TOKEN appartient au bon compte/Team et que ce compte a le droit Create Project. Vérifiez aussi que l'application GitHub de Vercel a accès à ce dépôt privé.`);
    }
    throw new Error(`Vercel (${response.status}) : ${lastDetail}. Vérifiez que l'intégration GitHub de Vercel est installée et autorisée pour le dépôt ${github.fullName}.`);
  }

  throw new Error(`Impossible de créer le projet Vercel (${lastStatus}) : ${lastDetail}. Essayez un autre nom public.`);
}

async function assertVercelProjectNameAvailable(projectName: string) {
  const token = Deno.env.get("VERCEL_TOKEN");
  if (!token) throw new Error("Secret VERCEL_TOKEN absent dans Supabase.");
  const response = await fetch(`https://api.vercel.com/v9/projects/${encodeURIComponent(projectName)}${getTeamQuery()}`, {
    headers: { "Authorization": `Bearer ${token}` }
  });
  if (response.ok) {
    throw new Error(`Le nom « ${projectName} » est déjà utilisé dans ce compte Vercel. Choisissez un autre nom de site.`);
  }
  if (response.status !== 404) {
    const raw = await response.text();
    let detail = raw;
    try { detail = JSON.parse(raw)?.error?.message || JSON.parse(raw)?.message || raw; } catch {}
    throw new Error(`Impossible de vérifier la disponibilité du nom sur Vercel (${response.status}) : ${detail}`);
  }
}

async function uploadAndCreateDeployment(projectName: string, inputFiles: any[]) {
  // Save a private GitHub backup, then create a real production deployment
  // directly via Vercel API (no dependency on Git webhook timing).
  const files = validateFiles(inputFiles);
  await assertVercelProjectNameAvailable(projectName);
  const github = await createGithubRepository(projectName, files);
  const project = await createVercelProjectFromGithub(projectName, github);
  const token = Deno.env.get("VERCEL_TOKEN");
  if (!token) throw new Error("Secret VERCEL_TOKEN absent dans Supabase.");
  const teamQuery = getTeamQuery();
  const deploymentFiles = files.map((file) => ({
    file: file.file,
    data: base64EncodeUtf8(file.data),
    encoding: "base64"
  }));
  const response = await fetch(`https://api.vercel.com/v13/deployments${teamQuery}`, {
    method: "POST",
    headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      name: project.name,
      project: project.id,
      target: "production",
      files: deploymentFiles,
      projectSettings: { framework: null }
    })
  });
  const raw = await response.text();
  let deployment: any;
  try { deployment = raw ? JSON.parse(raw) : {}; } catch {
    throw new Error(`Réponse Vercel illisible pendant le déploiement (${response.status}).`);
  }
  if (!response.ok) {
    const detail = deployment?.error?.message || deployment?.message || `Erreur Vercel ${response.status}`;
    throw new Error(`Le projet Vercel a été créé, mais le déploiement a échoué : ${detail}. Vérifiez les droits Deployments du VERCEL_TOKEN.`);
  }
  if (!deployment?.id) throw new Error("Vercel n'a pas retourné l'identifiant du déploiement.");
  console.log("Vercel production deployment created:", deployment.id, "GitHub backup:", github.fullName);
  return {
    deploymentId: deployment.id,
    projectId: project.id,
    projectName: String(project.name || projectName),
    url: deployment.url ? `https://${String(deployment.url).replace(/^https?:\/\//, "")}` : `https://${project.name}.vercel.app`,
    githubUrl: github.htmlUrl,
    readyState: deployment.readyState || "QUEUED"
  };
}

async function getDeploymentStatus(deploymentId: string) {
  const token = Deno.env.get("VERCEL_TOKEN");
  if (!token) throw new Error("Secret VERCEL_TOKEN absent dans Supabase.");
  if (!deploymentId || !/^[a-zA-Z0-9_-]{5,150}$/.test(deploymentId)) {
    throw new Error("Identifiant de déploiement/projet invalide.");
  }

  const teamQuery = getTeamQuery();
  // deploymentId is the concrete id returned by POST /v13/deployments.
  const response = await fetch(
    `https://api.vercel.com/v13/deployments/${encodeURIComponent(deploymentId)}${teamQuery}`,
    { headers: { "Authorization": `Bearer ${token}` } }
  );
  const raw = await response.text();
  let result: any;
  try { result = JSON.parse(raw); } catch { throw new Error(`Réponse de statut Vercel illisible (${response.status}).`); }
  if (!response.ok) {
    throw new Error(result?.error?.message || `Impossible de vérifier le déploiement (${response.status}).`);
  }
  const readyState = result.readyState || result.status || "BUILDING";
  const aliasUrl = Array.isArray(result.alias) && result.alias.length ? result.alias[0] : null;
  const deploymentUrl = aliasUrl || result.url;
  return {
    readyState,
    url: deploymentUrl ? (String(deploymentUrl).startsWith("http") ? deploymentUrl : `https://${deploymentUrl}`) : null,
    errorMessage: result.errorMessage || result.error?.message || result.error?.msg || null
  };
}


// --- App Web Site Pro: authenticated ownership + project persistence ---
async function requireUser(req: Request) {
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) throw new Error("Connexion requise. Connectez-vous à votre compte.");
  const base = Deno.env.get("SUPABASE_URL") || "https://uhlapuxghvatorchvqen.supabase.co";
  const apiKey = req.headers.get("apikey") || Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";
  const response = await fetch(`${base}/auth/v1/user`, { headers: { Authorization: auth, apikey: apiKey } });
  if (!response.ok) throw new Error("Session invalide ou expirée. Reconnectez-vous.");
  const user = await response.json();
  if (!user?.id) throw new Error("Utilisateur non authentifié.");
  return user;
}
function dbHeaders() { const key = Deno.env.get("APP_SERVICE_ROLE_KEY"); if (!key) throw new Error("Secret APP_SERVICE_ROLE_KEY manquant."); return { apikey:key, "Content-Type":"application/json", Prefer:"return=representation" }; }
async function dbRequest(path:string, init:RequestInit={}) { const base=Deno.env.get("SUPABASE_URL")||"https://uhlapuxghvatorchvqen.supabase.co"; const r=await fetch(`${base}/rest/v1/${path}`,{...init,headers:{...dbHeaders(),...(init.headers||{})}}); const raw=await r.text(); let data:any=null; try{data=raw?JSON.parse(raw):null}catch{} if(!r.ok) throw new Error(data?.message||data?.details||`Supabase Database HTTP ${r.status}: ${raw.slice(0,300)}`); return data; }
async function ownedProject(userId:string, projectId:string) { const rows=await dbRequest(`projects?id=eq.${encodeURIComponent(projectId)}&owner_id=eq.${encodeURIComponent(userId)}&select=*`); if(!rows?.length) throw new Error("Projet introuvable ou vous n'en êtes pas propriétaire."); return rows[0]; }
async function saveVersion(project:any, files:any[], userId:string) { await dbRequest("project_versions",{method:"POST",body:JSON.stringify({project_id:project.id,owner_id:userId,version:project.version||1,files})}); }
async function updateGithubFiles(project:any, files:any[]) { const token=Deno.env.get("GITHUB_TOKEN"); if(!token) throw new Error("GITHUB_TOKEN manquant."); const checked=validateFiles(files); for(const f of checked){ const path=`/repos/${encodeURIComponent(project.github_owner)}/${encodeURIComponent(project.github_repo)}/contents/${encodeURIComponent(f.file)}`; let old:any=null; try{old=await githubRequest(path,token)}catch{} await githubRequest(path,token,{method:"PUT",body:JSON.stringify({message:`Update ${f.file} — App Web Site`,content:base64EncodeUtf8(f.data),branch:project.github_branch||"main",...(old?.sha?{sha:old.sha}:{})})}); } return checked; }
async function deployExistingProject(project:any, files:any[]) { const token=Deno.env.get("VERCEL_TOKEN"); if(!token) throw new Error("VERCEL_TOKEN manquant."); const team=getTeamQuery(); const response=await fetch(`https://api.vercel.com/v13/deployments${team}`,{method:"POST",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},body:JSON.stringify({name:project.vercel_name,project:project.vercel_project_id,target:"production",files:validateFiles(files).map(f=>({file:f.file,data:base64EncodeUtf8(f.data),encoding:"base64"})),projectSettings:{framework:null}})}); const raw=await response.text(); let d:any={};try{d=raw?JSON.parse(raw):{}}catch{} if(!response.ok)throw new Error(d?.error?.message||`Vercel deployment HTTP ${response.status}`); return d; }
function ensureAndroidAssetReferences(input:any[]) {
  const files = validateFiles(input);
  let html = files.find((f:any)=>f.file==="index.html")!.data;
  if (!/href=["'][^"']*style\.css(?:\?[^"']*)?["']/i.test(html)) {
    const link = '<link rel="stylesheet" href="./style.css">';
    html = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${link}</head>`) : `${link}${html}`;
  }
  if (!/src=["'][^"']*app\.js(?:\?[^"']*)?["']/i.test(html)) {
    const script = '<script src="./app.js" defer></script>';
    html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${script}</body>`) : `${html}${script}`;
  }
  return files.map((f:any)=>f.file==="index.html"?{...f,data:html}:f);
}

function inspectSiteFiles(input:any[]) {
  const files = validateFiles(input);
  const html = files.find((f:any)=>f.file==="index.html")?.data || "";
  const css = files.find((f:any)=>f.file==="style.css")?.data || "";
  const js = files.find((f:any)=>f.file==="app.js")?.data || "";
  const issues:string[] = [];
  if (!/<html[\s>]/i.test(html)) issues.push("index.html: balise <html> manquante.");
  if (!/<head[\s>]/i.test(html) || !/<\/head>/i.test(html)) issues.push("index.html: structure <head> incomplète.");
  if (!/<body[\s>]/i.test(html) || !/<\/body>/i.test(html)) issues.push("index.html: structure <body> incomplète.");
  if (!/<title[\s>]/i.test(html)) issues.push("index.html: titre SEO <title> manquant.");
  if (!/href=["'][^"']*style\.css(?:\?[^"']*)?["']/i.test(html) && !/<style[\s>]/i.test(html)) issues.push("index.html: feuille style.css non référencée.");
  if (!/src=["'][^"']*app\.js(?:\?[^"']*)?["']/i.test(html)) issues.push("index.html: app.js non référencé.");
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const bodyContent = (bodyMatch?.[1] || "").replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<!--([\s\S]*?)-->/g, "").trim();
  if (bodyContent.replace(/<[^>]+>/g, "").trim().length < 12 && !/<(main|section|header|nav|form|div|article)[\s>]/i.test(bodyContent) && !/(createElement|innerHTML|insertAdjacentHTML|document\.write)/i.test(js)) issues.push("index.html: contenu visible insuffisant; risque de page blanche.");
  if (css.trim().length < 80) issues.push("style.css: feuille de style vide ou trop courte.");
  if (js.trim().length < 120) issues.push("app.js: logique applicative absente ou trop courte.");
  let depth=0; for (const ch of css) { if(ch==="{") depth++; else if(ch==="}") depth--; if(depth<0){issues.push("style.css: accolade fermante sans ouverture.");break;} } if(depth>0) issues.push("style.css: accolades CSS non équilibrées.");
  try { new Function(js); } catch (e) { issues.push(`app.js: erreur de syntaxe JavaScript — ${e instanceof Error?e.message:String(e)}`); }
  const ids=[...html.matchAll(/\bid=["']([^"']+)["']/gi)].map(m=>m[1]);
  const duplicates=ids.filter((id,i)=>ids.indexOf(id)!==i);
  if(duplicates.length) issues.push(`index.html: identifiants HTML en double — ${[...new Set(duplicates)].slice(0,8).join(", ")}.`);
  return issues;
}

async function repairFiles(input:any[], report:string[], language:string="français") {
  let files=validateFiles(input);
  let issues=report.length?report:inspectSiteFiles(files);
  for(let attempt=0;attempt<2 && issues.length;attempt++){
    const repairPrompt=`Tu es un ingénieur QA et développeur web senior. Corrige les problèmes signalés dans le site sans supprimer les fonctionnalités ni modifier inutilement le design. Respecte la demande initiale et conserve exactement les trois fichiers index.html, style.css et app.js. Langue du site et des contenus : ${language}. Corrige aussi les erreurs évidentes de responsive, de liens internes et de syntaxe. Retourne uniquement le JSON du schéma.\n\nPROBLÈMES DÉTECTÉS :\n${issues.join("\n")}\n\nFICHIERS ACTUELS :\n${files.map(f=>`--- ${f.file} ---\n${f.data}`).join("\n")}`;
    files=await generateFiles(repairPrompt,language,"Correction automatique et contrôle qualité");
    issues=inspectSiteFiles(files);
  }
  return {files, diagnostics:issues, repaired:report.length>0 || issues.length===0};
}

async function waitDeployment(id:string) { const token=Deno.env.get("VERCEL_TOKEN"); const team=getTeamQuery(); for(let i=0;i<60;i++){ const r=await fetch(`https://api.vercel.com/v13/deployments/${encodeURIComponent(id)}${team}`,{headers:{Authorization:`Bearer ${token}`}}); const d=await r.json(); if(!r.ok)throw new Error(d?.error?.message||"Impossible de lire le déploiement Vercel."); if(d.readyState==="READY")return d; if(["ERROR","CANCELED"].includes(d.readyState))throw new Error(d.errorMessage||"Le déploiement Vercel a échoué."); await new Promise(resolve=>setTimeout(resolve,3000)); } throw new Error("Délai dépassé pendant le déploiement Vercel."); }



async function generateAndroidLogo(appName:string, description:string) {
  const apiKey=Deno.env.get('GEMINI_API_KEY'); if(!apiKey) throw new Error('Secret GEMINI_API_KEY manquant.');
  const model=Deno.env.get('GEMINI_MODEL')||'gemini-3.8-flash';
  const prompt=`Create a polished premium mobile app icon as pure SVG for the app named "${appName.slice(0,50)}". Context: ${description.slice(0,600)}. Output ONLY one self-contained SVG, viewBox 0 0 512 512, square icon, dark near-black background, neon emerald green accents, excellent legibility at small sizes. Use only SVG primitives: svg, defs, linearGradient, stop, rect, circle, path, polygon, line, text. No image, no script, no foreignObject, no external URLs, no filters, no comments, no markdown.`;
  const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{temperature:0.7,maxOutputTokens:3000}})});
  const raw=await response.text();let data:any={};try{data=raw?JSON.parse(raw):{}}catch{throw new Error('Réponse Gemini illisible pour le logo.')};if(!response.ok)throw new Error(data?.error?.message||`Gemini HTTP ${response.status}`);
  let svg=String(data?.candidates?.[0]?.content?.parts?.map((x:any)=>x.text||'').join('')||'').replace(/```(?:svg|xml)?/gi,'').replace(/```/g,'').trim();
  const match=svg.match(/<svg[\s\S]*?<\/svg>/i);if(!match)throw new Error('Gemini n’a pas retourné un SVG valide. Réessayez.');svg=match[0];
  svg=svg.replace(/<!--[\s\S]*?-->/g,'').replace(/<script[\s\S]*?<\/script>/gi,'').replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi,'').replace(/\s+on[a-z]+\s*=\s*(["']).*?\1/gi,'').replace(/\s+(?:href|xlink:href)\s*=\s*(["'])(?!#).*?\1/gi,'');
  if(svg.length>12000||!/^<svg\b/i.test(svg))throw new Error('Le logo généré est trop volumineux ou invalide.');
  return svg;
}

async function createAndroidBuild(userId:string, body:any) {
  const appName=String(body.appName||'').trim(); const packageId=androidPackageId(appName); const prompt=String(body.prompt||'').trim();
  if(appName.length<2||appName.length>50) throw new Error("Le nom de l'application doit contenir entre 2 et 50 caractères.");
  if(prompt.length<20||prompt.length>30000) throw new Error("La description doit contenir entre 20 et 30000 caractères.");
  const owner= Deno.env.get('GITHUB_BUILD_OWNER'); const repo= Deno.env.get('GITHUB_BUILD_REPO'); const token=Deno.env.get('GITHUB_TOKEN');
  if(!owner||!repo||!token) throw new Error('Configuration APK manquante : ajoutez GITHUB_BUILD_OWNER et GITHUB_BUILD_REPO dans les Secrets Supabase, et vérifiez GITHUB_TOKEN.');
  // Vérifie le dépôt et le workflow avant d'écrire les fichiers du build.
  await githubRequest(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,token);
  const workflow=await githubRequest(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/workflows/build-android.yml`,token);
  if(workflow?.state && workflow.state!=='active') throw new Error('Le workflow build-android.yml est désactivé dans GitHub Actions. Activez-le dans Actions > Build Android APK.');
  const language=String(body.language||'Français').slice(0,40);
  const system=`DOSSIER DE CONCEPTION ET LIVRAISON — APPLICATION ANDROID ${appName}
Identifiant Android : ${packageId}
Langue de l'interface : ${language}

DEMANDE ORIGINALE DE L'UTILISATEUR (SOURCE DE VÉRITÉ — NE PAS IGNORER DE FONCTIONNALITÉ) :
${prompt}

TU AGIS COMME UNE ÉQUIPE PRODUIT COMPLÈTE : Product Manager, architecte logiciel, directeur artistique mobile, expert UX/UI Android, développeur senior et ingénieur QA. Ne livre jamais une simple page de démonstration ni une maquette cliquable sans logique.

PHASE A — COMPRÉHENSION ET COUVERTURE : transforme chaque demande explicite en écran, parcours, action et règle métier; définis les utilisateurs, objets métier, modèle de données, validations, erreurs et états vides. N'omets aucune fonctionnalité. Si une fonction exige un service externe absent, prépare une intégration clairement signalée, jamais une fausse simulation.

PHASE B — DESIGN COMMERCIAL PREMIUM : interface Android haut de gamme, identité visuelle mémorable, palette et typographie cohérentes, hiérarchie visuelle soignée, navigation intuitive, accueil adapté au métier, cartes, listes, détails, formulaires et tableaux de bord utiles. Icônes SVG homogènes, micro-animations, transitions, loaders, skeletons, toasts et confirmations. Aucun texte coupé, chevauchement, espace vide injustifié ou contrôle décoratif.

PHASE C — FONCTIONNALITÉS RÉELLES : tous les boutons, liens, onglets, menus, filtres, recherches et formulaires doivent fonctionner. Implémente CRUD des données principales, validations, confirmations destructives, recherche/tri/filtres, calculs cohérents et export/import si utile. Persistance réelle via IndexedDB/localStorage selon le besoin, gestion des erreurs et restauration après fermeture. Mets à jour l'interface immédiatement après chaque action; synchronise les onglets via BroadcastChannel/storage et gère online/offline. Les données multi-utilisateurs/multi-appareils exigent un backend réel : sans configuration fournie, livre un mode local fonctionnel et une couche distante isolée, sans prétendre que la synchronisation distante fonctionne. N'invente aucune clé, compte, paiement, notification push ou API.

PHASE D — ROBUSTESSE ANDROID : mobile-first strict, petits écrans, safe-area-inset, cibles tactiles >=44px, clavier virtuel, portrait/paysage selon la demande, tablette, accessibilité, labels, focus, aria-live, validation/échappement des entrées, aucun eval ni secret client. Prévois états loading/success/error/empty/offline et messages utiles. Pas de framework nécessitant un build web séparé. Référence correctement style.css et app.js. Aucun TODO, lorem ipsum, bouton factice ou code tronqué.

LIVRABLE : retourne exactement index.html, style.css et app.js complets dans le JSON strict. La demande originale est prioritaire. L'application doit permettre de réaliser les principaux parcours sans bouton inactif ni perte de données locales.`;
  let files=ensureAndroidAssetReferences(await generateFiles(system,language,'Application Android mobile'));
  const initialIssues=inspectSiteFiles(files);
  const qaPrompt=`AUDIT QA OBLIGATOIRE AVANT COMPILATION ANDROID. Tu es l'ingénieur QA principal. Vérifie la couverture de la demande originale, les parcours métier, la navigation, chaque bouton/lien/formulaire, les IDs DOM, les sélecteurs, la syntaxe JS/CSS, la persistance après rechargement, la synchronisation des onglets, la validation et l'échappement des entrées, les états chargement/vide/erreur/hors-ligne et le rendu mobile sans débordement. Corrige réellement les défauts sans supprimer de fonctionnalités ni dégrader le design. Pas de faux backend, liens #, TODO, lorem ipsum ou commandes factices. Cette passe est obligatoire même si aucun défaut syntaxique n'a été détecté.\n\nDEMANDE ORIGINALE :\n${prompt}\n\nDÉFAUTS STATIQUES :\n${initialIssues.length?initialIssues.join("\n"):'Aucun défaut syntaxique détecté; poursuivre l’audit fonctionnel.'}\n\nFICHIERS :\n${files.map(f=>`--- ${f.file} ---\n${f.data}`).join("\n")}`;
  files=ensureAndroidAssetReferences(await generateFiles(qaPrompt,language,'Audit fonctionnel et amélioration QA Android'));
  const remaining=inspectSiteFiles(files);
  if(remaining.length) throw new Error(`Contrôle qualité Android non validé : ${remaining.join(' ')}`);
  const buildId=crypto.randomUUID(); const projectPath=`apk-projects/${buildId}`;
  const logo=String(body.logo||''); let logoSvg='<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" rx="100" fill="#07110d"/><path d="M256 60 315 197 452 256 315 315 256 452 197 315 60 256 197 197Z" fill="#39ff14"/></svg>';
  if(logo.startsWith('data:image/svg+xml')) { try { const encoded=logo.split(',')[1]||''; logoSvg=decodeURIComponent(escape(atob(encoded))); } catch { /* keep safe default icon */ } }
  const html=files.find(f=>f.file==='index.html')!.data;
  const logoData=logo.startsWith('data:image/')&&!logo.startsWith('data:image/svg+xml')?logo:'';
  const packageJson={name:slugify(appName)||'android-app',version:'1.0.0',private:true,scripts:{},dependencies:{'@capacitor/core':'^7.4.3'},devDependencies:{'@capacitor/cli':'^7.4.3','@capacitor/android':'^7.4.3','@capacitor/assets':'^3.0.5','sharp':'^0.34.3'}};
  const capConfig={appId:packageId,appName,webDir:'www',server:{androidScheme:'https'},android:{allowMixedContent:false}};
  const all:any[]=[{file:`${projectPath}/package.json`,data:JSON.stringify(packageJson,null,2)},{file:`${projectPath}/capacitor.config.json`,data:JSON.stringify(capConfig,null,2)},{file:`${projectPath}/www/index.html`,data:html},{file:`${projectPath}/www/style.css`,data:files.find(f=>f.file==='style.css')!.data},{file:`${projectPath}/www/app.js`,data:files.find(f=>f.file==='app.js')!.data},{file:`${projectPath}/www/assets/logo.svg`,data:logoSvg},{file:`${projectPath}/resources/icon.svg`,data:logoSvg}];
  if(logoData) all.push({file:`${projectPath}/www/assets/user-logo-data.txt`,data:logoData});
  for(const file of all){const path=`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${file.file.split('/').map(encodeURIComponent).join('/')}`;let old:any=null;try{old=await githubRequest(path,token)}catch{}await githubRequest(path,token,{method:'PUT',body:JSON.stringify({message:`Add Android app build ${buildId}`,content:base64EncodeUtf8(file.data),branch:'main',...(old?.sha?{sha:old.sha}:{})})});}
  await dbRequest('app_builds',{method:'POST',body:JSON.stringify({id:buildId,owner_id:userId,app_name:appName,package_id:packageId,status:'queued'})});
  const dispatch=await githubRequest(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/workflows/build-android.yml/dispatches`,token,{method:'POST',body:JSON.stringify({ref:'main',inputs:{build_id:buildId,project_path:projectPath}})});
  await dbRequest(`app_builds?id=eq.${encodeURIComponent(buildId)}`,{method:'PATCH',body:JSON.stringify({status:'building',updated_at:new Date().toISOString()})});
  return {ok:true,buildId,status:'building',message:'Projet Android envoyé à GitHub Actions.'};
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);

  try {
    const body = await req.json();
    const action = String(body.action || "generate");
    const user = await requireUser(req);

    if (action === "list-projects") {
      const projects = await dbRequest(`projects?owner_id=eq.${encodeURIComponent(user.id)}&select=id,name,public_url,updated_at,version&order=updated_at.desc`);
      return json({ ok:true, projects });
    }
    if (action === "get-project") {
      const project = await ownedProject(user.id,String(body.projectId||""));
      return json({ok:true,project});
    }
    if (action === "history") {
      const project = await ownedProject(user.id,String(body.projectId||""));
      const versions = await dbRequest(`project_versions?project_id=eq.${encodeURIComponent(project.id)}&owner_id=eq.${encodeURIComponent(user.id)}&select=id,version,created_at&order=version.desc`);
      return json({ok:true,versions});
    }
    if (action === "restore-version") {
      const project = await ownedProject(user.id, String(body.projectId || ""));
      const versionId = String(body.versionId || "");
      if (!versionId) throw new Error("Version à restaurer manquante.");
      const rows = await dbRequest(`project_versions?id=eq.${encodeURIComponent(versionId)}&project_id=eq.${encodeURIComponent(project.id)}&owner_id=eq.${encodeURIComponent(user.id)}&select=id,version,files`);
      if (!rows?.length) throw new Error("Version introuvable ou accès refusé.");
      const restoredFiles = validateFiles(rows[0].files);
      await saveVersion(project, validateFiles(project.files), user.id);
      await updateGithubFiles(project, restoredFiles);
      const deployment = await deployExistingProject(project, restoredFiles);
      const nextVersion = Number(project.version || 1) + 1;
      const publicUrl = project.public_url || `https://${project.vercel_name}.vercel.app`;
      await dbRequest(`projects?id=eq.${encodeURIComponent(project.id)}&owner_id=eq.${encodeURIComponent(user.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ files: restoredFiles, version: nextVersion, public_url: publicUrl, updated_at: new Date().toISOString() })
      });
      return json({ ok: true, files: restoredFiles, url: publicUrl, version: nextVersion, deploymentId: deployment.id, restoredFromVersion: rows[0].version });
    }
    if (action === "check-github" || action === "check") {
      const githubToken = Deno.env.get("GITHUB_TOKEN");
      if (!githubToken) throw new Error("GITHUB_TOKEN absent dans Supabase > Edge Functions > Secrets.");
      const githubUser = await githubRequest("/user", githubToken);
      if (action === "check-github") return json({ ok:true, githubLogin:githubUser.login || "GitHub" });
      const vercelToken = Deno.env.get("VERCEL_TOKEN");
      if (!vercelToken) throw new Error("VERCEL_TOKEN absent dans Supabase > Edge Functions > Secrets.");
      const vercelResponse = await fetch("https://api.vercel.com/v2/user" + getTeamQuery(), { headers:{ "Authorization":`Bearer ${vercelToken}` } });
      const vercelRaw = await vercelResponse.text(); let vercelUser:any={}; try { vercelUser=vercelRaw?JSON.parse(vercelRaw):{}; } catch {}
      if (!vercelResponse.ok) throw new Error(`Vercel refuse le token (${vercelResponse.status}) : ${vercelUser?.error?.message || vercelUser?.message || "Vérifiez le VERCEL_TOKEN et le VERCEL_TEAM_ID."}`);
      return json({ ok:true, githubLogin:githubUser.login || "GitHub", vercelUser:vercelUser.user?.username || vercelUser.user?.name || "Vercel" });
    }
    if (action === "check-vercel") {
      const vercelToken = Deno.env.get("VERCEL_TOKEN");
      if (!vercelToken) throw new Error("VERCEL_TOKEN absent dans Supabase > Edge Functions > Secrets.");
      const vercelResponse = await fetch("https://api.vercel.com/v2/user" + getTeamQuery(), { headers:{ "Authorization":`Bearer ${vercelToken}` } });
      const vercelRaw = await vercelResponse.text(); let vercelUser:any={}; try { vercelUser=vercelRaw?JSON.parse(vercelRaw):{}; } catch {}
      if (!vercelResponse.ok) throw new Error(`Vercel refuse le token (${vercelResponse.status}) : ${vercelUser?.error?.message || vercelUser?.message || "Vérifiez le VERCEL_TOKEN et le VERCEL_TEAM_ID."}`);
      return json({ ok:true, vercelUser:vercelUser.user?.username || vercelUser.user?.name || "Vercel" });
    }

    if (action === "generate") {
      const prompt = String(body.prompt || "").trim();
      if (prompt.length < 20 || prompt.length > 30000) {
        return json({ error: "La description doit contenir entre 20 et 30000 caractères." }, 400);
      }
      const language = String(body.language || "français").slice(0, 40);
      const type = String(body.type || "Site vitrine").slice(0, 60);
      const firstPass = await generateFiles(prompt, language, type);
      const checked = await repairFiles(firstPass, inspectSiteFiles(firstPass), language);
      return json({ ok: true, files: checked.files, diagnostics: checked.diagnostics, autoRepaired: checked.repaired });
    }

    if (action === "deploy") {
      const projectName = slugify(String(body.projectName || ""));
      if (projectName.length < 3) {
        return json({ error: "Le nom du site doit contenir au moins 3 caractères." }, 400);
      }
      const files = validateFiles(body.files);
      const preflightIssues = inspectSiteFiles(files);
      if (preflightIssues.length) throw new Error("Le contrôle qualité a détecté des problèmes avant publication : " + preflightIssues.join(" ") + " Utilisez la réparation IA puis réessayez.");
      const result = await uploadAndCreateDeployment(projectName, files);
      const rows = await dbRequest("projects",{method:"POST",body:JSON.stringify({owner_id:user.id,name:projectName,public_url:result.url,github_owner:String(result.githubUrl||"").split("/").slice(-2,-1)[0]||"",github_repo:String(result.githubUrl||"").split("/").pop()||"",github_branch:"main",vercel_project_id:result.projectId,vercel_name:result.projectName,files,version:1})});
      const project=rows[0]; await saveVersion(project,files,user.id);
      return json({ ok: true, ...result, projectId:project.id, url:project.public_url });
    }

    if (action === "repair-preview") {
      const files=validateFiles(body.files);
      const runtimeErrors=Array.isArray(body.errors)?body.errors.map((x:any)=>String(x).slice(0,500)).slice(0,8):[];
      const report=[...inspectSiteFiles(files),...runtimeErrors.map((x:string)=>`Erreur d'exécution détectée dans l'aperçu : ${x}`)];
      if(body.force===true && report.length===0) report.push("Effectue un audit préventif complet du HTML, CSS, JavaScript, responsive, accessibilité, liens, interactions et cohérence visuelle. Corrige les défauts réels sans réécrire inutilement le site.");
      const repaired=await repairFiles(files,report,String(body.language||"français"));
      return json({ok:true,...repaired});
    }

    if (action === "propose-update" || action === "update") {
      const project=await ownedProject(user.id,String(body.projectId||""));
      const prompt=String(body.prompt||"").trim(); if(prompt.length<3||prompt.length>30000) throw new Error("Décrivez la modification (3 à 30000 caractères).");
      const language=String(body.language||"langue de la demande : malagasy ou français").slice(0,80);
      const current=validateFiles(project.files);
      const context=`Tu dois comprendre et répondre à la demande dans la langue utilisée par l'utilisateur (malagasy ou français). Modifie uniquement ce qui est nécessaire, conserve les fonctionnalités existantes, la structure et l'identité visuelle sauf demande contraire. Demande de modification: ${prompt}\n\nFICHIERS ACTUELS:\n${current.map(f=>`--- ${f.file} ---\n${f.data}`).join("\n")}`;
      const proposed=await generateFiles(context,language,"Modification d'un site existant");
      const checked=await repairFiles(proposed,inspectSiteFiles(proposed),language);
      // Proposal only: no GitHub commit and no Vercel deployment before user approval.
      return json({ok:true,files:checked.files,diagnostics:checked.diagnostics,needsApproval:true,projectId:project.id});
    }

    if (action === "approve-update" || action === "save-code") {
      const project=await ownedProject(user.id,String(body.projectId||""));
      const files=validateFiles(body.files);
      const issues=inspectSiteFiles(files);
      if(issues.length) throw new Error("La vérification qualité a détecté des problèmes : "+issues.join(" ")+" Relancez la réparation IA avant de publier.");
      await saveVersion({...project,version:Number(project.version||1)},validateFiles(project.files),user.id);
      await updateGithubFiles(project,files);
      const deployment=await deployExistingProject(project,files);
      const nextVersion=Number(project.version||1)+1;
      const publicUrl=project.public_url || `https://${project.vercel_name}.vercel.app`;
      await dbRequest(`projects?id=eq.${encodeURIComponent(project.id)}&owner_id=eq.${encodeURIComponent(user.id)}`,{method:"PATCH",body:JSON.stringify({files,version:nextVersion,public_url:publicUrl,updated_at:new Date().toISOString()})});
      return json({ok:true,files,url:publicUrl,version:nextVersion,deploymentId:deployment.id});
    }

    if (action === "generate-apk-logo") {
      const appName=String(body.appName||'').trim(); if(appName.length<2) throw new Error('Nom de l’application requis pour créer le logo.');
      const svg=await generateAndroidLogo(appName,String(body.description||''));
      return json({ok:true,svg});
    }
    if (action === "generate-apk") {
      const result=await createAndroidBuild(user.id,body);
      return json(result,202);
    }
    if (action === "list-apk-builds") {
      const rows=await dbRequest(`app_builds?owner_id=eq.${encodeURIComponent(user.id)}&select=id,app_name,package_id,status,storage_path,file_size,error_message,created_at,updated_at&order=created_at.desc&limit=1000`);
      const base=Deno.env.get("SUPABASE_URL")||"https://uhlapuxghvatorchvqen.supabase.co";
      const owner=Deno.env.get("GITHUB_BUILD_OWNER")||""; const repo=Deno.env.get("GITHUB_BUILD_REPO")||"";
      const builds=[];
      for(const row of rows||[]){
        let downloadUrl=null;
        if(row.status==='success'&&row.storage_path){
          try{
            const safePath=String(row.storage_path).split('/').map(encodeURIComponent).join('/');
            const signed=await fetch(`${base}/storage/v1/object/sign/generated-apks/${safePath}`,{method:'POST',headers:dbHeaders(),body:JSON.stringify({expiresIn:3600})});
            const signedData=await signed.json();
            if(signed.ok&&signedData.signedURL) downloadUrl=signedData.signedURL.startsWith('http')?signedData.signedURL:`${base}/storage/v1${signedData.signedURL}`;
          }catch(error){console.error('APK signed URL unavailable for build',row.id,error)}
        }
        builds.push({...row,download_url:downloadUrl,source_url:owner&&repo?`https://github.com/${owner}/${repo}/tree/main/apk-projects/${row.id}`:null});
      }
      return json({ok:true,builds});
    }
    if (action === "get-apk-build") {
      const buildId=String(body.buildId||'');
      const rows=await dbRequest(`app_builds?id=eq.${encodeURIComponent(buildId)}&owner_id=eq.${encodeURIComponent(user.id)}&select=*`);
      if(!rows?.length) throw new Error('Build introuvable ou accès refusé.');
      const row=rows[0]; let downloadUrl=null;
      if(row.status==='success'&&row.storage_path){
        const base=Deno.env.get('SUPABASE_URL')||'https://uhlapuxghvatorchvqen.supabase.co';
        const signed=await fetch(`${base}/storage/v1/object/sign/generated-apks/${row.storage_path}`,{method:'POST',headers:dbHeaders(),body:JSON.stringify({expiresIn:3600})});
        const signedData=await signed.json(); if(!signed.ok) throw new Error(signedData?.message||'Impossible de créer le lien privé de téléchargement APK.');
        downloadUrl=signedData.signedURL?.startsWith('http')?signedData.signedURL:`${base}/storage/v1${signedData.signedURL}`;
      }
      return json({ok:true,status:row.status,download_url:downloadUrl,file_size:row.file_size,error_message:row.error_message,app_name:row.app_name});
    }
    if (action === "status") {
      const result = await getDeploymentStatus(String(body.deploymentId || ""));
      return json({ ok: true, ...result });
    }

    return json({ error: "Action inconnue. Utilisez generate, propose-update, repair-preview, approve-update, deploy ou status." }, 400);
  } catch (error) {
    console.error("generate-and-deploy:", error);
    return json({ error: error instanceof Error ? error.message : "Erreur serveur inconnue." }, 500);
  }
});

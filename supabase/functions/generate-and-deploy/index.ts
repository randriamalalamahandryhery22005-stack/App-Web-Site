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

  const model = Deno.env.get("GEMINI_MODEL") || "gemini-2.5-flash";
  const systemPrompt = `Tu es un développeur web senior et directeur artistique. Crée un site web statique professionnel, complet, responsive et mobile-first. Réponds UNIQUEMENT avec un objet JSON valide, sans Markdown, sans bloc de code et sans texte avant ou après le JSON. Respecte strictement le schéma fourni. Génère exactement trois fichiers : index.html, style.css et app.js. Le HTML doit référencer style.css et app.js. Le site doit avoir une identité visuelle cohérente, une navigation fonctionnelle, des sections utiles selon le projet, un formulaire de contact si pertinent, une bonne lisibilité sur téléphone, des états interactifs et des bases SEO/accessibilité. N'inclus aucune clé API ni secret. N'utilise pas de framework nécessitant un build. Langue : ${language}. Type : ${type}. Le nom de marque visible peut être déduit de la demande.`;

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
            maxOutputTokens: 24000,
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
    throw new Error(`GitHub (${response.status}) : ${detail}`);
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

  // Try to preserve the exact public name first. If it is already taken in this
  // Vercel account, use the unique GitHub repository suffix as a fallback.
  const repoSuffix = github.repo.slice(-6);
  const candidateNames = [projectName, `${projectName}-${repoSuffix}`.slice(0, 60)];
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
        framework: null,
        gitRepository: { type: "github", repo: github.fullName }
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
    if (candidateName === projectName && isNameConflict) continue;

    if (response.status === 403 || /permission|create a project|forbidden/i.test(lastDetail)) {
      throw new Error(`Les fichiers sont bien enregistrés dans GitHub (${github.fullName}), mais Vercel refuse de créer le projet : ${lastDetail}. Vérifiez que le VERCEL_TOKEN appartient au bon compte/Team et que ce compte a le droit Create Project. Vérifiez aussi que l'application GitHub de Vercel a accès à ce dépôt privé.`);
    }
    throw new Error(`Vercel (${response.status}) : ${lastDetail}. Vérifiez que l'intégration GitHub de Vercel est installée et autorisée pour le dépôt ${github.fullName}.`);
  }

  throw new Error(`Impossible de créer le projet Vercel (${lastStatus}) : ${lastDetail}. Essayez un autre nom public.`);
}

async function uploadAndCreateDeployment(projectName: string, inputFiles: any[]) {
  // Flow: generate -> create a dedicated private GitHub repository -> commit the
  // three generated files -> connect that repository to a new Vercel project.
  const github = await createGithubRepository(projectName, inputFiles);
  const project = await createVercelProjectFromGithub(projectName, github);
  const deployedName = String(project.name || projectName);
  const publicUrl = `https://${deployedName}.vercel.app`;

  return {
    // The frontend polls this project id; getDeploymentStatus resolves its latest
    // Git-triggered production deployment on every poll.
    deploymentId: project.id,
    projectId: project.id,
    projectName: deployedName,
    url: publicUrl,
    githubUrl: github.htmlUrl,
    readyState: "QUEUED"
  };
}

async function getDeploymentStatus(deploymentId: string) {
  const token = Deno.env.get("VERCEL_TOKEN");
  if (!token) throw new Error("Secret VERCEL_TOKEN absent dans Supabase.");
  if (!deploymentId || !/^[a-zA-Z0-9_-]{5,150}$/.test(deploymentId)) {
    throw new Error("Identifiant de déploiement/projet invalide.");
  }

  const teamQuery = getTeamQuery();
  // A Git-connected project id starts with prj_. Vercel creates its deployment
  // asynchronously after the GitHub repository is connected.
  if (deploymentId.startsWith("prj_")) {
    const listResponse = await fetch(
      `https://api.vercel.com/v6/deployments?projectId=${encodeURIComponent(deploymentId)}&limit=1&target=production${teamQuery ? `&${teamQuery.slice(1)}` : ""}`,
      { headers: { "Authorization": `Bearer ${token}` } }
    );
    const listRaw = await listResponse.text();
    let list: any;
    try { list = listRaw ? JSON.parse(listRaw) : {}; } catch { throw new Error(`Réponse de liste des déploiements Vercel illisible (${listResponse.status}).`); }
    if (!listResponse.ok) {
      throw new Error(list?.error?.message || `Impossible de rechercher le déploiement GitHub dans Vercel (${listResponse.status}).`);
    }
    const deployment = Array.isArray(list?.deployments) ? list.deployments[0] : null;
    if (!deployment) {
      return { readyState: "QUEUED", url: null, errorMessage: null };
    }
    const state = deployment.readyState || deployment.state || deployment.status || "BUILDING";
    const productionAlias = Array.isArray(deployment.alias) && deployment.alias.length
      ? deployment.alias[0]
      : null;
    const rawDeploymentUrl = productionAlias || deployment.url;
    const deploymentUrl = rawDeploymentUrl
      ? (String(rawDeploymentUrl).startsWith("http") ? rawDeploymentUrl : `https://${rawDeploymentUrl}`)
      : null;
    return {
      readyState: state,
      url: deploymentUrl,
      errorMessage: deployment.errorMessage || deployment.error?.message || deployment.error?.msg || deployment.errorCode || null
    };
  }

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

serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);

  try {
    const body = await req.json();
    const action = String(body.action || "generate");

    if (action === "generate") {
      const prompt = String(body.prompt || "").trim();
      if (prompt.length < 20 || prompt.length > 7000) {
        return json({ error: "La description doit contenir entre 20 et 7000 caractères." }, 400);
      }
      const language = String(body.language || "français").slice(0, 40);
      const type = String(body.type || "Site vitrine").slice(0, 60);
      const files = await generateFiles(prompt, language, type);
      return json({ ok: true, files });
    }

    if (action === "deploy") {
      const projectName = slugify(String(body.projectName || ""));
      if (projectName.length < 3) {
        return json({ error: "Le nom du site doit contenir au moins 3 caractères." }, 400);
      }
      const result = await uploadAndCreateDeployment(projectName, body.files);
      return json({ ok: true, ...result });
    }

    if (action === "status") {
      const result = await getDeploymentStatus(String(body.deploymentId || ""));
      return json({ ok: true, ...result });
    }

    return json({ error: "Action inconnue. Utilisez generate, deploy ou status." }, 400);
  } catch (error) {
    console.error("generate-and-deploy:", error);
    return json({ error: error instanceof Error ? error.message : "Erreur serveur inconnue." }, 500);
  }
});

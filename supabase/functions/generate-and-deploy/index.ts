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

async function generateFiles(prompt: string, language: string, type: string) {
  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) throw new Error("Secret GEMINI_API_KEY absent dans Supabase > Edge Functions > Secrets.");

  const model = Deno.env.get("GEMINI_MODEL") || "gemini-2.5-flash";
  const systemPrompt = `Tu es un développeur web senior et directeur artistique. Crée un site web statique professionnel, complet, responsive et mobile-first. Réponds uniquement en JSON valide sous cette forme exacte : {"files":[{"file":"index.html","data":"contenu"},{"file":"style.css","data":"contenu"},{"file":"app.js","data":"contenu"}]}. Génère exactement ces trois fichiers et aucun autre. Le HTML doit référencer style.css et app.js. Le site doit avoir une identité visuelle cohérente, une navigation fonctionnelle, des sections utiles selon le projet, un formulaire de contact si pertinent, une bonne lisibilité sur téléphone, des états interactifs et des bases SEO/accessibilité. N'inclus aucune clé API ni secret. N'utilise pas de framework nécessitant un build. Langue : ${language}. Type : ${type}. Le nom de marque visible peut être déduit de la demande.`;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          maxOutputTokens: 12000
        }
      })
    }
  );

  const raw = await response.text();
  let data: any;
  try { data = JSON.parse(raw); } catch { throw new Error(`Réponse Gemini illisible (${response.status}).`); }
  if (!response.ok) {
    const message = data?.error?.message || `Erreur Gemini ${response.status}`;
    throw new Error(message);
  }

  const content = data?.candidates?.[0]?.content?.parts
    ?.map((part: any) => typeof part?.text === "string" ? part.text : "")
    .join("");
  if (typeof content !== "string" || !content.trim()) {
    const reason = data?.promptFeedback?.blockReason;
    throw new Error(reason ? `Gemini a bloqué la demande (${reason}).` : "Gemini a retourné une réponse vide. Vérifiez la clé API, les quotas et le modèle.");
  }

  let parsed: any;
  try {
    const cleaned = content.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error("La réponse de Gemini n'est pas un JSON valide. Cliquez à nouveau sur Créer mon site.");
  }

  return validateFiles(parsed.files);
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

async function uploadAndCreateDeployment(projectName: string, inputFiles: any[]) {
  const token = Deno.env.get("VERCEL_TOKEN");
  if (!token) throw new Error("Secret VERCEL_TOKEN absent dans Supabase > Edge Functions > Secrets.");

  const files = validateFiles(inputFiles);
  const teamQuery = getTeamQuery();
  const uploaded: { file: string; sha: string; size: number }[] = [];

  for (const file of files) {
    const bytes = new TextEncoder().encode(file.data);
    const digest = await crypto.subtle.digest("SHA-1", bytes);
    const sha = Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0")).join("");

    const uploadResponse = await fetch(`https://api.vercel.com/v2/files${teamQuery}`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/octet-stream",
        "x-vercel-digest": sha
      },
      body: bytes
    });

    if (!uploadResponse.ok && uploadResponse.status !== 409) {
      const detail = (await uploadResponse.text()).slice(0, 500);
      throw new Error(`Échec du transfert du fichier ${file.file} vers Vercel (${uploadResponse.status}) : ${detail}`);
    }
    uploaded.push({ file: file.file, sha, size: bytes.byteLength });
  }

  const deployResponse = await fetch(
    `https://api.vercel.com/v13/deployments${teamQuery}${teamQuery ? "&" : "?"}skipAutoDetectionConfirmation=1`,
    {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        name: projectName,
        files: uploaded,
        projectSettings: { framework: null },
        target: "production"
      })
    }
  );

  const raw = await deployResponse.text();
  let result: any;
  try { result = JSON.parse(raw); } catch { throw new Error(`Réponse Vercel illisible (${deployResponse.status}).`); }

  if (!deployResponse.ok) {
    const detail = result?.error?.message || result?.message || `Erreur Vercel ${deployResponse.status}`;
    throw new Error(detail);
  }
  if (!result.id || !result.url) {
    throw new Error("Vercel n'a pas retourné les informations du déploiement.");
  }
  return {
    deploymentId: result.id,
    url: `https://${result.url}`,
    readyState: result.readyState || result.status || "QUEUED"
  };
}

async function getDeploymentStatus(deploymentId: string) {
  const token = Deno.env.get("VERCEL_TOKEN");
  if (!token) throw new Error("Secret VERCEL_TOKEN absent dans Supabase.");
  if (!deploymentId || !/^[a-zA-Z0-9_-]{5,150}$/.test(deploymentId)) {
    throw new Error("Identifiant de déploiement invalide.");
  }

  const response = await fetch(
    `https://api.vercel.com/v13/deployments/${encodeURIComponent(deploymentId)}${getTeamQuery()}`,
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

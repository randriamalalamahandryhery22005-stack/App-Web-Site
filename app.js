const SUPABASE_URL="https://uhlapuxghvatorchvqen.supabase.co";
const SUPABASE_PUBLISHABLE_KEY="sb_publishable_uwhJkHPZxIzk-GKQ6pCWXQ_OXJwVJj0";
const EDGE_FUNCTION_URL = `${SUPABASE_URL}/functions/v1/generate-and-deploy`;

const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const $ = (id) => document.getElementById(id);

let generatedFiles = null;
let statusTimer = null;

$("verifyConnections").addEventListener("click", async () => {
  const button = $("verifyConnections");
  const status = $("connectionStatus");
  button.disabled = true;
  status.className = "connection-status";
  status.textContent = "Vérification de GitHub et Vercel...";
  try {
    const result = await callFunction({ action: "check" });
    status.className = "connection-status success";
    status.textContent = "✓ GitHub connecté (" + result.githubLogin + ") et Vercel authentifié. Vous pouvez créer votre site.";
    $("connectPanel").classList.add("hidden");
    $("builder").classList.remove("hidden");
  } catch (err) {
    status.className = "connection-status error";
    status.textContent = err.message || "Connexion impossible. Vérifiez les secrets Supabase.";
  } finally {
    button.disabled = false;
  }
});

$("prompt").addEventListener("input", () => $("count").textContent = $("prompt").value.length);

function slugify(value) {
  return String(value || "").toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function showError(message) {
  $("error").textContent = message;
  $("error").classList.remove("hidden");
}
function clearError() {
  $("error").textContent = "";
  $("error").classList.add("hidden");
}
function setProgress(title, message, moving = true, width = "25%") {
  $("progress").classList.remove("hidden");
  $("progressTitle").textContent = title;
  $("progressText").textContent = message;
  $("progressBar").classList.toggle("moving", moving);
  $("progressBar").style.width = width;
}
function hideProgress() {
  $("progress").classList.add("hidden");
  $("progressBar").classList.remove("moving");
}
async function callFunction(payload) {
  let result;
  try {
    result = await client.functions.invoke("generate-and-deploy", { body: payload });
  } catch (cause) {
    console.error("Échec réseau Edge Function:", cause);
    throw new Error(
      `[Supabase / ${payload.action || "requête"}] Impossible de joindre l'Edge Function. Vérifiez que « generate-and-deploy » est déployée sur le projet ${SUPABASE_URL}, que l'URL et la clé Publishable correspondent au même projet, puis réessayez avec une connexion Internet stable. URL appelée : ${EDGE_FUNCTION_URL}. Détail : ${cause?.message || "erreur réseau ou CORS"}`
    );
  }
  const { data, error } = result;
  if (error) {
    let detail = error.message || "Erreur de communication avec Supabase.";
    let status = error.context?.status || null;
    let provider = "Supabase";
    let stage = payload.action || "requête";
    let hint = "Vérifiez le déploiement de l'Edge Function et les logs Supabase.";
    try {
      const response = error.context;
      if (response && typeof response.clone === "function") {
        const raw = await response.clone().text();
        let body = null;
        try { body = JSON.parse(raw); } catch (_) {}
        if (body) {
          detail = body.error || body.message || detail;
          provider = body.provider || provider;
          stage = body.stage || stage;
          hint = body.hint || hint;
          if (body.upstreamStatus) status = body.upstreamStatus;
        } else if (raw) {
          detail = raw.slice(0, 350);
        }
      }
    } catch (_) {}
    console.error("Erreur Edge Function:", { provider, stage, status, error });
    const statusText = status ? ` (HTTP ${status})` : "";
    throw new Error(`[${provider} / ${stage}] ${detail}${statusText}. ${hint}`);
  }
  if (!data) throw new Error("[Supabase] Réponse vide du serveur.");
  if (data.error) {
    const provider = data.provider || "Supabase Edge Function";
    const stage = data.stage || payload.action || "requête";
    const status = data.upstreamStatus ? ` (HTTP ${data.upstreamStatus})` : "";
    throw new Error(`[${provider} / ${stage}] ${data.error}${status}. ${data.hint || "Consultez les logs Supabase."}`);
  }
  return data;
}

$("generate").addEventListener("click", async () => {
  clearError();
  $("result").classList.add("hidden");
  $("publishPanel").classList.add("hidden");
  generatedFiles = null;

  const prompt = $("prompt").value.trim();
  if (prompt.length < 20) {
    showError("Veuillez décrire votre projet plus précisément (20 caractères minimum).");
    return;
  }

  $("generate").disabled = true;
  setProgress("En cours de traitement", "Étape 1/2 : l'IA analyse votre demande et construit les fichiers du site...", true, "20%");
  let progressMessages = [
    "L'IA analyse votre projet et prépare la structure du site...",
    "Création de la mise en page et du design responsive...",
    "Préparation des fonctionnalités et des fichiers du site...",
    "Finalisation du code. Encore un instant..."
  ];
  let messageIndex = 0;
  const messageInterval = setInterval(() => {
    if (!$("progress").classList.contains("hidden")) {
      messageIndex = Math.min(messageIndex + 1, progressMessages.length - 1);
      $("progressText").textContent = "Étape 1/2 : " + progressMessages[messageIndex];
    }
  }, 6500);

  try {
    const data = await callFunction({
      action: "generate",
      prompt,
      language: $("language").value,
      type: $("type").value
    });
    if (!Array.isArray(data.files) || data.files.length !== 3) {
      throw new Error("L'IA n'a pas retourné les trois fichiers nécessaires. Réessayez.");
    }
    generatedFiles = data.files;
    const suggested = slugify($("siteName").value) || slugify(prompt.slice(0, 40)) || "mon-site";
    $("finalProjectName").value = suggested;
    setProgress("Création terminée", "Les fichiers sont prêts. Vous pouvez maintenant modifier le nom public du site avant de le publier.", false, "50%");
    $("progress").querySelector(".spinner").style.display = "none";
    $("publishPanel").classList.remove("hidden");
    $("publishPanel").scrollIntoView({ behavior: "smooth", block: "center" });
  } catch (err) {
    hideProgress();
    showError("Erreur pendant la création : " + (err.message || "Une erreur est survenue."));
  } finally {
    clearInterval(messageInterval);
    $("generate").disabled = false;
  }
});

$("publish").addEventListener("click", async () => {
  clearError();
  if (!generatedFiles) {
    showError("Veuillez d'abord créer votre site.");
    return;
  }
  const projectName = slugify($("finalProjectName").value);
  if (projectName.length < 3) {
    showError("Le nom public doit contenir au moins 3 caractères (lettres, chiffres ou tirets).");
    return;
  }
  $("finalProjectName").value = projectName;
  $("publish").disabled = true;
  $("generate").disabled = true;
  $("publishPanel").classList.add("hidden");
  $("result").classList.add("hidden");
  setProgress("Publication en cours", "Étape 2/2 : création du dépôt GitHub, transfert des fichiers puis déploiement automatique sur Vercel...", true, "58%");

  try {
    const deployed = await callFunction({
      action: "deploy",
      projectName,
      files: generatedFiles
    });
    if (!deployed.deploymentId) throw new Error("Vercel n'a pas retourné l'identifiant de publication.");

    let finished = false;
    const maxChecks = 60;
    for (let i = 0; i < maxChecks; i++) {
      const percent = Math.min(62 + Math.round((i / maxChecks) * 34), 96);
      setProgress("En cours de traitement", "Les fichiers sont sur GitHub. Vercel construit et prépare votre site public...", true, percent + "%");
      await new Promise(resolve => setTimeout(resolve, 4000));
      const state = await callFunction({
        action: "status",
        deploymentId: deployed.deploymentId
      });

      if (state.readyState === "READY") {
        const url = state.url || deployed.url;
        if (!url) throw new Error("Le site est prêt, mais Vercel n'a pas retourné son lien.");
        const publicUrl = url.startsWith("http") ? url : "https://" + url;
        $("siteLink").href = publicUrl;
        $("siteLink").textContent = publicUrl;
        $("openSite").href = publicUrl;
        $("result").classList.remove("hidden");
        $("progressTitle").textContent = "Publication terminée";
        $("progressText").textContent = "Votre site est maintenant accessible au public.";
        $("progressBar").classList.remove("moving");
        $("progressBar").style.width = "100%";
        $("progress").scrollIntoView({ behavior: "smooth", block: "center" });
        $("result").scrollIntoView({ behavior: "smooth", block: "center" });
        finished = true;
        break;
      }
      if (state.readyState === "ERROR" || state.readyState === "CANCELED") {
        throw new Error(state.errorMessage || "Vercel n'a pas réussi à publier le site. Ouvrez les logs du déploiement dans Vercel.");
      }
    }
    if (!finished) {
      throw new Error("La publication prend plus de temps que prévu. Réessayez de vérifier l'état du déploiement dans Vercel.");
    }
  } catch (err) {
    showError("Erreur de publication : " + (err.message || "Une erreur est survenue."));
    $("publishPanel").classList.remove("hidden");
  } finally {
    $("publish").disabled = false;
    $("generate").disabled = false;
  }
});

$("copy").addEventListener("click", async () => {
  const url = $("siteLink").href;
  try {
    await navigator.clipboard.writeText(url);
    $("copy").textContent = "Lien copié ✓";
  } catch (_) {
    $("copy").textContent = "Sélectionnez et copiez le lien";
  }
});

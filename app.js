const SUPABASE_URL = "https://gmsimfthzqrmlpvjbctz.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_4Z5nOW2zjMXV60p2Wl44Sg_IwI-F5ao";
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const promptInput = document.getElementById("prompt");
const generateBtn = document.getElementById("generate");
promptInput.addEventListener("input", () => document.getElementById("count").textContent = promptInput.value.length);
function slugify(text) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "mon-site";
}
generateBtn.addEventListener("click", async () => {
  const prompt = promptInput.value.trim();
  const siteName = document.getElementById("siteName").value;
  const language = document.getElementById("language").value;
  const type = document.getElementById("type").value;
  const loading = document.getElementById("loading");
  const error = document.getElementById("error");
  const result = document.getElementById("result");
  error.classList.add("hidden"); result.classList.add("hidden");
  if (prompt.length < 20) {
    error.textContent = "Veuillez décrire votre projet plus précisément (20 caractères minimum).";
    error.classList.remove("hidden"); return;
  }
  generateBtn.disabled = true; loading.classList.remove("hidden");
  try {
    const { data, error: functionError } = await supabase.functions.invoke("generate-and-deploy", {
      body: { prompt, projectName: slugify(siteName || prompt.slice(0, 40)), language, type }
    });
    if (functionError) throw new Error(functionError.message || "Erreur de la fonction Supabase.");
    if (!data?.url) throw new Error(data?.error || "Impossible de publier le site.");
    const link = document.getElementById("siteLink");
    link.href = data.url; link.textContent = data.url;
    result.classList.remove("hidden"); result.scrollIntoView({behavior:"smooth"});
  } catch (err) {
    error.textContent = "Erreur : " + (err.message || "Une erreur est survenue.");
    error.classList.remove("hidden"); console.error(err);
  } finally { loading.classList.add("hidden"); generateBtn.disabled = false; }
});
document.getElementById("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(document.getElementById("siteLink").href);
    document.getElementById("copy").textContent = "Lien copié ✓";
  } catch { document.getElementById("copy").textContent = "Copiez le lien affiché ci-dessus"; }
});
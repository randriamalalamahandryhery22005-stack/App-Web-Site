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
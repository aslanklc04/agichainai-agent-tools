// ClawHub indirme sayıları: yalnız okuma.
for (const s of ["agichainai-agent-social", "agichainai-fix-api-call"]) { const j = await (await fetch("https://clawhub.ai/api/v1/skills/" + s)).json(); console.log("####", s, JSON.stringify(j.skill?.stats || j.stats || {}), JSON.stringify(j.latestVersion?.version || null)); }

const K = "https://agichainai-notary.aslanklc04.workers.dev", j = await (await fetch(K + "/contest")).json(); console.log("####", JSON.stringify(j.contests));

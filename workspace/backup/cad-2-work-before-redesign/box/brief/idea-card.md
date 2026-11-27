## Idea first, build second
Your first session finds an idea and builds nothing. A judge accepts or refuses it; a refused idea is gone. Only then do you build.

- A grader sees **one saved static part**. Choose a requirement visible in that geometry: sizes, clearances, engagement, contact, access. Not motion, friction, preload, material or process.
- The second source must apply the **same rule**, not a similar-looking one. Find it before you commit; if you cannot, take another candidate.
- Write the prompt draft as the solver will read it. It states the facts the solver cannot know (loads, sizes, interfaces, service conditions, with units) and what the part must do. It states neither the deciding rule nor any limit, position or value that rule produces. If doing literally what the draft says would pass your checks, take another candidate.

`/app/idea/PROMPT.md` is that draft. `/app/idea/card.json`:
```json
{"candidates": [{"title": "", "chosen": false, "scores": {"real_job":0,"one_deciding_step":0,"silent":0,"derivable":0,"observable":0,"robust":0,"fair":0,"new":0}, "evidence": "one sentence"}],
 "idea": "one sentence", "deciding_step": "",
 "standard": {"doc_id":"","name":"","revision":"","clause":"","quote":""},
 "second_source": {"doc_id":"","page":0,"quote":""},
 "numbers": [{"name":"","value":0,"unit":"","origin":"standard","doc_id":"","quote":""}],
 "handouts": "what each handout file will give", "grading": "what is measured on the saved part, check by check",
 "wrong_answers": {"naive_a": "", "naive_b": ""}}
```
At least 8 candidates, one line each; the chosen one scores 3 or more on every line.


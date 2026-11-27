## Idea first, build second
Your first session finds an idea and builds nothing. A judge accepts or refuses it; a refused idea is gone. Only then do you build.

- A grader sees **one saved static part**. Choose a requirement visible in that geometry: sizes, clearances, engagement, contact, access. Not motion, friction, preload, material or process.
- The second source must apply the **same rule**, not a similar-looking one. Find it before you commit; if you cannot, take another candidate.
- Write the prompt draft as the solver will read it. It states the facts the solver cannot know (loads, sizes, interfaces, service conditions, with units) and what the part must do. It states neither the deciding rule nor any limit, position or value that rule produces. If doing literally what the draft says would pass your checks, take another candidate.

`/app/idea/chain.py` computes the chain from the given facts and prints each result; run it. `/app/idea/PROMPT.md` is that draft. `/app/idea/card.json`:
```json
{"candidates": [{"title": "", "chosen": false, "scores": {"real_job":0,"one_deciding_step":0,"silent":0,"derivable":0,"observable":0,"robust":0,"fair":0,"new":0}, "evidence": "one sentence"}],
 "idea": "one sentence", "deciding_step": "",
 "chain": [{"step": "", "inputs": "given facts, or the result of an earlier step", "rule": "document, section and relation used", "result": "value with unit"}],
 "decisions": [{"decision": "", "wrong_choice": "what a strong solver would do instead", "source": "document and section, or prompt fact, that settles it", "check": "the check this alone fails"}],
 "standard": {"doc_id":"","name":"","revision":"","clause":"","quote":""},
 "second_source": {"doc_id":"","page":0,"quote":""},
 "numbers": [{"name":"","value":0,"unit":"","origin":"standard","doc_id":"","quote":""}],
 "handouts": "what each handout file will give", "grading": "what is measured on the saved part, check by check",
 "wrong_answers": {"naive_a": "", "naive_b": ""}}
```
At least 8 candidates, one line each; the chosen one scores 3 or more on every line.

## The chain (CAD)
At least three real calculations in order, each using the one before, from the loads, materials and service facts you give, through the standard's procedure, to a size or position the grader measures. A mistake at any step must give a part that fails. One design rule ("add a lock", "extend the guard") is not a chain, and neither is a table lookup.

## Independent decisions (CAD)
Platform results so far: one design rule was passed 10 runs of 10; a calculation chain with one subtle step was passed 8 of 10. Load times factor, then the smallest listed size, then an obvious lock: solved every time. Give at least three judgement calls that fail separately, each with its own check, for example: which of several failure modes governs, which end of a tolerance stack is the worst case for this feature, which condition of a clause applies here, which of two similar factors the standard uses. Getting one right must not settle another.

## What the judge refuses
Answer each against your own draft before you stop.
1. Would a strong solver pass by doing what the prompt and handouts say? Is any graded limit, factor or rule stated there?
2. Is it really three dependent calculations, each changing the part?
3. Does `chain.py` give your numbers, in the worst case and in the right direction and side?
4. Is every deciding rule mandatory ("shall"), or does your prompt make the objective require it? A "should" alone fails.
5. Does the second source apply the **same** rule, not a neighbouring one?
6. Can every check be measured on one saved static part, and would each wrong answer be made by a capable engineer?

## Two things the free check often catches
- `numbers` holds physical values that stand literally in their quotation. Do not list factors of 0 or 1, yes/no choices or methods there.
- `standard.clause` is the number exactly as printed in the library text (for example `4.6.2`), without requirement tags in brackets.
- The draft prompt names the standard exactly as `standard.name` does.


# Runtime instruction for the quality review (stage 5)

Review the public brief and handouts first, as an engineer solving offline. List every obligation and every unstated input. Then review the private files: requirement map, sources, gold, grader and the two mistakes. Recompute the deciding threshold from the cited source and check its edition and scope.

Answer these, with evidence, as pass or fail:
1. Does the prompt hint at the clause, the cause or the method?
2. Can the deciding step be derived offline from the handouts and the named standard?
3. Does every scored number come from the brief, a handout or the standard, and does each measured check have an allowance?
4. Is any designer-free size being checked against gold?
5. Would a valid design that differs from gold (another bought size, another fixing) pass?
6. Is each mistake one a capable engineer would really make, and does it fail only its named checks?
7. Does the prompt ask for both /app/part.FCStd and /app/part.py, with no PDF handouts?
8. Is anything private in the model's folder?

Return a machine-readable result per question and the corrections needed. Do not claim platform acceptance. That comes only from the platform.

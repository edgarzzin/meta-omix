from __future__ import annotations

from typing import Literal

from app.ai.providers.base import ChatMessage

Style = Literal["overview", "analysis", "biomarker", "reanalysis-plan"]
Locale = Literal["en", "pt-BR"]

_USER_TEMPLATES: dict[tuple[Style, Locale], str] = {
    ("overview", "en"): """\
You are summarizing a public biological dataset. Use the metadata below.

Output sections in plain Markdown:
1. Summary — 2 to 4 sentences describing the dataset, organism, disease, tissue, and sample design.
2. Why it matters — why this dataset could be valuable for new research (volume, quality, gaps).
3. Why it may be underexplored — citation count, time since release, lack of derived studies.
4. Suggested analyses — bullet list of 4–6 computational analyses.
5. Limitations — bullet list of 2–4 caveats (batch effects, metadata gaps, etc.).

Be factual. If a field is missing, say so. Never fabricate sample counts or citations.

Metadata:
{text}
""",
    ("overview", "pt-BR"): """\
Você está sumarizando um dataset biológico público. Use os metadados abaixo.

Seções em Markdown simples:
1. Resumo — 2 a 4 frases descrevendo o dataset, organismo, doença, tecido e desenho amostral.
2. Por que importa — por que este dataset pode ser valioso para nova pesquisa (volume, qualidade, lacunas).
3. Por que pode estar subexplorado — citações, tempo desde a publicação, ausência de estudos derivados.
4. Análises sugeridas — lista de 4–6 análises computacionais.
5. Limitações — lista de 2–4 ressalvas (batch effects, metadados incompletos, etc.).

Seja factual. Se um campo estiver ausente, diga. Nunca invente contagens nem citações.

Metadados:
{text}
""",
    ("analysis", "en"): """\
Given the dataset metadata below, propose a structured plan of computational
analyses with rationale, expected output, and required tooling. 4–6 items max.

Metadata:
{text}
""",
    ("biomarker", "en"): """\
Given the dataset metadata below, suggest a biomarker discovery plan focused
on differential expression and machine-learning classification, including
cross-validation strategy, validation cohort recommendations from public data,
and statistical considerations. Be conservative.

Metadata:
{text}
""",
    ("reanalysis-plan", "en"): """\
Given the dataset metadata below, draft a reanalysis plan: input checks,
pre-processing, normalization, downstream analyses, validation, and risks.

Metadata:
{text}
""",
}


def build_summarize_messages(
    *,
    text: str,
    style: Style = "overview",
    locale: Locale = "en",
    instructions: str | None = None,
) -> list[ChatMessage]:
    template = _USER_TEMPLATES.get((style, locale)) or _USER_TEMPLATES.get((style, "en"))
    if template is None:
        template = _USER_TEMPLATES[("overview", "en")]
    user_content = template.format(text=text)
    if instructions:
        user_content = f"{user_content}\n\nAdditional instructions:\n{instructions}"
    return [ChatMessage(role="user", content=user_content)]

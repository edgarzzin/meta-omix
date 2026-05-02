"""scikit-bio alpha and beta diversity for microbiome OTU table."""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
from skbio.diversity import alpha_diversity, beta_diversity

snakemake = snakemake  # type: ignore[name-defined]

otu_path = Path(snakemake.input.otu)
out_alpha = Path(snakemake.output.alpha)
out_beta = Path(snakemake.output.beta)

table = pd.read_csv(otu_path, sep="\t", index_col=0)
counts = table.values.astype(int)
ids = list(table.index)

shannon = alpha_diversity("shannon", counts, ids=ids)
chao1 = alpha_diversity("chao1", counts, ids=ids)
observed = alpha_diversity("observed_otus", counts, ids=ids)
alpha = pd.DataFrame(
    {
        "shannon": shannon,
        "chao1": chao1,
        "observed_otus": observed,
    },
    index=ids,
)
out_alpha.parent.mkdir(parents=True, exist_ok=True)
alpha.to_csv(out_alpha, sep="\t")

# Use Bray-Curtis as a portable proxy when no phylogeny is provided.
beta = beta_diversity("braycurtis", counts, ids=ids)
mat = pd.DataFrame(beta.data, index=ids, columns=ids)
mat.to_csv(out_beta, sep="\t")

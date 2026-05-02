"""DESeq2 wrapper invoked by Snakemake."""

from __future__ import annotations

from pathlib import Path

import pandas as pd
from pydeseq2.dds import DeseqDataSet
from pydeseq2.ds import DeseqStats

snakemake = snakemake  # type: ignore[name-defined]

quants = list(snakemake.input.quants)
output = Path(snakemake.output[0])
contrast = list(snakemake.params.contrast)
coldata_path = Path(snakemake.params.coldata)

frames = []
for quant in quants:
    sample = Path(quant).parent.name
    df = pd.read_csv(quant, sep="\t", index_col="Name")[["NumReads"]].rename(columns={"NumReads": sample})
    frames.append(df)
counts = pd.concat(frames, axis=1).fillna(0).astype(int).T
metadata = pd.read_csv(coldata_path, index_col="sample")

dds = DeseqDataSet(counts=counts, metadata=metadata, design_factors=contrast[0])
dds.deseq2()
ds = DeseqStats(dds, contrast=tuple(contrast))
ds.summary()
output.parent.mkdir(parents=True, exist_ok=True)
ds.results_df.to_csv(output, sep="\t")

"""scanpy QC + clustering for the PBMC 3k starter."""

from __future__ import annotations

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import scanpy as sc

snakemake = snakemake  # type: ignore[name-defined]

raw_dir = Path(str(snakemake.input[0]))
output_markers = Path(snakemake.output.markers)
output_umap = Path(snakemake.output.umap)
config = snakemake.config

sc.settings.set_figure_params(dpi=80, facecolor="white")
adata = sc.read_10x_mtx(raw_dir / "hg19", var_names="gene_symbols", cache=True)
adata.var_names_make_unique()

sc.pp.filter_cells(adata, min_genes=200)
sc.pp.filter_genes(adata, min_cells=3)
adata.var["mt"] = adata.var_names.str.startswith("MT-")
sc.pp.calculate_qc_metrics(adata, qc_vars=["mt"], percent_top=None, log1p=False, inplace=True)
adata = adata[adata.obs.n_genes_by_counts < 2500, :]
adata = adata[adata.obs.pct_counts_mt < 5, :]
sc.pp.normalize_total(adata, target_sum=1e4)
sc.pp.log1p(adata)
sc.pp.highly_variable_genes(adata, min_mean=0.0125, max_mean=3, min_disp=0.5)
adata = adata[:, adata.var.highly_variable]
sc.pp.regress_out(adata, ["total_counts", "pct_counts_mt"])
sc.pp.scale(adata, max_value=10)
sc.tl.pca(adata, svd_solver="arpack", random_state=int(config.get("random_state", 42)))
sc.pp.neighbors(adata, n_neighbors=int(config.get("n_neighbors", 15)), n_pcs=int(config.get("n_pcs", 40)))
sc.tl.leiden(adata, resolution=float(config.get("resolution", 0.6)), random_state=int(config.get("random_state", 42)))
sc.tl.umap(adata, random_state=int(config.get("random_state", 42)))

output_umap.parent.mkdir(parents=True, exist_ok=True)
fig = sc.pl.umap(adata, color="leiden", show=False, return_fig=True)
fig.savefig(output_umap, bbox_inches="tight")
plt.close(fig)

sc.tl.rank_genes_groups(adata, "leiden", method="wilcoxon")
markers = sc.get.rank_genes_groups_df(adata, group=None)
markers.to_csv(output_markers, index=False)

"use client";

import { ExternalLinkIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export interface OntologyTerm {
  id: string;
  ontology: string;
  label: string;
  description?: string | null;
}

export interface OntologyChipsProps {
  terms: OntologyTerm[];
  className?: string;
  max?: number;
}

const ONTOLOGY_COLORS: Record<string, string> = {
  MeSH: "bg-[var(--accent-soft-bg)] text-[var(--accent-default)] ring-[var(--accent-default)]/30",
  Mondo: "bg-[var(--purple-100)] text-[var(--purple-700)] ring-[var(--purple-300)]",
  HPO: "bg-[var(--cyan-100)] text-[var(--cyan-700)] ring-[var(--cyan-300)]",
  EFO: "bg-[var(--blue-100)] text-[var(--blue-700)] ring-[var(--blue-300)]",
  UMLS: "bg-[var(--orange-100)] text-[var(--orange-700)] ring-[var(--orange-300)]",
  DOID: "bg-[var(--pink-100)] text-[var(--pink-700)] ring-[var(--pink-300)]",
  UBERON: "bg-[var(--green-100)] text-[var(--green-700)] ring-[var(--green-300)]",
  CL: "bg-[var(--teal-100)] text-[var(--teal-700)] ring-[var(--teal-300)]",
  OBI: "bg-[var(--gray-100)] text-[var(--gray-700)] ring-[var(--gray-300)]",
};

const FALLBACK_COLOR =
  "bg-[var(--bg-subtle)] text-[var(--fg-default)] ring-[var(--border-subtle)]";

const ONTOLOGY_URLS: Record<string, (id: string) => string> = {
  MeSH: (id) => `https://meshb.nlm.nih.gov/record/ui?ui=${encodeURIComponent(id)}`,
  Mondo: (id) =>
    `https://www.ebi.ac.uk/ols/ontologies/mondo/terms?iri=http://purl.obolibrary.org/obo/MONDO_${encodeURIComponent(
      id.replace(/^MONDO[:_]?/i, ""),
    )}`,
  HPO: (id) =>
    `https://hpo.jax.org/app/browse/term/HP:${encodeURIComponent(id.replace(/^HP[:_]?/i, ""))}`,
  EFO: (id) =>
    `https://www.ebi.ac.uk/ols/ontologies/efo/terms?iri=http://www.ebi.ac.uk/efo/EFO_${encodeURIComponent(
      id.replace(/^EFO[:_]?/i, ""),
    )}`,
  UMLS: (id) => `https://uts.nlm.nih.gov/uts/umls/concept/${encodeURIComponent(id)}`,
  DOID: (id) =>
    `https://www.ebi.ac.uk/ols/ontologies/doid/terms?iri=http://purl.obolibrary.org/obo/DOID_${encodeURIComponent(
      id.replace(/^DOID[:_]?/i, ""),
    )}`,
  UBERON: (id) =>
    `https://www.ebi.ac.uk/ols/ontologies/uberon/terms?iri=http://purl.obolibrary.org/obo/UBERON_${encodeURIComponent(
      id.replace(/^UBERON[:_]?/i, ""),
    )}`,
  CL: (id) =>
    `https://www.ebi.ac.uk/ols/ontologies/cl/terms?iri=http://purl.obolibrary.org/obo/CL_${encodeURIComponent(
      id.replace(/^CL[:_]?/i, ""),
    )}`,
  OBI: (id) =>
    `https://www.ebi.ac.uk/ols/ontologies/obi/terms?iri=http://purl.obolibrary.org/obo/OBI_${encodeURIComponent(
      id.replace(/^OBI[:_]?/i, ""),
    )}`,
};

export function OntologyChips({ terms, className, max = 12 }: OntologyChipsProps) {
  const visible = terms.slice(0, max);
  const overflow = terms.length - visible.length;
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {visible.map((term) => {
        const url = ONTOLOGY_URLS[term.ontology]?.(term.id);
        const colors = ONTOLOGY_COLORS[term.ontology] ?? FALLBACK_COLOR;
        const Inner = (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-[var(--radius-full)] px-2 py-0.5 text-[var(--text-2xs)] font-medium ring-1 transition-colors",
              colors,
            )}
            title={term.description ?? `${term.ontology}:${term.id}`}
          >
            <span className="font-mono uppercase tracking-[var(--tracking-wide)] opacity-80">
              {term.ontology}
            </span>
            <span className="font-medium">{term.label}</span>
            {url ? <ExternalLinkIcon className="size-3 opacity-70" aria-hidden /> : null}
          </span>
        );
        if (!url) {
          return <span key={`${term.ontology}-${term.id}`}>{Inner}</span>;
        }
        return (
          <a
            key={`${term.ontology}-${term.id}`}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:scale-[1.02] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-default)] motion-reduce:hover:scale-100"
          >
            {Inner}
          </a>
        );
      })}
      {overflow > 0 ? (
        <span className="inline-flex items-center rounded-[var(--radius-full)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--text-2xs)] text-[var(--fg-muted)]">
          +{overflow} more
        </span>
      ) : null}
    </div>
  );
}

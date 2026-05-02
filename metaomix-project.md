# BioGoldmine — Open Source AI for Discovering Underexplored Biological Datasets

> **Uma plataforma open source para encontrar, ranquear, analisar e transformar datasets biológicos públicos “esquecidos” em oportunidades reais de pesquisa.**

---

## Sumário

1. [Visão Geral](#1-visão-geral)
2. [Problema](#2-problema)
3. [Solução](#3-solução)
4. [Por que isso pode ser revolucionário](#4-por-que-isso-pode-ser-revolucionário)
5. [Público-alvo](#5-público-alvo)
6. [Conceito central: Opportunity Score](#6-conceito-central-opportunity-score)
7. [Funcionalidades principais](#7-funcionalidades-principais)
8. [Funcionalidades avançadas](#8-funcionalidades-avançadas)
9. [Arquitetura do sistema](#9-arquitetura-do-sistema)
10. [Stack recomendada](#10-stack-recomendada)
11. [Fontes de dados](#11-fontes-de-dados)
12. [Modelo de dados](#12-modelo-de-dados)
13. [Pipeline de ingestão](#13-pipeline-de-ingestão)
14. [Sistema de ranking](#14-sistema-de-ranking)
15. [IA e NLP](#15-ia-e-nlp)
16. [Interface do produto](#16-interface-do-produto)
17. [MVP](#17-mvp)
18. [Roadmap completo](#18-roadmap-completo)
19. [Diferenciais competitivos](#19-diferenciais-competitivos)
20. [Estratégia open source](#20-estratégia-open-source)
21. [Governança e segurança](#21-governança-e-segurança)
22. [Como evitar riscos biológicos](#22-como-evitar-riscos-biológicos)
23. [Possíveis extensões futuras](#23-possíveis-extensões-futuras)
24. [Monetização opcional](#24-monetização-opcional)
25. [Como lançar e divulgar](#25-como-lançar-e-divulgar)
26. [Tarefas técnicas iniciais](#26-tarefas-técnicas-iniciais)
27. [Estrutura de repositório](#27-estrutura-de-repositório)
28. [Prompt de posicionamento](#28-prompt-de-posicionamento)
29. [Conclusão](#29-conclusão)

---

# 1. Visão Geral

**BioGoldmine** é uma plataforma open source que usa inteligência artificial, bioinformática, processamento de linguagem natural e mineração de dados científicos para descobrir datasets biológicos públicos que possuem alto potencial científico, mas foram pouco explorados.

A ideia central é simples:

> Existem milhares de datasets biológicos públicos em bases como GEO, SRA, ArrayExpress, Zenodo e outras. Muitos contêm dados valiosos, mas são difíceis de encontrar, mal descritos, pouco reutilizados ou nunca foram reanalisados com técnicas modernas de IA.

O BioGoldmine tenta resolver isso criando um mecanismo que:

- coleta datasets biológicos públicos;
- entende metadados e contexto científico;
- mede o quanto cada dataset foi explorado;
- identifica oportunidades de pesquisa;
- recomenda análises possíveis;
- gera relatórios automáticos;
- ajuda pesquisadores a encontrar “ouro escondido” em dados já existentes.

---

# 2. Problema

A biologia moderna gera uma quantidade absurda de dados.

Exemplos:

- RNA-seq;
- single-cell RNA-seq;
- microbioma;
- proteômica;
- metabolômica;
- genômica;
- epigenômica;
- dados clínicos associados;
- imagens biomédicas;
- ensaios funcionais.

O problema é que muitos desses dados ficam presos em bases públicas, com baixa reutilização.

## Problemas reais

### 2.1 Datasets difíceis de encontrar

Pesquisadores geralmente precisam procurar manualmente em várias bases:

- GEO;
- SRA;
- PubMed;
- BioProject;
- Zenodo;
- Figshare;
- European Nucleotide Archive;
- ArrayExpress;
- Human Cell Atlas;
- Open Targets;
- Expression Atlas.

Cada base tem uma interface diferente, metadados diferentes e formatos diferentes.

---

### 2.2 Metadados ruins

Muitos datasets têm descrições incompletas ou confusas.

Exemplo:

```text
Title: RNA-seq in treated samples
Organism: Homo sapiens
Summary: We performed RNA-seq analysis...
```

Isso não diz claramente:

- qual doença foi estudada;
- quais grupos existem;
- se há controle saudável;
- quantas amostras existem;
- se há dados clínicos;
- qual tecnologia foi usada;
- qual tecido foi analisado;
- se o dataset é útil para reanálise.

---

### 2.3 Datasets subexplorados

Alguns datasets possuem:

- muitas amostras;
- doença relevante;
- dados de boa qualidade;
- controles adequados;
- metadados ricos;
- poucos papers derivados;
- pouca atenção científica.

Esses datasets podem ser uma mina de ouro para:

- novos biomarcadores;
- novas hipóteses;
- meta-análises;
- validação de estudos;
- treinamento de modelos;
- descoberta de padrões.

---

### 2.4 Barreiras técnicas

Mesmo quando um dataset é bom, muitos pesquisadores não conseguem aproveitá-lo porque precisam:

- baixar arquivos grandes;
- entender formatos biológicos complexos;
- configurar pipelines;
- normalizar dados;
- interpretar resultados;
- criar gráficos;
- escrever relatórios.

BioGoldmine pode reduzir essa barreira.

---

# 3. Solução

BioGoldmine funciona como um **motor de descoberta científica**.

A plataforma deve responder perguntas como:

- “Quais datasets de câncer de pulmão têm alto número de amostras e poucos estudos derivados?”
- “Quais datasets de microbioma sobre depressão foram pouco reanalisados?”
- “Existe algum dataset público de Alzheimer com metadados clínicos bons?”
- “Quais datasets antigos poderiam ser reavaliados com modelos modernos?”
- “Quais estudos têm dados suficientes para treinar um classificador?”
- “Quais datasets parecem bons para procurar biomarcadores?”

---

## Proposta de valor

### Para pesquisadores

> “Encontre rapidamente datasets úteis para novas descobertas.”

### Para estudantes

> “Ache projetos reais de bioinformática para estudar e publicar.”

### Para laboratórios pequenos

> “Faça pesquisa usando dados públicos sem precisar gerar dados caros.”

### Para desenvolvedores open source

> “Construa ferramentas de bioinformática úteis com impacto real.”

### Para revisores e meta-analistas

> “Descubra datasets relevantes para revisões sistemáticas e validação cruzada.”

---

# 4. Por que isso pode ser revolucionário

BioGoldmine não é “mais um buscador de papers”.

Ele busca **oportunidades científicas**.

A diferença é que o foco não está apenas em encontrar informações, mas em responder:

> “Esse dataset vale ser reanalisado?”

Isso é poderoso porque:

1. Dados públicos já existem.
2. Muitos foram gerados com dinheiro público.
3. Muitos estão subutilizados.
4. IA moderna pode extrair novos padrões.
5. Pesquisadores precisam de melhores ferramentas para navegar esse volume de dados.

---

## Grande tese do projeto

> O futuro da biotecnologia computacional não será apenas gerar novos dados, mas também redescobrir valor em dados antigos usando IA moderna.

---

# 5. Público-alvo

## Usuários primários

- estudantes de biologia;
- estudantes de bioinformática;
- pesquisadores acadêmicos;
- cientistas de dados interessados em biologia;
- laboratórios pequenos;
- grupos de pesquisa sem orçamento para gerar dados próprios.

## Usuários secundários

- empresas de biotech;
- jornalistas científicos;
- revisores sistemáticos;
- professores;
- comunidades open science;
- makers de ferramentas científicas.

---

# 6. Conceito central: Opportunity Score

O coração do BioGoldmine é o **Opportunity Score**.

Ele é uma pontuação que tenta estimar o potencial de um dataset para gerar novas descobertas.

Exemplo:

```text
Dataset: GSE123456
Disease: Alzheimer
Samples: 420
Data type: RNA-seq
Citations: 3
Metadata quality: High
Publications derived: Low
Opportunity Score: 91/100
```

---

## Objetivo do Opportunity Score

O score deve identificar datasets com combinação de:

- alto valor científico;
- boa qualidade;
- baixa exploração;
- boa quantidade de amostras;
- relevância biomédica;
- facilidade de reanálise;
- metadados ricos;
- compatibilidade com pipelines modernos.

---

## Componentes do score

### 6.1 Sample Score

Mede o tamanho do dataset.

Exemplo:

| Número de amostras | Pontuação |
|---:|---:|
| 1–10 | baixa |
| 11–50 | média |
| 51–200 | alta |
| 200+ | muito alta |

---

### 6.2 Metadata Quality Score

Avalia se os metadados são úteis.

Critérios:

- possui doença clara;
- possui organismo;
- possui tecido;
- possui grupo controle;
- possui condição experimental;
- possui idade/sexo quando relevante;
- possui tecnologia;
- possui protocolo;
- possui links para arquivos brutos;
- possui descrição compreensível.

---

### 6.3 Underexploration Score

Mede se o dataset foi pouco explorado.

Possíveis sinais:

- poucas citações;
- poucos papers derivados;
- dataset antigo com pouca reutilização;
- baixo número de análises secundárias;
- ausência de notebooks públicos;
- pouca presença em GitHub/Kaggle.

---

### 6.4 Disease Relevance Score

Avalia relevância biomédica.

Exemplos de áreas com alta relevância:

- câncer;
- Alzheimer;
- Parkinson;
- doenças autoimunes;
- diabetes;
- depressão;
- doenças cardiovasculares;
- doenças raras;
- resistência antimicrobiana;
- envelhecimento;
- inflamação crônica.

---

### 6.5 Data Type Score

Alguns tipos de dados são mais fáceis de reanalisar ou possuem maior demanda.

Exemplo:

| Tipo de dado | Potencial |
|---|---|
| RNA-seq | alto |
| single-cell RNA-seq | muito alto |
| microbioma | alto |
| proteômica | médio/alto |
| metabolômica | médio |
| microarray antigo | médio |
| imagens biomédicas | alto, mas mais complexo |

---

### 6.6 Recency Score

Datasets recentes podem ser úteis porque usam tecnologias modernas.

Datasets antigos também podem ser úteis se foram pouco reanalisados.

Portanto, a fórmula deve equilibrar:

- novidade;
- esquecimento;
- qualidade;
- volume.

---

## Fórmula inicial simples

```text
Opportunity Score =
  0.25 * Sample Score
+ 0.25 * Metadata Quality Score
+ 0.20 * Underexploration Score
+ 0.15 * Disease Relevance Score
+ 0.10 * Data Type Score
+ 0.05 * Recency/Rediscovery Score
```

Essa fórmula pode mudar com o tempo.

---

# 7. Funcionalidades principais

## 7.1 Busca inteligente

O usuário deve poder buscar por:

- doença;
- organismo;
- tecido;
- tipo de dado;
- número mínimo de amostras;
- tecnologia;
- data;
- base de origem;
- disponibilidade de arquivos brutos;
- score mínimo;
- grau de exploração.

Exemplo:

```text
Find underexplored RNA-seq datasets about psoriasis with more than 100 samples.
```

---

## 7.2 Ranking de oportunidades

A plataforma lista datasets como cards.

Cada card mostra:

- título;
- ID;
- fonte;
- doença;
- organismo;
- número de amostras;
- tipo de dado;
- ano;
- citações;
- score;
- por que é interessante;
- possíveis análises.

---

## 7.3 Relatório automático

Para cada dataset, o sistema gera um relatório:

```markdown
# Dataset Report: GSEXXXXXX

## Summary
This dataset contains RNA-seq samples from patients with X disease and healthy controls.

## Why it matters
The disease is clinically relevant and the dataset has a large sample size.

## Why it may be underexplored
It has few citations and limited downstream analyses.

## Suggested analyses
- Differential expression analysis
- Biomarker discovery
- Pathway enrichment
- Machine learning classification
- Cross-dataset validation

## Limitations
- Metadata missing age information
- Batch effects possible
- Sample grouping requires manual validation
```

---

## 7.4 Dataset Explorer

Uma página detalhada para cada dataset.

Deve incluir:

- metadados;
- resumo;
- links originais;
- arquivos disponíveis;
- grupos de amostra;
- visualizações;
- papers relacionados;
- citações;
- possíveis pipelines;
- limitações.

---

## 7.5 Sugestão de análise

O sistema deve sugerir análises possíveis.

Exemplo:

Para RNA-seq:

- differential expression;
- PCA;
- volcano plot;
- pathway enrichment;
- gene set enrichment analysis;
- classification model;
- biomarker ranking;
- comparison with external datasets.

Para microbioma:

- alpha diversity;
- beta diversity;
- taxa abundance;
- differential abundance;
- disease/control classifier;
- ecological network analysis.

Para single-cell:

- clustering;
- cell type annotation;
- marker gene detection;
- trajectory analysis;
- differential abundance;
- cell-cell communication inference.

---

## 7.6 Exportação

O usuário pode exportar:

- relatório em Markdown;
- relatório em PDF;
- JSON do dataset;
- CSV com resultados;
- lista de datasets;
- notebook inicial;
- script de download;
- template de pipeline.

---

## 7.7 Coleções

Usuário pode criar coleções:

- “Cancer datasets to analyze”
- “Microbiome mental health”
- “Potential biomarker projects”
- “Datasets for student projects”

---

# 8. Funcionalidades avançadas

## 8.1 AI Research Assistant

Um chat dentro da plataforma.

Exemplo:

Usuário pergunta:

```text
Why is this dataset interesting?
```

IA responde:

```text
This dataset may be valuable because it contains 320 RNA-seq samples from a clinically relevant disease, includes matched controls, and has only 2 associated citations. It could be used for differential expression, biomarker discovery, and pathway enrichment.
```

---

## 8.2 Paper-to-Dataset Linking

O sistema conecta papers aos datasets usados.

Isso permite saber:

- quais papers geraram o dataset;
- quais papers reutilizaram o dataset;
- quais análises já foram feitas;
- quais oportunidades ainda faltam.

---

## 8.3 Dataset Similarity Search

Encontrar datasets parecidos.

Exemplo:

```text
Find datasets similar to this Alzheimer RNA-seq dataset, but with more samples.
```

Usa embeddings para comparar:

- doença;
- tecido;
- organismo;
- tecnologia;
- resumo;
- metadados.

---

## 8.4 Reanalysis Difficulty Score

Pontua o quão difícil é reanalisar.

Critérios:

- tamanho dos arquivos;
- formato dos dados;
- metadados completos;
- disponibilidade de raw counts;
- grupos bem definidos;
- necessidade de download pesado;
- existência de batch effects.

---

## 8.5 Automatic Notebook Generator

Gera notebook inicial para análise.

Exemplo:

- `01_download_data.ipynb`
- `02_metadata_cleaning.ipynb`
- `03_differential_expression.ipynb`
- `04_visualization.ipynb`
- `05_report.ipynb`

---

## 8.6 Dataset Alerts

Usuário pode seguir tópicos:

- “new cancer single-cell datasets”
- “underexplored microbiome depression datasets”
- “large RNA-seq datasets with controls”

Quando aparece algo novo, o sistema notifica.

---

## 8.7 Benchmark Mode

Comparar datasets para escolher o melhor.

Exemplo:

| Dataset | Samples | Metadata | Citations | Score | Difficulty |
|---|---:|---:|---:|---:|---:|
| GSE1 | 300 | High | 2 | 91 | Medium |
| GSE2 | 80 | Medium | 10 | 72 | Low |
| GSE3 | 500 | Low | 1 | 68 | High |

---

# 9. Arquitetura do sistema

Arquitetura recomendada:

```text
                ┌────────────────────────┐
                │        Frontend         │
                │ Next.js / React / Tailwind
                └───────────┬────────────┘
                            │
                            ▼
                ┌────────────────────────┐
                │        Backend          │
                │ FastAPI / Python        │
                └───────────┬────────────┘
                            │
          ┌─────────────────┼─────────────────┐
          ▼                 ▼                 ▼
┌────────────────┐ ┌────────────────┐ ┌────────────────┐
│ PostgreSQL      │ │ Vector DB       │ │ Object Storage │
│ metadata        │ │ embeddings      │ │ reports/cache   │
└────────────────┘ └────────────────┘ └────────────────┘
          │                 │
          ▼                 ▼
┌────────────────────────────────────────────┐
│              Data Ingestion Layer           │
│ GEO / SRA / PubMed / Zenodo / APIs          │
└────────────────────────────────────────────┘
          │
          ▼
┌────────────────────────────────────────────┐
│              Scoring Engine                 │
│ Opportunity Score / Quality / Difficulty    │
└────────────────────────────────────────────┘
          │
          ▼
┌────────────────────────────────────────────┐
│              AI Layer                       │
│ Summarization / embeddings / report gen     │
└────────────────────────────────────────────┘
```

---

# 10. Stack recomendada

## Frontend

- Next.js
- TypeScript
- Tailwind CSS
- shadcn/ui
- Recharts
- React Flow para grafos
- TanStack Table

## Backend

- Python
- FastAPI
- Pydantic
- SQLAlchemy
- Celery ou RQ
- Redis

## Banco de dados

- PostgreSQL
- pgvector
- SQLite no modo local/dev
- DuckDB para análise local

## IA/NLP

- Sentence Transformers
- BioBERT ou PubMedBERT
- SciBERT
- OpenAI API opcional
- Ollama/local models opcional
- spaCy com modelos científicos
- LangChain ou LlamaIndex, se necessário

## Bioinformática

- Biopython
- scanpy
- pandas
- numpy
- scipy
- scikit-learn
- gseapy
- anndata
- pybiomart

## Pipelines

- Snakemake
- Nextflow
- Docker
- Apptainer/Singularity futuramente

## Infra

- Docker Compose
- GitHub Actions
- Railway/Fly.io/Render para MVP
- Supabase opcional
- Vercel para frontend
- S3 compatível para cache

---

# 11. Fontes de dados

## Prioridade 1 — MVP

### GEO

Gene Expression Omnibus.

Ideal para:

- RNA-seq;
- microarray;
- expressão gênica;
- séries associadas a doenças.

Campos úteis:

- GSE ID;
- título;
- resumo;
- organismo;
- tipo de estudo;
- plataforma;
- número de amostras;
- metadados;
- links para amostras.

---

### PubMed

Usado para:

- conectar datasets a papers;
- contar citações indiretas;
- extrair contexto;
- entender doenças;
- encontrar estudos derivados.

---

## Prioridade 2

### SRA

Sequence Read Archive.

Contém arquivos brutos de sequenciamento.

Útil para:

- RNA-seq;
- DNA-seq;
- microbioma;
- metagenômica;
- ChIP-seq.

---

### BioProject

Agrupa projetos biológicos.

Útil para entender contexto de datasets maiores.

---

### Zenodo/Figshare

Contêm datasets suplementares.

Podem ter dados organizados e notebooks.

---

## Prioridade 3

### Human Cell Atlas

Focado em single-cell.

### Expression Atlas

Dados de expressão processados.

### Open Targets

Relação gene-doença.

### Reactome

Vias biológicas.

### UniProt

Proteínas.

### DrugBank/OpenFDA

Possíveis relações com drogas, com cuidado.

---

# 12. Modelo de dados

## Entidade: Dataset

```json
{
  "id": "GSE123456",
  "source": "GEO",
  "title": "RNA-seq analysis of disease X",
  "summary": "...",
  "organism": "Homo sapiens",
  "disease": "Alzheimer disease",
  "data_type": "RNA-seq",
  "sample_count": 240,
  "platform": "Illumina NovaSeq",
  "year": 2021,
  "raw_data_available": true,
  "processed_data_available": true,
  "metadata_quality_score": 82,
  "underexploration_score": 90,
  "opportunity_score": 88,
  "difficulty_score": 45,
  "citations_count": 3,
  "related_papers": ["PMID123", "PMID456"],
  "tags": ["neurodegeneration", "brain", "RNA-seq"],
  "created_at": "2026-04-26T00:00:00Z",
  "updated_at": "2026-04-26T00:00:00Z"
}
```

---

## Entidade: Sample

```json
{
  "id": "GSM123456",
  "dataset_id": "GSE123456",
  "title": "Patient sample 01",
  "organism": "Homo sapiens",
  "tissue": "brain",
  "condition": "disease",
  "age": "72",
  "sex": "female",
  "metadata": {}
}
```

---

## Entidade: Paper

```json
{
  "pmid": "12345678",
  "title": "Study title",
  "abstract": "...",
  "journal": "Journal Name",
  "year": 2022,
  "authors": [],
  "datasets_mentioned": ["GSE123456"]
}
```

---

## Entidade: ScoreBreakdown

```json
{
  "dataset_id": "GSE123456",
  "sample_score": 90,
  "metadata_score": 80,
  "underexploration_score": 95,
  "disease_relevance_score": 85,
  "data_type_score": 90,
  "recency_score": 70,
  "final_score": 88,
  "explanation": "Large dataset, few citations, high disease relevance."
}
```

---

# 13. Pipeline de ingestão

## Etapas

### 13.1 Coleta

Buscar datasets usando APIs ou scraping permitido.

Exemplo:

```text
Search GEO for:
- cancer RNA-seq
- Alzheimer RNA-seq
- microbiome depression
- autoimmune single-cell
```

---

### 13.2 Normalização

Converter metadados diferentes para um formato único.

Exemplo:

```text
"human" -> "Homo sapiens"
"RNA sequencing" -> "RNA-seq"
"Alzheimer's disease" -> "Alzheimer disease"
```

---

### 13.3 Enriquecimento

Adicionar informações externas:

- papers relacionados;
- citações;
- doença padronizada;
- termos MeSH;
- genes mencionados;
- organismos;
- tecidos;
- tecnologias.

---

### 13.4 Embeddings

Criar embeddings de:

- título;
- resumo;
- metadados;
- abstracts relacionados.

Isso permite busca semântica.

---

### 13.5 Scoring

Calcular:

- metadata quality;
- sample score;
- underexploration;
- disease relevance;
- difficulty;
- opportunity.

---

### 13.6 Indexação

Salvar no banco:

- PostgreSQL para metadados;
- pgvector para embeddings;
- cache em objeto/arquivo para relatórios.

---

# 14. Sistema de ranking

## Ranking padrão

Ordenar por:

```text
Opportunity Score DESC
Metadata Quality DESC
Difficulty ASC
Sample Count DESC
```

---

## Filtros importantes

- doença;
- organismo;
- tipo de dado;
- número de amostras;
- ano;
- citações máximas;
- score mínimo;
- dificuldade máxima;
- dados processados disponíveis;
- dados brutos disponíveis.

---

## Exemplo de query

```sql
SELECT *
FROM datasets
WHERE disease ILIKE '%Alzheimer%'
AND data_type = 'RNA-seq'
AND sample_count > 100
AND citations_count < 10
ORDER BY opportunity_score DESC;
```

---

# 15. IA e NLP

## Tarefas de IA

### 15.1 Classificação de tipo de dataset

Detectar se é:

- RNA-seq;
- microarray;
- microbioma;
- single-cell;
- proteômica;
- metabolômica;
- outro.

---

### 15.2 Extração de doença

Extrair doença do título/resumo/metadados.

Exemplo:

```text
"Transcriptomic analysis of peripheral blood in systemic lupus erythematosus"
```

Resultado:

```json
{
  "disease": "systemic lupus erythematosus",
  "category": "autoimmune disease"
}
```

---

### 15.3 Extração de organismo

Detectar:

- Homo sapiens;
- Mus musculus;
- Rattus norvegicus;
- microbiome;
- outros.

---

### 15.4 Resumo automático

Gerar resumo claro:

```text
This dataset contains RNA-seq data from human blood samples comparing lupus patients and healthy controls.
```

---

### 15.5 Sugestão de análises

Com base no tipo de dado:

```text
Recommended analyses:
1. Differential expression
2. Pathway enrichment
3. Biomarker discovery
4. Cross-validation with similar datasets
```

---

### 15.6 Explicabilidade do score

Não basta mostrar nota.

O sistema deve explicar:

```text
This dataset scored high because it has 280 samples, complete metadata, disease/control groups, and only 4 citations.
```

---

# 16. Interface do produto

## Páginas principais

### 16.1 Home

Objetivo: explicar rapidamente o produto.

Headline:

```text
Discover underexplored biological datasets with AI.
```

Subheadline:

```text
BioGoldmine finds public omics datasets with high scientific potential and low reuse.
```

CTA:

```text
Explore datasets
```

---

### 16.2 Search

Elementos:

- barra de busca grande;
- filtros laterais;
- cards de datasets;
- ordenação por score;
- chips de tags;
- opção de exportar.

---

### 16.3 Dataset Page

Seções:

1. Overview
2. Opportunity Score
3. Metadata
4. Samples
5. Related Papers
6. Suggested Analyses
7. Limitations
8. Export
9. Similar Datasets

---

### 16.4 Opportunity Dashboard

Mostra:

- melhores datasets da sessão;
- áreas com mais oportunidades;
- datasets grandes e pouco citados;
- novos datasets relevantes;
- rankings por doença.

---

### 16.5 Collections

Usuário pode salvar datasets.

---

### 16.6 Reports

Lista de relatórios gerados.

---

## Visual design

Estilo recomendado:

- clean;
- científico;
- moderno;
- escuro/claro;
- cards com scores visuais;
- gráficos simples;
- tabelas poderosas;
- visualização em rede para papers/datasets.

Cores possíveis:

- azul escuro;
- verde biotecnologia;
- branco;
- cinza claro;
- roxo leve para IA.

---

# 17. MVP

O MVP deve ser pequeno, mas impressionante.

## MVP v0.1

### Objetivo

Encontrar e ranquear datasets do GEO relacionados a algumas doenças.

### Escopo

Começar com 5 áreas:

1. câncer;
2. Alzheimer;
3. Parkinson;
4. depressão;
5. doenças autoimunes.

### Funcionalidades

- buscar datasets no GEO;
- extrair metadados principais;
- calcular sample score;
- calcular metadata score simples;
- estimar underexploration usando número de papers relacionados;
- gerar Opportunity Score;
- mostrar lista em frontend;
- abrir página de detalhe;
- gerar relatório Markdown.

---

## MVP v0.2

Adicionar:

- embeddings;
- busca semântica;
- PubMed linking;
- filtros avançados;
- exportação CSV;
- relatório gerado por IA.

---

## MVP v0.3

Adicionar:

- notebooks gerados automaticamente;
- similar datasets;
- collections;
- difficulty score;
- dashboard.

---

# 18. Roadmap completo

## sessão 1 — Fundação

- criar repositório;
- escrever README;
- definir licença;
- criar Docker Compose;
- criar backend FastAPI;
- criar frontend Next.js;
- configurar PostgreSQL;
- criar schema inicial.

---

## sessão 2 — Coleta de dados

- implementar cliente GEO;
- buscar datasets por termo;
- salvar metadados;
- normalizar organismos;
- contar amostras;
- armazenar fonte e links.

---

## sessão 3 — Scoring inicial

- implementar sample score;
- implementar metadata quality score;
- implementar score de data type;
- criar Opportunity Score v1;
- criar explicação textual do score.

---

## sessão 4 — Interface

- criar página de busca;
- criar cards;
- criar página do dataset;
- criar filtros;
- criar ordenação por score.

---

## sessão 5 — PubMed

- conectar PubMed;
- buscar papers relacionados;
- extrair PMIDs;
- estimar reutilização;
- melhorar underexploration score.

---

## sessão 6 — IA

- gerar embeddings;
- implementar busca semântica;
- resumo automático;
- sugestões de análise;
- relatório Markdown.

---

## sessão 7 — Exportação

- export CSV;
- export JSON;
- export Markdown;
- geração de notebook template.

---

## sessão 8 — Lançamento público

- melhorar README;
- criar demo online;
- publicar no GitHub;
- divulgar no Reddit, Hacker News, LinkedIn, X/Twitter;
- buscar feedback de pesquisadores.

---

# 19. Diferenciais competitivos

## Não é apenas busca

Bases atuais deixam o usuário pesquisar.

BioGoldmine recomenda oportunidades.

---

## Não é apenas paper search

O foco é dataset, não artigo.

---

## Explica o porquê

O sistema mostra:

- por que o dataset é promissor;
- por que foi pouco explorado;
- quais análises são possíveis;
- quais limitações existem.

---

## Open source

Pesquisadores podem auditar, contribuir e adaptar.

---

## Local-first no futuro

Pode rodar localmente para labs que não querem enviar dados para nuvem.

---

# 20. Estratégia open source

## Licença recomendada

### Apache 2.0

Boa para:

- uso acadêmico;
- uso comercial;
- colaboração;
- proteção de patente.

Alternativa:

### MIT

Mais simples e permissiva.

---

## Estrutura da comunidade

Criar:

- GitHub Discussions;
- issues com labels;
- roadmap público;
- contributing guide;
- code of conduct;
- good first issues;
- docs para desenvolvedores.

---

## Tipos de contribuidores

- bioinformatas;
- devs frontend;
- devs backend;
- cientistas de dados;
- pesquisadores;
- estudantes;
- designers;
- curadores de datasets.

---

## Labels úteis no GitHub

```text
good first issue
help wanted
bioinformatics
frontend
backend
scoring
data-ingestion
documentation
bug
feature
research-needed
```

---

# 21. Governança e segurança

BioGoldmine deve ser uma ferramenta segura e responsável.

## Princípios

1. Não fornecer protocolos experimentais perigosos.
2. Não orientar manipulação genética prática.
3. Não otimizar patógenos.
4. Não sugerir aplicações clínicas sem validação.
5. Não fazer diagnóstico médico.
6. Não apresentar hipóteses como fatos.
7. Sempre mostrar limitações dos dados.
8. Sempre preservar rastreabilidade das fontes.

---

## Aviso recomendado

```text
BioGoldmine is a research discovery tool. It does not provide medical diagnosis, clinical recommendations, wet-lab protocols, or validated therapeutic claims. All results are exploratory and require expert review.
```

Em português:

```text
BioGoldmine é uma ferramenta de descoberta para pesquisa. Ela não fornece diagnóstico médico, recomendações clínicas, protocolos de laboratório ou afirmações terapêuticas validadas. Todos os resultados são exploratórios e exigem revisão especializada.
```

---

# 22. Como evitar riscos biológicos

O projeto deve permanecer em uma zona segura:

## Permitido

- buscar datasets públicos;
- ranquear datasets;
- sugerir análises computacionais;
- gerar relatórios;
- criar notebooks de análise estatística;
- explicar limitações;
- visualizar dados;
- conectar papers e datasets.

## Evitar

- protocolos de edição genética;
- instruções de cultivo;
- instruções de síntese;
- otimização de organismos;
- aumento de virulência;
- design de patógenos;
- evasão de biossegurança;
- aplicações clínicas sem validação.

---

# 23. Possíveis extensões futuras

## 23.1 Open Biomarker Hunter

Módulo para procurar biomarcadores em datasets públicos.

Funciona assim:

1. escolhe dataset;
2. identifica grupos;
3. roda análise diferencial;
4. ranqueia genes;
5. cruza com literatura;
6. gera relatório.

---

## 23.2 Microbiome Opportunity Map

Versão focada em microbioma.

Busca datasets de:

- intestino;
- pele;
- oral;
- depressão;
- obesidade;
- autismo;
- doenças inflamatórias;
- dieta;
- antibióticos.

---

## 23.3 Single-cell Atlas Radar

Versão focada em single-cell.

Detecta datasets com:

- muitos cells;
- bons metadados;
- doenças relevantes;
- tipos celulares anotados;
- baixa reutilização.

---

## 23.4 Grant Idea Generator

Gerar ideias de projetos baseadas em datasets encontrados.

Exemplo:

```text
This dataset could support a student project on immune signatures in early Parkinson's disease.
```

---

## 23.5 Reproducibility Checker

Verifica se um paper/dataset é reproduzível.

Checklist:

- dados disponíveis;
- código disponível;
- metadados completos;
- versões de software;
- métodos claros;
- parâmetros descritos.

---

# 24. Monetização opcional

Mesmo sendo open source, pode ter monetização ética.

## Opção 1 — Hosted Cloud

Código open source, mas versão hospedada paga.

Planos:

- free;
- researcher;
- lab;
- enterprise.

---

## Opção 2 — Private deployment

Instalação para laboratórios/empresas.

---

## Opção 3 — API paga

API para busca e ranking de datasets.

---

## Opção 4 — Relatórios premium

Relatórios mais completos, com visualizações e comparações.

---

## Opção 5 — Serviços

- consultoria;
- custom pipelines;
- análise de datasets;
- treinamento para labs.

---

## Importante

A versão open source deve continuar útil sozinha.

---

# 25. Como lançar e divulgar

## GitHub

README forte com:

- problema;
- solução;
- screenshots;
- demo;
- instalação;
- roadmap;
- exemplos reais.

---

## Comunidades

Divulgar em:

- Reddit r/bioinformatics;
- Reddit r/datascience;
- Hacker News;
- LinkedIn;
- X/Twitter;
- comunidades de open science;
- universidades;
- fóruns de bioinformática.

---

## Conteúdo de lançamento

Título possível:

```text
I built an open-source AI tool to discover underexplored biological datasets
```

Post curto:

```text
Thousands of public biological datasets are underused. BioGoldmine ranks datasets by scientific opportunity, metadata quality, sample count, and underexploration. It helps researchers find hidden opportunities for reanalysis, biomarker discovery, and student projects.
```

---

# 26. Tarefas técnicas iniciais

## Backend

- [ ] Criar projeto FastAPI
- [ ] Criar endpoint `/datasets`
- [ ] Criar endpoint `/datasets/{id}`
- [ ] Criar endpoint `/search`
- [ ] Criar endpoint `/score/{id}`
- [ ] Criar banco PostgreSQL
- [ ] Criar modelos SQLAlchemy
- [ ] Criar crawler GEO básico
- [ ] Criar normalizador de metadados
- [ ] Criar Opportunity Score v1

---

## Frontend

- [ ] Criar app Next.js
- [ ] Criar layout
- [ ] Criar homepage
- [ ] Criar página de busca
- [ ] Criar filtros
- [ ] Criar cards de datasets
- [ ] Criar página de dataset
- [ ] Criar visualização do score
- [ ] Criar export markdown

---

## IA

- [ ] Criar embeddings dos textos
- [ ] Implementar busca semântica
- [ ] Gerar resumo automático
- [ ] Gerar sugestões de análise
- [ ] Gerar explicação do score

---

## DevOps

- [ ] Dockerfile backend
- [ ] Dockerfile frontend
- [ ] Docker Compose
- [ ] GitHub Actions
- [ ] Testes básicos
- [ ] Deploy demo

---

# 27. Estrutura de repositório

```text
biogoldmine/
├── apps/
│   ├── web/
│   │   ├── app/
│   │   ├── components/
│   │   ├── lib/
│   │   └── package.json
│   │
│   └── api/
│       ├── app/
│       │   ├── main.py
│       │   ├── routes/
│       │   ├── models/
│       │   ├── services/
│       │   ├── scoring/
│       │   ├── ingestion/
│       │   └── ai/
│       ├── pyproject.toml
│       └── Dockerfile
│
├── packages/
│   ├── shared-types/
│   └── ui/
│
├── notebooks/
│   ├── examples/
│   └── generated/
│
├── docs/
│   ├── architecture.md
│   ├── scoring.md
│   ├── safety.md
│   └── contributing.md
│
├── docker-compose.yml
├── README.md
├── LICENSE
└── CONTRIBUTING.md
```

---

# 28. Prompt de posicionamento

Você pode usar este texto para explicar o projeto:

```text
BioGoldmine is an open-source AI platform that discovers underexplored public biological datasets. It scans public repositories, enriches metadata, links datasets to papers, estimates scientific opportunity, and recommends possible computational analyses. The goal is to help researchers, students, and small labs find valuable omics datasets that deserve reanalysis.
```

Versão em português:

```text
BioGoldmine é uma plataforma open source de IA que descobre datasets biológicos públicos subexplorados. Ela varre repositórios públicos, enriquece metadados, conecta datasets a papers, estima oportunidade científica e recomenda análises computacionais possíveis. O objetivo é ajudar pesquisadores, estudantes e laboratórios pequenos a encontrar datasets ômicos valiosos que merecem reanálise.
```

---

# 29. Conclusão

BioGoldmine é uma ideia forte porque combina:

- biotecnologia;
- bioinformática;
- inteligência artificial;
- open science;
- dados públicos;
- impacto real;
- baixo custo inicial;
- execução possível no PC.

Você não precisa começar com laboratório.

Você pode começar com código.

A primeira grande versão não precisa descobrir uma cura. Ela só precisa fazer uma coisa muito bem:

> Encontrar datasets biológicos públicos que outras pessoas ignoraram, mas que podem conter descobertas importantes.

Isso já seria extremamente útil.

Se bem executado, BioGoldmine pode virar:

- ferramenta open source respeitada;
- projeto acadêmico;
- base para papers;
- produto SaaS científico;
- portfólio forte;
- comunidade global;
- porta de entrada real para biotecnologia computacional.

---

## Frase final do projeto

> **BioGoldmine: turning forgotten biological data into new scientific opportunities.**

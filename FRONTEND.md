# FRONTEND.md — Manual de Design e Implementação

> **Documento irmão de [STACK.md](./STACK.md).**
> Este manual define como o frontend do BioGoldmine deve **parecer**, **se comportar** e **ser construído**. O objetivo é um produto científico com polish de classe mundial — densidade de informação ao nível de Linear/Stripe, calmaria visual ao nível de Notion/Arc, rigor científico ao nível de Observable.
> Toda regra aqui é vinculante. Toda decisão tem justificativa. Toda exceção exige um ADR em `docs/adr/`.

---

## Sumário

0. [Princípios de design (a "alma" do produto)](#0-princípios-de-design-a-alma-do-produto)
1. [Visão de produto: o feel do BioGoldmine](#1-visão-de-produto-o-feel-do-biogoldmine)
2. [Design system — tokens fundamentais](#2-design-system--tokens-fundamentais)
3. [Tema escuro e claro](#3-tema-escuro-e-claro)
4. [Layout system](#4-layout-system)
5. [Tipografia em detalhe](#5-tipografia-em-detalhe)
6. [Cor em detalhe](#6-cor-em-detalhe)
7. [Espaçamento, densidade e ritmo](#7-espaçamento-densidade-e-ritmo)
8. [Iconografia e ilustração](#8-iconografia-e-ilustração)
9. [Motion — animação e microinteractions](#9-motion--animação-e-microinteractions)
10. [Componentes base (shadcn estendido)](#10-componentes-base-shadcn-estendido)
11. [Componentes científicos exclusivos](#11-componentes-científicos-exclusivos)
12. [Páginas — wireframe textual e regras](#12-páginas--wireframe-textual-e-regras)
13. [Command palette (Cmd+K) e busca global](#13-command-palette-cmdk-e-busca-global)
14. [Settings — UI de BYOK](#14-settings--ui-de-byok)
15. [Estados: loading, empty, error, success](#15-estados-loading-empty-error-success)
16. [Acessibilidade WCAG 2.2 AA](#16-acessibilidade-wcag-22-aa)
17. [Performance — orçamento e métricas](#17-performance--orçamento-e-métricas)
18. [Atalhos de teclado](#18-atalhos-de-teclado)
19. [Internacionalização (PT-BR + EN)](#19-internacionalização-pt-br--en)
20. [Mobile e responsivo](#20-mobile-e-responsivo)
21. [Testes de UI](#21-testes-de-ui)
22. [Documentação viva (Storybook)](#22-documentação-viva-storybook)
23. [Estrutura de diretórios `apps/web/`](#23-estrutura-de-diretórios-appsweb)
24. [Roadmap de polish](#24-roadmap-de-polish)

---

## 0. Princípios de design (a "alma" do produto)

| # | Princípio | O que significa na prática |
|---|---|---|
| 1 | **Densidade calma** | Muita informação sem ruído visual. Hierarquia tipográfica forte, whitespace generoso entre seções, denso dentro de cada componente. |
| 2 | **Confiança científica** | Toda métrica mostra origem e data. Toda saída de IA mostra modelo e provedor. Toda incerteza é declarada (badges "estimated", "low confidence"). |
| 3 | **Velocidade percebida** | Skeletons em < 100 ms, otimistic updates, prefetch agressivo nos hovers, transições de página sem flash. |
| 4 | **Direto ao ponto** | Sem onboarding longo, sem tooltips paternalistas, sem modals desnecessários. Tudo é descobrível, mas nada interrompe. |
| 5 | **Teclado-first** | Cmd+K abre tudo. Toda ação tem atalho. Tab order impecável. |
| 6 | **A11y não-negociável** | Contraste AA, navegação 100% por teclado, screen-reader testado, motion reduzida respeitada. |
| 7 | **Print-ready** | Páginas de relatório imprimem bem. Cores e layout sobrevivem a `@media print`. |
| 8 | **Sem dark patterns** | Sem fricção artificial, sem upsell agressivo, sem cookies, sem "Are you sure?" excessivos. Confiança no usuário. |
| 9 | **Localmente honesto** | Status de rede visível no rodapé. Indicador "Online · Cache atualizado" / "Offline · Dados em cache de 2h atrás". |
| 10 | **Consistência > personalização** | Não exponha 47 opções de tema. Dark/light/auto + densidade compact/comfy é o limite. |

---

## 1. Visão de produto: o feel do BioGoldmine

Quando o usuário abre o BioGoldmine pela primeira vez, deve sentir:

- *"Isso parece um produto sério, não um script acadêmico."*
- *"Reconheço a estética: é como Linear, mas para ciência."*
- *"Encontrei o que queria em 5 segundos."*
- *"Eu confio nos números que estou vendo."*

Referências visuais explícitas (a stack visual herda elementos destas):

| Produto | O que herdamos |
|---|---|
| **Linear** | Polish absurdo, motion sutil, comando rápido, tipografia justa |
| **Vercel dashboard** | Dark mode esculpido, dados densos legíveis |
| **Stripe Dashboard** | Tabelas científicas, hierarquia de informação |
| **Notion** | Densidade calma, ritmo de espaçamento |
| **Arc Browser** | Microinteractions deliciosas, comando |
| **Raycast** | Cmd+K canônico |
| **Observable** | Visualizações científicas embutidas no fluxo |
| **HuggingFace** | Cards densos, badges, modelo-cards como inspiração para dataset-cards |
| **Posthog** | Filtros poderosos sem se tornarem feios |
| **Sentry (recente)** | Tabelas + gráficos coexistindo bem |

O que **não** somos:
- Não somos um Streamlit/Gradio bonito (não é prototipo).
- Não somos um Bootstrap genérico.
- Não somos um Material Design "cookie cutter".
- Não somos uma tela de admin do anos 2010.

---

## 2. Design system — tokens fundamentais

Tokens vivem em **uma única fonte da verdade**: `apps/web/styles/tokens.css`. Tailwind v4 lê tudo via `@theme` (Tailwind v4 já é configurado em CSS, não mais em `tailwind.config.js`).

### 2.1. Estrutura de tokens

Camadas (do mais primitivo ao mais alto nível):

1. **Primitivos** — escalas brutas (`--neutral-50`, `--neutral-100`, ..., `--neutral-950`).
2. **Semânticos** — significado abstrato (`--bg-canvas`, `--fg-default`, `--border-subtle`, `--accent-default`).
3. **Componentes** — específicos (`--button-primary-bg`, `--card-shadow-hover`).

**Apenas tokens semânticos** são usados em componentes. Primitivos só aparecem nos `@theme` do tema.

### 2.2. `tokens.css` — esqueleto canônico

```css
/* apps/web/styles/tokens.css */

@layer theme {
  :root {
    /* === PRIMITIVOS — neutros (slate-style frio) === */
    --neutral-0:   #ffffff;
    --neutral-50:  #f7f8fa;
    --neutral-100: #eef0f3;
    --neutral-200: #dee2e8;
    --neutral-300: #c4cad3;
    --neutral-400: #9aa2af;
    --neutral-500: #6b7280;
    --neutral-600: #4b5563;
    --neutral-700: #374151;
    --neutral-800: #1f2937;
    --neutral-900: #111827;
    --neutral-950: #0a0e15;

    /* === PRIMITIVOS — accent (azul-petróleo "biotech") === */
    --accent-50:  #ecf6f8;
    --accent-100: #d2e9ee;
    --accent-200: #a4d2dc;
    --accent-300: #6db5c5;
    --accent-400: #3a93a7;
    --accent-500: #1d7387;     /* PRIMÁRIA */
    --accent-600: #155b6c;
    --accent-700: #114655;
    --accent-800: #0c333f;
    --accent-900: #08222b;

    /* === PRIMITIVOS — IA (violeta calmo) === */
    --ai-50:  #f3f1fb;
    --ai-100: #e1dcf6;
    --ai-200: #c2b9ee;
    --ai-300: #9d8fe2;
    --ai-400: #7868d2;
    --ai-500: #5a48bd;         /* PRIMÁRIA IA */
    --ai-600: #44359a;
    --ai-700: #322777;
    --ai-800: #221a55;
    --ai-900: #150f37;

    /* === PRIMITIVOS — sinalização === */
    --green-500: #10b981;      /* sucesso, score alto */
    --green-600: #059669;
    --amber-500: #f59e0b;      /* atenção, score médio */
    --amber-600: #d97706;
    --red-500:   #ef4444;      /* erro, alto risco */
    --red-600:   #dc2626;
    --blue-500:  #3b82f6;      /* informativo */

    /* === SEMÂNTICOS — Light theme === */
    --bg-canvas:        var(--neutral-50);
    --bg-default:       var(--neutral-0);
    --bg-subtle:        var(--neutral-100);
    --bg-muted:         var(--neutral-200);
    --bg-elevated:      var(--neutral-0);
    --bg-overlay:       rgb(255 255 255 / 0.86);
    --bg-inverse:       var(--neutral-900);

    --fg-default:       var(--neutral-900);
    --fg-muted:         var(--neutral-600);
    --fg-subtle:        var(--neutral-500);
    --fg-disabled:      var(--neutral-400);
    --fg-on-accent:     var(--neutral-0);
    --fg-on-inverse:    var(--neutral-50);

    --border-subtle:    var(--neutral-200);
    --border-default:   var(--neutral-300);
    --border-strong:    var(--neutral-400);
    --border-focus:     var(--accent-500);

    --accent-default:   var(--accent-500);
    --accent-hover:     var(--accent-600);
    --accent-pressed:   var(--accent-700);
    --accent-soft-bg:   var(--accent-50);
    --accent-soft-fg:   var(--accent-700);

    --ai-default:       var(--ai-500);
    --ai-soft-bg:       var(--ai-50);
    --ai-soft-fg:       var(--ai-700);

    --score-high:       var(--green-500);
    --score-mid:        var(--amber-500);
    --score-low:        var(--red-500);
    --score-track:      var(--neutral-200);

    /* === Sombras (4 níveis + ring) === */
    --shadow-subtle: 0 1px 2px 0 rgb(15 23 42 / 0.04);
    --shadow-low:    0 1px 3px 0 rgb(15 23 42 / 0.06), 0 1px 2px -1px rgb(15 23 42 / 0.04);
    --shadow-medium: 0 4px 6px -1px rgb(15 23 42 / 0.08), 0 2px 4px -2px rgb(15 23 42 / 0.06);
    --shadow-high:   0 10px 24px -4px rgb(15 23 42 / 0.12), 0 4px 8px -4px rgb(15 23 42 / 0.08);
    --shadow-ring:   0 0 0 3px rgb(29 115 135 / 0.20);

    /* === Raios === */
    --radius-xs: 4px;
    --radius-sm: 6px;
    --radius-md: 8px;
    --radius-lg: 12px;
    --radius-xl: 16px;
    --radius-2xl: 20px;
    --radius-full: 9999px;

    /* === Espaçamento (4-base scale) === */
    --space-px:  1px;
    --space-0:   0;
    --space-0_5: 2px;
    --space-1:   4px;
    --space-1_5: 6px;
    --space-2:   8px;
    --space-3:   12px;
    --space-4:   16px;
    --space-5:   20px;
    --space-6:   24px;
    --space-8:   32px;
    --space-10:  40px;
    --space-12:  48px;
    --space-16:  64px;
    --space-20:  80px;
    --space-24:  96px;

    /* === Tipografia === */
    --font-sans:  "Inter Variable", system-ui, -apple-system, "Segoe UI", sans-serif;
    --font-mono:  "JetBrains Mono Variable", "SF Mono", Menlo, monospace;
    --font-serif: "Source Serif 4 Variable", Georgia, serif;  /* relatórios */

    /* Escala tipográfica modular (1.200 — perfect fourth) */
    --text-2xs: 11px;
    --text-xs:  12px;
    --text-sm:  13px;
    --text-base: 14px;
    --text-md:  15px;
    --text-lg:  17px;
    --text-xl:  20px;
    --text-2xl: 24px;
    --text-3xl: 30px;
    --text-4xl: 38px;
    --text-5xl: 48px;
    --text-6xl: 60px;

    --leading-tight: 1.2;
    --leading-snug:  1.35;
    --leading-normal: 1.5;
    --leading-relaxed: 1.7;

    --tracking-tight: -0.015em;
    --tracking-normal: 0;
    --tracking-wide:   0.04em;

    /* === Motion === */
    --ease-out:        cubic-bezier(0.16, 1, 0.3, 1);
    --ease-in-out:     cubic-bezier(0.65, 0, 0.35, 1);
    --ease-spring:     cubic-bezier(0.32, 0.72, 0, 1);
    --duration-instant: 80ms;
    --duration-fast:    150ms;
    --duration-base:    220ms;
    --duration-slow:    420ms;
    --duration-slower:  640ms;

    /* === Z-index === */
    --z-base:     0;
    --z-sticky:   100;
    --z-dropdown: 200;
    --z-modal:    300;
    --z-popover:  400;
    --z-toast:    500;
    --z-tooltip:  600;
    --z-cmdk:     700;

    /* === Layout === */
    --topbar-height: 52px;
    --sidebar-width: 248px;
    --sidebar-collapsed: 56px;
    --container-max: 1400px;
    --reading-max: 720px;       /* relatórios e docs */
  }

  /* === SEMÂNTICOS — Dark theme === */
  [data-theme="dark"] {
    --bg-canvas:        var(--neutral-950);
    --bg-default:       #0d1117;
    --bg-subtle:        #131a24;
    --bg-muted:         #1b2330;
    --bg-elevated:      #161e2a;
    --bg-overlay:       rgb(13 17 23 / 0.86);
    --bg-inverse:       var(--neutral-50);

    --fg-default:       #e6e9ef;
    --fg-muted:         #9da6b3;
    --fg-subtle:        #6f7886;
    --fg-disabled:      #4b5462;
    --fg-on-accent:     #f7fcfd;
    --fg-on-inverse:    var(--neutral-900);

    --border-subtle:    #1e2734;
    --border-default:   #2a3543;
    --border-strong:    #3a4757;
    --border-focus:     var(--accent-400);

    --accent-default:   var(--accent-400);
    --accent-hover:     var(--accent-300);
    --accent-pressed:   var(--accent-200);
    --accent-soft-bg:   rgb(58 147 167 / 0.12);
    --accent-soft-fg:   var(--accent-300);

    --ai-soft-bg:       rgb(120 104 210 / 0.12);
    --ai-soft-fg:       var(--ai-300);

    --score-track:      #2a3543;

    --shadow-subtle: 0 1px 2px 0 rgb(0 0 0 / 0.3);
    --shadow-low:    0 1px 3px 0 rgb(0 0 0 / 0.4);
    --shadow-medium: 0 6px 14px -2px rgb(0 0 0 / 0.45);
    --shadow-high:   0 16px 36px -8px rgb(0 0 0 / 0.55);
    --shadow-ring:   0 0 0 3px rgb(58 147 167 / 0.30);
  }
}
```

### 2.3. Convenção de uso

```tsx
// ✅ Correto — semântico
<div className="bg-canvas text-fg-default border-border-subtle">

// ❌ Errado — primitivo direto em componente
<div className="bg-neutral-50 text-neutral-900 border-neutral-200">
```

Tailwind v4 com `@theme` mapeia tokens para utilitários automaticamente.

---

## 3. Tema escuro e claro

### 3.1. Estratégia

- **Default no primeiro boot:** `auto` (segue OS).
- Persistência em `localStorage.metaomix.theme = "auto" | "light" | "dark"`.
- Aplicado via `<html data-theme="dark|light">` (sem flash via script inline em `<head>`).
- Toggle no canto inferior da sidebar e em `Cmd+K → "Toggle theme"`.
- **Modo `auto`** escuta `matchMedia('(prefers-color-scheme: dark)')` em runtime.

### 3.2. No-flash script (em `app/layout.tsx`)

```tsx
<script
  dangerouslySetInnerHTML={{
    __html: `
      try {
        const t = localStorage.getItem('metaomix.theme') || 'auto';
        const sys = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        const r = t === 'auto' ? sys : t;
        document.documentElement.dataset.theme = r;
      } catch {}
    `,
  }}
/>
```

### 3.3. Regras de contraste

- Texto `--fg-default` sobre `--bg-default`: **>= 14:1** (AAA).
- Texto `--fg-muted` sobre `--bg-default`: **>= 7:1** (AAA).
- Texto sobre cor de score (`--score-high/mid/low`) usa `--fg-on-accent` quando aplicável; cores de score são **decorativas**, nunca a única forma de comunicar (ver §16).

### 3.4. Imagens e visualizações

- Plots Recharts/visx leem `currentColor` ou tokens via CSS vars.
- Imagens raster têm versão dark-friendly em `public/img/dark/`.
- Logos: SVG com `fill: currentColor`.

---

## 4. Layout system

### 4.1. Esqueleto global

```text
┌────────────────────────────────────────────────────────────────┐
│ TopBar  [logo]   [search/cmdk]                  [status][user] │  52px
├──────┬─────────────────────────────────────────────────────────┤
│      │                                                         │
│ Side │                  Main content                           │
│ bar  │                                                         │
│ 248  │                                                         │
│      │                                                         │
└──────┴─────────────────────────────────────────────────────────┘
```

Sidebar colapsável para 56px (apenas ícones). Estado persistido.

### 4.2. Sidebar

Itens (em ordem):

```
[Home]            ⌘1
[Search]          ⌘K
[Opportunities]   ⌘O
[Collections]     ⌘B
[Reports]         ⌘R
[Notebooks]       ⌘N
─────────────────
[Sources]         (status de ingestão por fonte)
[Models]          (Ollama + BYOK summary)
─────────────────
[Settings]        ⌘,
[Help]            ⌘?
[Theme toggle]
```

**Indicador de status** no fim da sidebar (versão expandida): badge "Online · 2.4k datasets indexed" ou "Offline · cache 2h ago" com bolinha verde/âmbar/cinza.

### 4.3. TopBar

- À esquerda: breadcrumb da página atual (`Datasets / GSE123456 / Score breakdown`).
- Centro: campo de busca de 540px que abre Cmd+K ao focar.
- À direita:
  - Indicador de provedor IA ativo (chip pequeno "Ollama · qwen2.5:7b" ou "Anthropic · claude-haiku-4-5").
  - Status de rede (online/offline com tooltip).
  - Avatar/menu de usuário (apenas em modo multi-user).

### 4.4. Container e larguras

- Páginas de busca/listagem: `max-width: var(--container-max)` (1400px).
- Páginas de leitura (relatórios, docs): `max-width: var(--reading-max)` (720px).
- Padding lateral: 24px desktop, 16px tablet, 12px mobile.

### 4.5. Breakpoints

```css
sm:  640px
md:  768px
lg:  1024px
xl:  1280px
2xl: 1536px
```

Sidebar vira drawer (offcanvas) abaixo de `lg`.

### 4.6. Densidade

Toggle global em Settings → Appearance: `compact | comfortable | spacious`.

| Densidade | Padding linha tabela | Altura row | Tamanho de texto base |
|---|---|---|---|
| compact | 8px | 32px | 13px |
| comfortable (default) | 12px | 40px | 14px |
| spacious | 16px | 52px | 15px |

Implementado via attr `data-density` no `<html>`, com tokens condicionais.

---

## 5. Tipografia em detalhe

### 5.1. Famílias

| Uso | Família | Peso default | Notas |
|---|---|---|---|
| UI geral | **Inter Variable** | 400/500/600 | self-hosted via `next/font/local` |
| Mono (IDs, código, números densos) | **JetBrains Mono Variable** | 400/500 | features `tnum, ss01` |
| Serifa (relatórios PDF e modo "reading") | **Source Serif 4 Variable** | 400 | só carregada na rota `/report/...` |

**Self-hosted obrigatório** — alinhado com princípio "sem CDN externa em runtime".

### 5.2. Escala e uso

| Token | Valor | Uso típico |
|---|---|---|
| `text-6xl` | 60px / 1.05 / -0.02em | Hero da home (raríssimo) |
| `text-5xl` | 48px / 1.1 / -0.02em | Título de página landing |
| `text-4xl` | 38px / 1.15 / -0.018em | H1 página de detalhe |
| `text-3xl` | 30px / 1.2 / -0.015em | H1 padrão de seção |
| `text-2xl` | 24px / 1.25 / -0.012em | H2 |
| `text-xl` | 20px / 1.3 / -0.008em | H3, score number em card |
| `text-lg` | 17px / 1.4 / -0.005em | Lead paragraph |
| `text-md` | 15px / 1.5 | UI controls em densidade spacious |
| `text-base` | 14px / 1.5 | UI default |
| `text-sm` | 13px / 1.45 | UI compact, labels de form |
| `text-xs` | 12px / 1.4 / 0.01em | Metadata, badges, captions |
| `text-2xs` | 11px / 1.35 / 0.04em uppercase | Eyebrows, status pequenos |

### 5.3. Pesos canônicos

- **400** body
- **500** UI (botões, labels, links)
- **600** títulos
- **700** apenas em hero/landing
- Itálico **ausente** em UI (reservado a citações dentro de relatórios).

### 5.4. Numbers (números densos)

Em qualquer lugar com número científico (sample count, score, citation count, p-value, fold-change), usar mono com `font-feature-settings: "tnum" 1, "ss01" 1` para alinhamento tabular.

```tsx
<span className="font-mono tabular-nums">1,247</span>
<span className="font-mono tabular-nums text-score-high">91</span>
```

### 5.5. IDs científicos

Sempre mono, com letterspacing leve para legibilidade:

```tsx
<code className="font-mono text-xs tracking-wide bg-bg-subtle px-1.5 py-0.5 rounded-xs">
  GSE123456
</code>
```

### 5.6. Truncamento e wrapping

- Títulos de dataset: `line-clamp-2` em cards.
- IDs: `text-overflow: ellipsis` mas com tooltip em hover mostrando completo.
- Sumário em card: `line-clamp-3` com fade gradient na última linha.

---

## 6. Cor em detalhe

### 6.1. Hierarquia de uso

1. **Neutros (95% da UI)** — backgrounds, bordas, texto. Cinza azulado frio.
2. **Accent (5%)** — CTAs, links ativos, indicador de seleção, focus ring.
3. **AI (raro)** — apenas onde IA está envolvida (badge "AI generated", botão "Ask AI", chip de provedor).
4. **Sinalização** — verde/âmbar/vermelho APENAS para semântica, nunca decorativo.

### 6.2. Cores de score (Opportunity Score)

Não é gradiente livre — são **três bandas semânticas**:

| Score | Faixa | Cor | Label |
|---|---|---|---|
| Alto | 75–100 | `--score-high` (#10b981) | "High opportunity" |
| Médio | 50–74 | `--score-mid` (#f59e0b) | "Moderate" |
| Baixo | 0–49 | `--score-low` (#ef4444) | "Low" |

**Acessibilidade:** cor + ícone + texto. Nunca cor sozinha. (Ver §16.)

### 6.3. Cores temáticas por categoria de doença (uso opcional, sutil)

Apenas em chips e bordas finas — **nunca** como background dominante.

| Categoria | Hue | Token |
|---|---|---|
| Oncologia | rosa-vermelho 350° | `--cat-oncology` |
| Neurodegeneração | violeta 270° | `--cat-neuro` |
| Autoimunidade | laranja 30° | `--cat-immune` |
| Cardiovascular | vermelho 0° | `--cat-cardio` |
| Metabólico | âmbar 45° | `--cat-metabolic` |
| Microbioma | verde 140° | `--cat-microbiome` |
| Infecciosas | ciano 190° | `--cat-infectious` |
| Raras | púrpura 290° | `--cat-rare` |
| Envelhecimento | marrom-bege 30° dessat. | `--cat-aging` |

Saturação baixa (~35%) e luminosidade controlada para não competir com accent.

### 6.4. Não fazer

- ❌ Gradientes coloridos em backgrounds grandes.
- ❌ Glassmorphism em cards (apenas em command palette overlay).
- ❌ Sombras coloridas (sombras são neutras, sempre).
- ❌ Cor + cor — máximo um accent por componente.

---

## 7. Espaçamento, densidade e ritmo

### 7.1. Escala 4-base

Todo padding/margin/gap usa múltiplos de 4. Exceções proibidas (`p-3.5` é proibido — vira `p-3` ou `p-4`).

### 7.2. Ritmo vertical em páginas

- Entre seções principais: `space-y-12` (48px).
- Entre subseções: `space-y-8` (32px).
- Entre componentes próximos: `space-y-4` (16px).
- Dentro de cards: `space-y-2` (8px) ou `space-y-3` (12px).

### 7.3. Padding canônico

| Componente | Padding |
|---|---|
| Card padrão | `p-5` (20px) |
| Card compacto | `p-3` (12px) |
| Botão default | `px-4 py-2` |
| Botão sm | `px-3 py-1.5` |
| Input default | `px-3 py-2` |
| Tabela cell | `px-3 py-2` |
| Sidebar item | `px-3 py-1.5` |
| Modal padding | `p-6` |

### 7.4. Whitespace no topo de página

Sempre 32–48px entre topbar e h1. Espaço acima do título é o que dá a sensação de produto premium.

---

## 8. Iconografia e ilustração

### 8.1. Ícones

- **Lucide** para 95% dos casos (linha 1.5px, esquina arredondada).
- **Phosphor Icons** (peso "regular") apenas para casos de domínio que Lucide não cobre (DNA helix, microbe, etc.).
- Tamanho default: **16px** (UI), **18px** (botões), **14px** (chips).

### 8.2. Ícones de domínio biológico

Conjunto custom em `apps/web/components/icons/bio/`:
- `IconDNA`, `IconCell`, `IconMicrobe`, `IconBrain`, `IconHeart`, `IconLung`, `IconImmune`, `IconMolecule`.
- Estilo: linha 1.5px, monocromático, herda `currentColor`.

### 8.3. Ilustrações

- Empty states com ilustrações isométricas low-contrast (estilo "blueprint").
- Cores neutras + 1 accent leve.
- Formato SVG inline para suporte a tema (cores via `currentColor` e CSS vars).
- Banco em `public/illustrations/`:
  - `empty-search.svg`
  - `empty-collection.svg`
  - `offline.svg`
  - `404.svg`
  - `error-500.svg`
  - `welcome.svg`

---

## 9. Motion — animação e microinteractions

### 9.1. Filosofia

> *Toda animação deve ser invisível.* Você só repara quando some.

Sem bouncy/elastic exagerado. Sem parallax. Sem entradas dramáticas.

### 9.2. Bibliotecas

| Pacote | Uso |
|---|---|
| `motion` (ex-Framer Motion) `^11` | Entradas, exits, layout animations |
| `tailwindcss-animate` | Animações simples utilitárias |
| CSS nativo | Para hovers e focus (mais leve) |

### 9.3. Curvas e durações canônicas

| Caso | Duration | Easing |
|---|---|---|
| Hover (cor) | 80ms | `ease-out` |
| Focus ring | 0ms (instant) | — |
| Tooltip aparece | 150ms (com delay 400ms) | `ease-out` |
| Dropdown / Popover | 150ms | `ease-out` |
| Modal fade-in | 220ms | `cubic-bezier(0.16, 1, 0.3, 1)` |
| Modal scale | 220ms (0.96 → 1) | `cubic-bezier(0.32, 0.72, 0, 1)` |
| Page transition | 220ms cross-fade + 8px y | `ease-out` |
| Sidebar collapse | 220ms | `ease-in-out` |
| Skeleton shimmer | 1.6s loop | linear |
| Toast slide | 220ms | `cubic-bezier(0.32, 0.72, 0, 1)` |
| Layout list reordering | 320ms | `cubic-bezier(0.32, 0.72, 0, 1)` |

### 9.4. Microinteractions específicas

- **Hover em card**: bg muda para `--bg-subtle` (80ms), border para `--border-default`, sombra `--shadow-low → --shadow-medium`.
- **Click em botão**: scale 0.98 por 80ms (`active:scale-[0.98]`).
- **Score reveal**: número conta de 0 ao valor final em 480ms ao montar (apenas primeira render).
- **Filter chip remoção**: chip "explode" levemente (scale 1.05 → fade) em 220ms.
- **Toast**: entra do canto superior-direito com 8px de overshoot.
- **Drawer / sheet**: slide do lado com inertia leve.

### 9.5. `prefers-reduced-motion`

Tudo respeita:

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.001ms !important;
    transition-duration: 0.001ms !important;
  }
}
```

E em motion: `useReducedMotion()` desabilita variantes não-essenciais.

---

## 10. Componentes base (shadcn estendido)

A base é shadcn/ui (copy-paste em `components/ui/`). Customizações pin-pointed nos componentes a seguir.

### 10.1. Inventário canônico

| Componente | Status | Customização |
|---|---|---|
| Button | shadcn | Variants: `default | secondary | ghost | outline | destructive | ai`. Tamanhos: `sm | default | lg | icon`. |
| Input | shadcn | Adicionado: `prefix`, `suffix`, `error`, `loading` props. |
| Textarea | shadcn | Auto-resize via `react-textarea-autosize`. |
| Select | shadcn | Searchable variant em `SelectSearchable`. |
| Combobox | custom | Searchable, multi-select, com chips. Base: `cmdk`. |
| Dialog | shadcn | — |
| Sheet (drawer) | shadcn | — |
| Popover | shadcn | — |
| Tooltip | shadcn | Delay 400ms por default, 80ms quando vem de outro tooltip. |
| DropdownMenu | shadcn | — |
| ContextMenu | shadcn | Para clique-direito em cards. |
| Tabs | shadcn | Variants `default`, `pills`, `underline`. |
| Accordion | shadcn | — |
| Card | shadcn estendido | Slots: `Header | Body | Footer`, prop `hoverable`, prop `density`. |
| Badge | shadcn estendido | Variants: `neutral | success | warning | danger | info | ai | category`. |
| Chip | custom | Removível, com ícone, com cor opcional. |
| Toast (Sonner) | sonner | Configurado: posição top-right, duração 4s, swipe to dismiss. |
| Skeleton | shadcn | Shimmer custom. |
| Progress | shadcn | — |
| ScrollArea | radix | Tailwind scrollbar custom. |
| Separator | shadcn | — |
| Switch | shadcn | — |
| Checkbox | shadcn | — |
| RadioGroup | shadcn | — |
| Slider | shadcn | Para filtros numéricos. |
| Calendar / DatePicker | react-day-picker | Estilizado a tokens. |
| HoverCard | shadcn | Para preview de paper/dataset. |
| Command (Cmd+K) | cmdk | Estilizado a tokens, ver §13. |
| Toggle / ToggleGroup | shadcn | — |
| Avatar | shadcn | Initial fallback gerado. |
| AlertDialog | shadcn | Para ações destrutivas. |
| Pagination | custom | Cursor-based + page-based. |
| EmptyState | custom | Slot ilustração, título, descrição, ações. |
| ErrorState | custom | Mostra detalhes técnicos em `<details>`. |
| KBD | custom | Renderiza atalho `<kbd>⌘</kbd> <kbd>K</kbd>`. |

### 10.2. Convenção de variantes (cva)

Toda variant é tipada via `class-variance-authority`:

```tsx
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-accent/30 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]",
  {
    variants: {
      variant: {
        default:     "bg-accent text-fg-on-accent hover:bg-accent-hover",
        secondary:   "bg-bg-subtle text-fg-default hover:bg-bg-muted",
        ghost:       "hover:bg-bg-subtle text-fg-default",
        outline:     "border border-border-default bg-transparent hover:bg-bg-subtle",
        destructive: "bg-red-500 text-white hover:bg-red-600",
        ai:          "bg-ai-soft-bg text-ai-soft-fg hover:bg-ai-100 dark:hover:bg-ai-900/30",
      },
      size: {
        sm:      "h-8 px-3 text-xs",
        default: "h-9 px-4 text-sm",
        lg:      "h-10 px-5 text-md",
        icon:    "h-9 w-9",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);
```

### 10.3. Botão "AI" — variant especial

Toda ação que envolve IA usa `variant="ai"` + ícone `Sparkles` (Lucide). Convenção visual permite o usuário identificar instantaneamente o que dispara LLM.

```tsx
<Button variant="ai" size="sm">
  <Sparkles className="size-3.5" />
  Ask AI
</Button>
```

### 10.4. Estado `loading` em botões

```tsx
<Button loading={isPending}>
  {isPending ? "Saving..." : "Save"}
</Button>
```

Internamente: spinner inline 14px, opacidade do texto a 0.7, `pointer-events: none`.

### 10.5. Focus ring canônico

Toda interação focável: `focus-visible:ring-3 ring-accent/30 ring-offset-1 ring-offset-bg-default`. **Apenas focus-visible** (não focus normal — não mostra ring para clique do mouse).

---

## 11. Componentes científicos exclusivos

São componentes do domínio do produto, não de UI genérica. Vivem em `components/scientific/`.

### 11.1. `<DatasetCard />`

O componente mais importante do produto. Aparece em `/search`, `/collections`, dashboards.

**Layout:**

```text
┌────────────────────────────────────────────────────────────┐
│  [Score 91]   GSE123456  ·  GEO  ·  2021                  │  ← header (linha 1)
│                                                            │
│  Transcriptomic profiling of peripheral blood              │  ← title (linha 2)
│  in patients with systemic lupus erythematosus             │
│                                                            │
│  This dataset contains RNA-seq from human blood…          │  ← summary (linha 3-5)
│                                                            │
│  [RNA-seq] [Homo sapiens] [Blood] [+3]                    │  ← chips
│                                                            │
│  ──────────────────────────────────────────────            │
│  240 samples · 3 citations · Difficulty: Medium           │  ← stats
│                                                            │
│  Why interesting:                                          │
│  Large sample size, complete metadata, low reanalysis     │
│                                                            │
│  [View detail]  [Save]  [Generate report]   [⋯]            │  ← actions
└────────────────────────────────────────────────────────────┘
```

**Props:**

```tsx
type DatasetCardProps = {
  dataset: Dataset;
  density?: "compact" | "comfortable";
  variant?: "default" | "compact" | "feature";
  onSave?: () => void;
  onGenerateReport?: () => void;
  showWhy?: boolean;
  highlightTerm?: string;          // destaca termo em title/summary
};
```

**Comportamento:**
- Hover: shadow-low → shadow-medium em 220ms; cursor `pointer`; whole-card é link para `/dataset/[id]`.
- Score badge à esquerda (componente `<ScoreBadge />` ver 11.2).
- Chips clicáveis: filtram pela tag.
- "Why interesting" mostra primeiras 60 chars; expande em hover-card 350ms.
- Ações secundárias atrás de menu `⋯` em densidade compact.

### 11.2. `<ScoreBadge />` e `<ScoreRadial />`

**`<ScoreBadge />` — versão compacta (em cards, tabelas):**

```tsx
<ScoreBadge value={91} size="md" showLabel />
```

Renderiza:

```text
┌─────┐
│ 91  │  High opportunity
└─────┘
```

Ring colorido (`--score-high/mid/low`), número em mono bold, label em text-xs.

**`<ScoreRadial />` — versão completa (em página de dataset):**

Donut SVG 160×160px com:
- Arco principal mostrando score total.
- 6 arcos finos por componente (sample, metadata, underexploration, disease, type, recency).
- Tooltip por componente mostra peso e valor.
- Centro: número grande (text-4xl mono) + label "Opportunity Score".

### 11.3. `<ScoreBreakdown />`

Componente que explode os 6 sub-scores em barras horizontais com:

```text
Sample size        ████████████░░░░░░ 78    weight 25%
Metadata quality   ███████████████░░░ 90    weight 25%
Underexploration   ██████████░░░░░░░░ 72    weight 20%
Disease relevance  ████████████████░░ 95    weight 15%
Data type          █████████████░░░░░ 85    weight 10%
Recency            ████████░░░░░░░░░░ 60    weight  5%
─────────────────────────────────────────────────────
Final                                   88
```

Cada linha clicável → expande accordion com explicação textual gerada pela IA local + dados crus.

### 11.4. `<MetadataQualityChecklist />`

```text
Metadata quality: 8/10
✓ Disease specified            ✓ Sample groups defined
✓ Organism specified           ✓ Tissue specified
✓ Technology specified         ✓ Raw data linked
✗ Age info missing             ✗ Sex info missing
✓ Protocol described           ✓ Description readable
```

Verde para checks, neutro para falhas (não vermelho — falha ≠ erro).

### 11.5. `<PaperGraph />`

Visualização React Flow do grafo dataset ↔ papers ↔ outros datasets.

- Nó dataset: octógono, cor por categoria.
- Nó paper: círculo, tamanho = citações.
- Edge dataset→paper "generated": linha sólida.
- Edge dataset→paper "reused": linha tracejada.
- Layout: dagre ou elk (left-to-right).
- Pan/zoom + minimap + fit-view button.
- Filtros: ano (range slider), tipo de relação.

### 11.6. `<DatasetCompareTable />`

Modo benchmark — até 4 datasets lado a lado em colunas.

```text
                    GSE1          GSE2          GSE3          GSE4
─────────────────────────────────────────────────────────────────────
Score               91 ▲          72            68 ▼          85
Samples             300           80            500           150
Metadata            High          Medium        Low           High
Citations           2             10            1             5
Difficulty          Medium        Low           High          Low
Disease             Lupus         Lupus         Lupus         Lupus
Tissue              Blood         Blood         Skin          Blood
Year                2021          2018          2015          2022
[View detail]       →             →             →             →
```

Setas ▲ ▼ marcam o melhor/pior em cada linha numérica.

### 11.7. `<VolcanoPlotEmbed />` e similares

Embeds inline em relatórios. Usa Plotly.js carregado dinamicamente. Eixos rotulados, linha de threshold (p<0.05, |log2FC|>1), pontos coloridos por significância. Top 10 genes anotados.

### 11.8. `<SampleMatrix />`

Heatmap de amostras × condições, gerado server-side como PNG (via matplotlib) e embebido — manter cliente leve.

### 11.9. `<OntologyChips />`

Chips agrupados por ontologia, com cor sutil por tipo:

```text
[MeSH: Lupus Erythematosus, Systemic]
[Mondo: lupus erythematosus]
[HPO: Antinuclear antibody positivity]
[EFO: lupus]
```

Hover mostra ID e link externo (em nova aba, com `rel="noopener noreferrer"`).

### 11.10. `<CitationTimeline />`

Timeline horizontal mostrando paper original do dataset e papers que reanalizaram, com ano no eixo X e contagem cumulativa de citações no eixo Y.

### 11.11. `<ProvenanceBadge />`

Componente obrigatório em **todo conteúdo gerado por IA**:

```text
✦ Generated by Ollama · qwen2.5:7b · 2026-05-01 14:23 · seed=42
```

Pequeno, em `text-2xs`, cor `--ai-soft-fg`. Clicável: abre popover com prompt usado, parâmetros, hash da resposta. **Auditável.**

### 11.12. `<NetworkStatusFooter />`

Barra fina no rodapé da sidebar:

```text
● Online  ·  PubMed sync 12m ago  ·  Cache fresh
○ Offline ·  Last sync 2h ago    ·  Read-only
⚠ Online  ·  PubMed sync FAILED   ·  Click to retry
```

Click expande detalhes.

---

## 12. Páginas — wireframe textual e regras

### 12.1. `/` — Home / Dashboard

Após primeiro boot, mostra um onboarding leve. Usuário recorrente vê dashboard.

**Onboarding (1ª visita):**

```text
                    Welcome to BioGoldmine
        Discover underexplored biological datasets with AI

  [✓] BioGoldmine is running locally on your machine.
  [→] Step 1: Pick an LLM model to power summaries.
        ◯ Use Ollama (local, free)         [Pick model]
        ◯ Connect a cloud provider        [Settings]
  [→] Step 2: Pick areas of interest
        [ ] Cancer       [ ] Neuro       [ ] Microbiome
        [ ] Autoimmune   [ ] Diabetes    [ ] Aging
  [→] Step 3: Run first ingestion
        [Start ingesting GEO →]
```

Dropdown progresso. Salta-se com "Skip for now".

**Dashboard (visitas seguintes):**

Layout em grid:

```text
┌──────────────────────────────────────┬─────────────────────┐
│  Top opportunities this week         │  Quick stats        │
│  [DatasetCard] [DatasetCard]         │  Datasets indexed   │
│  [DatasetCard] [DatasetCard]         │  Papers linked      │
├──────────────────────────────────────┤  Reports created    │
│  Recently saved                      │  Score distribution │
│  [card] [card] [card]                ├─────────────────────┤
├──────────────────────────────────────┤  Active model       │
│  By category                         │  Network status     │
│  Cancer · Neuro · Microbiome ...     │                     │
└──────────────────────────────────────┴─────────────────────┘
```

### 12.2. `/search` — Busca

A página mais usada. Layout 3-colunas em desktop:

```text
┌──────────┬───────────────────────────────────┬──────────────┐
│ FILTERS  │  [Search bar fullwidth]           │  PREVIEW     │
│ ─────    │                                   │  PANE        │
│ Disease  │  Sort: [Score ↓] [Samples] [Year] │  (hover)     │
│ Organism │  Density: ◉ comfy ◯ compact       │              │
│ DataType │                                   │              │
│ Samples  │  ┌─────────────────────────────┐  │              │
│  [slider]│  │ DatasetCard #1              │  │              │
│ Year     │  └─────────────────────────────┘  │              │
│  [range] │  ┌─────────────────────────────┐  │              │
│ Score    │  │ DatasetCard #2              │  │              │
│  [range] │  └─────────────────────────────┘  │              │
│ Source   │  ...                              │              │
│  [✓]GEO  │                                   │              │
│  [ ]SRA  │  [Load more] (cursor pagination)  │              │
│  ...     │                                   │              │
└──────────┴───────────────────────────────────┴──────────────┘
```

**Comportamentos:**
- Filtros sincronizam com URL via `nuqs`. Reload preserva tudo.
- Search bar com autocomplete (`cmdk`-based) sugere termos MeSH e nomes de doenças.
- Hover prolongado (400ms) em card abre **preview pane** à direita com sumário expandido + ScoreBreakdown.
- Filtros aplicam debounced (250ms) sem botão "Apply".
- Chips ativos abaixo da search bar mostram filtros aplicados, com "x" para remover.
- Empty state quando nenhum filtro retornou: mostra sugestões "Try removing 'min samples = 500'".

### 12.3. `/dataset/[id]` — Página de detalhe

Página mais densa do produto. Hero + tabs.

```text
┌────────────────────────────────────────────────────────────┐
│  ← Back to search                                          │
│                                                            │
│  ┌─────┐  GSE123456 · GEO · 2021                          │
│  │ 91  │  Transcriptomic profiling of peripheral blood    │
│  │RAD  │  in patients with systemic lupus erythematosus   │
│  └─────┘                                                   │
│                                                            │
│  [240 samples] [Homo sapiens] [Blood] [RNA-seq] [Lupus]   │
│                                                            │
│  [View on GEO ↗]  [Download metadata]  [✦ Generate report] │
├────────────────────────────────────────────────────────────┤
│ [Overview] [Score] [Samples] [Papers] [Analyses] [Export]  │
├────────────────────────────────────────────────────────────┤
│                                                            │
│  Summary                                                   │
│  This dataset contains... [3-5 paragraphs]                 │
│                                                            │
│  Why this matters                                          │
│  ...                                                       │
│                                                            │
│  Why it may be underexplored                               │
│  ...                                                       │
│                                                            │
│  Suggested analyses                                        │
│  [Differential expression]  [Pathway enrichment]           │
│  [Biomarker discovery]      [Cross-validation]             │
│                                                            │
│  Limitations                                               │
│  ...                                                       │
│                                                            │
│  ✦ Generated by Ollama · qwen2.5:7b · 2 min ago            │
└────────────────────────────────────────────────────────────┘
```

**Tabs:**

| Tab | Conteúdo |
|---|---|
| Overview | Sumário IA + why matters + why underexplored + analyses + limitations |
| Score | `<ScoreRadial />` + `<ScoreBreakdown />` + `<MetadataQualityChecklist />` |
| Samples | Tabela TanStack com 240 amostras: ID, condition, tissue, sex, age, … |
| Papers | `<PaperGraph />` + lista cronológica |
| Analyses | Cards de análises sugeridas, cada um com botão "Generate notebook" |
| Export | CSV/JSON/Markdown/PDF, lista de notebooks gerados |

### 12.4. `/opportunities` — Opportunity Dashboard

Visão analítica. Bento layout:

```text
┌──────────────────────┬─────────────────┬─────────────────┐
│  Top scoring this    │  Rising areas   │  Underexplored  │
│  week                │  (chart)        │  + large datasets│
│  (top-10 list)       │                 │  (list)          │
├──────────────────────┴─────────────────┴─────────────────┤
│  Score distribution heatmap (disease × data_type)        │
├──────────────────────────────────────────────────────────┤
│  Recent activity (timeline)                              │
└──────────────────────────────────────────────────────────┘
```

### 12.5. `/collections` e `/collections/[id]`

- Lista de coleções como pastas (Notion-style).
- Cada coleção: kanban opcional ou lista de datasets.
- Drag-and-drop entre coleções (`@dnd-kit/sortable`).
- Compartilhamento: export como JSON com hash assinado (futuro).

### 12.6. `/reports`

Lista de relatórios gerados, filtráveis. Cada item linka para `/report/[id]` (página de leitura serif).

### 12.7. `/report/[id]` — Página de leitura

- Largura `--reading-max` (720px).
- Tipografia serif (Source Serif 4).
- Provenance badge no topo.
- Botão "Print" / "Export PDF" no canto superior direito.
- TOC sticky à direita em desktop.
- Estilizado para print com `@media print`.

### 12.8. `/notebooks`

Lista de notebooks gerados. Cada um com:
- Preview da primeira cell.
- Status (queued/running/done/failed).
- Botão "Open in Jupyter" (abre em `localhost:8888` se Jupyter ativo) ou "Download .ipynb".
- Metadados: dataset associado, tipo de análise, criado em.

### 12.9. `/settings/*`

Subseções (sidebar interna):

- **General** — language, density, theme.
- **AI Providers** — BYOK (ver §14).
- **Models** — Ollama models (download/remove).
- **Data Sources** — APIs externas (NCBI key opcional, etc.).
- **Storage** — backend (MinIO/local FS/S3) + paths.
- **Notifications** — email/webhook opcional.
- **Privacy** — telemetria (default: tudo off), cache cleanup.
- **Advanced** — feature flags experimentais.
- **About** — versão, build hash, links.

### 12.10. `/help`, `/docs`, `/safety`

Páginas estáticas com Markdown, em estilo serif. `/safety` mostra a política de biossegurança e disclaimers.

### 12.11. `/404` e `/500`

Ilustração + mensagem + atalhos (Home, Search, Cmd+K).

---

## 13. Command palette (Cmd+K) e busca global

A peça de teclado mais importante. Aberta com `⌘K` (Mac) ou `Ctrl+K` (Linux/Win). Implementada com `cmdk` (radix base).

### 13.1. Estrutura

```text
┌────────────────────────────────────────────────────────┐
│  🔍  Type a command or search…                         │
├────────────────────────────────────────────────────────┤
│  RECENT                                                │
│    📊 GSE123456 — Lupus RNA-seq                        │
│    📊 GSE789012 — Alzheimer single-cell                │
│                                                        │
│  DATASETS                                              │
│    📊 GSE111222 — match: "Lupus blood"                 │
│    📊 GSE333444                                        │
│                                                        │
│  PAPERS                                                │
│    📄 PMID 12345678 — match: "lupus signature"         │
│                                                        │
│  COMMANDS                                              │
│    ⚙ Go to Settings                          ⌘,        │
│    🌓 Toggle theme                            ⌘⇧L       │
│    ✦ Generate report for current dataset      ⌘G        │
│    📥 Ingest GEO term…                                  │
│                                                        │
│  PAGES                                                 │
│    ⌂ Home                                    ⌘1        │
│    🔍 Search                                  ⌘⇧F      │
│    💎 Opportunities                          ⌘O        │
│                                                        │
├────────────────────────────────────────────────────────┤
│  ↑↓ navigate · ↵ select · esc close · ⌘1-9 jump       │
└────────────────────────────────────────────────────────┘
```

### 13.2. Comportamento

- Aparece com fade + scale 0.96→1 em 150ms.
- Background do canvas blur + dim (40% black).
- Pesquisa fuzzy com `fuse.js` localmente.
- Resultados busca em paralelo:
  - Datasets indexados localmente.
  - Comandos registrados.
  - Páginas estáticas.
- Atalhos `⌘1`–`⌘9` saltam direto para resultados numerados.
- `↵` em dataset → vai para `/dataset/[id]`.
- `⌘↵` em dataset → abre em nova aba.

### 13.3. Comandos canônicos

| Comando | Atalho | Disponível em |
|---|---|---|
| Open Search | ⌘⇧F | global |
| Toggle theme | ⌘⇧L | global |
| Toggle sidebar | ⌘\\ | global |
| Toggle density | (sem atalho) | global |
| New collection | ⌘⇧N | global |
| Save dataset | ⌘D | dataset detail |
| Generate report | ⌘G | dataset detail |
| Open in source (GEO) | ⌘⇧O | dataset detail |
| Compare with… | ⌘⇧C | dataset detail |
| Export markdown | ⌘E | report/dataset |
| Ingest term… | (sem atalho) | global |
| Go to Settings | ⌘, | global |

---

## 14. Settings — UI de BYOK

Tab "AI Providers" é a mais importante. Foco em **clareza, segurança e teste**.

### 14.1. Layout da tab

```text
AI Providers
─────────────────────────────────────────────────────────────────
Default for tasks
  Summarization:    [ Ollama · qwen2.5:7b      ⌄ ]
  Embeddings:       [ Local · PubMedBERT       ⌄ ]
  NER cloud:        [ — none —                 ⌄ ]
  Vision (future):  [ — disabled —             ⌄ ]

Providers
─────────────────────────────────────────────────────────────────
LOCAL
  ✓ Ollama                  http://localhost:11434           [Models]
  ✓ Local embeddings        sentence-transformers           [Models]

CLOUD (BYOK — bring your own key)
  ◯ Anthropic               not configured            [+ Add key]
  ✓ OpenAI                  sk-...****ABCD            [Test] [Edit] [Remove]
  ◯ Groq                    not configured            [+ Add key]
  ◯ Mistral                 not configured            [+ Add key]
  ◯ Google Gemini           not configured            [+ Add key]
  ◯ AWS Bedrock             not configured            [+ Add key]
  ◯ Azure OpenAI            not configured            [+ Add key]
  ◯ Cohere                  not configured            [+ Add key]
  + Add custom OpenAI-compatible endpoint
─────────────────────────────────────────────────────────────────
About BYOK
🔒 Keys are encrypted with AES-GCM 256 using a key derived from
   your OS keychain. Keys never leave your machine, never go to
   our servers, and we don't have any servers.

   See SECURITY.md for the full model.
```

### 14.2. Adicionar chave (modal)

```text
┌──────────────────────────────────────────────────────┐
│  Add Anthropic API Key                          [×] │
├──────────────────────────────────────────────────────┤
│                                                      │
│  Label (optional)                                    │
│  [ Personal key                                    ] │
│                                                      │
│  API Key                                             │
│  [ sk-ant-................................... 👁 ] │
│                                                      │
│  Default model                                       │
│  [ claude-haiku-4-5                              ⌄ ] │
│                                                      │
│  Where to get a key                                  │
│  → console.anthropic.com (opens in new tab)         │
│                                                      │
│  ☑ Test connection before saving                    │
│                                                      │
│                            [Cancel]  [Save & test]   │
└──────────────────────────────────────────────────────┘
```

- Campo de chave: `type="password"` por default, toggle olho para revelar.
- Validação client-side: prefixo esperado por provedor (`sk-ant-`, `sk-`, `gsk_`, etc.).
- Test: faz uma chamada `models.list` ou similar, mostra ✓ verde ou ✗ vermelho com mensagem clara.
- Salva: backend criptografa com AES-GCM (chave do keychain) e armazena no DB local.

### 14.3. Edit / remove

- Chave nunca volta para o cliente (apenas mascarada `sk-...****ABCD`).
- "Edit" abre modal só para alterar label/default model. Para mudar a chave, "Remove" e "Add" novamente.
- "Remove" pede confirmação via AlertDialog.

### 14.4. Página "Models" (Ollama)

```text
Ollama Models
──────────────────────────────────────────────────────────────
Installed
  ✓ qwen2.5:7b           4.8 GB  · last used 12m ago   [Remove]
  ✓ llama3.2:3b          2.0 GB  · last used 3d ago    [Remove]
  ✓ nomic-embed-text     0.3 GB  · last used 5m ago    [Remove]

Recommended
  ◯ qwen2.5:14b          9.0 GB  · summary + NER       [Download]
  ◯ qwen2.5:32b         20.0 GB  · advanced reasoning  [Download]
  ◯ llama3.3:70b        40.0 GB  · advanced (GPU)      [Download]

  + Pull any model from the Ollama registry…
```

Download mostra progress bar com taxa real (`/api/v1/ollama/pull` SSE-streamed).

### 14.5. Storage tab

```text
Storage Backend
──────────────────────────────────────────────────────────────
◉ MinIO (local, default)              http://localhost:9000
◯ Local filesystem                    /home/user/.../files
◯ AWS S3                              [Configure]
◯ Cloudflare R2                       [Configure]
◯ Backblaze B2                        [Configure]
◯ Azure Blob Storage                  [Configure]
◯ Google Cloud Storage                [Configure]

Reports retention
  Keep reports for: [ Forever ⌄ ]   ◯ 30d  ◯ 90d  ◉ Forever

Cache
  HuggingFace cache:    2.1 GB    [Clear]
  Ollama cache:         6.8 GB    [Manage]
  API response cache:   142 MB    [Clear]
```

### 14.6. Privacy tab (default tudo OFF)

```text
Telemetry & Privacy
──────────────────────────────────────────────────────────────
☐ Send anonymous usage statistics       (default OFF — never collected by us)
☐ Send error reports to Sentry          (requires Sentry DSN)
☐ Enable Grafana cloud forwarding       (requires API key)

We don't collect, store, or transmit anything by default.
Read our privacy policy → /privacy
```

---

## 15. Estados: loading, empty, error, success

### 15.1. Loading

| Tipo | Quando |
|---|---|
| **Skeleton** (preferido) | Conteúdo terá shape conhecido (cards, tabelas, headers) |
| **Spinner inline** | Botões com `loading={true}` |
| **Progress bar topo** | Navegação de página, ingestão em background |
| **Pulse no card** | Item específico atualizando (re-scoring) |

**Skeleton é a regra.** Todo card de dataset tem `<DatasetCardSkeleton />` que ocupa as mesmas dimensões. Aparece em < 100ms.

### 15.2. Empty states

Cada empty state TEM ilustração + título + descrição + 1-2 ações claras.

Exemplos:

**Search empty (sem filtros):**
```
[illustration: search-with-magnifier.svg]
Search the BioGoldmine index
Find underexplored datasets by disease, organism, sample size, and more.
[Try a popular search →]   [How scoring works]
```

**Search empty (com filtros, zero resultados):**
```
[illustration: empty-results.svg]
No datasets match your filters
Try loosening filters: e.g. "min samples = 500" might be too strict.
[Reset all filters]   [Notify me when matches arrive]
```

**Collection vazia:**
```
[illustration: empty-folder.svg]
Save datasets you want to revisit
Click "Save" on any dataset to add it to a collection.
[Browse opportunities →]
```

### 15.3. Error states

- **Erro de rede (offline):** banner topo da página. "You're offline. Showing cached results from 14:32." Não trava o produto.
- **Erro de API (5xx):** mostra `<ErrorState />` no lugar do conteúdo, com botão "Retry" e `<details>` com stack para devs.
- **Erro de IA (provedor cloud falhou):** toast âmbar "Anthropic returned 429. Falling back to Ollama (qwen2.5:7b)." + conteúdo continua sendo gerado pelo fallback.

### 15.4. Success / confirmações

- Toasts (Sonner) — sucesso = verde sutil, 3s, swipe to dismiss.
- Não usar dialog "saved!" — é interruptivo.
- Optimistic update sempre que possível (save dataset, criar coleção).

---

## 16. Acessibilidade WCAG 2.2 AA

### 16.1. Checklist obrigatório por componente

- [ ] Contraste texto/fundo ≥ 4.5:1 (normal) ou 3:1 (large/icon).
- [ ] Foco visível com ring 3px de cor distinguível.
- [ ] Tab order lógica.
- [ ] `aria-label` ou texto visível em todo controle interativo.
- [ ] `role` correto (button, dialog, listbox, etc.).
- [ ] Estado refletido (`aria-expanded`, `aria-selected`, `aria-pressed`).
- [ ] Live regions (`aria-live="polite"`) para toasts e atualizações.
- [ ] Skip-to-main link no `<body>`.
- [ ] Heading hierarchy correta (um h1 por página).

### 16.2. Cor não é a única informação

- Score: cor + ícone (▲/●/▼) + label textual ("High", "Moderate", "Low").
- Status: cor + ícone (check/warning/x) + texto.
- Categoria: cor + nome da categoria como chip texto.

### 16.3. Movimento

- `prefers-reduced-motion` desativa `motion` não essencial.
- Sem flashing > 3 vezes por segundo.

### 16.4. Screen reader

- Testado com NVDA (Windows), VoiceOver (Mac), Orca (Linux).
- Tabela de datasets: `<table>` semântico com `<caption>`, `<thead>`, `<th scope>`.
- Charts têm `<title>` e `<desc>` em SVG; tabela de dados como fallback (`<details>`).

### 16.5. Internacionalização e direção

- `lang` no `<html>`.
- RTL não suportado no MVP (apenas PT-BR e EN).

### 16.6. Testes

- `axe-core` rodando em CI sobre Storybook.
- Lighthouse a11y score ≥ 95 em todas as páginas-chave.

---

## 17. Performance — orçamento e métricas

### 17.1. Orçamento (budget)

| Métrica | Alvo | Limite hard |
|---|---|---|
| LCP (Largest Contentful Paint) | < 1.5s | < 2.5s |
| INP (Interaction to Next Paint) | < 100ms | < 200ms |
| CLS (Cumulative Layout Shift) | < 0.05 | < 0.1 |
| TTI | < 2s | < 3.5s |
| JS bundle inicial (rota /) | < 130 KB gz | < 200 KB gz |
| JS bundle por rota crítica | < 60 KB gz | < 100 KB gz |
| CSS total | < 30 KB gz | < 50 KB gz |
| Imagem hero | < 80 KB | < 150 KB |
| Lighthouse Performance | ≥ 95 | ≥ 90 |

### 17.2. Estratégias

- **Server Components por padrão.** Cliente só onde precisa de interatividade.
- **Streaming SSR** com Suspense — header renderiza primeiro, listagem depois.
- **Prefetch on hover** em links de dataset (Next.js já faz com `<Link prefetch>`).
- **Dynamic import** para Plotly, React Flow, Cytoscape — não vão no bundle inicial.
- **`next/font`** self-hosted, com `display: swap` e `preload`.
- **`next/image`** com `sizes` e `priority` corretos.
- **Tree-shaking confiável**: imports nomeados, não `import *`.
- **Bundle analyzer** rodando em CI (`@next/bundle-analyzer`).
- **CSS** via Tailwind v4 — Lightning CSS purga automaticamente.

### 17.3. Cache do navegador

- Static assets: `Cache-Control: public, max-age=31536000, immutable`.
- HTML: `Cache-Control: no-store` (sempre fresco).
- API: respect `ETag` + `If-None-Match`.

### 17.4. Workers e ações pesadas

- Filtragem client-side de listas grandes via Web Worker (`comlink`).
- Parsing de notebooks/JSON grandes via Worker.
- React Query com `staleTime` agressivo (5 min) para reduzir refetch.

### 17.5. Monitoramento local

- Web Vitals via `web-vitals` enviados para Prometheus local (sem call-home externo).
- Painel Grafana "Frontend health" mostra LCP/INP/CLS por rota.

---

## 18. Atalhos de teclado

### 18.1. Globais

| Tecla | Ação |
|---|---|
| `⌘K` / `Ctrl+K` | Abrir Command Palette |
| `⌘,` | Settings |
| `⌘\\` | Toggle sidebar |
| `⌘1`...`⌘9` | Sidebar items |
| `⌘⇧L` | Toggle theme |
| `⌘?` | Help / atalhos |
| `⌘⇧F` | Search global |
| `⌘⇧N` | New collection |
| `Esc` | Fecha modal/popover/cmdk |

### 18.2. Em páginas de listagem

| Tecla | Ação |
|---|---|
| `↑` / `↓` | Navegar entre cards/rows |
| `Enter` | Abrir item focado |
| `⌘Enter` | Abrir em nova aba |
| `D` | Save dataset focado |
| `G` | Generate report do dataset focado |
| `/` | Foca search bar |
| `F` | Toggle filters panel |

### 18.3. Em página de dataset

| Tecla | Ação |
|---|---|
| `1-6` | Trocar tab |
| `D` | Save |
| `G` | Generate report |
| `C` | Copy ID |
| `O` | Open source (GEO) |
| `J` / `K` | Próximo / anterior dataset |

### 18.4. Implementação

- `react-hotkeys-hook@^4` para registro de atalhos.
- Display visual via `<KBD />` em tooltips e command palette.
- Override no SO se conflito (Cmd+, é nativo do Mac → consistente).

---

## 19. Internacionalização (PT-BR + EN)

### 19.1. Pacote

`next-intl@^3` — server-component compatible.

### 19.2. Estrutura

```text
apps/web/
├── messages/
│   ├── en.json
│   └── pt-BR.json
└── i18n.ts
```

Chaves namespaced por feature: `search.filters.disease`, `dataset.score.high`, etc.

### 19.3. Switching

- Default = `accept-language` do browser.
- Override em `Settings → General → Language`.
- Persistido em cookie `metaomix.locale`.

### 19.4. Termos científicos

Termos como "RNA-seq", "GSE", "PMID", "single-cell" **não são traduzidos** (já são jargão internacional). Disease names usam o nome canônico em inglês com tradução PT-BR opcional via tooltip (UMLS bilingual).

### 19.5. Datas, números, moeda

- `Intl.DateTimeFormat` para datas (relativas: "2h ago" / "há 2h").
- `Intl.NumberFormat` para números (separador correto: 1,247 vs 1.247).
- Moeda não aplicável.

---

## 20. Mobile e responsivo

O MVP é **desktop-first**. Mobile é "respeitoso" mas não é o caso de uso primário (pesquisador olhando dataset no celular é raro).

### 20.1. Comportamento por breakpoint

| Breakpoint | Layout |
|---|---|
| `< sm` (mobile) | Sidebar vira drawer offcanvas. Search 1 coluna. Filtros num bottom sheet. Tabela horizontal scroll. |
| `sm – lg` (tablet) | Sidebar colapsada por padrão. Search 1 col + filters drawer. |
| `≥ lg` (desktop) | Layout 3 colunas em search; sidebar full. |
| `≥ 2xl` | Padding extra, container 1400px máx. |

### 20.2. Touch targets

Mínimo 44×44px (WCAG 2.2). Botões `size="default"` já satisfazem; em mobile densidade vira `comfortable` automaticamente.

### 20.3. Sem app nativo (por enquanto)

Future: Tauri Mobile pode encapsular. Fora do MVP.

---

## 21. Testes de UI

### 21.1. Storybook 8

- Toda variant de componente tem story.
- `play` functions para testar interação.
- Tema dark/light alternável no toolbar.
- Densidade alternável.
- Locale alternável.

### 21.2. Testes unitários

`vitest` + `@testing-library/react` para lógica de componentes.

```ts
test("DatasetCard shows score badge with correct color band", () => {
  render(<DatasetCard dataset={fakeDataset({ score: 91 })} />);
  expect(screen.getByLabelText(/high opportunity/i)).toBeVisible();
});
```

### 21.3. Visual regression

`@storybook/addon-visual-tests` com Chromatic (free para OSS) — opcional. Default: `playwright` com screenshots versionadas em CI.

### 21.4. E2E

`playwright` rodando contra `docker compose up` em CI:

- Fluxo "ingest → search → open dataset → generate report" como smoke test.
- Fluxo "add Anthropic key in Settings → use it → fall back when invalid".
- Fluxo "offline mode → cached results".

### 21.5. A11y testing

- `axe-playwright` em cada teste E2E.
- `axe-storybook-addon` no Storybook.

### 21.6. Cobertura

- Unit: 60%+
- E2E smoke: 100% das rotas críticas.

---

## 22. Documentação viva (Storybook)

Cada componente documentado com:
- Props table autogerada.
- Exemplos vivos (states, variants, com/sem dados).
- Notas de design ("quando usar X vs Y").
- Link para o ADR relevante (se houver).

Storybook publicado em `docs.metaomix.org/storybook` (apenas em build de release).

---

## 23. Estrutura de diretórios `apps/web/`

```text
apps/web/
├── app/
│   ├── (auth)/                       # rotas autenticadas (modo multi-user)
│   ├── (public)/                     # landing, /docs, /safety
│   ├── search/
│   │   ├── page.tsx
│   │   ├── loading.tsx
│   │   ├── error.tsx
│   │   └── _components/
│   ├── dataset/[id]/
│   │   ├── page.tsx
│   │   ├── loading.tsx
│   │   ├── error.tsx
│   │   └── _components/
│   ├── opportunities/
│   ├── collections/
│   │   └── [id]/
│   ├── reports/
│   ├── report/[id]/                  # leitura serif
│   ├── notebooks/
│   ├── settings/
│   │   ├── page.tsx
│   │   ├── general/
│   │   ├── ai-providers/
│   │   ├── models/
│   │   ├── data-sources/
│   │   ├── storage/
│   │   ├── notifications/
│   │   ├── privacy/
│   │   ├── advanced/
│   │   └── about/
│   ├── api/                          # route handlers (proxy/SSE)
│   ├── layout.tsx
│   ├── globals.css                   # importa tokens.css
│   ├── not-found.tsx
│   └── error.tsx
│
├── components/
│   ├── ui/                           # shadcn estendido
│   │   ├── button.tsx
│   │   ├── card.tsx
│   │   └── ...
│   ├── scientific/                   # componentes de domínio
│   │   ├── dataset-card.tsx
│   │   ├── score-radial.tsx
│   │   ├── score-breakdown.tsx
│   │   ├── metadata-quality-checklist.tsx
│   │   ├── paper-graph.tsx
│   │   ├── compare-table.tsx
│   │   ├── volcano-plot-embed.tsx
│   │   ├── ontology-chips.tsx
│   │   ├── citation-timeline.tsx
│   │   ├── provenance-badge.tsx
│   │   └── network-status-footer.tsx
│   ├── command/                      # cmdk
│   │   ├── command-palette.tsx
│   │   └── commands/
│   ├── icons/
│   │   ├── bio/
│   │   └── index.ts
│   └── illustrations/
│
├── lib/
│   ├── api-client.ts                 # OpenAPI-typed client
│   ├── format.ts                     # formatters (numbers, dates)
│   ├── shortcuts.ts                  # registry de atalhos
│   ├── theme.ts
│   ├── intl.ts
│   └── tokens.ts                     # tokens em TS para uso programático
│
├── hooks/
│   ├── use-density.ts
│   ├── use-shortcut.ts
│   ├── use-cmdk.ts
│   ├── use-network-status.ts
│   ├── use-search-params.ts          # nuqs wrapper
│   └── use-provider.ts
│
├── stores/                           # zustand
│   ├── theme-store.ts
│   ├── ui-store.ts
│   └── settings-store.ts
│
├── messages/
│   ├── en.json
│   └── pt-BR.json
│
├── styles/
│   ├── tokens.css
│   ├── globals.css
│   └── print.css
│
├── public/
│   ├── illustrations/
│   ├── icons/
│   ├── img/
│   └── fonts/
│
├── tests/
│   ├── e2e/
│   └── setup/
│
├── stories/                          # Storybook
│
├── biome.json
├── tsconfig.json
├── next.config.ts
├── package.json
└── README.md
```

---

## 24. Roadmap de polish

| Sessão | Polish entregue |
|---|---|
| **4 — Interface básica** | Layout global, sidebar, topbar, tokens, tipografia, dark/light, search list, dataset detail mínimo. |
| **5 — Polish de listagem** | Empty/error states, skeletons, hover preview pane, filter chips, URL sync via nuqs. |
| **6 — Componentes científicos** | ScoreRadial, ScoreBreakdown, MetadataChecklist, ProvenanceBadge. |
| **7 — Cmd+K** | Command palette completa com fuzzy search e shortcuts. |
| **8 — Settings BYOK** | Tabs de Settings, modal de adicionar chave, test connection, models tab. |
| **9 — Visualizações** | PaperGraph (React Flow), CompareTable, VolcanoPlotEmbed lazy-loaded. |
| **10 — A11y + Performance** | Audit completo, ajustes para WCAG AA, redução de bundle. |
| **11 — Storybook + i18n** | Storybook publicado, PT-BR e EN completos. |
| **12 — Lançamento** | Onboarding, página de about, polish final, screenshots, demo video. |

---

## Compromissos canônicos do frontend

- **Sem CDN externa em runtime.** Fonts, ícones, imagens — tudo bundled ou self-hosted.
- **Sem analytics, sem rastreamento.** Web Vitals vão para Prometheus local apenas.
- **Sem dark patterns.** Sem fricção artificial. Sem upsell. Sem cookies além dos funcionais.
- **A11y AA não-negociável.** Toda PR que fure a meta precisa de waiver explícito.
- **Performance budget aplicado em CI.** PR que estourar bundle precisa justificar.
- **Toda saída de IA tem ProvenanceBadge.** Sem exceção.
- **Densidade calma.** Mais informação não é mais ruído — desde que a hierarquia tipográfica esteja certa.
- **Teclado é cidadão de primeira classe.** Toda ação tem atalho ou está em Cmd+K.

---

> **FRONTEND.md é vinculante junto com STACK.md.** Mudanças que afetem este documento exigem ADR em `docs/adr/`. O frontend do BioGoldmine não é "o app web" — é **a face do produto**, e merece o mesmo rigor que aplicamos ao backend científico.

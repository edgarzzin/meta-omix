export const metadata = { title: "Help" };

export default function HelpPage() {
  return (
    <article className="reading">
      <h1>METAOMIX — getting started</h1>

      <p>
        METAOMIX runs entirely on your machine. The default stack already includes a local LLM
        (Ollama), local embeddings (sentence-transformers), Postgres + pgvector, Redis, and
        MinIO. Everything boots with <code>docker compose up -d</code>.
      </p>

      <h2>Step 1 — pick a model</h2>
      <p>
        Open <code>Settings &rarr; Models</code> and pull <code>qwen2.5:7b</code> for
        balanced quality/cost (~4 GB RAM). For weaker machines try
        <code>llama3.2:3b</code>.
      </p>

      <h2>Step 2 — ingest GEO records</h2>
      <p>Use the CLI:</p>
      <pre><code>{`docker compose exec api metaomix-cli ingest geo --term "alzheimer disease" --max 200`}</code></pre>

      <h2>Step 3 — score and embed</h2>
      <pre><code>{`docker compose exec api metaomix-cli score --all
docker compose exec api metaomix-cli embed --all`}</code></pre>

      <h2>Step 4 — explore</h2>
      <p>
        Visit <code>/search</code> to query datasets. Press <kbd>⌘K</kbd> anywhere to open the
        command palette.
      </p>

      <h2>BYOK (optional)</h2>
      <p>
        Open <code>Settings &rarr; AI Providers</code> to paste keys for Anthropic, OpenAI,
        Groq, Mistral, Gemini, AWS, etc. Keys are encrypted at rest with AES-GCM 256 using a
        master key from your OS keychain.
      </p>

      <h2>Privacy</h2>
      <p>
        No telemetry. No analytics. The only outbound calls in default mode are to public
        scientific APIs (NCBI, EBI, iCite) for ingestion.
      </p>
    </article>
  );
}

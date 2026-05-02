"use client";

export interface SSEEvent {
  event: string;
  data: string;
  id?: string;
}

export interface SSEHandler {
  onMessage?: (data: string, event: string) => void;
  onJson?: (parsed: unknown, event: string) => void;
  onError?: (error: unknown) => void;
  onComplete?: () => void;
}

export interface SSESession {
  abort: () => void;
}

export async function streamSSE(
  url: string,
  body: unknown,
  handler: SSEHandler,
  init: RequestInit = {}
): Promise<SSESession> {
  const controller = new AbortController();

  fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "text/event-stream",
      ...(init.headers ?? {}),
    },
    body: JSON.stringify(body),
    credentials: "same-origin",
    signal: controller.signal,
    cache: "no-store",
  })
    .then(async (response) => {
      if (!response.ok || !response.body) {
        handler.onError?.(new Error(`SSE error ${response.status}`));
        handler.onComplete?.();
        return;
      }
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      let currentEvent = "message";
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += value;
          const parts = buffer.split("\n\n");
          buffer = parts.pop() ?? "";
          for (const block of parts) {
            const lines = block.split("\n");
            let data = "";
            currentEvent = "message";
            for (const line of lines) {
              if (line.startsWith("event:")) currentEvent = line.slice(6).trim();
              else if (line.startsWith("data:")) data += line.slice(5).trim();
            }
            if (!data) continue;
            handler.onMessage?.(data, currentEvent);
            try {
              handler.onJson?.(JSON.parse(data), currentEvent);
            } catch {
              // not JSON; ignore
            }
            if (currentEvent === "complete" || currentEvent === "error") {
              handler.onComplete?.();
              return;
            }
          }
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          handler.onError?.(err);
        }
      } finally {
        handler.onComplete?.();
      }
    })
    .catch((err) => {
      if ((err as Error).name !== "AbortError") {
        handler.onError?.(err);
      }
      handler.onComplete?.();
    });

  return { abort: () => controller.abort() };
}

export function ollamaPullSSEUrl(): string {
  if (typeof window !== "undefined") return "/api/v1/ollama/models/pull/stream";
  return `${process.env.INTERNAL_API_URL ?? "http://localhost:8000"}/api/v1/ollama/models/pull/stream`;
}

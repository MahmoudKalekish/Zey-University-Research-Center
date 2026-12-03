import { useEffect, useId, useRef, useState } from "react";
import { api } from "../services/api";

export interface DoiMetadata {
  doi: string;
  externalUrl: string;
  title?: string;
  abstract?: string;
  venue?: string;
  /** Crossref may supply YYYY or YYYY-MM rather than a complete date. */
  publicationDate?: string;
}

export function DoiLookup({
  initialDoi = "",
  onApply,
}: {
  initialDoi?: string;
  onApply: (metadata: DoiMetadata) => void;
}) {
  const id = useId();
  const [doi, setDoi] = useState(initialDoi);
  const [preview, setPreview] = useState<DoiMetadata | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const request = useRef(0);
  const controller = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      request.current++;
      controller.current?.abort();
    },
    [],
  );

  async function lookup() {
    const current = ++request.current;
    controller.current?.abort();
    controller.current = new AbortController();
    setLoading(true);
    setError("");
    setPreview(null);
    try {
      const result = await api<DoiMetadata>(
        `/identifiers/doi?doi=${encodeURIComponent(doi.trim())}`,
        { signal: controller.current.signal },
      );
      if (current === request.current) setPreview(result);
    } catch (failure) {
      if (current === request.current)
        setError(
          failure instanceof Error
            ? failure.message
            : "Unable to look up this DOI. Enter its details manually or try again.",
        );
    } finally {
      if (current === request.current) setLoading(false);
    }
  }

  return (
    <section className="doi-lookup" aria-label="Crossref metadata lookup">
      <label htmlFor={id}>DOI for metadata lookup</label>
      <input
        id={id}
        value={doi}
        placeholder="10.1000/example or https://doi.org/…"
        onChange={(event) => {
          request.current++;
          controller.current?.abort();
          setDoi(event.target.value);
          setLoading(false);
          setPreview(null);
          setError("");
        }}
      />
      <button
        className="button secondary"
        type="button"
        disabled={loading || !doi.trim()}
        onClick={() => void lookup()}
      >
        {loading ? "Looking up…" : "Look up DOI"}
      </button>
      <p>
        Crossref may not hold every DOI. Review the preview before applying it
        to your form.
      </p>
      {error && <p role="alert">{error}</p>}
      {preview && (
        <div aria-live="polite">
          <h3>Crossref metadata preview</h3>
          <dl>
            <dt>DOI</dt>
            <dd>{preview.doi}</dd>
            {preview.title && (
              <>
                <dt>Title</dt>
                <dd>{preview.title}</dd>
              </>
            )}
            {preview.abstract && (
              <>
                <dt>Abstract</dt>
                <dd>{preview.abstract}</dd>
              </>
            )}
            {preview.venue && (
              <>
                <dt>Venue</dt>
                <dd>{preview.venue}</dd>
              </>
            )}
            {preview.publicationDate && (
              <>
                <dt>Publication date</dt>
                <dd>{preview.publicationDate}</dd>
              </>
            )}
          </dl>
          <p>
            Apply uses the available preview fields. Review any existing values
            before continuing.
          </p>
          <button
            className="button"
            type="button"
            onClick={() => onApply(preview)}
          >
            Apply metadata
          </button>
        </div>
      )}
    </section>
  );
}

"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import {
  PROJECT_MEDIA_MAX_BYTES,
  PROJECT_MEDIA_PRIVATE_BUCKET,
  projectMediaMimeTypes,
  type ProjectMediaSlot,
} from "@/lib/project-media/config";
import { validateMediaUploadRequest } from "@/lib/project-media/validation";
import { createPublicBrowserClient } from "@/lib/supabase/browser";

type DisplayMedia = {
  id: string;
  altText: string;
  mimeType: string;
  byteSize: number;
  width: number;
  height: number;
  publicUrl: string;
};

type UploadState =
  | { status: "idle"; message: string }
  | { status: "ready"; message: string }
  | { status: "working"; message: string; progress: number }
  | { status: "success"; message: string }
  | { status: "error"; message: string; retryable: boolean };

type ApiError = {
  error?: { code?: string; message?: string; retryable?: boolean };
};

export function ProjectMediaUploader({
  projectId,
  initialMedia,
}: {
  projectId: string;
  initialMedia: { cover: DisplayMedia | null; thumbnail: DisplayMedia | null };
}) {
  const router = useRouter();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [slot, setSlot] = useState<ProjectMediaSlot>("cover");
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [state, setState] = useState<UploadState>({
    status: "idle",
    message: "Choose a project image to begin.",
  });

  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  function clearPreview() {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = null;
    setPreview(null);
  }

  function validateFile(next: File) {
    const result = validateMediaUploadRequest({
      projectId,
      requestId,
      filename: next.name,
      mimeType: next.type,
      byteSize: next.size,
      slot,
    });
    if (!result.ok) {
      setFile(null);
      clearPreview();
      setState({
        status: "error",
        message: result.message,
        retryable: false,
      });
      return false;
    }
    clearPreview();
    const nextPreview = URL.createObjectURL(next);
    previewRef.current = nextPreview;
    setPreview(nextPreview);
    setFile(next);
    setState({
      status: "ready",
      message: `${next.name} is ready to upload.`,
    });
    return true;
  }

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0];
    if (next) validateFile(next);
  }

  function dropFile(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (state.status === "working") return;
    const next = event.dataTransfer.files?.[0];
    if (next) validateFile(next);
  }

  async function readError(response: Response) {
    const payload = (await response.json().catch(() => ({}))) as ApiError;
    return {
      message: payload.error?.message ?? "The upload could not be completed.",
      retryable: Boolean(payload.error?.retryable),
    };
  }

  async function upload() {
    if (!file || state.status === "working") return;
    const validation = validateMediaUploadRequest({
      projectId,
      requestId,
      filename: file.name,
      mimeType: file.type,
      byteSize: file.size,
      slot,
    });
    if (!validation.ok) {
      setState({
        status: "error",
        message: validation.message,
        retryable: false,
      });
      return;
    }

    setState({
      status: "working",
      message: "Authorizing secure upload…",
      progress: 15,
    });
    try {
      const sessionResponse = await fetch("/api/admin/project-media/sessions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(validation.value),
      });
      if (!sessionResponse.ok) {
        const error = await readError(sessionResponse);
        setState({ status: "error", ...error });
        return;
      }
      const session = (await sessionResponse.json()) as {
        sessionId: string;
        upload: { path: string; token: string } | null;
        resumeCompletion: boolean;
      };
      if (!session.resumeCompletion) {
        if (!session.upload) {
          setState({
            status: "error",
            message: "Secure upload authorization is unavailable.",
            retryable: true,
          });
          return;
        }
        setState({
          status: "working",
          message: "Uploading to private staging…",
          progress: 45,
        });

        const supabase = createPublicBrowserClient();
        if (!supabase) {
          setState({
            status: "error",
            message: "The secure upload client is unavailable.",
            retryable: true,
          });
          return;
        }
        const { error: uploadError } = await supabase.storage
          .from(PROJECT_MEDIA_PRIVATE_BUCKET)
          .uploadToSignedUrl(session.upload.path, session.upload.token, file, {
            cacheControl: "3600",
            contentType: file.type,
            upsert: false,
          });
        if (uploadError) {
          setState({
            status: "working",
            message: "Confirming whether the interrupted upload arrived…",
            progress: 60,
          });
        }
      }

      setState({
        status: "working",
        message: "Verifying and sanitizing image…",
        progress: 75,
      });
      const completionResponse = await fetch(
        `/api/admin/project-media/sessions/${session.sessionId}/complete`,
        { method: "POST" },
      );
      if (!completionResponse.ok) {
        const error = await readError(completionResponse);
        setState({ status: "error", ...error });
        return;
      }

      setState({
        status: "success",
        message:
          "Image verified, sanitized, published, and assigned. Private cleanup remains queued for review.",
      });
      clearPreview();
      setFile(null);
      setRequestId(crypto.randomUUID());
      if (inputRef.current) inputRef.current.value = "";
      router.refresh();
    } catch {
      setState({
        status: "error",
        message: "The upload was interrupted. You can safely retry.",
        retryable: true,
      });
    }
  }

  const working = state.status === "working";
  const selectedMedia = slot === "cover" ? initialMedia.cover : initialMedia.thumbnail;

  return (
    <section className="admin-form-section admin-media-section" aria-labelledby="project-media">
      <div className="admin-form-section-heading">
        <span>05</span>
        <div>
          <h2 id="project-media">Project media</h2>
          <p>
            Images are privately staged, decoded, stripped of metadata, and
            published as immutable WebP assets after server verification.
          </p>
        </div>
      </div>

      <div className="admin-media-layout">
        <div className="admin-media-controls">
          <fieldset className="admin-media-slots" disabled={working}>
            <legend>Image position</legend>
            {(["cover", "thumbnail"] as const).map((value) => (
              <label key={value}>
                <input
                  type="radio"
                  name="media-slot"
                  value={value}
                  checked={slot === value}
                  onChange={() => setSlot(value)}
                />
                <span>{value === "cover" ? "Featured cover" : "Thumbnail"}</span>
              </label>
            ))}
          </fieldset>

          <div
            className="admin-media-dropzone"
            data-active={Boolean(file)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={dropFile}
          >
            <input
              ref={inputRef}
              className="sr-only"
              id={inputId}
              type="file"
              accept={projectMediaMimeTypes.join(",")}
              onChange={chooseFile}
              disabled={working}
            />
            <strong>Drop an image here</strong>
            <span>JPEG, PNG, WebP, or AVIF · maximum 8 MiB</span>
            <button
              className="button button-secondary"
              type="button"
              disabled={working}
              onClick={() => inputRef.current?.click()}
            >
              Choose image
            </button>
          </div>

          {file && (
            <dl className="admin-media-file">
              <div>
                <dt>File</dt>
                <dd>{file.name}</dd>
              </div>
              <div>
                <dt>Type</dt>
                <dd>{file.type}</dd>
              </div>
              <div>
                <dt>Size</dt>
                <dd>{(file.size / 1_048_576).toFixed(2)} MiB</dd>
              </div>
            </dl>
          )}

          <div
            className={`admin-feedback ${
              state.status === "error"
                ? "admin-feedback-error"
                : state.status === "success"
                  ? "admin-feedback-success"
                  : ""
            }`}
            role={state.status === "error" ? "alert" : "status"}
            aria-live="polite"
          >
            <strong>
              {state.status === "working"
                ? `Upload progress: ${state.progress}%`
                : state.status === "error"
                  ? "Upload needs attention"
                  : "Secure media workflow"}
            </strong>
            <span>{state.message}</span>
            {state.status === "working" && (
              <progress max={100} value={state.progress}>
                {state.progress}%
              </progress>
            )}
          </div>

          <button
            className="button button-primary"
            type="button"
            disabled={!file || working || file.size > PROJECT_MEDIA_MAX_BYTES}
            onClick={upload}
          >
            {working
              ? "Processing…"
              : state.status === "error" && state.retryable
                ? "Retry secure upload"
                : `Upload as ${slot}`}
          </button>
        </div>

        <div className="admin-media-preview">
          <span>{file ? "Selected preview" : `Current ${slot}`}</span>
          {preview ? (
            <Image
              src={preview}
              alt={`Preview of ${file?.name ?? "selected project image"}`}
              width={720}
              height={450}
              unoptimized
            />
          ) : selectedMedia ? (
            <Image
              src={selectedMedia.publicUrl}
              alt={selectedMedia.altText}
              width={selectedMedia.width}
              height={selectedMedia.height}
              unoptimized
            />
          ) : (
            <div className="admin-media-empty">
              <strong>No {slot} image assigned</strong>
              <span>Upload an approved project image when ready.</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
